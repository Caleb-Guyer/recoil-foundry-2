import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { start, choose, claim, stage, reroll, addFoe, complete } from '../run.js'
import { api, step, damage } from '../sim.js'
import { model, act } from '../session.js'
import { freightItems } from '../freight.js'
import { motion } from '../areas.js'
import { setupSidings, sidingOffer, sidingHint, tickSidings, finishSiding } from '../sidings.js'

const ride = (seed = 42, duo = false) =>
  start(seed, duo ? ['rivet', 'scatter'] : ['rivet'], fresh())
const place = (p, { x, y }) => Object.assign(p, { x, y, vx: 0, vy: 0, ground: false, stand: null })
function tick(g, n = 1) {
  for (let i = 0; i < n; i++) step(g, [])
}
function clearGuardian(g) {
  assert.equal(g.mode, 'play')
  assert.ok(g.guardian)
  const boss = g.foes.find((e) => e.guardian)
  assert.ok(boss)
  assert.ok(!g.chest)
  damage(g, boss, 1e6, g.players[0])
  tick(g, 3000)
  assert.equal(g.mode, 'draft')
  assert.equal(g.chest.length, 2)
}
function key(g, p = g.players.at(-1)) {
  const { x, id } = g.switchKey
  g.cam = x - 200
  place(p, g.switchKey)
  tickSidings(g, api)
  assert.equal(g.switchKey, null)
  assert.equal(g.sidingPass, id)
}
function enter(id, duo = false) {
  const seed = { loom: 42, bells: 43, mint: 44 }[id]
  const g = ride(seed, duo)
  key(g)
  complete(g)
  choose(g, 0, true)
  assert.equal(g.siding.id, id)
  assert.equal(g.sidingPass, null)
  assert.equal(g.path.at(-1).siding, id)
  assert.ok(g.arena && g.tiles.length === 5)
  assert.ok(sidingHint(g).includes('0/3'))
  // Isolate the sidings from regular boarding crews.
  g.foes = g.foes.filter((e) => e.ore)
  g.nextWave = 100
  for (const p of g.players) p.inv = 90
  return g
}

test('Winged switch keys return until collected, stay above car three and never change the deal', () => {
  for (let seed = 10; seed < 49; seed++) {
    const a = ride(seed, true),
      b = ride(seed, true)
    const { rng, switchKey: k } = a
    setupSidings(a, {})
    assert.deepEqual(k, a.switchKey)
    assert.equal(a.rng, rng)
    assert.ok(k.x > 896 && k.x < 1334 && k.y >= 66 && k.y < 100)
    assert.ok(a.drops.every((d) => api.dist(k, d) > 24))
    const p = b.players[1]
    p.hp = 0
    place(p, b.switchKey)
    b.cam = p.x - 160
    tickSidings(b, api)
    assert.ok(b.switchKey)
    p.hp = 7
    key(b)
    complete(a)
    complete(b)
    assert.deepEqual(a.choices, b.choices)
    assert.equal(sidingOffer(a), null)
    assert.ok(sidingOffer(b))
    stage(a, { job: 'airlift', scene: 12, mod: 'normal' })
    assert.ok(a.switchKey)
    stage(a, { job: 'escape', scene: 2, mod: 'normal' })
    assert.equal(a.switchKey, null)
    stage(a, { job: 'duel', scene: 6, mod: 'normal' })
    assert.equal(a.switchKey, null)
  }
})

test('A stock jump plus downward recoil can take the key in either mode', () => {
  for (const duo of [false, true]) {
    const g = ride(42, duo),
      k = g.switchKey
    g.foes = []
    g.gates = []
    g.traps = []
    g.cam = k.x - 187
    for (const p of g.players) p.x = k.x
    for (let i = 0; i < 62 && g.switchKey; i++) {
      const input = g.players.map((p) => ({
        ...blank(),
        jump: i === 0,
        hold: true,
        down: true,
        fire: true,
      }))
      step(g, input)
    }
    assert.equal(g.sidingPass, k.id)
  }
})

test('Banked routes survive a redraw, declining, a boss and save reload. The chosen part and raid travel with them.', () => {
  const g = ride(42, true)
  key(g)
  complete(g)
  const card = sidingOffer(g)
  reroll(g)
  assert.deepEqual(sidingOffer(g), card)
  choose(g, 0)
  assert.equal(g.siding, null)
  assert.equal(g.switchKey, null)
  g.level = 5
  complete(g)
  assert.equal(sidingOffer(g), null)
  choose(g, 1, true)
  assert.equal(g.job, g.firstBoss)
  assert.equal(g.sidingPass, card.siding)
  complete(g)
  claim(g, 0)
  const saved = JSON.parse(JSON.stringify(g))
  assert.deepEqual(sidingOffer(saved), card)
  const i = saved.choices.findIndex((c) => c.raid)
  assert.ok(i >= 0)
  const { id, raid } = saved.choices[i]
  choose(saved, i, true)
  assert.equal(saved.siding.name, card.name)
  assert.equal(saved.raid, raid)
  assert.equal(saved.m[id], true)
  assert.equal(saved.path.at(-1).part, id)
  assert.equal(saved.sidingPass, null)
  stage(saved, { job: 'power', scene: 2, mod: 'normal' })
  assert.notEqual(saved.switchKey.id, card.siding)
})

