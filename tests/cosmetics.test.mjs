import assert from 'node:assert/strict'
import test from 'node:test'
import { act, choices, model, save, tick } from '../session.js'
import { allBosses, fresh, home, blank } from '../catalog.js'
import { start, addFoe, choose, complete, stage } from '../run.js'
import { api, damage, step } from '../sim.js'
import { startGuardian } from '../guardians.js'
import { exportCareer, mergeCareer } from '../career.js'
import { earned, rewards, receipt } from '../cosmetics.js'
import { wardrobe, outfit, cleanLook, sets, channels } from '../looks.js'
import { coverLook } from '../title.js'
import { editSkin, skinPreview } from '../fitting.js'

const data = new Map(), prefs = 'rf2.express.1'
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
})
test.beforeEach(() => data.clear())

function select(a, label, key = 'Enter') {
  const i = choices(a).indexOf(label)
  assert.ok(i >= 0, label)
  act(a, key, i)
}

test('all fifteen bosses have a distinct reward and records survive career merges', () => {
  const ids = [...allBosses, 'ripper', 'ringer', 'midas']
  assert.equal(earned(fresh()).size, 0)
  assert.equal(new Set(rewards.map(v => v.key)).size, 27)
  for (const id of ids) {
    const p = fresh()
    p.defeated[id] = 1
    const set = earned(mergeCareer(fresh(), exportCareer(p)))
    const matches = rewards.filter(v => v.boss && set.has(v.key))
    assert.deepEqual(matches.map(v => v.boss), [id])
  }
  const legacy = fresh()
  legacy.nightWins = 1
  assert.ok(earned(legacy).has('hat9'))
})

test('old saves earn retroactive rewards and only opened categories lose their new badges', () => {
  data.set(prefs, JSON.stringify({ prof: { defeated: { queen: 1, ringer: 1 } } }))
  const a = model()
  assert.equal(a.newRewards.length, 3)
  select(a, 'Skins')
  for (const [label, name, key] of [
    ['Helmet', 'Hornet', 'hat7'], ['Accessory', 'Toll bell', 'trinket8'], ['Scenery', 'Bell forge', 'sky5'],
  ]) {
    const unread = a.newRewards.filter(k => k !== key)
    assert.ok(a.newRewards.includes(key))
    select(a, label)
    assert.equal(choices(a)[a.cursor].name, name)
    assert.equal(choices(a)[a.cursor].reward.key, key)
    assert.deepEqual(a.fitting.highlights, [key])
    assert.deepEqual(model().newRewards, unread)
    act(a, 'Escape')
  }
  act(a, 'Escape')
  const b = model()
  assert.equal(b.owned.size, 3)
  assert.deepEqual(b.newRewards, [])
  assert.deepEqual(b.wardrobe, wardrobe())
})

