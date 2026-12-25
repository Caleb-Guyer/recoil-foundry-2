// Optional detached renderer. Run with @napi-rs/canvas on the module path.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { scenes } from '../catalog.js'
import { world } from '../world.js'
import { drawDeck, drawPlatform } from '../train.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')
c.imageSmoothingEnabled = false
const read = (y, h) => Buffer.from(c.getImageData(0, y, 512, h).data)

function floor(s, cam, shift, t, offset = 0) {
  c.clearRect(0, 190, 512, 98)
  c.save()
  c.translate(shift, 0)
  drawDeck(c, cam, t, s)
  drawPlatform(c, -70 + offset, 200, 66, 1, t, s)
  drawPlatform(c, 516 + offset, 200, 66, 1, t, s)
  c.restore()
  return read(190, 98)
}

for (const [s, name] of scenes.entries()) {
  world(c, s, 2116, 0, true)
  const still = read(0, 288)
  world(c, s, 2116, 4.17, true, undefined, 0, false, { action: 1, beat: 0 })
  assert.ok(still.equals(read(0, 288)), name + ' scenery moves in Calm mode')
  let changed = false
  // Hold the scrolling layers and weather still. Check the actual play
  // area, so art drawn under a solid strip or hidden by HUDs cannot pass.
  for (const t of [0.61, 1.74, 3.43, 5.43]) {
    const draw = (action, beat) => {
      world(c, s, 122, t, false, undefined, 0, true, { action, beat })
      assert.equal(c.globalAlpha, 1)
      return read(30, 210)
    }
    const rest = draw(0, null)
    const attack = draw(1, 0)
    if (!rest.equals(attack)) changed = true
    assert.ok(rest.equals(draw(0, null)), name + ' retained effects from the previous paint')
  }
  assert.ok(changed, name + ' scenery did not respond to the fight')
  for (const [i, cam] of [0, 1, 15, 127, 255, 508, 511, 512, 4095].entries()) {
    const t = i * 0.057
    for (const dx of [-12, 12]) {
      const shifted = floor(s, cam, dx, t)
      const scrolled = floor(s, cam - dx, 0, t, dx)
      assert.ok(shifted.equals(scrolled), name + ' rail seam after shift ' + dx + ' at ' + cam)
    }
  }
}

// With no camera travel, snow should keep circulating during a long stop.
function flakes(t) {
  world(c, 2, 0, t)
  const pixels = read(0, 244)
  let count = 0
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i] === 0xfd && pixels[i + 1] === 0xea && pixels[i + 2] === 0xc1) count++
  return count
}
assert.ok(flakes(1200) > 95, 'Snow disappears late in a ride')

// Hold the reef still for one wave to keep foreground coral clear of the jellyfish.
// Its tentacles should share an edge or a corner from bell to tip.
const inks = new Set([0x6372b2, 0x64c5c7, 0xa0ecda])
for (let frame = 0; frame < 72; frame++) {
  const t = frame / 22
  world(c, 8, 420 - t * 123, t)
  const x = Math.round(121 - 420 * 0.16 + Math.sin(t * 0.6) * 8)
  const y = 123 + Math.round(Math.sin(t) * 11)
  const pixels = c.getImageData(x - 14, y - 10, 29, 43).data
  const jelly = new Set()
  for (let i = 0; i < pixels.length; i += 4) {
    const color = (pixels[i] << 16) + (pixels[i + 1] << 8) + pixels[i + 2]
    if (inks.has(color)) jelly.add(i / 4)
  }
  const reached = new Set([10 * 29 + 14])
  for (const p of reached)
    for (const n of [-30, -29, -28, -1, 1, 28, 29, 30]) if (jelly.has(p + n)) reached.add(p + n)
  assert.ok(jelly.size > 180, 'Missing jellyfish')
  assert.equal(reached.size, jelly.size, 'Detached tentacle in frame ' + frame)
}
console.log(
  'Checked ' +
    scenes.length +
    ' panoramas, Calm mode, deck and platform seams, snow and jellyfish.',
)
