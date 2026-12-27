import assert from 'node:assert/strict'
import test from 'node:test'
import { drawGuardian, guardianField } from '../guardian-art.js'
import { canRing, playSpecial, windSpecial } from '../guardian-specials.js'
import { mint, gold, cream, red } from '../ink.js'
import { seat } from '../combat-ui.js'
import { touches } from '../guardians.js'

const lit = '#fffdea'
const slot = (pilot, x) => ({ pilot, x, top: 30, bottom: 244, slope: 0, half: 40 })

function drawn(render) {
  const marks = []
  render({
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, scale() {}, translate() {},
    fillRect(x, y, w, h) { marks.push({ x, y, w, h, color: this.fillStyle }) },
  })
  return (x, y) => marks.findLast(m =>
    m.x <= x && x < m.x + m.w && m.y <= y && y < m.y + m.h)?.color
}

const field = guardian => drawn(c => guardianField(c, { guardian }, 0))

test('The bell slam and seam dash warn through the full radius of their final contact', () => {
  for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0]]) {
    const end = { x: 256, y: 215 }
    const z = { type: 'rail', r: 23, x: end.x - dx * 140, y: end.y - dy * 140, X: end.x, Y: end.y }
    const at = field({ zones: [z], wind: 0.5 })
    const point = d => ({ x: end.x + d * dx, y: end.y + d * dy })
    const pixel = d => at(point(d).x, point(d).y)
    assert.equal(touches(end, point(19), z), true)
    assert.equal(pixel(19), '#ff524339')
    assert.equal(pixel(23), gold)
    assert.equal(pixel(27), undefined)
  }
})

test('Only isolated low snips lift their stitches just before the cut', () => {
  const z = { type: 'wire', x: 0, y: 234, X: 512, Y: 234 }
  const h = { zones: [z], delay: 1.5, wind: 0.5 }
  const lifted = () => {
    const at = field(h)
    return Array.from({ length: 12 }, (_, i) => at(25, z.y - 7 - i)).includes(mint)
  }
  assert.ok(!lifted())
  h.wind = 0.8
  assert.ok(lifted())
  h.zones.push({ ...z, Y: 120 })
  assert.ok(!lifted())
  h.zones.pop()
  h.live = true
  assert.ok(!lifted())
  h.live = false
  z.y = z.Y = 155
  assert.ok(!lifted())
})

test('A falling Midas die leaves its path visible only below it', () => {
  const z = { type: 'rain', x: 124, y: 128, r: 12 }
  const h = { live: true, zones: [z] }
  for (const x of [112, 136]) {
    assert.equal(field(h)(x, 82), undefined)
    assert.equal(field(h)(x, 210), red)
  }
  z.y = 241
  assert.equal(field(h)(112, 210), undefined)
})

test('Each catch shutter lights for its eligible pilot only', () => {
  const e = { uid: 7, hp: 1, mode: 'wind', guardian: 'mint', x: 0, y: 0 }
  const players = [0, 1].map(id => ({ id, target: e.uid, hp: 3, springs: 1, dashCD: 0 }))
  const g = { guardian: { wind: 0.6, counter: true }, players }
  const lamps = () => {
    const at = drawn(c => drawGuardian(c, g, e, 0))
    return [at(-17, 16), at(17, 16)]
  }
  const [p, q] = players
  assert.deepEqual(lamps(), [seat(p), seat(q)])
  p.kickHeld = true
  assert.deepEqual(lamps(), ['#833a34', seat(q)])
  q.springs = 0
  assert.deepEqual(lamps(), ['#833a34', '#833a34'])
  p.kickHeld = false
  players.pop()
  assert.deepEqual(lamps(), [mint, mint])
})

test('The bell winds up at the launch wall and only snaps mint inside the live return window', () => {
  for (const dir of [1, -1]) {
    const x = dir > 0 ? 0 : 512
    const p = { hp: 7, x: x + dir * 90, y: 234, springs: 1, dashCD: 0 }
    const q = { signature: 'bells', dir, speed: 300, r: 15, x: x - dir * 15, low: true, edge: 189 }
    const h = { phrase: q, age: 0, delay: 1.68, wind: 0 }
    const cuff = () => {
      const colors = []
      guardianField({
        save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
        fillRect(u, v, w, height) {
          if (w === 7 && height === 2) colors.push(this.fillStyle)
        },
      }, { guardian: h, players: [p] }, 0)
      return colors.at(-1)
    }
    assert.equal(cuff(), gold)
    h.age = h.delay - 0.1
    assert.equal(cuff(), cream)
    assert.ok(!canRing(q, p))
    q.live = h.live = true
    q.x = x + dir * 30
    assert.ok(canRing(q, p))
    assert.equal(cuff(), mint)
    p.springs = 0
    assert.equal(cuff(), gold)
  }
})

