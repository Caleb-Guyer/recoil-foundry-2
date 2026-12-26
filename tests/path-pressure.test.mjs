import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { pathHooks } from '../gun-paths.js'
import { addFoe, start } from '../run.js'
import { api, projectiles } from '../sim.js'

function arena() {
  const g = start(143, ['swarm', 'maul'], fresh(), false, false, { mutations: ['arsenal', 'scrap'] })
  Object.assign(g, { cargo: { claw: 1 }, foes: [], shots: [], fx: [], cam: 0, left: 8, right: 504 })
  const [bees, ram] = g.players
  bees.evolution = 'swarmhalo'
  ram.evolution = 'stampede'
  pathHooks.stage(g)
  for (const p of g.players)
    for (let i = 0; i < 12; i++) pathHooks.fire(g, p, { a: 0 }, api)
  return g
}

test('two charged kicks survive on the same frame, even with 300 equally new priority rounds', t => {
  const hooks = t.mock.method(pathHooks, 'shot')
  for (const count of [165, 220, 300]) {
    const g = arena()
    const [bees, ram] = g.players
    for (let i = 0; i < count; i++)
      api.round(g, bees, 92, 110, 0, 100, 2, 'swarm', { main: true, volley: {} })
    assert.equal(api.round(g, ram, 80, 100, 0, 10, 4), undefined)
    if (count >= 220)
      assert.equal(api.round(g, bees, 92, 110, 0, 100, 2, 'swarm', { main: true, extra: true }), undefined)
    const before = hooks.mock.callCount()
    for (const p of g.players) pathHooks.kick(g, p, null, api)
    const released = g.shots.filter(b => b.pathShot)
    assert.equal(released.filter(b => b.p === bees).length, 12)
    assert.equal(released.filter(b => b.p === ram).length, 7)
    assert.ok(released.every(b => !b.main && !b.volley))
    assert.equal(hooks.mock.callCount(), before)
    assert.equal(g.shots.length, Math.min(300, count + 19))
    assert.equal(bees.pathState.count, 0)
    assert.equal(ram.pathState.wind, 0)
    assert.deepEqual(g.fx.map(f => f.type), ['ring', 'ring'])
    for (const p of g.players) pathHooks.kick(g, p, null, api)
    assert.deepEqual(g.shots.filter(b => b.pathShot), released)
    assert.equal(g.fx.length, 2)
  }
})

test('at capacity, releases reuse spent and extra slots before live rounds and never proc on-hit flak', t => {
  const g = arena()
  const [p] = g.players
  const hooks = t.mock.method(pathHooks, 'hit')
  const extra = api.round(g, p, 32, 84, 0, 10, 1, 'spark')
  for (let i = 1; i < 300; i++)
    api.round(g, p, 32, 84, 0, 10, 1, 'swarm', { main: true, volley: {} })
  const spent = g.shots[86]
  spent.remove = true
  g.m.flak = true
  const foe = addFoe(g, 'wasp', 206, 170)
  foe.hp = 1000
  const spawn = () => api.pathRound(g, p, 205, 170, 0, 60, 16, 'spark')
  spawn()
  assert.ok(!g.shots.includes(spent) && g.shots.includes(extra))
  spawn()
  assert.ok(!g.shots.includes(extra))
  assert.equal(g.shots.filter(b => b.main).length, 298)
  // Make room for flak so the limit cannot mask an accidental main hit.
  g.shots = g.shots.filter(b => b.pathShot)
  projectiles(g)
  assert.equal(foe.hp, 968)
  assert.equal(hooks.mock.callCount(), 0)
  assert.equal(g.shots.length, 0)
})
