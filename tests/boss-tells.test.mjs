import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, home } from '../catalog.js'
import { stage, start } from '../run.js'
import { step } from '../sim.js'
import { dark, cream, red, mint, gold } from '../ink.js'
import { seat } from '../combat-ui.js'
import { drawTags, pilotTags } from '../pilot-hud.js'
import { springboard } from '../showdown-trio.js'
import { showField } from '../show-view.js'
import { scenario } from './reaction-rivals.mjs'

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
      assert.equal(before(v.x + 18, v.y), cream)
      // An imminent impact breaks the approach. Never suppress a live catch.
      Object.assign(p, { inv: 0, dash: 0 })
      g.enemy.push({ x: p.x - 9 * d, y: p.y - 2, vx: 0, vy: 0, r: 6 })
      assert.equal(field(g)(v.x + 18, v.y), gold)
      p.inv = 0.5
      assert.equal(field(g)(v.x + 18, v.y), cream)
      g.enemy.pop()
      v.net = [{ at: s.age - 0.88, x: p.x - 15 * d, y: 42 }]
      assert.equal(field(g)(v.x + 18, v.y), cream)
      p.inv = 0
      assert.equal(field(g)(v.x + 18, v.y), gold)
      v.net[0].hit = true
      assert.equal(field(g)(v.x + 18, v.y), cream)
      v.net = null
      p.springs = 0
      assert.equal(field(g)(v.x - 22, v.y - 8), cream)
      Object.assign(p, { x: v.x, y: v.y, springs: 1 })
      assert.equal(field(g)(v.x + 25, v.y + 25), seat(p))
    }
  }
})

test('Repeat solo upstrokes start with the spray unless a submerged shelf covers the jet', () => {
  const g = encounter('kraken'), s = g.show, v = s.tide
  s.index = 2
  Object.assign(v, { x: 256, y: 105, top: 124 })
  v.jets[0].x = 178
  g.tiles = [{ x: 158, w: 70, y: 105 }]
  s.age = v.rise - 0.19
  assert.notEqual(field(g)(256, 126), cream)
  s.age += 0.02
  assert.equal(field(g)(256, 126), cream)
  g.tiles[0].y = 162
  assert.notEqual(field(g)(256, 126), cream)
  s.age = v.rise + 0.29
  assert.equal(field(g)(256, 126), cream)
})

test('A landing under the valve holds the white windup until the actual release', () => {
  for (const side of [-1, 1]) {
    const g = encounter('kraken', 2), s = g.show, v = s.tide
    s.index = 2
    s.scale = 1
    Object.assign(v, { x: 256, y: 105, side, open: false })
    g.tiles = [{ x: 186, y: 140, w: 140 }]
    const [p, q] = g.players
    q.hp = 0
    Object.assign(p, { x: 256 - side * 8, y: 123, vx: -190 * side, vy: 182, ready: 0.05,
      fireHeld: true, springs: 1, dashCD: 0, ground: false })
    s.age = v.rise + 1.13 - 0.23
    assert.equal(field(g)(274, 105), cream)
    Object.assign(p, { x: 256 - side * 25, y: 130, vx: -11 * side, vy: 0, ground: true })
    s.age += 0.21
    assert.equal(field(g)(274, 105), cream)
    v.open = true
    s.age += 0.03
    assert.equal(field(g)(274, 105), mint)
  }
})

test('The heel stays raised through jet ignition, but a spent nozzle cannot start it', () => {
  const g = encounter('kraken', 2), s = g.show, v = s.tide
  s.index = 3
  s.scale = 1
  Object.assign(v, { side: -1, open: true, pressure: true, water: 124,
    surge: { x: 103, y: 105, at: 3.23 }, jets: [{ x: 181, cd: 0 }, { x: 88, cd: 0 }] })
  g.tiles = [{ x: 22, y: 184, w: 74 }]
  const [p, q] = g.players
  q.hp = 0
  Object.assign(p, { x: 28, y: 174, vx: 172, vy: 0, ground: true,
    fireHeld: false, springs: 1, dashCD: 0 })
  const rim = () => field(g)(v.x + 18, v.y)
  s.age = 3.3
  Object.assign(v, { x: 91, y: 101 })
  v.jets[1].cd = 0.65
  assert.equal(rim(), gold)
  v.jets[1].cd = 0
  assert.equal(rim(), cream)
  s.age = 3.5
  Object.assign(v, { x: 61, y: 90 })
  Object.assign(p, { x: 65, vx: 179, vy: -292, ground: false })
  v.jets[1].cd = 0.72
  assert.equal(rim(), cream)
  p.springs = 0
  assert.equal(rim(), gold)
})

