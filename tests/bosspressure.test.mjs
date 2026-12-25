import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { damage, step } from '../sim.js'
import { fresh, home, midbosses, blank } from '../catalog.js'
import { stepBoss } from '../boss-ai.js'
import { columns } from '../boss-pressure.js'

function fight(job, crew = 2, level = 18, totalLegs = 24) {
  const g = start(165535, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs })
  g.level = level - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  return g
}
function wait(g, seconds) {
  const end = g.clock + seconds - 0.001
  for (let n = 0; g.clock < end; n++) {
    assert.ok(n < 600)
    step(
      g,
      g.players.map(() => blank()),
    )
  }
}
test('Later midbosses open with their own locked tells, including leg seven of Express', () => {
  const open = {
    baron: 'airdrop',
    twins: 'wind',
    marshal: 'sight',
    kraken: 'bubbles',
    queen: 'sow',
    oracle: 'dial',
    digger: 'rev',
  }
  const attack = {
    baron: 'lineup',
    twins: 'carve',
    marshal: 'kickback',
    kraken: 'harpoons',
    queen: 'sow',
    oracle: 'hands',
    digger: 'charge',
  }
  for (const job of midbosses) {
    const intro = fight(job, 1, 6)
    wait(intro, 0.25)
    assert.equal(intro.foes[0].mode, 'idle')
    for (const [n, len] of [
      [18, 24],
      [7, 10],
    ]) {
      const g = fight(job, 2, n, len),
        e = g.foes[0]
      wait(g, 0.02)
      assert.equal(e.mode, open[job], job)
      assert.equal(g.hitsTaken, 0)
      if (job === 'queen') assert.ok(g.fx.some((f) => f.hive))
      // Heavy opening damage must not restart a warning or skip its release.
      damage(g, e, e.max * 0.6, g.players[0])
      wait(g, 0.44)
      assert.equal(e.mode, open[job], job)
      assert.equal(g.hitsTaken, 0)
      wait(g, 0.35)
      assert.equal(e.mode, attack[job], job)
      if (job === 'queen') assert.equal(g.enemy.length, 1)
    }
  }
})
test('Marked columns cover separated pilots, merge stacks and never pinch a gap shut', () => {
  const g = fight('kraken'),
    [p, q] = g.players
  p.x = 90
  for (let x = 16; x <= 496; x++) {
    q.x = x
    const lanes = columns(g, p, 104)
    assert.ok(lanes.includes(90))
    if (Math.abs(x - 90) >= 74) assert.ok(lanes.includes(x))
    for (let i = 1; i < lanes.length; i++) assert.ok(lanes[i] - lanes[i - 1] >= 74)
  }
})
test('Old Ironsides vents leave a clear corridor to every brake, even at maximum swing', () => {
  for (const origin of midbosses) {
    const g = fight('boss', 2, 24),
      e = g.foes[0]
    g.firstBoss = g.secondBoss = origin
    for (const phase of [1, 2]) {
      for (const [i, p] of g.players.entries()) {
        p.x = 28 + i * 452
        p.y = 234
        p.vx = p.vy = 0
      }
      damage(g, e, 1e6, g.players[0])
      // The corridor applies to the vent volleys after the locomotive returns.
      for (const p of g.players) p.inv = 12
      wait(g, phase === 1 ? 4.31 : 5.4)
      assert.ok(!e.duel)
      const { jets, anchor } = g.brake
      const swing = { queen: 76, oracle: 104, twins: 57 }[origin] || 0
      assert.ok(jets.length)
      assert.ok(jets.every((x) => Math.abs(x - anchor) >= swing + 45))
      assert.equal(g.fx.filter((f) => f.ventWarning).length, jets.length)
      assert.equal(g.enemy.length, 0)
      for (const p of g.players) p.x = anchor
      wait(g, 0.74)
      assert.ok(g.enemy.some((b) => b.vy < 0 && jets.includes(b.x)))
      const [p, q] = g.players
      if (g.brake.twin) {
        assert.ok(jets.every((x) => Math.abs(x - g.brake.twin.x) >= 45))
        q.x = g.brake.twin.x
        q.y = g.brake.twin.y
        q.vx = q.vy = 0
      }
      p.x = g.brake.x
      p.y = g.brake.y
      wait(g, 0.06)
      assert.equal(g.brake, null)
      assert.equal(g.enemy.length, 0)
      assert.ok(!g.fx.some((f) => f.ventWarning))
    }
  }
})
test('Lantern reflections stay at the original two heights and end with the last lamp', () => {
  const g = fight('ghost', 2, 24),
    [p, q] = g.players,
    e = g.foes[0]
  p.inv = q.inv = 10
  damage(g, e, 1e6, p)
  wait(g, 3.98)
  assert.ok(e.duel)
  assert.equal(g.enemy.length, 0)
  q.y = 91
  q.vy = 0
  wait(g, 0.02)
  const row = e.reflections[1]
  assert.ok(Math.abs(row - 91) < 1)
  assert.deepEqual(e.reflections, [234, row])
  assert.equal(g.fx.filter((f) => f.reflection).length, 2)
  wait(g, 0.61)
  assert.equal(g.enemy.length, 0)
  wait(g, 0.2)
  assert.equal(g.enemy.length, 4)
  assert.deepEqual(new Set(g.enemy.map((b) => b.y)), new Set([234, row]))
  for (const lamp of g.foes.filter((f) => f.lamp)) damage(g, lamp, 1e6, p)
  wait(g, 0.06)
  assert.ok(!e.shroud)
  assert.equal(g.enemy.length, 0)
  assert.ok(!g.fx.some((f) => f.reflection))
})
test('Racing a vent release to the brake cancels the whole volley', () => {
  const g = fight('boss', 1, 24),
    p = g.players[0],
    e = g.foes[0]
  damage(g, e, 1e6, p)
  p.inv = 9
  wait(g, 4.47)
  assert.ok(g.fx.some((f) => f.ventWarning))
  p.x = g.brake.x
  p.y = g.brake.y
  wait(g, 0.01)
  assert.equal(g.brake, null)
  assert.ok(!g.fx.some((f) => f.ventWarning))
  wait(g, 0.64)
  assert.equal(g.enemy.length, 0)
})
test('The engine cannot ram a pilot beyond its warning, even on the last rush', () => {
  const g = fight('boss', 2, 24),
    [p, q] = g.players,
    e = g.foes[0],
    warn = [],
    hurt = []
  const effects = {
    shot: () => {},
    warn: (_, x, y, x2, y2) => warn.push({ x, y, x2, y2 }),
    hurt: (_, pilot) => hurt.push(pilot.id),
  }
  Object.assign(e, {
    mode: 'idle',
    cd: 0,
    round: 5,
    hp: e.max * 0.24,
    phase: 2,
    cued: true,
    callIn: 9,
    time: 0,
  })
  stepBoss(g, e, p, 1 / 60, effects)
  assert.equal(warn.length, 2)
  const top = warn[0]
  assert.equal(top.y, top.y2)
  assert.ok(top.x > e.x && top.x2 < e.end)
  p.y = top.y - 1
  q.y = top.y + 1
  p.x = q.x = top.x2 + 2
  for (let i = 0; i < 120 && e.mode !== 'stuck'; i++) stepBoss(g, e, p, 1 / 60, effects)
  assert.equal(e.mode, 'stuck')
  assert.deepEqual(new Set(hurt), new Set([q.id]))
})
