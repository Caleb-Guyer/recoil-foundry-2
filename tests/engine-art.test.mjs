import test from 'node:test'
import assert from 'node:assert/strict'
import { drawEngineAct, engineAct } from '../ironsides.js'
import { drawGhost, ghostStep } from '../ghost.js'
import { red, gold } from '../ink.js'

// Record world markings only. The dragon blits its sprite on a separate canvas.
class Sprite {
  getContext() { return this }
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } }
  putImageData() {}
}
function marks() {
  const spans = []
  return {
    canvas: new Sprite(), globalAlpha: 1,
    save() {}, restore() {}, translate() {}, scale() {}, drawImage() {},
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x + y + w + h))
      spans.push({ x, y, w, h, color: this.fillStyle })
    },
    at(u, v, ink) {
      return spans.some(({ x, y, w, h, color }) =>
        (!ink || ink === color) && u >= x && u < x + w && v >= y && v < y + h)
    },
  }
}

test('Solid piston rails stop at the live face and switch off on release at every difficulty', () => {
  for (const difficulty of [0, 1, 2]) {
    const p = { id: 0, x: 220, y: 234, hp: 7 }
    const g = { players: [p], difficulty }
    const s = { phase: 0 }
    let hit = false
    const a = { sound() {}, burst() {}, impact() {}, hurt() { hit = true } }
    for (let frame = 1; frame < 94; frame++) {
      s.t = frame / 60
      hit = false
      engineAct(g, s, a)
      const c = marks()
      drawEngineAct(c, g, s)
      // Sample between warning dashes, underneath any impact sparks.
      assert.equal(c.at(p.x - 28, p.y, red), hit)
    }
  }
})

test('The Lantern sweep clears the space behind the train in both directions', () => {
  for (const face of [-1, 1]) {
    const e = { mode: 'dash', face, x: 256, y: 150, lane: 150, to: 256 + 187 * face, hp: 1, max: 1 }
    const c = marks()
    drawGhost(c, {}, e, 1)
    assert.ok(c.at(256 + 150 * face, 130))
    assert.ok(!c.at(256 - 150 * face, 130))
    assert.ok(!c.at(e.to + 40 * face, 110))
    assert.ok(c.at(e.to + 40 * face, 150))
  }
})

test('Ember trails below the marks appear only when a downward shot will fire', () => {
  for (const difficulty of [0, 1, 2]) for (const phase of [0, 1, 2]) {
    const g = { difficulty }
    const e = {
      mode: 'embers', phase, x: 69, y: 120, face: 1, hp: 1, max: 1, time: 0,
      cd: 0.01, trace: [{ x: 240, y: 120 }],
    }
    const c = marks()
    drawGhost(c, g, e, 1)
    const angles = []
    ghostStep(g, e, {}, 1 / 60, { sound() {}, shot(g, x, y, angle) { angles.push(angle) } })
    assert.equal(c.at(240, 55, gold), angles.includes(-Math.PI / 2))
    assert.equal(c.at(240, 183, gold), angles.includes(Math.PI / 2))
  }
})
