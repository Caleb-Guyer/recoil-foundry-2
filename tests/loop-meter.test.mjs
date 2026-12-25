// Check recording, clocks and transitions together without opening a window.
// This fake clock tests the counters only. It cannot measure browser speed.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { act, model, tick } from '../session.js'
import { startReplay } from './tour-kit.js'
import { recordTour } from './tour-record.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'

test('Complete recording and repeat keep unique stops, peak shots and gaps through the loop', () => {
  const tape = recordTour({ max: true, loop: true })
  const meterSource = readFileSync(new URL('tour-meter.js', import.meta.url), 'utf8')
    .replace(/^import .*\n/, '')
    .replace('export function tourMeter', 'function tourMeter')
  const app = model(),
    marks = []
  let now = 0,
    report = null,
    lagged = false
  const host = {
    __PORTABLE__: true,
    navigator: { userAgent: 'clock fixture' },
    innerWidth: 512,
    innerHeight: 288,
    startReplay,
    performance: { now: () => now, mark: (k) => marks.push(k) },
    document: { addEventListener() {}, removeEventListener() {} },
    window: {
      testPanel: {
        open() {},
        progress() {},
        terminal() {},
        frame() {},
        finish: (r) => {
          report = r
        },
      },
    },
  }
  const build = runInNewContext(meterSource + '\ntourMeter', host)
  const meter = build(app, { unlock() {} }, tape, tick, act, () => ({}))
  let sampled = false
  for (let frame = 0; frame < 60000; frame++) {
    now += 1000 / 60
    if (!lagged && app.g?.loop && app.g.level === 1 && app.screen === 'play') {
      lagged = true
      now += 120
    }
    if (!sampled && app.g?.loop && app.g.level === 24 && app.g.shots.length > 180) {
      // One empty display refresh in the middle of a long combat
      // interval must not mask it in the crowded-frame counter.
      sampled = true
      meter.begin(now, false)
      meter.paint()
      meter.end(false)
      now += 14
    }
    if (!meter.begin(now, false)) break
    meter.advance()
    if (app.g) app.g.sounds.length = 0
    app.sounds.length = 0
    meter.paint()
    meter.end(false)
  }
  assert.ok(report?.validated)
  assert.equal(report.expectedLevels, 48)
  assert.equal(report.ticks, tape.ticks)
  assert.equal(report.levels[24].stop, 25)
  assert.equal(report.levels[24].level, 1)
  assert.equal(report.levels[24].loop, 1)
  assert.equal(report.levels[24].wallOver50, 1)
  assert.equal(report.worstGaps[0].stop, 25)
  assert.equal(report.levels.at(-1).job, 'conductor')
  assert.equal(report.levels.at(-1).busyGaps, 1)
  assert.equal(report.repeat.steps, 600)
  assert.equal(Math.max(...report.levels.map((r) => r.friendly)), tape.maxShots)
  assert.ok(report.levels.some((r) => r.loop && r.busyCount > 100))
  assert.deepEqual(
    marks.filter((m) => m.startsWith('campaign-')),
    ['campaign-start', 'campaign-loop', 'campaign-end'],
  )
  assert.deepEqual(
    marks.filter((m) => m.startsWith('rf-stop-')),
    Array.from({ length: 48 }, (_, i) => 'rf-stop-' + (i + 1)),
  )
})
