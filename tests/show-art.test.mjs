import { test } from 'node:test'
import assert from 'node:assert/strict'
import { midbosses } from '../catalog.js'
import { drawTools } from '../show-art.js'

// A detached brush checks every pixel rectangle independently of the
// attack controller. No native canvas or browser is needed.
function capture(kind, axis, dir, age, index = 0) {
  const vertical = axis === 'x'
  const bands = vertical
    ? [
        { lo: 0, hi: 13 },
        { lo: 55.2, hi: 234.4 },
        { lo: 465, hi: 512 },
      ]
    : [
        { lo: 30, hi: 59.6 },
        { lo: 113.2, hi: 129.8 },
        { lo: 203, hi: 244 },
      ]
  const s = { kind, axis, dir, age, lead: 1, duration: 0.2, live: age >= 1, bands, index }
  const depth = vertical ? 214 : 512
  const coverage = bands.map(() => new Uint8Array(depth))
  const strokes = []
  const brush = {
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h].every(Number.isInteger))
      assert.ok(x >= 0 && x + w <= 512 && y >= 30 && y + h <= 244 && w > 0 && h > 0)
      const [from, to, a, b] = vertical ? [x, x + w, y - 30, y + h - 30] : [y, y + h, x, x + w]
      const i = bands.findIndex(({ lo, hi }) => lo <= from && to <= hi)
      assert.ok(i >= 0, 'A tool crossed an escape seam')
      coverage[i].fill(1, dir > 0 ? a : depth - b, dir > 0 ? b : depth - a)
      strokes.push([x, y, w, h, this.fillStyle])
    },
  }
  drawTools(brush, {}, s)
  for (const strip of coverage) {
    assert.ok(strip.includes(1))
    if (s.live)
      assert.ok(
        strip.every((v) => v),
        'A live strip must be lit end to end',
      )
    else assert.ok(!strip.slice(52).includes(1), 'A warning left the launch edge')
  }
  return JSON.stringify(strokes)
}

test('all seven special attacks stay inside their intervals and light the full shot on frame one', () => {
  for (const axis of ['x', 'y'])
    for (const dir of [-1, 1]) {
      const art = new Set()
      for (const kind of midbosses) {
        const warning = capture(kind, axis, dir, 0.86)
        assert.equal(capture(kind, axis, dir, 0.86), warning)
        assert.notEqual(capture(kind, axis, dir, 0.26), warning)
        assert.notEqual(capture(kind, axis, dir, 1), capture(kind, axis, dir, 1.19))
        art.add(warning)
      }
      assert.equal(art.size, 7)
    }
})
