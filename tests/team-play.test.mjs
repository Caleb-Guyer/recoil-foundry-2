import test from 'node:test'
import assert from 'node:assert/strict'
import { start, addFoe, stage } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { api, move, shoot, damage, step } from '../sim.js'
import { drawRipple } from '../clarity.js'
import { seat } from '../combat-ui.js'
import { moveToPartner } from '../pressure.js'

function room(two = true) {
  const g = start(396542, two ? ['scatter', 'rivet'] : ['scatter'], fresh(), false, true, {
    firstStops: true,
    difficulty: 0,
    cores: ['cr_saber', 'cr_wing'],
  })
  g.foes = []
  g.drops = []
  g.gates = []
  for (const p of g.players) p.coreCD = 4
  return g
}

test('Split the ordinary knockout ring and charge both cores once for a joint finish', () => {
  for (const id of [0, 1]) {
    const g = room(),
      a = g.players[id],
      b = g.players[1 - id]
    const finish = () => {
      const e = addFoe(g, 'hound', 205, 232)
      damage(g, e, 10, a, 'shot')
      damage(g, e, e.hp, b, 'shot')
      assert.equal(e.hp, 0)
    }
    finish()
    assert.deepEqual([g.teamFinishes, g.kills, a.kills, b.kills], [1, 1, 0, 1])
    assert.deepEqual([a.coreCD, b.coreCD], [3.4, 3.4])
    assert.equal(g.fx.filter((f) => f.type === 'ring').length, 1)
    const ring = g.fx.find((f) => f.type === 'ring')
    assert.ok(ring.paired)
    const colors = new Set()
    drawRipple(
      {
        fillRect() {
          colors.add(this.fillStyle)
        },
      },
      ring,
      18,
      2,
    )
    assert.deepEqual(colors, new Set(g.players.map(seat)))
    finish()
    assert.deepEqual([g.teamFinishes, a.coreCD, b.coreCD], [2, 3.4, 3.4])
    g.time += 1.25
    a.coreCD = 0.1
    finish()
    assert.equal(a.coreCD, 0)
    assert.equal(b.coreCD, 2.8)
    assert.equal(a.springs, 2)
  }
})

test('Finishing with two full cores leaves the next team recharge available', () => {
  const g = room(), [a, b] = g.players
  const finish = () => {
    const e = addFoe(g, 'hound', 205, 232)
    damage(g, e, 10, a, 'shot')
    damage(g, e, e.hp, b, 'shot')
  }
  a.coreCD = b.coreCD = 0
  finish()
  assert.equal(g.teamChargeAt, undefined)
  g.time += 0.2
  a.coreCD = 4
  finish()
  assert.deepEqual([g.teamFinishes, a.coreCD, b.coreCD], [2, 3.4, 0])
  assert.equal(g.teamChargeAt, g.time)
})

test('A partner can pass a hot wreck for a team play exactly once', () => {
  for (const setup of ['solo kill', 'same pilot', 'already paired']) {
    const g = room(),
      [a, b] = g.players
    const e = addFoe(g, 'hound', 152, 232)
    if (setup === 'already paired') damage(g, e, 10, b, 'shot')
    damage(g, e, e.hp, a, 'shot')
    g.clock = g.time = 1.25
    e.hot = 0.25
    const kicker = setup === 'same pilot' ? a : b
    kicker.kickBuf = 0.05
    move(g, kicker, { ...blank(), kick: true })
    assert.equal(g.wrecks.length, 1)
    assert.equal(g.kills, 1)
    assert.equal(g.teamFinishes || 0, setup === 'same pilot' ? 0 : 1)
    assert.equal(a.coreCD, setup === 'same pilot' ? 4 : 3.4)
  }
})

