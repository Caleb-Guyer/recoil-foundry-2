// Optional. Run with @napi-rs/canvas installed, using only detached surfaces.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fresh } from '../catalog.js'
import { text, cream, mint } from '../ink.js'
import { start, stage } from '../run.js'
import { damage } from '../sim.js'
import { fieldOffset } from '../combat-ui.js'
import { pilotTags } from '../pilot-hud.js'
import { playfield } from '../view.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')

// Match every lit pixel of the caption, without assuming a fixed placement.
function caption(word) {
  const dots = []
  text({ fillRect: (x, y) => dots.push([x, y]) }, word, 0, 0)
  const width = word.length * 6 - 1
  return (color, top, bottom) => {
    const data = c.getImageData(0, top, 512, bottom - top).data
    const rgb = parseInt(color.slice(1), 16)
    for (let y = 0; y <= bottom - top - 7; y++)
      for (let x = 0; x <= 512 - width; x++) {
        if (
          dots.every(([dx, dy]) => {
            const j = ((y + dy) * 512 + x + dx) * 4
            return data[j] * 65536 + data[j + 1] * 256 + data[j + 2] === rgb
          })
        )
          return
      }
    assert.fail('Clipped caption: ' + word)
  }
}
const mail = caption('AIR MAIL'),
  get = caption('GET'),
  go = caption('GO')
for (const crew of [1, 2]) {
  const g = start(396542, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true,
    { difficulty: 0, firstStops: true })
  for (const pads of [[false, false], [false, true], [true, true]]) {
    playfield(c, g, false, pads)
    caption('Shoot the red locks')(cream, 0, 14)
    caption('Hold to fire')(cream, 261, 288)
    caption('Kick')(mint, 14, 27)
    caption('Bombs')(mint, 14, 27)
  }
  for (let i = 0; i < 3; i++) stage(g, { job: 'vault', scene: 13, mod: 'spring' })
  playfield(c, g)
  caption('Shoot the red locks')(cream, 0, 14)
  damage(g, g.gates[0].target, 500, g.players[0])
  playfield(c, g)
  caption('Kick the locks')(cream, 0, 14)
  caption('Danger 0')(mint, 261, 288)
}
for (const team of [false, true]) {
  const g = start(325, team ? ['rivet', 'rail'] : ['rivet'], fresh(), false, false)
  stage(g, { job: 'heist', scene: 9 })
  g.foes = []
  const parcel = g.drops.find((b) => b.kind === 'mail')
  for (const screenX of [4, 120, 220, 391, 508]) {
    g.cam = parcel.x - screenX
    const patrol = screenX === 220
    g.pressure = patrol ? { event: { type: 'beam', lanes: [151], span: 1, t: 0.8 } } : null
    for (const lift of team ? [0] : [0, 76, 83, 84, 90, 124]) {
      g.clock = lift / 23
      g.lift = lift
      g.drops = []
      playfield(c, g)
      const panel = Buffer.from(c.getImageData(0, 0, 512, 33).data)
      g.drops = [parcel]
      playfield(c, g)
      assert.ok(
        panel.equals(Buffer.from(c.getImageData(0, 0, 512, 33).data)),
        'Mail painted over HUD',
      )
      mail(parcel.y + lift < 37 ? cream : mint, patrol ? 40 : 33, 115)
    }
  }
  g.cam = g.width - 512
  g.lift = 0
  g.done = g.total
  playfield(c, g)
  go(mint, 33, 65)
  g.drops = [{ kind: 'key', x: g.cam + 175, y: 42 }]
  playfield(c, g)
  get(cream, 33, 62)
  stage(g, { job: 'convoy', scene: 4 })
  playfield(c, g)
  const hoop = g.drops.find((d) => d.kind === 'key' && d.hoop)
  const center = hoop.y + fieldOffset(g)
  get(cream, center - 6, center + 6)
  if (team) {
    for (let y = 60; y <= 90; y++) {
      g.players.forEach((p) => (p.y = y))
      const sides = (dy) => pilotTags(g, null, null, 0, dy).map((t) => t.below)
      assert.deepEqual(sides(-7), sides(7), 'Camera shake flipped pilot labels')
    }
  }
}
console.log('HUD checks passed. Air mail, key, hoop, exit and impact shake.')
