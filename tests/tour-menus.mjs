// Run with @napi-rs/canvas. All clicks, storage and elapsed time stay in memory.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { act, choices, model, tick } from '../session.js'
import { fittedIndex } from '../fitting.js'
import { render } from '../ui.js'
import { startReplay } from './tour-kit.js'
import { recordTour } from './tour-record.mjs'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const saves = new Map()
globalThis.localStorage = { getItem: k => saves.get(k), setItem: (k, v) => saves.set(k, v) }
const c = createCanvas(512, 288).getContext('2d')
// Use current Hard settings. The legacy stress tape enables rivalArmor,
// which the save migration deliberately clears on Continue.
const tape = recordTour({
  max: true, loop: true, options: { cores: ['cr_echo', 'cr_turret'], difficulty: 2 },
})
saves.clear()
let g = startReplay(tape.seed, tape.guns, tape.options, tape.max)
let a = Object.assign(model(), { g, prof: g.profile, two: true, screen: 'play' })
a.opts.fullStops = true
const legs = [], screens = [new Set(), new Set()]
let frames = 0, clicks = 0, stops = 0, extras = 0

function draw() {
  assert.notEqual(a.screen, 'play')
  screens[g.loop || 0].add(a.screen)
  render(c, a)
  const label = 'Leg ' + legs.length + ' / ' + a.screen
  if (a.screen !== 'title')
    assert.ok(a.bounds.some(b => b.key === 'Escape' && b.x < 20 && b.y < 10), label)
  for (const [j, b] of a.bounds.entries()) {
    const { x, y, w, h } = b
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 512 && y + h <= 288,
      label + ' offscreen ' + JSON.stringify(b))
    for (const q of a.bounds.slice(0, j))
      if (x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + h)
        assert.fail(label + ' overlap ' + JSON.stringify([b, q]))
  }
}

// Use the center of a visible control. The ticket stub is below the card
// with the same index. Its hover state must not redirect the purchase.
function tap(key, dest, index) {
  assert.notEqual(a.screen, 'play')
  for (let i = 0; i < tape.menuTicks; i++) tick(a)
  draw()
  const b = a.bounds.findLast(v => v.key === key && (index == null || v.i === index))
  assert.ok(b, 'Leg ' + legs.length + ' / ' + a.screen + ' missing ' + key + ' ' + index)
  const x = b.x + b.w / 2, y = b.y + b.h / 2
  if (Number.isInteger(b.i)) a.cursor = b.i
  a.hoverKey = key
  draw()
  const hit = a.bounds.find(v => x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h)
  assert.equal(hit?.key, key)
  assert.equal(hit.i, b.i)
  act(a, hit.key, hit.i)
  clicks++
  if (dest) assert.equal(a.screen, dest, key + ' should open ' + dest)
}

function inspect() {
  const { screen, cursor } = a
  const before = structuredClone(g)
  if (screen === 'over') {
    tap('KeyR', 'journal')
    tap('Escape', 'over')
    const options = choices(a)
    tap('feedback', 'over')
    draw()
    for (const key of ['P1', 'P2', 'pairLink'])
      assert.ok(a.bounds.some(b => b.key === key && b.i == null))
    assert.deepEqual(choices(a), options)
    // Take the real Loop or Title action with the QR still on screen.
    assert.equal(a.showPair, true)
  } else {
    tap('Escape', 'pause')
    tap('KeyR', 'journal')
    if (g.journal.length > 7) {
      const last = Math.floor((g.journal.length - 1) / 6)
      tap('older', 'journal')
      assert.equal(a.cursor, (last - 1) * 6)
      tap('newer', 'journal')
      assert.equal(a.cursor, last * 6)
    }
    tap('Escape', 'pause')
    tap('freight', 'journal')
    tap('ArrowRight', 'journal')
    assert.equal(a.freightPage, 1)
    tap('Escape', 'pause')
    tap('KeyB', 'book')
    if (choices(a).length > 10) {
      const last = choices(a).length - 1
      tap('ArrowUp', 'book')
      assert.equal(a.cursor, last)
      tap('ArrowDown', 'book')
      assert.equal(a.cursor, 0)
    }
    tap('KeyX', 'book')
    assert.equal(a.fusionPage, true)
    tap('Escape', 'book')
    assert.equal(a.fusionPage, false)
    tap('Escape', 'pause')
    const id = legs.length % 2
    tap('pilot' + (id + 1), 'mutant')
    assert.equal(a.mutantPilot, id)
    tap('click', 'mutant', 1)
    tap('KeyB', 'mutant')
    assert.equal(a.mixPage, true)
    tap('KeyQ', 'mutant')
    assert.equal(a.mutantPilot, 1 - id)
    tap('Escape', 'pause')
    if (screen === 'draft' && !g.bonus) {
      for (const [label, dest] of [['Options', 'options'], ['Controls', 'controls'], ['End ride', 'confirm']]) {
        tap('click', dest, choices(a).indexOf(label))
        tap('Escape', 'pause')
      }
    }
    tap('Escape', screen)
  }
  assert.equal(a.cursor, cursor)
  assert.equal(a.g, g)
  assert.deepEqual(g, before, 'Menu navigation changed the ride at leg ' + legs.length + ' / ' + screen)
}

