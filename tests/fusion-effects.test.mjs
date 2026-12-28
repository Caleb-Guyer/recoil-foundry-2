import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, home } from '../catalog.js'
import { start, stage, addFoe, complete, choose } from '../run.js'
import { api, step, shoot, move, projectiles, damage } from '../sim.js'
import { startGuardian } from '../guardians.js'

function range(m, gun = 'rivet') {
  const g = start(42, [gun], fresh(), false, false)
  Object.assign(g, { m, foes: [], enemy: [], drops: [], cargo: {}, cam: 0, left: 8, right: 504,
    arena: true, ceiling: 12, clock: 1 })
  const p = g.players[0]
  Object.assign(p, { x: 165, y: 144, ground: false, angle: 0, face: 1 })
  return { g, p }
}
function target(g, x, y = 144) {
  return Object.assign(addFoe(g, 'wasp', x, y), { warn: 0, hp: 10000, max: 10000, r: 13 })
}
function advance(g, n) {
  while (n-- > 0) {
    g.clock += api.dt
    projectiles(g)
  }
}
const saws = g => g.shots.filter(b => b.kind === 'saw' && !b.main)

test('Split rail needs two different victims on one projectile, even across banks', () => {
  for (const flak of [false, true]) {
    const { g, p } = range({ pierce: true, flak, bounce: true })
    const first = target(g, 464)
    shoot(g, p, 0)
    advance(g, 33)
    assert.equal(g.shots.find(b => b.main).through, 1)
    assert.equal(saws(g).length, 0)
    const second = target(g, 310)
    advance(g, 10)
    assert.equal(saws(g).length, flak ? 2 : 0)
    for (const s of saws(g)) {
      assert.ok(Math.abs(s.vx) < 0.01 && s.through > 0)
      assert.deepEqual(s.hits, [first.uid, second.uid])
    }
  }
})

test('Scatter, mirrored shots and echoes share a single split and cinder burst per trigger', () => {
  const { g, p } = range({ big: true, impact: true, pierce: true, flak: true, mirror: true,
    burst: true, echo: true }, 'scatter')
  target(g, 222)
  target(g, 283)
  const volley = {}
  shoot(g, p, 0, false, true, volley, true)
  shoot(g, p, 0, true, true, volley, true)
  advance(g, 15)
  assert.equal(saws(g).filter(b => !b.rearOf).length, 2)
  assert.equal(saws(g).filter(b => b.rearOf).length, 2)
  assert.equal(g.shots.filter(b => b.source === 'vent').length, 2)
})

test('Backdraft returns the rear saws only on fan volleys, with no extra recoil', () => {
  for (const mirror of [false, true]) {
    const { g, p } = range({ burst: true, mirror })
    shoot(g, p, 0)
    assert.equal(saws(g).length, 0)
    p.shots = 2
    shoot(g, p, 0)
    assert.equal(p.vx, -260)
    assert.equal(saws(g).length, mirror ? 2 : 0)
    assert.ok(saws(g).every(b => b.vx < 0))
    advance(g, 19)
    assert.equal(saws(g).length, mirror ? 2 : 0)
    assert.ok(saws(g).every(b => b.back && b.vx > 0))
  }
})

test('Gold bugs keeps three homing sparks and grants just one rebound with Pay dirt', () => {
  for (const cash of [false, true]) {
    const { g, p } = range({ cash, swarm: true })
    damage(g, target(g, 250, 16), 11000, p)
    assert.equal(g.shots.length, 3)
    assert.ok(g.shots.every(b => b.smart && !b.main && b.banks === Number(cash)))
    advance(g, 7)
    assert.equal(g.shots.find(b => b.vy > 0)?.banks, cash ? 0 : undefined)
    assert.ok(g.shots.every(b => b.smart))
  }
})

test('Fuse box sparks come only from a pilot mine, including during guardian and loop fights', () => {
  for (const id of ['regular', 'loom', 'kestrel', 'conductor']) {
    const g = start(42, ['rivet'], fresh())
    if (id === 'loom') {
      g.sidingPass = id
      complete(g)
      choose(g, 0, true)
      g.done = g.total
      startGuardian(g, api, addFoe)
    } else if (id !== 'regular') {
      Object.assign(g, { loop: 1, pursuers: [], level: id === 'kestrel' ? 17 : 23 })
      stage(g, { job: id, scene: home[id], mod: 'normal' })
    }
    const p = g.players[0]
    g.m = { mine: true, shock: true }
    g.blasts.push({ p, x: 184, y: 126, t: 0.001 }, { x: 363, y: 242, t: 0.001 })
    step(g, [blank()])
    assert.equal(g.shots.length, 8, id)
    assert.ok(g.shots.every(b => b.p === p && !b.main && b.x === 184))
    assert.equal(new Set(g.shots.map(b => b.hits)).size, 8)
  }
})

