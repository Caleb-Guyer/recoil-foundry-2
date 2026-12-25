import test from 'node:test'
import { model, act, choices } from '../session.js'
import { machine } from '../view.js'
import assert from 'node:assert/strict'
import { start, addFoe, stage } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { observeRun, intel, adapt, decide } from '../instinct.js'
import { stepMob } from '../mob-ai.js'
import { step } from '../sim.js'
import { preparePressure, tickPressure } from '../pressure.js'

const kinds = ['hound', 'bull', 'mole', 'wasp', 'gunner', 'kite']
function prepare(kind, fly = false, crew = 1) {
  const g = start(77643, Array(crew).fill('rivet'), fresh(), false, false)
  Object.assign(g, {
    level: 15,
    job: 'duel',
    arena: true,
    cam: 0,
    left: 8,
    right: 504,
    foes: [],
    tiles: [],
    width: 512,
    pressure: null,
    raid: null,
    incident: null,
    mod: 'normal',
    total: 10,
    done: 0,
  })
  const [p, q] = g.players
  const e = addFoe(
    g,
    kind,
    ['mole', 'kite'].includes(kind) ? 246 : 290,
    ['kite', 'wasp'].includes(kind) ? 117 : null,
  )
  Object.assign(e, { veteran: false, cd: 0, awake: true, scoutUntil: 220 })
  for (let n = 0; n < 96; n++) {
    Object.assign(p, { x: fly ? 20 + n * 2 : 210, y: fly ? 93 : 234, vx: fly ? 120 : 0, vy: 0 })
    if (q) Object.assign(q, { x: 463, y: 234, vx: 0, vy: 0 })
    observeRun(g)
  }
  Object.assign(p, { x: 210, y: 205, vx: 0, vy: 0, inv: 0 })
  observeRun(g)
  const warnings = [],
    shots = [],
    hits = []
  const attack = {
    warn(g, ...v) {
      warnings.push(v)
    },
    shot(g, ...s) {
      shots.push(s)
    },
    hurt(g, q) {
      hits.push(q.id)
    },
    sound() {},
    dt: 1 / 60,
  }
  const tick = (rate = 1) => stepMob(g, e, p, rate / 60, attack)
  return { g, e, p, q, warnings, shots, hits, tick, attack }
}

