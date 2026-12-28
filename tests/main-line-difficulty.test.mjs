import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { api } from '../sim.js'
import { bossRecovery, difficulties } from '../difficulty.js'
import { rivalAct } from '../rival-act.js'
import { exchange } from '../showdown.js'
import { advanceFinale } from '../finale.js'
import { bellTick } from '../parallax.js'

function arena(job, level, difficulty, seats, loop = 0) {
  const g = start(563452, ['rivet', 'scatter'].slice(0, seats), fresh(), false, false,
    { difficulty, totalLegs: 24 })
  g.level = level - 1
  g.loop = loop
  if (loop) g.pursuers = []
  stage(g, { job, scene: home[job] ?? 6, mod: 'normal' })
  g.time = g.clock = 2
  const e = g.foes.find(b => b.boss)
  if (level < 24) {
    e.hp = Math.ceil(e.max * 0.45)
    for (const p of g.players) p.x = p.id ? 408 : 104
    exchange(g, api, assert.fail, rivalAct)
  }
  return { g, e, s: g.show }
}

test('Main Line staggers the full patterns without changing the crew size or tier', () => {
  for (const [job, level, seats, rounds] of [
    ['kraken', 6, 1, [3, 2, 0]],
    ['marshal', 18, 1, [3, 2, 0]],
    ['oracle', 6, 2, [4, 4, 3]],
    ['queen', 12, 2, [3, 3, 2]],
    ['digger', 18, 2, [4, 4, 3]],
    ['twins', 12, 2, [3, 2, 2]],
  ]) {
    for (let tier = 1; tier <= 3; tier++) {
      const { g, e, s } = arena(job, level, tier, seats)
      for (let i = 0; i <= rounds[tier - 1]; i++) {
        s.index = i
        rivalAct.start(g, s, e, api)
        assert.equal(!!s.normal, i < rounds[tier - 1])
        assert.equal(g.difficulty, tier)
        const pace = seats === 2 && tier === 1 && !s.normal ? 2 : tier
        assert.equal(s.scale, 1 + 0.08 * pace)
        assert.equal(bossRecovery(g), difficulties[pace].recovery)
      }
    }
  }
})

test('A down during Rally never moves a tide or cancels the protection from an earlier hit', () => {
  const { g, s, e } = arena('kraken', 12, 1, 2)
  const [p, q] = g.players
  for (let i = 0; i < 3; i++) {
    assert.equal(s.index, i)
    assert.equal(s.rally, i === 2)
    assert.equal(s.scale, 1.08)
    if (i === 2) {
      p.inv = 0
      api.hurt(g, p, 300)
      q.hp = 0
      assert.equal(s.tide.rise, 2.1 / 1.08)
    }
    s.tide.time = api.dt
    rivalAct.tick(g, s, e, api, assert.fail)
  }
  assert.equal(p.inv, 1.2)
  assert.equal(s.tide.rise, 2.1 / 1.16)
  assert.equal(bossRecovery(g), 1.03)
})

test('The Baron keeps both bombs but leaves the low rail clear during a double mine sweep', () => {
  for (const loop of [0, 1]) {
    const { g, e, s } = arena('baron', 18, 2, 2, loop)
    s.index = 3
    rivalAct.start(g, s, e, api)
    assert.equal(s.trio.bombs.length, 2)
    assert.equal(s.trio.mines.length, 2)
    assert.equal(s.trio.fragments.length, loop ? 2 : 0)
  }
})

test('Only a first-trip Normal crew picks up Hard timing at the second Main Line shield', () => {
  for (const seats of [1, 2]) for (const loop of [0, 1]) {
    for (const phase of [1, 2]) {
      const { g, e } = arena('ghost', 24, 1, seats, loop)
      e.phase = phase
      e.duel = {}
      advanceFinale(g, api)
      const tier = seats === 2 && !loop && phase === 2 ? 2 : 1
      assert.equal(e.prism.strike, bellTick(phase, tier))
      assert.equal(bossRecovery(g), difficulties[tier].recovery)
      g.finale.phase = 3
      assert.equal(bossRecovery(g), difficulties[1].recovery)
    }
  }
})