test('The whole housing counts when two riders approach the corner of a shelf', () => {
  for (const side of [-1, 1]) {
    const g = encounter('kraken', 2), s = g.show, v = s.tide
    s.index = 2
    g.tiles = [{ x: 220, y: 103, w: 72 }]
    const edge = side === 1 ? 292 : 220
    Object.assign(v, { x: edge + side * 23, y: 105 })
    const rim = () => field(g)(v.x + 18, v.y)
    s.age = v.rise * 0.65
    assert.notEqual(rim(), gold)
    v.x += side * 2
    assert.equal(rim(), gold)
    v.x -= side * 2
    // A hook hit during the throw must not snap the shutters open.
    g.players[1].hp = 0
    s.hits = 2
    assert.notEqual(rim(), gold)
    s.age = v.rise
    assert.equal(rim(), gold)
  }
})

test('A pair of hooks straddling the boot and approach jet exposes the destination first', () => {
  const g = encounter('kraken', 2), s = g.show, v = s.tide
  s.index = 3
  g.tiles = []
  Object.assign(v, { x: 276, y: 105, hooks: [{ x: 276, y: 236 }, { x: 390, y: 236 }] })
  const rim = () => field(g)(294, 105)
  s.age = v.rise * 0.25 - 0.01
  assert.notEqual(rim(), gold)
  s.age += 0.22
  assert.equal(rim(), gold)
  v.hooks[0].x = 240
  assert.notEqual(rim(), gold)
  v.hooks = [{ x: 276, y: 236 }]
  assert.notEqual(rim(), gold)
})

test('A harpoon about to hit the partner can defer a windup but never a live kick', () => {
  for (const id of [0, 1]) {
    const g = encounter('kraken', 2), s = g.show, v = s.tide
    Object.assign(s, { index: 4, scale: 1, age: 3.733 })
    Object.assign(v, { x: 238, y: 84, side: 1, open: true, water: 124,
      surge: { x: 180, y: 105, at: 3.233 } })
    g.tiles = [{ x: 115, y: 140, w: 86 }]
    const p = g.players[id], q = g.players[1 - id]
    Object.assign(p, { x: 137, y: 130, vx: 195, vy: 0, ground: true,
      fireHeld: false, springs: 1, dashCD: 0 })
    Object.assign(q, { x: 116, y: 186, vx: 136, vy: 18, inv: 0, dash: 0, springs: 0 })
    const rim = () => field(g)(256, 84)
    assert.equal(rim(), cream)
    const bolt = { x: 182, y: 176, vx: -260, vy: 95, r: 5 }
    g.enemy.push(bolt)
    assert.equal(rim(), gold)
    q.inv = 0.4
    assert.equal(rim(), cream)
    q.inv = 0
    bolt.vx = 260
    assert.equal(rim(), cream)
    bolt.vx = -260
    p.x = 190
    assert.equal(rim(), mint)
  }
})

test('The cable heats upward, then the valve repeats the jet stroke before release', () => {
  for (const seats of [1, 2]) {
    const g = encounter('kraken', seats), s = g.show, v = s.tide
    s.index = 1
    Object.assign(v, { x: 252, y: 105, hooks: [{ x: 48, y: 236 }] })
    s.age = 1.46 / s.scale - 0.85
    assert.equal(field(g)(48, 163), gold)
    s.age += 0.34
    const rope = field(g)
    assert.equal(rope(48, 160), cream)
    assert.equal(rope(48, 163), red)
    assert.equal(rope(48, 93), gold)
    v.hooks = null
    g.tiles = [] // free-hanging valve
    v.spray = g.players.map(() => ({ x: 38, y: 160, theta: Math.PI }))
    s.age = v.rise + 0.01
    if (seats === 1) assert.equal(field(g)(252, 118), cream)
    else assert.notEqual(field(g)(252, 118), cream)
    s.age = v.rise + 1.13 - 0.84
    if (seats === 2) {
      assert.notEqual(field(g)(252, 126), cream)
      g.players[1].hp = 0 // the second fan is already aimed
      s.age += 0.30
    }
    assert.equal(field(g)(252, 126), cream)
    s.age += 0.36
    const lifted = field(g)
    assert.equal(lifted(252, 118), cream)
    assert.equal(lifted(262, 123), cream)
    assert.equal(lifted(234, 105), gold)
    v.drain = s.age
    assert.notEqual(field(g)(262, 123), cream)
  }
})

test('A shelf edge separates the two-pilot hook throw from the destination reveal', () => {
  for (const x of [212, 268]) {
    const g = encounter('kraken', 2), s = g.show, v = s.tide
    s.index = 2
    g.tiles = [{ x: 200, y: 103, w: 80 }]
    Object.assign(v, { x, y: 105 })
    s.age = v.rise * 0.65
    assert.notEqual(field(g)(x - 18, 105), gold)
    s.age = v.rise
    assert.equal(field(g)(x - 18, 105), gold)
    assert.equal(field(g)(x + 18, 105), gold)
    g.players[0].hp = 0
    v.spray = [{ x: 20, y: 40, theta: Math.PI }]
    s.age += 0.01
    assert.equal(field(g)(x, 126), cream)
    assert.equal(field(g)(x - 18, 105), gold)
  }
})

