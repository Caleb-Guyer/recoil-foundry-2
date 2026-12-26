import assert from 'node:assert/strict'
import test from 'node:test'
import { guardianField } from '../guardian-art.js'
import { mint, gold, cream } from '../ink.js'

const lit = '#fffdea'
const slot = (pilot, x) => ({ pilot, x, top: 30, bottom: 244, slope: 0, half: 40 })

// Sample the four existing bracket tips after the full field pass.
// Step one pixel inside the rim so the live strike line cannot fool us.
function corners(g) {
  const points = []
  for (const s of g.guardian.phrase.slots)
    for (const y of [s.top, s.bottom])
      for (const side of [-1, 1])
        points.push({
          x: Math.round(s.x + (y - 160) * s.slope + side * (s.half - 10)),
          y: y === s.top ? y + 1 : y - 1,
        })
  guardianField({
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    moveTo() {}, lineTo() {}, closePath() {},
    fillRect(x, y, w, h) {
      for (const p of points)
        if (x <= p.x && p.x < x + w && y <= p.y && p.y < y + h) p.color = this.fillStyle
    },
  }, g, 0)
  return points.map(p => p.color)
}

test('A slanted opening lights at its exact edges and follows the moving cut', () => {
  const s = { ...slot(0, 200), slope: 0.4, bottom: 185 }
  const p = { id: 0, hp: 2, x: 250, y: 185 }
  const g = {
    siding: { id: 'loom' }, players: [p],
    guardian: { wind: 0.8, phrase: { slots: [s], shared: true } },
  }
  assert.deepEqual(corners(g), Array(4).fill(lit))
  p.y++
  assert.deepEqual(corners(g), Array(4).fill(mint))
  p.y--
  Object.assign(g.guardian, { live: true, progress: 0.5 })
  s.x--
  assert.deepEqual(corners(g), Array(4).fill(mint))
  p.x--
  assert.deepEqual(corners(g), Array(4).fill(lit))
})

test('Only eligible pilots light the opening, including after a knockout and a rescue', () => {
  const slots = [slot(1, 120), slot(0, 390)]
  const p = { id: 0, hp: 2, x: 120, y: 220 }
  const q = { id: 1, hp: 2, x: 390, y: 220 }
  const g = {
    siding: { id: 'bells' }, players: [p, q],
    guardian: { wind: 0.4, phrase: { slots } },
  }
  const check = (left, right) =>
    assert.deepEqual(corners(g), [...Array(4).fill(left), ...Array(4).fill(right)])
  check(gold, mint)
  q.hp = 0
  check(lit, mint)
  g.guardian.phrase.shared = true
  q.hp = 2
  check(lit, lit)
  p.x = q.x
  check(cream, lit)
})
