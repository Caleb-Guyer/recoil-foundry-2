import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { drawHostiles, drawShots } from '../shot-art.js'

// Capture sprite calls and both intermediate passes without a DOM. The
// pixel-level checks in effect-motion.mjs also run on a detached canvas.
class Surface {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.canvas = this
    this.globalAlpha = 1
    this.colors = new Set()
    this.calls = []
  }
  getContext() {
    return this
  }
  save() {
    this.saved = this.globalAlpha
  }
  restore() {
    this.globalAlpha = this.saved
  }
  translate() {}
  beginPath() {}
  rect() {}
  clip() {}
  clearRect() {
    this.calls = []
  }
  fillRect(...values) {
    assert.ok(values.every(Number.isFinite))
    this.colors.add(this.fillStyle)
  }
  drawImage(image, x, y, sourceWidth) {
    assert.ok(Number.isFinite(x + y + this.globalAlpha))
    this.calls.push({
      alpha: this.globalAlpha,
      width: sourceWidth ?? image.width,
      colors: image.colors,
      shots: image.calls,
    })
  }
}
const old = globalThis.OffscreenCanvas
globalThis.OffscreenCanvas = Surface
after(() => {
  if (old) globalThis.OffscreenCanvas = old
  else delete globalThis.OffscreenCanvas
})

const players = [0, 1].map((id) => Object.freeze({ id, x: id ? 430 : 80, y: 100, hp: 7 }))
const make = (fields = {}) =>
  Object.freeze({
    x: 240,
    y: 100,
    vx: 400,
    vy: 0,
    r: 6,
    main: true,
    t: 1,
    p: players[0],
    kind: 'saw',
    ...fields,
  })
const draw = (shots, pressure) => {
  const c = new Surface(512, 288)
  const g = Object.freeze({ shots: Object.freeze(shots), players, conductor: {} })
  drawShots(c, g, 0, 0, false, pressure)
  assert.equal(c.globalAlpha, 1)
  return c.calls
}

test('A 220-saw barrage keeps every projectile, bright new shots and both pilot colors', () => {
  // Reproduce the ratio of primary to extra blades on the second Kiln stop.
  const shots = [
    ...Array(203).fill(make({ extra: true })),
    ...Array(15).fill(make()),
    make({ t: 0.04 }),
    make({ p: players[1] }),
  ]
  const [embers, main] = draw(shots, 1)
  assert.equal(embers.shots.length, 203)
  assert.equal(main.shots.length, 17)
  assert.ok(embers.alpha > 0 && embers.alpha < 0.23)
  assert.ok(main.alpha > 0.85)
  const [old, fresh, partner] = main.shots.slice(-3)
  assert.ok(embers.shots[0].width < old.width)
  assert.equal(old.width, fresh.width)
  assert.ok(old.alpha < 0.6 && fresh.alpha === 1)
  assert.equal(partner.alpha, 1)
  assert.ok(fresh.colors.has('#53e3fc'))
  assert.ok(partner.colors.has('#ff9c3c'))
  assert.equal(draw([shots[0]], 0)[0].shots[0].width, old.width)
})

test('Both pilots get shorter wakes at high pressure without clipping the clear-space rail', () => {
  const shots = [80, 240, 430].map((x) => make({ kind: 'rail', r: 3, x }))
  const widths = (pressure) => draw(shots, pressure)[0].shots.map((s) => s.width)
  const [p1, far, p2] = widths(1)
  assert.ok(p1 < far && p2 < far)
  assert.deepEqual(widths(0), [far, far, far])
})

test('Player effects never fade the red enemy cores or the distinctive piercing fins', () => {
  const c = new Surface(512, 288)
  drawShots(c, { shots: Array(180).fill(make({ extra: true })) }, 0, 0, true, 1)
  drawHostiles(c, [make({ r: 5 }), make({ piercing: true, r: 8 })])
  assert.ok(c.calls.at(-1).colors.has('#fe1744'))
  assert.equal(c.calls.at(-1).alpha, 1)
  assert.ok(c.colors.has('#ff9246'))
})
