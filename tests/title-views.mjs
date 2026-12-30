// Optional. With @napi-rs/canvas installed, run node tests/title-views.mjs.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { blank, coreKeys, guns } from '../catalog.js'
import { highestUnlocked } from '../difficulty.js'
import { newcomer } from '../onboarding.js'
import { act, choices, model, tick, save } from '../session.js'
import { render } from '../ui.js'
import { feedbackURL } from '../beta.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
const c = createCanvas(512, 288).getContext('2d')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const data = new Map()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
})

const rows = ['Ride solo', 'Local co-op', 'Career', 'Skins', 'Controls', 'Options', 'Boss practice']
const saved = ['Continue', ...rows]
const tiers = ['Easy', 'Normal', 'Hard', 'Overtime']
function check(a, labels, screen = 'title') {
  assert.equal(a.screen, screen)
  assert.deepEqual(choices(a), labels)
  render(c, a)
  const shortcuts = screen === 'title' ? [] : ['Escape']
  if (screen === 'title' && feedbackURL) shortcuts.push('feedback')
  if (screen === 'difficulty' && a.cursor <= highestUnlocked(a.prof)) shortcuts.push('Enter')
  if (screen === 'difficulty' && a.cursor === 0) shortcuts.push(newcomer(a.prof) ? 'KeyX' : 'KeyQ')
  assert.equal(a.bounds.length, labels.length + shortcuts.length)
  checkBounds(a)
  for (const i of labels.keys()) {
    assert.ok(
      a.bounds.some((b) => b.i === i && b.key === 'click'),
      labels[i],
    )
  }
  for (const shortcut of shortcuts)
    assert.ok(a.bounds.some((b) => b.i === null && b.key === shortcut))
}
function checkBounds(a) {
  for (const [j, b] of a.bounds.entries()) {
    const { x, y, w, h } = b
    assert.ok(
      w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= 512 && y + h <= 288,
      'Out of bounds ' + JSON.stringify(b),
    )
    for (const p of a.bounds.slice(0, j)) {
      assert.ok(
        x >= p.x + p.w || x + w <= p.x || y >= p.y + p.h || y + h <= p.y,
        'Overlapping targets ' + JSON.stringify([p, b]),
      )
    }
  }
}
function click(a, label) {
  const names = choices(a)
  const alternate = a.screen === 'title' ? 'Boss practice' : 'Choose gear'
  const hit = a.bounds.find((b) => (b.key === 'KeyX' ? alternate : names[b.i]) === label)
  assert.ok(hit, 'Missing target ' + label)
  act(a, hit.key, hit.i)
}

const a = model()
for (const [label, dest] of [
  ['Career', 'records'],
  ['Skins', 'skins'],
  ['Controls', 'controls'],
  ['Options', 'options'],
  ['Boss practice', 'finals'],
  ['Ride solo', 'difficulty'],
]) {
  check(a, rows)
  click(a, label)
  assert.equal(a.screen, dest)
  if (dest === 'difficulty') {
    check(a, tiers, 'difficulty')
    assert.equal(a.two, false)
    click(a, 'Choose gear')
    assert.equal(a.screen, 'arm')
    act(a, 'Escape')
    check(a, tiers, 'difficulty')
    for (const tier of tiers.slice(1)) {
      click(a, tier)
      check(a, tiers, 'difficulty')
      assert.equal(tiers[a.cursor], tier)
      act(a, 'KeyX')
      assert.equal(a.screen, 'difficulty')
    }
  }
  act(a, 'Escape')
  if (['records', 'skins', 'controls', 'options'].includes(dest)) assert.equal(rows[a.cursor], label)
}

