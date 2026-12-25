import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe } from '../run.js'
import { api, damage, step } from '../sim.js'
import { blank, fresh } from '../catalog.js'
import { act, model, pause, tick, choices } from '../session.js'
import {
  freightHooks as hooks,
  freightItems,
  setupFreight,
  tickFreight,
  tickCargo,
} from '../freight.js'

function ride(duo = true, seed = 143209) {
  const g = start(seed, duo ? ['rivet', 'scatter'] : ['rivet'], fresh(), false, true)
  const f = g.freight
  assert.ok(f && f.x > 448 && f.x < 896)
  g.left = f.x - 240
  g.cam = g.left - 8
  g.right = f.x + 240
  g.foes = []
  for (const gate of g.gates) if (gate.x < f.x) gate.open = true
  for (const p of g.players) {
    p.x = f.x
    p.y = f.y
  }
  return g
}

function hold(g, frames) {
  for (let i = 0; i < frames; i++) tickFreight(g, api, addFoe)
}

test('Seeded freight stays clear of gate targets and moving platforms, never rolls the main RNG', () => {
  const seen = new Set()
  for (let seed = 10; seed < 46; seed++) {
    const g = ride(false, seed)
    seen.add(g.freight.prize)
    for (const job of [
      'locks',
      'heist',
      'airlift',
      'rookery',
      'bridge',
      'rescue',
      'bounty',
      'power',
      'vault',
    ]) {
      stage(g, { job, scene: seed % 14, mod: 'normal' })
      const f = g.freight
      assert.ok(f, job + ' ' + seed)
      assert.ok(
        g.tiles.some((t) => !t.elevator && Math.round(t.x + t.w / 2) === f.x && t.y - 30 === f.y),
      )
      assert.ok(g.gates.every((d) => d.x - f.x > 74 || f.x - d.x > 37))
      const { rng } = g
      setupFreight(g)
      assert.equal(g.rng, rng)
      assert.deepEqual(g.freight, f)
    }
    for (const job of ['escape', 'siege', 'baron', 'ghost', 'boss']) {
      stage(g, { job, scene: 0, mod: 'normal' })
      assert.equal(g.freight, null)
    }
  }
  for (let seed = 46; seed < 650; seed++) seen.add(ride(false, seed).freight.prize)
  assert.equal(seen.size, 30)
  assert.deepEqual(seen, new Set(Object.keys(freightItems)))
})

test('Passing and lingering never summon an unpaid wave. Two pilots run a single clock.', () => {
  for (const duo of [false, true]) {
    const g = ride(duo)
    const { rng, freight: f } = g
    hold(g, 125)
    assert.equal(g.foes.length, 0)
    assert.equal(g.cargo, undefined)
    for (const p of g.players) p.x += 85
    hold(g, 42)
    assert.equal(f.charge, 0)
    const p = g.players[0]
    p.x = f.x
    hold(g, 60)
    if (duo) {
      p.x += 85
      g.players[1].x = f.x
    }
    hold(g, 65)
    assert.equal(f.phase, 0)
    hold(g, 1)
    assert.equal(f.phase, 1)
    assert.equal(f.alarm, 1)
    assert.equal(g.rng, rng)
    assert.equal(g.foes.length, 1)
    assert.ok(
      g.foes.every((e) => e.warn >= 0.85 && g.players.every((p) => Math.abs(e.x - p.x) >= 88)),
    )
    hold(g, 167)
    assert.equal(f.phase, 1)
    hold(g, 1)
    assert.equal(f.phase, 2)
    hold(g, 192)
    assert.equal(f.phase, 3)
    assert.equal(f.alarm, 3)
    assert.equal(f.cable, null)
    assert.deepEqual(g.cargo, { whistle: 2, fuse: 1 })
    const state = JSON.stringify([g.cargo, g.foes])
    hold(g, 1200)
    assert.equal(state, JSON.stringify([g.cargo, g.foes]))
  }
})

test('A fallen pilot cannot earn cargo. Leaving pauses the motor and avoids a committed strike.', () => {
  const g = ride(),
    [a, b] = g.players
  b.hp = 0
  hold(g, 126 + 100)
  const f = g.freight
  assert.ok(f.cable)
  const { charge } = f
  const hp = a.hp
  a.x = f.x + 75
  hold(g, 80)
  assert.equal(f.charge, charge)
  assert.equal(f.cable, null)
  assert.equal(a.hp, hp)
  a.x = f.x
  hold(g, 91)
  assert.equal(f.phase, 2)
  assert.ok(f.cable === null)
  hold(g, 50)
  assert.ok(f.cable.left > 0.7)
  hold(g, 60)
  assert.equal(a.hp, hp - 1)
  g.cam = f.x + 80
  hold(g, 1)
  assert.equal(g.freight, null)
  assert.deepEqual(g.cargo, { whistle: 2 })
})