test('locked previews, direct picks, cycling, shuffles and stale slots cannot equip rewards', () => {
  const rack = wardrobe()
  rack.sky = 6
  Object.assign(rack.suits[1][2], { hat: 5, shell: 7, trinket: 6 })
  data.set(prefs, JSON.stringify({ wardrobe: rack }))
  const a = model()
  assert.equal(a.wardrobe.sky, 0)
  assert.deepEqual(a.wardrobe.suits[1][2], { ...cleanLook(), shell: 7 })
  select(a, 'Skins')
  const fit = a.fitting, before = structuredClone(fit.rack)
  const seen = new Set()
  for (const [label, field, start] of [
    ['Design', 'hat', 10], ['Helmet', 'hat', 5], ['Accessory', 'trinket', 1], ['Scenery', 'sky', 4],
    ...Object.entries(channels).map(([name, field]) => [name, field, 2]),
  ]) {
    select(a, label)
    for (const [i, option] of choices(a).entries()) {
      if (i < start) {
        assert.ok(!option.reward)
        continue
      }
      const value = label === 'Design' ? i - 5 : i
      const set = field === 'sky' ? sets.find(v => v.sky === i) : channels[label] && sets[i - 2]
      const key = set ? 'hat' + set.hat : field + value
      const reward = rewards.find(v => v.key === key)
      assert.ok(reward?.goal, label + ' ' + i)
      assert.equal(option.reward.key, key)
      assert.equal(option.reward.goal, reward.goal)
      seen.add(key)
      const { look, sky } = skinPreview(fit, label, option)
      assert.equal(field === 'sky' ? sky : look[field], value)
      act(a, 'KeyB', i)
      assert.equal(fit.preview, true)
      act(a, 'Escape')
      assert.equal(a.cursor, i)
      act(a, 'click', i)
      assert.equal(a.screen, 'skinGrid')
      act(a, 'Enter', i)
      assert.equal(a.screen, 'skinGrid')
      assert.deepEqual(fit.rack, before)
    }
    act(a, 'Escape')
  }
  assert.deepEqual(seen, new Set(rewards.map(v => v.key)))
  assert.deepEqual(model().wardrobe, before)
  for (const [row, n] of [['Design', 10], ['Helmet', 12], ['Accessory', 8], ['Scenery', 4]])
    editSkin(fit, row, 'pick:' + n)
  assert.deepEqual(fit.rack, before)
  for (let i = 0; i < 75; i++) {
    for (const row of ['Helmet', 'Design', 'Accessory', 'Scenery'])
      editSkin(fit, row, 'ArrowRight', 1)
    const raw = outfit(fit.rack, 0)
    assert.ok(raw.hat <= 4 && raw.trinket === 0 && fit.rack.sky < 4)
    act(a, 'KeyX')
    assert.ok(raw.hat <= 4 && raw.trinket === 0)
  }
})

test('board a hidden stop to keep its scene, beat its guardian for a second prize', () => {
  for (const [i, id] of ['loom', 'bells', 'mint'].entries()) {
    const p = fresh(), g = start(42 + i, ['rivet', 'scatter'], p)
    g.sidingPass = id
    complete(g)
    assert.equal(earned(p).has('sky' + (4 + i)), false)
    choose(g, 0, true)
    assert.equal(g.siding.id, id)
    assert.equal(earned(mergeCareer(fresh(), exportCareer(p))).has('sky' + (4 + i)), true)
    const key = ['trinket7', 'trinket8', 'hat11'][i]
    assert.equal(earned(p).has(key), false)
    g.done = g.total
    const foe = startGuardian(g, api, addFoe)
    for (const pilot of g.players) pilot.inv = 90
    damage(g, foe, 1e7, g.players[0])
    for (let j = 0; j < 3600 && g.mode === 'play'; j++) step(g, [])
    assert.equal(g.mode, 'draft')
    assert.ok(earned(p).has(key), id)
    assert.ok(earned(p).has('trinket9'))
  }
})

test('only a full boss win grants the prize, and taking a hit blocks the Halo', () => {
  const a = model()
  a.screen = 'play'
  const g = a.g = start(123, ['rivet'], a.prof)
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  g.hitsTaken = 1
  const twins = g.foes.filter(e => e.boss)
  g.players[0].inv = 90
  damage(g, twins[0], 1e7, g.players[0])
  tick(a, [blank()])
  assert.equal(a.owned.has('trinket2'), false)
  damage(g, twins[1], 1e7, g.players[0])
  for (let i = 0; i < 3600 && g.mode === 'play'; i++) tick(a, [blank()])
  assert.equal(a.owned.has('trinket2'), true)
  assert.equal(a.owned.has('trinket9'), false)
  assert.ok(receipt(a).includes('Buzz saw'))
  assert.ok(model().owned.has('trinket2'))
})

