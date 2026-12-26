import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model, save } from '../session.js'
import { cleanLook, wardrobe, resolveLook, outfit, finishId, sets, channels } from '../looks.js'
import { earned, enforce, collections, previewReward } from '../cosmetics.js'
import { coverLook } from '../title.js'

const store = new Map()
const prefs = 'rf2.express.1'
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
})
test.beforeEach(() => store.clear())
function select(a, label, key = 'Enter') {
  const i = choices(a).indexOf(label)
  assert.ok(i >= 0, a.screen + ' missing ' + label)
  act(a, key, i)
}
const pick = (a, label, n) => select(a, label, 'pick:' + n)
const effects = look => Object.values(channels).map(key => finishId(look, key))
const mythic = collections.findIndex(g => g.weapons)
function shop(loopRank = 3, difficultyClears = 4) {
  const a = model()
  Object.assign(a.prof, { loopRank, difficultyClears })
  save(a)
  select(a, 'Skins')
  return a
}

test('previous outfits inherit their original gun and effects and keep their title scene', () => {
  for (const { hat } of sets) {
    const legacy = { hat, shell: 8, scarf: 3, visor: 1, trinket: 0, mark: 2 }
    store.set(prefs, JSON.stringify({
      prof: { loopRank: 3, difficultyClears: 4 }, wardrobe: { suits: [[legacy]], sky: 1 },
    }))
    const a = model()
    assert.deepEqual(effects(a.opts.looks[0]), [hat, hat, hat])
    assert.equal(coverLook(a.wardrobe).weapon, hat)
    assert.equal(coverLook(a.wardrobe).sky, 1)
    assert.equal(a.opts.looks[0].visor, 1)
  }
})

test('each bundle shares exactly one unlock with its scene and all three dials', () => {
  for (const [loopRank, difficultyClears] of [[0, 0], [1, 1], [2, 2], [0, 4], [2, 4], [3, 4]]) {
    const owned = earned({ loopRank, difficultyClears })
    for (const [i, { hat, sky }] of sets.entries()) {
      const has = owned.has('hat' + hat)
      const rack = wardrobe()
      rack.sky = sky
      for (const look of rack.suits.flat()) Object.assign(look,
        { hat, weapon: i + 2, flash: i + 2, trail: i + 2, scarf: 4 })
      enforce(rack, owned)
      assert.equal(rack.sky, has ? sky : 0)
      for (const look of rack.suits.flat()) {
        assert.deepEqual(effects(look), Array(3).fill(has ? hat : 0))
        assert.equal(look.hat, has ? hat : 0)
        assert.equal(look.scarf, 4)
      }
    }
  }
})

test('locked scene previews and direct picks cannot leak into the editor', () => {
  const a = shop(0, 0)
  const before = structuredClone(a.fitting.rack)
  select(a, 'Gun + FX')
  assert.equal(a.screen, 'rewards')
  assert.equal(a.fitting.tab, mythic)
  for (const [i, item] of choices(a).entries()) {
    const { sky, look } = previewReward(a.fitting, item)
    assert.equal(sky, sets[i].sky)
    assert.deepEqual(effects(look), [item.value, item.value, item.value])
    act(a, 'KeyB', i)
    act(a, 'Escape')
    act(a, 'Enter')
    assert.equal(a.screen, 'rewards')
  }
  act(a, 'Escape')
  for (const set of sets) pick(a, 'Scenery', set.sky)
  assert.deepEqual(a.fitting.rack, before)
  assert.deepEqual(model().wardrobe, before)
})

test('a crew with only Seraph skips locked sets in both directions', () => {
  const a = shop(0, 4)
  select(a, 'Scenery', 'ArrowLeft')
  assert.equal(a.fitting.rack.sky, 11)
  pick(a, 'Scenery', 12)
  assert.equal(a.fitting.rack.sky, 11)
  select(a, 'Gun + FX')
  for (const [name, key] of Object.entries(channels)) {
    const raw = outfit(a.fitting.rack, 0)
    select(a, name, 'ArrowLeft')
    assert.equal(raw[key], 4)
    for (const n of [2, 3, 5, 123]) pick(a, name, n)
    assert.equal(raw[key], 4)
    select(a, name, 'ArrowRight')
    assert.equal(raw[key], 0)
    select(a, name, 'ArrowRight')
    assert.equal(raw[key], 1)
    select(a, name, 'ArrowRight')
    assert.equal(raw[key], 4)
  }
  act(a, 'KeyR')
  assert.deepEqual(effects(outfit(a.fitting.rack, 0)), [0, 0, 0])
})

