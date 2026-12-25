import assert from 'node:assert/strict'
import test from 'node:test'
import { beam, drawRay, drawRipple, impactPass } from '../clarity.js'
import { line, ring, mint } from '../ink.js'

function pixels(rects, add) {
  for (const [x, y, w, h] of rects)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) add(j * 8192 + i)
}

// A single fill paints any overlapping path rectangles only once.
// Count coats per pixel because the effect can be translucent.
function surface() {
  const coats = new Map()
  const paint = (i) => coats.set(i, (coats.get(i) || 0) + 1)
  return {
    coats,
    commands: 0,
    fillRect(...r) {
      this.commands++
      pixels([r], paint)
    },
    fill(path) {
      const seen = new Set()
      pixels(path.rects, (i) => seen.add(i))
      this.commands++
      seen.forEach(paint)
    },
  }
}

test('Moving translucent impact paths keep every snapped pixel and every double-painted joint', () => {
  const saved = globalThis.Path2D
  let created = 0
  globalThis.Path2D = class {
    constructor() {
      this.rects = []
      created++
    }
    rect(...args) {
      this.rects.push(args)
    }
  }
  try {
    const f = { x: 2, y: 0, x2: 340, y2: 220, col: mint }
    for (const x of [2, -21.5, 143.27, 471.95]) {
      f.x = x
      f.y = x - 36.8
      for (const r of [0, 7, 8, 9, 12, 15, 16, 17, 23, 24, 31, 42, 81, 139]) {
        for (const w of [1, 2]) {
          const direct = surface(),
            cached = surface()
          ring(direct, f.x, f.y, r, f.col, w)
          drawRipple(cached, f, r, w)
          assert.deepEqual(cached.coats, direct.coats)
          if (r >= 8) {
            assert.equal(cached.commands, w === 1 ? 2 : r < 16 ? 8 : 4)
            const before = created
            drawRipple(cached, f, r, w)
            assert.equal(created, before)
          }
        }
      }
      for (const dx of [0, 6, -33, 157, -300, 480, -530]) {
        f.x2 = x + dx
        for (const w of [1, 2, 3]) {
          const direct = surface(),
            cached = surface()
          line(direct, f.x, f.y, f.x2, f.y2, f.col, w)
          drawRay(cached, f, w)
          assert.deepEqual(cached.coats, direct.coats)
          if (Math.abs(dx) >= 10) {
            assert.equal(cached.commands, w)
            const before = created
            drawRay(cached, f, w)
            assert.equal(created, before)
          }
        }
      }
    }
    // The same projectile paints both the bright center and the aura.
    // Reuse both until either tip crosses a pixel boundary.
    const key = Object.freeze({})
    const initial = created
    for (const offset of [0.1, 0.4, 0.8]) {
      const direct = surface(),
        cached = surface()
      for (const w of [3, 1]) {
        line(direct, -6 + offset, 30, 286, 183 + offset, mint, w)
        beam(cached, key, -6 + offset, 30, 286, 183 + offset, mint, w)
      }
      assert.deepEqual(cached.coats, direct.coats)
      assert.equal(created - initial, offset < 0.5 ? 4 : 8)
    }
  } finally {
    if (saved === undefined) delete globalThis.Path2D
    else globalThis.Path2D = saved
  }
})

test('Culling keeps crossing rays and pilot flashes that follow a moving barrel', () => {
  const ray = { x: -44, y: 60, x2: 705, y2: 171, type: 'ray', life: 0.1, dur: 0.12 }
  const pilot = { x: -40, y: 100, type: 'muzzle', shooter: 1 }
  const g = { fx: [ray, { ...ray, x2: -80 }, pilot, { ...pilot, shooter: null }] }
  const drawn = []
  impactPass(surface(), g, 80, 0, true, 1, (_, f) => drawn.push(f))
  assert.deepEqual(drawn, [pilot, ray])
})
