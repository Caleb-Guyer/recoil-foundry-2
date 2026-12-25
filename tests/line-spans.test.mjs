import test from 'node:test'
import assert from 'node:assert/strict'
import { line } from '../ink.js'

test('Horizontal and vertical runs keep each pixel and translucent overlap', () => {
  const grid = 64
  const actual = new Uint8Array(grid * grid),
    expected = actual.slice()
  const c = {
    fillRect(x, y, w, h) {
      for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) actual[(y + i) * grid + x + j]++
    },
  }
  for (const w of [1, 2, 3, 4, 5])
    for (let dx = -21; dx <= 21; dx++)
      for (let dy = -21; dy <= 21; dy++) {
        actual.fill(0)
        expected.fill(0)
        line(c, 28, 28, 28 + dx, 28 + dy, '#fffcdd44', w)
        const n = Math.max(1, Math.abs(dx), Math.abs(dy))
        for (let k = 0; k <= n; k++) {
          const x = Math.round(28 + (dx * k) / n),
            y = Math.round(28 + (dy * k) / n)
          for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) expected[(y + i) * grid + x + j]++
        }
        assert.deepEqual(actual, expected, 'Offset ' + dx + ',' + dy + ' at width ' + w)
      }
})
