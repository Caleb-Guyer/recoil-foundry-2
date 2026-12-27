import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, home } from '../catalog.js'
import { stage, start } from '../run.js'
import { step } from '../sim.js'
import { dark, cream, red, mint, gold } from '../ink.js'
import { seat } from '../combat-ui.js'
import { pilotTags } from '../pilot-hud.js'
import { springboard } from '../showdown-trio.js'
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
  const c = { fillRect(x, y, w, h) { spans.push({ x, y, w, h, color: this.fillStyle }) } }
  showField(c, g)
  if (g.show.kind === 'twins') springboard(c, g)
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
    const size = s.tide ? 24 : 14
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

test('Only a pilot who can return a bomb or valve owns its corner lights', () => {
  for (const job of ['baron', 'kraken']) {
    const g = encounter(job, 2)
    const { tide, trio } = g.show
    if (tide) Object.assign(tide, { open: true, x: 175, y: 178 })
    else Object.assign(trio.bombs[0], { px: 175, py: 178 })
    const size = tide ? 24 : 14
    const color = () => field(g)(176 + size, 179 + size)
    const [a, b] = g.players
    for (const p of g.players)
      Object.assign(p, { x: 160, y: 177, springs: 1, dashCD: 0, kickHeld: false })
    assert.equal(color(), mint)
    a.kickHeld = true
    assert.equal(color(), seat(b))
    a.kickHeld = false
    b.springs = 0
    assert.equal(color(), seat(a))
    if (tide) tide.open = false
    else trio.spike = trio.bombs[0].spike = true
    assert.notEqual(color(), seat(a))
    assert.notEqual(field(g)(171, 173), mint)
  }
})

test('The spring tread lights only on a moving, unbroken saw', () => {
  const g = encounter('twins', 2), s = g.show, t = s.trio
  const e = g.foes.find(q => q.uid === t.uid)
  e.x = t.origin
  e.y = t.rail
  const pad = at => {
    s.age = t.start + at
    return field(g)(e.x, e.y - 40)
  }
  assert.equal(pad(t.wind - 0.001), gold)
  assert.equal(pad(t.wind + 0.001), mint)
  t.touched = 1
  assert.equal(pad(t.wind + 0.1), mint)
  t.touched = 3
  assert.notEqual(pad(t.wind + 0.1), mint)
  t.touched = 0
  assert.notEqual(pad(t.wind + t.run + 0.001), mint)
  t.crash = { at: t.wind }
  assert.notEqual(pad(t.wind + 0.001), mint)
})

test('The launch-side pilot sees the tread lift before the wheel starts moving', () => {
  const g = encounter('twins', 2), s = g.show, t = s.trio
  for (const dir of [-1, 1]) {
    t.dir = dir
    t.origin = dir < 0 ? 482 : 30
    const x = t.origin + dir * 72
    const lift = ahead => {
      s.age = t.start + t.wind + 72 * t.run / 452 - ahead
      const at = field(g)
      for (let y = 202; y < 209; y++)
        for (let i = x - 10; i <= x + 10; i++)
          if (at(i, y) === mint && at(i - 5, y + 5) === mint && at(i + 5, y + 5) === mint) return true
      return false
    }
    assert.ok(!lift(1.2))
    assert.ok(lift(0.89))
    assert.ok(s.age - t.start < t.wind)
    assert.ok(!lift(0.45))
  }
})

test('The valve lifts its heel before a rider masks it without claiming a kick too early', () => {
  const g = encounter('kraken'), s = g.show, v = s.tide
  const [p] = g.players
  Object.assign(p, { x: v.x - 50, y: v.y, springs: 1, dashCD: 0, kickHeld: false })
  s.age = v.rise + 1.13 - 0.15
  const preview = () => field(g)(v.x - 10, v.y - 12)
  assert.equal(preview(), cream)
  assert.notEqual(field(g)(v.x + 25, v.y + 25), mint)
  p.springs = 0
  assert.notEqual(preview(), cream)
  p.springs = 1
  p.x -= 30
  assert.notEqual(preview(), cream)
})

