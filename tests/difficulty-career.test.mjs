import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../catalog.js'
import { exportCareer, mergeCareer } from '../career.js'

function legacy(wins) {
  const profile = { ...fresh(), wins }
  delete profile.difficultyClears
  return profile
}

// Encode old and malformed saves without passing through the new exporter.
const file = (profile) => JSON.stringify({ format: 'rf2-career-v1', profile })

test('career backups preserve every difficulty clear including the last one', () => {
  assert.equal(fresh().difficultyClears, 0)
  for (let n = 0; n <= 4; n++) {
    const p = { ...fresh(), difficultyClears: n, wins: n }
    const data = exportCareer(p)
    assert.equal(JSON.parse(data).profile.difficultyClears, n)
    assert.deepEqual(mergeCareer(fresh(), data), p)
  }
})

test('legacy career wins count as one clear on either side of the merge', () => {
  for (const wins of [0, 1, 50]) {
    const old = legacy(wins)
    const expected = wins ? 1 : 0
    const merged = mergeCareer(fresh(), file(old))
    assert.equal(merged.wins, wins)
    assert.equal(merged.difficultyClears, expected)
    assert.deepEqual(mergeCareer(old, exportCareer(fresh())), merged)
    assert.equal(JSON.parse(exportCareer(old)).profile.difficultyClears, expected)
    assert.ok(!Object.hasOwn(old, 'difficultyClears'))
  }
})

test('combining profiles keeps the higher clear count, even if it has fewer wins', () => {
  const beginner = { ...fresh(), wins: 25, difficultyClears: 1 }
  const advanced = { ...fresh(), wins: 3, difficultyClears: 3 }
  const result = mergeCareer(beginner, exportCareer(advanced))
  assert.equal(result.wins, 25)
  assert.equal(result.difficultyClears, 3)
  assert.deepEqual(mergeCareer(advanced, exportCareer(beginner)), result)
  assert.deepEqual(mergeCareer(result, exportCareer(result)), result)
  assert.equal(mergeCareer(result, file(legacy(90))).difficultyClears, 3)
  assert.equal(beginner.difficultyClears, 1)
})

test('malformed backup counters cannot grant or erase a difficulty', () => {
  const earned = { ...fresh(), wins: 2, difficultyClears: 2 }
  for (const difficultyClears of [-1, 3.5, 5, 99, '4', true, null, [], {}]) {
    const data = file({ ...fresh(), difficultyClears })
    assert.equal(mergeCareer(fresh(), data).difficultyClears, 0)
    assert.equal(mergeCareer(earned, data).difficultyClears, 2)
  }
})
