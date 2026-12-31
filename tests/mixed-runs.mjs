// Node 24. Run from a fresh local storage map, with real menus, checkpoints and rewards.
// node tests/mixed-runs.mjs --n 4 --out runs.jsonl
// Each line is a start, including failed attempts. Never resume across separate starts.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseArgs } from 'node:util'
import { appendFileSync, writeFileSync } from 'node:fs'

const { values: opt } = parseArgs({
  options: {
    n: { type: 'string', default: '2' },
    offset: { type: 'string', default: '0' },
    seat: { type: 'string' },
    out: { type: 'string' },
    retries: { type: 'string', default: '2' },
    normal: { type: 'boolean' },
    swap: { type: 'boolean' },
    persistent: { type: 'boolean' },
    spot: { type: 'boolean' },
    share: { type: 'boolean' },
    verbose: { type: 'boolean' },
  },
})
const n = +opt.n,
  offset = +opt.offset,
  retries = +opt.retries
for (const k of [n, offset, retries]) assert.ok(Number.isSafeInteger(k) && k >= 0)
assert.ok(n > 0 && offset + n <= 900000)
assert.ok(!opt.swap || opt.normal, 'Swap uses the Normal gear menu')
const seats = opt.seat ? [Number(opt.seat) - 1] : [0, 1]
assert.ok(seats.every((i) => i === 0 || i === 1))

// Observe damage at the source, even when a phase intercepts it. Payouts
// are attributed to the last hitter by the game, so exclude them here.
// No changes to game files, save data or the simulation's random stream.
let leg
const reserve = (g, e) => (e.stored || 0) + (e.charge || 0) + (e.guardian ? g.guardian?.banked || 0 : 0)
globalThis.__mixed = {
  reserve,
  hit(g, e, p, src, hp, held) {
    if (!p || !leg || ['punch', 'detonate', 'loopBreak', 'thunder'].includes(src)) return
    const direct = Math.max(0, hp - Math.max(0, e.hp))
    const stored = Math.max(0, reserve(g, e) - held)
    const amount = direct + stored
    if (!amount) return
    const who = leg.p[p.id]
    who.damage += amount
    if (e.boss) who.boss += amount
    if (!p.hp) who.after += amount
  },
  count(p, key) {
    if (leg) leg.p[p.id][key]++
  },
}
function inject(code, mark, change) {
  assert.equal(code.split(mark).length, 2, 'outdated instrumentation: ' + mark)
  return code.replace(mark, change)
}
const hook = registerHooks({
  load(url, ctx, next) {
    const result = next(url, ctx)
    const file = url.split('/').at(-1)
    if (!['sim.js', 'loop-boss.js', 'conductor.js', 'pressure.js'].includes(file)) return result
    let source = result.source.toString()
    if (file === 'sim.js') {
      source = inject(
        source,
        "if (item.kind === 'heart' && p.hp >= p.max - (p.cracks || 0)) continue",
        "if (item.kind === 'heart' && p.hp >= p.max - (p.cracks || 0)) continue; if(item.kind==='ore'||item.kind==='key')globalThis.__mixed.count(p,'pickups')",
      )
      source = inject(
        source,
        's.pairedTurn = turn',
        "s.pairedTurn = turn; globalThis.__mixed.count(other,'links'); if((p.coreCD>0||other.coreCD>0)&&(g.teamChargeAt==null||g.time-g.teamChargeAt>=1.2))globalThis.__mixed.count(other,'boosts')",
      )
      const start = "export function damage(g, e, dmg, p, src = '') {"
      source = inject(
        source,
        start,
        start + '\n  const hp0=e?.hp, held=e&&globalThis.__mixed.reserve(g,e); try {',
      )
      const end = 'if (e.hp <= 0) kill(g, e, p, src)'
      source = inject(
        source,
        end,
        end + '\n  } finally { if (hp0>0) globalThis.__mixed.hit(g,e,p,src,hp0,held) }',
      )
    } else if (file === 'loop-boss.js') {
      source = inject(source, 'q.owner = p.id', "q.owner = p.id; globalThis.__mixed.count(p,'returns')")
    } else if (file === 'conductor.js') {
      source = inject(source, 'q.by = p.id', "q.by = p.id; globalThis.__mixed.count(p,'returns')")
    } else {
      source = inject(
        source,
        'g.rescues = (g.rescues || 0) + 1',
        "g.rescues = (g.rescues || 0) + 1; globalThis.__mixed.count(donor,'saves')",
      )
    }
    return { ...result, source }
  },
})
const storage = new Map()
globalThis.localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
  removeItem: (k) => storage.delete(k),
}
const { act, model, tick, choices, canRetryBoss } = await import('../session.js')
const { fresh, blank } = await import('../catalog.js')
const { bossFight } = await import('../boss-checkpoint.js')
const { nextSmith } = await import('../gun-paths.js')
const { novice } = await import('./mixed-novice.mjs')
const { expert } = await import('./mixed-expert.mjs')
hook.deregister()
function pick(a, i) {
  assert.ok(a.screen !== 'play' && i >= 0)
  for (let j = 0; j < 35; j++) tick(a)
  act(a, 'Enter', i)
}
function launch(seed) {
  storage.clear()
  if (opt.normal)
    storage.set(
      'rf2.express.1',
      JSON.stringify({ prof: { ...fresh(), difficultyClears: 1, wins: 1, runs: 1 } }),
    )
  const a = model()
  pick(a, choices(a).indexOf('Local co-op'))
  const old = Math.random
  try {
    Math.random = () => (seed - 100000 + 0.125) / 900000
    pick(a, opt.normal ? 1 : 0)
  } finally {
    Math.random = old
  }
  if (opt.normal) for (const i of opt.swap ? [1, 0, 1, 0] : [0, 1, 0, 1]) pick(a, i)
  assert.equal(a.screen, 'play')
  assert.deepEqual(
    [a.g.seed, a.g.difficulty, a.g.totalLegs, a.opts.fullStops],
    [seed, opt.normal ? 1 : 0, 24, false],
  )
  assert.deepEqual(
    a.g.players.map((p) => p.gun),
    opt.swap ? ['scatter', 'rivet'] : ['rivet', 'scatter'],
  )
  return a
}
// With shared aim, line up the closest visible hive or boss. Keep a
// snapshot of where it was when the spotter last looked.
function visibleTarget(g, s) {
  if (g.finale?.phase === 3 || g.brake) return
  const visible = e => e.hp > 0 && e.x > g.cam && e.x < g.cam + 512 &&
    e.y + g.lift > 32 && e.y + g.lift < 242
  const nests = g.show?.hive?.nests.filter(e => visible(e) && !e.hatched)
  const targets = nests?.length ? nests : g.foes.filter(e => e.boss && visible(e))
  const dist = e => Math.hypot(e.x - s.x, e.y - s.y)
  const first = targets.sort((a, b) => dist(a) - dist(b))[0]
  if (first) return { x: first.x, y: first.y }
}

