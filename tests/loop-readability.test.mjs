import test from 'node:test'
import assert from 'node:assert/strict'
import { cream, dark, gold, mint, red } from '../ink.js'
import { conductorField } from '../conductor.js'
import { loopField, drawLoopBoss } from '../loop-boss-art.js'
import { wingPoint } from '../loop-boss.js'

function pixels(render) {
  const spans = []
  render({
    save() {}, restore() {}, translate() {}, scale() {},
    fillRect(x, y, w, h) { spans.push({ x, y, w, h, color: this.fillStyle }) },
  })
  return (x, y) => spans.findLast(r =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.color
}

test('Two Kestrel winches emphasize the drops before their shared sweep', () => {
  const targets = [150, 345].map(to => ({
    type: 'claw', to, from: 431, x: to, y: 38, start: 1, duration: 1.68,
  }))
  const s = { kind: 'kestrel', targets, hazards: [], locked: true, speed: 1 }
  const render = t => pixels(c => {
    s.t = t
    loopField(c, { loopBoss: s, players: [] })
  })
  const before = render(0.7), live = render(1)
  for (const q of targets) {
    const drop = wingPoint(q, 0.25), sweep = wingPoint(q, 0.75)
    assert.equal(before(drop.x, Math.round(drop.y)), gold)
    assert.equal(before(Math.round(sweep.x), Math.round(sweep.y)), '#878bb5')
    assert.equal(live(Math.round(sweep.x), Math.round(sweep.y)), red)
  }
})

test('A returned ingot loses its stomp arrow while the other stays available', () => {
  const targets = [150, 350].map(x => ({ x, y: 221, type: 'ingot' }))
  const s = { kind: 'kiln', targets, t: 2, land: 1, cool: 2, launch: 0.4, end: 4 }
  const draw = () => pixels(c => loopField(c, { players: [], loopBoss: s }))
  const y = 201 + Math.round(2 * Math.sin(12 * s.t))
  assert.equal(draw()(150, y), mint)
  targets[0].sent = 2
  const at = draw()
  assert.equal(at(150, y), undefined)
  assert.equal(at(150, 222), mint)
  assert.equal(at(350, y), mint)
})

test('Kiln wave signals retain a dark outline above the lava on both sides', () => {
  for (const dir of [-1, 1]) {
    const from = dir > 0 ? 0 : 512
    const hazards = [{ from, dir, due: 1, v: 341 }]
    const loopBoss = { kind: 'kiln', move: 'tide', age: 1, speed: 1, phase: 1,
      t: 0, launch: -1, lock: -2, land: 0, cool: 0.88, heat: 187, targets: [], hazards }
    const g = { loopBoss }
    const at = pixels(c => {
      loopField(c, g)
      drawLoopBoss(c, g, { x: 256, y: 197, hp: 1, vx: 0 })
    })
    assert.equal(at(from + dir * 24, 207), red)
    assert.equal(at(from + dir * 26, 207), dark)
  }
})

test('The express lamp picks out the leading sleepers along the true clearance edge', () => {
  for (const y of [155, 222]) {
    const train = { x: 100, y, launch: 0, speed: 350, dir: 1 }
    const conductor = { t: 0, tempo: 1, ink: [], tickets: [], trains: [train] }
    const at = pixels(c => conductorField(c, { conductor, players: [] }))
    assert.equal(at(160, y - 23), cream)
    assert.equal(at(160, y - 22), cream)
    assert.equal(at(240, y - 23), red)
    assert.equal(at(160, y + 23), y === 155 ? cream : undefined)
  }
})

test('Ticket kick corners fit even at first contact against either wall', () => {
  for (const side of [-1, 1]) {
    const x = side > 0 ? 11 : 501
    const q = { x, y: 226, side, live: true }
    const p = { x, y: 234, hp: 1, springs: 1, dashCD: 0 }
    const conductor = { t: 0, ink: [], tickets: [q], trains: [] }
    const at = pixels(c => conductorField(c, { conductor, players: [p] }))
    for (const u of side > 0 ? [2, 38] : [473, 509])
      for (const v of [206, 242]) assert.equal(at(u, v), mint)
  }
})
