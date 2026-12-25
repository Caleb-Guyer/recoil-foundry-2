// Optional short profiler for the offline benchmark. Restrict the high-rate
// scheduler trace to the opening eight stops. A full route uses frame-trace
// instead. Keep one Chrome trace line in memory at a time.
export async function profileAudioCleanup(browser) {
  const cd = await browser.newBrowserCDPSession()
  const complete = new Promise((ok) => cd.once('Tracing.tracingComplete', ok))
  await cd.send('Tracing.start', {
    traceConfig: {
      recordMode: 'recordContinuously',
      // Include the audio thread's render tasks as well as page cleanup.
      // Smaller rings can lose the campaign-start marker before stop 8.
      traceBufferSizeInKb: 262144,
      includedCategories: [
        'blink.user_timing',
        'disabled-by-default-display.framedisplayed',
        'v8',
        'toplevel',
      ],
      excludedCategories: ['*'],
    },
    transferMode: 'ReturnAsStream',
    streamFormat: 'json',
  })
  return async () => {
    await cd.send('Tracing.end')
    const { stream, dataLossOccurred } = await complete
    async function* lines() {
      let carry = ''
      for (;;) {
        const { data, base64Encoded, eof } = await cd.send('IO.read', {
          handle: stream,
          size: 1048576,
        })
        const text = base64Encoded ? Buffer.from(data, 'base64').toString() : data
        const rows = (carry + text).split('\n')
        carry = rows.pop()
        yield* rows
        if (eof) break
      }
      if (carry) yield carry
    }
    try {
      const totals = await cleanupTotals(lines())
      return { dataLossOccurred: !!dataLossOccurred, ...totals }
    } finally {
      await cd.send('IO.close', { handle: stream })
    }
  }
}

export async function cleanupTotals(lines) {
  let start
  const raw = [],
    frames = []
  for await (const row of lines) {
    if (
      !/RequestToDeleteHandlersOnMainThread|Display::FrameDisplayed|campaign-start|MajorGC/.test(
        row,
      )
    )
      continue
    const event = JSON.parse(row.trim().replace(/,$/, ''))
    if (event.name === 'campaign-start') start = event
    if (event.name === 'Display::FrameDisplayed') frames.push(event.ts)
    if (
      event.name === 'MajorGC' ||
      (event.dur && event.args?.src_func === 'RequestToDeleteHandlersOnMainThread')
    )
      raw.push(event)
  }
  if (!start) throw Error('Missing campaign start. The trace may have rolled over.')
  const present = frames.filter((t) => t >= start.ts).sort((a, b) => a - b)
  if (present.length < 2) throw Error('No display intervals recorded')
  const page = raw.filter((e) => e.pid === start.pid && e.tid === start.tid && e.ts >= start.ts)
  const spans = page
    .map((e) => ({
      kind: e.name === 'MajorGC' ? 'gc' : 'audio',
      atMs: (e.ts - start.ts) / 1000,
      elapsedMs: e.dur / 1000,
      cpuMs: e.tdur == null ? null : e.tdur / 1000,
    }))
    .sort((a, b) => a.atMs - b.atMs)
  const gaps = present.slice(1).flatMap((t, i) => {
    const duration = (t - present[i]) / 1000
    if (duration <= 25) return []
    const atMs = (present[i] - start.ts) / 1000
    return [
      {
        atMs,
        duration,
        concurrentCleanup: spans.some(
          (s) => s.kind === 'audio' && s.atMs < atMs + duration && s.atMs + s.elapsedMs > atMs,
        ),
      },
    ]
  })
  const audio = spans.filter((s) => s.kind === 'audio')
  return {
    frames: present.length,
    spans,
    gaps,
    cleanupCount: audio.length,
    maxCleanupMs: audio.length ? Math.max(...audio.map((s) => s.elapsedMs)) : null,
  }
}