// Launch and save an actual ride so a new model has to read the checkpoint.
check(a, rows)
click(a, 'Local co-op')
check(a, tiers, 'difficulty')
assert.equal(a.cursor, 0)
click(a, 'Easy')
assert.equal(a.screen, 'play')
assert.equal(a.g.difficulty, 0)
assert.equal(a.g.firstStops, true)
assert.deepEqual(a.g.players.map((p) => p.gun), ['rivet', 'scatter'])
assert.deepEqual(a.g.players.map((p) => p.core), coreKeys.slice(0, 2))
tick(a, [blank(), blank()])
act(a, 'Escape')
act(a, 'Enter', choices(a).indexOf('Save + quit'))
check(a, saved)

const b = model()
check(b, saved)
act(b, 'ArrowUp')
assert.equal(saved[b.cursor], 'Boss practice')
act(b, 'ArrowDown')
assert.equal(saved[b.cursor], 'Continue')
click(b, 'Ride solo')
check(b, ['Continue', 'New ride'], 'replace')
act(b, b.bounds.find((v) => v.i === null).key)
check(b, saved)
click(b, 'Local co-op')
check(b, ['Continue', 'New ride'], 'replace')
click(b, 'New ride')
check(b, tiers, 'difficulty')
assert.equal(b.two, true)
click(b, 'Choose gear')
assert.equal(b.screen, 'arm')
act(b, 'Escape')
check(b, tiers, 'difficulty')
act(b, 'Escape')
check(b, saved)
click(b, 'Continue')
assert.equal(b.screen, 'play')
assert.equal(b.g.seed, a.check.seed)
assert.equal(b.g.players.length, 2)
assert.equal(b.g.difficulty, 0)
assert.equal(b.g.firstStops, true)

// Returning crews still choose their equipment directly, including on Easy.
const veteran = model()
veteran.prof.furthest = 3
check(veteran, saved)
click(veteran, 'Ride solo')
check(veteran, ['Continue', 'New ride'], 'replace')
click(veteran, 'New ride')
check(veteran, tiers, 'difficulty')
click(veteran, 'Easy')
assert.equal(veteran.screen, 'arm')

function still(t) {
  a.opts.calm = true
  a.t = t
  check(a, saved)
  return Buffer.from(c.getImageData(0, 0, 512, 288).data)
}
assert.ok(still(0).equals(still(4)), 'Reduced motion must freeze the title')
// Follow the red cloth from the collar to each tapered tip across a full flutter.
// Use the rendered menu so an occluding jacket or menu row fails this check too.
a.opts.calm = false
a.cursor = saved.indexOf('Controls')
const tips = [new Set(), new Set()]
for (let frame = 0; frame < 600; frame++) {
  a.t = frame / 60
  render(c, a)
  const { data: pixels, width } = c.getImageData(210, 176, 64, 60)
  const cloth = new Set()
  const tails = [[], []]
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] >= 145 && pixels[i + 1] < 155 && pixels[i + 2] <= 64) cloth.add(i / 4)
    // Gusts move the tails independently along both axes. Identify each
    // fold by its three fabric colors, even when the tips pass the same row.
    const rgb = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]
    if ([0xff923e, 0xff4a2c, 0xc82036].includes(rgb)) tails[0].push(i / 4)
    if ([0xff5434, 0xe22b35, 0xa31d36].includes(rgb)) tails[1].push(i / 4)
  }
  const connected = new Set([(212 - 176) * width + 262 - 210])
  for (const p of connected)
    for (const q of [p - width, p + width, p - 1, p + 1])
      if (cloth.has(q) && Math.abs((p % width) - (q % width)) <= 1) connected.add(q)
  for (const [i, tail] of tails.entries()) {
    const x = 210 + Math.min(...tail.map((p) => p % width))
    assert.ok(Math.abs(x - [212, 216][i]) <= [2, 3][i], 'Missing tip at frame ' + frame)
    const end = tail.filter((p) => p % width === x - 210)
    assert.equal(end.length, 1, 'Blunt scarf tip at x=' + x + ', frame ' + frame)
    assert.ok(connected.has(end[0]), 'Detached scarf at x=' + x + ', frame ' + frame)
    tips[i].add(end[0])
  }
}
assert.ok(
  tips.every((s) => s.size > 1),
  'Both scarf tips must flutter',
)

