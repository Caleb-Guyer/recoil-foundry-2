import assert from 'node:assert/strict'
import test from 'node:test'
import { drawArea } from '../areas.js'
import { guardianField } from '../guardian-art.js'
import { gold, red, cream } from '../ink.js'
import { playfield } from '../view.js'
import { setup } from './first-look.mjs'

function paint(fillRect) {
  return {
    globalAlpha: 1, fillRect,
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    translate() {}, scale() {}, rotate() {}, drawImage() {}, clearRect() {},
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } },
    putImageData() {},
  }
}

function field(guardian) {
  const pixels = []
  guardianField(paint(function (x, y, w, h) {
    pixels.push({ x, y, w, h, color: this.fillStyle })
  }), { guardian, players: [] }, 0)
  return (x, y) => pixels.findLast(p =>
    p.x <= x && p.x + p.w > x && p.y <= y && p.y + p.h > y)?.color
}

test('The Bell Foundry rail stops warning and flashing once Dead Ringer takes over', () => {
  for (const clock of [0.5, 1.4, 7.4, 16.2]) {
    const g = { job: 'pulse', tiles: [], clock }
    let marks = 0
    const ctx = paint(() => { marks++ })
    drawArea(ctx, g, clock)
    assert.ok(marks > 0)
    g.guardian = {}
    marks = 0
    drawArea(ctx, g, clock)
    assert.equal(marks, 0)
  }
})

test('A live return pulse stays in front of Dead Ringer after a slam', t => {
  const prior = globalThis.OffscreenCanvas
  globalThis.OffscreenCanvas = class {
    getContext() { return paint(() => {}) }
  }
  t.after(() => { globalThis.OffscreenCanvas = prior })
  const g = setup('bells', 2)
  const e = g.foes.find(b => b.guardian)
  Object.assign(e, { x: 219, y: 215 })
  g.guardian.live = true
  g.guardian.phrase = { signature: 'bells', x: e.x, r: 15, dir: 1, speed: 300,
    edge: 189, low: true, live: true }
  const layers = []
  const ctx = paint(function (x, y, w, h) {
    if (x === e.x - 15 && y === 189 && w === 30 && h === 55) layers.push('pulse')
  })
  ctx.translate = (x, y) => {
    if (x === e.x && y === e.y) layers.push('shell')
  }
  playfield(ctx, g, true, [], false, [])
  assert.deepEqual(layers, ['shell', 'pulse'])
})

test('Seam Ripper tightens the existing wire edges behind both shuttles', () => {
  const zones = [{ type: 'wire', x: 0, y: 140, X: 512, Y: 140 }]
  const winding = field({ zones, wind: 0.5 })
  for (const y of [129, 151]) {
    assert.equal(winding(49, y), red)
    assert.equal(winding(454, y), red)
    assert.equal(winding(259, y), gold)
    assert.equal(field({ zones, live: true, wind: 0 })(259, y), cream)
  }
})

test('Midas draws the dies back smoothly to the real release point', () => {
  const z = { type: 'rain', x: 110, y: 29, r: 12 }
  const center = (wind, live = false) => {
    const at = field({ zones: [z], wind, live })
    for (let y = 29; y <= 42; y++) if (at(110, y) === cream) return y
    assert.fail('No die center')
  }
  let last = center(0.75)
  assert.equal(last, 38)
  for (let i = 76; i <= 100; i++) {
    const y = center(i / 100)
    assert.ok(y <= last && last - y <= 1)
    last = y
  }
  assert.equal(last, center(0, true))
  assert.equal(last, z.y)
})
