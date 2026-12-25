import test from 'node:test'
import assert from 'node:assert/strict'
import { addFoe, loopRide, stage, start } from '../run.js'
import { fresh } from '../catalog.js'
import { api, damage, step } from '../sim.js'
import {
  drawWorldEvents,
  setupWorldEvents,
  worldBulletRate,
  worldEvents,
  worldHooks,
  worldStep,
} from '../world-events.js'

const ids = Object.keys(worldEvents)
function ride(...events) {
  const g = start(112, ['rivet', 'rivet'], fresh(), false, false)
  g.worldEvents = events
  g.foes = []
  g.drops = []
  g.gates = []
  g.tiles = []
  g.pressure = g.raid = g.foremanId = g.rivalStrike = g.incident = null
  g.job = 'bounty'
  g.right = 504
  setupWorldEvents(g)
  return g
}

test('world cards fit both choices and the crew log, with no effects before opting in', () => {
  assert.ok(ids.length >= 5)
  for (const { name, kind, line, detail } of Object.values(worldEvents)) {
    assert.equal(kind, 'event')
    assert.ok(name.length <= 18 && line.length <= 43 && detail.length <= 43, name)
  }
  const g = ride()
  const b = { d: 100, banks: 0 }
  worldHooks.shot(g, g.players[0], b)
  assert.deepEqual(b, { d: 100, banks: 0 })
  worldStep(g, api)
  drawWorldEvents(null, g)
  assert.equal(worldBulletRate(g, b), 1)
})

test('Pinball adds two finite banks, activates once and leaves secondary shots alone', () => {
  const g = ride('pinball')
  const p = g.players[0]
  const direct = api.round(g, p, 498, 100, 0, 600, 100, 'rivet', { main: true, banks: 1 })
  const proc = api.round(g, p, 220, 60, 0, 120, 100)
  assert.equal(direct.d, 75)
  assert.equal(direct.banks, 3)
  assert.equal(proc.d, 100)
  assert.equal(proc.banks, 0)
  for (let i = 0; i < 5; i++) step(g, [])
  assert.ok(direct.vx < 0)
  assert.equal(direct.d, 156)
  assert.equal(direct.banks, 2)
  for (let i = 0; i < 120; i++) step(g, [])
  assert.equal(g.shots.length, 0)
})

test('Jet Stream gives either pilot flight without clipping a recoil jump or dive', () => {
  const g = ride('updraft')
  const [p, q] = g.players
  for (const pilot of [p, q]) Object.assign(pilot, { ground: false, y: 138, vy: 30 })
  for (let i = 0; i < 15; i++) step(g, [{ hold: true }, {}])
  assert.ok(p.y < 138 && q.y > 160)
  assert.equal(g.world.flying, 1)
  p.vy = -420
  worldHooks.tick(g, p, { hold: true }, api)
  assert.equal(p.vy, -420)
  p.vy = 415
  p.slam = true
  worldHooks.tick(g, p, { hold: true }, api)
  assert.equal(p.vy, 415)
  assert.equal(g.world.flying, 0)
})

test('Coin Shower starts on reveal and only spends the timer on loose cash', () => {
  const g = ride('goldrush')
  const items = ['key', 'mail', 'ore', 'heart', 'speed', 'bag', 'coin']
  g.drops = items.map((kind) => ({ x: 224, y: 140, kind, t: 0 }))
  const far = { x: 820, y: 108, kind: 'coin', t: 0 }
  g.drops.push(far)
  worldStep(g, api)
  assert.equal(far.cashUntil, undefined)
  g.clock = 3
  worldStep(g, api)
  assert.deepEqual(g.drops.map((d) => d.kind), [...items.slice(0, 5), 'coin'])
  g.cam = 400
  g.right = 904
  worldStep(g, api)
  assert.equal(far.cashUntil, 6)
})

test('smelting exchanges hearts for bags, and only a killing kick heals its owner', () => {
  const g = ride('smelter', 'goldrush')
  const [p, q] = g.players
  p.hp = q.hp = 2
  damage(g, addFoe(g, 'hound', 200, 180), 999, p, 'shot')
  damage(g, addFoe(g, 'wasp', 420, 130, true), 999, q, 'kick')
  assert.equal(p.hp, 2)
  assert.equal(q.hp, 3)
  worldStep(g, api)
  assert.deepEqual(g.drops.map((d) => d.kind).sort(), ['bag', 'bag', 'coin'])
  const money = g.scrap
  g.drops[0].x = p.x
  g.drops[0].y = p.y
  g.freeze = 0
  step(g, [])
  assert.equal(g.scrap, money + 1)
})

