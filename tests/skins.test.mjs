import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model } from '../session.js'
import { cleanLook, wardrobe, outfit, resolveLook, colors } from '../looks.js'
import { designName } from '../fitting.js'
import { coverLook } from '../title.js'

const data = new Map()
const prefs = 'rf2.express.1'
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
})
test.beforeEach(() => data.clear())

function select(a, label, key = 'Enter') {
  const i = choices(a).indexOf(label)
  assert.ok(i >= 0, a.screen + ' missing ' + label)
  act(a, key, i)
}
const edit = (a, row, n) => select(a, row, 'pick:' + n)
const current = a => outfit(a.fitting.rack, a.fitting.pilot)

test('old profiles keep the original title and invalid paint is repaired per part', () => {
  data.set(prefs, JSON.stringify({ prof: { xp: 135 }, opts: { music: 0 } }))
  const a = model()
  assert.deepEqual(a.wardrobe, wardrobe())
  assert.equal(coverLook(a.wardrobe).featured, false)
  assert.equal(a.prof.xp, 135)
  assert.equal(a.opts.music, 0)
  const rack = wardrobe({
    cover: 5, slots: [1, -5], sky: '1',
    suits: [[{}, { hat: -1, shell: colors.length, scarf: 12, visor: 1.2, mark: 6 }], null],
  })
  assert.deepEqual(rack.slots, [1, 0])
  assert.equal(rack.cover, 0)
  assert.equal(rack.sky, 0)
  assert.deepEqual(outfit(rack, 0), { ...cleanLook(), scarf: 12 })
  assert.deepEqual(outfit(rack, 1), cleanLook())
})

test('cancel discards changes across both pilots, slots, shuffle and title preview', () => {
  const a = model()
  const before = data.get(prefs)
  select(a, 'Skins')
  select(a, 'Design', 'ArrowRight')
  assert.equal(designName(current(a)), 'Redline')
  act(a, 'KeyQ')
  select(a, 'Outfit', 'ArrowLeft')
  act(a, 'KeyX')
  const { shell, visor, scarf } = current(a)
  assert.equal(new Set([shell, visor, scarf]).size, 3)
  edit(a, 'Title pilot', 1)
  select(a, 'Scenery', 'ArrowLeft')
  act(a, 'KeyB')
  assert.equal(a.fitting.preview, true)
  act(a, 'Escape')
  assert.equal(a.screen, 'skins')
  assert.equal(a.fitting.preview, false)
  act(a, 'Escape')
  assert.equal(choices(a)[a.cursor], 'Skins')
  assert.deepEqual(a.wardrobe, wardrobe())
  assert.equal(data.get(prefs), before)
})

test('six outfits persist independently and the title follows the selected pilot', () => {
  const a = model()
  select(a, 'Skins')
  for (const id of [0, 1]) {
    act(a, 'pilot' + (id + 1))
    for (const slot of [0, 1, 2]) {
      edit(a, 'Outfit', slot)
      select(a, 'Design', 'ArrowRight')
      edit(a, 'Armor', 1 + id * 3 + slot)
      edit(a, 'Visor', 11)
      edit(a, 'Scarf', 10)
      select(a, 'Helmet', 'ArrowRight')
      select(a, 'Patch', 'ArrowLeft')
      assert.equal(designName(current(a)), 'Custom')
    }
  }
  edit(a, 'Title pilot', 1)
  edit(a, 'Scenery', 2)
  act(a, 'KeyQ')
  edit(a, 'Outfit', 1)
  act(a, 'Enter')
  const b = model()
  assert.equal(JSON.parse(data.get(prefs)).opts.looks, undefined)
  assert.deepEqual(b.wardrobe, a.wardrobe)
  assert.deepEqual(b.wardrobe.suits.flat().map(v => v.shell), [1, 2, 3, 4, 5, 6])
  assert.deepEqual(b.opts.looks.map(v => v.shell), [2, 6])
  const cover = coverLook(b.wardrobe)
  assert.equal(cover.id, 1)
  assert.equal(cover.sky, 2)
  assert.equal(cover.hat, 2)
  assert.equal(cover.shell, colors[6].ramp)
  assert.equal(cover.visor, colors[11].ramp)
  assert.equal(cover.scarf, colors[10].ramp)
  assert.equal(cover.mark, 0)
  assert.equal(resolveLook(1, structuredClone(b.opts.looks[1]), 2), cover)
  select(b, 'Skins')
  act(b, 'KeyR')
  assert.deepEqual(current(b), cleanLook())
  act(b, 'Space')
  assert.deepEqual(model().wardrobe.suits.flat().map(v => v.shell), [1, 2, 3, 4, 5, 0])
})

test('changing paint during a ride leaves the checkpoint intact and refreshes both pilots', () => {
  const a = model()
  select(a, 'Skins')
  select(a, 'Design', 'ArrowRight')
  act(a, 'KeyQ')
  select(a, 'Design', 'ArrowLeft')
  act(a, 'Enter')
  select(a, 'Local co-op')
  select(a, 'Easy')
  assert.equal(a.screen, 'play')
  assert.deepEqual(a.g.players.map(p => p.look), a.opts.looks)
  act(a, 'Escape')
  select(a, 'Save + quit')
  const ride = data.get(prefs + '.run')
  assert.ok(ride)
  select(a, 'Skins')
  act(a, 'KeyR')
  act(a, 'KeyQ')
  edit(a, 'Armor', 1)
  act(a, 'Enter')
  assert.equal(data.get(prefs + '.run'), ride)
  const b = model()
  select(b, 'Continue')
  assert.equal(b.g.seed, JSON.parse(ride).seed)
  assert.equal(b.g.players[0].look, undefined)
  assert.equal(b.g.players[1].look.shell, 1)
  assert.deepEqual(b.g.players.map(p => p.gun), ['rivet', 'scatter'])
})

test('practice and retry use the selected cosmetics for both pilots', () => {
  const a = model()
  select(a, 'Skins')
  edit(a, 'Armor', 12)
  act(a, 'KeyQ')
  edit(a, 'Scarf', 2)
  act(a, 'Enter')
  act(a, 'KeyX')
  act(a, 'KeyX')
  act(a, 'Enter')
  assert.equal(a.g.practice, true)
  assert.deepEqual(a.g.players.map(p => p.look), a.opts.looks)
  act(a, 'Escape')
  act(a, 'Enter', 3)
  assert.equal(a.screen, 'play')
  assert.deepEqual(a.g.players.map(p => p.look), a.opts.looks)
})
