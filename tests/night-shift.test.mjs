import test from 'node:test'
import assert from 'node:assert/strict'
import { allBosses, fresh } from '../catalog.js'
import { addFoe, complete, extra, start } from '../run.js'
import { api, step } from '../sim.js'
import { extraCost } from '../signals.js'
import {
  drawNightShift,
  nightEvents,
  nightSky,
  startNightShift,
  tickNightShift,
} from '../night-shift.js'

const ids = Object.keys(nightEvents)

function ride(id) {
  const g = start(553817, ['rivet', 'rail'], fresh(), false, false)
  Object.assign(g, {
    loop: 1,
    pursuers: ['baron'],
    job: 'power',
    arena: true,
    total: 4,
    nextWave: 99,
    right: 504,
    width: 512,
    clock: 2,
    gates: [],
    foes: [],
    tiles: [],
    traps: [],
    drops: [],
    track: [],
    rivalStrike: null,
    approach: null,
    foremanId: null,
    nightDeck: id ? [id] : null,
  })
  if (id) startNightShift(g)
  return g
}
function tick(g, frames = 1) {
  for (let i = 0; i < frames; i++) {
    g.clock += api.dt
    tickNightShift(g, api)
  }
}

test('four unique incidents per deck, no back-to-back repeats or route RNG changes', () => {
  const g = ride()
  const stream = g.rng
  const shifts = []
  for (let i = 0; i < 18; i++) {
    g.incident = { id: 'pirates' }
    startNightShift(g)
    if (i % 3 === 2) {
      assert.equal(g.shift, null)
      assert.equal(g.incident.id, 'pirates')
    } else {
      assert.equal(g.incident, null)
      assert.notEqual(g.shift.id, shifts.at(-1))
      shifts.push(g.shift.id)
    }
  }
  assert.equal(shifts.length, 12)
  for (let i = 0; i < shifts.length; i += 4)
    assert.deepEqual(new Set(shifts.slice(i, i + 4)), new Set(ids))
  assert.equal(g.rng, stream)
})

test('outbound legs, scripted hazards, secret routes and every boss keep their own openings', () => {
  for (const override of [
    { loop: 0 },
    { practice: true },
    { siding: {} },
    { guardian: {} },
    { approach: {} },
    ...[...allBosses, 'pulse', 'duel', 'escape', 'salvo', 'bridge'].map((job) => ({ job })),
  ]) {
    const g = Object.assign(ride(), override, { incident: { id: 'star' } })
    startNightShift(g)
    assert.equal(g.shift, null)
    assert.equal(g.incident.id, 'star')
    assert.equal(g.nightAt, undefined)
  }
  const g = ride('relay')
  g.rivalStrike = {}
  tick(g, 150)
  assert.equal(g.shift.t, 0)
  g.rivalStrike = null
  g.right = 126
  tick(g)
  assert.equal(g.shift.t, 0)
  g.right = 504
  tick(g)
  assert.equal(g.toast, nightEvents.relay)
})

test('Ghost freight pays each of the three cars only once and recharges springs', () => {
  const g = ride('freight')
  const s = g.shift
  const rolls = g.freeRoll
  for (const [i, p] of g.players.entries()) {
    Object.assign(p, { x: 168, y: i ? 125 : 155, springs: 0 })
  }
  tick(g, 330)
  assert.equal(s.count, 3)
  assert.equal(g.scrap, 24)
  assert.equal(g.freeRoll, rolls + 1)
  assert.equal(g.shift, null)
  assert.ok(g.players.some((p) => p.springs > 0))
})