// The last puffs dissipate before the screen edge at maximum rightward travel.
// Re-entering the menu must not reset the pistons to a different angle.
function trainAt(t) {
  a.t = t
  render(c, a)
  return Buffer.from(c.getImageData(360, 16, 152, 140).data)
}
const moving = trainAt(0.32)
const margin = () => Buffer.from(c.getImageData(508, 16, 4, 55).data)
const sky = margin()
for (let frame = 0; frame < 120; frame++) {
  trainAt(frame / 13)
  assert.ok(margin().equals(sky), 'Smoke clipped at title edge')
}
assert.ok(moving.equals(trainAt(0.32)), 'Title train inherited another animation phase')

// A dye must reach the animated portrait itself, not just the swatch outline.
click(a, 'Skins')
const portrait = () => Buffer.from(c.getImageData(270, 68, 220, 192).data).toString('base64')
function tap(label, key) {
  const index = Number.isInteger(label) ? label : label ? choices(a).indexOf(label) : null
  const target = a.bounds.find(b => b.i === index && b.key === key)
  assert.ok(target, 'Missing ' + label + ' ' + key)
  act(a, key, index)
  render(c, a)
  checkBounds(a)
}
const mainTile = name => a.bounds.find(b => b.i === choices(a).indexOf(name) && b.key === 'click')
const stamp = label => {
  const { x, y, w, h } = mainTile(label)
  return Buffer.from(c.getImageData(x, y, w, h).data).toString('base64')
}
for (const pad of [false, true]) {
  a.padHints = pad
  render(c, a)
  tap(null, pad ? 'pilot2' : 'pilot1')
  const tiles = choices(a).slice(1, -1).map(mainTile)
  assert.equal(tiles.length, 12)
  assert.equal(new Set(tiles.map(b => b.x)).size, 3)
  assert.equal(new Set(tiles.map(b => b.y)).size, 4)
  const checkBack = () => assert.ok(a.bounds.some(b => b.key === 'Escape' && b.x < 20 && b.y < 10))
  checkBack()
  for (const key of ['KeyX', 'KeyR', 'KeyB']) assert.ok(a.bounds.some(b => b.key === key))
  // The focus must also be visible on P2's gold Save button.
  a.cursor = 1
  render(c, a)
  const idle = stamp('Save')
  a.cursor = choices(a).indexOf('Save')
  render(c, a)
  assert.notEqual(stamp('Save'), idle)
  // Every tile, including locked ones, needs a clear hit target. Compare
  // the art inside the frame independently of the hover and lock borders.
  for (const label of ['Design', 'Helmet', 'Armor', 'Visor', 'Scarf', 'Patch', 'Accessory',
    'Scenery', 'Gun skin', 'Muzzle', 'Kick trail']) {
    tap(label, 'click')
    checkBack()
    const stamps = new Set()
    for (const i of choices(a).keys()) {
      const tile = a.bounds.find(b => b.i === i && b.key === 'click')
      assert.ok(tile, label + ' missing tile ' + i)
      const x = Math.round(tile.x + tile.w / 2), y = Math.round(tile.y + tile.h / 2)
      stamps.add(Buffer.from(c.getImageData(x - 14, y - 10, 28, 20).data).toString('base64'))
    }
    assert.equal(stamps.size, choices(a).length, label + ' duplicate thumbnails')
    tap(null, 'Escape')
  }
  for (const part of ['Armor', 'Visor', 'Scarf']) {
    const shots = new Set(), icons = new Set()
    for (let i = 0; i < 13; i++) {
      tap(part, 'click')
      tap(i, 'click')
      shots.add(portrait())
      const { x, y } = mainTile(part)
      icons.add(Buffer.from(c.getImageData(x + 10, y + 3, 54, 25).data).toString('base64'))
    }
    // The default dye can share its actual color with a named swatch.
    assert.ok(icons.size >= 12, 'Stale equipped ' + part + ' thumbnail')
    assert.equal(shots.size, 13, 'Missing ' + part + ' dye')
  }
  if (a.fitting.rack.cover !== Number(pad)) tap('Title pilot', 'click')
  assert.equal(a.fitting.rack.cover, Number(pad))
  const skies = new Set()
  for (let i = 0; i < 4; i++) {
    tap('Scenery', 'click')
    tap(i, 'click')
    tap(null, 'KeyB')
    skies.add(Buffer.from(c.getImageData(0, 100, 200, 100).data).toString('base64'))
    tap(null, 'Escape')
  }
  assert.equal(skies.size, 4)
  tap('Design', 'click')
  const weapons = new Set(), rack = structuredClone(a.fitting.rack)
  for (let i = 18; i < 22; i++) {
    a.cursor = i
    for (const id of Object.keys(guns)) {
      a.t = 0.4
      render(c, a)
      checkBounds(a)
      const crop = () => Buffer.from(c.getImageData(16, 158, 116, 47).data).toString('base64')
      const still = crop()
      assert.ok(!weapons.has(still), 'Repeated weapon ' + i + ' ' + id)
      weapons.add(still)
      a.t = 1.401
      render(c, a)
      assert.notEqual(crop(), still, 'Missing shot ' + i + ' ' + id)
      tap(null, 'KeyX')
    }
  }
  assert.deepEqual(a.fitting.rack, rack)
  tap(null, 'Escape')
}
tap(null, 'Escape')
assert.ok(moving.equals(trainAt(0.32)), 'Canceled fitting leaked into the menu')

