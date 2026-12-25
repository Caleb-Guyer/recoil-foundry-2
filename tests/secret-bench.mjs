// Detached simulations, 60 Hz. Examples from the project root
// node tests/secret-bench.mjs --group route
// node tests/secret-bench.mjs --group late --bot fast --crew 2 --n 8
// --group route runs a pair of real jobs, seed 42 onward, with each preview
// team following one branch. --group tour rotates the teams across branches.
// For independent tests across these two groups, start tour at --offset 7.
// --group early and --group late skip the approach and control entry health.
// Results distinguish missed approaches, actual deaths and timeouts.
// --bot tech uses the earlier campaign controller. --bot fast, slow, fast/slow
// or slow/fast changes only boss inputs, never the route approach or game speed.
// --bot reader adds a timed running start and reads the pause ticks.
// Use --root <path to a previous build> for the paired baseline.
// --offset chooses a fresh seed block. --out writes every fight including misses.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { control } from './campaign.mjs'

const s = { type: 'string' }
const { values: o } = parseArgs({
  options: { group: s, n: s, offset: s, root: s, bot: s, crew: s, boss: s, out: s },
})
const root = o.root ? pathToFileURL(resolve(o.root) + '/') : new URL('../', import.meta.url)
const load = (name) => import(new URL(name + '.js', root))
const { start, stage, fit, choose, addFoe } = await load('run')
const { api, step } = await load('sim')
const { fresh, coreKeys, guns, mods } = await load('catalog')
const { sidingOffer } = await load('sidings')
const { takeSpecimen } = await load('specimens')
const { decide } = await load('signals')
const { startGuardian } = await load('guardians')
const { mutationIds, starters } = await load('mutations')
const bot = o.bot ?? 'tech'
assert.ok(
  bot === 'tech' || bot === 'reader' || /^(fast|slow)(\/(fast|slow))?$/.test(bot),
  'Unknown controller',
)
const createPilot =
  bot === 'tech'
    ? null
    : bot === 'reader'
      ? (await import('./secret-reader.mjs')).createReader
      : (await import('./secret-pilot.mjs')).createPilot
const teams = [
  ['arsenal', 'heart'],
  ['boiler', 'scrap'],
  ['echo', 'wraith'],
]
const bosses = ['loom', 'bells', 'mint']

// The original two-leg controls. Chase the specimen and switch key through
// movement alone. The side objective happens at normal speed.
function input(g, p, i) {
  const u = control(g, p, 'tech', i)
  const o = g.specimen
  if (o && p.id === 0 && p.x > o.x - 112 && p.x < o.x + 28) {
    const d = o.x - p.x
    u.jump = p.ground && p.y - o.y > 12
    u.hold = true
    u.move = d - p.vx * 0.14 > 0 ? 1 : -1
    u.kick = false
    u.drop = p.ground && p.y < o.y - 14
    if (u.jump || !p.ground) u.fire = false
  }
  const key = g.switchKey
  if (key && p.x > key.x - 135) {
    const dx = key.x - p.x - p.vx * 0.14
    u.move = Math.abs(dx) > 8 ? Math.sign(dx) : 0
    u.hold = true
    const high = p.y - key.y
    u.jump = p.ground && high > 28
    u.drop = p.ground && high < -16
    u.down = high > 24 && (u.jump || p.vy > -160)
    u.fire = u.down
    u.special = false
    u.kick = false
    if (u.down) u.angle = Math.PI / 2
  }
  if (g.siding?.bells && i % 240 < 165) {
    const bell = g.siding.bells.find((v) => v.owner == null)
    if (bell) {
      u.fire = true
      u.angle = Math.atan2(bell.y - p.y, bell.x - p.x)
    }
  }
  return u
}

