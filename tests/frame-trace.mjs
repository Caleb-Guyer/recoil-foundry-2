// An optional independent check for a Chrome startup trace from this test.
// Reads the local trace, emits only aggregated frame timings. A headless
// Display::FrameDisplayed event is a compositor signal, not a panel measurement.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { traceEvents as streamTrace } from './watch-trace.mjs'

const ms = (t) => Math.round(t / 10) / 100
// Keep near-25 ms refreshes on both sides of the old cutoff visible.
// Use raw microseconds. A 60 Hz period can round to 16,666 or 16,667.
const tick = 1e6 / 60
const late = tick + 500
const twoTicks = 2 * tick - 500
export function checkTrace(path) {
  const { traceEvents } = JSON.parse(readFileSync(path, 'utf8'))
  return summarize(traceEvents)
}

// A full GPU trace can be several GB. Keep only the campaign timeline
// and long calls, without recording URLs or Chrome's process metadata.
export async function checkGpuTrace(path) {
  const timeline = [],
    calls = []
  for await (const { name, ts, dur, tdur, cat } of streamTrace(path)) {
    if (name === 'Display::FrameDisplayed' || /^(campaign-|control-|rf-stop-)/.test(name))
      timeline.push({ name, ts })
    else if (/^rf-gap-\d+$/.test(name)) {
      const gap = Number(name.slice(7))
      calls.push({ name: 'Page callback gap', ts: ts - gap, dur: gap, track: 'page' })
    } else if (dur >= 10000 && (/gpu|v8\.gc/.test(cat) || (/v8/.test(cat) && /GC/.test(name))))
      calls.push({ name, ts, dur, tdur, track: cat.includes('gpu') ? 'gpu' : 'gc' })
  }
  return summarize(timeline, calls)
}

function overlap(calls, start, end) {
  const tracks = {}
  for (const { name, track, ts, dur, tdur } of calls) {
    const span = Math.min(end, ts + dur) - Math.max(start, ts)
    // Nested GPU scopes describe the same work. Report a single scope
    // per track, preferring the more specific call on an equal overlap.
    if (span <= 0 || span < (tracks[track]?.overlapUs ?? 0)) continue
    if (span === tracks[track]?.overlapUs && dur >= tracks[track].durationUs) continue
    tracks[track] = { name, overlapUs: span, durationUs: dur, threadCpuUs: tdur }
  }
  return tracks
}

function summarize(traceEvents, calls) {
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
    const stalls = []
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
      if (calls && key === 'campaign' && d >= twoTicks)
        stalls.push({ index: i, stop: stops[index]?.stop, d })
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
      ...(calls && key === 'campaign' && {
        worstIntervals: stalls
          .sort((a, b) => b.d - a.d)
          .slice(0, 20)
          .map(({ index: i, stop, d }) => ({
            stop,
            atMs: ms(moments[i + 1] - t0),
            gapMs: ms(d),
            overlapping: overlap(calls, moments[i], moments[i + 1]),
          })),
      }),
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
  console.log(
    JSON.stringify(
      process.argv.includes('--gpu') ? await checkGpuTrace(process.argv[2]) : checkTrace(process.argv[2]),
      null,
      2,
    ),
  )
