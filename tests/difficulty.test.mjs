import test from 'node:test'
import assert from 'node:assert/strict'
import { model, playSpeed } from '../session.js'
import { fresh, bosses } from '../catalog.js'
import { start, stage, complete, addFoe } from '../run.js'
import { lateStop } from '../boss-pressure.js'
import { pace } from '../pursuit.js'
import { readyCrew } from '../boss-checkpoint.js'
import { difficulties, finishDifficulty, highestUnlocked } from '../difficulty.js'

test('The run clock stays at full speed for every tier, boss and crew size', () => {
  const a = model()
  a.screen = 'play'
  a.practiceSlow = true
  for (const difficulty of difficulties.keys())
    for (const seats of [1, 2]) {
      const g = a.g = start(78, Array(seats).fill('rail'), fresh(), false, false, { difficulty })
      for (const job of [...bosses, 'salvo']) {
        g.job = job
        assert.equal(playSpeed(a), 1)
        g.players[0].hp = 0
        assert.equal(playSpeed(a), 1)
        g.players[0].hp = 1
      }
      g.practice = true
      assert.equal(playSpeed(a), 0.5)
    }
})

test('Danger rises faster each tier on both routes, independently of the crew', () => {
  for (const totalLegs of [10, 24]) {
    const rideTicks = (totalLegs === 10 ? 21 : 32) * 60 * 8
    const values = difficulties.map((_, difficulty) => pace({ totalLegs, rideTicks, difficulty }))
    assert.deepEqual(values, [5, 6, 8, 9])
  }
})

test('Overtime keeps the first rival introduction and uses the same health as Hard', () => {
  for (const seats of [1, 2]) for (const totalLegs of [10, 24]) {
    const [hard, overtime] = [2, 3].map(difficulty =>
      start(42, Array(seats).fill('rivet'), fresh(), false, false, { totalLegs, difficulty }))
    for (const g of [hard, overtime]) {
      g.level = totalLegs === 10 ? 4 : 6
      g.mod = 'normal'
      assert.equal(lateStop(g), false)
      g.level = totalLegs === 10 ? 7 : 12
      assert.equal(lateStop(g), true)
    }
    for (const id of ['hound', 'lock', 'queen', 'boss', 'ghost']) {
      const hp = g => addFoe(g, id, 120, 120).max
      assert.ok(hp(hard) > 0)
      assert.equal(hp(overtime), hp(hard))
    }
  }
})

test('Overtime starts a regular leg with two hearts when wounded, except under Salvage', () => {
  for (const rule of [0, 2]) {
    const g = start(42, ['rail', 'rivet'], fresh(), false, false, { difficulty: 3, rule })
    g.players[0].hp = 0
    g.players[1].hp = 4
    stage(g, { job: 'locks', scene: 0, mod: 'normal' })
    assert.deepEqual(g.players.map(p => p.hp), [rule === 2 ? 1 : 2, 4])
  }
})

test('Boss arrival minimums step down by one heart through Hard. Overtime uses the ordinary stage floor', () => {
  for (const difficulty of difficulties.keys()) {
    const g = start(78, ['rail', 'rivet'], fresh(), false, false, { difficulty })
    g.players[0].hp = 1
    g.players[1].hp = 0
    readyCrew(g)
    assert.deepEqual(g.players.map(p => p.hp), [[5, 5], [4, 4], [3, 3], [1, 0]][difficulty])
  }
})

test('A practice finish, mid-run clear, invalid tier or higher out-of-sequence win cannot grant a difficulty', () => {
  const g = start(42, ['rail'], fresh(), false, false, { difficulty: 0 })
  complete(g)
  assert.equal(highestUnlocked(g.profile), 0)
  g.level = g.totalLegs
  g.practice = true
  complete(g)
  assert.equal(highestUnlocked(g.profile), 0)
  g.practice = false
  for (const difficulty of [1, 2, 3, 4, '0', null, -1, NaN]) {
    finishDifficulty({ ...g, difficulty })
    assert.equal(highestUnlocked(g.profile), 0)
  }
})
