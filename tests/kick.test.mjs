import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe, fit } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { step, damage, dt, recovery, validMark } from '../sim.js'

const refill = Math.round(recovery / dt)
const press = { kick: true, angle: -Math.PI / 2 }
function range(crew = 1) {
  const g = start(941, Array(crew).fill('rivet'), fresh())
  for (const k of ['foes', 'tiles', 'drops', 'traps', 'gates', 'track', 'gaps']) g[k] = []
  g.total = 0
  const [p, q] = g.players
  const advance = (count = 1, cmd = {}, other = {}) => {
    for (let i = 0; i < count; i++)
      step(g, [
        { ...blank(), ...cmd },
        { ...blank(), ...other },
      ])
  }
  return { g, p, q, advance }
}

test('dash and assisted kick share two charges and recover one at a time', () => {
  const { g, p, advance } = range()
  assert.equal(p.springs, 2)
  advance(1, press)
  assert.deepEqual([p.springs, g.spent, g.kicks], [1, 1, 0])
  advance(35)
  const e = addFoe(g, 'lock', p.x + 54, p.y)
  damage(g, e, 10, p)
  advance(1, { kick: true })
  assert.deepEqual([p.springs, g.spent, g.kicks], [0, 2, 1])
  assert.ok(p.chargeTime > 0, 'second spend preserves progress toward the first refill')
  // Count gameplay frames. Hit stop should not advance the charge timer.
  const frames = Math.round(p.chargeTime / dt)
  while (g.freeze > 0) advance()
  assert.equal(Math.round(p.chargeTime / dt), frames)
  advance(refill - frames - 1)
  assert.equal(p.springs, 0)
  advance()
  assert.deepEqual([p.springs, p.chargeTime], [1, 0])
  advance(refill - 1)
  assert.equal(p.springs, 1)
  advance(2 * refill)
  assert.deepEqual([p.springs, p.chargeTime], [2, 0])
})
test('holding the button through cooldown and a full recharge never repeats', () => {
  const { g, p, advance } = range()
  advance(2 * refill, press)
  assert.deepEqual([g.spent, p.springs], [1, 2])
  advance()
  advance(1, press)
  assert.deepEqual([g.spent, p.springs], [2, 1])
})
test('a held assisted kick cannot chain to a newly available target', () => {
  const { g, p, advance } = range()
  const first = addFoe(g, 'lock', 155, 222)
  damage(g, first, 1, p)
  advance(1, { kick: true })
  assert.equal(g.kicks, 1)
  advance(48, { kick: true })
  const next = addFoe(g, 'lock', p.x + 65, p.y)
  damage(g, next, 1, p)
  advance(12, { kick: true })
  assert.equal(p.target, next.uid)
  assert.equal(g.kicks, 1)
  advance()
  advance(1, { kick: true })
  assert.deepEqual([g.kicks, p.springs], [2, 0])
})
test('rapid alternating presses cannot spend a third charge or queue an empty kick', () => {
  const { g, p, advance } = range()
  for (let i = 0; i < refill - 2; i++) advance(1, i % 2 ? {} : press)
  assert.deepEqual([g.spent, p.springs, p.kickBuf], [2, 0, 0])
  assert.ok(p.dry > 0)
  advance(12, press)
  assert.deepEqual([g.spent, p.springs], [2, 1])
  advance()
  advance(1, press)
  assert.deepEqual([g.spent, p.springs], [3, 0])
})
test('early presses expire but a fresh tap right before cooldown ends is buffered once', () => {
  const { g, p, advance } = range()
  advance(1, press)
  advance(8)
  advance(1, press)
  assert.equal(p.kickBuf, 0)
  advance(18)
  assert.ok(p.dashCD > 0 && p.dashCD < 0.075)
  advance(1, press)
  assert.ok(p.kickBuf > 0)
  advance(8)
  assert.deepEqual([g.spent, p.springs, p.kickBuf], [2, 0, 0])
})
test('hit stop preserves a fresh tap but never repeats held input', () => {
  const { g, p, advance } = range()
  g.freeze = dt * 2.5
  advance(1, press)
  advance(2)
  assert.deepEqual([g.spent, p.springs], [0, 2])
  advance(1)
  assert.deepEqual([g.spent, p.springs], [1, 1])
  g.freeze = dt * 2.5
  advance(50, press)
  assert.equal(g.spent, 1)
})
test('jumping, sustained gun recoil, landing and kills never refill a spent charge', () => {
  const { g, p, advance } = range()
  advance(1, { kick: true, angle: 0 })
  advance(34)
  advance(1, { kick: true, angle: Math.PI })
  assert.equal(p.springs, 0)
  advance(1, { jump: true, hold: true, fire: true, down: true })
  advance(18, { hold: true, fire: true, down: true })
  assert.ok(p.shots >= 2 && !p.ground)
  const e = addFoe(g, 'hound', p.x + 50)
  damage(g, e, 1000, p, 'shot')
  advance(68, { fire: true, angle: -Math.PI / 2 })
  assert.ok(g.kills > 0 && p.ground)
  assert.equal(p.springs, 0)
  assert.equal(g.spent, 2)
})
test('a kick does not reset the shooting cooldown or stop a ready weapon', () => {
  const a = range(),
    b = range()
  for (let i = 0; i < 110; i++) {
    a.advance(1, { fire: true, kick: i === 4 || i === 42, angle: 0 })
    b.advance(1, { fire: true, angle: 0 })
    assert.equal(a.p.ready, b.p.ready)
    assert.equal(a.p.shots, b.p.shots)
  }
  assert.ok(a.p.shots > 5)
  assert.equal(a.g.spent, 2)
})
test('only an approaching round inside parry range speeds up recharge', () => {
  for (const [distance, vx, parry] of [
    [17, -140, true],
    [17, 140, false],
    [17, 0, false],
    [23, -140, false],
    [45, -140, false],
  ]) {
    const { g, p, advance } = range()
    g.enemy.push({ x: p.x + distance, y: p.y, vx, vy: 0, t: 0, r: 3 })
    advance(1, press)
    assert.equal(p.springs, 1)
    assert.equal(p.chargeTime > 0, parry)
    assert.equal(
      g.shots.some((b) => b.smart && b.d === 57),
      parry,
    )
    const frames = Math.ceil((recovery - p.chargeTime - 1e-6) / dt)
    if (parry) assert.ok(frames < refill - 40)
    else assert.equal(frames, refill)
    advance(frames - 1)
    assert.equal(p.springs, 1)
    advance()
    assert.equal(p.springs, 2)
  }
})
test('parrying a cluster awards one bonus and never an immediate refund', () => {
  const { g, p, advance } = range()
  advance(1, press)
  advance(refill - 8)
  for (let i = 0; i < 5; i++) g.enemy.push({ x: p.x + 12 + i, y: p.y, vx: -140, vy: 0, t: 0, r: 3 })
  advance(1, press)
  assert.equal(g.shots.filter((b) => b.d === 57).length, 1)
  assert.equal(p.springs, 0)
  assert.ok(p.chargeTime < recovery)
  advance()
  assert.equal(p.springs, 0)
})