test('Bypasses are exhausted after all three sidings, with no keys in practice or just before the final boss', () => {
  const g = ride()
  const routes = new Set()
  for (let i = 0; i < 3; i++) {
    key(g)
    complete(g)
    // The fifth leg is followed by a boss, so wait for the next draft.
    if (!sidingOffer(g)) {
      choose(g, 0)
      complete(g)
      claim(g, 0)
    }
    choose(g, 0, true)
    routes.add(g.siding.id)
    stage(g, { job: 'rescue', scene: 2, mod: 'normal' })
  }
  assert.equal(routes.size, 3)
  assert.equal(g.switchKey, null)
  const h = ride()
  h.practice = true
  setupSidings(h, {})
  assert.equal(h.switchKey, null)
  h.practice = false
  h.level = 23
  setupSidings(h, {})
  assert.equal(h.switchKey, null)
})

test('Sky Loom lets a partner stay below and resets only on a deck landing by the carrier', () => {
  const g = enter('loom', true)
  const p = g.players[1]
  for (let n = 0; n < 6; n++) {
    motion(g)
    place(
      p,
      g.drops.find((d) => d.hoop),
    )
    tick(g)
    assert.equal(g.done, n + 1)
    if (n === 0) {
      assert.equal(g.siding.progress, 1)
      const thread = g.siding.threads[0]
      const e = addFoe(g, 'bull', (thread.x + thread.X) / 2, (thread.y + thread.Y) / 2)
      tickSidings(g, api)
      tickSidings(g, api)
      assert.equal(e.hp, e.max - 62)
      assert.equal(g.siding.progress, 1)
      g.foes = []
      place(p, { x: 150, y: 234 })
      tick(g)
      assert.equal(g.siding.progress, 0)
    }
  }
  assert.equal(g.siding.progress, 3)
  tick(g, 60)
  clearGuardian(g)
  assert.deepEqual(g.cargo, { kite: 1, anchor: 1 })
})

test('Bell Foundry rings once per bell even with many pellets, reflects six nearby shots, still requires all six waves', () => {
  const g = enter('bells')
  const [p] = g.players
  for (const bell of g.siding.bells) {
    for (let i = 0; i < 10; i++)
      api.round(g, p, bell.x, bell.y, 0, 570, 20, 'rivet', { main: true })
    for (let i = 0; i < 7; i++) api.shot(g, bell.x, bell.y, 0, 250)
    tick(g)
    assert.equal(g.siding.progress, g.siding.bells.indexOf(bell) + 1)
    assert.equal(g.shots.filter((b) => b.smart).length, 6)
    assert.equal(g.enemy.length, 1)
    g.shots = []
    g.enemy = []
  }
  assert.equal(g.mode, 'play')
  assert.ok(sidingHint(g).length <= 40)
  tick(g, 1140)
  clearGuardian(g)
  assert.deepEqual(g.cargo, { drum: 1, clap: 1 })
})

test('Star Mint juggles falling ore, fires stars, and pays one stamp unless three were caught before landing', () => {
  for (const airborne of [false, true]) {
    const g = enter('mint', true)
    const [a, b] = g.players
    a.x = b.x = 28
    g.cargo = { fuse: 2, whistle: 1 }
    for (const e of g.foes) damage(g, e, 1000, a)
    g.freeze = 0
    if (!airborne) tick(g, 110)
    const ore = g.drops.filter((d) => d.kind === 'ore')
    assert.equal(ore.length, 9)
    for (const [i, item] of ore.entries()) {
      place(i % 2 ? a : b, item)
      tick(g)
      if (!i && airborne) {
        assert.equal(g.shots.filter((x) => x.smart).length, 5)
        assert.ok(ore.some((d) => d.vy < -140))
      }
    }
    assert.equal(g.done, 9)
    assert.equal(g.siding.progress, airborne ? 3 : 0)
    tick(g, 60)
    clearGuardian(g)
    assert.equal(g.cargo.whistle, 2)
    assert.equal(g.cargo.coin, airborne ? 1 : undefined)
    const cargo = { ...g.cargo }
    finishSiding(g)
    assert.deepEqual(g.cargo, cargo)
  }
})

test('Siding rewards complete a capped singleton and substitute scrap on full racks', () => {
  const g = enter('loom')
  g.cargo = { moth: 4 }
  complete(g)
  assert.equal(g.cargo.boot, 1)
  const h = enter('bells')
  h.cargo = Object.fromEntries(Object.keys(freightItems).map((k) => [k, 4]))
  h.siding.progress = 3
  h.awards = []
  const before = h.scrap
  finishSiding(h)
  finishSiding(h)
  assert.equal(h.scrap, before + 12)
  assert.equal(h.awards.length, 1)
})

test('A player can inspect a secret ticket, switch back, reload the choice and leave on any part', () => {
  const saved = new Map()
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) || null,
    setItem: (key, value) => saved.set(key, value),
  }
  try {
    const g = ride(43, true)
    key(g)
    complete(g)
    const a = Object.assign(model(), { g, prof: g.profile, screen: 'draft', cursor: 2, age: 1 })
    const parts = g.choices.map((q) => q.id)
    act(a, 'ArrowUp')
    assert.equal(g.boardSiding, true)
    assert.equal(a.cursor, 2)
    act(a, 'KeyW')
    assert.equal(g.boardSiding, false)
    act(a, 'ArrowUp')
    assert.deepEqual(
      g.choices.map((q) => q.id),
      parts,
    )
    const b = model()
    act(b, 'Enter', 0)
    assert.equal(b.screen, 'draft')
    assert.equal(b.g.boardSiding, true)
    b.age = 1
    act(b, 'Enter', 1)
    assert.equal(b.screen, 'play')
    assert.equal(b.g.siding.id, 'bells')
    assert.equal(b.g.boardSiding, false)
    assert.equal(b.g.m[parts[1]], true)
    const c = model()
    act(c, 'Enter', 0)
    assert.equal(c.screen, 'play')
    assert.deepEqual(c.g.siding, b.g.siding)
    step(c.g, [])
    assert.ok(c.g.clock > 0)
  } finally {
    delete globalThis.localStorage
  }
})
