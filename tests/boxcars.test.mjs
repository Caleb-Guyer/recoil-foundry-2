import test from 'node:test'
import assert from 'node:assert/strict'
import { start, addFoe } from '../run.js'
import { api, step } from '../sim.js'
import { blank, fresh } from '../catalog.js'
import { boxHooks as h, tickBoxes } from '../boxcars.js'
import { freightItems, freightPairs, freightHooks, tickCargo } from '../freight.js'

function ride(cargo) {
  const g = start(140112, ['rivet', 'scatter'], fresh(), false, true)
  Object.assign(g, { left: 8, right: 504, foes: [], cargo })
  const p = g.players[0]
  const e = addFoe(g, 'bull', 240, 200)
  e.hp = e.max = 1000
  p.x = 100
  p.y = 200
  const hit = () => {
    h.fire(g, p, { a: 0 }, api)
    const b = { p, main: true, x: e.x, y: e.y, vx: 1, vy: 0, volley: {} }
    h.shot(g, p, b, api)
    for (let i = 0; i < 6; i++) h.hit(g, b, e, api)
  }
  const advance = (n) => {
    for (let i = 0; i < n; i++) {
      g.clock += api.dt
      tickBoxes(g, api)
    }
  }
  return { g, p, e, hit, advance }
}
test('All thirty stamps are paired, unique, and fit the journal', () => {
  const ids = freightPairs.flatMap(([a, b]) => [a, b])
  assert.equal(new Set(ids).size, 30)
  assert.deepEqual(ids, Object.keys(freightItems))
  for (const [title, desc] of Object.values(freightItems))
    assert.ok(title.length <= 12 && desc.length <= 29, title)
  for (const [, , title, desc] of freightPairs)
    assert.ok(title.length <= 13 && desc.length <= 36, title)
})
test('Flash boil counts volleys, scatters once, then ticks the brand without feeding back', () => {
  const { g, e, hit, advance } = ride({ wick: 4, ice: 3 })
  hit()
  hit()
  assert.equal(e.ice, 0)
  hit()
  assert.ok(e.ice > 0)
  assert.equal(g.shots.length, 7)
  assert.ok(g.shots.every((b) => !b.main))
  advance(40)
  // Two brand ticks also benefit from the standard ice multiplier.
  assert.equal(e.hp, 1000 - 2 * 11 * 1.25)
  assert.equal(g.shots.length, 7)
})
test('Brood flight raises a nest, launches hunters and expires', () => {
  const { g, p, e, advance } = ride({ wasp: 1, hive: 2 })
  h.kill(g, p, e, 'shot', api)
  advance(9)
  assert.equal(g.shots.length, 2)
  assert.ok(g.shots.some((b) => b.smart))
  advance(80)
  assert.equal(g.shots.length, 8)
  assert.equal(g.boxcars[0].nest, null)
})
test('Backspin respects gold counters, locked attacks and per-seat landing cooldowns', () => {
  const { g, p } = ride({ mirror: 3, shell: 2 })
  const bullet = { x: p.x + 30, y: p.y, r: 5 }
  g.enemy = [
    { ...bullet, reply: true },
    { ...bullet, heavy: true },
    { ...bullet, piercing: true },
    { ...bullet },
    { ...bullet },
  ]
  h.land(g, p, 120, api)
  h.land(g, p, 120, api)
  assert.equal(g.shots.length, 6)
  assert.deepEqual(
    g.enemy.map((b) => !!b.remove),
    [false, false, false, true, false],
  )
  g.clock = 3
  g.show = {}
  h.land(g, p, 120, api)
  assert.equal(g.enemy[4].remove, undefined)
})
test('Eclipse meteors use the old aim point and wait for their staggered impacts', () => {
  const { g, p, e, advance } = ride({ comet: 1, planet: 3 })
  p.ground = false
  h.fire(g, p, { a: 0 }, api)
  h.fire(g, p, { a: 0, echo: true }, api)
  assert.equal(g.boxcars[0].meteors.length, 4)
  advance(20)
  assert.equal(e.hp, 1000)
  advance(1)
  assert.equal(e.hp, 964)
  e.x += 170
  advance(40)
  assert.equal(e.hp, 964)
  assert.equal(g.boxcars[0].meteors.length, 0)
})
test('Blood moon bites on distinct trigger pulls and echoes a distant kick without granting charges', () => {
  const { g, p, e, hit } = ride({ claw: 1, fang: 1 })
  hit()
  assert.equal(e.hp, 1000)
  hit()
  assert.equal(e.hp, 988)
  p.ground = true
  step(g, [{ ...blank(), kick: true }, blank()])
  assert.equal(p.springs, 1)
  assert.equal(e.hp, 966)
  step(g, [{ ...blank(), kick: true }, blank()])
  assert.equal(e.hp, 966)
})
test('Wake shoots from both origins and clears transient emitters', () => {
  const { g, p, hit, advance } = ride({ ghost: 2, lantern: 1 })
  hit()
  h.jump(g, p, api)
  advance(8)
  assert.equal(g.shots.length, 3)
  assert.equal(new Set(g.shots.map((b) => b.x)).size, 2)
  advance(90)
  assert.equal(g.boxcars[0].lamp, null)
  assert.equal(g.boxcars[0].ghost, null)
})
test('The original pairs get additional attacks without triggering the main volley again', () => {
  const { g, p, e } = ride({ boot: 1, moth: 2, whistle: 1, fuse: 2, wheel: 1, fork: 1 })
  freightHooks.jump(g, p, api)
  tickCargo(g, api)
  assert.equal(g.shots.filter((b) => b.kind === 'moth').length, 1)
  for (let i = 0; i < 3; i++) freightHooks.kill(g, p, e, 'shot', api)
  for (let i = 0; i < 35; i++) tickCargo(g, api)
  assert.equal(g.shots.filter((b) => b.source === 'cinder').length, 2)
  const q = addFoe(g, 'bull', e.x + 50, e.y)
  const before = q.hp
  p.rig.travel = 160
  freightHooks.fire(g, p, { a: 0 }, api)
  const saw = g.shots.find((b) => b.source === 'sprocket')
  freightHooks.hit(g, saw, e, api)
  assert.equal(q.hp, before - 24)
  assert.ok(g.shots.every((b) => !b.main))
})
