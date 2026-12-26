import assert from 'node:assert/strict'
import test from 'node:test'
import { visualLoad, impactPass, quietSky, platformEdge } from '../clarity.js'
import { pilotTags, drawTags } from '../pilot-hud.js'
import { red, mint, cream } from '../ink.js'
import { cores } from '../cores.js'
import { charges, helmet } from '../instruments.js'
import { attackTimer, seat } from '../combat-ui.js'

function surface() {
  return {
    globalAlpha: 1,
    marks: [],
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h, this.globalAlpha].every(Number.isFinite))
      assert.ok(this.globalAlpha <= 1 && this.globalAlpha >= 0)
      this.marks.push({ x, y, w, h, tone: this.fillStyle, alpha: this.globalAlpha })
    },
  }
}

const player = (id) => ({
  id,
  x: id ? 360 : 140,
  y: 206,
  hp: 5,
  springs: 2,
  dashCD: 0,
  core: 'cr_wing',
  coreCD: 0,
})
const level = () => ({
  clock: 0,
  level: 20,
  lift: 0,
  players: [player(0), player(1)],
  shots: [],
  enemy: [],
  fx: [],
})
test('Load responds to on-screen fire, then decays smoothly. Repeat paints and hit stop cannot change it', () => {
  const g = level()
  g.shots = Array(220).fill({ x: 810, y: 140, kind: 'saw' })
  assert.equal(visualLoad(g, 0, 0), 0)
  g.clock = 1 / 60
  const v = visualLoad(g, 512, 0)
  assert.ok(v > 0 && v < 0.35)
  for (let i = 0; i < 10; i++) assert.equal(visualLoad(g, 512, 0), v)
  for (let i = 0; i < 28; i++) {
    g.clock += 1 / 60
    visualLoad(g, 512, 0)
  }
  const full = visualLoad(g, 512, 0)
  assert.ok(full > 0.99)
  g.clock += 1 / 60
  const release = visualLoad(g, 0, 0)
  assert.ok(release < full && release > 0.9)
  g.level++
  assert.equal(visualLoad(g, 0, 0), 0)
  assert.ok(visualLoad(g, 0, 0, true) > 0.6)
  const before = JSON.stringify(g)
  const c = surface()
  quietSky(c, full, true, false)
  platformEdge(c, 200, 130, 48, full)
  assert.equal(c.globalAlpha, 1)
  assert.equal(JSON.stringify(g), before)
})

test('Stacked bursts share a flash without dropping the second gun, red strikes or warning lines', () => {
  const f = (type, changes = {}) =>
    Object.freeze({ type, x: 92, y: 100, n: 8, dur: 0.34, life: 0.32, col: cream, ...changes })
  const g = level()
  g.fx = Object.freeze([
    ...Array(36).fill(f('burst')),
    f('burst', { x: 248 }),
    f('burst', { life: 0.12 }),
    f('ring'),
    f('ring', { n: 23 }),
    f('muzzle', { shooter: 0 }),
    f('muzzle', { shooter: 1 }),
    f('muzzle', { shooter: 0 }),
    f('warn', { col: red }),
    f('zip', { col: red }),
  ])
  const c = surface(),
    seen = []
  impactPass(c, Object.freeze(g), 0, 0, true, 1, (ctx, s, _, load, n) =>
    seen.push([s.type, ctx.globalAlpha, s.n, n]),
  )
  assert.equal(seen.filter(([t]) => t === 'burst').length, 3)
  assert.ok(seen.some(([t, , , n]) => t === 'burst' && n > 8))
  assert.equal(seen.filter(([t]) => t === 'muzzle').length, 2)
  assert.deepEqual(
    seen.filter(([t]) => t === 'ring').map((row) => row[2]),
    [23],
  )
  assert.deepEqual(
    seen.slice(-2).map((row) => row.slice(0, 2)),
    [
      ['warn', 1],
      ['zip', 1],
    ],
  )
  assert.equal(c.globalAlpha, 1)
  assert.ok(c.marks.some((m) => m.tone === cream))
})
test('Clear space over healthy pilots, small crossing markers with hysteresis and full rescue instructions', () => {
  const g = level()
  const read = () => pilotTags(g, null, null, 0, 10, true)
  assert.equal(read().length, 0)
  const [p, q] = g.players
  q.x = p.x + 30
  assert.ok(read().every((t) => t.width === 13 && t.slim))
  q.x = p.x + 36
  assert.equal(read().length, 2)
  q.x = p.x + 44
  assert.equal(read().length, 0)
  p.hp = 0
  p.revive = 0.25
  const tags = read()
  assert.equal(tags.length, 1)
  assert.equal(tags[0].label, 'REVIVE')
  assert.ok(!tags[0].slim)
  const c = surface()
  drawTags(c, g, tags)
  assert.ok(c.marks.some((m) => m.tone === mint))
  q.hp = 0
  assert.equal(read().length, 0)
})

test('Both local action markers stay readable when pilots stack along a wall or touch the ceiling', () => {
  const g = level()
  g.finale = { bound: true }
  for (const x of [8, 255, 504])
    for (const y of [32, 70, 164, 234]) {
      for (const p of g.players) Object.assign(p, { x, y })
      const tags = pilotTags(g, undefined, {}, 0, 10, true)
      assert.equal(tags.length, 2)
      assert.ok(tags.every((t) => t.label === 'SPLIT' && t.slim))
      const [a, b] = tags
      if (x === 255) assert.ok(a.left + a.width <= b.left || Math.abs(a.top - b.top) >= 19)
      else assert.ok(Math.abs(a.top - b.top) >= 19)
      for (const t of tags) assert.ok(Math.abs(t.left + (t.width >> 1) - x) <= 16)
      const c = surface()
      drawTags(c, g, tags)
      assert.ok(c.marks.every((m) => m.x >= 0 && m.x + m.w <= 512 && m.y >= 27 && m.y + m.h <= 261))
    }
})
test('Pilot instruments fit their corners for all dual cores with room for the arena between them', () => {
  for (const id of [0, 1]) {
    const x = id ? 380 : 0,
      p = player(id)
    for (const k of Object.keys(cores)) {
      const c = surface()
      Object.assign(p, {
        core: k,
        second: 'cr_turret',
        coreCD: 2,
        coreMax: 7,
        springs: 0,
        chargeTime: 0.45,
      })
      helmet(c, p, x + 4, 3)
      charges(c, p, x, false, 1)
      assert.ok(c.marks.some((m) => m.tone === seat(p)))
      assert.ok(
        c.marks.every((m) => m.x >= x && m.x + m.w <= x + 132 && m.y >= 0 && m.y + m.h <= 27),
      )
    }
  }
})

test('attack timing stays on the footer edge without a top banner or field label', () => {
  for (const t of [0, 0.25, 0.5, 1]) {
    const c = surface()
    attackTimer(c, t, mint)
    assert.ok(c.marks.every(m => m.x >= 108 && m.x + m.w <= 504 && m.y >= 259 && m.y + m.h <= 263))
    const fill = c.marks.find(m => m.tone === mint)
    assert.equal(fill?.w ?? 0, Math.round(394 * t))
  }
})