test('a legacy checkpoint proves a detour, but an unused pass does not', () => {
  const g = start(44, ['rivet'], fresh())
  g.sidingPass = 'mint'
  complete(g)
  choose(g, 0, true)
  assert.equal(g.siding.id, 'mint')
  g.profile = null
  g.sidingPass = 'bells'
  data.set(prefs + '.run', JSON.stringify(g))
  const a = model()
  assert.ok(a.check)
  assert.deepEqual([...a.owned], ['sky6'])
  data.delete(prefs + '.run')
  assert.ok(model().owned.has('sky6'))
})

test('an unearned accessory row leads to its goals and back without changing gear', () => {
  const a = model()
  select(a, 'Skins')
  select(a, 'Accessory', 'click')
  assert.equal(a.screen, 'skinGrid')
  assert.equal(choices(a)[0].name, 'None')
  assert.equal(choices(a)[9].reward.goal, 'Clear a boss leg without a hit')
  act(a, 'Escape')
  assert.equal(choices(a)[a.cursor], 'Accessory')
  select(a, 'Save')
  assert.deepEqual(model().wardrobe, wardrobe())
})

test('practice clears cannot give cosmetics or change the saved career', () => {
  const a = model()
  const old = data.get(prefs)
  act(a, 'KeyX')
  act(a, 'Enter')
  assert.equal(a.g.practice, true)
  a.g.profile.defeated = { queen: 1 }
  a.g.finish = 0.001
  tick(a, [blank()])
  assert.equal(a.screen, 'over')
  assert.equal(data.get(prefs), old)
  assert.equal(model().owned.size, 0)
})

test('challenge thresholds are inclusive and repeat imports never add duplicates', () => {
  const p = { ...fresh(), contracts: 4, chain: 5, expressTime: 300.01, difficultyClears: 2 }
  assert.deepEqual([...earned(p)], [])
  Object.assign(p, { contracts: 5, chain: 6, expressTime: 300, difficultyClears: 3, perfectBoss: 1 })
  const backup = exportCareer(p)
  const merged = mergeCareer(mergeCareer(fresh(), backup), backup)
  assert.deepEqual(earned(merged), new Set(['hat12', 'trinket9', 'trinket10', 'sky7', 'sky8']))
})

test('earned gear combines with a repainted skin and title scene on a saved second pilot', () => {
  const a = model()
  Object.assign(a.prof, { defeated: { midas: 1, ripper: 1 } })
  save(a)
  select(a, 'Skins')
  act(a, 'KeyQ')
  select(a, 'Outfit', 'ArrowLeft')
  for (const [label, key] of [['Accessory', 'trinket7'], ['Design', 'hat11'], ['Scenery', 'sky6']]) {
    select(a, label)
    act(a, 'Enter', choices(a).findIndex(v => v.reward?.key === key))
    assert.equal(a.screen, 'skins')
  }
  select(a, 'Armor', 'pick:10')
  select(a, 'Title pilot', 'pick:1')
  select(a, 'Save')
  const b = model()
  assert.deepEqual(b.opts.looks[0], cleanLook())
  assert.deepEqual(b.opts.looks[1], { ...cleanLook(), hat: 11, shell: 10, visor: 11, scarf: 10, mark: 2, trinket: 7 })
  const cover = coverLook(b.wardrobe)
  assert.equal(cover.id, 1)
  assert.equal(cover.sky, 6)
  assert.equal(cover.trinket, 7)
  assert.equal(b.wardrobe.slots[1], 2)
  select(b, 'Skins')
  for (const v of rewards) {
    const label = { sky: 'Scenery', hat: 'Helmet', trinket: 'Accessory' }[v.part]
    select(b, label)
    act(b, 'Enter', v.value)
    assert.equal(b.screen, b.owned.has(v.key) ? 'skins' : 'skinGrid')
    if (b.screen === 'skinGrid') act(b, 'Escape')
  }
  act(b, 'Escape')
  select(b, 'Local co-op')
  select(b, 'Easy')
  assert.deepEqual(b.g.players[1].look, b.opts.looks[1])
})