test('Midas marks the actual blast edges from the first frame of a roll or a bounce', () => {
  for (const roll of [54, -54]) for (const lift of [0, 80]) {
    const start = roll > 0 ? 222 : 290, center = start + roll
    const q = { signature: 'mint', start, roll, lift, r: 110, grab: 22, x: start, y: 223 }
    if (lift) q.landing = center
    const h = { phrase: q, delay: 1.14, live: false }
    const g = { guardian: h, players: [] }
    for (const wind of [0, 0.25, 0.5, 0.75, 1]) {
      h.age = h.delay * (h.wind = wind)
      windSpecial(g, {}, h, [], {})
      const marks = []
      guardianField({
        save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
        fillRect(x, y, w, height) {
          if (y <= 223 && y + height > 223) marks.push(x, x + w - 1)
        },
      }, g, 0)
      assert.ok(Math.abs(Math.min(...marks) - (center - q.r)) <= 4)
      assert.ok(Math.abs(Math.max(...marks) - (center + q.r)) <= 4)
    }
    // A pilot on the destination side could previously stand outside
    // the drawn circle at launch and still be hit when the gold stopped.
    const crew = [345, 130].map((x, id) => ({ id, x: roll > 0 ? x : 512 - x, y: 234 }))
    const hits = []
    playSpecial(g, {}, h, crew, { hurt(g, p) { hits.push(p.id) } })
    assert.deepEqual(hits, [0])
  }
})

test('Midas saves the bright gold for loot and takes the fuse away on contact', () => {
  const p = { x: 181, y: 234, id: 0, hp: 7 }
  const q = { signature: 'mint', x: 201, y: 223, r: 93, grab: 22 }
  const h = { wind: 0.25, delay: 1.68, age: 0.42, live: false, zones: [] }
  const g = { players: [p], scrap: 0, guardian: h }
  const pixel = (x, y) => {
    let ink
    guardianField({
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
      fillRect(X, Y, w, height) {
        if (x >= X && x < X + w && y >= Y && y < Y + height) ink = this.fillStyle
      },
    }, g, 0)
    return ink
  }
  h.zones = [{ type: 'rain', x: 201, y: 29, r: 12 }]
  assert.equal(pixel(201, 38), cream)
  h.zones = []
  h.phrase = q
  assert.equal(pixel(211, 234), gold)
  const a = { burst() {}, sound() {} }
  windSpecial(g, {}, h, [p], a)
  assert.ok(!q.returned)
  p.x += 2
  windSpecial(g, {}, h, [p], a)
  assert.ok(q.returned)
  assert.equal(g.scrap, 3)
  h.progress = 0
  const bounds = []
  guardianField({
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    fillRect(x, y, w) { bounds.push(x, x + w) },
  }, g, 0)
  assert.ok(Math.max(...bounds) - Math.min(...bounds) < 30)
})

// Sample the four existing bracket tips after the full field pass.
// Step one pixel inside the rim so the live strike line cannot fool us.
function corners(g) {
  const points = []
  for (const s of g.guardian.phrase.slots)
    for (const y of [s.top, s.bottom])
      for (const side of [-1, 1])
        points.push({
          x: Math.round(s.x + (y - 160) * s.slope + side * (s.half - 10)),
          y: y === s.top ? y + 1 : y - 1,
        })
  guardianField({
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    moveTo() {}, lineTo() {}, closePath() {},
    fillRect(x, y, w, h) {
      for (const p of points)
        if (x <= p.x && p.x < x + w && y <= p.y && p.y < y + h) p.color = this.fillStyle
    },
  }, g, 0)
  return points.map(p => p.color)
}

test('A slanted opening lights at its exact edges and follows the moving cut', () => {
  const s = { ...slot(0, 200), slope: 0.4, bottom: 185 }
  const p = { id: 0, hp: 2, x: 250, y: 185 }
  const g = {
    siding: { id: 'loom' }, players: [p],
    guardian: { wind: 0.8, phrase: { slots: [s], shared: true } },
  }
  assert.deepEqual(corners(g), Array(4).fill(lit))
  p.y++
  assert.deepEqual(corners(g), Array(4).fill(mint))
  p.y--
  Object.assign(g.guardian, { live: true, progress: 0.5 })
  s.x--
  assert.deepEqual(corners(g), Array(4).fill(mint))
  p.x--
  assert.deepEqual(corners(g), Array(4).fill(lit))
})

test('Only eligible pilots light the opening, including after a knockout and a rescue', () => {
  const slots = [slot(1, 120), slot(0, 390)]
  const p = { id: 0, hp: 2, x: 120, y: 220 }
  const q = { id: 1, hp: 2, x: 390, y: 220 }
  const g = {
    siding: { id: 'bells' }, players: [p, q],
    guardian: { wind: 0.4, phrase: { slots } },
  }
  const check = (left, right) =>
    assert.deepEqual(corners(g), [...Array(4).fill(left), ...Array(4).fill(right)])
  check(gold, mint)
  q.hp = 0
  check(lit, mint)
  g.guardian.phrase.shared = true
  q.hp = 2
  check(lit, lit)
  p.x = q.x
  check(cream, lit)
})