test('A falling rider keeps both shutters clear without flipping the heart and air strip', () => {
  for (const id of [0, 1]) {
    const g = encounter('kraken', 2), v = g.show.tide, p = g.players[id]
    Object.assign(v, { x: 270, y: 105 })
    Object.assign(p, { x: 270, hp: 1, vx: 0, vy: 120 })
    g.players[1 - id].x = 50
    v.air[id] = 0.6
    let last
    for (let y = 90; y <= 180; y += 2) {
      p.y = y
      g.clock += 1 / 60
      const tag = pilotTags(g, 4, -3, true).find(t => t.p === p)
      assert.ok(tag.low && tag.air)
      assert.ok(tag.left + tag.width <= 254 || tag.left > 294 ||
        tag.top + 15 <= 90 || tag.top > 114)
      if (last) assert.ok(Math.hypot(tag.left - last.left, tag.top - last.top) < 6)
      last = tag
    }
    assert.equal(last.left, 274 - (last.width >> 1))
  }
})

test('A covered valve can change hands between kicks and a lone P2 keeps the right controls', () => {
  const test = scenario('kraken', 2)
  const g = encounter('kraken', 2), s = g.show, v = s.tide
  Object.assign(v, { open: true, x: 256, y: 145 })
  s.age = v.rise + 1.2
  const read = (seat, t, pilots) => {
    for (const p of g.players)
      Object.assign(p, { x: seat === p.id ? 256 : 64, y: 145, springs: 1, dashCD: 0, kickHeld: false })
    const at = field(g), a = new Uint32Array(512 * 288)
    // Leave the center dark to simulate a pilot over the boot.
    for (let y = 133; y <= 157; y++) for (let x = 231; x <= 281; x++) {
      if (Math.abs(x - 256) < 15) continue
      const ink = at(x, y)
      if (ink) a[y * 512 + x] = parseInt('ff' + ink.slice(5, 7) + ink.slice(3, 5) + ink.slice(1, 3), 16)
    }
    return test.see(a, pilots, t)
  }
  const both = [0, 1].map(id => ({ id, x: 256, y: 155 }))
  const drain = events => events.filter(e => e.input.kick).map(e => e.id)
  assert.deepEqual(drain(read(1, 0, both)), [1])
  assert.deepEqual(drain(read(0, 6, both)), [0])
  assert.deepEqual(drain(read(0, 9, both)), [])
  const lone = read(1, 48, [{ id: 1, x: 100, y: 155 }])
  assert.ok(lone.some(e => e.input.move === 1))
  assert.ok(lone.every(e => e.id === 1))
})

test('Bell Diver keeps both air gauges clear of the deck and each other without adding a label', () => {
  for (const seats of [1, 2]) {
    const g = encounter('kraken', seats), v = g.show.tide
    for (const p of g.players) {
      Object.assign(p, { x: 504, y: 234, hp: p.id ? 1 : 5 })
      v.air[p.id] = p.id ? 0.8 : 0.4
    }
    const tags = pilotTags(g, 0, 10, true)
    assert.equal(tags.length, seats)
    const bars = []
    drawTags({ fillRect(x, y, w, h) {
      if (this.fillStyle === gold || this.fillStyle === red) bars.push({ x, y, w })
    } }, g, tags)
    assert.equal(bars.length, seats)
    assert.ok(bars.every(b => b.y < 228 && b.x + b.w <= 510))
    if (seats === 1) assert.ok(tags[0].airOnly)
    else {
      const [a, b] = bars
      assert.ok(a.y !== b.y || a.x + a.w <= b.x || b.x + b.w <= a.x)
    }
    v.drain = g.show.age
    assert.ok(pilotTags(g, 0, 10, true).every(t => !t.air))
  }
})

test('Critical air fills the existing track with danger as the last breath shrinks', () => {
  for (const seats of [1, 2]) {
    const g = encounter('kraken', seats), p = g.players.at(-1)
    Object.assign(p, { x: 222, y: 234, hp: seats === 1 ? 5 : 1 })
    g.show.tide.air[p.id] = 0.99
    const tags = pilotTags(g, 0, 10, true)
    const tag = tags.find(t => t.p === p)
    const bars = []
    drawTags({ fillRect(x, y, w, h) {
      if (h === 2 && (this.fillStyle === red || this.fillStyle === cream))
        bars.push([this.fillStyle, x, y, w])
    } }, g, tags)
    const [warn, last] = bars
    assert.deepEqual(warn, [red, tag.left + 2, warn[2], tag.width - 4])
    assert.deepEqual(last, [cream, warn[1], warn[2], 1])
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
