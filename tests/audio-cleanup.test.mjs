import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanupTotals } from './audio-cleanup.mjs'

test('Audio cleanup timing excludes loading, other processes and workers', async () => {
  const row = (ts, name, args = {}) => JSON.stringify({ pid: 2, tid: 1, name, ts, ...args }) + ','
  const cleanup = {
    dur: 53090,
    tdur: 10651,
    args: { src_func: 'RequestToDeleteHandlersOnMainThread' },
  }
  const r = await cleanupTotals([
    '{"traceEvents":[',
    row(0, 'task', cleanup),
    row(500000, 'campaign-start'),
    row(504000, 'task', { ...cleanup, tid: 7 }),
    row(508000, 'task', { ...cleanup, pid: 9 }),
    row(516000, 'MajorGC', { dur: 3500 }),
    row(534000, 'task', cleanup),
    ...[490000, 518000, 590000, 503000, 618000].map((t) => row(t, 'Display::FrameDisplayed')),
    ']}',
  ])
  assert.equal(r.maxCleanupMs, 53.09)
  assert.equal(r.cleanupCount, 1)
  assert.equal(r.frames, 4)
  assert.equal(r.spans.length, 2)
  assert.equal(r.spans[1].cpuMs, 10.651)
  assert.deepEqual(
    r.gaps.map((g) => g.concurrentCleanup),
    [true, false],
  )
})
test('Missing trace markers never count as a clean run', async () => {
  await assert.rejects(cleanupTotals([]), /Missing campaign start/)
  await assert.rejects(
    cleanupTotals(['{"name":"campaign-start","ts":100}']),
    /No display intervals/,
  )
})
