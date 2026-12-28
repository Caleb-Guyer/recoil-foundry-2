// Run fresh careers with a deliberately limited controller, no browser or input devices.
// node tests/first-trip.mjs --n 24 --out trips.json
// --source ../../release42-src compares against a different build with identical input rules.
// --cues ../../release42-src swaps just the displayed boss calls, keeping all five lead-in legs.
// --hold tests players who follow movement cues but never release the trigger in a boss fight.
// --firestorm .. replays just leg four with a range of wall reactions.
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'

const { values: opt } = parseArgs({
  options: {
    source: { type: 'string', default: '..' },
    crew: { type: 'string' },
    cues: { type: 'string' },
    hold: { type: 'boolean', default: false },
    still: { type: 'boolean', default: false },
    brace: { type: 'boolean', default: false },
    firestorm: { type: 'string' },
    n: { type: 'string', default: '24' },
    offset: { type: 'string', default: '0' },
    out: { type: 'string' },
    cap: { type: 'string', default: '24' },
  },
})
const load = (name) => import(new URL(opt.source + '/' + name + '.js', import.meta.url))
const { model, act, tick, choices } = await load('session')
const { blank, midbosses } = await load('catalog')
const { pilotOrder, rivalCue } = await import(
  new URL((opt.cues || opt.source) + '/show-view.js', import.meta.url)
)
const { technique, controls } = await load('onboarding')
const { finalOrder } = await load('pilot-hud')
const saves = new Map()
globalThis.localStorage = {
  getItem: (key) => saves.get(key) ?? null,
  setItem: (key, v) => saves.set(key, v),
}

