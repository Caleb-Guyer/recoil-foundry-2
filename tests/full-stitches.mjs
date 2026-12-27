// node tests/full-stitches.mjs (requires @napi-rs/canvas)
// Capture actual low snips from full fights. Replay each lock with
// neutral inputs until a visible stitch rises, then delay the jump.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { setImmediate } from 'node:timers/promises'
import { blank } from '../catalog.js'
import { touches } from '../guardians.js'
import { playfield } from '../view.js'
import { advance } from './first-look.mjs'
import { finalSeeds } from './full-engines.mjs'
import { run } from './full-fights.mjs'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const frame = createCanvas(512, 288), c = frame.getContext('2d')

function risingStitch(pixels) {
  // Mint point, both slopes and a thick tip in the lower playfield.
  const mint = 0xffcdf449
  for (let i = 512 * 196; i < 512 * 240; i++) {
    if (pixels[i] !== mint || pixels[i + 512] !== mint) continue
    if (i % 512 < 4 || i % 512 >= 508) continue
    if (pixels[i + 4 * 512 - 4] === mint && pixels[i + 4 * 512 + 4] === mint) return true
  }
  return false
}

const report = {
  fights: 0, locks: 0, phases: new Set(), exposed: 0, hurtWithoutJump: 0,
  inactiveSamples: 0, falseTriggers: 0, missedLifts: 0,
  jumps: [15, 18, 21, 24].map(delay => ({ delay, hurt: 0, prevented: 0 })),
}

function replay(lock, at, exposed) {
  const g = structuredClone(lock), round = g.guardian.round
  let first = null
  for (let t = 0; t < 150; t++) {
    advance(g, t, () => ({ ...blank(), jump: t === at, hold: t >= at && t < at + 22 }))
    const h = g.guardian
    if (h.phrase || h.round !== round) {
      const hurt = exposed.filter(p => g.players[p.id].hp < p.hp)
      return { first, hurt }
    }
    // All branches have identical frames until the queued response.
    // Sample the neutral branch once, even after the cue retracts.
    if (at !== Infinity || t % 3) continue
    playfield(c, g)
    const bytes = frame.data()
    const seen = risingStitch(new Uint32Array(bytes.buffer, bytes.byteOffset, 512 * 288))
    if (seen) first ??= t
    // Check early wind-up and the live cut independently of the detector.
    if (h.live || h.delay - h.age >= 0.58) {
      report.inactiveSamples++
      if (seen) report.falseTriggers++
    }
  }
  assert.fail('Snip never resolved')
}

for (const seats of [1, 2]) for (const seed of finalSeeds) {
  const sampled = new Set()
  const fight = run('loom', seats, seed, {
    observe(g) {
      const h = g.guardian
      if (!h || h.attack !== 'snip' || h.phrase || h.live || h.zones.length !== 1 ||
          h.zones[0].y < 210 || sampled.has(h.round)) return
      const exposed = g.players.filter(p => p.hp && touches(null, p, h.zones[0]))
      if (!exposed.some(p => p.ground)) return
      sampled.add(h.round)
      report.phases.add(h.round < 2 ? 1 : 2)
      report.locks++
      report.exposed += exposed.length
      const control = replay(g, Infinity, exposed)
      report.hurtWithoutJump += control.hurt.length
      if (control.first == null) {
        report.missedLifts++
        return
      }
      for (const row of report.jumps) {
        const branch = replay(g, control.first + row.delay, exposed)
        row.hurt += branch.hurt.length
        row.prevented += control.hurt.filter(p => !branch.hurt.includes(p)).length
      }
    },
  })
  assert.ok(fight.cleared)
  report.fights++
  await setImmediate()
}
console.log(JSON.stringify({ ...report, phases: [...report.phases] }))
assert.ok(report.inactiveSamples && report.hurtWithoutJump)
assert.equal(report.phases.size, 2)
assert.equal(report.falseTriggers, 0)
assert.equal(report.missedLifts, 0)
for (const row of report.jumps) assert.equal(row.hurt, 0)
