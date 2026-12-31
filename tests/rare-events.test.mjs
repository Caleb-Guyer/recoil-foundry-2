import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, allBosses } from '../catalog.js'
import { addFoe, stage, start } from '../run.js'
import { api, shoot, step } from '../sim.js'
import { drawRareEvent, rareHooks, setupRareEvent, tickRareEvent, tradeNotice } from '../rare-events.js'

const ids = ['trouble', 'market', 'heist', 'unstable', 'runaway']
function scene(id, players = 2) {
  const g = start(71, Array(players).fill('rivet'), fresh(), false, false)
  g.level = 6
  stage(g, { scene: 0, job: 'locks', mod: 'normal' })
  Object.assign(g, {
    foes: [], drops: [], gates: [], traps: [], track: [], rare: null,
    incident: null, freight: null, nextLocker: null, pressure: null,
    specimen: null, switchKey: null, right: 504, clock: 2, toastT: 0,
  })
  if (id) {
    for (g.seed = 10001; g.seed < 11500; g.seed++) {
      setupRareEvent(g)
      if (g.rare?.id === id) break
    }
    assert.equal(g.rare?.id, id)
  }
  return g
}
function tick(g, n = 1) {
  for (let i = 0; i < n; i++) {
    g.clock += api.dt
    g.toastT -= api.dt
    tickRareEvent(g, g.players.filter(p => p.hp), api)
  }
}
function dock(g) {
  const { x, y } = g.rare
  Object.assign(g, { left: x - 210, right: x + 286, cam: x - 218 })
  for (const p of g.players) Object.assign(p, { x, y, ground: true, vx: 0 })
}

test('Rare departures use an independent draw and never displace a scheduled encounter', () => {
  const g = scene()
  const rng = g.rng
  for (const loop of [0, 1]) {
    g.loop = loop
    const seen = new Set()
    for (let i = 1; i <= 1000; i++) {
      g.seed = i
      setupRareEvent(g)
      const first = g.rare
      setupRareEvent(g)
      assert.deepEqual(g.rare, first)
      if (first) seen.add(first.id)
    }
    assert.deepEqual(seen, new Set(ids))
  }
  assert.equal(g.rng, rng)
  const base = scene('trouble')
  for (const override of [{ arena: true }, { level: 1 }, { practice: true }, { approach: {} },
    { raid: 'queen' }, { incident: {} }, { guardian: {} }, { shift: {} }, { siding: {} },
    ...[...allBosses, 'bridge', 'escape'].map(job => ({ job }))]) {
    const copy = { ...base, ...override }
    setupRareEvent(copy)
    assert.equal(copy.rare, null)
  }
})

test('A passing, firing or rescuing pilot never opts in. One full stop serves the entire crew', () => {
  for (const id of ['market', 'heist']) {
    const g = scene(id)
    dock(g)
    for (const p of g.players) p.fireHeld = true
    tick(g, 100)
    assert.equal(g.rare.charge, 0)
    for (const p of g.players) Object.assign(p, { fireHeld: false, vx: 175 })
    tick(g, 100)
    assert.equal(g.rare.charge, 0)
    for (const p of g.players) p.vx = 0
    g.players[1].hp = 0
    tick(g, 100)
    assert.equal(g.rare.charge, 0)
    g.players[1].hp = 3
    tick(g, 74)
    assert.ok(g.rare.charge > 1)
    tick(g)
    assert.equal(g.rare, null)
    assert.equal(g.mode, 'play')
    if (id === 'market') {
      assert.deepEqual(g.oddities, ['loan'])
      assert.equal(g.journal.at(-1).key, 'loan')
      g.scrap = 3
      addFoe(g, 'hound', g.players[0].x + 100, g.players[0].y)
      shoot(g, g.players[0], 0)
      assert.equal(g.shots.filter(b => b.source === 'loan').length, 3)
      assert.equal(g.scrap, 2)
    } else {
      assert.equal(g.scrap, 50)
      assert.equal(g.heistDebt, 2)
    }
  }
})

test('Station docking requires an uninterrupted price notice in the live simulation', () => {
  for (const id of ['market', 'heist']) {
    const g = scene(id, 1)
    dock(g)
    for (let i = 0; i < 60; i++) step(g, [])
    assert.equal(tradeNotice(g), g.toast)
    assert.ok(g.rare.charge > 0.9)
    g.raidEvent = {}
    assert.equal(tradeNotice(g), null)
    tick(g)
    g.raidEvent = null
    assert.equal(g.rare.charge, 0)
    g.freight = { near: true, phase: 0 }
    tick(g, 80)
    assert.equal(tradeNotice(g), null)
    assert.equal(g.rare.charge, 0)
    g.freight = null
    for (let i = 0; i < 74; i++) step(g, [])
    assert.ok(g.rare.charge > 1)
    step(g, [])
    assert.equal(g.rare, null)
    assert.equal(tradeNotice(g), null)
  }
})

