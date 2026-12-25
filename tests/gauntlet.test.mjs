import test from 'node:test'
import assert from 'node:assert/strict'
import { stage, start, fit } from '../run.js'
import { fresh, blank, home } from '../catalog.js'
import { step, damage } from '../sim.js'
import { control } from './campaign.mjs'
import { practiceFight } from '../practice.js'

const setup = (job, duo = false, totalLegs = 24) => {
  const g = start(88806, duo ? ['rail', 'rail'] : ['rail'], fresh(), false, false, { totalLegs })
  g.level = totalLegs - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  return g
}
test('Both engine health pools match the previous release in solo and co-op on both routes', () => {
  for (const [job, expected] of Object.entries({
    boss: [12860, 20318, 7069, 11169],
    ghost: [10431, 16481, 5734, 9060],
  })) {
    for (const [i, hp] of expected.entries()) {
      const g = setup(job, !!(i % 2), i < 2 ? 24 : 10)
      assert.equal(g.foes[0].hp, hp)
      assert.equal(g.foes[0].max, hp)
    }
  }
})
test('Loaded Rail spikes must survive both live counters and engage both halves before escape', () => {
  for (const job of ['boss', 'ghost']) {
    const g = practiceFight(job, true, 1),
      e = g.foes[0]
    // Isolate burst throughput. Damage and actual evasion are checked separately.
    for (const p of g.players) p.inv = 60
    const phases = new Set(),
      times = [0, 0, 0]
    let heart = false
    for (let i = 0; i < 3000 && !g.wreckAt; i++) {
      const before = g.clock
      step(
        g,
        g.players.map((p) => control(g, p, 'tech', i)),
      )
      const s = g.finale
      phases.add(s.phase)
      if (s.duel && !s.backfire) times[s.phase] += g.clock - before
      if (s.heart) heart = true
      if (s.duel || s.heart) assert.ok(e.hp > 0)
      if (!e.hp) assert.equal(s.phase, 3)
    }
    assert.deepEqual([...phases], [0, 1, 2, 3])
    assert.ok(times[1] >= 3.95 && times[2] >= 4.95)
    assert.ok(heart && e.heart.hp.every((x) => x === 0))
    assert.ok(g.wreckAt > 9 && g.finale.t < 0.02)
    assert.equal(g.enemy.length, 0)
    assert.equal(g.raidEvent, null)
  }
})
test('An interrupted escape never pays out a win, boss credit or night bonus', () => {
  for (const job of ['boss', 'ghost']) {
    const g = setup(job, true)
    for (const p of g.players) p.hp = 1
    g.foes[0].hp = 0
    g.drops = []
    for (let i = 0; i < 500 && g.mode === 'play'; i++) step(g, [blank(), blank()])
    assert.equal(g.mode, 'dead')
    assert.equal(g.profile.bosses, 0)
    assert.equal(g.profile.defeated?.[job] || 0, 0)
    assert.equal(g.profile.wins, 0)
    assert.equal(g.profile.nightWins, 0)
    assert.equal(g.profile.xp, 0)
    assert.equal(g.finish, 0)
    assert.equal(g.hitsTaken, 2)
    assert.equal(g.damageTaken, 2)
  }
})
test('Cowcatcher catches the entire escape hit. Later hits each cost two hearts', () => {
  for (const job of ['boss', 'ghost']) {
    const g = setup(job)
    fit(g, 'shield')
    const p = g.players[0]
    g.drops = []
    g.foes[0].hp = 0
    p.x = 15
    for (let i = 0; i < 220 && !p.shield; i++) step(g, [blank()])
    assert.ok(p.shield > 0)
    assert.equal(g.hitsTaken, 0)
    assert.equal(p.hp, 7)
    for (let i = 0; i < 145 && !g.hitsTaken; i++) step(g, [blank()])
    assert.equal(g.hitsTaken, 1)
    assert.equal(g.damageTaken, 2)
    assert.equal(p.hp, 5)
  }
})
test('The last escape discards the old warnings, active raid, banked shots and adds', () => {
  const g = setup('boss')
  const e = g.foes[0]
  g.raidEvent = { kind: 'marshal', t: 1.09, y: 234 }
  g.foes.push({ ...e, boss: false, object: true, kind: 'coil', uid: 99 })
  g.support = ['marshal']
  g.fx.push({ type: 'warn', life: 1 })
  g.enemy.push({ x: 330, y: 40, vx: 0, vy: 23, t: 0, r: 2 })
  g.blasts.push({ x: 70, y: 238, t: 0.02 })
  e.brakes = 2
  e.hp = 45
  damage(g, e, e.max, g.players[0])
  for (let i = 0; i < 30; i++) step(g, [blank()])
  assert.equal(g.foes.length, 1)
  assert.equal(g.hitsTaken, 0)
  assert.equal(g.enemy.length + g.blasts.length + g.support.length, 0)
  assert.equal(g.raidEvent, null)
  assert.equal(g.fx.filter((f) => f.type === 'warn').length, 0)
  assert.equal(g.finale.phase, 3)
})