test('Cinder rain arcs off the first target and burns a different one', () => {
  for (const big of [false, true]) {
    const { g, p } = range({ big, impact: true })
    const first = target(g, 230)
    first.boss = true
    const other = target(g, 260, 105)
    shoot(g, p, 0)
    advance(g, 6)
    const sparks = g.shots.filter(b => b.source === 'vent')
    assert.equal(sparks.length, big ? 2 : 0)
    assert.ok(sparks.every(b => !b.main && b.gravity && b.vy < 0))
    advance(g, 20)
    assert.equal(!!other.burn, big)
    assert.equal(first.hp, first.max - (big ? 33.6 : 24))
    assert.ok(!first.burn)
  }
})

test('Rip saw comes back once per kicked wreck and cannot hit the victim a second time', () => {
  for (const thorns of [false, true]) {
    const { g, p } = range({ twin: true, thorns, pool: true })
    const mark = target(g, 194)
    mark.hp = 1
    mark.mark = 1
    const first = target(g, 252)
    target(g, 315)
    p.kickBuf = 0.08
    move(g, p, blank())
    assert.equal(g.wrecks.length, 2)
    advance(g, 6)
    assert.equal(saws(g).length, thorns ? 2 : 0)
    assert.ok(saws(g).every(b => b.vx < 0 && b.hits.includes(first.uid)))
    const hp = first.hp
    advance(g, 8)
    assert.equal(first.hp, hp)
    assert.equal(saws(g).length, thorns ? 2 : 0)
  }
})

test('a crowded field still reserves the last slots for primary shots', () => {
  const { g, p } = range({ mirror: true, burst: true, big: true, impact: true })
  for (let i = 0; i < 165; i++) api.round(g, p, 110, 81, 0, 21, 1)
  target(g, 195)
  shoot(g, p, 0, false, true)
  assert.ok(g.shots.some(b => b.main))
  advance(g, 3)
  assert.equal(g.shots.filter(b => !b.main).length, 165)
})

test('catching Backdraft redirects the return once and respects the trigger boss limit', () => {
  for (const catchIt of [false, true]) {
    const { g, p } = range({ burst: true, mirror: true })
    shoot(g, p, 0, false, true)
    g.shots = saws(g)
    advance(g, 20)
    const boss = target(g, 166, 199)
    boss.boss = true
    for (const b of g.shots) b.rearOf[boss.uid] = 1
    const upper = target(g, 186, 62)
    if (!catchIt) p.x = 370
    advance(g, 27)
    assert.equal(upper.hp < upper.max, catchIt)
    assert.equal(boss.hp, boss.max)
    assert.equal(g.shots.length, 2)
  }
})

test('a Split rail crosscut can bank once without hitting either pierced foe again', () => {
  const { g, p } = range({ pierce: true, flak: true })
  const one = target(g, 220)
  const two = target(g, 295)
  shoot(g, p, 0)
  advance(g, 11)
  g.shots = saws(g).filter(b => b.vy > 0)
  assert.equal(g.shots.length, 1)
  const rest = target(g, 412, 150)
  const health = [one.hp, two.hp]
  advance(g, 40)
  assert.equal(rest.hp, rest.max - 21)
  assert.deepEqual([one.hp, two.hp], health)
})

test('an entire Fuse box ring can arc across a gap just once per fresh target', () => {
  const { g, p } = range({ shock: true, mine: true })
  g.blasts.push({ p, x: 174, y: 120, t: 0.001 })
  step(g, [blank()])
  const middle = target(g, 270, 160)
  // Two neighboring sparks will come within arc distance of this foe.
  advance(g, 26)
  assert.equal(middle.hp, middle.max - 17)
  assert.ok(g.fx.some(f => f.type === 'ray'))
})

test('Cinder rain can fall on a foe entering the lane after the blast', () => {
  const { g, p } = range({ big: true, impact: true })
  target(g, 221)
  shoot(g, p, 0)
  advance(g, 16)
  const lower = target(g, 395, 182)
  advance(g, 38)
  assert.ok(lower.burn)
})