test('The heist sends exactly two later hunters and carries the debt past protected fights', () => {
  const g = scene('heist')
  dock(g)
  tick(g, 80)
  assert.equal(g.foes.length, 0)
  for (const job of allBosses) {
    const protectedFight = { ...g, arena: true, job }
    setupRareEvent(protectedFight)
    assert.equal(protectedFight.rare, null)
    assert.equal(protectedFight.heistDebt, 2)
  }
  for (const n of [1, 0]) {
    g.level++
    if (!n) Object.assign(g, { arena: true, job: 'relay' })
    setupRareEvent(g)
    const rng = g.rng
    g.pressure = { fuse: {} }
    tick(g, 60)
    assert.equal(g.foes.length, 0)
    g.pressure = null
    tick(g, 80)
    assert.equal(g.foes.length, 1)
    assert.ok(g.foes[0].hunter && g.foes[0].warn > 1)
    assert.equal(g.heistDebt, n)
    assert.equal(g.rng, rng)
    g.foes.length = 0
  }
  setupRareEvent(g)
  assert.notEqual(g.rare?.id, 'hunter')
})

test('Unstable cargo gives each pilot an independent fragment budget without affecting recoil', () => {
  const g = scene('unstable')
  tick(g)
  const e = addFoe(g, 'hound', 185, 120)
  for (const p of g.players) {
    p.ground = false
    shoot(g, p, Math.PI / 2)
    assert.equal(p.vy, -130)
    const b = g.shots.at(-1)
    assert.ok(b.unstable && b.through === 1)
    for (let i = 0; i < 50; i++) rareHooks.hit(g, b, e)
  }
  assert.equal(g.rare.moons.length, 2)
  tick(g, 14)
  const sparks = g.shots.filter(b => b.source === 'unstable')
  assert.equal(sparks.length, 4)
  assert.ok(sparks.every(b => b.smart && !b.main && b.hits.includes(e.uid)))
  tick(g, 350)
  assert.equal(g.rare, null)
  shoot(g, g.players[0], 0)
  assert.equal(g.shots.at(-1).through, 0)
})

test('Runaway breaks three signs on its own and rewards an early shot without consuming it', () => {
  for (const early of [true, false]) {
    const g = scene('runaway', 1)
    tick(g, 24)
    if (early) {
      const { x, y } = g.rare
      const b = api.round(g, g.players[0], x, y, 0, 400, 11, 'rivet', { main: true })
      tick(g)
      assert.ok(!b.remove)
    }
    tick(g, 300)
    assert.deepEqual(g.drops.map(d => d.kind), [early ? 'bag' : 'coin', 'coin', 'coin'])
    const t = g.rare.speedTime
    tick(g, 200)
    assert.ok(t > 0 && g.rare.speedTime === t)
    assert.equal(g.shots.filter(b => b.source === 'timber').length, 6)
  }
})

test('Double Trouble separates the two warnings and never awards a raid ticket', () => {
  const g = scene('trouble')
  g.pressure = { event: {} }
  tick(g, 180)
  assert.equal(g.rare.t, 0)
  g.pressure = null
  const visits = g.rare.visits.slice()
  const starts = [], ends = []
  for (let i = 0; i < 420; i++) {
    const prior = g.raidEvent
    tick(g)
    if (!prior && g.raidEvent) starts.push([g.raidEvent.kind, i])
    if (prior && !g.raidEvent) ends.push(i)
    assert.equal(g.raid, null)
  }
  assert.deepEqual(starts.map(([k]) => k), visits)
  assert.ok(starts[1][1] - ends[0] >= 50)
  assert.equal(g.rare, null)
  assert.equal(g.scrap, 12)
})

test('Each rare event renders from serialized state with bounded finite pixel draws', () => {
  let n
  const c = { fillRect(...args) { n++; assert.ok(args.every(Number.isFinite)) } }
  for (const id of ids) {
    const g = scene(id)
    if (id === 'market' || id === 'heist') dock(g)
    let most = 0
    for (let i = 0; i < 420; i++) {
      tick(g)
      if (i === 3 && id === 'unstable') {
        shoot(g, g.players[0], 0)
        rareHooks.hit(g, g.shots[0], { uid: 7 })
      }
      g.rare = JSON.parse(JSON.stringify(g.rare))
      for (const quiet of [true, false]) {
        n = 0
        drawRareEvent(c, g, quiet)
        most = Math.max(most, n)
      }
    }
    assert.ok(most > 0 && most < 250, id + ' drew ' + most)
  }
})
