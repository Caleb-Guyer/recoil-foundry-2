import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, guns } from '../catalog.js'
import { exportCareer, mergeCareer } from '../career.js'
import { collections, earned } from '../cosmetics.js'
import { start, complete, loopRide } from '../run.js'
import { act, choices, model, save, tick } from '../session.js'
import { outfit } from '../looks.js'

const store = new Map(), prefs = 'rf2.express.1'
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
})
test.beforeEach(() => store.clear())
function select(a, label, key = 'Enter') {
  const i = choices(a).indexOf(label)
  assert.ok(i >= 0, label)
  a.age = 1
  act(a, key, i)
}

function sets(profile) {
  const owned = earned(profile)
  return collections.find(v => v.weapons).items.filter(v => owned.has(v.key)).map(v => v.name)
}

for (const [totalLegs, difficulty] of [[10, 0], [24, 2], [10, 3], [24, 3]]) {
  test('Mythic milestones on ' + totalLegs + ' legs at tier ' + difficulty, () => {
    let a = model()
    a.prof.difficultyClears = difficulty
    a.screen = 'play'
    const guns = totalLegs === 10 ? ['rivet'] : ['rivet', 'twin']
    a.g = start(34973, guns, a.prof, false, false, { totalLegs, difficulty })
    assert.equal(loopRide(a.g), false)
    assert.deepEqual(sets(a.prof), [])
    // Advance just the encounter timer. Exercise real end screens, saves
    // and the Loop ticket, including an ordinary finale on the return trip.
    function finish(job) {
      Object.assign(a.g, { level: totalLegs, job, finish: 0.001 })
      tick(a)
      assert.equal(a.screen, 'over')
      assert.equal(a.g.mode, 'win')
    }
    finish('boss')
    const first = difficulty === 3 ? ['Seraph'] : []
    assert.deepEqual(sets(model().prof), first)
    select(a, 'Loop 1')
    assert.deepEqual(sets(model().prof), ['Paradox', ...first])
    a = model()
    select(a, 'Continue')
    assert.equal(a.g.loop, 1)
    assert.equal(a.g.difficulty, difficulty)
    finish(totalLegs === 10 ? 'ghost' : 'conductor')
    const result = ['Paradox', 'Wyrmfire', ...first]
    if (difficulty === 3) result.push('Ninefold')
    assert.deepEqual(sets(model().prof), result)
    assert.deepEqual(sets(mergeCareer(fresh(), exportCareer(a.prof))), result)
    assert.equal(a.prof.wins, 1)
    assert.ok(a.newRewards.includes('hat14'))
  })
}

test('separate wins never combine into an Overtime loop', () => {
  const loop = { ...fresh(), loopRank: 2, difficultyClears: 3, defeated: { conductor: 1 } }
  const clear = { ...fresh(), difficultyClears: 4 }
  for (const [a, b] of [[loop, clear], [clear, loop]]) {
    const combined = mergeCareer(a, exportCareer(b))
    assert.deepEqual(sets(combined), ['Paradox', 'Wyrmfire', 'Seraph'])
  }
  for (const loopRank of [NaN, -1, 0.5, '3', 30]) {
    const bad = { ...fresh(), loopRank, defeated: { conductor: 1.5 } }
    assert.deepEqual(sets(mergeCareer(fresh(), exportCareer(bad))), [])
  }
  assert.deepEqual(sets({ ...fresh(), loopRank: 1, defeated: { conductor: 1 } }), ['Paradox'])
  const drill = start(12345, ['rivet'], fresh(), true)
  Object.assign(drill, { job: 'conductor', loop: 1, level: 24, practice: true })
  complete(drill)
  assert.equal(loopRide(drill), false)
  assert.deepEqual(sets(drill.profile), [])
})

test('restore old milestones once, only from return-trip evidence', () => {
  const cases = [
    [{ ghost: 1 }, []],
    [{ kiln: 1 }, ['Paradox']],
    [{ kestrel: 1 }, ['Paradox']],
    [{ conductor: 1 }, ['Paradox', 'Wyrmfire']],
  ]
  for (const [defeated, expected] of cases) {
    const prof = { ...fresh(), defeated }
    delete prof.loopRank
    store.set(prefs, JSON.stringify({ prof }))
    assert.deepEqual(sets(model().prof), expected)
    assert.deepEqual(sets(model().prof), expected)
    assert.deepEqual(sets(mergeCareer(fresh(), exportCareer(prof))), expected)
  }
  const g = start(33789, ['rivet'], fresh())
  Object.assign(g, { profile: null, loop: 2, origin: { seed: 42 }, pursuers: [], bossAssist: false })
  delete g.difficulty
  for (const [changes, rank] of [[{ loop: 1 }, 1], [{}, 2], [{ difficulty: 3 }, 3],
    [{ practice: true }, 0], [{ origin: null }, 0]]) {
    store.set(prefs, JSON.stringify({ prof: { difficultyClears: 4 } }))
    store.set(prefs + '.run', JSON.stringify({ ...g, ...changes }))
    assert.equal(model().prof.loopRank, rank)
    store.delete(prefs + '.run')
    assert.equal(model().prof.loopRank, rank)
  }
})

test('one Mythic unlock badge covers every grid with its matching items', () => {
  for (const label of ['Helmet', 'Design', 'Gun skin', 'Muzzle', 'Kick trail', 'Scenery']) {
    store.clear()
    const a = model()
    Object.assign(a.prof, { loopRank: 1, difficultyClears: 1 })
    save(a)
    assert.deepEqual(a.newRewards, ['hat13'])
    select(a, 'Skins')
    select(a, label)
    const item = choices(a).find(item => item.reward?.key === 'hat13')
    assert.equal(item.reward.goal, 'Start a loop after a win')
    act(a, 'Escape')
    act(a, 'Escape')
    assert.deepEqual(model().newRewards, [])
    assert.equal(outfit(model().wardrobe, 0).hat, 0)
  }
})

test('weapon browsing is independent of fittings, saves, combat gear and the other pilot', () => {
  const a = model()
  Object.assign(a.prof, { loopRank: 3, difficultyClears: 4 })
  save(a)
  select(a, 'Skins')
  for (const pilot of [0, 1]) {
    act(a, 'pilot' + (pilot + 1))
    const before = structuredClone(a.fitting.rack)
    for (const label of ['Gun skin', 'Muzzle', 'Kick trail', 'Design']) {
      select(a, label)
      const index = choices(a).findIndex(item => item.reward?.key === (pilot ? 'hat16' : 'hat14'))
      assert.ok(index >= 0)
      for (let i = 0; i < Object.keys(guns).length; i++) {
        assert.equal(a.fitting.weapon || 0, i)
        act(a, 'KeyX', index)
      }
      assert.equal(a.fitting.weapon, 0)
      assert.deepEqual(a.fitting.rack, before)
      act(a, label === 'Design' ? 'Enter' : 'Escape')
      assert.equal(a.screen, 'skins')
    }
    assert.equal(outfit(a.fitting.rack, pilot).hat, pilot ? 16 : 14)
  }
  select(a, 'Save')
  const b = model()
  assert.deepEqual(b.opts.looks.map(p => p.hat), [14, 16])
  select(b, 'Local co-op')
  select(b, 'Easy', 'KeyQ')
  assert.deepEqual(b.g.players.map(p => p.look.hat), [14, 16])
  assert.deepEqual(b.g.players.map(p => p.gun), ['rivet', 'scatter'])
})
