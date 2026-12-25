import test from 'node:test'
import assert from 'node:assert/strict'
import { incidents, prepareIncident, tickIncident, drawIncident } from '../incidents.js'
import { fresh, bosses } from '../catalog.js'
import { start, stage } from '../run.js'
import { api, damage } from '../sim.js'

function setup(id, duo = false) {
  const g = start(3334, duo ? ['saw', 'rail'] : ['saw'], fresh())
  stage(g, { job: 'locks', scene: 0, mod: 'normal' })
  g.left = 8
  g.right = 420
  g.foes = []
  g.incident = { id, t: 0, at: 0, pick: 0.5, points: 0 }
  return g
}
function advance(g, count) {
  for (let i = 0; i < count; i++) {
    g.clock += api.dt
    tickIncident(g, g.players, api)
  }
}

test('Incidents use an independent seeded stream, never on the first leg or an arena', () => {
  const g = start(157, ['rivet'], fresh())
  assert.equal(g.incident, null)
  for (const job of [...bosses, 'relay', 'tower', 'siege', 'duel', 'convoy', 'quarry']) {
    stage(g, { job, scene: 0, mod: 'normal' })
    assert.equal(g.incident, null, job)
  }
  stage(g, { job: 'heist', scene: 3, mod: 'normal' })
  const bag = {},
    rng = g.rng
  for (let i = 0; i < 4000; i++) {
    g.seed = 199 + i
    prepareIncident(g)
    const s = g.incident
    if (s) bag[s.id] = (bag[s.id] || 0) + 1
    prepareIncident(g)
    assert.deepEqual(g.incident, s)
  }
  for (const id of Object.keys(incidents)) assert.ok(bag[id] > 250 && bag[id] < 400, id)
  assert.equal(g.rng, rng)
})

test('A star grants one shared part to both pilots and progresses the collection only on catch', () => {
  const g = setup('star', true)
  advance(g, 68)
  const { x, y, part } = g.incident
  assert.ok(!g.m[part])
  for (const p of g.players) Object.assign(p, { x, y })
  advance(g, 3)
  assert.equal(g.incident, null)
  assert.deepEqual(g.profile.parts, [part])
  assert.equal(g.m[part], true)
  const miss = setup('star')
  advance(miss, 305)
  assert.deepEqual(miss.profile.parts, [])
})

test('A pirate flag lost offscreen pays nothing. Both confirmed kills pay once, including Union rates', () => {
  for (const outcome of ['escape', 'clear', 'union']) {
    const g = setup('pirates', true),
      rng = g.rng,
      rolls = g.freeRoll
    if (outcome === 'union') g.line = { union: true }
    advance(g, 1)
    assert.equal(g.rng, rng)
    assert.equal(g.foes.length, 2)
    assert.ok(g.foes.every((e) => e.warn > 0 && e.x < g.right))
    if (outcome === 'escape') g.foes.pop()
    for (const [i, e] of g.foes.entries()) {
      e.warn = 0
      damage(g, e, 999, g.players[i])
    }
    const scrap = g.scrap
    advance(g, 500)
    assert.equal(g.freeRoll, rolls + (outcome === 'clear' ? 1 : 0))
    assert.equal(g.scrap, scrap + (outcome === 'union' ? 22 : 0))
    assert.equal(g.incident, null)
  }
})

test('Gilt storm converts only active rounds, pays up to 24, and leaves the original shots inert', () => {
  const g = setup('storm')
  g.enemy = Array.from({ length: 12 }, (_, i) => ({
    x: 110 + i * 4,
    y: 156,
    vx: -124,
    vy: 23,
    r: 4,
  }))
  g.enemy.push({ x: 240, y: 128, r: 3, remove: true }, { x: 788, y: 80, r: 3 })
  advance(g, 50)
  assert.equal(g.scrap, 0)
  advance(g, 32)
  assert.equal(g.shots.length, 12)
  assert.ok(g.shots.every((b) => b.smart && b.vx > 0))
  assert.equal(g.scrap, 24)
  assert.ok(g.enemy.slice(0, 12).every((b) => b.remove))
  assert.ok(!g.enemy.at(-1).remove)
  advance(g, 170)
  assert.equal(g.scrap, 24)
})

test('Brass whale drops collectible coins and cannot pay twice for the same coin', () => {
  const g = setup('whale', true)
  advance(g, 60)
  assert.ok(g.incident.cargo.length)
  const { x, y } = g.incident.cargo[0]
  for (const p of g.players) Object.assign(p, { x, y })
  advance(g, 1)
  assert.equal(g.scrap, 3)
})

test('All four events are transient, serialize and render with finite coordinates after a raid', () => {
  const c = {
    fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
    },
  }
  for (let id of Object.keys(incidents)) {
    const g = setup(id)
    g.raidEvent = { kind: 'queen' }
    advance(g, 160)
    assert.equal(g.incident.t, 0)
    g.raidEvent = null
    for (let i = 0; i < 500; i++) {
      advance(g, 1)
      g.incident = JSON.parse(JSON.stringify(g.incident))
      drawIncident(c, g, g.clock)
    }
    assert.equal(g.incident, null)
  }
})
