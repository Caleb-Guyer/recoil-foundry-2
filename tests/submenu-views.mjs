// Detached canvas only. Run with @napi-rs/canvas available.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { drawHero } from '../actors.js'
import { guns } from '../catalog.js'
import { act, cargoPages, model } from '../session.js'
import { text, cream } from '../ink.js'
import { render } from '../ui.js'
import { start, addFoe } from '../run.js'
import { practiceBosses } from '../practice.js'
import { at, machine } from '../view.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: { getItem: () => null, setItem() {} },
})
const a = model()
const c = createCanvas(512, 288).getContext('2d')
const sprite = createCanvas(512, 288).getContext('2d')
sprite.imageSmoothingEnabled = false

// Compare the opaque part of the sprite against its final, composited portrait.
// Include the moving tips instead of using an average pixel count per pose.
function intact(label, x, y, zoom, draw) {
  sprite.clearRect(0, 0, 512, 288)
  at(sprite, x, y, zoom, draw)
  const expected = sprite.getImageData(x - 80, y - 80, 160, 160).data
  const actual = c.getImageData(x - 80, y - 80, 160, 160).data
  for (let i = 0; i < expected.length; i += 4) {
    if (expected[i + 3] !== 255) continue
    // A rotated edge can round by one channel step over the scenery.
    for (let j = i; j < i + 3; j++)
      if (Math.abs(actual[j] - expected[j]) > 1)
        assert.fail(
          label +
            ' clipped at ' +
            (x - 80 + ((i / 4) % 160)) +
            ',' +
            (y - 80 + Math.floor(i / 640)),
        )
  }
}

a.screen = 'pause'
for (const duo of [false, true]) {
  const g = start(714831, duo ? ['rivet', 'rail'] : ['rivet'], a.prof)
  a.g = g
  for (const gun of Object.keys(guns)) {
    for (const p of g.players) p.gun = gun
    for (let frame = 0; frame < 24; frame++) {
      a.t = frame / 21
      render(c, a)
      for (const { id } of g.players) {
        const y = duo ? 70 + 58 * id : 87
        intact(gun + ' P' + (id + 1), 208, y, 2, () =>
          drawHero(sprite, { id, gun, vx: 0, ground: true, angle: -0.21 }, a.t),
        )
      }
    }
  }
}

// A longer imported seed and a two-line tip must leave the adjacent labels intact.
Object.assign(a.g, { heirlooms: ['shears', 'clapper', 'crown'], rideTicks: 100000 })
render(c, a)
const region = (x, y, w, h) => Buffer.from(c.getImageData(x, y, w, h).data)
const danger = region(94, 207, 55, 7)
const button = a.bounds.find((b) => b.key === 'heirlooms')
const heirlooms = region(button.x, button.y, button.w, button.h)
a.g.seed = 4294967295
a.g.guardian = {
  name: 'Seam Ripper',
  hint: 'Wait for the two white bars to clear and listen for the click.',
}
render(c, a)
assert.ok(danger.equals(region(94, 207, 55, 7)), 'Seed overlaps danger')
assert.ok(
  heirlooms.equals(region(button.x, button.y, button.w, button.h)),
  'Tip overlaps heirlooms',
)
assert.deepEqual(
  a.bounds.find((b) => b.key === 'heirlooms'),
  button,
)
assert.ok(a.bounds.some((b) => b.key === 'KeyR' && b.y === 174))
a.g.guardian = null
a.screen = 'finals'
a.cursor = practiceBosses.indexOf('kraken')
const preview = {
  m: {},
  players: [{ hp: 1, x: 100, y: 124 }],
  foes: [],
  level: 18,
  uid: 0,
  rng: 321,
}
const diver = addFoe(preview, 'kraken', 256, 124, false, 0)
for (let frame = 0; frame < 90; frame++) {
  a.t = frame / 20
  render(c, a)
  intact('Bell Diver', 356, 92, 1, () => {
    sprite.translate(-256, -124)
    machine(sprite, preview, diver, a.t)
  })
}

Object.assign(a, { screen: 'records', tab: 0, cursor: 0, t: 0, until: 0 })
const finalRank = () => {
  render(c, a)
  return Buffer.from(c.getImageData(178, 223, 334, 37).data)
}
const normal = finalRank()
a.until = 4
a.notice = 'CAREER MERGED   BEST RECORDS KEPT'
assert.ok(normal.equals(finalRank()), 'Career notices must not cover the Chief rank')

