import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePauses } from './pause-trace.mjs'

const mark = (name, ts, dur) => ({ name, ts, dur })
const display = (ts) => mark('Display::FrameDisplayed', ts)
const data = [
  mark('rf-sample-start', 1000),
  display(15000),
  mark('WaitForVSync Sleep', 15500, 1550000),
  display(1565500),
  mark('rf-gap', 1566000),
  mark('rf-sample-end', 1600000),
]
test('a delayed display signal overlaps a marker even when the wait started before it', () => {
  const { totals, samples } = analyzePauses(data.toReversed(), [{ ms: 1550, timerTicks: 31 }])
  assert.equal(totals.compositor.maxSpacingMs, 1550.5)
  assert.equal(samples[0].inside.clockSleep.maxTaskMs, 1550)
  assert.equal(samples[0].inside.compositor.count, 0)
  assert.equal(samples[0].timerTicks, 31)
  assert.equal(samples[0].surrounding.compositor.count, 2)
})
test('missing animation callbacks do not imply an idle compositor', () => {
  const sample = analyzePauses([...data, display(800000)], [{ ms: 1550 }]).samples[0]
  assert.equal(sample.inside.compositor.count, 1)
  assert.throws(() => analyzePauses(data, []), /Incomplete/)
  assert.throws(() => analyzePauses(data.slice(0, -1), [{ ms: 1550 }]), /Incomplete/)
})