test('Mirror gate stays reachable at a locked door and cannot multiply its own shots', () => {
  const g = ride('mirror')
  g.right = 209
  tick(g)
  const gate = g.shift.x
  assert.ok(gate < g.right)
  const b = api.round(g, g.players[0], gate - 17, 173, Math.PI, 1210, 300, 'rail', { main: true })
  tick(g)
  assert.equal(g.shift.count, 1)
  assert.ok(b.mirrored)
  assert.equal(g.shots.length, 2)
  const shot = g.shots[1]
  assert.equal(shot.p, g.players[0])
  assert.equal(shot.source, 'glass')
  assert.equal(shot.d, 85)
  assert.ok(shot.smart && !shot.main)
  assert.ok(shot.x <= g.right)
  tick(g, 40)
  assert.equal(g.shift.count, 1)
  assert.equal(g.shots.length, 2)
})

test('Mirror gate awards the crew once even under a full projectile budget', () => {
  const g = ride('mirror')
  tick(g)
  g.shots = Array.from({ length: 300 }, () => ({ main: false }))
  for (let i = 0; i < 12; i++) {
    g.shots[0] = { p: g.players[i % 2], main: true, x: g.shift.x, y: 145, vx: 550, vy: 0, d: 99 }
    tick(g, 9)
  }
  assert.equal(g.shift.count, 12)
  assert.equal(g.scrap, 24)
  assert.equal(g.shots.length, 300)
})

test('Skyhook ignores an old cooldown and honors the visible lock when auto-kick pulls away', () => {
  const g = ride('vault')
  const p = g.players[0]
  tick(g)
  Object.assign(p, { x: g.shift.x, y: g.shift.y, ground: false, dashCD: 0.5 })
  tick(g)
  assert.ok(!g.freeSale)
  p.dashCD = 0
  const e = addFoe(g, 'wasp', p.x + 120, p.y)
  e.hp = 10
  e.mark = 1
  const lockX = g.shift.x
  step(g, [{ kick: true }])
  assert.equal(p.kicks, 1)
  assert.ok(p.x > lockX + 51)
  assert.equal(g.shift, null)
  assert.equal(g.freeSale, true)
  complete(g)
  assert.equal(g.mode, 'draft')
  assert.equal(extraCost(g), 0)
  const purse = g.scrap
  extra(g, 0)
  assert.equal(g.scrap, purse)
  assert.ok(g.bonus && extraCost(g) > 0)
})

test('Star relay switches to the next spark immediately and preserves a longer boost', () => {
  const g = ride('relay')
  g.line.union = true
  const rolls = g.freeRoll
  const [p, q] = g.players
  p.hp = q.hp = 3
  p.boost = 5.5
  tick(g)
  for (const pilot of [p, q, p]) {
    const { x, y } = g.shift
    Object.assign(pilot, { x, y })
    tick(g)
    if (g.shift) assert.notEqual(g.shift.x, x)
  }
  assert.equal(g.shift, null)
  assert.equal(p.boost, 5.5)
  assert.equal(q.boost, 3)
  assert.equal(g.freeRoll, rolls)
  assert.equal(g.scrap, 48)
  assert.equal(p.hp, 5)
  assert.equal(q.hp, 5)
})

test('each event expires cleanly when skipped, with finite art and valid canvas colors', () => {
  const colors = new Set()
  const c = {
    fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
      colors.add(this.fillStyle)
    },
  }
  for (const id of ids) {
    const g = ride(id)
    const rolls = g.freeRoll
    const hp = g.players.map((p) => p.hp)
    for (let i = 0; i < 425; i++) {
      tick(g)
      if (i % 15 === 0) {
        g.cam = i
        g.left = i + 8
        g.right = i + 504
        g.lift = i % 159
        nightSky(c, g, i % 2 === 0)
        drawNightShift(c, g)
      }
    }
    assert.equal(g.shift, null, id)
    assert.equal(g.freeRoll, rolls, id)
    assert.equal(g.scrap, 0, id)
    assert.ok(!g.freeSale, id)
    assert.deepEqual(
      g.players.map((p) => p.hp),
      hp,
    )
  }
  assert.ok(colors.size > 12)
  for (const color of colors) assert.match(color, /^#[a-f\d]{6}([a-f\d]{2})?$/i)
})