// Reassess the visible partner, boss or shutter opening on a reaction
// clock. Only use ordinary directional inputs and fire, never snap the sight.
function signal(g, s, delay, state) {
  if (!(++state.age % delay)) {
    const mate = g.players[1 - s.id]
    const gaps = g.finale?.phase === 3 && g.finale.gaps
    const x = gaps?.length
      ? gaps.reduce((a, b) => Math.abs(a.x - mate.x) < Math.abs(b.x - mate.x) ? a : b).x
      : mate.x
    state.target = opt.share && visibleTarget(g, s)
    const dx = (state.target?.x ?? x) - s.x, dy = (state.target?.y ?? mate.y) - s.y
    state.move = Math.sign(dx)
    state.y = Math.sign(dy)
    state.horizontal = Math.abs(dx) < 12 ? 0 : Math.round(Math.abs(dx) / 4)
    state.vertical = Math.abs(dy) < 12 ? 0 : Math.round(Math.abs(dy) / 4)
  }
  const u = blank()
  if (state.age < delay) return u
  u.fire = true
  if (state.horizontal-- > 0) u.move = state.move
  if (state.vertical-- > 0) {
    u.hold = state.y < 0
    u.down = state.y > 0
  }
  return u
}

function attempt(a, id, retry) {
  const g = a.g,
    level = g.level
  const state = g.players.map(() => ({ retry, persistent: !!opt.persistent }))
  leg = {
    num: level + (g.loop ? 24 : 0),
    job: g.job,
    boss: bossFight(g),
    retry,
    frames: 0,
    active: 0,
    team: 0,
    p: g.players.map((p) => ({
      damage: 0,
      boss: 0,
      down: 0,
      longest: 0,
      lastHeart: 0,
      spotFrames: 0,
      sharedShots: 0,
      calls: 0,
      exits: 0,
      longestWithHeart: 0,
      saves: 0,
      returns: 0,
      links: 0,
      boosts: 0,
      pickups: 0,
      after: 0,
      hp: p.hp,
    })),
  }
  const streak = [0, 0],
    payable = [0, 0],
    startTeam = g.teamFinishes || 0
  let aiming
  for (let f = 0; f < 60 * 150 && a.screen === 'play' && level === g.level; f++) {
    if (g.guardian) leg.boss = true
    const commands = g.players.map((p) => (p.id === id ? novice : expert)(g, p, f, state[p.id]))
    if (!g.finish && !g.freeze && g.players.some((p) => p.hp)) {
      leg.active++
      for (const p of g.players) {
        const s = leg.p[p.id]
        if (p.hp) streak[p.id] = payable[p.id] = 0
        else {
          s.down++
          s.longest = Math.max(s.longest, ++streak[p.id])
          // Keep every frame in the headline wait, including time when
          // a rescue would have spent the team's last heart.
          if (g.rescues && g.players[1 - p.id].hp <= 1) {
            s.lastHeart++
            payable[p.id] = 0
          } else s.longestWithHeart = Math.max(s.longestWithHeart, ++payable[p.id])
        }
      }
    }
    const s = g.spotter
    const mate = s && g.players[1 - s.id]
    const shots = mate?.shots
    const before = g.spotPlays, exits = g.exitCalls
    if (!s) aiming = null
    else if (!g.freeze) {
      leg.p[s.id].spotFrames++
      if (opt.spot || opt.share) {
        if (aiming?.id !== s.id) aiming = { id: s.id, age: 0 }
        commands[s.id] = signal(g, s, s.id === id ? 24 : 12, aiming)
        // Only replace a shot the survivor already planned. Do not
        // mutate commands held across frames by the novice policy.
        const target = aiming.target, u = commands[mate.id]
        if (target && s.signal && !s.route && g.finale?.phase !== 3 &&
            u.fire && !u.kick && !u.down && !mate.kickBuf &&
            Math.hypot(target.x - s.x, target.y - s.y) < 24 &&
            Math.hypot(mate.x - s.x, mate.y - s.y) >= 12)
          commands[mate.id] = { ...u, link: true, fire: false, angle: null }
      }
    }
    tick(a, commands)
    if (s && level === g.level) {
      if (commands[mate.id].link && mate.shots > shots) leg.p[s.id].sharedShots++
      leg.p[s.id].calls += g.spotPlays - before
      leg.p[s.id].exits += g.exitCalls - exits
    }
    a.sounds.length = g.sounds.length = 0
    leg.frames++
  }
  leg.team = (g.teamFinishes || 0) - startTeam
  for (const p of leg.p) for (const k of ['damage', 'boss', 'after']) p[k] = +p[k].toFixed(2)
  leg.outcome = g.level !== level || g.mode === 'draft' ? 'clear' : g.mode === 'play' ? 'timeout' : g.mode
  if (opt.verbose || leg.outcome === 'timeout')
    console.log(
      leg.num,
      leg.job,
      leg.outcome,
      leg.frames,
      g.players.map((p) => [Math.round(p.x), Math.round(p.y), p.hp]),
      g.done,
      g.total,
      leg.p.map((p) => [Math.round(p.damage), p.down, p.saves, p.returns]),
    )
  return leg
}
function ride(index, id) {
  const seed = 100000 + ((296542 + index * 104729) % 900000)
  const a = launch(seed),
    attempts = []
  let retry = 0
  while (a.screen === 'play') {
    assert.ok(attempts.length < 48 * (1 + retries))
    const s = attempt(a, id, retry)
    attempts.push(s)
    if (s.outcome === 'dead' && retry < retries && canRetryBoss(a)) {
      pick(a, choices(a).indexOf('Retry boss'))
      assert.equal(a.g.level + (a.g.loop ? 24 : 0), s.num)
      retry++
      continue
    }
    if (s.outcome === 'win' && s.num === 24) pick(a, choices(a).indexOf('Loop 1'))
    else if (s.outcome !== 'clear') break
    retry = 0
    for (let k = 0; a.screen !== 'play'; k++) {
      assert.ok(k < 12, a.screen)
      if (a.screen === 'evolve') {
        const seat = nextSmith(a.g).id
        pick(a, (index + (opt.swap ? 1 - seat : seat)) % 3)
      } else if (a.screen === 'signal') {
        pick(a, a.g.loop && a.g.signal.id === 'night' ? 1 : choices(a).length - 1)
      } else pick(a, a.screen === 'draft' ? index % 3 : 0)
    }
    assert.equal(a.g.level + (a.g.loop ? 24 : 0), s.num + 1)
  }
  const last = attempts.at(-1)
  if (last.outcome === 'win') {
    assert.equal(last.num, 48)
    assert.equal(last.job, 'conductor')
    assert.equal(a.g.profile.miles, 48)
  }
  const result = {
    index,
    seed,
    id,
    persistent: !!opt.persistent,
    share: !!opt.share,
    swap: !!opt.swap,
    difficulty: a.g.difficulty,
    paths: a.g.players.map((p) => p.evolution),
    outcome: last.outcome,
    level: last.num,
    attempts,
  }
  console.log(
    seed,
    'beginner P' + (id + 1),
    result.outcome,
    last.num,
    last.job,
    'retries',
    attempts.length - last.num,
  )
  return result
}
if (opt.out) writeFileSync(opt.out, '')
for (let i = offset; i < n + offset; i++)
  for (const id of seats) {
    const run = ride(i, id)
    if (opt.out) appendFileSync(opt.out, JSON.stringify(run) + '\n')
  }
