import assert from 'node:assert/strict'
import test from 'node:test'
import { dark, gold, red, cream } from '../ink.js'
import { trioDraw } from '../showdown-trio.js'
import { fx } from '../view.js'

function paint() {
  const spans = []
  return {
    spans,
    globalAlpha: 1,
    fillRect(x, y, w, h) {
      spans.push({ x, y, w, h, color: this.fillStyle, alpha: this.globalAlpha })
    },
    at(x, y) {
      return spans.findLast(s => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)?.color
    },
  }
}

test('The Baron and Marshal show the full sight line from the first frame', () => {
  const warning = { type: 'warn', x: 20, y: 90, x2: 400, y2: 90, silhouette: true, life: 1, dur: 1 }
  for (const job of ['baron', 'marshal', 'twins']) {
    const c = paint()
    fx(c, warning, { job })
    assert.equal(c.at(20, 90), red)
    assert.equal(c.at(20, 89), dark)
    assert.ok(c.spans.every(s => s.alpha === 1))
    if (job !== 'twins') continue
    const cover = paint()
    fx(cover, { ...warning, battery: 3 }, { job })
    assert.equal(cover.at(20, 90), gold)
    assert.ok(cover.spans.length < c.spans.length)
    fx(cover, { ...warning, battery: 3, life: 0.1 }, { job })
    assert.equal(cover.at(20, 90), cream)
  }
  const other = paint()
  fx(other, warning, { job: 'kraken' })
  assert.equal(other.spans[0].alpha, 0.55)
  assert.equal(other.globalAlpha, 1)
})

test('Deck and hanging blast arcs stay connected in both rendering paths', t => {
  const native = globalThis.Path2D
  t.after(() => {
    if (native) globalThis.Path2D = native
    else delete globalThis.Path2D
  })
  globalThis.Path2D = class {
    rows = []
    rect(...row) { this.rows.push(row) }
  }
  const g = { players: [{ hp: 3, kickHeld: true }] }
  for (const [r, y] of [[67, 230], [84, 230], [75, 144]]) {
    const b = { x: 155.3, y, px: 155, py: y, r }
    const trio = { start: 0, fuse: 2, bombs: [b], mines: [], fragments: [] }
    for (const cached of [true, false]) {
      for (const age of [0.1, 1.9]) {
        const c = paint()
        if (cached) c.fill = path => path.rows.forEach(row => c.fillRect(...row))
        trioDraw(c, g, { kind: 'baron', age, trio })
        for (const side of [-1, 1]) {
          if (y + side * r > 244) continue
          const cap = y + side * (r - 1)
          const width = Math.round(Math.sqrt(2 * r - 1))
          for (let x = 155 - width; x <= 155 + width; x++)
            assert.equal(c.at(x, cap), age > 1 ? cream : red)
          assert.equal(c.at(155, cap + 2 * side), undefined)
        }
      }
    }
  }
})

test('The Marshal outlines both outer pellets until the second draw locks', () => {
  const g = { players: [] }, boss = { x: 55, y: 145, angle: 0, face: 1 }
  const trio = {
    start: 0, redAt: 1, toss: 1.64, x: 55, y: 145, scatter: 22,
    coin: { x: 185, y: 143 }, banks: [], lines: [{ u: 1, v: 0, d: 300 }],
  }
  for (const age of [0.45, 1.02, 1.25]) {
    trio.fanned = age >= 1
    trio.relocked = age >= 1.16
    const c = paint()
    trioDraw(c, g, { kind: 'marshal', age, trio }, boss)
    for (const y of [121, 165]) {
      assert.equal(c.at(300, y), trio.relocked ? undefined : trio.fanned ? cream : red)
      if (!trio.fanned) assert.equal(c.at(300, y - 1), dark)
    }
  }
})