// Sample the actual frames rather than the text of a selected option.
const sample = (x, y, w, h) => Buffer.from(c.getImageData(x, y, w, h).data).toString('base64')
Object.assign(a.prof, { loopRank: 3, difficultyClears: 4 })
save(a)
click(a, 'Skins')
render(c, a)
const scenes = new Set()
for (let i = 9; i <= 12; i++) {
  tap('Scenery', 'click')
  tap(i, 'click')
  a.t = 0.1
  render(c, a)
  tap(null, 'KeyB')
  const sky = () => sample(4, 97, 168, 96)
  scenes.add(sky())
  const still = sky()
  a.t = 0.75
  render(c, a)
  assert.notEqual(still, sky(), 'Still Mythic sky ' + i)
  a.opts.calm = true
  render(c, a)
  const calm = sky()
  a.t = 2.1
  render(c, a)
  assert.equal(calm, sky(), 'Reduced motion ignored ' + i)
  a.opts.calm = false
  tap(null, 'Escape')
}
assert.equal(scenes.size, 4)
for (const pilot of [0, 1]) {
  a.padHints = !!pilot
  a.t = 1.201
  tap(null, 'pilot' + (pilot + 1))
  for (const [label, area] of [
    ['Gun skin', [58, 140, 88, 52]],
    ['Muzzle', [148, 140, 83, 52]],
    ['Kick trail', [35, 142, 80, 45]],
  ]) {
    tap(label, 'click')
    const samples = new Set()
    for (let n = 1; n <= 5; n++) {
      a.cursor = n
      render(c, a)
      checkBounds(a)
      samples.add(sample(...area))
    }
    assert.equal(samples.size, 5, 'Indistinguishable ' + label + ' styles')
    for (let i = 0; i < 8; i++) tap(null, 'KeyX')
    tap(null, 'Escape')
  }
  tap(null, 'KeyR')
  for (const label of ['Gun skin', 'Muzzle', 'Kick trail']) {
    const equipped = new Set()
    for (let i = 1; i <= 5; i++) {
      tap(label, 'click')
      tap(i, 'click')
      equipped.add(stamp(label))
    }
    assert.equal(equipped.size, 5, 'Stale equipped ' + label + ' thumbnail')
  }
  tap(null, 'KeyR')
}
tap('Save', 'click')
console.log(
  'Title checks passed. Difficulty, gear, practice, resume, reduced motion, 600 scarf frames, 120 train frames, both paint shops, 32 Mythic weapons, mixed effects and Mythic skies.',
)
