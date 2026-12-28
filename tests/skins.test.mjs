import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model } from '../session.js'
import {
  cleanLook, wardrobe, outfit, resolveLook, colors, hats, marks, trinkets, skies, channels, finishes,
} from '../looks.js'
import { designName, skinPreview } from '../fitting.js'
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

test('every cosmetic has a single category grid with all its options on a new career', () => {
  const a = model()
  select(a, 'Skins')
  const dyes = colors.map(c => c.name)
  const categories = {
    Design: ['Factory', 'Redline', 'Night cat', 'Gold rush', 'Voltage', 'Frostbite', 'Bubblegum',
      'Outlaw', 'Venom', 'Stardust', ...hats.slice(5)],
    Helmet: hats, Armor: dyes, Visor: dyes, Scarf: dyes, Patch: marks, Accessory: trinkets, Scenery: skies,
    ...Object.fromEntries(Object.keys(channels).map(label => [label, finishes])),
  }
  const rows = choices(a)
  assert.deepEqual([...rows].sort(), ['Outfit', 'Title pilot', 'Save', ...Object.keys(categories)].sort())
  for (const [label, names] of Object.entries(categories)) {
    select(a, label, 'click')
    assert.equal(a.screen, 'skinGrid')
    assert.deepEqual(choices(a).map(item => item.name), names, label)
    assert.deepEqual(choices(a).map(item => item.value), names.map((_, i) => i), label)
    act(a, 'Escape')
    assert.equal(a.screen, 'skins')
    assert.equal(choices(a)[a.cursor], label)
  }
  assert.deepEqual(a.fitting.rack, wardrobe())
})

test('arrows and WASD follow the category tiles without editing the outfit', () => {
  const a = model()
  select(a, 'Skins')
  edit(a, 'Armor', 7)
  const draft = structuredClone(a.fitting.rack)
  const at = () => choices(a)[a.cursor]
  function move(key, expected) {
    act(a, key)
    assert.equal(a.screen, 'skins')
    assert.equal(at(), expected)
    assert.deepEqual(a.fitting.rack, draft)
  }
  select(a, 'Outfit', 'ArrowDown')
  assert.equal(at(), 'Helmet')
  for (const [left, middle, right, below] of [
    ['Helmet', 'Armor', 'Visor', 'Scarf'],
    ['Scarf', 'Patch', 'Accessory', 'Gun skin'],
    ['Gun skin', 'Muzzle', 'Kick trail', 'Design'],
    ['Design', 'Title pilot', 'Scenery', 'Save'],
  ]) {
    move('ArrowLeft', right)
    move('KeyA', middle)
    move('ArrowRight', right)
    move('KeyD', left)
    move('ArrowDown', below)
  }
  move('KeyW', 'Design')
  for (const label of ['Title pilot', 'Scenery']) {
    move('ArrowRight', label)
    move('KeyS', 'Save')
    move('KeyW', label)
  }
  move('ArrowUp', 'Kick trail')
  move('KeyW', 'Accessory')
  move('ArrowUp', 'Visor')
  move('ArrowUp', 'Outfit')
  move('ArrowUp', 'Save')
  move('ArrowDown', 'Outfit')
  move('ArrowDown', 'Visor')
})

test('Outfit cycles slots in place and Title pilot changes both the cover and editing seat', () => {
  const a = model()
  select(a, 'Skins')
  select(a, 'Outfit', 'ArrowLeft')
  assert.deepEqual(a.fitting.rack.slots, [2, 0])
  act(a, 'ArrowRight')
  assert.deepEqual(a.fitting.rack.slots, [0, 0])
  for (const [key, pilot] of [['Enter', 1], ['click', 0]]) {
    select(a, 'Title pilot', key)
    assert.equal(a.screen, 'skins')
    assert.equal(a.fitting.pilot, pilot)
    assert.equal(a.fitting.rack.cover, pilot)
  }
})

