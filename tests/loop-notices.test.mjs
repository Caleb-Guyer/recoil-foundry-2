import test from 'node:test'
import assert from 'node:assert/strict'
import { jobPanel } from '../view.js'
import { text, cream, mint, gold } from '../ink.js'
import { fog } from '../combat-ui.js'
import { raids } from '../raids.js'
import { nightEvents } from '../night-shift.js'

function crew(id) {
  return {
    job: 'rescue', loop: 1, width: 1620, done: 2, total: 4, contract: 'chain',
    players: [{ id: 0, x: 120, gun: 'twin' }, { id: 1, x: 240, gun: 'rail' }],
    lastShift: id, shift: { id, t: 0.1 }, toast: 'Air mail +12 scrap', toastT: 3.4,
  }
}

// Compare the entire notice lane between the two dividers, including
// the bonus row. Catch a second message underneath the expected one.
function lane() {
  return {
    pixels: new Map(),
    fillRect(x, y, w, h) {
      for (let i = x; i < x + w; i++)
        if (i > 132 && i < 379)
          for (let j = y; j < y + h; j++) this.pixels.set(j * 512 + i, this.fillStyle)
    },
  }
}
function check(g, phrase, color) {
  const actual = lane(), expected = lane()
  jobPanel(actual, g, 'Keep moving')
  text(expected, phrase, 256, g.contract ? 263 : 269, color, 1, 'center')
  if (g.contract) text(expected, 'BONUS   Chain 6 kills', 256, 275, fog, 1, 'center')
  assert.deepEqual(actual.pixels, expected.pixels, phrase)
}

test('The first return raid keeps its dodge call through the loop banner, pickup and skyhook', () => {
  const g = crew('vault')
  const hint = 'Dodge the four violet circles.'
  g.raidEvent = { kind: 'oracle', hint }
  for (const toast of ['Loop 1 / The rivals are back', 'Air mail +12 scrap', nightEvents.vault]) {
    g.toast = toast
    check(g, hint, gold)
  }
  g.raidEvent = null
  g.shift.t = 1.65
  check(g, nightEvents.vault, mint)
  g.shift = null
  check(g, 'Keep moving', cream)
})

test('Air mail cannot replace the mirror gate instruction six ticks into the event', () => {
  const g = crew('mirror')
  for (const t of [0.1, 1, 2.34]) {
    g.shift.t = t
    check(g, nightEvents.mirror, mint)
  }
  g.shift.t = 2.36
  check(g, g.toast, mint)
  g.toastT = 0
  check(g, 'Keep moving', cream)
})

test('Standard raid calls have the same priority without a bonus, and stop on victory', () => {
  const g = crew('relay')
  g.contract = null
  for (const [kind, [, hint]] of Object.entries(raids)) {
    g.raidEvent = { kind }
    check(g, hint, gold)
  }
  g.finish = 0.4
  check(g, g.toast, mint)
})
