import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, home, midbosses } from '../catalog.js'
import { start, stage, complete, rebuildHP } from '../run.js'

const card = (job) => ({ job, scene: home[job] ?? 0, mod: 'normal' })
const hp = (g) => g.players.map((p) => p.hp)

function ride(job, opts = {}) {
  const { totalLegs = 24, level = totalLegs === 10 ? 7 : 12, solo, challenge, rule, practice } = opts
  const g = start(88806, solo ? ['rivet'] : ['rivet', 'rivet'], fresh(), challenge, false, {
    totalLegs,
    rule,
  })
  if (practice) g.practice = true
  g.level = level - 1
  stage(g, card(job))
  return g
}

test('Each rival pays eight hearts per pilot on top of the ordinary repair on both routes', () => {
  for (const totalLegs of [10, 24]) {
    for (const rival of midbosses) {
      const g = ride(rival, { totalLegs })
      const [a, b] = g.players
      // Leave enough room to see the exact bonus and the emergency heart.
      a.max = b.max = 15
      a.hp = 5
      b.hp = 3
      a.shield = 6
      stage(g, card('tower'))
      assert.deepEqual(hp(g), [13, 12], rival)
      assert.equal(a.shield, 6)
      // A second ordinary leg still gets the usual shared repair only.
      a.hp = 3
      b.hp = 5
      stage(g, card('locks'))
      assert.deepEqual(hp(g), [4, 5], rival)
    }
  }
})

test('The draft keeps earned health. Boarding repairs a fallen pilot and respects each maximum', () => {
  const g = ride('baron', { level: 6 })
  const [a, b] = g.players
  a.hp = 0
  b.hp = 3
  b.max = 10
  complete(g)
  assert.equal(g.mode, 'draft')
  assert.deepEqual(hp(g), [0, 3])
  stage(g, card('locks'))
  assert.deepEqual(hp(g), [7, 10])
})

test('A bonus rival can pay the repair but a boss destination never collects it', () => {
  const g = ride('marshal', { level: 9 })
  for (const p of g.players) p.hp = 2
  stage(g, card('locks'))
  assert.deepEqual(hp(g), [7, 7])
  for (const job of ['twins', 'boss', 'ghost']) {
    const pair = ride('queen')
    for (const p of pair.players) p.hp = 2
    stage(pair, card(job))
    assert.deepEqual(hp(pair), [3, 3], job)
  }
})

test('Overtime Express offers a one-heart repair after a co-op rival on a regular ticket', () => {
  const g = ride('digger', { challenge: true, totalLegs: 10, level: 4 })
  complete(g)
  for (const p of g.players) p.hp = 2
  assert.equal(rebuildHP(g, 'queen'), 0)
  assert.equal(rebuildHP(g, 'locks'), 1)
  stage(g, card('locks'))
  assert.deepEqual(hp(g), [3, 3])
  assert.equal(rebuildHP(g, 'locks'), 0)
})

test('Solo, Main Line Overtime, practice and alternate rules keep their normal repairs', () => {
  for (const [options, expected] of [
    [{ solo: true }, [3]],
    [{ challenge: true }, [2, 2]],
    [{ practice: true }, [3, 2]],
    [{ rule: 1 }, [3, 2]],
    [{ rule: 2 }, [2, 2]],
    [{ rule: 3 }, [3, 2]],
  ]) {
    const g = ride('digger', options)
    for (const p of g.players) p.hp = 2
    stage(g, card('locks'))
    assert.deepEqual(hp(g), expected, JSON.stringify(options))
  }
})