test('Solo hits, stale setups, objects and boss fights do not grant team charge', () => {
  for (const mode of ['solo', 'stale', 'object', 'boss', 'down']) {
    const g = room(mode !== 'solo'),
      [a, b = a] = g.players
    if (mode === 'boss') g.job = 'queen'
    const e = addFoe(g, mode === 'object' ? 'lock' : 'hound', 205, 232)
    damage(g, e, 10, a, 'shot')
    if (mode === 'stale') g.clock += 1
    if (mode === 'down') a.hp = 0
    damage(g, e, e.hp, b, 'shot')
    assert.ok(!g.teamFinishes)
    assert.equal(b.coreCD, 4)
  }
})

test('Buckshot groups its inner pair on regular cars, keeping the boss fan, recoil and range edges', () => {
  const volley = (two, boss, slug) => {
    const g = room(two),
      p = g.players[0]
    if (boss) g.job = 'queen'
    if (slug) g.m.wp_choke = 1
    shoot(g, p, 0)
    return {
      angles: g.shots.map((s) => Math.atan2(s.vy, s.vx)),
      total: g.shots.reduce((sum, s) => sum + s.d, 0),
      vx: p.vx,
      ready: p.ready,
    }
  }
  const single = volley(false),
    duo = volley(true)
  const boss = volley(false, true)
  assert.deepEqual(volley(true, true), boss)
  assert.ok(Math.abs(boss.angles[3] - 0.116) < 1e-9)
  assert.ok(Math.abs(single.angles[3] - 0.116 * 0.57) < 1e-9)
  assert.ok(Math.abs(duo.angles[3] - 0.116 * 0.36) < 1e-9)
  assert.deepEqual(volley(true, false, true), volley(false, false, true))
  assert.equal(duo.angles.length, 5)
  for (const i of [0, 2, 4]) {
    assert.equal(duo.angles[i], single.angles[i])
    assert.equal(single.angles[i], boss.angles[i])
  }
  assert.ok(duo.angles[3] > 0 && duo.angles[3] < single.angles[3])
  assert.equal(duo.angles[1], -duo.angles[3])
  for (const key of ['total', 'vx', 'ready']) assert.equal(duo[key], single[key])
})

test('Downed pilots can meet a partner, but cannot walk away mid-hold or demand a donated heart', () => {
  for (const id of [0, 1])
    for (const paid of [false, true]) {
      const g = room(),
        p = g.players[id],
        q = g.players[1 - id]
      p.hp = 0
      g.rescues = Number(paid)
      const dir = id ? -1 : 1
      p.x = 190 - 60 * dir
      q.x = 190 + 60 * dir
      const walk = (sign) =>
        step(
          g,
          g.players.map((t) => ({ ...blank(), move: t === p ? dir * sign : 0 })),
        )
      walk(-1)
      assert.equal(p.x, 190 - 60 * dir)
      for (let i = 0; i < 85; i++) walk(1)
      if (paid) {
        assert.equal(Math.abs(q.x - p.x), 38)
        assert.equal(p.revive, 0)
        assert.equal(q.hp, 7)
        q.x -= dir * 10
        walk(1)
      }
      assert.ok(p.revive > 0)
      const x = p.x
      while (!p.hp && g.clock < 4) walk(-1)
      assert.equal(p.x, x)
      assert.deepEqual([p.hp, q.hp], paid ? [1, 6] : [2, 7])
    }
})

test('A downed pilot cannot slide over a bridge gap or move during a boss attack', () => {
  const g = room(),
    [p, q] = g.players
  g.gaps = [{ x: 130, w: 170 }]
  p.hp = 0
  p.x = 90
  q.x = 340
  for (let i = 0; i < 200; i++) moveToPartner(g, p, q, 1, api.dt)
  assert.equal(p.x, 130)
  stage(g, { job: 'queen', scene: 0, mod: 'normal' })
  p.hp = 0
  p.x = 90
  q.x = 340
  for (let i = 0; i < 30; i++) step(g, [{ ...blank(), move: 1 }, blank()])
  assert.equal(p.x, 90)
})