function reach(seed, crew, team) {
  const g = start(seed, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true, {
    mutations: teams[team].slice(0, crew),
  })
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 4200 && g.mode === 'play'; i++) {
      step(
        g,
        g.players.map((p) => input(g, p, i)),
      )
      g.sounds.length = 0
      if (g.guardian) return { g, frame: i + 1 }
    }
    if (g.mode !== 'draft')
      return { miss: g.mode === 'dead' ? 'approach death' : 'approach timeout' }
    while (g.splices?.length) {
      const q = g.splices[0]
      const id = ['echo', 'boiler', 'arsenal'][seed % 3]
      takeSpecimen(g, Math.max(0, q.options.indexOf(id)))
    }
    if (g.signal) decide(g, 2)
    if (!sidingOffer(g)) return { miss: 'no key' }
    choose(g, 0, true)
  }
  throw Error('Expected guardian')
}

// Controlled starts after the objective. Both modes start at full health.
// The same kit visits all three arenas for a given index.
function isolated(seed, crew, boss, i, late) {
  const slots = Array.from({ length: crew }, (_, j) => i + 3 * j)
  const g = start(
    seed,
    slots.map((n) => Object.keys(guns)[n % 8]),
    fresh(),
    false,
    false,
    {
      cores: slots.map((n) => coreKeys[n % 6]),
      mutations: slots.map((n) => mutationIds[n % 6]),
    },
  )
  const level = late ? 20 : 2
  const parts = late
    ? [
        'smart',
        'big',
        'echo',
        'clock',
        'split',
        'ice',
        'ember',
        'bounce',
        'chain',
        'pierce',
        'impact',
        'skip',
        ...[
          ['shell', 'shield', 'thorns', 'orbit'],
          ['wings', 'cloud', 'charge', 'jet'],
          ['clutch', 'hook', 'hot', 'bat'],
          ['skate', 'stomp', 'shock', 'shell'],
        ][i % 4],
      ]
    : ['smart', 'split']
  for (const id of parts) {
    assert.ok(mods[id], id)
    fit(g, id)
  }
  if (late) {
    for (const p of g.players) {
      p.genes = {}
      for (let k = 0; k < 3; k++) {
        const id = mutationIds[(slots[p.id] + k) % 6]
        p.genes[id] = k ? 1 : 2
        if (k) g.cargo[starters[id]] = (g.cargo[starters[id]] || 0) + 1
      }
    }
    Object.assign(
      g.cargo,
      [
        { wasp: 3, hive: 2, prism: 2, lens: 2 },
        { shell: 2, mirror: 2, drum: 2, clap: 2 },
        { needle: 3, spool: 1, planet: 2, comet: 2 },
        { kite: 2, anchor: 2, wick: 2, ice: 2 },
      ][i % 4],
    )
    g.rideTicks = 32 * 60 * (6 + (i % 7))
  }
  g.sidingPass = boss
  g.level = level - 1
  g.mode = 'draft'
  g.choices = [{ job: 'locks' }]
  const card = sidingOffer(g)
  assert.ok(card)
  stage(g, card)
  g.done = g.total
  g.clock = 12 + (i % 6)
  for (const p of g.players) p.x = 50 + ((i * 71 + p.id * 173) % 409)
  const e = startGuardian(g, api, addFoe)
  assert.ok(e)
  assert.ok(g.players.every((p) => p.hp === p.max))
  return { g, frame: Math.round(g.clock * 60) }
}

