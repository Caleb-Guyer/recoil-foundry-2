import assert from 'node:assert/strict'
import test from 'node:test'
import { cream, dark, gold, red } from '../ink.js'
import { clockFace, drawOutside } from '../outsiders.js'
import { colony } from '../foundry-art.js'
import { drawRunaway } from '../runaway.js'
import { drawNightAct } from '../nightfall.js'

// Sample the topmost pixel. A correct shape drawn under the scenery
// can be just as hard to read as a missing one.
function paint(draw) {
  const spans = []
  draw({
    fillRect(x, y, w, h) { spans.push({ x, y, w, h, color: this.fillStyle }) },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    beginPath() {}, rect() {}, clip() {},
  })
  return (x, y) => spans.findLast(r =>
    x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h)?.color
}

test('Star Reader previews each direction of rotation with one moving glint per arm', () => {
  for (const sign of [-1, 1]) {
    const e = { x: 256, y: 140, mode: 'dial', angle: 0, arc: sign * Math.PI / 2, hp: 1, span: 1 }
    for (const p of [0.25, 0.5, 0.75]) {
      const at = paint(c => clockFace(c, { ...e, cd: 1 - p }, 1))
      for (const side of [-1, 1]) {
        const a = e.arc * p
        const x = Math.round(e.x + side * 73 * Math.cos(a))
        const y = Math.round(e.y + side * 73 * Math.sin(a))
        assert.equal(at(x, y), cream)
        assert.equal(at(e.x + side * 95, e.y + 3), dark)
      }
    }
  }
})

test('The second Vesper fan restarts the sweep on offset spokes and retires it on fire', () => {
  const q = { at: 0, from: 50, side: 1, lead: 1, span: 1, spokes: [Math.PI] }
  const frame = age => paint(c =>
    colony(c, {}, { age, index: 1, hive: { sting: q, nests: [] } }, {}))
  const first = frame(2.42)
  assert.equal(first(346, 146), cream)
  assert.equal(first(406, 146), gold)
  q.sent = true
  const second = frame(2.86)
  const x = Math.round(462 - 56 * Math.cos(0.145))
  const y = Math.round(146 - 56 * Math.sin(0.145))
  assert.equal(second(x, y), cream)
  assert.equal(second(346, 146), undefined)
  q.twist = true
  assert.equal(frame(3.6)(x, y), undefined)
})

test('Motherlode keeps a lit tip and outlined sides through a complete warning cycle', () => {
  const g = { players: [{ hp: 1, x: 400, y: 200 }] }
  const e = { kind: 'digger', x: 70, y: 201, mode: 'fissure', face: 1, hp: 1,
    wind: 0, span: 1, cd: 0.5, lanes: [355] }
  for (let i = 0; i < 20; i++) {
    const at = paint(c => drawOutside(c, g, e, i / 60))
    let lit = 0
    for (let y = 146; y < 238; y++) {
      if (at(355, y) !== cream) continue
      assert.equal(at(351, y + 4), red)
      assert.equal(at(351, y + 6), dark)
      lit++
    }
    assert.ok(lit >= 4)
  }
})

test('Ironsides return arrows clear the raised rail on either approach', () => {
  for (const dir of [-1, 1]) {
    const wave = { t: 0, pass: 1, low: false, edge: 155, dir, progress: 0.5 }
    const at = paint(c => drawRunaway(c, { players: [] }, { x: 60, y: 93 }, { wave }))
    assert.equal(at(320, 120), gold)
    for (const side of [-1, 1]) assert.equal(at(320 - 8 * dir, 120 + 8 * side), gold)
    assert.equal(at(325, 155), red)
  }
})

test('The Midnight rim holds its full blast radius as the pupil opens', () => {
  const mark = { x: 190, y: 142, r: 68, at: 55 }
  for (const age of [0, 30, 50]) {
    const at = paint(c => drawNightAct(c, {},
      { marks: [mark], phase: 2, kind: 'dawn', t: 0.5, age, lead: 55 }))
    // Halfway between two moving teeth and between the fixed beads.
    for (const x of [256, 257, 258]) assert.equal(at(x, 152), red)
  }
})
