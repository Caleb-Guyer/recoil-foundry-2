import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { step, api } from '../sim.js'
import { fresh, home, blank } from '../catalog.js'
import { exchange } from '../showdown.js'
import { trioStart } from '../showdown-trio.js'

function fight(job, difficulty, index, seed = 12, n = 2) {
  const g = start(seed, ['rivet', 'scatter'].slice(0, n), fresh(), false, true, { difficulty })
  // The return trip still uses the full mine and coin patterns from
  // the second exchange. First-trip timing is covered separately.
  g.loop = 1
  g.pursuers = []
  g.level = 11
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.time = g.clock = 2
  g.drops = []
  for (const p of g.players) {
    p.x = p.id ? 490 : 22
    p.inv = 0
    p.hp = p.max
  }
  const e = g.foes.find((e) => e.boss)
  e.hp = Math.ceil(e.max * 0.45)
  exchange(g, api, assert.fail)
  g.show.index = index
  trioStart(g, g.show, e, api)
  return g
}

test('No added threats in Easy or in the first demonstration on higher difficulties', () => {
  for (const [tier, round] of [
    [0, 3],
    [1, 0],
    [1, 1],
    [2, 0],
    [3, 0],
  ]) {
    assert.equal(fight('baron', tier, round).show.trio.mines.length, 0)
    assert.equal(fight('marshal', tier, round).show.trio.banks.length, 0)
  }
  assert.equal(fight('baron', 1, 3).show.trio.mines.length, 1)
  assert.equal(fight('baron', 2, 3).show.trio.mines.length, 2)
})

test('Chain mine paths vary, warn both seats at the walls and share one damage budget', () => {
  const rises = new Set()
  const directions = new Set()
  for (let seed = 0; seed < 22; seed++) {
    const g = fight('baron', 2, (seed % 2) + 1, seed)
    const t = g.show.trio
    const [lead, tail] = t.mines
    rises.add(lead.rise)
    directions.add(lead.dir)
    assert.ok(tail.start - lead.start >= 0.52)
    for (const m of t.mines)
      for (const p of g.players)
        assert.ok(m.start + (Math.abs(p.x - m.from) - 24) / m.speed >= 0.849)
    // The returning chain has to brake, warn, travel back and burst.
    let returned = false
    for (let i = 0; i < 360 && !t.turn; i++) {
      if (tail.returning && !returned) {
        returned = true
        assert.equal(tail.dir, -lead.dir)
        assert.ok(tail.start - g.show.age > 0.93)
        assert.equal(tail.snap.r, 76)
      }
      for (const p of g.players) p.inv = 0
      step(g, [blank(), blank()])
    }
    assert.ok(t.turn)
    if (seed % 2 === 1) assert.ok(returned)
    for (const p of g.players) assert.ok(p.max - p.hp <= 2)
  }
  assert.ok(rises.size >= 2 && directions.size === 2)
})

test('A banked shot marks the landing in advance. Clearing the coin still leaves time to disarm the draw', () => {
  const g = fight('marshal', 2, 1, 42, 1)
  const t = g.show.trio
  const p = g.players[0]
  const b = t.banks[0]
  assert.ok(b.impact > 1.0 && b.impact < t.end)
  const plan = [b.x, b.y, b.impact]
  for (let f = 0; f < 185 && !t.turn; f++) {
    step(g, [{ ...blank(), move: p.x < 185 ? 1 : 0, fire: t.online && !t.won }])
    assert.deepEqual([b.x, b.y, b.impact], plan)
    if (t.turn) break
    if (t.won && b.done) {
      assert.equal(p.hp, p.max)
      return
    }
  }
  assert.fail('Expected to reach the coin and win the draw with a stock pilot')
})

test('Running toward the incoming chain clears both mines with a single stock jump', () => {
  for (let seed = 0; seed < 14; seed++) {
    let clear = false
    for (const lead of [0.39, 0.51, 0.31, 0.61, 0.73]) {
      const g = fight('baron', 2, 1, seed, 1)
      const t = g.show.trio
      const p = g.players[0]
      const m = t.mines[0]
      const contact = m.start + Math.abs(m.from - p.x) / m.speed
      for (let f = 0; f < 200 && !t.turn; f++) {
        const go = g.show.age > contact - lead
        step(g, [{ ...blank(), move: go ? -m.dir : 0, jump: go && !p.jumps, hold: true }])
      }
      assert.ok(t.turn)
      if (p.hp === p.max) {
        clear = true
        break
      }
    }
    assert.ok(clear, 'seed ' + seed)
  }
})

test('A missed double draw cannot stack red, gold and coin damage on a single pilot', () => {
  const g = fight('marshal', 3, 2)
  const t = g.show.trio
  assert.equal(t.banks.length, 2)
  for (let f = 0; f < 305 && !t.turn; f++) {
    for (const p of g.players) p.inv = 0
    step(g, [blank(), blank()])
  }
  assert.ok(t.turn)
  assert.ok(t.turn)
  for (const p of g.players) assert.equal(p.hp, p.max - 2)
})

test('A skipped coin always locks the roll direction and landing well before either can hit', () => {
  let seen = 0
  for (let seed = 1; seed < 24; seed++) {
    const g = fight('marshal', 2, 2, seed)
    const t = g.show.trio
    if (!t.skip) continue
    for (let i = 0; i < 200 && !t.rollCoin; i++) step(g, [blank(), blank()])
    const k = t.rollCoin
    assert.ok(k && k.impact - k.start > 0.93)
    const fixed = [k.x, k.y, k.impact, k.roll]
    for (let i = 0; i < 120 && !t.turn; i++) {
      step(g, [
        { ...blank(), move: 1 },
        { ...blank(), move: -1 },
      ])
      assert.deepEqual([k.x, k.y, k.impact, k.roll], fixed)
    }
    assert.ok(k.done && t.turn)
    seen++
  }
  assert.ok(seen > 3)
})