test('independent edits follow the saved slot and both pilots through a checkpoint', () => {
  const a = shop()
  pick(a, 'Scenery', 9)
  pick(a, 'Helmet', 15)
  select(a, 'Gun + FX')
  pick(a, 'Gun skin', 1)
  pick(a, 'Muzzle', 5)
  pick(a, 'Kick trail', 3)
  act(a, 'KeyQ')
  pick(a, 'Gun skin', 2)
  pick(a, 'Kick trail', 4)
  act(a, 'Enter')
  pick(a, 'Outfit', 2)
  select(a, 'Gun + FX')
  pick(a, 'Gun skin', 5)
  act(a, 'Enter')
  pick(a, 'Outfit', 0)
  pick(a, 'Title pilot', 1)
  const draft = structuredClone(a.fitting.rack)
  select(a, 'Gun + FX')
  act(a, 'KeyR')
  act(a, 'KeyQ')
  act(a, 'KeyR')
  act(a, 'Escape')
  assert.deepEqual(a.fitting.rack, draft)
  assert.notDeepEqual(model().wardrobe, draft)
  pick(a, 'Helmet', 9) // unavailable, retain Seraph
  act(a, 'Enter')
  const b = model()
  assert.deepEqual(b.wardrobe, draft)
  assert.deepEqual(effects(b.opts.looks[0]), [0, 16, 14])
  assert.deepEqual(effects(b.opts.looks[1]), [13, 0, 15])
  assert.deepEqual(effects(b.wardrobe.suits[1][2]), [16, 0, 0])
  const title = coverLook(b.wardrobe)
  assert.equal(title.hat, 0)
  assert.equal(title.weapon, 13)
  assert.equal(title.sky, 9)
  select(b, 'Local co-op')
  select(b, 'Easy', 'KeyQ')
  act(b, 'Escape')
  select(b, 'Save + quit')
  const checkpoint = store.get(prefs + '.run')
  select(b, 'Skins')
  select(b, 'Gun + FX')
  pick(b, 'Muzzle', 3)
  act(b, 'Enter')
  act(b, 'Enter')
  assert.equal(store.get(prefs + '.run'), checkpoint)
  const c = model()
  select(c, 'Continue')
  assert.deepEqual(c.g.players.map(p => effects(p.look)), [[0, 16, 14], [13, 14, 15]])
  assert.deepEqual(c.g.players.map(p => p.gun), ['rivet', 'scatter'])
})

test('try on previews a complete set, while an ordinary helmet edit preserves manual finishes', () => {
  const a = shop()
  select(a, 'Rewards')
  act(a, 'tab' + mythic)
  act(a, 'Enter', 2)
  assert.equal(a.fitting.rack.sky, 11)
  act(a, 'KeyQ')
  select(a, 'Rewards')
  act(a, 'tab' + mythic)
  act(a, 'Enter', 3)
  assert.equal(a.fitting.rack.sky, 11)
  const p = outfit(a.fitting.rack, 1)
  assert.deepEqual(effects(p), [16, 16, 16])
  select(a, 'Gun + FX')
  pick(a, 'Gun skin', 3)
  pick(a, 'Muzzle', 1)
  act(a, 'Enter')
  pick(a, 'Helmet', 13)
  assert.deepEqual(effects(outfit(a.fitting.rack, 1)), [14, 0, 13])
})

test('weapon-only edits invalidate the portrait and player caches on a factory outfit', () => {
  const raw = cleanLook()
  const base = resolveLook(0, raw)
  assert.ok(!base.featured)
  raw.weapon = 3
  const changed = resolveLook(0, raw)
  assert.ok(changed.featured)
  assert.notEqual(base.key, changed.key)
  assert.equal(changed.weapon, 14)
  raw.flash = 4
  assert.equal(resolveLook(0, raw), changed)
  raw.weapon = 1
  assert.deepEqual(resolveLook(0, raw), base)
})
