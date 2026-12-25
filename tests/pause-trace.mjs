// Keep all clock comparisons in Chrome's monotonic microseconds. Never retain
// command lines, machine metadata or unrelated events from a browser trace.
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
const sources = {
  'Display::FrameDisplayed': 'compositor',
  'DCompPresenter::Present': 'directComposition',
  'WinVSyncProvider::GetVSyncIntervalIfAvailable': 'displayQuery',
  'WaitForVSync Sleep': 'clockSleep',
  'D3DImageBacking::PresentSwapChain': 'canvasSwap',
}
const ms = (n) => Math.round(n / 10) / 100
function summarize(points, start, end) {
  let prev,
    count = 0,
    max = 0,
    duration = 0
  for (const [time, span] of points) {
    if (time > end) break
    if (time + span < start) continue
    if (prev !== undefined) max = Math.max(max, time - prev)
    prev = time
    duration = Math.max(duration, span)
    count++
  }
  if (!count) return { count }
  return { count, maxSpacingMs: count > 1 ? ms(max) : null, maxTaskMs: ms(duration) }
}
export function analyzePauses(events, gaps) {
  const streams = Object.fromEntries(Object.values(sources).map((k) => [k, []]))
  const marks = []
  let start, end
  for (const { name, ts, dur } of events) {
    if (name === 'rf-sample-start') start = ts
    if (name === 'rf-sample-end') end = ts
    if (name === 'rf-gap') marks.push(ts)
    const key = Object.hasOwn(sources, name) && sources[name]
    if (key) streams[key].push([ts, dur || 0])
  }
  if (start == null || !(end > start) || marks.length !== gaps.length)
    throw Error('Incomplete GPU trace or missing pause markers')
  marks.sort((a, b) => a - b)
  for (const list of Object.values(streams)) list.sort((a, b) => a[0] - b[0])
  function windowStats(begin, finish) {
    return Object.fromEntries(
      Object.entries(streams).map(([key, list]) => [key, summarize(list, begin, finish)]),
    )
  }
  const totals = windowStats(start, end)
  if (!totals.compositor.count) throw Error('No compositor events in trace')
  const samples = marks.map((ts, i) => {
    const g = gaps[i]
    // The first post-gap callback may precede its own display event. Include a
    // narrow margin on both sides and also report events strictly inside.
    const begin = ts - g.ms * 1000
    return {
      ...g,
      atMs: ms(ts - start),
      inside: windowStats(begin + 5000, ts - 5000),
      surrounding: windowStats(begin - 30000, ts + 30000),
    }
  })
  return { durationMs: ms(end - start), totals, samples }
}
export async function pauseTrace(file, gaps) {
  const events = []
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity })
  for await (const line of lines) {
    if (
      !line.startsWith('{"args"') ||
      !/rf-sample-|rf-gap|FrameDisplayed|DCompPresenter::Present|GetVSyncIntervalIfAvailable|WaitForVSync Sleep|D3DImageBacking::PresentSwapChain/.test(
        line,
      )
    )
      continue
    const { name, ts, dur } = JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line)
    events.push({ name, ts, dur })
  }
  return analyzePauses(events, gaps)
}