const hp = (g) => g.players.map((p) => p.hp)
const round = (n) => Math.round(100 * n) / 100
function play({ g, frame }, real) {
  const trained =
    bot === 'reader' ? createPilot() : createPilot?.(bot.includes('/') ? bot.split('/') : bot)
  const e = g.foes.find((e) => e.guardian)
  assert.equal(e.max, Math.round((925 + 22 * g.level) * (g.players.length === 2 ? 1.53 : 1)))
  const initial = hp(g),
    harm = g.damageTaken,
    startTime = g.clock
  const prev = [...initial]
  let downs = 0,
    revives = 0,
    n = 0,
    counters = 0
  while (g.mode === 'play' && !g.guardian.defeated && n < 90 * 60) {
    const u = trained
      ? trained(g, n)
      : g.players.map((p) => (real ? input(g, p, n + frame) : control(g, p, 'tech', n + frame)))
    assert.equal(u.length, g.players.length)
    const h = g.guardian,
      vulnerable = h.counter
    step(g, u)
    // A successful kick closes the counter window without starting the
    // primary strike. A later braced pattern can also be scripted.
    if (vulnerable && !h.counter && !h.live) counters++
    for (const p of g.players) {
      if (!p.hp && prev[p.id] > 0) downs++
      if (p.hp && !prev[p.id]) revives++
      prev[p.id] = p.hp
      assert.ok(Number.isFinite(p.hp + p.x + p.y + e.hp))
    }
    n++
    g.sounds.length = 0
  }
  // A lethal hit on the same tick as the final pilot's death does not pay.
  // Wait for the actual chest, excluding the clear animation from fight time.
  const seconds = round(g.clock - startTime)
  if (g.guardian.defeated) {
    for (let i = 0; i < 180 && g.mode === 'play'; i++) step(g, [])
    assert.ok(g.mode === 'dead' || (g.mode === 'draft' && g.chest?.length === 2))
  }
  const outcome = g.mode === 'dead' ? 'loss' : g.mode === 'draft' ? 'win' : 'timeout'
  return {
    outcome,
    initial,
    remaining: hp(g),
    downs,
    revives,
    harm: g.damageTaken - harm,
    seconds,
    maxHP: e.max,
    bossHP: e.hp,
    rounds: g.guardian.round,
    counters,
    guns: g.players.map((p) => p.gun),
    mutations: g.players.map((p) => p.genes ?? p.mutation),
  }
}

const records = []
// Reproduce the 162 fights per crew size from playtest 24. The late
// stress set starts at 24 to rotate through a full set of new builds.
const matched = o.group === 'matched'
if (matched) assert.ok(o.n == null && o.offset == null, 'Matched uses fixed seeds')
const groups = matched
  ? ['route', 'tour', 'early', 'late']
  : o.group
    ? [o.group]
    : ['route', 'early', 'late']
for (const group of groups) {
  assert.ok(['route', 'tour', 'early', 'late'].includes(group))
  const real = group === 'route' || group === 'tour'
  const count = matched && group === 'late' ? 32 : +(o.n ?? (real ? 7 : 8)),
    offset = matched && group === 'tour' ? 7 : +(o.offset ?? 0)
  assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(offset) && offset >= 0)
  for (const crew of [1, 2])
    for (const [j, boss] of bosses.entries()) {
      if ((o.boss && o.boss !== boss) || (o.crew && +o.crew !== crew)) continue
      const groupRows = []
      for (let k = offset; k < offset + count; k++) {
        const i = matched && group === 'late' && k >= 8 ? k + 16 : k
        const seed = real ? 42 + i * 3 + j : 1347 + i * 4079
        const state = real
          ? reach(seed, crew, group === 'tour' ? i % 3 : j)
          : isolated(seed, crew, boss, i, group === 'late')
        if (state.g) assert.equal(state.g.siding.id, boss)
        const row = { bot, group, crew, boss, seed, ...(state.miss ? state : play(state, real)) }
        groupRows.push(row)
        records.push(row)
      }
      const fights = groupRows.filter((v) => v.outcome)
      const wins = fights.filter((v) => v.outcome === 'win')
      const losses = fights.filter((v) => v.outcome === 'loss')
      const avg = (fn) =>
        fights.length ? round(fights.reduce((a, v) => a + fn(v), 0) / fights.length) : null
      console.log(
        group,
        crew + 'p',
        boss,
        JSON.stringify({
          won: wins.length,
          lost: losses.length,
          timeout: fights.length - wins.length - losses.length,
          missed: groupRows.length - fights.length,
          downed: fights.filter((v) => v.downs).length,
          harm: avg((v) => v.harm),
          hpLeft: avg((v) => v.remaining.reduce((x, y) => x + y, 0)),
          seconds: avg((v) => v.seconds),
        }),
      )
    }
}
assert.ok(records.length)
if (matched)
  console.log(
    'Matched wins',
    records.filter((r) => r.outcome === 'win').length,
    'of',
    records.length,
  )
if (o.out) writeFileSync(o.out, JSON.stringify(records, null, 2))
