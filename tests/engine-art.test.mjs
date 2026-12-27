import test from 'node:test'
import assert from 'node:assert/strict'
import { drawEngineAct, engineAct } from '../ironsides.js'
import { drawGhost, ghostStep } from '../ghost.js'
import { drawFinalBar } from '../finale.js'
import { drawBackfire } from '../backfire.js'
import { drawHeart } from '../heart.js'
import { drawNightAct } from '../nightfall.js'
import { cream, dark, mint, red, gold } from '../ink.js'

// Record world markings only. The dragon blits its sprite on a separate canvas.
class Sprite {
  getContext() { return this }
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } }
  putImageData() {}
}
function marks() {
  const spans = []
  return {
    spans, canvas: new Sprite(), globalAlpha: 1,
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

test('Both finales keep action prompts out of the footer and preserve the escape clock', () => {
  for (const job of ['boss', 'ghost']) {
    const e = { hp: 100, max: 100, read: { cue: 'SIDESTEP' } }
    const g = { job, totalLegs: 24, difficulty: 0 }
    const read = finale => {
      const c = marks()
      drawFinalBar(c, { ...g, finale }, e)
      return c.spans.filter(s => s.y >= 275 && s.x >= 320)
    }
    assert.deepEqual(read({ phase: 0 }), [])
    if (job === 'boss') g.brake = {}
    else e.shroud = true
    assert.deepEqual(read({ phase: 1, duel: true }), [])
    g.brake = null
    e.shroud = false
    e.backfire = { first: 0, age: 8, lead: 40 }
    assert.deepEqual(read({ phase: 2, duel: true, backfire: true }), [])
    const clock = read({ phase: 3, remaining: 4.2 })
    assert.ok(clock.length && clock.every(s => s.x >= 470))
  }
})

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
      if (frame === 1) for (const d of [-1, 1]) {
        assert.ok(c.at(p.x + d * 28, 164, red))
        assert.ok(c.at(p.x + d * 27, 164, gold))
        assert.ok(!c.at(p.x + d * 29, 164, gold))
      }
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
    // Every row around the outer turn follows the round stop, so it
    // cannot be mistaken for the separate dotted echo at a pilot's feet.
    for (let y = -42; y <= 42; y++) {
      const dx = Math.round(Math.sqrt(44 ** 2 - y ** 2))
      assert.ok(c.at(e.to + face * dx, 150 + y, gold))
    }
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

test('Backfire draws the boot back, then snaps it mint only when a kick can connect', () => {
  function cuff(age, flags, kickHeat = 0) {
    const c = marks()
    const backfire = { kind: 'rail', marks: [], tick: 0, lead: 60, age, ...flags }
    drawBackfire(c, { x: 240, y: 140, r: 32, kickHeat, backfire })
    return c.spans.find((s) => s.w === 7 && s.h === 2)
  }
  const raised = cuff(34), open = cuff(43, { open: true })
  assert.equal(raised.color, cream)
  assert.equal(open.color, mint)
  assert.ok(raised.y < open.y)
  assert.equal(cuff(31), undefined)
  assert.equal(cuff(34, { sealed: true }), undefined)
  assert.equal(cuff(34, { split: true }), undefined)
  assert.equal(cuff(34, {}, 1), undefined)
  assert.equal(cuff(60), undefined)
})

test('Split hearts light only the occupied firing bands and show no text on the coil gauges', () => {
  const heart = {
    assisted: true, frame: 0, age: 80, lead: 64, first: 0, turn: 0, targets: [], ready: [true, true],
    hp: [20, 17], max: [20, 20], flash: [0, 0], vent: -1,
  }
  const pair = [{ hp: 7, x: 122, y: 90 }, { hp: 7, x: 355, y: 226 }]
  for (const kind of ['boss', 'ghost']) {
    const x = kind === 'boss' ? 0 : 39, y = kind === 'boss' ? 36 : 0
    for (const players of [[pair[0]], [pair[1]], pair, [{ hp: 7, x: 256, y: 178 }]]) {
      const c = marks(), prompts = []
      drawHeart(c, { players }, { kind, x: 256, y: 140, heart }, prompts)
      assert.equal(c.at(256 - x, 140 - y, red), players.includes(pair[0]))
      assert.equal(c.at(256 + x, 140 + y, red), players.includes(pair[1]))
      assert.deepEqual(prompts.map((p) => p.coil), [1, 0])
      for (const p of prompts) {
        assert.equal(p.word, undefined)
        p.draw(p.x, p.y)
        assert.ok(c.at(p.x + 26, p.y, dark))
      }
    }
  }
})

test('Shared exits draw inward arrows only inside each doorway, and stop on impact', () => {
  const gaps = [{ x: 188, half: 62 }, { x: 324, half: 62 }]
  function read(t, hit = false) {
    const c = marks()
    drawEngineAct(c, {}, { phase: 3, n: 0, t, close: 0, until: 1.95 - t, duo: true, shared: true, gaps, hit })
    assert.ok(!c.spans.some((s) => s.w === 54 && s.h === 24))
    return c.spans.filter((s) => s.color === mint && s.w === 3 && s.h === 3)
  }
  const early = read(0.02), late = read(0.25)
  for (const arrows of [early, late]) {
    assert.ok(arrows.length)
    assert.ok(arrows.every((s) => gaps.some(({ x, half }) => Math.abs(s.x + 1 - x) < half)))
  }
  assert.ok(Math.min(...late.map((s) => s.x)) > Math.min(...early.map((s) => s.x)))
  assert.deepEqual(read(1.96, true), [])
})

test('The echo, moon and final eclipse show the entire strike radius before contact', () => {
  for (const [kind, r] of [['echo', 27], ['moon', 54], ['dawn', 68]]) {
    for (const age of [1, 36, 60]) {
      const c = marks(), m = { x: 210, y: 120, r, at: 61, face: 1 }
      drawNightAct(c, {}, { phase: 2, t: age / 60, age, lead: 61, kind, marks: [m] })
      for (const d of [-1, 1]) {
        assert.ok(c.at(m.x + d * r, m.y, red))
        assert.ok(c.at(m.x, m.y + d * r, red))
      }
    }
  }
})
