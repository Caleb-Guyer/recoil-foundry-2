import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, home } from '../catalog.js'
import { difficulties } from '../difficulty.js'
import { start, stage } from '../run.js'
import { api } from '../sim.js'
import { observe } from '../read.js'
import { rivalAct } from '../rival-act.js'
import { exchange } from '../showdown.js'
import { advanceFinale } from '../finale.js'

function room(job, difficulty, seats, level, totalLegs = 10, hp = 4) {
  const g = start(563452, ['rivet', 'scatter'].slice(0, seats), fresh(), false, false,
    { difficulty, totalLegs })
  g.level = level - 1
  for (const p of g.players) p.hp = hp
  stage(g, { job, scene: home[job] ?? 6, mod: 'normal' })
  g.clock = g.time = 2
  return g
}

test('Solo Express carries damage into bosses without lowering the guaranteed start', () => {
  for (const difficulty of difficulties.keys()) {
    for (const [job, level] of [['digger', 4], ['baron', 7], ['boss', 10]]) {
      const solo = hp => room(job, difficulty, 1, level, 10, hp).players[0].hp
      assert.equal(solo(4), [level === 4 ? 7 : 6, 5, 4, 4][difficulty])
      assert.equal(solo(1), [5, 4, 3, 2][difficulty])
      assert.deepEqual(room(job, difficulty, 2, level).players.map(p => p.hp), [5, 5])
    }
    assert.equal(room('baron', difficulty, 1, 6, 24).players[0].hp, 7)
  }
})

function encounter(job, difficulty, seats, level, totalLegs) {
  const g = room(job, difficulty, seats, level, totalLegs)
  const e = g.foes.find(f => f.boss)
  e.hp = Math.ceil(e.max * 0.45)
  for (const p of g.players) p.x = p.id ? 408 : 104
  exchange(g, api, assert.fail, rivalAct)
  assert.ok(g.show.act)
  return { g, e, s: g.show }
}

test('Motherlode introduces the seam before adding falling drills for two pilots', () => {
  for (const difficulty of [1, 2, 3]) {
    const { g, s, e } = encounter('digger', difficulty, 2, 7)
    for (let i = 1; i <= 3; i++) {
      s.index = i
      rivalAct.start(g, s, e, api)
      assert.equal(s.bore.firstCut, i === 3)
    }
  }
})

test('The Baron alternates low escorts and mine sweeps in late Express co-op', () => {
  const { g, e, s } = encounter('baron', 2, 2, 7)
  s.index = 1
  rivalAct.start(g, s, e, api)
  assert.equal(s.trio.mines.length, 0)
  assert.equal(s.trio.fragments.length, 2)
  s.index++
  rivalAct.start(g, s, e, api)
  assert.equal(s.trio.mines.length, 2)
  assert.equal(s.trio.fragments.length, 0)
  assert.equal(s.trio.bombs.length, 2)
})

test('Empty air costs one heart with a shared Express valve, hooks still hit for two', () => {
  for (const [seats, legs] of [[1, 10], [2, 10], [2, 24]]) {
    const { g, s, e } = encounter('kraken', 2, seats, legs === 10 ? 7 : 12, legs)
    s.index = 1
    rivalAct.start(g, s, e, api)
    s.age = 1.46 / s.scale - api.dt
    s.tide.jets = []
    s.tide.hooks = [{ x: g.players[0].x, hits: 0 }]
    for (const p of g.players) {
      p.y = 234
      s.tide.air[p.id] = 0.999
    }
    const hits = []
    rivalAct.tick(g, s, e, { ...api, hurt: (_, p, x, n) => hits.push([p.id, n]) }, assert.fail)
    const air = seats === 2 && legs === 10 ? 1 : 2
    assert.deepEqual(hits, [...g.players.map(p => [p.id, air]), [0, 2]])
  }
})

const harmless = { ...api, hurt() {} }
test('Express shield damage ramps by tier, including the second shield on Normal', () => {
  for (const job of ['boss', 'ghost']) for (const difficulty of difficulties.keys())
    for (const phase of [1, 2]) {
      const g = room(job, difficulty, 1, 10)
      const e = g.foes[0]
      e.brakes = e.phase = phase
      e.duel = {}
      advanceFinale(g, harmless)
      assert.equal(g.finale.light, difficulty === 0 || (phase === 1 && difficulty === 1))
    }
})

test('Express handcar stays on the warned rail even when pilots change height', () => {
  for (const difficulty of difficulties.keys()) {
    const g = room('boss', difficulty, 2, 10)
    const e = g.foes[0]
    e.brakes = 2
    const brake = e.duel = {}
    const edges = new Map()
    let cart = false
    for (let i = 0; i < 460 && e.duel; i++) {
      for (const p of g.players) p.y = i % 30 < 15 ? 90 : 230
      observe(g, e)
      advanceFinale(g, harmless)
      const w = brake.wave
      if (w.pass < 0) continue
      if (!edges.has(w.pass)) {
        assert.ok(w.start - w.cue >= 0.66)
        edges.set(w.pass, w.edge)
      }
      assert.equal(w.edge, edges.get(w.pass))
      if (w.cart) {
        assert.equal(w.cart.y, w.lane)
        cart = true
      }
    }
    assert.equal(edges.size, 4)
    assert.equal(cart, difficulty >= 2)
  }
})

test('Only Hard and Overtime remove the deck row on alternate Express bells', () => {
  for (const difficulty of difficulties.keys()) {
    const g = room('ghost', difficulty, 2, 10)
    const e = g.foes[0]
    e.phase = 2
    e.duel = {}
    const air = []
    for (let i = 0; i < 420 && e.duel; i++) {
      advanceFinale(g, harmless)
      const w = e.prism
      if (w.age !== 1) continue
      air.push(!w.gems.some(m => m.y === 220))
      assert.ok(w.gems.filter(m => Math.abs(m.y - 157) < m.h).length >= 2)
    }
    assert.deepEqual(air, [false, difficulty >= 2, false, difficulty >= 2])
  }
})