for (const kind of kinds) {
  test(kind + ' changes the committed path when only the history changes', () => {
    const attack = (fly) => {
      const { e, tick, warnings } = prepare(kind, fly)
      tick()
      assert.ok(e.tactic)
      assert.ok(warnings.length)
      // Remove the small initial steering step and compare the routes.
      return [e.goal, e.rise, e.angle, e.volley]
    }
    assert.notDeepEqual(attack(true), attack(false))
    assert.deepEqual(attack(false), attack(false))
  })
  test(
    kind + ' gives the full tell at maximum speed and after thawing, then honors its marks',
    () => {
      for (const k of [1, 0.46])
        for (const fly of [false, true]) {
          const { tick, e, p, shots, warnings } = prepare(kind, fly)
          tick(k * 1.456)
          const delay = warnings[0].at(-1)
          assert.ok(delay >= 0.52)
          Object.assign(p, { x: 497, y: 57, vx: -220, vy: 180 })
          let n = 0
          while (e.mode === 'wind' && n++ < 132) tick(1.456)
          assert.ok(n / 60 >= delay - 1e-6 && n / 60 <= delay + 0.017)
          if (e.mode === 'rush') {
            const last = warnings.at(-1)
            assert.equal(e.goal, last[2])
            while (e.mode === 'rush' && n++ < 210) tick(1.456)
            assert.equal(e.x, last[2])
          } else {
            assert.equal(shots.length, warnings.length)
            for (const [i, [x, y, u, v]] of warnings.entries()) {
              const angle = Math.atan2(v - y, u - x)
              assert.ok(Math.cos(angle - shots[i][2]) > 0.999999)
            }
            if (e.tactic === 'DEAD CENTER') assert.equal(shots.length, 1)
          }
        }
    },
  )
}
test('a pushed elite drops its old sight line and needs a new windup', () => {
  const { e, g, shots, tick, warnings } = prepare('gunner')
  e.elite = true
  tick()
  assert.equal(e.mode, 'wind')
  g.left = 329
  tick()
  assert.equal(e.mode, 'idle')
  assert.equal(shots.length, 0)
  assert.ok(e.cd > 0)
  assert.equal(e.flareUntil, 0)
  assert.ok(warnings.length)
})
test('a patrol warning follows the actual clock as ice starts, thaws or the windup is interrupted', () => {
  const { g, e } = prepare('gunner')
  g.job = 'siege'
  g.mod = 'fast'
  g.challenge = true
  const frame = () => step(g, [blank()])
  frame()
  assert.equal(e.mode, 'wind')
  const lines = () => g.fx.filter((f) => f.patrol === e.uid)
  assert.ok(lines().length)
  e.ice = 0.24
  for (let i = 0; i < 21; i++) {
    frame()
    for (const f of lines()) assert.ok(Math.abs(f.life / f.dur - e.cd / e.duration) < 1e-6)
  }
  assert.ok(lines().length)
  e.mode = 'idle'
  e.cd = 1
  frame()
  assert.equal(lines().length, 0)
})
test('an uninterrupted escape gets passed to the next attacker, then fades', () => {
  for (const lost of [0, 1]) {
    const { g, e, p } = prepare('gunner')
    const t = adapt(g, e, p)
    assert.ok(t)
    assert.equal(adapt(g, { ...e, uid: 550 }, p), null)
    p.hp -= lost
    for (let n = 0; n < 30; n++) {
      p.x -= 2
      observeRun(g)
    }
    assert.equal(t.slip, lost ? 0 : -1)
    for (let n = 0; n < 191; n++) observeRun(g)
    assert.equal(t.slip, 0)
  }
})
test('crew histories are separate, and a rescue leaves no false escape trail', () => {
  const { g, p, q } = prepare('gunner', true, 2)
  assert.ok(intel(g, p).air > 0.9 && intel(g, q).air < 0.1)
  assert.ok(intel(g, p).spread > 0.9)
  p.hp = 0
  observeRun(g)
  p.hp = 1
  p.x = 450
  p.y = 236
  observeRun(g)
  assert.equal(intel(g, p).dx, 0)
  assert.equal(intel(g, p).dy, 0)
  assert.equal(intel(g, p).spread, 0)
  for (let n = 0; n < 240; n++) observeRun(g)
  assert.ok(intel(g, p).air < 0.1 && intel(g, p).stack > 0.9)
})
test('departures keep habits but discard old coordinates, marks and cooldowns', () => {
  const { g, p, e } = prepare('gunner', true)
  adapt(g, e, p)
  stage(g, { scene: 1, job: 'duel', mod: 'normal' })
  observeRun(g)
  const t = intel(g, g.players[0])
  assert.ok(t.air > 0.9)
  assert.equal(t.dx, 0)
  assert.equal(g.scout.relay, null)
  assert.equal(g.scout.next, 0)
  const next = start(g.seed, ['rivet'], g.profile, false, false)
  assert.equal(intel(next, next.players[0]), null)
})
test('the tutorial, fresh starts and both finales keep their own pacing', () => {
  const g = start(112, ['rivet'], fresh(), false, true)
  const [p] = g.players
  for (let n = 0; n < 41; n++) observeRun(g)
  g.intro = false
  assert.equal(intel(g, p), null)
  g.intro = true
  observeRun(g)
  assert.equal(intel(g, p), null)
  g.intro = false
  assert.ok(intel(g, p))
  const age = g.scout.turn
  for (const job of ['boss', 'ghost']) {
    g.job = job
    observeRun(g)
    assert.equal(g.scout.turn, age)
    assert.equal(intel(g, p), null)
  }
})
test('a patrol cannot stack another response on a hazard, wreck or raid', () => {
  const { g, e, p } = prepare('gunner')
  g.pressure = { event: {} }
  assert.equal(adapt(g, e, p), null)
  g.pressure = { fuse: {} }
  assert.equal(adapt(g, e, p), null)
  g.pressure = null
  g.raidEvent = {}
  assert.equal(adapt(g, e, p), null)
  g.raidEvent = null
  assert.ok(adapt(g, e, p))
})
test('a private choice stream changes between seeds without spending draft or ally rolls', () => {
  const { g, e } = prepare('gunner')
  const rng = g.rng
  const a = { ...e },
    b = { ...e, uid: 999 },
    c = { ...e }
  const stream = (actor) => Array.from({ length: 12 }, () => decide(g, actor, 'test'))
  const first = stream(a)
  assert.notDeepEqual(stream(b), first)
  assert.deepEqual(stream(c), first)
  assert.equal(g.rng, rng)
  g.seed++
  assert.notDeepEqual(stream(e), first)
})
test('late train posts lead a sprint, keep their marks, and leave a safe gap', () => {
  const { g, p, attack, hits } = prepare('gunner', true)
  g.level = 21
  for (let n = 0; n < 80; n++) {
    p.x = 40 + n * 2
    p.vx = 120
    p.y = 234
    observeRun(g)
  }
  let event
  for (let i = 0; i < 48; i++) {
    g.seed++
    g.pressure = preparePressure(g, false)
    g.pressure.at = 0
    tickPressure(g, [p], attack)
    event = g.pressure.event
    if (event?.type === 'posts') break
  }
  assert.equal(event?.type, 'posts')
  const [x, y] = event.posts
  assert.ok(x > p.x && Math.abs(x - y) > 113)
  p.x = (x + y) / 2
  for (let n = 0; n < 60; n++) tickPressure(g, [p], attack)
  assert.deepEqual(event.posts, [x, y])
  assert.equal(hits.length, 0)
  p.x = x
  tickPressure(g, [p], attack)
  assert.deepEqual(hits, [p.id])
})

test('the ride journal can show both pilots and the last response without creating a signal', () => {
  const { g, tick } = prepare('gunner', true, 2)
  tick()
  const a = model()
  Object.assign(a, { screen: 'pause', g, cursor: 0, age: 1 })
  assert.equal(g.scout.lastSeen.kind, 'gunner')
  assert.equal(g.scout.pilots.length, 2)
  assert.equal(g.journal.length, 0)
  act(a, 'KeyR')
  assert.equal(a.screen, 'journal')
  assert.deepEqual(choices(a), ['Patrol report'])
  act(a, 'KeyR')
  assert.equal(a.screen, 'pause')
  assert.equal(g.journal.length, 0)
})
test('the lasso is drawn on the locked coordinates as the trolley moves away', () => {
  const { g } = prepare('gunner')
  const e = addFoe(g, 'marshal', 398, 203)
  e.loop = { x: 121, y: 140, t: 0.43, r: 54, span: 0.92 }
  const center = []
  let moved = false
  const ctx = {
    save() {},
    restore() {},
    scale() {},
    rotate() {},
    translate() {
      moved = true
    },
    fillRect(x, y, w, h) {
      if (!moved && y === 140 && w === 109) center.push(x + 54)
    },
  }
  for (const x of [398, 84]) {
    moved = false
    e.x = x
    machine(ctx, g, e, 0)
  }
  assert.deepEqual(center, [121, 121])
})
