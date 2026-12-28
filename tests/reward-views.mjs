// Detached canvas regression checks for animation edges and prize art.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { act, model, tick, fusionList } from '../session.js'
import { render } from '../ui.js'
import { mods, coreKeys } from '../catalog.js'
import { text, cream, mint } from '../ink.js'
import { type, measure, ink, sun, fog } from '../panels.js'
import { mutationIds, mutations } from '../mutations.js'
import { signal } from '../signals.js'
import { guardianNames } from '../guardians.js'
import { sidingOffer } from '../sidings.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
globalThis.localStorage = { getItem: () => null, setItem: () => {} }
const c = createCanvas(512, 288).getContext('2d')
const a = model()
let frames = 0
function frame(t) {
  a.t = t
  render(c, a)
  if (['draft', 'signal', 'prize', 'splice', 'heirloom', 'vaultbook'].includes(a.screen)) {
    const nav = a.bounds.find(b => b.key === 'Escape')
    assert.ok(nav && nav.x < 20 && nav.y < 10, a.screen + ' missing top-left navigation')
  }
  frames++
}
function pixels(x, y, w, h) {
  const data = c.getImageData(x, y, w, h).data
  return (u, v) => {
    const i = 4 * (v * w + u)
    return (data[i] << 16) + (data[i + 1] << 8) + data[i + 2]
  }
}
// Compare foreground and background. A stripe cutting through a letter's
// counter can make it unreadable even when every stroke is still present.
function intact(draw, word, x, y, bg = sun, fg = ink) {
  const w = draw === type ? measure(word) : 6 * word.length - 1
  const h = draw === type ? 11 : 7
  const ref = createCanvas(w, h).getContext('2d')
  ref.fillStyle = bg
  ref.fillRect(0, 0, w, h)
  draw(ref, word, 0, 0, fg)
  assert.deepEqual(
    c.getImageData(x, y, w, h).data,
    ref.getImageData(0, 0, w, h).data,
    'Clipped or obscured on ' + a.screen + ' / ' + word,
  )
}
act(a, 'Enter', 1)
assert.equal(a.screen, 'difficulty')
act(a, 'KeyX', 0)
assert.equal(a.screen, 'arm')
act(a, 'Enter', 0)
a.prof.mail = 1
a.opts.pup = 1
a.cursor = 3
// The return turn is the tightest fit with P2 and the companion together.
frame(0.15)
assert.equal(pixels(490, 95, 1, 1)(0, 0), 0xffbd3e, 'Saw turned outside the preview')
act(a, 'Enter', 0)
for (const [id, color] of [
  ['cr_saber', 0xff8ba2],
  ['cr_void', 0xcc94ff],
]) {
  a.cursor = coreKeys.indexOf(id)
  for (let i = 0; i < 48; i++) {
    frame(i / 24)
    const pixel = pixels(350, 36, 162, 105)
    let count = 0
    for (let y = 0; y < 105; y++)
      for (let x = 0; x < 162; x++)
        if (pixel(x, y) === color) {
          count++
          assert.ok(y > 0 && y < 104 && x < 161, id + ' clipped at frame ' + i)
        }
    assert.ok(count > 30, id + ' effect missing')
  }
}
act(a, 'Enter', 0)
act(a, 'Enter', 0)
a.g.finish = 0.001
tick(a)
const g = a.g
assert.equal(a.screen, 'draft')
function checkRim(id, x, y, inner, outer) {
  const pixel = pixels(x - outer, y - outer, 2 * outer + 1, 2 * outer + 1)
  for (let v = -outer; v <= outer; v++)
    for (let u = -outer; u <= outer; u++) {
      const dist = u * u + v * v
      if (dist <= (inner + 0.5) ** 2 || dist > (outer + 0.5) ** 2) continue
      const col = pixel(u + outer, v + outer)
      // The two enamel glints intentionally sit on opposite sides of the seal.
      if (
        outer === 37 &&
        Math.abs(Math.abs(u) - 29) <= 4 &&
        Math.abs(Math.abs(v) - 22) <= 4 &&
        u * v < 0
      )
        continue
      assert.equal(col, 0xffbd3e, id + ' crossed its rim at ' + [u, v])
    }
}
a.cursor = 0
for (const [id, mod] of Object.entries(mods)) {
  if (mod[2] === 'trophy') continue
  delete g.m[id]
  g.choices[0].id = id
  frame(frames / 30)
  checkRim(id, 90, 64, 21, 23)
  const width = measure(mod[0])
  const shift = Math.max(0, Math.ceil((width - 116) / 2))
  intact(type, mod[0], Math.round(90 - shift - width / 2), 97)
}
a.screen = 'heirloom'
for (const [id, chest] of [
  ['loom', ['shears', 'mantle']],
  ['bells', ['clapper', 'choir']],
  ['mint', ['fist', 'crown']],
]) {
  g.sidingPass = id
  g.siding = { id, name: sidingOffer(g).name }
  g.guardian = { name: guardianNames[id] }
  g.chest = chest
  for (const i of [0, 1]) {
    a.cursor = i
    for (let n = 0; n < 24; n++) {
      frame(n / 10)
      checkRim(chest[i], 132 + i * 248, 79, 35, 37)
    }
  }
}
a.screen = 'signal'
g.signal = signal(g, 'duel')
frame(0)
assert.notEqual(pixels(20, 287, 1, 1)(0, 0), 0x121327, 'Landscape stopped above bottom edge')
// P2's longest mutation name sits just inside the sloping selection
// stripe. Check all three positions as the icon and the details change.
a.screen = 'splice'
g.players[1].genes = Object.fromEntries(mutationIds.map((id) => [id, 1]))
for (let slot = 0; slot < 3; slot++) {
  const options = ['arsenal', 'echo']
  options.splice(slot, 0, 'heart')
  g.splices = [{ pilot: 1, options }]
  a.cursor = slot
  for (let n = 0; n < 12; n++) {
    a.mixPage = n >= 6
    frame(n / 6)
    intact(text, 'P2', 51, 16)
    intact(type, mutations.heart[0], 51, 62 + 71 * slot)
    intact(text, 'Rank 1 > 2', 93, 83 + 71 * slot)
  }
}
// A ticket is for the next leg. Calls, Contraband and trophies still
// belong to the leg just cleared. Keep both rows clear of other controls.
function headerWord(word, right, y, color) {
  const w = word.length * 6 - 1
  const ref = createCanvas(w, 7).getContext('2d')
  ref.fillStyle = ink
  ref.fillRect(0, 0, w, 7)
  text(ref, word, 0, 0, color)
  assert.deepEqual(
    c.getImageData(right - w, y, w, 7).data,
    ref.getImageData(0, 0, w, 7).data,
    'Loop header in ' + a.screen + ' / ' + word,
  )
}
Object.assign(g, {
  loop: 12, level: 1, totalLegs: 24, scrap: 99999,
  splices: [], siding: null, guardian: null, chest: null,
})
Object.assign(a, { cursor: 0, screen: 'draft' })
frame(0)
headerWord('Loop 12', 397, 8, sun)
headerWord('Leg 2/24', 397, 22, cream)
// A full-width secret route name and an affordable redraw share this
// header with five-digit scrap and a two-digit loop and leg counter.
g.level = 20
for (const route of ['loom', 'bells', 'mint']) {
  g.sidingPass = route
  for (const chosen of [false, true]) for (const key of [null, 'ArrowUp', 'KeyQ']) {
    g.boardSiding = chosen
    g.freeRoll = chosen ? 0 : 1
    a.hoverKey = key
    frame(0)
    const label = chosen ? 'Main route' : 'Secret / ' + sidingOffer(g).name
    const cost = chosen ? 'Redraw  7' : 'Redraw free'
    intact(text, label, 190 - 3 * label.length, 14, key === 'ArrowUp' ? sun : mint)
    intact(text, cost, 301 - 3 * cost.length, 14, key === 'KeyQ' ? sun : '#222540', key === 'KeyQ' ? ink : cream)
    headerWord('Loop 12', 397, 8, sun)
    headerWord('Leg 21/24', 397, 22, cream)
    headerWord('99999 scrap', 494, 15, sun)
  }
}
a.hoverKey = null
Object.assign(g, { level: 1, sidingPass: null, boardSiding: false })
a.screen = 'signal'
g.signal = signal(g)
assert.equal(g.signal.id, 'outlaw')
frame(0)
headerWord('Loop 12  /  Leg 1 clear', 494, 8, sun)
headerWord('Loop exclusive   /   Crew gear', 494, 22, fog)
g.level = 21
g.signal = signal(g, 'night')
frame(0)
headerWord('Loop 12  /  Leg 21 clear', 494, 8, sun)
headerWord('99999 scrap', 494, 22, fog)
a.screen = 'prize'
Object.assign(g, { job: 'kraken', level: 12, prize: ['tr_pearl', 'tr_tide'] })
frame(0)
headerWord('Loop 12  /  Leg 12 clear', 494, 8, sun)
// The fusion list now spans more than one book view. Check every
// selection with partial and full recipes, including its true row ID.
Object.assign(a, { screen: 'book', fusionPage: true, swapPart: false })
for (const fitted of [[], ['pierce', 'thorns', 'big', 'impact'], Object.keys(mods)]) {
  g.m = Object.fromEntries(fitted.map(id => [id, true]))
  for (const [i, [, , name]] of fusionList(g).entries()) {
    a.cursor = i
    frame(i / 8)
    const rows = a.bounds.filter(b => b.key === 'hover')
    assert.equal(rows.length, 10)
    assert.ok(rows.every(row => row.y >= 38 && row.y + row.h <= 236))
    const active = rows.find(row => row.i === i)
    assert.ok(active)
    intact(text, name, 43, active.y + 5)
  }
}
console.log(
  'Checked previews, award rims, event art and co-op reward text in ' + frames + ' frames.',
)
