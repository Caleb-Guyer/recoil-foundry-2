import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { start } from '../run.js'
import { step } from '../sim.js'

const mark = { fire: true, spotX: 94, spotY: 78 }
const own = { fire: true, angle: 0.3 }
const both = { ...own, link: true }

function crew(id = 0) {
  const g = start(396542, ['rivet', 'rivet'], fresh(), false, false, { difficulty: 1 })
  g.foes = []
  g.gates = []
  g.drops = []
  g.rescues = 1
  const caller = g.players[id], pilot = g.players[1 - id]
  Object.assign(caller, { x: 150, hp: 0, downAt: 0 })
  Object.assign(pilot, { x: 275, hp: 1 })
  const tick = (trigger, call = mark) =>
    step(g, g.players.map(p => ({ ...blank(), ...(p === caller ? call : trigger) })))
  const bearing = () => Math.atan2(g.spotter.y - pilot.y, g.spotter.x - pilot.x)
  return { g, caller, pilot, tick, bearing }
}

test('Pressing Link during held Fire changes aim without another tap or faster shots', () => {
  for (const id of [0, 1]) {
    const { g, pilot, tick, bearing } = crew(id)
    const manual = crew(id)
    tick(own)
    manual.tick(own)
    assert.equal(pilot.shots, 1)
    for (let i = 0; i < 32; i++) {
      const angle = bearing()
      tick(both)
      manual.tick({ fire: true, angle })
      assert.equal(g.spotter.linked, true)
      assert.equal(pilot.angle, angle)
      assert.equal(pilot.queuedAngle, own.angle)
      assert.equal(pilot.fireBuf, 0)
      assert.equal(pilot.shots, manual.pilot.shots)
      assert.equal(pilot.ready, manual.pilot.ready)
    }
    assert.ok(pilot.shots > 1)
    assert.deepEqual(g.shots, manual.g.shots)
    tick(own)
    assert.ok(!g.spotter.linked)
    assert.equal(pilot.angle, own.angle)
    assert.equal(pilot.fireBuf, 0)
  }
})

test('A fresh Fire press takes back aim even if Link remains held', () => {
  const { g, pilot, tick } = crew()
  tick(own)
  tick(both)
  assert.ok(g.spotter.linked)
  tick({ link: true })
  assert.ok(g.spotter.linked)
  for (let i = 0; i < 3; i++) {
    tick(both)
    assert.ok(!g.spotter.linked)
    assert.equal(pilot.angle, own.angle)
    assert.equal(pilot.fireBuf, 0)
  }
})

test('Simultaneous triggers and a Link held before a mark keep the survivor in control', () => {
  for (const simultaneous of [true, false]) {
    const { g, pilot, tick } = crew()
    if (simultaneous) tick({})
    else {
      tick(own, {})
      tick(both, {})
    }
    for (let i = 0; i < 4; i++) {
      tick(both)
      assert.ok(!g.spotter.linked)
      assert.equal(pilot.angle, own.angle)
    }
    tick(own)
    tick(both)
    assert.ok(g.spotter.linked)
  }
})

test('A route or a recovered heart ends the handoff without interrupting regular fire', () => {
  for (const change of ['route', 'heal']) {
    const { g, pilot, tick } = crew()
    tick(own)
    tick(both)
    assert.ok(g.spotter.linked)
    if (change === 'heal') pilot.hp = 2
    tick(both, change === 'route' ? { kick: true } : mark)
    assert.equal(pilot.angle, own.angle)
    if (change === 'heal') assert.ok(!g.spotter)
    else assert.ok(g.spotter.route && !g.spotter.linked)
    for (let i = 0; i < 18; i++) {
      tick(both)
      assert.ok(!g.spotter?.linked)
      assert.equal(pilot.angle, own.angle)
    }
    assert.ok(pilot.shots > 1)
  }
})

test('A held trigger and analog jitter through a knockout cannot light the sight', () => {
  const { g, caller, pilot, tick } = crew(1)
  Object.assign(caller, { hp: 1, inv: 0 })
  g.enemy.push({ x: caller.x, y: caller.y, vx: 0, vy: 0, t: 0, r: 4 })
  const steer = move => tick(own, { move, fire: true })
  steer(0.52)
  assert.equal(caller.hp, 0)
  for (let i = 0; i < 12; i++) steer(0.52)
  assert.equal(g.spotter.signal, 0)
  steer(0.521)
  assert.equal(g.spotter.signal, 0)
  tick(both, { move: 0.52, fire: true })
  assert.ok(!g.spotter.linked)
  assert.equal(pilot.angle, own.angle)
  steer(-0.52)
  assert.ok(g.spotter.signal > 0)
})

test('A held call must start deliberately, stays visible and clicks just once', () => {
  for (const id of [0, 1]) {
    const { g, tick } = crew(id)
    const hold = { callHeld: true }
    tick({}, hold)
    tick({}, hold)
    assert.equal(g.spotter.signal, 0)
    tick({}, { ...hold, kick: true })
    for (let i = 0; i < 80; i++) tick({}, { ...hold, move: i < 40 ? 1 : -1 })
    assert.equal(g.spotter.signal, 0.55)
    assert.ok(g.spotter.route)
    assert.equal(g.sounds.filter(([name]) => name === 'select').length, 1)
    for (let i = 0; i < 35; i++) tick({}, {})
    assert.equal(g.spotter.signal, 0)
  }
})

test('Hit-stop preserves a quick mark or call and a call cancels a waiting shot', () => {
  for (const id of [0, 1]) {
    const { g, pilot, tick } = crew(id)
    tick({}, {})
    g.freeze = 0.03
    tick({}, mark)
    tick({}, {})
    assert.equal(g.spotter.signal, 0)
    tick({}, {})
    assert.ok(g.spotter.signal && !g.spotter.route)
    pilot.ready = 0.25
    g.freeze = 0.04
    const link = { link: true }
    tick(link, {})
    assert.ok(g.spotter.queued)
    tick(link, { kick: true })
    tick(link, {})
    assert.ok(!g.spotter.linked && !pilot.fireBuf)
    tick(link, {})
    assert.ok(g.spotter.signal && g.spotter.route && !g.spotter.linked)
    assert.equal(g.sounds.filter(([name]) => name === 'select').length, 1)
    assert.equal(pilot.shots, 0)
  }
})
