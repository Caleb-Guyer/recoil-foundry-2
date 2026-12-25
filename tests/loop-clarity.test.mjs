import test from 'node:test'
import assert from 'node:assert/strict'
import { conductorCue } from '../conductor.js'
import { loopField } from '../loop-boss-art.js'
import { checkTrace } from './frame-trace.mjs'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('The Conductor hands the call to the next car after the last exposed pilot clears the first', () => {
  for (const dir of [-1, 1]) {
    const fast = { id: 0, hp: 2, x: 256 - 40 * dir }
    const slow = { id: 1, hp: 2, x: 256 + 37 * dir }
    const low = { dir, x: 256, y: 222, hit: 0, launch: 2 }
    const high = { dir, x: 256 - 310 * dir, y: 155, hit: 0, launch: 3 }
    const conductor = {
      called: true,
      ready: 1,
      t: 3.1,
      trains: [low, high],
      tickets: [{ sent: 0.6 }, { done: true }],
      ink: [],
    }
    const g = { players: [fast, slow], conductor }
    const jump = 'LOW TRACK   /   JUMP THE EXPRESS',
      duck = 'HIGH TRACK   /   STAY LOW'
    assert.equal(conductorCue(g), jump)
    low.hit = 2
    assert.equal(conductorCue(g), duck)
    low.hit = 0
    slow.hp = 0
    assert.equal(conductorCue(g), duck)
    slow.hp = 1
    slow.x = 256 - 37 * dir
    assert.equal(conductorCue(g), jump)
    slow.x -= dir
    assert.equal(conductorCue(g), duck)
    high.done = true
    assert.equal(conductorCue(g), 'FIRE ON GREEN   /   STOP ON RED')
    conductor.tickets.push({ high: true })
    assert.equal(conductorCue(g), 'JUMP + KICK THE HIGH TICKETS')
  }
})
test('Deck-height barbs have a filled warning and an anchored rim until spent', () => {
  const pixels = []
  const c = {
    fillRect(x, y, w, h) {
      pixels.push({ x, y, w, h, col: this.fillStyle })
    },
  }
  const hazard = { x: 240, y: 231, r: 56, at: 0, due: 1 }
  const loopBoss = { kind: 'kestrel', targets: [], t: 0.4, hazards: [hazard] }
  for (const t of [0.05, 0.95]) {
    loopBoss.t = t
    loopField(c, { loopBoss })
    assert.ok(pixels.some((p) => p.y === 231 && p.w === 113 && p.col.length === 9))
    assert.ok(pixels.some((p) => p.col === '#ff234d' && p.y === 174))
    pixels.length = 0
  }
  hazard.spent = true
  loopField(c, { loopBoss })
  assert.equal(pixels.length, 0)
})
test('A missed presentation across the loop boundary stays in the full-campaign trace', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rf2-clocks-'))
  const path = join(dir, 'rollover.json')
  try {
    const traceEvents = [
      { name: 'campaign-start', ts: 1000 },
      { name: 'rf-stop-24', ts: 1100 },
      { name: 'rf-stop-25', ts: 145000 },
      { name: 'campaign-loop', ts: 150000 },
      { name: 'campaign-end', ts: 315000 },
      ...[9000, 25000, 41000, 255000, 272000, 289000].map((ts) => ({
        name: 'Display::FrameDisplayed',
        ts,
      })),
    ]
    writeFileSync(path, JSON.stringify({ traceEvents }))
    const r = checkTrace(path)
    assert.equal(r.main.maxMs, 16)
    assert.equal(r.loop.maxMs, 17)
    assert.equal(r.campaign.over100, 1)
    assert.equal(r.campaign.maxMs, 214)
    assert.equal(r.campaign.frames, 6)
    assert.deepEqual(
      r.campaign.stops.map((s) => [s.stop, s.intervals, s.maxMs, s.over25, s.over50]),
      [
        [24, 2, 16, 0, 0],
        [25, 3, 214, 1, 1],
      ],
    )
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})
