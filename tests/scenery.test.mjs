import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../catalog.js'
import { start, complete, claim, choose, reroll, loopRide } from '../run.js'
import { destinations, wantedScenes } from '../scenery.js'
import { addPreviews, hasPreviews, prepareScene, still, storeScene, touchScene } from '../world.js'

const tickets = (g) => g.choices.map((card) => card.scene)

for (const totalLegs of [10, 24]) {
  test('forecast matches the live deal without changing any of the ' + totalLegs + ' legs', () => {
    const guns = totalLegs === 24 ? ['twin', 'rail'] : ['rivet']
    const g = start(3717316, guns, fresh(), false, false, { totalLegs })
    for (let leg = 1; leg <= totalLegs; leg++) {
      assert.equal(g.level, leg)
      assert.equal(g.mode, 'play')
      const before = structuredClone(g)
      const forecast = destinations(g)
      assert.deepEqual(g, before)
      complete(g)
      if (leg === totalLegs) {
        assert.equal(g.mode, 'win')
        assert.deepEqual(forecast, [])
        assert.deepEqual(destinations(g), [])
        break
      }
      assert.equal(g.mode, 'draft')
      assert.deepEqual(forecast, tickets(g))
      if (g.prize) claim(g, 0)
      choose(g, leg % 3)
    }
  })
}

test('previews follow rerolls and ignore practice runs and missing saves', () => {
  assert.deepEqual(destinations(null), [])
  const g = start(1234, ['rail'], fresh())
  assert.deepEqual(destinations({ ...g, practice: true }), [])
  complete(g)
  const first = tickets(g)
  reroll(g)
  assert.notDeepEqual(tickets(g), first)
  assert.deepEqual(destinations(g), tickets(g))
})

test('six panoramas stay resident, releasing duplicates and the least recently used art', () => {
  const closed = []
  const layers = (id) => [
    { close: () => closed.push(id + '-sky') },
    null,
    { close: () => closed.push(id + '-land') },
  ]
  const regions = Array.from({ length: 8 }, (_, id) => layers(id))
  for (let id = 0; id < 6; id++) storeScene(id, regions[id])
  assert.deepEqual(closed, [])
  // The main thread finished scene zero before the worker sent its copy.
  storeScene(0, layers('late'))
  assert.deepEqual(closed.splice(0), ['late-sky', 'late-land'])
  assert.equal(prepareScene(0), regions[0])
  const crops = { ticket: {}, sample: {}, event: {} }
  addPreviews(1, crops)
  storeScene(6, regions[6])
  assert.deepEqual(closed.splice(0), ['1-sky', '1-land'])
  assert.equal(touchScene(1), undefined)
  assert.ok(hasPreviews(1))
  for (const id of Object.keys(crops)) assert.equal(still(1, id), crops[id])
  assert.equal(touchScene(2), regions[2])
  storeScene(7, regions[7])
  assert.deepEqual(closed, ['3-sky', '3-land'])
  for (const id of [0, 2, 4, 5, 6, 7]) assert.equal(touchScene(id), regions[id])
})
test('new loadouts prewarm the right first scene even with an older save', () => {
  const check = start(22, ['rail'], fresh())
  for (let seed = 1; seed <= 40; seed++) {
    const prof = fresh()
    prof.runs = seed % 4
    const a = { seed, prof, check, screen: 'arm', cursor: 0, opts: {} }
    const before = structuredClone(a)
    const scenes = wantedScenes(a)
    assert.deepEqual(a, before)
    const run = start(seed, ['twin', 'rail'], prof)
    assert.equal(scenes[0], run.scene)
    assert.ok(scenes.includes(0) && scenes.includes(4) && scenes.includes(5))
  }
})
test('loop panorama matches each departure, even on later returns, without spending RNG', () => {
  for (const totalLegs of [10, 24]) {
    for (const seed of [3717316, 12, 220, 771, 7222]) {
      const g = start(seed, ['twin', 'rail'], fresh(), false, false, { totalLegs })
      for (const job of ['boss', 'ghost', 'conductor']) {
        Object.assign(g, { level: totalLegs, job, mode: 'play' })
        const before = structuredClone(g)
        const forecast = wantedScenes({ g })
        assert.deepEqual(g, before)
        g.mode = 'win'
        assert.deepEqual(wantedScenes({ g }), forecast)
        assert.ok(loopRide(g))
        assert.equal(forecast.at(-1), g.scene)
        if (seed === 3717316 && job === 'boss') assert.equal(g.scene, 8)
      }
    }
  }
})

test('prewarm victory screens and secret destinations', () => {
  const g = start(1, ['rail'], fresh())
  g.level = 24
  for (const [job, site] of [
    ['ghost', 10],
    ['boss', 7],
  ]) {
    g.job = job
    assert.ok(wantedScenes({ g }).includes(site))
  }
  g.level = 1
  g.mode = 'draft'
  g.sidingPass = 'loom'
  g.choices = [{ scene: 1, job: 'locks' }]
  assert.ok(wantedScenes({ g }).includes(12))
})