test('Crowded fights defer patrols. Full stacks pay a finite amount of scrap.', () => {
  const g = ride()
  g.cargo = Object.fromEntries(Object.keys(freightItems).map((k) => [k, 4]))
  setupFreight(g)
  g.enemy = Array.from({ length: 10 }, () => ({}))
  const old = g.scrap
  hold(g, 800)
  assert.equal(g.foes.length, 0)
  assert.equal(g.scrap, old + 18)
  assert.ok(Object.values(g.cargo).every((n) => n === 4))
})

test('Kill effects can feed each other. Each ghost car only strikes its target once.', () => {
  const g = ride(),
    p = g.players[0]
  g.cargo = { fuse: 3, whistle: 2 }
  const foes = [10, 54, 99].map((dx) => addFoe(g, 'hound', p.x + dx, p.y))
  for (const e of foes) e.hp = 25
  damage(g, foes[0], 30, p, 'shot')
  for (let i = 0; i < 40; i++) tickCargo(g, api)
  assert.equal(g.kills, 3)
  assert.equal(g.freightFX.filter((z) => z.type === 'train').length, 2)
  const last = addFoe(g, 'bull', p.x + 237, p.y)
  last.hp = 200
  for (let i = 0; i < 100; i++) tickCargo(g, api)
  assert.equal(last.hp, 200 - 2 * 49)
  assert.equal(g.freightFX.length, 0)
})

test('A fork counts successful trigger pulls once, not pellets or echo shots', () => {
  const g = ride(),
    p = g.players[0]
  g.cargo = { fork: 2 }
  const origin = addFoe(g, 'hound', p.x, p.y),
    target = addFoe(g, 'bull', p.x + 50, p.y)
  const first = target.hp
  for (let i = 0; i < 3; i++) {
    hooks.hit(g, { p, extra: true, volley: {} }, origin, api)
    const volley = {}
    for (let j = 0; j < 20; j++) hooks.hit(g, { p, volley }, origin, api)
    assert.equal(target.hp, first - (i === 2 ? 30 : 0))
  }
})

test('Travel, takeoff and landing trigger different stacks without spending kick or core charges', () => {
  const g = ride(),
    p = g.players[0]
  g.cargo = { wheel: 2, boot: 3, moth: 4 }
  p.ground = false
  hooks.jump(g, p, api)
  assert.equal(g.freightFX.length, 3)
  for (let i = 0; i < 41; i++) {
    p.x += 4
    hooks.tick(g, p, blank(), api)
  }
  hooks.fire(g, p, { echo: true, a: 0 }, api)
  assert.equal(g.shots.length, 0)
  hooks.fire(g, p, { echo: false, a: 0 }, api)
  hooks.fire(g, p, { echo: false, a: 0 }, api)
  hooks.land(g, p, 180, api)
  assert.equal(g.shots.filter((b) => b.kind === 'saw').length, 2)
  assert.equal(g.shots.filter((b) => b.kind === 'moth').length, 6)
  assert.ok(g.shots.every((b) => !b.main))
  assert.equal(p.springs, 2)
  const loot = { ...g.cargo }
  stage(g, { scene: 0, mod: 'normal', job: 'baron' })
  assert.deepEqual(g.cargo, loot)
  assert.equal(g.freightFX.length, 0)
  assert.equal(g.shots.length, 0)
  assert.equal(g.players[0].rig.travel, 0)
  for (let i = 0; i < 180; i++)
    step(
      g,
      g.players.map(() => ({
        ...blank(),
        fire: true,
        jump: i % 80 === 0,
        move: i % 90 < 45 ? 1 : -1,
      })),
    )
  assert.ok(g.players.every((p) => Number.isFinite(p.x + p.y + p.hp)))
})

test('Ride checkpoints preserve shared cargo, journal lookup and fresh departure state', () => {
  const data = new Map()
  globalThis.localStorage = { setItem: (k, v) => data.set(k, v), getItem: (k) => data.get(k) }
  try {
    const a = model()
    act(a, 'Enter', 1)
    act(a, 'Enter', 0)
    while (a.screen === 'core' || a.screen === 'arm') act(a, 'Enter')
    assert.equal(a.screen, 'play')
    const g = a.g
    g.cargo = { moth: 2, boot: 1 }
    pause(a)
    act(a, 'freight')
    assert.equal(a.screen, 'journal')
    assert.equal(choices(a)[a.cursor], 'Hot freight')
    act(a, 'Escape')
    act(a, 'Escape')
    assert.equal(a.screen, 'play')
    g.finish = 0.001
    tick(a)
    const b = model()
    act(b, 'Enter', 0)
    assert.deepEqual(b.g.cargo, g.cargo)
    for (let i = 0; i < 4 && b.screen !== 'play'; i++) {
      b.age = 2
      act(b, 'Enter', 0)
    }
    assert.equal(b.screen, 'play')
    assert.ok(b.g.players.every((p) => p.rig.turn === 0))
    assert.deepEqual(b.g.cargo, g.cargo)
    assert.equal(b.g.freightFX.length, 0)
    const resumed = model()
    act(resumed, 'Enter', 0)
    assert.deepEqual(resumed.g.cargo, g.cargo)
    assert.deepEqual(resumed.g.freight, b.g.freight)
  } finally {
    delete globalThis.localStorage
  }
})
