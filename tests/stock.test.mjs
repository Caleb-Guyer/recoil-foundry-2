import assert from 'node:assert/strict'
import test from 'node:test'
import { api } from '../sim.js'
import { start, addFoe } from '../run.js'
import { fresh } from '../catalog.js'
import {
  stockHooks as hooks,
  setupStock,
  tickStock,
  stockItems,
  stockPairs,
  drawStock,
} from '../stock.js'

function scene(cargo) {
  const g = start(57072, ['rivet', 'scatter'], fresh(), false, true)
  Object.assign(g, { left: 8, right: 504, foes: [], drops: [], cargo })
  const [p, q] = g.players
  p.x = 160
  p.y = 130
  q.x = 340
  q.y = 130
  setupStock(g)
  return { g, p, q }
}
function tick(g, n) {
  for (let i = 0; i < n; i++) {
    g.clock += api.dt
    tickStock(g, api)
  }
}
function foe(g, x, y) {
  return addFoe(g, 'bull', x, y)
}
function fire(g, p, count) {
  for (let i = 0; i < count; i++) hooks.fire(g, p, { a: 0, echo: false }, api)
}

test('Every stock pairing has distinct halves and fits the journal', () => {
  const ids = stockPairs.flatMap(([a, b]) => [a, b])
  assert.deepEqual(ids, Object.keys(stockItems))
  assert.equal(new Set(ids).size, 12)
  for (const [, , name, line] of stockPairs) assert.ok(name.length <= 13 && line.length <= 36)
  for (const [name, line] of Object.values(stockItems))
    assert.ok(name.length <= 12 && line.length <= 29)
})

test('Lodestone pulls toward the nearer pilot, never steals keys, ore or mail and pays no extra scrap', () => {
  for (let rank = 1; rank <= 4; rank++) {
    const { g, p } = scene({ magnet: rank, coin: rank })
    g.drops = ['coin', 'bag', 'key', 'ore', 'mail'].map((kind) => ({ kind, x: 265, y: 130 }))
    tick(g, 1)
    assert.deepEqual(
      g.drops.map((d) => d.x > 265),
      [true, true, false, false, false],
    )
    hooks.collect(g, p, g.drops[0], api)
    assert.equal(g.scrap, 0)
    assert.equal(g.shots.length, rank + 1)
    assert.ok(g.shots.every((b) => b.banks === 2 && !b.main))
    const e = foe(g, 195, 130)
    tick(g, 90)
    assert.equal(e.max - e.hp, 29)
    tick(g, 80)
    assert.equal(g.stock[0].orbit.length, 0)
  }
})

test('Kites deploy in flight, fire and converge on landing with the Keel', () => {
  const { g, p } = scene({ kite: 4, anchor: 1 })
  p.ground = false
  const e = foe(g, 202, 130)
  tick(g, 60)
  assert.equal(g.stock[0].kites.length, 4)
  assert.ok(g.shots.length >= 4)
  hooks.land(g, p, 105, api)
  assert.equal(g.stock[0].kites.length, 0)
  assert.equal(g.fx.filter((f) => f.type === 'ray').length, 4)
  assert.ok(e.hp < e.max)
  const hp = e.hp
  hooks.land(g, p, 105, api)
  assert.equal(e.hp, hp)
})

test('Needles charge once per volley and Cross stitch catches a machine entering the line', () => {
  const { g, p } = scene({ needle: 3, spool: 2 })
  const start = foe(g, 202, 130),
    end = foe(g, 309, 130)
  const volley = {}
  for (let i = 0; i < 8; i++) hooks.hit(g, { p, volley }, start, api)
  assert.equal(g.stock[0].pins.length, 1)
  assert.equal(g.stock[0].links.length, 1)
  const between = foe(g, 250, 130)
  tick(g, 30)
  assert.equal(end.max - end.hp, 18)
  assert.equal(start.max - start.hp, 18 + 3 * 12)
  assert.equal(between.max - between.hp, 32)
})

test('The two rhythm items keep independent pilot counts and ignore echo shots', () => {
  const { g, p, q } = scene({ drum: 2, clap: 1 })
  const e = foe(g, 364, 130)
  fire(g, p, 3)
  fire(g, q, 1)
  hooks.fire(g, p, { a: 0, echo: true }, api)
  tick(g, 24)
  assert.equal(g.shots.length, 2)
  assert.equal(e.hp, e.max)
  fire(g, p, 1)
  tick(g, 24)
  assert.equal(g.shots.length, 4)
  assert.equal(e.max - e.hp, 21)
  assert.equal(g.stock[0].clocks.length, 0)
})

test('Petals immediately wake existing thorns. Crowded kills cannot overfill either limit.', () => {
  const { g, p } = scene({ seed: 2, bloom: 3 })
  const wreck = { x: 212, y: 132 }
  foe(g, 300, 132)
  hooks.kill(g, p, wreck, 'shot', api)
  tick(g, 11)
  assert.equal(g.shots.length, 1)
  hooks.kill(g, p, wreck, 'shot', api)
  tick(g, 1)
  assert.equal(g.shots.length, 8)
  assert.ok(g.shots.slice(1, 6).every((b) => b.smart))
  for (let k = 0; k < 200; k++) hooks.kill(g, p, wreck, 'shot', api)
  assert.equal(g.stock[0].beds.length, 3)
  assert.equal(g.shots.length, 165)
  tick(g, 166)
  assert.equal(g.stock[0].beds.length, 0)
})

test('Sundog makes three distinct rays. Scatter cannot multiply glass shards.', () => {
  const { g, p } = scene({ prism: 4, lens: 2 })
  const middle = foe(g, 380, 130),
    side = foe(g, 380, 190),
    protectedOne = foe(g, 380, 70)
  protectedOne.warn = 1
  fire(g, p, 5)
  assert.equal(middle.max - middle.hp, 41)
  assert.ok(side.hp < side.max)
  assert.equal(protectedOne.hp, protectedOne.max)
  const b = { p, x: 380, y: 130, vx: 100, vy: 0, volley: {} }
  for (let i = 0; i < 8; i++) hooks.hit(g, b, middle, api)
  assert.equal(g.shots.length, 6)
  assert.ok(g.shots.every((z) => z.hits.includes(middle.uid) && !z.main))
})

test('Loaded stock is safe on old saves, stays deterministic and draws without mutating playback', () => {
  const { g, p } = scene(Object.fromEntries(Object.keys(stockItems).map((id) => [id, 4])))
  delete g.stock
  const e = foe(g, 202, 130)
  foe(g, 277, 130)
  const { rng } = g
  p.ground = false
  tick(g, 30)
  hooks.collect(g, p, { kind: 'bag' }, api)
  hooks.kill(g, p, { x: 200, y: 123 }, 'kick', api)
  hooks.hit(g, { p, x: 202, y: 130, volley: {}, vx: 25, vy: 0 }, e, api)
  const before = JSON.stringify(g)
  let count = 0
  const c = {
    fillRect(...values) {
      assert.ok(values.every(Number.isFinite))
      count++
    },
  }
  drawStock(c, g)
  assert.ok(count > 25)
  assert.equal(JSON.stringify(g), before)
  assert.equal(g.rng, rng)
  setupStock(g)
  assert.deepEqual(g.stock, [])
})