// Reload the checkpoints at different stages of a stop, including one
// where an extra has already been paid for but the free ticket is pending.
const reloaded = new Set()
function reload() {
  const screen = a.screen
  const id = screen === 'signal' ? g.signal.id : screen === 'draft' && g.bonus ? 'extra' : screen
  if (!g.loop || !['outlaw', 'extra', 'prize', 'night'].includes(id) || reloaded.has(id)) return
  const state = g => [g.loop, g.level, g.players.map(p => p.hp), g.score, g.scrap,
    g.signal?.id, g.prize, g.choices.map(v => v.id), !!g.bonus, g.m, g.contraband]
  const expected = state(g)
  tap('Escape', 'pause')
  tap('click', 'title', choices(a).indexOf('Save + quit'))
  a = model()
  tap('click', screen, choices(a).indexOf('Continue'))
  g = a.g
  assert.ok(a.two)
  assert.deepEqual(state(g), expected)
  reloaded.add(id)
}

// Reuse recorded combat inputs. Make every choice via the rendered buttons
// instead of injecting Enter or buying from a preselected keyboard row.
for (const command of tape.actions) {
  if (Array.isArray(command)) {
    assert.equal(a.screen, 'play')
    tick(a, command)
    a.sounds.length = g.sounds.length = 0
    frames++
    if (a.screen !== 'play') {
      const summary = [g.level, g.job, g.scene, frames, g.players.map(p => p.hp)]
      assert.deepEqual(summary, tape.legs[legs.length])
      legs.push(summary)
      // This detached surface has no browser presentation step. Release
      // the previous leg's native draw list and let Node run finalizers
      // between legs, without advancing the simulation or skipping checks.
      c.canvas.width = 512
      await new Promise(resolve => setImmediate(resolve))
      frames = 0
    }
  } else {
    inspect()
    reload()
    assert.ok(['Enter', 'KeyX'].includes(command.key))
    const extra = command.key === 'KeyX'
    const part = extra && g.choices[command.index].id
    tap(extra ? 'KeyX' : 'click', extra ? 'draft' : null, command.index)
    assert.ok(!a.showPair)
    if (extra) {
      assert.ok(g.m[part])
      extras++
    }
    stops++
  }
}
assert.equal(a.screen, 'over')
assert.equal(g.job, 'conductor')
assert.equal(g.mode, 'win')
inspect()
assert.equal(reloaded.size, 4)
assert.equal(legs.length, 48)
assert.equal(g.profile.miles, 48)
assert.equal(g.score, tape.score)
assert.equal(Object.keys(g.m).length, tape.gear)
assert.equal(g.contraband.length, 3)
for (const visited of screens)
  for (const id of ['draft', 'signal', 'prize', 'options', 'controls', 'confirm', 'journal', 'book', 'mutant', 'over'])
    assert.ok(visited.has(id), 'Missing ' + id)

// Use the actual loop clear to unlock Wyrmfire. Check that the live shop
// accepts it, the preview opens, and leaving without saving keeps the outfit.
tap('click', 'title', choices(a).indexOf('Title'))
assert.ok(!a.showPair)
tap('click', 'records', choices(a).indexOf('Career'))
for (let i = 1; i <= 4; i++) {
  tap('tab:' + i, 'records')
  assert.equal(a.tab, i)
}
tap('Escape', 'title')
const wardrobe = structuredClone(a.wardrobe)
tap('click', 'skins', choices(a).indexOf('Skins'))
tap('click', 'skinGrid', choices(a).indexOf('Helmet'))
const hat = choices(a).findIndex(item => item.name === 'Wyrmfire')
assert.ok(hat >= 0)
tap('click', 'skins', hat)
assert.equal(fittedIndex(a.fitting, 'Helmet'), hat)
tap('KeyB', 'skins')
assert.equal(a.fitting.preview, true)
tap('Escape', 'skins')
tap('Escape', 'title')
assert.deepEqual(a.wardrobe, wardrobe)
const loaded = model()
assert.ok(loaded.owned.has('hat' + hat))
assert.deepEqual(loaded.wardrobe, wardrobe)
console.log(legs.length, 'legs,', stops, 'decisions,', extras, 'extras,', clicks, 'menu clicks, score', g.score)
