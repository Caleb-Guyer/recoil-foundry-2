// Detached pixel checks for the original honeycomb and eclipse masks.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { drawFalls } from '../encounter-art.js'
import { machine } from '../view.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const [before, after] = [0, 1].map(() => createCanvas(512, 288).getContext('2d'))
// A return to per-stroke clipping could still produce identical pixels.
const clip = after.clip.bind(after)
let clips = 0
after.clip = (...args) => {
  clips++
  clip(...args)
}
const { round, abs } = Math
function ease(p, start, end) {
  const u = Math.min(1, Math.max(0, (p - start) / (end - start)))
  return u * u * (3 - 2 * u)
}

// Keep the old compound clips independent of the new sprite copies.
function original(c, g, e, p, facing) {
  const x = round(e.x), y = round(e.y)
  c.save()
  c.beginPath()
  if (e.kind === 'queen') {
    const t = ease(p, 0.03, 0.46)
    const band = x + 10 * facing
    c.rect(band - 88, y - 53, 70, 33)
    c.rect(band + 18, y - 53, 70, 33)
    c.rect(band - 88, y - 20, 176, 90)
    c.clip()
    c.beginPath()
    for (let i = -5; i <= 5; i++)
      for (let j = -4; j <= 4; j++) {
        const w = round(12 * (1 - t ** (1 + abs((i * 7 + j * 5) % 4))))
        const d = round((12 - w) / 2)
        if (w) c.rect(x + 12 * i + d, y + 12 * j + (i % 2) * 5 + d, w, w)
      }
  } else {
    const r = round(58 * (1 - ease(p, 0, 0.56)))
    for (let i = -24; i < 24; i++) {
      const h = round(r * (1 - ((i + 0.5) / 24) ** 2))
      c.rect(x + 2 * i, y - h, 2, 2 * h)
    }
  }
  c.clip()
  machine(c, g, { ...e, x, y, hp: e.max, mode: 'idle', wind: 0 }, g.clock, [])
  c.restore()
}

const pixels = c => Buffer.from(c.getImageData(0, 0, 512, 288).data.buffer)
const visible = (x, y, w, h) => after.getImageData(x, y, w, h).data.some((v, i) => i % 4 === 3 && v)
let frames = 0
for (const kind of ['queen', 'oracle']) for (const facing of [-1, 1]) {
  const e = { kind, uid: 1, boss: true, hp: 0, max: 1200, x: 248.7, y: 134.3, phase: 1 }
  const players = [{ hp: 0, x: 200 }, { hp: 4, x: e.x + 145 * facing, y: 220 }]
  const g = { job: kind, level: 12, players, m: {}, foes: [e], wreckAt: 0 }
  for (let i = 0; i < 54; i++) {
    g.clock = i / 60
    g.finish = 1.04 - g.clock
    for (const c of [before, after]) {
      c.imageSmoothingEnabled = false
      c.clearRect(0, 0, 512, 288)
    }
    original(before, g, e, g.clock / 0.9, facing)
    // Layer the same bees, crown, hour marks and glints over the old mask.
    drawFalls(before, g, null, g.foes, () => {}, [], false)
    drawFalls(after, g, null, g.foes, machine, [], false)
    const a = pixels(before), b = pixels(after)
    const label = kind + ' facing ' + facing + ', frame ' + i
    assert.equal(clips, 0, label + ': clipped the destination canvas')
    assert.ok(a.equals(b), label + ': changed pixels')
    // The two renders share the loose effects. Check those separately
    // once the body is gone and the pieces are in distinct regions.
    if (i === 36 && kind === 'queen') {
      assert.ok(visible(0, 0, 512, 165), label + ': missing bees')
      assert.ok(visible(0, 165, 512, 123), label + ': missing crown')
    }
    if (i === 34 && kind === 'oracle') {
      assert.ok(visible(0, 0, 226, 288), label + ': missing hour marks')
      assert.ok(visible(244, 130, 10, 10), label + ': missing closing star')
    }
    frames++
  }
}
console.log(frames, 'Queen Vesper and Oracle defeat frames matched the original clips.')
