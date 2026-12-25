// Test-only observer. Read back pixels only in the untimed comparison pass.
import { replayCase } from './replay-case.js'
const round = (n) => Math.round(n * 100) / 100
function summary(ns) {
  const s = ns.slice().sort((a, b) => a - b)
  const q = (p) => round(s[Math.floor(p * (s.length - 1))])
  return { p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) }
}
export function measure(a, c, band, tapes, check) {
  const report = { browser: navigator.userAgent, viewport: [innerWidth, innerHeight], cases: [] }
  // Observe the timestamps passed to Web Audio, not timer wakeup counts.
  let lastBeat,
    beats = 0,
    longestBeat = 0,
    missedBeat = 0
  const beat = band.beat.bind(band)
  band.beat = (step, at, tick, mood) => {
    if (lastBeat && lastBeat.mood === mood && lastBeat.step + 1 === step) {
      const span = at - lastBeat.at
      longestBeat = Math.max(longestBeat, span)
      if (span > 1.5 * tick) missedBeat++
    }
    lastBeat = { step, at, mood }
    beats++
    beat(step, at, tick, mood)
  }
  let tape,
    g,
    i,
    gap,
    work,
    draw,
    sim,
    peaks,
    start,
    updateEnd,
    drawStart,
    prev,
    count,
    hashes,
    active,
    skipped,
    calls,
    nowAt,
    first,
    warmMax,
    nativeMax,
    lastNative,
    recoveries,
    heldFrame
  // In the optional trace pass, mark native callback gaps on the same clock
  // as Chrome's rendering and display events. Only count timer heartbeats.
  let previousArrival,
    heartbeats = 0,
    backup = 0,
    timer,
    workBefore = 0
  if (__PAUSES__) {
    report.callbackGaps = []
    timer = setInterval(() => heartbeats++, 50)
    performance.mark('rf-sample-start')
  }
  function startCase() {
    tape = tapes.shift()
    if (!tape) {
      if (__PAUSES__) {
        performance.mark('rf-sample-end')
        clearInterval(timer)
      }
      report.audio = band.ctx?.state || 'off'
      fetch('/result', { method: 'POST', body: JSON.stringify(report) })
      return false
    }
    g = a.g = replayCase(tape.key)
    a.two = true
    a.screen = 'play'
    a.t = a.age = 0
    i = count = 0
    gap = []
    work = []
    draw = []
    sim = []
    hashes = []
    peaks = { friendly: 0, enemy: 0, effects: 0 }
    prev = null
    lastNative = null
    nativeMax = recoveries = 0
    lastBeat = undefined
    beats = longestBeat = missedBeat = 0
    heldFrame = false
    first = warmMax = 0
    active = 0
    skipped = 0
    calls = 0
    return true
  }
  function begin(now, alternate) {
    start = performance.now()
    if (__PAUSES__) {
      if (alternate) backup++
      else {
        if (previousArrival !== undefined && start - previousArrival >= 100) {
          performance.mark('rf-gap')
          report.callbackGaps.push({
            key: tape.key,
            step: i,
            hidden: document.hidden,
            ms: round(start - previousArrival),
            timerTicks: heartbeats,
            backupFrames: backup,
            workBeforeMs: round(workBefore),
          })
        }
        previousArrival = start
        heartbeats = backup = 0
      }
    }
    if (i === tape.data.length) {
      const total = gap.reduce((a, b) => a + b, 0)
      report.cases.push({
        key: tape.key,
        nativeMax: round(nativeMax),
        recoveries,
        heldFrame,
        music: { beats, maxIntervalMs: round(longestBeat * 1000), longIntervals: missedBeat },
        output: window.inspected,
        level: g.level,
        frames: gap.length,
        steps: i,
        peaks,
        first: round(first),
        warmMax: round(warmMax),
        skipped,
        calls,
        busy: round((active * 100) / total),
        overBudget: work.filter((x) => x > 1000 / 60).length,
        fps: round((1000 * gap.length) / total),
        over25: gap.filter((x) => x > 25).length,
        over50: gap.filter((x) => x > 50).length,
        gap: summary(gap),
        work: summary(work),
        sim: summary(sim),
        draw: summary(draw),
        hashes,
      })
      if (!startCase()) return false
      return 'reset'
    }
    if (alternate) recoveries++
    else {
      if (lastNative != null && i >= tape.warm) nativeMax = Math.max(nativeMax, now - lastNative)
      lastNative = now
    }
    nowAt = now
    count = i
    return true
  }
  function end(drawn) {
    const done = performance.now()
    if (__PAUSES__) workBefore = done - start
    if (a.screen !== 'play') throw Error('Replay diverged at ' + tape.key + ' ' + i)
    if (count >= tape.warm) {
      calls++
      active += done - start
    }
    if (i === count) return
    if (!count) first = done - start
    if (count < tape.warm && prev != null) warmMax = Math.max(warmMax, nowAt - prev)
    if (count >= tape.warm && prev != null) {
      gap.push(nowAt - prev)
      skipped += i - count - 1
      work.push(done - start)
      sim.push(updateEnd - start)
      draw.push((drawn ?? done) - drawStart)
      peaks.friendly = Math.max(peaks.friendly, g.shots.length)
      peaks.enemy = Math.max(peaks.enemy, g.enemy.length)
      peaks.effects = Math.max(peaks.effects, g.fx.length)
    }
    if (!heldFrame && i >= 90 && window.holdNextFrame) {
      window.holdNextFrame()
      heldFrame = true
    }
    prev = nowAt
    if (check && i % 6 === 0) {
      const px = new Uint32Array(c.getImageData(0, 0, 512, 288).data.buffer)
      let h = 123
      for (let k = 0; k < px.length; k++) h = Math.imul(h ^ px[k], 16777619)
      hashes.push([i, h])
    }
  }
  band.unlock()
  startCase()
  return {
    begin,
    commands: () => tape.data[i++],
    pending: () => i < tape.data.length,
    update: () => {
      updateEnd = performance.now()
    },
    paint: () => {
      drawStart = performance.now()
    },
    end,
  }
}
