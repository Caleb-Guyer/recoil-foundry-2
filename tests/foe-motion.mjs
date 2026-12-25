// Optional detached canvas check for terrain contact, markers and impact palettes.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { machine } from '../view.js'
import { drawHeart } from '../heart.js'
import { drawBackfire } from '../backfire.js'
import { loopField } from '../loop-boss-art.js'
import { trioDraw } from '../showdown-trio.js'
import { start, addFoe } from '../run.js'
import { fresh, regular } from '../catalog.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')
const g = start(492673, ['rivet', 'scatter'], fresh(), false, false, {})
g.cam = 0
g.lift = 0
g.foes = []
function frame(e, t) {
  c.clearRect(0, 0, 512, 288)
  machine(c, g, e, t)
}
function row(x, y, w) {
  return Buffer.from(c.getImageData(x, y, w, 1).data)
}
const clear = Buffer.alloc(4 * 66)
let poses = 0
for (const kind of Object.keys(regular))
  for (const elite of [false, true]) {
    const e = addFoe(g, kind, 240, undefined, elite)
    Object.assign(e, { awake: true, face: 1, vx: 75, angle: -0.5 })
    if (kind === 'geode')
      Object.assign(e, { mode: 'roll', duration: 1, from: { x: 240 }, to: { x: 381 } })
    if (!e.fly)
      for (let i = 0; i < 80; i++) {
        e.time = i / 45
        e.cd = 1 - i / 80
        frame(e, e.time)
        assert.ok(clear.equals(row(207, 244, 66)), kind + ' crosses the deck at ' + i)
        poses++
      }
    // A burning, wounded target must keep the same bar when all the
    // competing callouts, kick hints and brackets arrive together.
    e.hp = 1
    for (const y of [52, 182]) {
      e.y = y
      e.veteran = false
      e.wind = e.mark = e.burn = 0
      g.players[0].target = null
      frame(e, 0)
      const h = y + (y < 100 ? 1 : -1) * (Math.round(e.r) + 9)
      const bar = row(230, h, 20)
      assert.deepEqual(
        [...bar.subarray(4, 8)],
        [255, 83, 55, 255],
        kind + ' needs a last hit pixel',
      )
      e.veteran = true
      e.mark = e.wind = e.burn = 1
      g.players[0].target = e.uid
      for (let i = 0; i < 24; i++) {
        frame(e, i / 24)
        assert.ok(bar.equals(row(230, h, 20)), kind + ' marker overlaps health bar')
        poses++
      }
    }
  }
for (const kind of ['twins', 'baron', 'boss', 'ghost']) {
  const e = addFoe(g, kind, 240, 150)
  e.preview = true
  function palette(flash) {
    e.flash = flash
    frame(e, 0)
    const pixels = c.getImageData(120, 16, 260, 230).data
    const colors = new Set(new Uint32Array(pixels.buffer))
    return colors.size
  }
  const rest = palette(0),
    hit = palette(1)
  assert.ok(hit > 8 && hit >= rest * 0.8, kind + ' loses its colors on hit')
}
console.log(poses + ' enemy poses and four boss impact palettes passed.')

// The simple ink-only surface bypasses the geometry and sprite caches.
// Compare the actual colors over a painted field, including translucent
// warnings, clipping, last-second flashes and moving hazards.
globalThis.Path2D = createRequire(import.meta.url)('@napi-rs/canvas').Path2D
const direct = {
  globalAlpha: 1,
  set fillStyle(color) {
    c.fillStyle = color
  },
  fillRect: c.fillRect.bind(c),
}
function picture(ctx, draw) {
  c.fillStyle = '#dc66bf'
  c.fillRect(0, 0, 512, 288)
  draw(ctx)
  return Buffer.from(c.getImageData(0, 0, 512, 288).data.buffer)
}
function compare(name, draw) {
  const reference = picture(direct, draw)
  assert.ok(reference.equals(picture(c, draw)), name + ' hazard pixels changed')
}
const marks = [
  { x: 37.7, y: 210.2 },
  { x: 190.7, y: 210.2 },
]
const bomb = { x: 100.5, y: 212, r: 75, px: 128, py: 180 }
const barb = { x: 430.2, y: 234.6, r: 36, at: 0, due: 50 }
for (const age of [1, 23, 33, 46, 49, 51, 57]) {
  const heart = {
    targets: [-5, 178, 330, 515],
    lead: 48,
    age,
    frame: age + 120,
    live: age >= 48,
    ready: [false, true],
    flash: [0, 0],
    hp: [1, 2],
    max: [2, 2],
    first: 0,
    turn: 0,
    vent: 1,
  }
  compare('Saw', (ctx) => drawHeart(ctx, g, { kind: 'boss', x: 250, y: 150, heart }))
  const backfire = {
    marks,
    age,
    lead: 50,
    tick: age + 70,
    live: age >= 50,
    kind: 'cross',
    reply: true,
    slope: age < 40 ? 0.42 : -0.66,
  }
  compare('Rail', (ctx) => drawBackfire(ctx, { x: 301, y: 134, r: 25, backfire }))
  bomb.y = age < 40 ? 212 : 65
  const trio = { bombs: [bomb], start: 0, fuse: 1, mines: [], fragments: [] }
  compare('Bomb', (ctx) => trioDraw(ctx, g, { kind: 'baron', age: age / 60, trio }))
  compare('Barb', (ctx) =>
    loopField(ctx, {
      loopBoss: { t: age, hazards: [barb], targets: [], kind: 'kestrel' },
    }),
  )
}
console.log('28 boss hazard frames matched the uncached artwork.')