// Sample visible positions and HUD calls from game state every 14-23 frames.
// Always use stock auto aim and a fixed card position for each career.
// Follow the visible objective or run right. Boss reactions use the
// simulation's current attack state, so they assume a successful read.
// No advance knowledge of spawns, aim vectors, counters or safe coordinates.
function tryKeys(g, p, f, state) {
  if (!p.hp) return blank()
  const u = { ...blank(), fire: true }
  if (opt.still && g.level === 6) return u
  const dir = (dx) => (Math.abs(dx) > 20 ? Math.sign(dx) : 0)
  const key = g.drops.find((d) => d.kind === 'key' && d.x >= g.cam && d.x < g.cam + 512)
  const target =
    (p.id && g.brake?.twin) || g.brake || key || g.post || g.drops.find((d) => d.kind === 'ore')
  const boss = g.foes.some((e) => e.boss && e.hp > 0)
  const cue = g.show && rivalCue(g)
  const call = g.show
    ? pilotOrder(g.show, p, cue) || (opt.brace && cue.action === 'HOLD THE GAP' ? 'WAIT' : '')
    : g.finale?.heart &&
      finalOrder(
        g,
        p,
        g.foes.find((e) => e.boss),
      )
  if (call && call !== 'MISSED') {
    u.move = call === 'GO RIGHT' ? 1 : call === 'GO LEFT' ? -1 : 0
    u.jump = call === 'JUMP'
    u.kick = call === 'KICK'
    u.drop = call === 'DROP'
    u.fire = opt.hold || call === 'TAP FIRE' || call === 'FIRE'
    if (!opt.hold && call === 'TAP FIRE') state.tapUntil = f + 7
  } else if (target) {
    u.move = dir(target.x - p.x)
    if (target.y < p.y - 27) {
      u.jump = p.ground
      u.down = !p.ground && target.y < p.y - 55
    } else if (target.y > p.y + 24) {
      u.drop = p.ground
      u.fire = false
    }
  } else if (boss || g.arena) {
    if (p.x < 80) state.dir = 1
    if (p.x > 432) state.dir = -1
    u.move = state.dir
    u.jump = p.ground && f > state.next
    if (u.jump) state.next = f + 70 + p.id * 15
    u.special = f > 130 && !p.usedCore
  } else {
    u.move = 1
    const gate = g.gates.find((d) => !d.open)
    if (gate?.target?.vault && gate.target.mark && gate.x - p.x < 100) u.kick = true
    if (g.gaps.some((b) => b.x - p.x > 0 && b.x - p.x < 90)) u.jump = p.ground
    if (p.x - state.x < 4 && f > 150 && !u.kick && p.ground) u.jump = true
  }
  if (!g.arena || g.job === 'tower') {
    const action = technique(g, p)
    if (controls(g, p, false, action).some(([, label]) => label === 'Release fire'))
      state.wait = f + 90
    if (f < state.wait && !u.down) u.fire = false
  }
  state.x = p.x
  if (u.jump) state.jumpUntil = f + 30
  u.hold = f < state.jumpUntil
  return u
}
function ride(i, crew) {
  saves.clear()
  const a = model()
  const seed = 100000 + ((296542 + i * 104729) % 900000)
  const choose = (k) => {
    for (let j = 0; j < 35; j++) tick(a)
    act(a, 'Enter', k)
  }
  const old = Math.random
  Math.random = () => (seed - 100000 + 0.125) / 900000
  try {
    choose(crew - 1)
    choose(0)
  } finally {
    Math.random = old
  }
  assert.ok(a.g.firstStops && a.g.seed === seed && a.g.difficulty === 0)
  const legs = []
  while (a.screen === 'play' && legs.length < Number(opt.cap)) {
    const g = a.g
    if (opt.firestorm && g.level === 4) return { i, g }
    const leg = {
      level: g.level,
      job: g.job,
      mod: g.mod,
      start: g.players.map((p) => p.hp),
      damage: {},
      counters: 0,
    }
    legs.push(leg)
    const pilots = g.players.map((p) => ({
      u: blank(),
      dir: 1,
      next: 80 + p.id * 23,
      x: 0,
      delay: 14 + ((i * 7 + p.id * 3) % 10),
    }))
    for (let f = 0; f < 60 * 90 && a.screen === 'play' && g.level === leg.level; f++) {
      const buttons = g.players.map((p) => {
        const m = pilots[p.id]
        const read = f % m.delay === 0
        if (read) {
          const prev = m.u
          m.tapUntil = 0
          m.u = tryKeys(g, p, f, m)
          for (const k of ['jump', 'drop', 'special', 'kick']) if (prev[k]) m.u[k] = false
        }
        return read
          ? m.u
          : {
              ...m.u,
              fire: m.u.fire && (!m.tapUntil || f < m.tapUntil),
              jump: false,
              kick: false,
              drop: false,
              special: false,
            }
      })
      const phase = g.show
        ? (g.show.act ? g.show.kind : 'stripe') + (g.show.index + 1)
        : g.showDone ? 'after' : 'field'
      const before = g.damageTaken
      const strike = g.show
      if (g.finish > 0) {
        leg.t = +g.clock.toFixed(1)
        leg.end = g.players.map(p => p.hp)
        leg.done = g.done
        leg.total = g.total
      }
      tick(a, buttons)
      if (strike) {
        leg.reached = Math.min(strike.count, strike.index + 1)
        leg.counters = strike.returned
      }
      if (g.damageTaken > before)
        leg.damage[phase] = (leg.damage[phase] || 0) + g.damageTaken - before
      a.sounds.length = g.sounds.length = 0
    }
    if (g.level !== leg.level) {
      leg.status = 'clear'
      continue
    }
    Object.assign(leg, {
      t: +g.clock.toFixed(1),
      end: g.players.map((p) => p.hp),
      done: g.done,
      total: g.total,
      status: a.screen === 'play' ? 'stuck' : a.screen === 'over' ? g.mode : 'clear',
    })
    if (leg.status !== 'clear' || legs.length >= Number(opt.cap)) break
    for (let j = 0; a.screen !== 'play' && j < 8; j++) {
      if (a.screen === 'signal') choose(choices(a).length - 1)
      else if (a.screen === 'draft') choose(i % 3)
      else choose(0)
    }
    assert.equal(a.screen, 'play')
  }
  return { seed, crew, legs }
}
for (const v of [opt.n, opt.cap, opt.offset]) assert.ok(Number.isSafeInteger(+v) && +v >= 0)
assert.ok(+opt.n && +opt.cap && +opt.cap <= 24)
const runs = []
if (opt.crew) assert.ok(['1', '2'].includes(opt.crew))
for (const crew of opt.firestorm ? [2] : opt.crew ? [+opt.crew] : [1, 2]) {
  const group = []
  for (let i = +opt.offset; i < +opt.offset + +opt.n; i++) group.push(ride(i, crew))
  if (opt.firestorm) {
    const { firestorm } = await import('./first-firestorm.mjs')
    const result = await firestorm(
      group.filter((r) => r.g),
      opt.firestorm,
    )
    console.table(result.summary)
    if (opt.out) writeFileSync(opt.out, JSON.stringify(result, null, 2))
    continue
  }
  const boss = group.map((x) => x.legs[5]).filter(Boolean)
  const total = (arr) => arr.filter((x) => x.status === 'clear' || x.status === 'win').length
  const regular = group.flatMap((r) => r.legs.filter((x) => x.level < 6))
  console.log({
    crew,
    n: group.length,
    reached: boss.length,
    bossClears: total(boss),
    cleared: Array.from({ length: +opt.cap }, (_, i) =>
      total(group.map((r) => r.legs[i]).filter(Boolean)),
    ),
    losses: Object.fromEntries(
      [...new Set(regular.map((x) => x.job))].sort().map((j) => {
        const jobs = regular.filter((x) => x.job === j)
        return [j, jobs.length - total(jobs) + '/' + jobs.length]
      }),
    ),
    bosses: Object.fromEntries(
      midbosses.map((j) => {
        const b = boss.filter((x) => x.job === j)
        return [j, total(b) + '/' + b.length]
      }),
    ),
    counters: boss.reduce((n, x) => n + x.counters, 0),
  })
  runs.push(...group)
  if (opt.out) writeFileSync(opt.out, JSON.stringify(runs, null, 2))
}
