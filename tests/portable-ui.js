// Only used by the offline test. The regular game never runs this code.
function boot({ expected, dictionary, keys }, play) {
  const el = (id) => document.getElementById(id)
  const set = (id, text) => {
    if (el(id).textContent !== text) el(id).textContent = text
  }
  const round = (n) => Math.round(n * 100) / 100
  const pad = (n) => String(n).padStart(2, '0')
  const clock = (ms) => pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60)
  const verify = location.hash === '#verify'
  const log = (key, value) => {
    if (verify) console.log('RF2_' + key + ' ' + JSON.stringify(value))
  }
  const show = (id) => {
    for (const part of ['start', 'run', 'result']) el(part).hidden = id !== part
  }
  const total = expected.legs?.length ?? 24
  const looped = total === 48
  const route = looped ? 'Main Line + Loop' : 'Main Line'
  set('route', route + '   /   ' + total + ' levels   /   2 pilots')
  // Each recorded menu action includes a short wait. Allow another 43 seconds
  // for setup, the ten-second repeat and the thirty-second display check.
  const menuActions = keys.length - expected.ticks
  const steps = expected.ticks + menuActions * (expected.menuTicks || 16)
  const minutes = Math.ceil((steps / 60 + 43) / 60)
  set('estimate', (minutes || (looped ? 16 : 9)) + ' minutes')
  const segments = Array.from({ length: total }, () =>
    el('track').appendChild(document.createElement('i')),
  )
  function progress(n) {
    segments.forEach((x, i) => (x.className = i < n ? 'past' : i === n ? 'next' : ''))
  }
  const diagnostics = {
    format: 1,
    visibility: [],
    resizes: [],
    timerStalls: [],
    nativeStalls: [],
    allFrameStalls: [],
    cpuThreads: navigator.hardwareConcurrency,
    approxRamGiB: navigator.deviceMemory,
    pixelRatio: devicePixelRatio,
    longTasksSupported: !!globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask'),
  }
  let report = { levels: [] },
    running = false,
    done = false,
    phase = 'setup',
    opened,
    heartbeat,
    beatTime,
    beats = 0
  let native,
    nativePhase,
    campaignStart,
    previous,
    previousWork = 0,
    prevBeats = 0,
    backup = 0,
    lastUI = 0,
    peak = 0,
    shown = 0
  let nativeMax = 0,
    frameMax = 0,
    stallCount = 0
  function saveEvent(list, entry) {
    if (list.length < 100) list.push(entry)
  }
  function onVisibility() {
    saveEvent(diagnostics.visibility, [round(performance.now()), document.visibilityState])
    set('hint', 'Tab was hidden · Repeat for clean timings')
    resetSamples()
  }
  function onResize() {
    saveEvent(diagnostics.resizes, [round(performance.now()), innerWidth, innerHeight])
  }
  function resetSamples() {
    previous = native = undefined
    backup = previousWork = 0
    beatTime = performance.now()
  }
  function start() {
    if (running) return
    running = true
    show('run')
    progress(0)
    opened = beatTime = performance.now()
    diagnostics.startedUtc = new Date().toISOString()
    if (document.hidden) onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    heartbeat = setInterval(() => {
      if (document.hidden) return
      const t = performance.now()
      if (t - beatTime > 125)
        saveEvent(diagnostics.timerStalls, { phase, at: round(t), ms: round(t - beatTime) })
      beats++
      beatTime = t
    }, 50)
    const store = new Map()
    globalThis.benchStore = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, String(value)),
    }
    window.replay = { ...expected, actions: keys.map((key) => dictionary[key]) }
    play()
  }
  // Use arrival times of accepted frames, independent of animation timestamps.
  // A gap belongs to the phase it started in. Keep the timer and both clocks
  // running across transitions, even when recovery straddles a phase change.
  function observe(t, alternate, work, level, step, screen, nextPhase = phase, stop = level) {
    if (previous != null) {
      const dt = t - previous
      if (phase === 'campaign') frameMax = Math.max(frameMax, dt)
      if (dt >= 100)
        saveEvent(diagnostics.allFrameStalls, {
          phase,
          resumedIn: nextPhase,
          level,
          stop,
          step,
          screen,
          at: round(t),
          ms: round(dt),
          previousWork: round(previousWork),
        })
    }
    // Clip the campaign maximum to the measured campaign window. This also
    // covers a recovery-only tail before the next native callback arrives.
    if (phase === 'campaign' && native != null)
      nativeMax = Math.max(nativeMax, t - Math.max(native, campaignStart))
    if (alternate) backup++
    else if (alternate !== undefined) {
      if (native != null) {
        const dt = t - native
        if (dt >= 100) {
          stallCount++
          saveEvent(diagnostics.nativeStalls, {
            phase: nativePhase,
            resumedIn: nextPhase,
            level,
            stop,
            step,
            screen,
            at: round(t),
            utc: new Date(performance.timeOrigin + t).toISOString(),
            ms: round(dt),
            timerTicks: beats - prevBeats,
            backupFrames: backup,
            previousWork: round(previousWork),
          })
          performance.mark('rf-gap')
        }
      }
      native = t
      nativePhase = nextPhase
      prevBeats = beats
      backup = 0
    }
    if (phase !== 'campaign' && nextPhase === 'campaign') campaignStart = t
    phase = nextPhase
    previous = t
    previousWork = work
  }
  function frame(t, alternate, work, r, repeating, screen) {
    if (!r) return observe(t, alternate, work, null, 0, screen)
    const stop = r.stop ?? r.level
    observe(t, alternate, work, r.level, r.steps, screen, repeating ? 'repeat' : 'campaign', stop)
    if (!repeating) peak = Math.max(peak, r.friendly)
    if (t - lastUI < 500) return
    lastUI = t
    if (stop !== shown || repeating) {
      progress(repeating ? total : stop - 1)
      shown = stop
      set(
        'stage',
        repeating
          ? 'Opening fight · 10 second repeat'
          : (r.loop ? 'Loop' : 'Main Line') +
              '   /   ' +
              pad(stop) +
              ' of ' +
              total +
              '   ·   ' +
              r.job,
      )
    }
    set('clock', clock(t - opened))
    set('live', 'Peak shots ' + peak + '   ·   Browser gaps ≥100 ms  ' + stallCount)
  }
  function terminal(t, alternate, r, screen) {
    observe(t, alternate, 0, r.level, r.steps, screen, phase, r.stop)
  }
  function finish(r) {
    progress(total)
    report = r
    if (!r.validated || r.levels.length !== total) {
      fail('The campaign diverged from the recording.')
      return
    }
    diagnostics.maxCampaignNativeMs = round(nativeMax)
    diagnostics.maxCampaignDeliveredMs = round(frameMax)
    log('WIN', [r.ticks, r.score, r.hp, r.duration])
    performance.mark('control-start')
    set('stage', 'Display check   /   Moving square')
    set('live', '30 second control · No game updates or effects')
    const c = el('rail').getContext('2d')
    let since,
      last,
      max = 0,
      frames = 0,
      over50 = 0
    function square() {
      const t = performance.now()
      if (done) return
      since ??= t
      const elapsed = t - since
      if (last != null && !document.hidden && previous != null) {
        max = Math.max(max, t - last)
        if (t - last > 50) over50++
      }
      last = t
      c.fillStyle = '#201531'
      c.fillRect(0, 0, 512, 288)
      c.fillStyle = '#5afdcd'
      c.fillRect(Math.floor(elapsed * 0.1) % 508, 142, 4, 4)
      observe(t, false, performance.now() - t, null, frames++, 'square', 'control')
      set('clock', Math.max(0, Math.ceil((30000 - elapsed) / 1000)) + ' s left')
      if (elapsed < 30000) {
        requestAnimationFrame(square)
        return
      }
      performance.mark('control-end')
      diagnostics.control = { frames, ms: round(elapsed), maxMs: round(max), over50 }
      complete()
    }
    requestAnimationFrame(square)
  }
  function download(data, type, ext) {
    const a = document.createElement('a')
    a.download =
      'RF2-coop-' + diagnostics.startedUtc.replace(/[^0-9]/g, '').slice(0, 14) + '.' + ext
    a.href = URL.createObjectURL(new Blob([data], { type }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  function fail(message) {
    if (done) return
    report.error = String(message)
    complete()
  }
  function complete() {
    if (done) return
    done = true
    clearInterval(heartbeat)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('resize', onResize)
    diagnostics.nativeStallCount = stallCount
    diagnostics.elapsedMs = round(performance.now() - opened)
    const list = report.levels
    // Weight each half by elapsed combat time. An average of the 24 level
    // rates overstates performance when a long boss fight runs slowly.
    function summarize(levels) {
      const sum = (key) => levels.reduce((n, r) => n + r[key], 0)
      return {
        combatFps: round((1000 * sum('intervalCount')) / Math.max(1, sum('sampledMs'))),
        combatOver50: sum('over50'),
        peakShots: Math.max(0, ...levels.map((r) => r.friendly || 0)),
      }
    }
    const interrupted = diagnostics.visibility.length > 0
    report.diagnostics = diagnostics
    report.summary = { ...summarize(list), interrupted }
    const { combatFps: fps, combatOver50: over50 } = report.summary
    peak = Math.max(peak, report.summary.peakShots)
    report.summary.peakShots = peak
    show('result')
    set(
      'badge',
      list.length +
        ' of ' +
        total +
        ' levels   /   ' +
        clock(diagnostics.elapsedMs) +
        '   /   Audio ' +
        (report.audio || 'unknown'),
    )
    set('headline', report.error ? 'Run stopped' : interrupted ? 'Run interrupted' : 'Run verified')
    if (!report.error) {
      if (looped) {
        const main = summarize(list.slice(0, 24))
        const loop = summarize(list.slice(24))
        report.summary.mainLine = main
        report.summary.loop = loop
        const describe = (s) =>
          s.combatFps +
          ' FPS · ' +
          s.combatOver50 +
          ' gaps over 50 ms · ' +
          s.peakShots +
          ' peak shots'
        set('halves', 'Main Line   /   ' + describe(main) + '\nLoop   /   ' + describe(loop))
        el('halves').hidden = false
      }
      set(
        'summary',
        fps +
          ' combat FPS · ' +
          over50 +
          ' combat gaps over 50 ms · ' +
          peak +
          ' peak shots. The opening fight took ' +
          list[0].matched.p95 +
          ' ms per frame at p95 and ' +
          report.repeat.matched.p95 +
          ' ms on repeat.',
      )
      set(
        'timing',
        'Longest browser callback gaps were ' +
          diagnostics.maxCampaignNativeMs +
          ' ms in the campaign and ' +
          diagnostics.control.maxMs +
          ' ms with just a moving square. Including recovery frames, the longest campaign gap was ' +
          diagnostics.maxCampaignDeliveredMs +
          ' ms.',
      )
    }
    set(
      'notice',
      report.error ||
        (interrupted
          ? 'Chrome hid the tab. Repeat with this tab visible for comparable results.'
          : diagnostics.resizes.length
            ? 'Window dimensions changed during the run. See the report for details.'
            : ''),
    )
    const rows = [
      [
        'level',
        'job',
        'scene',
        'steps',
        'fps',
        'workP95Ms',
        'maxFrameMs',
        'over50',
        'maxAnimationTimestampGapMs',
        'peakShots',
        'drawP95Ms',
        'recoveryFrames',
        'heapMiB',
        'maxMenuGapMs',
        ...(looped
          ? [
              'stop',
              'loop',
              'frames120Shots',
              'workP95Ms120Shots',
              'over25Ms120Shots',
              'maxArrivalGapMs',
              'canvasFps',
              'timeToCanvasP95Ms',
              'callbackLagP95Ms',
              'workerFrames',
              'workerReplies',
              'overBudgetToCanvas',
            ]
          : []),
      ],
    ]
    for (const r of list) {
      rows.push([
        r.level,
        r.job,
        r.scene,
        r.steps,
        r.fps,
        r.work.p95,
        r.interval.max,
        r.over50,
        r.nativeMax,
        r.friendly,
        r.draw.p95,
        r.recoveries,
        r.heap,
        r.menuGaps.max,
        ...(looped
          ? [
              r.stop,
              r.loop,
              r.busyCount,
              r.busyCount ? r.busy.p95 : '',
              r.busyGaps,
              r.wall?.max,
              r.deliveredFps,
              r.latency?.p95,
              r.callbackLag?.p95,
              r.queued,
              r.presented,
              r.overBudgetToCanvas,
            ]
          : []),
      ])
      const tr = el('rows').insertRow()
      for (const text of [
        pad(r.stop ?? r.level) + (r.loop ? '  Loop ' : '  ') + r.job,
        r.fps,
        r.work.p95 + ' ms',
        (r.latency?.p95 ?? r.work.p95) + ' ms',
        r.interval.max + ' ms',
        r.over50,
        r.nativeMax + ' ms',
        r.friendly,
      ])
        tr.insertCell().textContent = text
    }
    el('save').onclick = () => download(JSON.stringify(report, null, 2), 'application/json', 'json')
    el('csv').disabled = !list.length
    el('csv').onclick = () => download(rows.map((r) => r.join(',')).join('\r\n'), 'text/csv', 'csv')
    el('reset').onclick = () => location.reload()
    log('COMPLETE', report)
  }
  window.testPanel = {
    open: (r) => {
      report = r
    },
    progress: (r) => log('LEVEL', [r.stop ?? r.level, r.fps, r.work.p95, r.interval.max]),
    frame,
    terminal,
    finish,
  }
  window.addEventListener('error', (e) => fail(e.message))
  window.addEventListener('unhandledrejection', (e) => fail(e.reason))
  el('launch').onclick = start
  if (verify) start()
}