test('a fresh mark needs a wounded or winding-up target, spawn warnings are immune', () => {
  const { g, p } = range()
  const e = addFoe(g, 'bull', 160)
  damage(g, e, 1, p)
  assert.ok(e.mark > 0 && !validMark(g, e))
  e.wind = 0.7
  assert.ok(validMark(g, e))
  e.wind = 0
  damage(g, e, e.max * 0.5, p)
  assert.ok(validMark(g, e))
  e.warn = 0.4
  assert.ok(!validMark(g, e))
  e.warn = 0
  e.mark = 0
  assert.ok(!validMark(g, e))
  damage(g, e, e.max, p)
  assert.ok(validMark(g, e))
})
test('surviving heavy targets cannot be kicked repeatedly or generate free wrecks', () => {
  const { g, p, advance } = range()
  fit(g, 'stun')
  const e = addFoe(g, 'bull', 149, 231, true)
  advance(1, { kick: true })
  assert.ok(e.hp > 0 && e.hp < e.max)
  assert.equal(g.kicks, 1)
  assert.equal(g.wrecks.length, 0)
  damage(g, e, 1, p)
  advance(43)
  assert.ok(!p.dashCD && e.kickHeat > 0)
  assert.ok(!validMark(g, e))
  assert.equal(p.target, 0)
  advance(1, { kick: true })
  assert.equal(g.kicks, 1)
  assert.equal(g.spent, 2)
})
test('a boss or lock needs both a new mark and full heat recovery', () => {
  for (const kind of ['lock', 'baron']) {
    const { g, p, advance } = range()
    const e = addFoe(g, kind, 168, 223)
    damage(g, e, 1, p)
    advance(1, { kick: true })
    assert.ok(e.hp > 0 && e.kickHeat > 1)
    assert.equal(e.mark, 0)
    damage(g, e, 1, p)
    assert.ok(!validMark(g, e))
    e.kickHeat = 0
    assert.ok(validMark(g, e))
    e.mark = 0
    assert.ok(!validMark(g, e))
  }
})
test('final boss brakes block assisted kicks even on a marked target', () => {
  const { g, p } = range()
  const boss = addFoe(g, 'boss', 192, 202)
  damage(g, boss, 2, p)
  assert.ok(validMark(g, boss))
  g.brake = { x: 80, y: 86 }
  assert.ok(!validMark(g, boss))
})
test('a launched wreck consumes a finite contact budget even in a dense group', () => {
  for (const pool of [false, true]) {
    const { g, p, advance } = range()
    if (pool) fit(g, 'pool')
    const source = addFoe(g, 'hound', 135, 234)
    damage(g, source, 24, p)
    const row = Array.from({ length: 7 }, (_, i) => addFoe(g, 'lock', 191 + i * 39, 234))
    advance(1, { kick: true, angle: 0 })
    assert.equal(g.wrecks.length, 1)
    const wreck = g.wrecks[0]
    assert.equal(wreck.contacts, pool ? 5 : 2)
    advance(65)
    assert.equal(row.filter((e) => e.hp < e.max).length, pool ? 5 : 2)
    assert.equal(wreck.contacts, 0)
    assert.equal(g.wrecks.length, 0)
    assert.equal(g.kicks, 1)
  }
})
test('co-op pilots recover separately and new stages start with both charges', () => {
  const { g, p, q, advance } = range(2)
  advance(1, press)
  advance(40)
  advance(1, press, press)
  assert.deepEqual([p.springs, q.springs, g.spent], [0, 1, 3])
  assert.ok(p.chargeTime > q.chargeTime)
  advance(refill - 40)
  assert.deepEqual([p.springs, q.springs], [1, 1])
  stage(g, { scene: 2, job: 'locks', mod: 'normal' })
  assert.equal(g.spent, 0)
  for (const pilot of g.players)
    assert.deepEqual([pilot.springs, pilot.chargeTime, pilot.kickBuf], [2, 0, 0])
})
