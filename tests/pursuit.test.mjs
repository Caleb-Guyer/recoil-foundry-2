import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe, complete, choose, extra, reroll } from '../run.js'
import { api, step } from '../sim.js'
import { fresh, blank } from '../catalog.js'
import { model, act, tick, pause } from '../session.js'
import { pace, rideTick, dispatch, closeIn } from '../pursuit.js'
import { freightItems, waybills, tickFreight } from '../freight.js'
import { practiceFight } from '../practice.js'
import { tickPressure } from '../pressure.js'

function scene(level = 1, job = 'locks', rank = 0, crew = 2) {
  const g = start(74261, Array(crew).fill('rivet'), fresh(), false, true)
  g.level = level - 1
  g.rideTicks = rank * 32 * 60
  stage(g, { scene: 2, job, mod: 'normal' })
  Object.assign(g, { left: 8, right: 504, foes: [], clock: 10, incident: null })
  return g
}
test('The ride timer counts active steps, never menu time, hit stop or the end of a leg', () => {
  for (const [totalLegs, duration] of [
    [24, 32],
    [10, 21],
  ]) {
    const g = scene()
    g.totalLegs = totalLegs
    for (let i = 1; i < duration * 60; i++) rideTick(g)
    assert.equal(pace(g), 0)
    g.freeze = 0.01
    step(g, [blank(), blank()])
    assert.equal(pace(g), 0)
    step(g, [blank(), blank()])
    assert.equal(pace(g), 1)
    g.finish = 0.2
    step(g, [blank(), blank()])
    assert.equal(g.rideTicks, duration * 60)
    stage(g, { scene: 1, job: 'baron', mod: 'normal' })
    assert.equal(pace(g), 1)
    g.rideTicks = 1e7
    assert.equal(pace(g), 12)
  }
  const preset = practiceFight('baron', true, 1, 18)
  rideTick(preset)
  assert.equal(preset.rideTicks, 0)
  const a = model()
  Object.assign(a, { screen: 'play', g: scene(), two: true })
  pause(a)
  for (let i = 0; i < 96; i++) tick(a)
  assert.equal(a.g.rideTicks, 0)
})
test('Continue restores the exact danger tick and patrol budget. A new ride starts fresh.', () => {
  const data = new Map()
  globalThis.localStorage = { setItem: (k, v) => data.set(k, v), getItem: (k) => data.get(k) }
  try {
    const a = model()
    act(a, 'Enter', 0)
    act(a, 'Enter', 0)
    while (['arm', 'core'].includes(a.screen)) act(a, 'Enter')
    const g = a.g
    g.rideTicks = 6394
    g.finish = 0.001
    tick(a)
    const restored = model()
    act(restored, 'Enter', 0)
    assert.equal(restored.g.rideTicks, 6394)
    for (let i = 0; i < 5 && restored.screen !== 'play'; i++) {
      restored.age = 2
      act(restored, 'Enter', 0)
    }
    assert.equal(restored.screen, 'play')
    const b = model()
    act(b, 'Enter', 0)
    assert.equal(b.g.rideTicks, 6394)
    assert.deepEqual(b.g.chase, restored.g.chase)
    assert.equal(scene().rideTicks, 0)
  } finally {
    delete globalThis.localStorage
  }
})
test('Rising danger brings larger crews with unchanged health and full warnings. No farming loop.', () => {
  for (const rank of [0, 1, 4, 9, 12]) {
    const g = scene(6, 'locks', rank)
    const rng = g.rng
    dispatch(g, api, addFoe)
    assert.equal(g.foes.length, rank === 0 ? 0 : rank === 1 ? 1 : rank === 4 ? 2 : 3)
    assert.equal(g.rng, rng)
    for (const e of [...g.foes]) {
      assert.ok(e.warn >= 1 && g.players.every((p) => Math.abs(e.x - p.x) >= 111))
      const normal = addFoe(g, e.kind, 303)
      assert.equal(e.hp, normal.hp)
      const cd = e.cd
      e.mode = 'wind'
      closeIn(g, e, 1 / 60)
      assert.equal(e.cd, cd)
      e.mode = 'idle'
      closeIn(g, e, 1 / 60)
      assert.ok(e.cd < cd)
    }
    for (let i = 0; i < 16; i++) {
      g.foes = []
      g.clock += 20
      dispatch(g, api, addFoe)
    }
    assert.equal(g.chase.waves, rank === 0 ? 0 : Math.min(4, 1 + Math.floor(rank / 3)))
  }
})
test('A busy encounter blocks additions. Boss rest can shorten, but a committed attack cannot.', () => {
  const g = scene(15, 'locks', 9)
  g.freight.active = true
  dispatch(g, api, addFoe)
  assert.equal(g.foes.length, 0)
  g.freight.active = false
  g.pressure.event = {}
  dispatch(g, api, addFoe)
  assert.equal(g.foes.length, 0)
  g.pressure.event = null
  g.freight.cable = {}
  tickPressure(g, g.players, api)
  assert.equal(g.pressure.event, null)
  stage(g, { scene: 2, job: 'baron', mod: 'normal' })
  assert.equal(g.chase, null)
  const b = g.foes[0]
  b.mode = 'idle'
  b.cd = 1
  closeIn(g, b, api.dt)
  assert.ok(b.cd < 1)
  const rest = b.cd
  b.mode = 'dive'
  closeIn(g, b, api.dt)
  assert.equal(b.cd, rest)
})
test('Two long-route lockers pay at most three times each. No charging through locked doors.', () => {
  const g = scene(14, 'locks', 6)
  const [a, b] = [g.freight, g.nextLocker]
  assert.ok(a && b && a.x + 460 < b.x)
  for (const f of [a, b]) {
    g.cam = f.x - 216
    g.left = g.cam + 8
    g.right = g.cam + 504
    g.players[0].x = f.x
    g.players[0].y = f.y
    g.players[1].x = f.x - 135
    for (let i = 0; i < 140; i++) tickFreight(g, api, addFoe)
    assert.equal(f.phase, 0)
    for (const d of g.gates) if (d.x < f.x) d.open = true
    for (let i = 0; i < 500; i++) tickFreight(g, api, addFoe)
    assert.equal(f.phase, 3)
    g.cam = f.x + 80
    tickFreight(g, api, addFoe)
  }
  assert.equal(g.freight, null)
  assert.equal(
    Object.values(g.cargo).reduce((a, b) => a + b),
    6,
  )
})
test('Bridge patrols and pursuit crews arrive on wings. Late locker patrols include specialists.', () => {
  const g = scene(9, 'bridge', 10)
  const f = g.freight
  g.cam = f.x - 224
  g.left = g.cam + 8
  g.right = g.cam + 504
  g.players[0].x = f.x
  g.players[0].y = f.y
  g.players[1].x = f.x + 12
  g.players[1].y = f.y
  dispatch(g, api, addFoe)
  assert.ok(g.foes.length > 0 && g.foes.every((e) => e.fly))
  g.foes = []
  for (let i = 0; i < 320; i++) tickFreight(g, api, addFoe)
  assert.ok(g.foes.some((e) => ['jelly', 'wisp', 'rotor'].includes(e.kind)))
  assert.ok(g.foes.every((e) => e.fly))
})
test('Boarding bonuses complete a pair, stack, or open a fresh family. Extras and redraws cannot collect them.', () => {
  const g = scene(3, 'tower', 1)
  g.cargo = { ghost: 2 }
  g.scrap = 999
  complete(g)
  const ids = waybills(g)
  assert.deepEqual(ids.slice(0, 2), ['lantern', 'ghost'])
  assert.equal(new Set(ids).size, 3)
  assert.ok(freightItems[ids[2]])
  reroll(g)
  assert.deepEqual(waybills(g), ids)
  extra(g, 2)
  assert.deepEqual(g.cargo, { ghost: 2 })
  choose(g, 0)
  assert.deepEqual(g.cargo, { ghost: 2, lantern: 1 })
  assert.equal(g.level, 4)
})
