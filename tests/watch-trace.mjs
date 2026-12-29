// Summarize one continuous trace. Keep only display events, markers and long
// GPU/GC calls. The complete Chrome JSON can be larger than a JS string.
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
const names = {
  'Display::FrameDisplayed': 'compositor',
  'WinVSyncProvider::GetVSyncIntervalIfAvailable': 'query',
  'WaitForVSync Sleep': 'sleep',
  'DCompPresenter::Present': 'present',
  'DCompSurfaceImageBacking::EndDraw': 'surface',
  'DXGISwapChainImageBacking::Present': 'dxgi',
  'D3DImageBacking::PresentSwapChain': 'canvas',
}
const us = (t) => Math.round(t / 10) / 100
const round = (n) => Math.round(n * 100) / 100
const select =
  /FrameDisplayed|DCompSurfaceImageBacking::EndDraw|DCompPresenter::Present|GetVSyncIntervalIfAvailable|WaitForVSync Sleep|DXGISwapChainImageBacking::Present|D3DImageBacking::PresentSwapChain|campaign-(?:start|end|loop)|control-(?:start|end)|raw-|rf-gap|rf-stop-|thread_name/
const longDuration = /"dur"\s*:\s*[1-9]\d{4,}/
export async function* traceEvents(path) {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity })
  for await (const line of lines) {
    if (!select.test(line) && !longDuration.test(line)) continue
    const l = line
      .trim()
      .replace(/^\{"traceEvents":\s*\[\s*/, '')
      .replace(/\],\s*"metadata":.*$/, '')
      .replace(/\}\]\}$/, '}')
    if (!l.startsWith('{') || !l.includes('"ts"')) continue
    const e = JSON.parse(l.endsWith(',') ? l.slice(0, -1) : l)
    yield e
  }
}
function series(points, start, end) {
  let prev,
    first,
    max = 0,
    slowest = 0,
    n = 0,
    over50 = 0,
    over100 = 0
  const intervals = [],
    gaps = []
  for (const [ts, d] of points) {
    if (ts > end) break
    if (ts + d < start) continue
    slowest = Math.max(slowest, d)
    if (ts < start) continue
    first ??= ts
    n++
    if (prev != null) {
      const interval = ts - prev
      intervals.push(interval)
      max = Math.max(max, interval)
      if (interval > 50000) over50++
      if (interval >= 100000) {
        over100++
        gaps.push({ fromMs: us(prev - start), toMs: us(ts - start), ms: us(interval) })
      }
    }
    prev = ts
  }
  if (!n) return { count: 0, maxCallMs: us(slowest) }
  intervals.sort((a, b) => a - b)
  return {
    count: n,
    maxCallMs: us(slowest),
    leadingMs: us(first - start),
    trailingMs: us(end - prev),
    medianIntervalMs: us(intervals[Math.floor(intervals.length / 2)] || 0),
    maxIntervalMs: us(max),
    over50,
    over100,
    gaps: gaps.slice(0, 100),
  }
}
export async function analyzeTrace(events, raw, report, loss = false) {
  const streams = Object.fromEntries(Object.values(names).map((k) => [k, []]))
  const marker = {},
    threads = new Map(),
    slow = [],
    arrivals = []
  let first = Infinity,
    last = 0,
    origin
  for await (const e of events) {
    const { ts, name, tid, dur = 0 } = e
    if (name === 'thread_name') {
      threads.set(tid, e.args?.name)
      continue
    }
    if (!Number.isFinite(ts) || ts <= 0) continue
    const source = Object.hasOwn(names, name) && names[name]
    if (source) streams[source].push([ts, dur])
    if (dur >= 10000 && /gpu|v8|viz|gc/i.test(e.cat)) slow.push({ name, ts, dur, tid, cpu: e.tdur })
    if (/^(campaign|control)-(start|end)$/.test(name)) {
      marker[name] = ts
      if (name === 'campaign-start') origin = ts - 1000 * report.startup.play
    }
    if (name === 'raw-gap') arrivals.push(ts)
    if (name === 'raw-block' && origin == null && Number.isFinite(e.args?.data?.startTime))
      origin = ts - 1000 * e.args.data.startTime
    if (source || name === 'raw-block') {
      first = Math.min(first, ts)
      last = Math.max(last, ts)
    }
  }
  if (!Number.isFinite(origin) || !streams.compositor.length)
    throw Error('Missing compositor or clock markers')
  for (const list of Object.values(streams)) list.sort((a, b) => a[0] - b[0])
  arrivals.sort((a, b) => a - b)
  const rawGaps = raw.filter((e) => e.name === 'gap')
  const coverage =
    !loss &&
    marker['campaign-start'] < marker['campaign-end'] &&
    streams.compositor.some(([t]) => t >= marker['campaign-start'] && t <= marker['campaign-end'])
  const stats = (start, end) =>
    Object.fromEntries(
      Object.entries(streams).map(([key, list]) => [key, series(list, start, end)]),
    )
  function describeGap(from, to) {
    const start = origin + from * 1000,
      end = origin + to * 1000
    if (start < first - 50000 || end > last + 50000) return { covered: false }
    const calls = slow.filter((e) => e.ts < end && e.ts + e.dur > start)
    // Require actual overlap. A short call near a long compositor gap is
    // insufficient evidence. Nested scopes must not count as two stalls.
    const blocked = calls
      .filter((e) => {
        const overlap = Math.min(e.ts + e.dur, end) - Math.max(e.ts, start)
        return ['dxgi', 'canvas', 'present'].includes(names[e.name]) &&
          e.dur >= 100000 && overlap >= 0.9 * (end - start)
      })
      .sort((a, b) => b.dur - a.dur)[0]
    return {
      covered: true,
      blockedPresent: blocked ? {
        call: blocked.name,
        durationMs: us(blocked.dur),
        threadCpuMs: Number.isFinite(blocked.cpu) ? us(blocked.cpu) : null,
        resumeAfterCallMs: us(end - blocked.ts - blocked.dur),
      } : null,
      inside: stats(start + 5000, end - 5000),
      surrounding: stats(start - 30000, end + 30000),
      longCalls: calls
        .sort((a, b) => b.dur - a.dur)
        .slice(0, 15)
        .map((e) => ({
          name: e.name,
          thread: threads.get(e.tid),
          startMs: us(e.ts - origin),
          durationMs: us(e.dur),
        })),
      longTasks: report.startup.longTasks.filter(([at, d]) => at + d >= from && at <= to),
    }
  }
  const gaps = rawGaps.map((g) => ({
    ...g,
    marker: arrivals.some((t) => Math.abs(t - origin - g.at * 1000) < 10000),
    ...describeGap(g.at - g.ms, g.at),
  }))
  function section(key) {
    const start = marker[key + '-start'],
      end = marker[key + '-end']
    if (!start || !(end > start)) return null
    const result = stats(start, end)
    // Head and tail intervals also count for incident capture. For example
    // presentation may stop during the last boss and resume in the repeat.
    const output = result.compositor
    const gaps = output.gaps?.slice() || []
    const durationMs = us(end - start)
    if (!output.count && durationMs >= 100)
      gaps.push({ fromMs: 0, toMs: durationMs, ms: durationMs, boundary: 'whole' })
    if (output.leadingMs >= 100)
      gaps.unshift({ fromMs: 0, toMs: output.leadingMs, ms: output.leadingMs, boundary: 'start' })
    if (output.trailingMs >= 100)
      gaps.push({
        fromMs: durationMs - output.trailingMs,
        toMs: durationMs,
        ms: output.trailingMs,
        boundary: 'end',
      })
    return {
      durationMs: us(end - start),
      ...result,
      displayGaps: gaps.map((g) => ({
        ...g,
        ...describeGap((start - origin) / 1000 + g.fromMs, (start - origin) / 1000 + g.toMs),
      })),
    }
  }
  const blocks = raw.filter((e) => e.name === 'block')
  return {
    fullCampaignTrace: coverage,
    dataLoss: loss,
    firstTraceMs: us(first - origin),
    lastTraceMs: us(last - origin),
    markers: Object.fromEntries(Object.entries(marker).map(([k, t]) => [k, us(t - origin)])),
    campaign: section('campaign'),
    control: section('control'),
    raw: {
      blocks: blocks.length,
      stale: blocks.reduce((s, b) => s + b.stale, 0),
      maxCallbackMs: round(Math.max(0, ...blocks.map((b) => b.max), ...rawGaps.map((g) => g.ms))),
      maxHeartbeatMs: round(Math.max(0, ...blocks.map((b) => b.tmax))),
      events: raw.filter((e) => !['block', 'gap'].includes(e.name)),
      gaps,
    },
  }
}