test('the D-pad reaches locked tiles and wraps within even a partial column', () => {
  const a = model()
  select(a, 'Skins')
  for (const [label, cols] of [['Helmet', 5], ['Design', 6], ['Scenery', 4], ['Patch', 3]]) {
    select(a, label)
    const items = choices(a)
    const visited = new Set()
    for (let i = 0; i < items.length; i++) {
      const at = a.cursor
      visited.add(at)
      act(a, 'ArrowDown')
      assert.equal(a.cursor, at + cols < items.length ? at + cols : at % cols)
      act(a, 'ArrowUp')
      assert.equal(a.cursor, at)
      act(a, 'ArrowRight')
    }
    assert.equal(visited.size, items.length)
    assert.equal(a.cursor, 0)
    act(a, 'KeyA')
    assert.equal(a.cursor, items.length - 1)
    act(a, 'KeyD')
    assert.equal(a.cursor, 0)
    act(a, 'Escape')
    assert.equal(choices(a)[a.cursor], label)
  }
  assert.deepEqual(a.fitting.rack, wardrobe())
})

test('unlocked tile previews stay separate from the draft until confirmed and saved', () => {
  const a = model()
  select(a, 'Skins')
  edit(a, 'Outfit', 2)
  for (const [label, key, i] of [
    ['Helmet', 'hat', 3], ['Armor', 'shell', 12], ['Visor', 'visor', 11],
    ['Scarf', 'scarf', 5], ['Patch', 'mark', 4],
  ]) {
    const before = structuredClone(a.fitting.rack)
    select(a, label)
    const item = choices(a)[i]
    const { look } = skinPreview(a.fitting, label, item)
    assert.deepEqual(look, { ...current(a), [key]: i })
    act(a, 'KeyB', i)
    assert.equal(a.fitting.preview, true)
    act(a, 'Escape')
    assert.equal(a.screen, 'skinGrid')
    assert.equal(a.cursor, i)
    assert.deepEqual(a.fitting.rack, before)
    act(a, 'click', i)
    assert.equal(a.screen, 'skins')
    assert.equal(choices(a)[a.cursor], label)
    assert.deepEqual(current(a), look)
    assert.deepEqual(model().wardrobe, wardrobe())
    select(a, label)
    assert.equal(a.cursor, i)
    act(a, 'Escape')
  }
  const draft = structuredClone(a.fitting.rack)
  select(a, 'Save', 'click')
  assert.deepEqual(model().wardrobe, draft)
})

test('switching seats in the grid changes only the selected pilot when confirming', () => {
  const a = model()
  select(a, 'Skins')
  select(a, 'Patch')
  act(a, 'KeyQ')
  assert.equal(a.fitting.pilot, 1)
  act(a, 'Enter', 4)
  select(a, 'Helmet')
  act(a, 'pilot1')
  act(a, 'click', 2)
  select(a, 'Save')
  assert.deepEqual(model().opts.looks, [
    { ...cleanLook(), hat: 2 }, { ...cleanLook(), mark: 4 },
  ])
})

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
  select(a, 'Design', 'nextPart')
  assert.equal(designName(current(a)), 'Redline')
  act(a, 'KeyQ')
  select(a, 'Outfit', 'ArrowLeft')
  act(a, 'KeyX')
  const { shell, visor, scarf } = current(a)
  assert.equal(new Set([shell, visor, scarf]).size, 3)
  edit(a, 'Title pilot', 1)
  select(a, 'Scenery', 'previousPart')
  assert.equal(a.fitting.rack.sky, 3)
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
      select(a, 'Design', 'nextPart')
      edit(a, 'Armor', 1 + id * 3 + slot)
      edit(a, 'Visor', 11)
      edit(a, 'Scarf', 10)
      select(a, 'Helmet', 'nextPart')
      select(a, 'Patch', 'previousPart')
      assert.equal(designName(current(a)), 'Custom')
    }
  }
  edit(a, 'Title pilot', 1)
  edit(a, 'Scenery', 2)
  act(a, 'KeyQ')
  edit(a, 'Outfit', 1)
  select(a, 'Save')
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
  select(a, 'Design', 'nextPart')
  act(a, 'KeyQ')
  select(a, 'Design', 'previousPart')
  act(a, 'Space')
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
  select(a, 'Save')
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
  select(a, 'Save')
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