test('a fast teammate slows patrol bullets, standing still speeds them up, clocks stay real', () => {
  const g = ride('amber')
  for (let i = 0; i < 45; i++) worldStep(g, api)
  assert.ok(worldBulletRate(g, {}) > 1)
  g.players[1].vx = 175
  for (let i = 0; i < 45; i++) worldStep(g, api)
  assert.ok(worldBulletRate(g, {}) < 0.6)
  for (const b of [{ beat: 1 }, { reply: true }, { echoOf: 0 }]) assert.equal(worldBulletRate(g, b), 1)
  api.shot(g, 310, 128, 0, 120)
  const b = g.enemy[0]
  step(g, [])
  assert.ok(b.x > 310 && b.x < 312)
  assert.equal(b.t, api.dt)
  assert.equal(b.vx, 120)
})

test('Thunder Rail locks one visible lane, hits both sides once, then changes pilot', () => {
  const g = ride('livewire')
  const [p, q] = g.players
  const e = addFoe(g, 'hound', p.x, 231)
  const near = addFoe(g, 'bull', p.x + 60, 231)
  const far = addFoe(g, 'bull', p.x + 71, 231)
  g.clock = 3
  worldStep(g, api)
  const { x, at } = g.world.bolt
  assert.equal(x, p.x)
  assert.ok(at - g.clock >= 1.2)
  p.x = x + 17
  q.x = x
  const hp = q.hp
  g.clock = at - 0.01
  worldStep(g, api)
  let count = 0
  drawWorldEvents({ fillRect(...args) { assert.ok(args.every(Number.isFinite)); count++ } }, g)
  assert.ok(count > 0)
  assert.equal(q.hp, hp)
  g.clock = at
  worldStep(g, api)
  assert.equal(q.hp, hp - 1)
  assert.equal(p.hp, hp)
  assert.equal(e.hp, 0)
  assert.equal(near.hp, near.max - 83)
  assert.equal(far.hp, far.max)
  assert.equal(g.world.bolt, null)
  addFoe(g, 'hound', 440, 230)
  g.clock += 5
  worldStep(g, api)
  assert.equal(g.world.bolt.owner, q.id)
})

test('lightning yields to another hazard even in the middle of its warning', () => {
  const g = ride('livewire')
  const p = g.players[0]
  const hp = p.hp
  addFoe(g, 'hound', p.x, p.y)
  g.clock = 4
  worldStep(g, api)
  assert.ok(g.world.bolt)
  g.pressure = { fuse: {} }
  g.clock = g.world.bolt.at
  worldStep(g, api)
  assert.equal(g.world.bolt, null)
  assert.equal(p.hp, hp)
})

test('world choices survive departure but a live lane and enemy timing never enter boss fights', () => {
  const g = ride(...ids)
  addFoe(g, 'hound', 145, 231)
  g.clock = 4
  worldStep(g, api)
  assert.ok(g.world.bolt)
  g.guardian = {}
  worldStep(g, api)
  assert.equal(g.world.bolt, null)
  assert.equal(g.world.rate, 1)
  const before = g.world
  stage(g, { job: 'baron', scene: 0, mod: 'normal' })
  assert.deepEqual(g.worldEvents, ids)
  assert.notEqual(g.world, before)
  assert.equal(g.world.smelter, true)
  assert.equal(g.drops.some((d) => d.kind === 'heart'), false)
  g.clock = 5
  worldStep(g, api)
  assert.equal(g.world.bolt, null)
  assert.equal(g.world.rate, 1)
})

test('a loop keeps all six choices, with fresh timers and exactly one shot modifier', () => {
  const g = ride(...ids)
  for (let lap = 1; lap <= 3; lap++) {
    g.world.flying = 3
    g.world.bolt = { x: 10, at: 4 }
    g.world.rate = 0.54
    g.path.push({ job: 'baron' })
    Object.assign(g, { level: g.totalLegs, mode: 'win', job: 'boss' })
    assert.equal(loopRide(g), true)
    assert.equal(g.loop, lap)
    assert.deepEqual(g.worldEvents, ids)
    assert.equal(g.world.flying, 0)
    assert.equal(g.world.rate, 1)
    assert.equal(g.world.bolt, null)
    const b = api.round(g, g.players[0], 76, 186, 0, 740, 100, 'rivet', { main: true })
    assert.equal(b.banks, 2)
    assert.equal(b.d, 75)
  }
})
