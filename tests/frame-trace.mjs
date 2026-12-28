// An optional independent check for a Chrome startup trace from this test.
// Reads the local trace, emits only aggregated frame timings. A headless
// Display::FrameDisplayed event is a compositor signal, not a panel measurement.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ms = (t) => Math.round(t / 10) / 100
// Keep near-25 ms refreshes on both sides of the old cutoff visible.
// Use raw microseconds. A 60 Hz period can round to 16,666 or 16,667.
const tick = 1e6 / 60
const late = tick + 500
const twoTicks = 2 * tick - 500
export function checkTrace(path) {
  const { traceEvents } = JSON.parse(readFileSync(path, 'utf8'))
  const marker = (name) => traceEvents.find((e) => e.name === name)?.ts
  const frames = traceEvents
    .filter((e) => e.name === 'Display::FrameDisplayed')
    .map((e) => e.ts)
    .sort((a, b) => a - b)
  function section(key, from, to) {
    const t0 = marker(from || key + '-start'),
      end = marker(to || key + '-end')
    if (!t0 || !(end > t0)) throw Error('Trace does not span ' + key)
    const moments = frames.filter((t) => t >= t0 && t <= end)
    if (moments.length < 2) throw Error('No compositor data for ' + key)
    const gaps = moments.slice(1).map((t, i) => t - moments[i])
    const sorted = gaps.slice().sort((a, b) => a - b)
    // Count the complete interval across a ticket choice. Splitting
    // the trace at each stop would otherwise discard that interval.
    const stops =
      key === 'campaign'
        ? traceEvents
            .filter((e) => /^rf-stop-\d+$/.test(e.name) && e.ts >= t0 && e.ts <= end)
            .sort((a, b) => a.ts - b.ts)
            .map((e) => ({
              stop: Number(e.name.slice(8)),
              atMs: ms(e.ts - t0),
              intervals: 0,
              maxMs: 0,
              overTick: 0,
              twoTicksOrMore: 0,
              over25: 0,
              over50: 0,
            }))
        : []
    let index = 0
    const pauses = []
    for (const [i, d] of gaps.entries()) {
      if (stops.length) {
        while (stops[index + 1]?.atMs <= ms(moments[i + 1] - t0)) index++
        const row = stops[index]
        row.intervals++
        row.maxMs = Math.max(row.maxMs, ms(d))
        if (d > late) row.overTick++
        if (d >= twoTicks) row.twoTicksOrMore++
        if (d > 25000) row.over25++
        if (d > 50000) row.over50++
      }
      if (d >= 100000 && pauses.length < 100)
        pauses.push({ atMs: ms(moments[i + 1] - t0), gapMs: ms(d) })
    }
    return {
      durationMs: ms(end - t0),
      frames: moments.length,
      firstMs: ms(moments[0] - t0),
      trailingMs: ms(end - moments.at(-1)),
      fps: Math.round((gaps.length * 1e8) / (moments.at(-1) - moments[0])) / 100,
      p50Ms: ms(sorted[Math.floor(sorted.length * 0.5)]),
      p95Ms: ms(sorted[Math.floor(sorted.length * 0.95)]),
      p99Ms: ms(sorted[Math.floor(sorted.length * 0.99)]),
      overTick: gaps.filter((v) => v > late).length,
      twoTicksOrMore: gaps.filter((v) => v >= twoTicks).length,
      over25: gaps.filter((v) => v > 25000).length,
      maxMs: ms(sorted.at(-1)),
      over50: gaps.filter((v) => v > 50000).length,
      over100: gaps.filter((v) => v >= 100000).length,
      pauses,
      ...(stops.length && { stops }),
    }
  }
  return {
    campaign: section('campaign'),
    ...(marker('campaign-loop') && {
      main: section('main', 'campaign-start', 'campaign-loop'),
      loop: section('loop', 'campaign-loop', 'campaign-end'),
    }),
    control: marker('control-start') ? section('control') : null,
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(JSON.stringify(checkTrace(process.argv[2]), null, 2))
