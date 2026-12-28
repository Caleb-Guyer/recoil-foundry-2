import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { step, api } from '../sim.js'
import { fresh, home, blank } from '../catalog.js'
import { exchange } from '../showdown.js'
import { trioTick, trioStart } from '../showdown-trio.js'
import { rivalCue, showField } from '../show-view.js'

function room({ difficulty = 2, x = 125, x2, index = 1, seed = 9651 } = {}) {
  const g = start(seed, x2 == null ? ['rivet'] : ['rivet', 'scatter'], fresh(), false, true, {
    difficulty,
    totalLegs: 24,
  })
  // Exercise individual saw patterns at their original round numbers.
  // The return trip has no first-trip warmup.
  g.loop = 1
  g.pursuers = []
  g.level = 5
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  g.clock = g.time = 2
  g.drops = []
  for (const p of g.players) {
    p.inv = 0
    p.x = p.id ? x2 : x
    p.y = 234
    p.ground = true
    p.stand = null
  }
  const [e, other] = g.foes.filter((w) => w.boss)
  e.hp = Math.ceil(e.max * 0.45)
  other.hp = 0
  exchange(g, api, assert.fail)
  const s = g.show
  if (index) {
    s.index = index
    trioStart(g, s, e, api)
  }
  return { g, s, e, t: s.trio }
}

function until(g, test, keys = () => blank()) {
  for (let f = 0; f < 320; f++) {
    if (test()) return
    assert.equal(g.mode, 'play')
    step(g, g.players.map(keys))
    g.sounds.length = 0
  }
  assert.fail('expected event did not occur')
}

test('A stock saw demonstration at every tier. Normal separates cutters and the wheel', () => {
  for (const difficulty of [0, 1, 2, 3]) {
    const { g, t } = room({ difficulty, index: 0 })
    assert.ok(!t.rim && !t.aux)
    until(g, () => t.turn === 1)
    assert.equal(!!t.rim, difficulty >= 2)
    assert.equal(!!t.aux, difficulty >= 2)
  }
  for (const difficulty of [0, 1]) {
    const { g, t } = room({ difficulty, index: 2 })
    assert.ok(!t.rim && !t.aux)
    until(g, () => t.turn === 1)
    assert.ok(!t.rim)
    if (difficulty === 0) assert.ok(!t.aux)
    else assert.ok(t.aux.start >= 1.2 && t.wind - t.aux.start >= 0.5 && !t.aux.rising)
  }
})

test('Fixed cutter guides merge for nearby partners and give both wall seats a way out', () => {
  assert.equal(room({ x: 122, x2: 151 }).t.aux.blades.length, 1)
  const variants = new Set()
  for (let seed = 4; seed < 17; seed++) {
    const { g, s, t } = room({ x: 18, x2: 494, seed })
    const cut = t.aux
    const guide = cut.blades.map((b) => b.x)
    assert.equal(guide.length, 2)
    assert.ok(cut.start >= 0.9)
    assert.deepEqual(rivalCue(g).calls, ['GO RIGHT', 'GO LEFT'])
    variants.add(cut.rising)
    until(g, () => s.age > 0.3)
    until(g, () => cut.started, (p) => ({ ...blank(), move: p.id ? -1 : 1 }))
    assert.deepEqual(cut.blades.map((b) => b.x), guide)
    until(g, () => !t.aux)
    assert.equal(cut.hit, 0)
  }
  assert.equal(variants.size, 2)
})

test('Rim glints are locked before launch and use the same paths as the flying teeth', () => {
  const { g, s, t } = room({ x: 120, x2: 346 })
  const rim = t.rim
  until(g, () => rim.rays.length > 0)
  assert.ok(rim.at - s.age >= 0.98)
  const aimed = () => rim.rays.map(({ dx, dy }) => [dx, dy])
  const locked = aimed()
  const ink = {
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x + y + w + h))
    },
  }
  showField(ink, g)
  until(g, () => rim.shattered, (p) => ({ ...blank(), move: p.id ? -1 : 1 }))
  until(g, () => s.age > rim.at + 0.4)
  showField(ink, g)
  assert.deepEqual(locked, aimed())
  for (const v of rim.rays) {
    assert.ok(Math.abs(Math.hypot(v.x - rim.x, v.y - rim.y) - (s.age - rim.at) * rim.speed) < 0.01)
  }
})

test('A successful hub stomp scraps the telegraphed shards before impact', () => {
  const { g, s, e, t } = room()
  const rim = t.rim
  until(g, () => rim.rays.length > 0)
  const p = g.players[0]
  // Isolate a downward contact inside the real crown.
  Object.assign(p, { x: e.x, y: e.y - 34, vy: 55, ground: false })
  t.touched = 0
  trioTick(g, s, e, api)
  assert.ok(t.crash && t.won)
  assert.ok(p.vy < 0 && !t.aux && !t.rim && !rim.shattered)
  assert.equal(rivalCue(g).action, 'AXLE JAMMED')
  until(g, () => t.turn === 1)
  assert.ok(!rim.shattered)
})
