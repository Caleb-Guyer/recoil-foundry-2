import test from 'node:test'
import assert from 'node:assert/strict'
import { disk, line, roundSprite, text } from '../ink.js'

// Count every coat. Adjacent strokes may overlap on purpose, particularly
// when a translucent beam or shield is fading.
class Surface {
  constructor(w, h) {
    this.width = w
    this.height = h
    this.pixels = new Map()
    this.globalAlpha = 1
    this.draws = 0
    this.fills = 0
  }
  getContext() {
    return this
  }
  fillRect(x, y, w, h) {
    this.fills++
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        if (i < 0 || j < 0 || i >= this.width || j >= this.height) continue
        const id = j * this.width + i
        const prior = this.pixels.get(id)
        this.pixels.set(id, [this.fillStyle, (prior?.[1] || 0) + 1])
      }
  }
  drawImage(board, x, y) {
    this.draws++
    for (const [k, [color]] of board.pixels) {
      const i = x + (k % board.width),
        j = y + Math.floor(k / board.width)
      if (i < 0 || j < 0 || i >= this.width || j >= this.height) continue
      this.pixels.set(j * this.width + i, [color, 1])
    }
  }
}
const ink = '#be68ef'
function withImages(fn) {
  const old = globalThis.OffscreenCanvas
  globalThis.OffscreenCanvas = Surface
  try {
    fn()
  } finally {
    if (old === undefined) delete globalThis.OffscreenCanvas
    else globalThis.OffscreenCanvas = old
  }
}
test('Axis-aligned streaks retain the exact overlap count at every width and direction', () => {
  for (const [dx, dy] of [
    [0, 14],
    [16, 0],
    [0, -26],
    [-16, 0],
    [1, 1],
    [11, -8],
    [-14, 3],
    [0, 0],
  ]) {
    for (const width of [1, 2, 3, 5, 7]) {
      const a = new Surface(64, 64),
        b = new Surface(64, 64)
      line(a, 31, 31, 31 + dx, 31 + dy, ink, width)
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy))
      b.fillStyle = ink
      for (let j = 0; j <= steps; j++)
        b.fillRect(
          Math.round(31 + (dx * j) / steps),
          Math.round(31 + (dy * j) / steps),
          width,
          width,
        )
      assert.deepEqual(a.pixels, b.pixels)
    }
  }
})
test('Opaque round parts and translucent scanlines cover the same pixels as the original disks', () =>
  withImages(() => {
    for (const r of [0, 1, 2, 3, 5, 11, 30, 32, 48, 64]) {
      const direct = new Surface(140, 140)
      disk(direct, 68.49, 67.5, r, ink)
      for (const alpha of [1, 0.42]) {
        const c = new Surface(140, 140)
        c.globalAlpha = alpha
        roundSprite(c, 68.49, 67.5, r, ink)
        assert.deepEqual(c.pixels, direct.pixels)
        assert.equal(c.globalAlpha, alpha)
        if (alpha !== 1) assert.equal(c.draws, 0)
        if (r >= 5) assert.ok(c.fills < direct.fills)
      }
    }
  }))
test('Signs keep right alignment, color and scale on a cache hit and bypass it when transparent', () =>
  withImages(() => {
    for (const size of [1, 2]) {
      const label = (opacity) => {
        const c = new Surface(192, 32)
        c.globalAlpha = opacity
        text(c, 'FREIGHT 993', 190.3, 3.6, ink, size, 'right')
        return c
      }
      const direct = label(1),
        cached = label(1),
        faded = label(0.85)
      assert.equal(direct.draws, 0)
      assert.equal(cached.draws, 1)
      assert.equal(faded.draws, 0)
      assert.deepEqual(direct.pixels, cached.pixels)
      assert.deepEqual(direct.pixels, faded.pixels)
    }
  }))

test('battle text keeps every pixel of the small control and pickup labels', async () => {
  const scope = globalThis.WorkerGlobalScope
  const path = globalThis.Path2D
  try {
    globalThis.WorkerGlobalScope = class {}
    globalThis.Path2D = class {
      constructor() {
        assert.fail('Touching one-pixel bars can lose strokes in a compound path')
      }
    }
    const worker = await import('../ink.js?battle')
    assert.ok(worker.workerInk)
    withImages(() => {
      const labels = [
        'GET',
        'MOVE',
        'JUMP',
        'FIRE',
        'KICK',
        'SHIELD',
        'AIR MAIL',
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        "0123456789 .:/!?-+'> <%,[]*=#()",
      ]
      for (const s of labels)
        for (const size of [1, 2])
          for (const align of ['left', 'center', 'right']) {
            const x = { left: 1.2, center: 205.5, right: 409.9 }[align]
            const actual = new Surface(412, 20)
            const expected = new Surface(412, 20)
            expected.globalAlpha = 0.5 // Uncached reference
            text(expected, s, x, 2.6, ink, size, align)
            worker.text(actual, s, x, 2.6, ink, size, align)
            assert.deepEqual(actual.pixels, expected.pixels)
            assert.equal(actual.draws, 0)
          }
      const prompt = new Surface(17, 7)
      worker.text(prompt, 'GET', 0, 0, ink)
      for (let y = 1; y <= 5; y++) assert.ok(prompt.pixels.has(y * 17), 'G left edge')
    })
  } finally {
    if (scope === undefined) delete globalThis.WorkerGlobalScope
    else globalThis.WorkerGlobalScope = scope
    if (path === undefined) delete globalThis.Path2D
    else globalThis.Path2D = path
  }
})
