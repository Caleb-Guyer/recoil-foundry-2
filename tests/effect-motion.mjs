// Detached surfaces only. Run with @napi-rs/canvas available.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { drawShots, drawHostiles } from '../shot-art.js'
import { fresh, blank } from '../catalog.js'
import { start, stage } from '../run.js'
import { step } from '../sim.js'
import { drawHero } from '../actors.js'
import { callout, fieldOffset } from '../combat-ui.js'
import { playfield } from '../view.js'
import { cream, gold } from '../ink.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')
c.imageSmoothingEnabled = false
const crop = (x, y, w, h) => Buffer.from(c.getImageData(x, y, w, h).data)
const reset = () => c.clearRect(0, 0, 512, 288)
const rgb = (x, y) => '#' + crop(x, y, 1, 1).subarray(0, 3).toString('hex')

// A half-full timer has a continuous cap, including its two end pixels.
callout(c, 'DODGE', cream, 0.5)
for (let y = 20; y <= 24; y++) assert.equal(rgb(255, y), cream)
assert.equal(rgb(254, 22), gold)
assert.equal(crop(132, 27, 248, 8).some(Boolean), false)

// Overlapping shrapnel shares an opacity budget. Hostile cores must stay
// identical on bare sky and over a dense barrage, even with camera offset.
for (const kind of ['rail', 'saw', 'swarm', 'maul', 'forge', 'rivet']) {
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
  'Timer, six projectile stacks, foreground shots, firing origins and 96 pilot poses passed.',
)