test('The moving latch leads both reversals, while only a real kick can light its corners', () => {
  for (const side of [-1, 1]) {
    const g = encounter('kraken', 2), s = g.show, v = s.tide
    s.index = 1
    const at = v.rise + 1.13
    Object.assign(v, { x: 245, y: 105, side, open: true, surge: { x: 245, y: 105, at } })
    for (const p of g.players) Object.assign(p, { springs: 1, dashCD: 0, kickHeld: false })
    for (const angle of [0, Math.PI]) {
      s.age = at + angle / (s.scale * 3)
      const d = angle === 0 ? side : -side
      const x = Math.round(v.x + 58 * d * Math.sin(s.scale))
      const y = Math.round(v.y - 21 * side * d * Math.sin(s.scale))
      const [p, q] = g.players
      Object.assign(q, { x: 10, y: 220, vx: 0, vy: 0 })
      Object.assign(p, { x: x + 47 * d, y, vx: -157 * d, vy: -67, ground: false })
      const before = field(g)
      assert.equal(before(x, y), dark)
      assert.equal(before(x, y - 5), cream)
      assert.equal(before(x + 4, y), gold)
      assert.equal(before(v.x - 22, v.y - 8), seat(p))
      assert.notEqual(before(v.x + 25, v.y + 25), seat(p))
      assert.notEqual(before(v.x + 18, v.y), mint)
      p.springs = 0
      assert.equal(field(g)(v.x - 22, v.y - 8), cream)
      Object.assign(p, { x: v.x, y: v.y, springs: 1 })
      assert.equal(field(g)(v.x + 25, v.y + 25), seat(p))
    }
  }
})

test('The submerged jet rebuilds from the nozzle and disappears as the valve drains', () => {
  const g = encounter('kraken', 2), v = g.show.tide
  const jet = v.jets[0]
  Object.assign(v, { pressure: true, water: 158 })
  const tip = (cd, y) => {
    jet.cd = cd
    const at = field(g)
    return at(jet.x, y) === gold && at(jet.x + 6, y + 6) === gold
  }
  assert.ok(tip(0.72, 215))
  assert.ok(tip(0.36, 190))
  assert.ok(!tip(0, 165))
  v.drain = g.show.age
  assert.ok(!tip(0.36, 190))
})

test('Jet light tracks pressure, cooldown and drainage through a complete tide', () => {
  for (const seats of [1, 2]) {
    const g = encounter('kraken', seats), s = g.show, v = s.tide
    const jet = v.jets[0]
    const lit = () => field(g)(jet.x, 236) === mint
    assert.ok(!lit())
    for (let i = 0; i < 160 && v.water >= 220; i++) step(g, [])
    assert.ok(v.water < 220)
    assert.ok(lit())
    jet.cd = 0.1
    assert.ok(!lit())
    for (let i = 0; i < 8; i++) step(g, [])
    assert.ok(lit())
    for (let i = 0; i < 350 && s.age <= v.time - 0.85; i++) step(g, [])
    assert.ok(v.water < 220 && s.age > v.time - 0.85)
    assert.ok(!lit())
  }
})

test('A partner with a severed sight cannot arm the other pilot’s bullseye', () => {
  const g = encounter('marshal', 2), s = g.show, t = s.trio
  const { x, y } = t.coin
  t.lines = [{ seats: 1, cut: true, shot: { at: -1 } }, { seats: 2, u: 0, v: 1, d: 100 }]
  s.age = t.start + t.toss
  t.online = true
  g.players[0].fireHeld = false
  g.players[1].fireHeld = true
  assert.equal(field(g)(x, y), dark)
  g.players[1].fireHeld = false
  assert.equal(field(g)(x, y), red)
  t.fired = true
  assert.notEqual(field(g)(x + 5, y), cream)
})
