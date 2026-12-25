import test from 'node:test'
import assert from 'node:assert/strict'
import { start, addFoe } from '../run.js'
import { fresh } from '../catalog.js'
import { beasts, stepBeast, drawBeastField } from '../bestiary.js'
import { stepMob } from '../mob-ai.js'

const kinds = ['bull', 'mole', 'hound', 'gunner', 'wasp', 'kite', ...Object.keys(beasts)]
function setup(kind, rate = 1, crew = 1, elite = false) {
  const g = start(271828, Array(crew).fill('rivet'), fresh())
  Object.assign(g, { foes: [], tiles: [], left: 8, right: 504, cam: 0, width: 512 })
  const [p, q] = g.players
  Object.assign(p, { x: 212, y: 230, vx: 0, vy: 0 })
  if (q) Object.assign(q, { x: 402, y: 99 })
  const e = addFoe(g, kind, 266, null, elite)
  if (e.fly) e.y = 176
  e.veteran = true
  e.cd = 0
  const rng = g.rng,
    hits = [],
    shots = [],
    warnings = []
  const attacks = {
    hurt(g, q) {
      hits.push(q.id)
    },
    warn(g, x, y, X, Y, t) {
      warnings.push({ x, y, X, Y, t })
    },
    shot(g, x, y, a, v, r) {
      shots.push({ x, y, a, v, r })
    },
  }
  const draw = (...a) => assert.ok(a.every(Number.isFinite))
  const brush = { fillRect: draw }
  const step = beasts[kind] ? stepBeast : stepMob
  function advance(frames = 1) {
    for (let i = 0; i < frames; i++) {
      step(g, e, p, rate / 60, attacks)
      if (beasts[kind]) drawBeastField(brush, g, e, e.time)
      assert.ok(Number.isFinite(e.x + e.y + e.vx + e.vy + e.wind))
    }
    assert.equal(g.rng, rng)
  }
  function until(mode) {
    for (let i = 0; i < 210 && e.mode !== mode; i++) advance()
    assert.equal(e.mode, mode, kind)
  }
  return { g, e, p, q, hits, shots, warnings, advance, until }
}

test('All veteran windups give at least half a second of warning, even at maximum tempo', () => {
  for (const k of kinds)
    for (const rate of [1, 1.456]) {
      const { e, hits, shots, warnings, advance } = setup(k, rate)
      const hp = e.hp
      advance()
      assert.equal(e.mode, 'wind', k)
      assert.ok(e.duration / rate >= 0.5, k)
      assert.ok(
        warnings.every((w) => w.t >= 0.5),
        k,
      )
      advance(30)
      assert.equal(hits.length + shots.length, 0, k)
      assert.equal(e.hp, hp)
      e.hp = 0
      advance(78)
      assert.equal(hits.length + shots.length, 0, k)
    }
})

test('A horizontal shot aimed right always draws a finite lane', () => {
  for (const veteran of [false, true]) {
    const { p, e, warnings, advance } = setup('gunner')
    e.veteran = veteran
    p.x = 423
    p.y = e.ground
    advance()
    const { x, y, X, Y } = warnings[0]
    assert.ok(Number.isFinite(x + y + X + Y))
    assert.ok(X > x)
    assert.equal(Y, y)
  }
})

test('Thawing at maximum tempo preserves the veteran warning window', () => {
  for (const kind of kinds) {
    const { g, e, p } = setup(kind)
    const step = beasts[kind] ? stepBeast : stepMob
    const attack = {
      warn() {},
      shot() {
        assert.fail(kind)
      },
      hurt() {
        assert.fail(kind)
      },
    }
    step(g, e, p, 0.46 / 60, attack)
    for (let i = 0; i < 30; i++) step(g, e, p, 1.456 / 60, attack)
    assert.equal(e.mode, 'wind', kind)
  }
})

test('Veterans catch a short opening by preparing earlier without shortening the actual tell', () => {
  for (const k of kinds) {
    const veteran = setup(k),
      stock = setup(k)
    stock.e.veteran = false
    veteran.e.cd = stock.e.cd = 1.2
    const initial = stock.e.max
    veteran.advance(24)
    stock.advance(24)
    assert.equal(veteran.e.mode, 'wind', k)
    assert.equal(stock.e.mode, 'idle', k)
    assert.equal(veteran.e.max, initial)
  }
})

test('Split fire paints both locked lanes and refuses to track pilots after committing', () => {
  for (const k of ['gunner', 'wasp', 'kite']) {
    const { p, q, e, warnings, advance, shots, until } = setup(k, 1, 2)
    advance()
    assert.equal(warnings.length, 2)
    p.x = 400
    q.x = 125
    until('idle')
    assert.equal(shots.length, 2)
    for (const [i, s] of shots.entries()) {
      const { x, y, X, Y } = warnings[i]
      assert.ok(Number.isFinite(x + y + X + Y))
      assert.ok(Math.cos(Math.atan2(Y - y, X - x) - s.a) > 0.9999)
    }
    assert.equal(e.hp, e.max)
  }
})

test('A veteran hound or mole follows its marked arc, leaving the original path safe to dodge', () => {
  for (const k of ['hound', 'mole']) {
    const { e, p, hits, warnings, advance, until } = setup(k)
    advance()
    assert.equal(warnings.length, 6)
    assert.equal(warnings.at(-1).X, e.goal)
    p.x = 380
    until('idle')
    assert.equal(e.x, warnings.at(-1).X)
    assert.equal(hits.length, 0)
  }
})

test('Veteran bull brakes, warns, then charges back. A high ledge is safe for both passes', () => {
  const { p, hits, warnings, until } = setup('bull')
  p.y = 140
  until('reload')
  assert.equal(warnings.length, 1)
  until('wind')
  assert.equal(warnings.length, 2)
  assert.ok(warnings[1].t >= 0.5)
  until('idle')
  assert.equal(hits.length, 0)
})

test('Puffcap twin pods can catch both players but leave an open lane between them', () => {
  for (const dodge of [false, true]) {
    const { g, p, q, e, hits, advance, until } = setup('spore', 1, 2)
    g.tiles = [{ x: 366, y: 109, w: 88 }]
    advance()
    assert.deepEqual(e.twin, { x: 402, y: 104 })
    if (dodge) {
      p.x = 301
      q.x = 300
    }
    until('idle')
    assert.deepEqual(hits, dodge ? [] : [0, 1])
  }
})

test('Veteran Starling and Foxfire telegraph the return along the same path', () => {
  for (const k of ['wisp', 'fox']) {
    const { e, p, hits, until } = setup(k, 1.456)
    until(k === 'wisp' ? 'dive' : 'rush')
    const start = { ...e.from }
    p.x = 395
    until(k === 'wisp' ? 'wind' : 'draw')
    assert.ok(e.back)
    assert.deepEqual(e.to, start)
    assert.ok(e.duration / 1.456 >= 0.5)
    until('idle')
    assert.equal(hits.length, 0)
  }
})

test('Veteran tactics stay serializable across solo and co-op attack cycles', () => {
  for (const k of kinds)
    for (const count of [1, 2]) {
      const { e, p, g, warnings, shots, advance } = setup(k, 1.456, count, true)
      p.vx = 135
      p.y = e.ground
      advance(320)
      for (const v of [...warnings, ...shots]) assert.ok(Object.values(v).every(Number.isFinite))
      JSON.stringify(g)
    }
})
