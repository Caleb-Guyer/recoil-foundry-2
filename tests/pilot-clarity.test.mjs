import test from 'node:test'
import assert from 'node:assert/strict'
import { drawMutants } from '../mutant-view.js'
import { drawHero, muzzlePose } from '../actors.js'
import { seat } from '../combat-ui.js'
import { guns } from '../catalog.js'
import { pods } from '../mutations.js'
import { cream } from '../ink.js'

// Keep track of the area painted at each opacity, the local pivots and
// the untransformed instrument pixels. No native graphics are needed.
function brush() {
  const stack = []
  return {
    globalAlpha: 0.8,
    area: 0,
    rects: [],
    pivots: [],
    fillRect(x, y, w, h) {
      const alpha = this.globalAlpha
      assert.ok([x, y, w, h, alpha].every(Number.isFinite))
      assert.ok(alpha >= 0 && alpha <= 0.8)
      this.area += w * h * alpha
      this.rects.push({ x, y, w, h, color: this.fillStyle, alpha })
    },
    save() {
      stack.push(this.globalAlpha)
    },
    restore() {
      this.globalAlpha = stack.pop()
    },
    translate(x, y) {
      // Ignore the saw and hammer's local rotation about their hubs.
      if (y >= 32) this.pivots.push([x, y])
    },
    scale() {},
    rotate(a) {
      assert.ok(Number.isFinite(a))
    },
    check() {
      assert.equal(stack.length, 0)
      assert.equal(this.globalAlpha, 0.8)
    },
  }
}

const pilot = (id, gun, x = 80 + id * 240) => ({
  id,
  gun,
  hp: 6,
  x,
  y: 116,
  ground: true,
  angle: id ? 2.4 : -0.55,
  vx: 0,
  vy: 0,
  genes: { arsenal: 3, echo: 3 },
  graft: { podAngles: [], heat: 0, lock: 0 },
})
const ride = (players) => ({
  players,
  cam: 0,
  lift: 0,
  clock: 0.11,
  left: 8,
  right: 504,
  ceiling: 32,
  cargo: { hive: 4 },
})

test('Packed arsenals shed visual weight while preserving all eight firing pivots and both echoes', () => {
  for (const gun of Object.keys(guns)) {
    const g = ride([pilot(0, gun), pilot(1, gun)])
    const before = JSON.stringify(g)
    const idle = brush(),
      packed = brush()
    drawMutants(idle, g, g.clock)
    drawMutants(packed, g, g.clock, 1)
    idle.check()
    packed.check()
    assert.ok(packed.area > 0 && packed.area < idle.area * 0.6, gun)
    assert.deepEqual(packed.pivots, idle.pivots)
    assert.equal(packed.pivots.length, 10)
    for (const p of g.players) {
      for (const { x, y } of pods(g, p))
        assert.ok(packed.pivots.some(([u, v]) => u === Math.round(x) && v === Math.round(y)))
    }
    assert.equal(JSON.stringify(g), before)
  }
})

test('Both helmets keep their seat color over the dark outline during a crossing', () => {
  const c = brush()
  const helmets = []
  for (const id of [0, 1]) {
    const p = Object.freeze(pilot(id, 'twin', 255))
    const before = muzzlePose(p, 0.2)
    drawHero(c, p, 0.2, true, id ? 7 : -7, helmets, 1)
    assert.deepEqual(muzzlePose(p, 0.2), before)
  }
  assert.equal(helmets.length, 2)
  for (const paint of helmets) paint()
  c.check()
  assert.notEqual(seat({ id: 0 }), seat({ id: 1 }))
  for (const id of [0, 1])
    assert.ok(c.rects.some(({ color, alpha }) => color === seat({ id }) && alpha === 0.8))
})

test('the flash follows short Service downshots without delaying the next steering input', () => {
  const p = { id: 0, x: 255, y: 130, gun: 'rivet', face: 1, angle: 0,
    fireAnim: 0.72, launchAngle: Math.PI / 2 }
  assert.ok(muzzlePose(p, 0).y > 142)
  for (const change of [{ dash: 0.1 }, { directAim: true }, { fireAnim: 0.3 }])
    assert.ok(muzzlePose({ ...p, ...change }, 0).x > 268)
  assert.equal(p.angle, 0)
})

test('Vertical Service shots keep the helmet and barrel kick facing the same way as the deck skip', () => {
  for (const id of [0, 1]) for (const face of [-1, 1]) {
    for (const [degrees, expected] of [
      [0, 1], [180, -1], [82, 1], [98, -1],
      [84, face], [90, face], [96, face], [-90, face],
    ]) {
      const angle = degrees * Math.PI / 180
      const p = Object.freeze({ id, x: 255, y: 165, gun: 'rivet', face, angle, fireAnim: 1, vx: face * 128 })
      const c = brush(), helmets = []
      drawHero(c, p, 0.2, true, id ? 7 : -7, helmets, 1)
      const mirrors = []
      c.scale = x => mirrors.push(x)
      helmets[0]()
      c.check()
      assert.equal(mirrors[0], expected)
      const m = muzzlePose(p, 0.2)
      assert.ok(Math.cos(angle - m.angle) > 0.95)
      assert.equal(Math.sign(Math.sin(angle - m.angle)), expected)
      if (degrees === 90) assert.equal(Math.sign(m.x - p.x), face)
    }
  }
})

test('Plates and vent level share five rows and never run into the boss bar or each other', () => {
  for (const x of [8, 256, 504]) {
    const g = ride(
      [0, 1].map((id) => ({
        ...pilot(id, 'rail', x),
        y: 234,
        genes: { scrap: 3, boiler: 2 },
        plating: 6,
        graft: { heat: 0.64, lock: 0 },
      })),
    )
    const c = brush()
    drawMutants(c, g, g.clock, 1)
    c.check()
    const plates = c.rects.filter((r) => r.color === cream && r.w === 2 && r.h === 1)
    assert.equal(plates.length, 12)
    assert.equal(new Set(plates.map((r) => r.x)).size, 12)
    for (const r of c.rects) {
      assert.ok(r.x >= 0 && r.x + r.w <= 512)
      // At deck height the camera can add ten pixels plus two of shake.
      assert.ok(r.y >= 244 && r.y + r.h + 12 <= 261)
    }
  }
})
