import test from 'node:test'
import assert from 'node:assert/strict'
import { start, addFoe } from '../run.js'
import { fresh } from '../catalog.js'
import { beasts, stepBeast, drawBeastField, beastDamage } from '../bestiary.js'
import { observeRun } from '../instinct.js'

const brush = {
  fillRect(...args) {
    assert.ok(args.every(Number.isFinite))
  },
}
function setup(
  kind,
  { flight = false, veteran = false, elite = false, duo = false, samePose = false } = {},
) {
  const g = start(77643, duo ? ['rivet', 'rail'] : ['rivet'], fresh(), false, false)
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
  })
  const [p, q] = g.players
  if (q) Object.assign(q, { x: 422, y: 225 })
  const e = addFoe(g, kind, 262, null, elite)
  if (e.fly) e.y = 166
  // A point machine always takes a read at its first available tell.
  Object.assign(e, { veteran, cd: 0, scoutUntil: 220 })
  for (let n = 0; n <= 90; n++) {
    Object.assign(p, {
      x: flight ? 210 - (90 - n) * 2 : 210,
      y: flight ? 106 : 219,
      vx: flight ? 120 : 0,
      vy: 0,
    })
    observeRun(g)
  }
  if (samePose) Object.assign(p, { x: 210, y: 203, vx: 0, vy: 0 })
  const shots = [],
    hits = []
  const attack = {
    hurt(g, p) {
      hits.push(p.id)
    },
    shot(g, x, y, angle, v, r) {
      shots.push({ x, y, angle, v, r })
    },
  }
  function step(rate = 1) {
    const rng = g.rng
    observeRun(g)
    stepBeast(g, e, p, rate / 60, attack)
    drawBeastField(brush, g, e, e.time)
    assert.ok(Number.isFinite(e.x + e.y + e.cd))
    assert.equal(g.rng, rng)
  }
  function until(mode) {
    for (let n = 0; n < 240 && e.mode !== mode; n++) step()
    assert.equal(e.mode, mode, kind)
  }
  return { g, e, p, q, hits, shots, step, until }
}
const geometry = (e) => structuredClone([e.from, e.to, e.plan, e.crossfire, e.twin])
test('Identical positions and seed, different flight histories change all eight attack geometries', () => {
  for (const kind of Object.keys(beasts)) {
    const trials = [false, true, true].map((flight) => setup(kind, { flight, samePose: true }))
    for (const { g, e, p, step, shots, hits } of trials) {
      const health = e.hp
      step(0.46)
      assert.ok(e.plan && e.tactic, kind)
      assert.equal(e.mode, 'wind')
      assert.equal(g.scout.alert.cue, e.tactic)
      const lock = geometry(e)
      Object.assign(p, { x: 401, y: 42, vx: -186 })
      for (let f = 0; f < 30; f++) step(1.456)
      assert.equal(e.mode, 'wind', kind)
      assert.equal(e.hp, health)
      assert.equal(shots.length + hits.length, 0)
      assert.deepEqual(geometry(e), lock)
      JSON.stringify(g)
    }
    const [ground, air, copy] = trials.map((t) => geometry(t.e))
    assert.deepEqual(air, copy)
    assert.notDeepEqual(ground, air, kind)
  }
})
test('Bell jar leaves its mint eye safe during a closing ring', () => {
  const { e, p, q, hits, until } = setup('jelly', { duo: true })
  until('pulse')
  assert.ok(e.plan.pull)
  Object.assign(p, e.plan.origin)
  Object.assign(q, { x: p.x + 52, y: p.y })
  until('idle')
  assert.ok(hits.includes(1))
  assert.ok(!hits.includes(0))
})
test('A hovering Puffcap pod punishes flight without closing the deck below', () => {
  const { e, p, q, hits, until } = setup('spore', { flight: true, duo: true })
  until('pod')
  assert.equal(e.tactic, 'AIR MINE')
  Object.assign(p, e.to)
  Object.assign(q, { x: p.x, y: 231 })
  until('idle')
  assert.deepEqual(hits, [0])
})
test('Curved dives and leaping slashes use the same arch on both passes', () => {
  for (const kind of ['wisp', 'fox']) {
    const { e, p, hits, step, until } = setup(kind, { flight: true, veteran: true })
    const mode = kind === 'wisp' ? 'dive' : 'rush'
    until(mode)
    const { from, to, plan } = e
    assert.ok(plan.arc)
    p.x = 426
    for (const back of [false, true]) {
      until(mode)
      assert.equal(e.back, back)
      assert.deepEqual(e.from, back ? to : from)
      assert.deepEqual(e.to, back ? from : to)
      while (e.mode === mode) {
        step()
        if (e.mode !== mode) continue
        const u = 1 - e.cd / e.duration
        const expected = e.from.y * (1 - u) + e.to.y * u + 4 * u * (1 - u) * plan.arc
        assert.ok(Math.abs(expected - e.y) < 1e-6)
      }
    }
    assert.equal(hits.length, 0)
    assert.equal(e.mode, 'idle')
  }
})
test('Rock tumbler changes the fan geometry without adding projectiles', () => {
  for (const elite of [false, true])
    for (const flight of [false, true]) {
      const { e, shots, until } = setup('geode', { flight, elite })
      until('split')
      const tell = e.plan.fan.slice()
      assert.equal(shots.length, 0)
      until('vent')
      assert.deepEqual(
        shots.map((s) => s.angle),
        tell,
      )
      assert.equal(shots.length, elite ? 5 : 3)
      assert.ok(tell.every((a) => Math.sin(a) < 0))
      assert.equal(Math.sin(tell[0]) < -0.25, flight)
    }
})
test('Bent Dynamo wires snap once at the joint and still break with the linked machine', () => {
  for (const breakLink of [false, true]) {
    const { g, e, p, hits, step, until } = setup('rotor')
    const ally = addFoe(g, 'hound', 351)
    step()
    assert.equal(e.ally, ally.uid)
    Object.assign(p, e.plan.joint)
    if (breakLink) ally.hp = 0
    until('idle')
    assert.equal(hits.length, breakLink ? 0 : 1)
  }
})
test('Ironclad divides the same two shots between flankers and keeps its vent window', () => {
  const { e, p, q, step, until, shots } = setup('bunker', { duo: true })
  step()
  assert.equal(e.tactic, 'BOTH SIDES')
  const angles = [p, q].map((p) => Math.atan2(p.y - e.y, p.x - e.x))
  p.x = 490
  q.y = 55
  until('vent')
  assert.equal(shots.length, 2)
  for (let i = 0; i < 2; i++) assert.ok(Math.cos(angles[i] - shots[i].angle) > 0.99999)
})
test('Patchwork covers the exposed ally first and a shot still interrupts the repair', () => {
  const { g, p, e, step } = setup('stitch')
  const rear = addFoe(g, 'bull', 299)
  const front = addFoe(g, 'hound', 210)
  rear.hp = 1
  front.hp = front.max - 1
  step()
  assert.equal(e.ally, front.uid)
  assert.equal(e.tactic, 'FRONT AID')
  beastDamage(g, e, 1, p, 'shot')
  assert.equal(e.mode, 'idle')
  assert.equal(e.plan, null)
  assert.equal(front.hp, front.max - 1)
})
