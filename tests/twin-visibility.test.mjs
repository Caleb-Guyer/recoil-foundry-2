import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { api } from '../sim.js'
import { exchange } from '../showdown.js'
import { trioTick } from '../showdown-trio.js'
import { rivalAct } from '../rival-act.js'
import { mint } from '../ink.js'
import { playfield } from '../view.js'

// Each wheel is painted on a detached surface with putImageData.
// Track their draw order using the complete playfield renderer.
class Sprite {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.canvas = this
    this.globalAlpha = 1
  }
  getContext() { return this }
  save() {}
  restore() {}
  translate() {}
  scale() {}
  rotate() {}
  beginPath() {}
  rect() {}
  clip() {}
  clearRect() {}
  drawImage() {}
  fillRect() {}
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } }
  putImageData() { this.uploaded = true }
}

test('The high springboard stays in front of the parked twin at the end of the rail', (ctx) => {
  const old = globalThis.OffscreenCanvas
  globalThis.OffscreenCanvas = Sprite
  ctx.after(() => { globalThis.OffscreenCanvas = old })
  const g = start(11, ['rivet'], fresh(), false, true, { difficulty: 2, totalLegs: 24 })
  g.level = 17
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  const [e, mate] = g.foes.filter(b => b.boss)
  e.hp = Math.ceil(e.max * 0.45)
  g.clock = g.time = 2
  exchange(g, api, assert.fail)
  const s = g.show
  // Lock a high rail so that a late live frame crosses the parked wheel.
  s.index = 2
  Object.assign(g.players[0], { x: 195, y: 83, stand: 1 })
  rivalAct.start(g, s, e, api)
  const t = s.trio
  s.age = t.start + t.wind + t.run * 59 / 60
  trioTick(g, s, e, api)
  const left = Math.round(e.x) - 27, top = Math.round(e.y) - 41
  assert.ok(Math.hypot(e.x - mate.x, top - mate.y) < 20)

  const layers = []
  const c = new Sprite(512, 288)
  c.drawImage = sprite => {
    if (sprite?.uploaded) layers.push('wheel')
  }
  c.fillRect = (x, y, w, h) => {
    if (x === left && y === top && w === 55 && h === 2 && c.fillStyle === mint)
      layers.push('spring')
  }
  playfield(c, g, true, [], false, [])
  assert.deepEqual(layers, ['wheel', 'wheel', 'spring'])
})
