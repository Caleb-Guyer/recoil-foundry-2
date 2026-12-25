// Detached rendering only. Run with @napi-rs/canvas available.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { drawHero, muzzlePose } from '../actors.js'
import { guns } from '../catalog.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const w = 96
const c = createCanvas(w, 64).getContext('2d')
const offsets = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]
let frames = 0
function check(p, t, shoulder) {
  c.clearRect(0, 0, w, 64)
  c.save()
  c.translate(p.x, p.y)
  drawHero(c, p, t, true, shoulder)
  c.restore()
  const rgba = c.getImageData(0, 0, w, 64).data
  const solid = new Set()
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) solid.add((i - 3) / 4)

  // A shoulder shift can expose gaps under the hand and the trailing boot.
  const body = new Set([solid.values().next().value])
  for (const pixel of body)
    for (const step of offsets) if (solid.has(pixel + step)) body.add(pixel + step)
  assert.equal(body.size, solid.size, 'Detached pixels on ' + JSON.stringify(p))

  for (const rear of p.gun === 'twin' ? [false, true] : [false]) {
    const { x, y, angle } = muzzlePose(p, t, rear)
    const difference = angle - p.angle - (rear ? Math.PI : 0)
    assert.ok(Math.cos(difference) > 0.99, 'Flash points away from barrel')
    const near = [...solid].some(
      (i) => Math.hypot((i % w) + 0.5 - x, Math.floor(i / w) + 0.5 - y) < 3,
    )
    assert.ok(near, 'Detached flash on ' + JSON.stringify(p))
  }
  frames++
}

for (const gun of Object.keys(guns))
  for (const id of [0, 1])
    for (const shoulder of [-7, 0, 7])
      for (let i = 0; i < 16; i++)
        for (const mode of ['run', 'dash', 'fall']) {
          const p = Object.freeze({
            id,
            gun,
            x: 40 + i,
            y: 32,
            vx: id ? -185 : 185,
            vy: mode === 'fall' ? 180 : 0,
            ground: mode === 'run',
            dash: mode === 'dash' ? 0.08 : 0,
            angle: (i * Math.PI) / 8,
            fireAnim: (i % 3) / 2,
          })
          check(p, i / 16, shoulder)
        }
console.log(frames, 'connected pilot poses and barrel flashes passed')
