// A dropped animation callback must never turn into a burst of unseen
// combat. Keep the ordinary fixed-step accumulator for short frame jitter.
export function frameSeconds(last, now) {
  if (!last) return 1 / 60 + 0.001
  const elapsed = now - last
  // More than four missed ticks is a stall. A 90 ms break in Chrome's
  // display clock would otherwise jump straight through a five-step burst.
  return elapsed > 4000 / 60 ? 1 / 60 : Math.max(0, elapsed / 1000)
}

// An integral-microsecond refresh period (16,666 or 16,667 us) gradually
// slips against 1/60. Even perfectly regular callbacks can then leave a
// picture on screen twice. Only phase-lock a sustained near-60 Hz clock.
// At most 0.6 ms in ten seconds is treated as quantization. Real drift,
// a missed callback, a different refresh rate or a pause uses wall time.
export function refreshClock() {
  let count = 0,
    error = 0
  return (last, now) => {
    const elapsed = frameSeconds(last, now)
    const delta = elapsed - 1 / 60
    if (!last || Math.abs(delta) >= 0.0005) {
      count = error = 0
      return elapsed
    }
    error += delta
    if (++count < 600) return elapsed
    const adjustment = Math.abs(error) <= 0.0006 ? error : 0
    count = error = 0
    return elapsed - adjustment
  }
}

// A 60 Hz display slowly crosses tick boundaries. At a boundary,
// timestamp rounding alone can alternate between zero and two steps.
// Keep the residual in the accumulator, including any debt.
export function stepsDue(lag, elapsed, speed, sinceTick = 0) {
  const step = 1 / 60,
    margin = 0.0005
  // At 240 Hz a rounded timestamp at the tick boundary can alternate
  // three and five refreshes per picture. Prefer four when the last tick
  // confirms that rhythm. Preserve every fraction of elapsed time in lag.
  if (speed === 1 && Math.abs(elapsed - step / 4) < margin && Math.abs(lag - step) < margin) {
    if (Math.abs(sinceTick - step) < margin) return 1
    if (Math.abs(sinceTick - (3 * step) / 4) < margin) return 0
  }
  if (
    speed === 1 &&
    Math.abs(elapsed - step) < margin &&
    lag >= step - margin &&
    lag < 2 * step + margin
  )
    return 1
  return Math.max(0, Math.floor((lag + 1e-8) * 60))
}

// A fresh observation of the visible canvas is delivered during the
// browser's rendering update, even if our animation callback went missing.
// Timers can buffer gamepad taps and refill music, but never advance play.
export function runFrames(surface, frame, host = globalThis, onGap, display) {
  const doc = host.document
  const watch = !!(
    (host.ResizeObserver || onGap) &&
    host.setTimeout &&
    host.clearTimeout &&
    host.performance?.now
  )
  let pending,
    timer,
    observer,
    observing = false,
    stopped = false,
    recovery = false
  let last = -Infinity,
    delivered = 0
  // A battle bitmap always arrives after the rendering update, whereas a
  // synchronous menu would replace it *inside* the next update. That
  // consumes two pictures in one refresh, then leaves an empty refresh
  // when play resumes. Give both the same window between updates.
  const channel = display && host.MessageChannel ? new host.MessageChannel() : null
  // A busy browser can deliver every message one refresh late. Keep
  // one outstanding task and update its timestamp in place, otherwise
  // every message can be discarded as stale. Hide invalidates the token.
  let queued,
    queuedAt,
    latest,
    token = 0
  if (channel)
    channel.port1.onmessage = ({ data }) => {
      if (data !== queued) return
      queued = undefined
      present(latest, false)
    }

  function arm(ms) {
    if (!watch || timer != null || doc.hidden || stopped) return
    timer = host.setTimeout(check, Math.max(1, ms))
  }
  function check() {
    timer = null
    if (doc.hidden || stopped) return
    const age = host.performance.now() - delivered
    // No layout reads or observers on the normal path.
    if (!recovery && age < 24) {
      arm(25 - age)
      return
    }
    if (!observing && host.ResizeObserver) {
      observer ??= new host.ResizeObserver(onRender)
      observing = true
      observer.observe(surface)
    }
    // Both browser rendering signals can stop while Web Audio continues.
    // Use the same timer for the 123 ms music lookahead and gamepad edges.
    if (onGap) {
      if (age >= 50) onGap()
      arm(50)
    }
  }
  function disarm() {
    if (observing) observer.disconnect()
    observing = false
    if (timer != null) host.clearTimeout(timer)
    timer = null
  }
  function present(now, alternate) {
    if (doc.hidden || stopped || now <= last) return
    last = now
    delivered = watch ? host.performance.now() : now
    if (frame(now, alternate) === false) {
      stopped = true
      disarm()
      channel?.port1.close()
      channel?.port2.close()
      if (pending != null) host.cancelAnimationFrame?.(pending)
      doc.removeEventListener?.('visibilitychange', visibility)
    }
  }
  function onRender() {
    if (!observing || doc.hidden || stopped) return
    disarm()
    recovery = true
    const now = doc.timeline?.currentTime ?? host.performance.now()
    display?.refresh(now)
    present(now, true)
    // Re-observe in a future task. Never resize the canvas or loop within
    // one rendering update. At most one animation callback stays queued.
    arm(now + 5 - host.performance.now())
  }
  function animation(now) {
    pending = null
    if (stopped || doc.hidden) return
    if (observing || recovery) disarm()
    recovery = false
    // A finished bitmap can make this rendering update. Waiting for the
    // message task costs a whole extra refresh on fast displays. Keep new
    // simulation, sound and menu work on the same turn as before.
    display?.refresh(now)
    if (channel) {
      latest = queued === undefined ? now : Math.max(latest, now)
      if (queued === undefined) {
        queuedAt = now
        queued = ++token
        channel.port2.postMessage(queued)
      } else if (now - queuedAt >= 24) {
        // The browser can keep rendering while its message queue is
        // stalled. Use those real refreshes until the task gets a turn.
        // Its eventual timestamp is deduplicated by present().
        present(now, true)
      }
    } else present(now, false)
    schedule()
  }
  function schedule() {
    if (stopped || doc.hidden) return
    if (pending == null) pending = host.requestAnimationFrame(animation)
    arm(25)
  }
  function visibility() {
    if (doc.hidden) {
      queued = undefined
      disarm()
      if (pending != null && host.cancelAnimationFrame) {
        host.cancelAnimationFrame(pending)
        pending = null
      }
      recovery = false
    } else schedule()
  }
  doc.addEventListener?.('visibilitychange', visibility)
  schedule()
}
