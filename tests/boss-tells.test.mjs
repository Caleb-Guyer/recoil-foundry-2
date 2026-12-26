import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, home } from '../catalog.js'
import { stage, start } from '../run.js'
import { step } from '../sim.js'
import { dark, cream, red, mint } from '../ink.js'
import { pilotTags } from '../pilot-hud.js'
import { showField } from '../show-view.js'

function encounter(job, seats = 1) {
  const g = start(612694, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true,
    { difficulty: 0, totalLegs: 24 })
  g.level = 5
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 2
  const e = g.foes.find(b => b.boss)
  e.hp = Math.ceil(e.max * 0.45)
  step(g, [])
  assert.ok(g.show.act)
  return g
}

// Inspect the rendered pixels independently of the decisions used by bots.
function field(g) {
  const spans = []
  showField({
    fillRect(x, y, w, h) { spans.push({ x, y, w, h, color: this.fillStyle }) },
  }, g)
  return (x, y) => spans.findLast(r =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.color
}

test('Hives open on the first vulnerable frame and blink red before hatching', () => {
  for (const seats of [1, 2]) {
    const g = encounter('queen', seats)
    if (seats === 2) g.players[1].x = 420
    const h = g.show.hive, n = h.nests[0]
    const eye = () => field(g)(Math.round(n.x) + 4, Math.round(n.y) - 1)
    for (let i = 0; i < 24; i++) step(g, [])
    assert.ok(!n.ready)
    assert.equal(eye(), dark)
    assert.deepEqual(pilotTags(g, 0, 10, true), [])
    for (let i = 0; i < 30 && !n.ready; i++) step(g, [])
    assert.ok(n.ready)
    assert.equal(eye(), cream)
    g.show.age = h.at * 0.88
    assert.equal(eye(), red)
    assert.deepEqual(pilotTags(g, 0, 10, true), [])
  }
})

test('Bomb and valve corners appear only for a kick in reach with a spring available', () => {
  for (const job of ['baron', 'kraken']) {
    const g = encounter(job)
    const s = g.show, p = g.players[0]
    if (s.tide) Object.assign(s.tide, { open: true, x: 175, y: 178 })
    else Object.assign(s.trio.bombs[0], { px: 175, py: 178 })
    const size = s.tide ? 19 : 14
    const active = () => field(g)(175 + size + 1, 178 + size + 1) === mint
    Object.assign(p, { x: 160, y: 177, springs: 1, dashCD: 0, kickHeld: false })
    assert.ok(active(), job)
    p.kickHeld = true
    assert.ok(!active(), job)
    p.kickHeld = false
    p.springs = 0
    assert.ok(!active(), job)
    p.springs = 1
    p.x = 330
    assert.ok(!active(), job)
  }
})

test('The Marshal’s sights contract over the mint window, without following the pilot', () => {
  const g = encounter('marshal')
  const s = g.show, t = s.trio
  const { x, y } = t.coin
  s.age = t.start + t.toss - 0.05
  assert.notEqual(field(g)(x + 22, y), mint)
  t.online = true
  s.age = t.start + t.toss
  assert.equal(field(g)(x + 22, y), mint)
  s.age = t.start + t.fire - 0.01
  const end = field(g)
  assert.notEqual(end(x + 22, y), mint)
  assert.equal(end(x + 13, y), mint)
  assert.deepEqual(pilotTags(g, 0, 10, true), [])
})
