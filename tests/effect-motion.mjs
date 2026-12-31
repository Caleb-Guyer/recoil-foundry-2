// Detached surfaces only. Run with @napi-rs/canvas available.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { drawShots, drawHostiles } from '../shot-art.js'
import { fresh, blank, guns } from '../catalog.js'
import { start, stage } from '../run.js'
import { step, shoot } from '../sim.js'
import { drawHero } from '../actors.js'
import { attackTimer, fieldOffset, seat } from '../combat-ui.js'
import { playfield } from '../view.js'
import { cream, gold, dark } from '../ink.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')
c.imageSmoothingEnabled = false
const crop = (x, y, w, h) => Buffer.from(c.getImageData(x, y, w, h).data)
const reset = () => c.clearRect(0, 0, 512, 288)
const rgb = (x, y) => '#' + crop(x, y, 1, 1).subarray(0, 3).toString('hex')

// A half-full timer has a continuous cap, including its two end pixels.
attackTimer(c, 0.5)
for (let y = 259; y <= 262; y++) assert.equal(rgb(305, y), cream)
assert.equal(rgb(304, 261), gold)
assert.equal(crop(0, 0, 512, 259).some(Boolean), false)

// Overlapping shrapnel shares an opacity budget. Hostile cores must stay
// identical on bare sky and over a dense barrage, even with camera offset.
for (const kind of Object.keys(guns)) {
  const b = Object.freeze({
    kind,
    x: 169,
    y: 110,
    vx: 85,
    vy: -440,
    r: 6,
    p: { id: 1 },
    t: 0.1,
    main: true,
    extra: true,
  })
  const danger = [
    { x: 169, y: 110, r: 8, heavy: true, reply: true },
    { x: 212, y: 110, r: 9, vx: -12, vy: 50, piercing: true },
  ]
  function render(n) {
    reset()
    c.save()
    c.translate(-44, 7)
    drawShots(c, { shots: Array(n).fill(b), show: {} }, 44, -7, false)
    c.restore()
    return crop(87, 80, 76, 76)
  }
  const packed = render(100)
  assert.ok(
    crop(125, 117, 1, 1)[3] > 0 && crop(125, 117, 1, 1)[3] < 100,
    kind + ' wrong opacity or location',
  )
  assert.ok(packed.equals(render(220)), kind + ' stacks to white')
  function threat() {
    c.save()
    c.translate(-44, 7)
    drawHostiles(c, danger)
    c.restore()
    return Buffer.concat([crop(120, 112, 11, 11), crop(163, 112, 11, 11)])
  }
  const busy = threat()
  reset()
  assert.ok(busy.equals(threat()), kind + ' masks a hostile projectile')
  assert.equal(rgb(125, 117), cream)
}

// Compare the alpha masks without relying on the two pilots' colors.
// Use equal velocities so identical rounds with different wake lengths
// cannot pass for distinct weapon art.
for (const id of [0, 1]) for (const facing of [-1, 1]) {
  const shapes = new Set()
  for (const gun of Object.keys(guns)) {
    const scene = start(12, [gun, gun], fresh(), false, true)
    shoot(scene, scene.players[id], 0)
    const shot = { ...scene.shots[0], x: 100, y: 100, vx: facing * 750, vy: 0, t: 0.08 }
    reset()
    drawShots(c, { shots: [shot] }, 0, 0, false, 0)
    const pixels = crop(76, 76, 49, 49)
    shapes.add(pixels.filter((_, i) => i % 4 === 3).toString('hex'))
    if (gun === 'forge') {
      assert.equal(rgb(100 - facing * 4, 100), seat(shot.p))
      assert.equal(rgb(100 - facing * 2, 100), dark)
      assert.equal(rgb(100 + facing * 2, 100), cream)
    }
    if (gun === 'twin') {
      for (const y of [99, 101]) assert.equal(rgb(100 - facing * 7, y), seat(shot.p))
      assert.equal(crop(100 - facing * 7, 100, 1, 1)[3], 0)
    }
  }
  assert.equal(shapes.size, 8)
}

const g = start(351071, ['twin', 'maul'], fresh(), false, true)
stage(g, { job: 'tower', scene: 8 })
step(
  g,
  g.players.map(() => ({ ...blank(), fire: true, angle: 0 })),
)
assert.deepEqual(
  g.fx.filter((f) => f.type === 'muzzle').map((f) => f.shooter),
  [0, 1],
)

// Render the actual silhouettes separately on a transparent surface. Every
// lit helmet and boot pixel should survive composition with both panels.
const brush = createCanvas(56, 44).getContext('2d')
brush.translate(28, 22)
g.foes = []
g.enemy = []
g.shots = []
g.fx = []
g.shake = 7
g.lift = 0
for (const p of g.players) {
  p.x = p.id ? 447 : 65
  p.angle = p.id ? Math.PI : 0
  p.inv = 0
  p.vx = p.id ? -185 : 185
}
for (let i = 0; i < 48; i++) {
  g.clock = i / 60
  for (const p of g.players) {
    p.ground = i % 2 === p.id
    p.y = p.ground ? 234 : 32
    p.fireAnim = (i % 8) / 8
  }
  playfield(c, g)
  const sx = Math.round(Math.sin(g.clock * 220) * g.shake)
  const sy = fieldOffset(g) + Math.max(0, Math.min(2, Math.round(Math.cos(g.clock * 86) * g.shake)))
  for (const p of g.players) {
    brush.clearRect(-28, -22, 56, 44)
    drawHero(brush, p, g.clock, true)
    const ref = brush.getImageData(14, 6, 28, 28).data
    const frame = crop(p.x + sx - 14, p.y + sy - 16, 28, 28)
    for (let k = 0; k < ref.length; k += 4)
      if (ref[k + 3] === 255)
        assert.ok(
          ref[k] === frame[k] && ref[k + 1] === frame[k + 1] && ref[k + 2] === frame[k + 2],
          'Covered P' +
            (p.id + 1) +
            ' frame ' +
            i +
            ' at ' +
            (((k / 4) % 28) - 14) +
            ',' +
            (Math.floor(k / 112) - 16),
        )
  }
}
console.log(
  'Timer, eight projectile stacks, both seats’ shot silhouettes, firing origins and 96 pilot poses passed.',
)
