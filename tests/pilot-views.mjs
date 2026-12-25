// Optional detached sprite checks. Run with @napi-rs/canvas available.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { drawHero } from '../actors.js'
import { guns } from '../catalog.js'
import { shoulderRoom } from '../view.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(72, 72).getContext('2d')
c.imageSmoothingEnabled = false
function draw(ps, t, lit = true) {
  c.clearRect(0, 0, 72, 72)
  const helmets = ps.length === 2 ? [] : null
  const g = { players: ps, cam: 0 }
  for (const p of [...ps].reverse()) {
    c.save()
    c.translate(p.x, p.y)
    drawHero(c, p, t, lit, shoulderRoom(g, p), helmets)
    c.restore()
  }
  if (helmets) for (const paint of helmets) paint()
  return c.getImageData(0, 0, 72, 72).data
}
function helmets(frame) {
  let dome = 0,
    brass = 0
  for (let i = 0; i < frame.length; i += 4) {
    if (frame[i + 3] !== 255) continue
    const rgb = frame[i] * 65536 + frame[i + 1] * 256 + frame[i + 2]
    if (rgb === 0xcaffea || rgb === 0x34ebc6) dome++
    if (rgb === 0xffb32c || rgb === 0xffed96) brass++
  }
  return [dome, brass]
}
// These surfaces contain no labels, corner panels, particles or status bars.
// Compare alpha masks independently from paint so palette swaps cannot pass.
let poses = 0,
  pairs = 0,
  minMask = Infinity,
  minMint = Infinity,
  minGold = Infinity
for (const gun of Object.keys(guns))
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
    for (const dash of [0, 0.08])
      for (const t of [0.04, 0.21, 1.17, 3.35])
        for (const flash of [0, 0.14]) {
          const ps = [0, 1].map((id) =>
            Object.freeze({
              id,
              x: 36,
              y: 36,
              hp: 4,
              inv: flash,
              flash,
              gun,
              angle,
              dash,
              t,
              ground: !dash,
              vx: dash ? 245 : 0,
              vy: dash ? -92 : 0,
              fireAnim: 1,
            }),
          )
          const a = draw([ps[0]], t),
            b = draw([ps[1]], t)
          let mask = 0
          for (let i = 3; i < a.length; i += 4) if (!!a[i] !== !!b[i]) mask++
          minMask = Math.min(minMask, mask)
          assert.ok(mask > 80, 'Helmets need different silhouettes on ' + gun)
          poses++
          for (const dx of [0, -5, 5, 18]) {
            const q = Object.freeze({ ...ps[1], angle: Math.PI - angle, x: 36 + dx })
            const [cool, warm] = helmets(draw([ps[0], q], t))
            minMint = Math.min(minMint, cool)
            minGold = Math.min(minGold, warm)
            assert.ok(
              cool >= 14 && warm >= 25,
              JSON.stringify({ gun, angle, dash, flash, t, dx, cool, warm }),
            )
            pairs++
          }
        }
console.log({ poses, pairs, minMask, minMint, minGold })
