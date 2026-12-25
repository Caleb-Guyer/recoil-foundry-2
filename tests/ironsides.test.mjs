import test from 'node:test'
import assert from 'node:assert/strict'
import { engineAct, drawEngineAct } from '../ironsides.js'
import { fresh, blank } from '../catalog.js'
import { start, stage } from '../run.js'
import { move } from '../sim.js'
const dt = 1 / 60
function setup(phase, crew = 2, seed = 173) {
  const g = start(seed, Array(crew).fill('rivet'), fresh(), false, false)
  g.level = 23
  stage(g, { job: 'boss', scene: 6, mod: 'normal' })
  g.left = 8
  g.right = 504
  const s = { phase, duo: crew === 2, t: 0 }
  const hits = []
  const no = () => {}
  const a = {
    dt,
    sound: no,
    ring: no,
    shot: no,
    burst: no,
    impact: no,
    hurt: (g, p) => hits.push([p.id, s.t]),
  }
  const tick = () => {
    s.t = g.clock += dt
    const done = engineAct(g, s, a)
    assert.ok(s.hint.length <= 31 && s.hint.toUpperCase() === s.hint)
    assert.ok(s.progress >= 0 && s.progress <= 1)
    return done
  }
  return { g, s, hits, tick }
}
test('Press, molten spill and flywheels commit to a warning before touching a pilot', () => {
  const c = {
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x + y + w + h))
    },
  }
  for (const phase of [0, 1, 2]) {
    const { g, s, hits, tick } = setup(phase)
    for (let i = 0; i < 315; i++) {
      assert.equal(tick(), false)
      if (i % 7 === 0) drawEngineAct(c, g, s)
    }
    assert.ok(hits.length > 0)
    assert.ok(hits[0][1] >= [0.78, 0.76, 0.7][phase])
    assert.deepEqual(new Set(hits.map((h) => h[0])), new Set([0, 1]))
  }
})
test('Pistons lock their marks and leave a stock pilot room to step between them', () => {
  const { g, s, hits, tick } = setup(0)
  tick()
  const start = s.xs.slice()
  const gap = (start[1] + start[0]) / 2
  for (const p of g.players) p.x = gap
  for (let i = 0; i < 89; i++) tick()
  assert.deepEqual(s.xs, start)
  assert.ok(!hits.length)
})
test('Both brake positions remain safe during the crest and the wheel pass', () => {
  for (const phase of [1, 2]) {
    const { g, hits, tick } = setup(phase)
    g.brake = { x: 363, y: 207, twin: { x: 61, y: 154 } }
    for (const p of g.players) {
      const b = p.id ? g.brake.twin : g.brake
      p.x = b.x
      p.y = b.y
    }
    for (let i = 0; i < 315; i++) tick()
    assert.ok(!hits.length)
  }
})
test('Actual unupgraded movement reaches every door with no firing or kick, from either edge', () => {
  for (const crew of [1, 2])
    for (const [x, y] of [
      [8, 8],
      [504, 504],
      [8, 504],
      [504, 8],
      [90, 184],
      [359, 190],
    ]) {
      const { g, s, hits, tick } = setup(3, crew, x === 8 ? 12 : 77)
      for (const p of g.players) p.x = p.id ? y : x
      let done = false
      for (let i = 0; i < 450 && !done; i++) {
        done = tick()
        const { gaps } = s
        for (const p of g.players) {
          const d = gaps[p.id].x - p.x
          move(g, p, { ...blank(), move: Math.abs(d) > 10 ? Math.sign(d) : 0 })
        }
      }
      assert.ok(done && s.t >= 7.14 && s.remaining < 0.01)
      assert.equal(hits.length, 0, JSON.stringify({ crew, x, y, hits }))
    }
})
test('Every stalled pilot faces all five doors. A lone survivor may use either color', () => {
  const { tick, hits } = setup(3)
  for (let j = 0; j < 430; j++) tick()
  assert.equal(hits.filter(([id]) => id === 1).length, 5)
  const after = setup(3)
  after.tick()
  after.g.players[1].hp = 0
  for (let j = 0; j < 430; j++) {
    after.g.players[0].x = after.s.gaps[1].x
    after.tick()
  }
  assert.equal(after.hits.length, 0)
})
