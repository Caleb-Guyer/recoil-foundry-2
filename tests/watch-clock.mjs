// Diagnostic mode only. No external scripts or test input. Observe a separate
// animation callback before the game can drop duplicate timestamps. This loop
// never updates or paints the game. The 50 ms heartbeat runs on the page thread.
import { writeFileSync, appendFileSync } from 'node:fs'
function monitor() {
  let last,
    stamp,
    beats = 0,
    previousBeats = 0,
    timer = performance.now(),
    bucket = timer,
    stale = 0,
    n = 0,
    max = 0,
    imax = 0,
    tmax = 0,
    arrivalMax = 0,
    timerMax = 0,
    hide = 0,
    wasHidden = document.hidden
  const send = (name, data) => console.log('RF_CLOCK ' + JSON.stringify({ name, ...data }))
  function watch(t) {
    const now = performance.now()
    if (last != null) {
      const gap = now - last
      if (t <= stamp) stale++
      max = Math.max(max, gap)
      arrivalMax = Math.max(arrivalMax, gap)
      imax = Math.max(imax, t - stamp)
      if (gap >= 100 || t - stamp >= 100) {
        performance.mark('raw-gap')
        send('gap', {
          at: now,
          ms: gap,
          delta: t - stamp,
          late: now - t,
          beats: beats - previousBeats,
          hidden: document.hidden || wasHidden,
        })
      }
    }
    wasHidden = document.hidden
    last = now
    stamp = t
    previousBeats = beats
    n++
    requestAnimationFrame(watch)
  }
  for (const name of [
    'contextlost',
    'contextrestored',
    'visibilitychange',
    'freeze',
    'resume',
    'pagehide',
    'pageshow',
  ]) {
    window.addEventListener(
      name,
      () => {
        performance.mark('raw-' + name)
        send(name, { at: performance.now(), hidden: document.hidden })
        if (name === 'visibilitychange') {
          hide++
          wasHidden = true
        }
      },
      true,
    )
  }
  setInterval(() => {
    const now = performance.now()
    tmax = Math.max(tmax, now - timer)
    timerMax = Math.max(timerMax, now - timer)
    timer = now
    beats++
    if (now - bucket >= 5000) {
      performance.mark('raw-block')
      send('block', {
        at: now,
        start: bucket,
        n,
        max,
        imax,
        stale,
        tmax,
        arrivalMax,
        timerMax,
        hide,
      })
      bucket = now
      n = stale = max = imax = tmax = 0
    }
  }, 50)
  requestAnimationFrame(watch)
}

export async function watchClock(browser, page) {
  await page.addInitScript(monitor)
  const trace = await browser.newBrowserCDPSession()
  const end = new Promise((ok) => trace.once('Tracing.tracingComplete', ok))
  let usage = 0,
    incident = false,
    stopping,
    delay
  const raw = []
  function stop() {
    return (stopping ??= trace.send('Tracing.end').then(() => end))
  }
  // Preserve the incident before the ring rolls over. Continue recording
  // the remainder of the replay when space permits. No clock flags.
  function checkBuffer() {
    if (incident && usage >= 0.7 && !delay)
      delay = setTimeout(() => {
        stop().catch(() => {})
      }, 2000)
  }
  trace.on('Tracing.bufferUsage', (d) => {
    usage = Math.max(usage, d.percentFull ?? d.value ?? 0)
    checkBuffer()
  })
  page.on('console', (m) => {
    const msg = m.text()
    if (!msg.startsWith('RF_CLOCK ')) return
    const e = JSON.parse(msg.slice('RF_CLOCK '.length))
    raw.push(e)
    if (e.name === 'gap') {
      console.log('Animation gap', JSON.stringify(e))
      if (e.ms >= 1000 && !e.hidden) {
        incident = true
        checkBuffer()
      }
    }
  })
  await trace.send('Tracing.start', {
    traceConfig: {
      recordMode: 'recordContinuously',
      traceBufferSizeInKb: 393216,
      includedCategories: [
        'gpu',
        'blink.user_timing',
        'disabled-by-default-display.framedisplayed',
        'disabled-by-default-v8.gc',
      ],
      excludedCategories: ['*'],
    },
    bufferUsageReportingInterval: 5000,
    transferMode: 'ReturnAsStream',
    streamFormat: 'json',
  })
  return {
    cancel() {
      clearTimeout(delay)
    },
    async save(path) {
      clearTimeout(delay)
      const { stream, dataLossOccurred } = await stop()
      if (!stream) throw Error('Missing Chrome trace stream')
      writeFileSync(path, '')
      try {
        for (;;) {
          const { data, base64Encoded, eof } = await trace.send('IO.read', {
            handle: stream,
            size: 1048576,
          })
          appendFileSync(path, Buffer.from(data, base64Encoded ? 'base64' : 'utf8'))
          if (eof) break
        }
      } finally {
        await trace.send('IO.close', { handle: stream })
      }
      return { raw, usage, dataLossOccurred: !!dataLossOccurred }
    },
  }
}
