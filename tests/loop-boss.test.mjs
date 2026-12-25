import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, home } from '../catalog.js'
import { stage } from '../run.js'
import { api, step } from '../sim.js'
import { kickLoopBoss, loopCue, stepLoopBoss, wingPoint } from '../loop-boss.js'
import { loopField, drawLoopBoss } from '../loop-boss-art.js'
import { startReplay } from './tour-kit.js'
import { loopPilot } from './loop-pilot.mjs'

function arena(job, seats = 1, difficulty = 1, max = false, loop = 1) {
  const g = startReplay(
    3615627,
    ['rail', 'twin'].slice(0, seats),
    { difficulty, totalLegs: 24 },
    max,
  )
  g.loop = loop
  g.pursuers = []
  g.level = 17
  stage(g, { job, scene: home[job], mod: 'normal' })
  const e = g.foes[0],
    s = g.loopBoss
  assert.equal(s.kind, job)
  assert.equal(e.kind, job)
  return { g, e, s, p: g.players[0] }
}
function advance(g, stop, control = () => blank(), limit = 400) {
  for (let i = 0; i < limit && !stop(); i++) {
    step(
      g,
      g.players.map((p) => control(g, p, i)),
    )
    g.sounds.length = 0
  }
  assert.ok(stop(), g.job + ' never reached ' + String(stop))
}

test('A max loadout can finish every lock through normal input, without a cold volley removing two', () => {
  for (const job of ['kestrel', 'kiln'])
    for (const seats of [1, 2]) {
      const { g, e, s, p } = arena(job, seats, 2, true, 3)
      e.ice = 300
      api.damage(g, e, e.max * 50, p, 'shot')
      assert.equal(e.stored, e.max)
      assert.equal(e.hp, e.max)
      let current = 6
      const patterns = new Set()
      let seen = 0
      const c = {
        fillRect(...args) {
          assert.ok(args.every(Number.isFinite))
          seen++
        },
      }
      for (let i = 0; i < 3200 && !s.finished; i++) {
        patterns.add(s.move)
        if (i % 13 === 0) {
          const snapshot = JSON.stringify(s)
          loopField(c, g)
          drawLoopBoss(c, g, e)
          assert.equal(JSON.stringify(s), snapshot)
          assert.ok(loopCue(g).length <= 55)
        }
        step(
          g,
          g.players.map((p) => loopPilot(g, p, i)),
        )
        g.sounds.length = 0
        assert.ok(s.seals === current || s.seals === current - 1)
        assert.equal(e.hp, Math.ceil((e.max * s.seals) / 6))
        current = s.seals
      }
      assert.ok(seen > 16000)
      assert.equal(patterns.size, 3)
      assert.ok(s.finished && e.hp === 0 && g.finish)
      assert.ok(s.age > 18 && s.age < 36)
      assert.ok(s.parries >= 3)
    }
})

test('Holding fire with a max co-op build cannot collect all six counters', () => {
  for (const job of ['kestrel', 'kiln']) {
    const { g, e, s } = arena(job, 2, 1, true)
    for (let i = 0; i < 2400 && g.mode === 'play'; i++)
      step(
        g,
        g.players.map(() => ({ ...blank(), fire: true })),
      )
    assert.ok(s.turn >= 5 || g.mode === 'dead')
    assert.ok(e.hp > 0)
    assert.ok(s.misses > 0)
  }
})
test('The claw commits its actual path. Two simultaneous returns spend one spring and mend one crack', () => {
  const { g, e, s, p } = arena('kestrel', 2)
  const q = g.players[1]
  p.x = q.x = 130
  advance(g, () => s.locked)
  const claw = s.targets[0]
  assert.equal(s.targets.length, 1)
  const aim = claw.to
  p.x = q.x = 365
  advance(g, () => claw.live)
  assert.equal(claw.to, aim)
  const point = wingPoint(claw, (s.t - claw.start) / claw.duration)
  assert.equal(claw.x, point.x)
  assert.equal(claw.y, point.y)
  for (const pilot of g.players)
    Object.assign(pilot, { x: point.x, y: point.y + 35, springs: 2, dashCD: 0, cracks: 2 })
  step(
    g,
    g.players.map(() => ({ ...blank(), kick: true })),
  )
  assert.equal(s.parries, 1)
  assert.equal(p.springs + q.springs, 3)
  assert.equal(p.cracks + q.cracks, 3)
  assert.equal(e.hp, e.max)
})
test('Hot metal rejects a kick. Landing on the cooled block returns it without a spring', () => {
  const { g, e, s, p } = arena('kiln')
  advance(g, () => s.t > s.land + 0.12)
  const q = s.targets[0]
  Object.assign(p, { x: q.x, y: q.y, springs: 1, dashCD: 0 })
  assert.equal(kickLoopBoss(g, p, api), false)
  assert.equal(p.springs, 1)
  p.y = 70
  for (let i = 0; i < 100 && s.t < s.cool; i++) stepLoopBoss(g, e, api)
  Object.assign(p, { x: q.x, y: q.y - 33, vy: 122, ground: false, springs: 0 })
  stepLoopBoss(g, e, api)
  assert.equal(s.parries, 1)
  assert.ok(p.vy < 0 && q.sent != null)
  assert.equal(p.springs, 0)
})

test('Overtime follow-ups offer a fresh warning. They never silently retarget a moving pilot', () => {
  for (const job of ['kestrel', 'kiln']) {
    const { g, e, s, p } = arena(job, 2, 3, true, 3)
    advance(g, () => s.phase && s.locked, loopPilot, 1600)
    advance(g, () => s.hazards.length > 0, loopPilot, 160)
    const hazard = s.hazards[0]
    const x = hazard.x,
      y = hazard.y
    assert.ok((hazard.due - s.t) / s.speed >= 0.9)
    p.x = p.x < 256 ? 448 : 64
    for (let i = 0; i < 140 && s.t + s.speed * api.dt < hazard.due; i++) {
      stepLoopBoss(g, e, api)
      assert.equal(hazard.x, x)
      assert.equal(hazard.y, y)
      assert.ok(!hazard.spent && !hazard.live)
    }
    stepLoopBoss(g, e, api)
    assert.ok(hazard.spent || hazard.live)
  }
})
test('An unattended mould is recast with no damage paid out. Checkpoints keep identical warnings', () => {
  const { g, e, s, p } = arena('kiln', 1, 3)
  p.inv = 20
  api.damage(g, e, e.hp, p)
  advance(g, () => s.turn === 1)
  assert.equal(e.stored, e.max)
  assert.equal(e.hp, e.max)
  assert.equal(s.misses, 1)
  advance(g, () => s.locked)
  const b = JSON.parse(JSON.stringify(g))
  for (let i = 0; i < 150; i++) {
    stepLoopBoss(g, e, api)
    stepLoopBoss(b, b.foes[0], api)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(g.loopBoss)), JSON.parse(JSON.stringify(b.loopBoss)))
})
