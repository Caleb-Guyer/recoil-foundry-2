import { startReplay } from './tests/tour-kit.js'
// Loaded only by benchmarks. The same play session, renderer,
// audio graph and caches live from the first shot through the results.
const round = (n) => Math.round(n * 100) / 100
function stats(a) {
  // Summaries are computed during ticket handoff. Numeric typed-array
  // sort keeps every sample without a JS callback for each comparison.
  const s = new Float64Array(a).sort()
  const q = (p) => round(s[Math.floor(p * (s.length - 1))] || 0)
  return { p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1) }
}
export function tourMeter(a, band, recording, tick, act, scenery) {
  const { actions, seed, guns, options } = recording
  const initial = startReplay(seed, guns, options, recording.max)
  a.opts.fullStops = true
  a.g = null
  // Allow the recorded tier in the opening menus only.
  a.prof = { ...initial.profile, difficultyClears: initial.difficulty }
  a.screen = 'title'
  a.two = true
  a.t = a.age = 0
  const report = {
    browser: navigator.userAgent,
    maxBuild: !!recording.max,
    expectedLevels: recording.legs.length,
    visibilityChanges: 0,
    worstGaps: [],
    openingCargo: { ...initial.cargo },
    openingGenes: initial.players.map((p) => ({ ...p.genes })),
    viewport: [innerWidth, innerHeight],
    seed: initial.seed,
    levels: [],
    ticks: 0,
  }
  const panel = __PORTABLE__ ? window.testPanel : null
  panel?.open(report)
  report.startup = { setup: [], unlock: performance.now(), frames: [], longTasks: [] }
  if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask'))
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (report.startup.longTasks.length < 40)
          report.startup.longTasks.push([round(e.startTime), round(e.duration)])
    }).observe({ type: 'longtask', buffered: true })
  // Long task timings also include JS that runs outside animation callbacks.
  // Retain durations and callback types only, never source URLs.
  if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')) {
    report.longFrames = []
    new PerformanceObserver((list) => {
      for (const f of list.getEntries()) {
        if (report.longFrames.length >= 100) break
        report.longFrames.push({
          at: round(f.startTime),
          total: round(f.duration),
          beforeRender: f.renderStart ? round(f.renderStart - f.startTime) : null,
          scripts: f.scripts.map((s) => [
            s.invokerType,
            round(s.duration),
            round(s.forcedStyleAndLayoutDuration || 0),
          ]),
        })
      }
    }).observe({ type: 'long-animation-frame', buffered: true })
  }
  band.prepared?.then((data) => {
    report.startup.audio = [!!data, round(performance.now())]
  })
  band.unlock()
  report.startup.unlocked = round(performance.now())
  let index = 0,
    now,
    start,
    paint,
    prev,
    prevNative,
    wall,
    lastWork = 0,
    prior,
    frameSteps = 0,
    wait = 0,
    finished = false
  let ready,
    started = false,
    repeating = false,
    entryScreen,
    opening = 0
  const probe = actions.slice(0, 600)
  // Keep the same four setup intervals, ending on the core preview.
  const setup = [1, initial.difficulty, 0, 1] // Co-op, tier, P1 weapon, P2 weapon.
  const runs = new Map()
  // The page hides between callbacks. Never charge the elapsed time to a
  // menu, native callback, or the next frame that advances combat.
  function resetTiming() {
    prev = prevNative = wall = null
    report.visibilityChanges++
    for (const r of runs.values()) r.lastTime = r.lastPaint = null
  }
  document.addEventListener('visibilitychange', resetTiming)
  function finish() {
    document.removeEventListener('visibilitychange', resetTiming)
    report.validated =
      report.outcome === 'win' &&
      report.ticks === recording.ticks &&
      report.score === recording.score &&
      report.parts === recording.gear &&
      report.repeat?.steps === 600 &&
      report.levels.length === recording.legs.length &&
      recording.legs.every(([level, job, scene, steps, hp], i) => {
        const r = report.levels[i]
        return (
          r.stop === i + 1 &&
          r.loop === Math.floor(i / initial.totalLegs) &&
          r.level === level &&
          r.job === job &&
          r.scene === scene &&
          r.steps === steps &&
          r.endHP?.every((v, j) => v === hp[j])
        )
      })
    if (__PORTABLE__) {
      band.ctx?.close()?.catch(() => {})
      panel.finish(report)
    } else fetch('/result', { method: 'POST', body: JSON.stringify(report) })
    finished = true
    return false
  }
  const get = () => {
    const level = a.g.level
    if (!runs.has(level)) {
      runs.set(level, {
        level,
        stop: repeating ? 1 : report.levels.length + 1,
        loop: a.g.loop || 0,
        job: a.g.job,
        scene: a.g.scene,
        steps: 0,
        frames: 0,
        friendly: 0,
        hostile: 0,
        fx: 0,
        rafOver25: 0,
        nativeMax: 0,
        recoveries: 0,
        noStep: 0,
        matched: [],
        work: [],
        draw: [],
        interval: [],
        wall: [],
        busy: [],
        delivered: [],
        queued: 0,
        presented: 0,
        rescued: 0,
        maxRescueMs: 0,
        latency: [],
        callbackLag: [],
        firstCanvas: null,
        workerColdStarts: null,
        busyGaps: 0,
        entry: [],
        menus: [],
        menuGaps: [],
        peakHeap: 0,
        transitions: [],
      })
    }
    return runs.get(level)
  }
  function sample(r) {
    const gaps = r.interval,
      elapsed = gaps.reduce((s, x) => s + x, 0)
    const { lastTime, lastPaint, ...data } = r
    const ms = r.delivered.reduce((s, x) => s + x, 0)
    return {
      ...data,
      delivered: stats(r.delivered),
      latency: stats(r.latency),
      callbackLag: stats(r.callbackLag),
      overBudgetToCanvas: r.latency.filter((x) => x > 1000 / 60).length,
      deliveredCount: r.delivered.length,
      deliveredMs: round(ms),
      deliveredFps: ms ? round((1000 * r.delivered.length) / ms) : 0,
      deliveredOver50: r.delivered.filter((x) => x > 50).length,
      intervalCount: gaps.length,
      sampledMs: round(elapsed),
      fps: elapsed ? round((1000 * gaps.length) / elapsed) : 0,
      combined: r.steps - r.frames,
      over25: gaps.filter((x) => x > 25).length,
      over50: gaps.filter((x) => x > 50).length,
      overBudget: r.work.filter((x) => x > 1000 / 60).length,
      matched: stats(r.matched),
      work: stats(r.work),
      draw: stats(r.draw),
      interval: stats(gaps),
      wall: stats(r.wall),
      wallOver50: r.wall.filter((x) => x > 50).length,
      busyCount: r.busy.length,
      busy: stats(r.busy),
      entry: stats(r.entry),
      menus: stats(r.menus),
      menuGaps: stats(r.menuGaps),
      heap: round((performance.memory?.usedJSHeapSize || 0) / 1048576),
      scenery: scenery(),
    }
  }
  function begin(ts, alternate) {
    start = performance.now()
    now = ts
    frameSteps = 0
    if (finished) return false
    if (!started) {
      ready ??= start + 1000
      if (start < ready) return true
      if (opening < setup.length) {
        act(a, 'Enter', setup[opening])
        if (opening === 1) a.seed = seed
        opening++
        ready = start + 500
        return true
      }
      started = true
      a.g = initial
      a.prof = initial.profile
      a.screen = 'play'
      a.t = a.age = 0
      performance.mark('campaign-start')
      report.startup.reusableAudio = !!band.sourceFor
      if (__PORTABLE__ && globalThis.location?.hash === '#verify')
        console.log('RF2_SAMPLER ' + report.startup.reusableAudio)
      performance.mark('rf-stop-1')
      report.startup.play = round(start)
      wall = start
      return 'start'
    }
    // Observe callback arrival with a wall clock as well as rAF timestamps.
    // Include menus, the end of the first route and the terminal callback.
    if (wall != null) {
      const r = get()
      const gap = start - wall
      r.wall.push(gap)
      if (gap > 25 && !repeating) {
        // Use the same monotonic time as Chrome's display and GPU tracks.
        performance.mark('rf-gap-' + Math.round(gap * 1000), { startTime: start })
        const list = report.worstGaps
        if (list.length < 20 || gap > list[list.length - 1].ms) {
          list.push({
            stop: r.stop,
            step: r.steps,
            screen: a.screen,
            ms: round(gap),
            priorWork: round(lastWork),
            shots: a.g.shots.length,
            alternate,
          })
          list.sort((a, b) => b.ms - a.ms)
          if (list.length > 20) list.pop()
        }
      }
    }
    wall = start
    // Even the callback that ends the replay is a real delivery. It won't
    // reach end(), and the one starting the repeat belongs to two phases.
    if (index === (repeating ? probe : actions).length) {
      if (alternate === false) nativeArrival(get())
      if (repeating || a.g.mode !== 'win') panel?.terminal(start, alternate, get(), a.screen)
    }
    if (repeating && index === probe.length) {
      report.repeat = sample(get())
      return finish()
    }
    if (index === actions.length) {
      if (get().steps) report.levels.push(sample(get()))
      performance.mark('campaign-end')
      report.duration = round((start - report.startup.play) / 1000)
      report.ticks = report.levels.reduce((n, r) => n + r.steps, 0)
      report.outcome = a.g.mode
      report.audio = band.ctx?.state
      report.reusableAudio = !!band.sourceFor
      report.guns = a.g.players.map((p) => p.gun)
      report.cargo = Object.values(a.g.cargo || {}).reduce((n, x) => n + x, 0)
      report.mutations = a.g.players.map((p) => p.genes)
      report.parts = Object.keys(a.g.m).length
      report.hp = a.g.players.map((p) => p.hp)
      report.score = a.g.score
      if (a.g.mode !== 'win') return finish()
      // Same first ten seconds in the same tab, with no cache or heap reset.
      repeating = true
      runs.clear()
      a.g = startReplay(seed, guns, options, recording.max)
      a.prof = a.g.profile
      a.screen = 'play'
      a.check = null
      a.t = a.age = index = wait = 0
      prev = prior = prevNative = wall = null
      lastWork = 0
      return 'start'
    }
    return true
  }
  function advance() {
    if (!started) {
      tick(a, [])
      return
    }
    const command = (repeating ? probe : actions)[index]
    if (a.screen === 'play') {
      if (!Array.isArray(command)) throw Error('Expected combat at ' + index)
      const r = get()
      tick(a, command)
      r.steps++
      frameSteps++
      index++
      if (a.screen !== 'play') {
        r.endHP = a.g.players.map((p) => p.hp)
        wait = recording.menuTicks || 16
      }
    } else {
      if (Array.isArray(command)) throw Error('Unexpected menu ' + a.screen + ' at ' + index)
      tick(a, [])
      if (--wait > 0) return
      const r = get()
      const selected = performance.now()
      act(a, command.key, command.index)
      index++
      wait = recording.menuTicks || 16
      if (a.g.level !== r.level) {
        performance.mark('rf-stop-' + (r.stop + 1), { startTime: selected })
        if (r.stop === 24 && a.g.loop) performance.mark('campaign-loop')
        // Let the renderer start on the new room before sorting the previous
        // room's measurements. Keep that work inside this callback's timer.
        runs.delete(r.level)
        previousLevel = r
        report.levels.push(null)
      }
    }
  }
  function nativeArrival(r) {
    if (prevNative != null) {
      const delta = now - prevNative
      if (delta > 25) r.rafOver25++
      r.nativeMax = Math.max(r.nativeMax, round(delta))
    }
    prevNative = now
  }
  function delivered(r, done, begun) {
    if (r.lastPaint != null) r.delivered.push(done - r.lastPaint)
    r.lastPaint = done
    r.firstCanvas ??= round(done - begun)
    r.latency.push(done - begun)
  }
  // Capture the destination and time now. A reply can arrive after
  // another simulation step or be discarded on a menu change.
  function completion() {
    const r = get(),
      begun = start
    return (misses, rescued, duration) => {
      r.workerColdStarts = misses
      if (rescued) {
        r.rescued++
        r.maxRescueMs = Math.max(r.maxRescueMs, round(duration))
      }
      r.presented++
      delivered(r, performance.now(), begun)
    }
  }
  let previousLevel
  function end(alternate, drew, drawn) {
    if (previousLevel) {
      const r = previousLevel
      previousLevel = null
      const summary = sample(r)
      report.levels[r.stop - 1] = summary
      if (__PORTABLE__) panel.progress(summary)
      else if (r.level % 4 === 0)
        fetch('/progress', { method: 'POST', body: JSON.stringify(summary) })
    }
    const done = performance.now()
    if (!started) {
      const screen = a.screen + '-' + a.cursor
      if (screen !== entryScreen) report.startup.setup.push([screen, round(done - start)])
      entryScreen = screen
      panel?.frame(start, alternate, done - start, null, false, a.screen)
      return
    }
    const work = done - start
    lastWork = work
    const g = a.g,
      r = get()
    if (
      report.startup.frames.length < 8 ||
      (prev && now - prev >= 35 && report.startup.frames.length < 30)
    )
      report.startup.frames.push([r.level, r.steps, round(now), round(start), round(work)])
    const playing = a.screen === 'play'
    const changed = prior !== a.screen
    if (changed) r.transitions.push({ screen: a.screen, ms: round(work) })
    if (prev != null && (!playing || changed || prior !== 'play')) r.menuGaps.push(now - prev)
    if (playing && drew) {
      if (drew === 'queued') r.queued++
      else delivered(r, drawn ?? done, start)
    }
    if (!playing) r.menus.push(work)
    if (playing && !frameSteps) r.noStep++
    if (alternate) r.recoveries++
    else nativeArrival(r)
    if (frameSteps) {
      const interval = r.lastTime == null ? 0 : now - r.lastTime
      if (r.lastTime != null) r.interval.push(interval)
      r.lastTime = now
      r.frames++
      r.work.push(work)
      if (!alternate) r.callbackLag.push(start - now)
      if (g.shots.length >= 120) {
        r.busy.push(work)
        // At high refresh rates the previous callback may be a no-op.
        // Compare like for like with the main combat interval counter.
        if (interval > 25) r.busyGaps++
      }
      if (r.level === 1 && r.steps > 120 && r.steps <= 600) r.matched.push(work)
      r.draw.push((drawn ?? done) - paint)
      r.friendly = Math.max(r.friendly, g.shots.length)
      r.hostile = Math.max(r.hostile, g.enemy.length)
      r.fx = Math.max(r.fx, g.fx.length)
      if (!(r.frames % 60))
        r.peakHeap = Math.max(
          r.peakHeap,
          round((performance.memory?.usedJSHeapSize || 0) / 1048576),
        )
    }
    if (r.steps <= 60 && (playing || frameSteps)) r.entry.push(work)
    panel?.frame(start, alternate, work, r, repeating, a.screen)
    prev = now
    prior = a.screen
  }
  return {
    begin,
    advance,
    completion,
    pending: () => index < (repeating ? probe : actions).length,
    paint: () => {
      paint = performance.now()
    },
    end,
  }
}