// Visiting another page or revisiting a moving preview must not change its calm pose.
a.until = 0
function frameAt(t, calm) {
  a.t = t
  a.opts.calm = calm
  render(c, a)
  return Buffer.from(c.getImageData(0, 0, 512, 288).data)
}
for (const [screen, tab, rows] of [
  ['options', 0, 6],
  ['difficulty', 0, 4],
  ['controls', 0, 1],
  ['pause', 0, 1],
  ['records', 0, 1],
  ['records', 1, 8],
  ['records', 2, 1],
  ['records', 3, 14],
  ['records', 4, 9],
  ['finals', 0, practiceBosses.length],
]) {
  for (let cursor = 0; cursor < rows; cursor++) {
    Object.assign(a, { screen, tab, cursor })
    const still = frameAt(0, true)
    frameAt(0.33, false)
    assert.ok(
      still.equals(frameAt(2, true)),
      'Unstable calm pose on ' + screen + ' ' + tab + '/' + cursor,
    )
  }
}
a.screen = 'confirm'
a.opts.calm = false
a.g.players[0].gun = 'rivet'
render(c, a)
const track = region(280, 244, 232, 16)
for (const gun of Object.keys(guns)) {
  a.g.players[0].gun = gun
  for (let j = 0; j < 12; j++) {
    a.t = j / 14
    render(c, a)
    assert.ok(track.equals(region(280, 244, 232, 16)), gun + ' clips through confirm track')
  }
}

// Compare with a bare deck at the same instant. No weapon should dip into
// the rail, touch the other pilot or be cut off by the right edge.
Object.assign(a, { screen: 'over', cursor: 0 })
for (const duo of [false, true]) {
  const g = (a.g = start(812238, duo ? ['rail', 'twin'] : ['twin'], a.prof))
  Object.assign(g, { scene: 10, level: 24, job: 'ghost', xpGain: 1120 })
  for (const mode of ['dead', 'win']) {
    g.mode = mode
    const players = g.players
    const edges = [
      [279, 80, 7, 72],
      [504, 80, 8, 72],
    ]
    if (duo) edges.push([388, 80, 6, 72])
    for (let j = 0; j < 12; j++) {
      a.t = j / 14
      g.players = []
      render(c, a)
      const deck = region(280, 152, 232, 13)
      const empty = edges.map((box) => region(...box))
      g.players = players
      for (const gun of Object.keys(guns)) {
        for (const p of players) p.gun = gun
        render(c, a)
        assert.ok(deck.equals(region(280, 152, 232, 13)), gun + ' overlaps results track')
        edges.forEach((box, i) =>
          assert.ok(empty[i].equals(region(...box)), gun + ' touches results edge ' + i),
        )
      }
    }
  }
}
a.g.unlock = ['rail', 'saw', 'forge', 'twin', 'swarm', 'maul', 'cr_pack', 'cr_echo']
render(c, a)
const last = region(20, 239, 100, 15)
a.g.unlock.push('cr_void')
render(c, a)
assert.ok(!last.equals(region(20, 239, 100, 15)), 'Missing ninth unlock')

// Loop, leg and origin seed all have to fit next to the page arrows and
// the 24-stop progress track. Neither should change with the seed length.
Object.assign(a.g, {
  origin: { seed: 4294967295 },
  loop: 12,
  difficulty: 3,
  level: 24,
  job: 'conductor',
  journal: [],
})
Object.assign(a, { screen: 'journal', cursor: 0, freightPreview: true })
function header(seed) {
  a.g.origin.seed = seed
  render(c, a)
  return [region(0, 0, 310, 38), region(310, 0, 202, 38)]
}
for (const padHints of [false, true]) {
  a.padHints = padHints
  for (const screen of ['journal', 'over']) {
    a.screen = screen
    const states = screen === 'journal' ? Array.from({ length: cargoPages }, (_, i) => i) : ['win', 'dead']
    for (const state of states) {
      if (screen === 'journal') a.freightPage = state
      else a.g.mode = state
      const [left, detail] = header(4294967295)
      const [short, changed] = header(1)
      assert.ok(left.equals(short), screen + ' seed overlaps the navigation or track')
      assert.ok(!detail.equals(changed), screen + ' must still show the seed')
    }
  }
}

a.screen = 'pause'
render(c, a)
const trackOnLoop = region(0, 0, 290, 38)
const loopLabel = region(340, 0, 154, 38)
a.g.loop = 1
render(c, a)
assert.ok(trackOnLoop.equals(region(0, 0, 290, 38)), 'Pause loop number touches the leg track')
assert.ok(!loopLabel.equals(region(340, 0, 154, 38)), 'Pause hides the loop number')

// The journal returns to its source screen, even after the train stops.
Object.assign(a.g, { cargo: {}, choices: [{ id: 'bounce' }] })
for (const [source, label] of [['pause', 'To pause menu'], ['draft', 'To tickets'], ['over', 'To results']]) {
  const width = label.length * 6 - 1
  sprite.fillStyle = '#0c0e20'
  sprite.fillRect(0, 0, width, 7)
  text(sprite, label, 0, 0, cream)
  const match = Buffer.from(sprite.getImageData(0, 0, width, 7).data)
  for (const padHints of [false, true]) {
    for (const freightPreview of [false, true]) {
      Object.assign(a, { screen: 'journal', cursor: 0, padHints, fromJournal: [source, 0], freightPreview })
      render(c, a)
      const b = a.bounds.find((q) => q.key === 'KeyR')
      assert.ok(b, 'No journal return target')
      const x = b.x + b.w - 10 - width
      assert.ok(match.equals(region(x, 270, width, 7)), 'Wrong journal destination for ' + source)
      act(a, 'KeyR')
      assert.equal(a.screen, source)
    }
  }
}
console.log('Pause, practice, career notices, calm previews, journal returns and results passed.')
