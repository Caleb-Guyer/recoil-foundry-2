import test from 'node:test'
import assert from 'node:assert/strict'
import { frameSeconds, refreshClock, runFrames, stepClock, stepsDue } from '../display.js'
import { Soundtrack } from '../audio.js'

test('A long nominal 60 Hz ride never skips a tick on rounded Chromium clocks', () => {
  for (const period of [16.666, 1000 / 60, 16.667]) {
    const elapsed = refreshClock()
    let last = 0,
      lag = 0
    for (let i = 0; i < 72000; i++) {
      const now = Math.round((173 + period * i) * 10) / 10
      const dt = elapsed(last, now)
      lag += dt
      assert.equal(stepsDue(lag, dt, 1), 1)
      lag -= 1 / 60
      last = now
    }
    assert.ok(Math.abs(lag) < 0.002)
  }
})

test('rounded 240 Hz clock edges stay four refreshes apart on either side of a tick', () => {
  for (const offset of [0, 0.0001, 0.0041]) {
    let lag = offset,
      last = 1000,
      lastTick = last
    for (let i = 1; i <= 48000; i++) {
      const now = Math.round((1000 + i * (1000 / 240) + 0.15 * Math.sin(i * 1.91)) * 10) / 10
      const dt = (now - last) / 1000
      last = now
      lag += dt
      const n = stepsDue(lag, dt, 1, (now - lastTick) / 1000)
      assert.equal(n, i % 4 === 0 ? 1 : 0)
      if (n) lastTick = now
      lag -= n / 60
      assert.ok(lag >= -0.0005 && lag <= 1 / 60 + 0.0005)
    }
  }
})

test('fast combat draws each owed tick separately and catches up after an isolated gap', () => {
  for (const gap of [16.67, 20.83, 25, 33.34, 45.7, 50.03, 66.6, 100, 116.66, 725, 1187.5]) {
    for (let phase = 0; phase < 4; phase++) {
      const due = stepClock()
      let now = 100,
        tick = now,
        lag = 0.001,
        elapsed = lag,
        count = 0
      function frame(ms) {
        const dt = frameSeconds(now, now + ms)
        now += ms
        elapsed += dt
        lag += dt
        const n = due(lag, dt, 1, (now - tick) / 1000, true)
        if (n) {
          assert.equal(n, 1, 'combined ticks after ' + gap)
          assert.ok(now - tick >= 12, 'rushed pose after ' + gap)
          tick = now
          lag -= n / 60
          count += n
        }
      }
      for (let i = 0; i < 32 + phase; i++) frame(1000 / 240)
      frame(gap)
      for (let i = 0; i < 72; i++) frame(1000 / 240)
      assert.equal(count, Math.floor((elapsed + 1e-8) * 60))
    }
  }
})

test('recovery cannot accumulate a backlog on a slower clock or leak into menus', () => {
  for (const [playing, speed, dt] of [[true, 1, 1 / 60], [false, 1, 1 / 240], [true, 0.7, 1 / 240]]) {
    const due = stepClock()
    for (let i = 0; i < 8; i++) due(0, 1 / 240, 1, 0, true)
    assert.equal(due(0.051, 0.05, 1, 0.05, true), 1)
    const lag = 0.051 - 1 / 60 + dt * speed
    assert.equal(due(lag, dt, speed, dt, playing), stepsDue(lag, dt, speed, dt))
  }
  const normal = stepClock()
  for (let i = 0; i < 120; i++) normal(1 / 60, 1 / 60, 1, 1 / 60, true)
  assert.equal(normal(0.051, 0.05, 1, 0.05, true), 3)
})

test('drift, missed callbacks and speed changes still follow elapsed time', () => {
  for (const period of [4.166, 4.167, 4.2, 1000 / 144, 1000 / 120, 1000 / 360]) {
    let lag = 0,
      elapsed = 0,
      tick = 0,
      count = 0
    for (let i = 1; i <= 48000; i++) {
      const dt = (period * (i % 997 ? 1 : 3)) / 1000
      const speed = i % 2000 < 150 ? 0.7 : 1
      elapsed += dt * speed
      lag += dt * speed
      tick += dt
      const n = stepsDue(lag, dt, speed, tick)
      if (n) tick = 0
      count += n
      lag -= n / 60
      assert.ok(Math.abs(count - elapsed * 60) < 1.04)
    }
  }
})

test('Do not correct real speed differences, missed refreshes or pause recovery', () => {
  for (const rate of [59.94, 60.01, 75, 90, 120, 144, 240]) {
    let last = 100
    const elapsed = refreshClock()
    for (let i = 1; i < 36000; i++) {
      const now = 100 + Math.round((i * 10000) / rate) / 10
      assert.equal(elapsed(last, now), frameSeconds(last, now))
      last = now
    }
  }
  const elapsed = refreshClock()
  for (let i = 0; i < 599; i++) elapsed(1, 17.666)
  assert.equal(elapsed(1, 35), 0.034)
  assert.equal(elapsed(35, 1535), 1 / 60)
  assert.equal(elapsed(0, 1500), frameSeconds(0, 1500))
})

// Timers, animation requests and rendering opportunities can each advance
// independently. This keeps the starvation tests deterministic on any host.
function display({
  observer = true,
  stopAfter = Infinity,
  onFrame,
  keepMusic,
  channel,
  refresh,
} = {}) {
  const surface = {}
  const calls = []
  let now = 0,
    request,
    timer,
    observation,
    visibility,
    observations = 0
  const document = {
    hidden: false,
    timeline: { currentTime: 0 },
    addEventListener(name, cb) {
      assert.equal(name, 'visibilitychange')
      visibility = cb
    },
    removeEventListener(name, cb) {
      assert.equal(name, 'visibilitychange')
      assert.equal(cb, visibility)
      visibility = undefined
    },
  }
  const host = {
    MessageChannel:
      channel &&
      class {
        constructor() {
          this.port1 = { close: () => channel.closed++ }
          this.port2 = {
            close: () => channel.closed++,
            postMessage: (data) => channel.push(() => this.port1.onmessage({ data })),
          }
        }
      },
    document,
    performance: { now: () => now },
    requestAnimationFrame(cb) {
      assert.equal(request, undefined, 'duplicate animation chain')
      request = cb
      return 0 // Zero is a valid request id.
    },
    cancelAnimationFrame() {
      request = undefined
    },
    setTimeout(cb, delay) {
      assert.equal(timer, undefined, 'duplicate timeout')
      assert.ok(delay > 0)
      timer = { cb, due: now + delay }
      return 1
    },
    clearTimeout() {
      timer = undefined
    },
    ResizeObserver:
      observer &&
      class {
        constructor(cb) {
          this.cb = cb
        }
        observe(target) {
          assert.equal(target, surface)
          assert.equal(observation, undefined)
          observations++
          observation = this.cb
        }
        disconnect() {
          observation = undefined
        }
      },
  }
  runFrames(
    surface,
    (t, alternate) => {
      calls.push([t, alternate])
      onFrame?.(now)
      return calls.length < stopAfter
    },
    host,
    keepMusic && (() => keepMusic(now)),
    channel && { refresh: refresh || (() => {}) },
  )
  return {
    calls,
    get observations() {
      return observations
    },
    get observation() {
      return observation
    },
    get request() {
      return request
    },
    get timer() {
      return timer
    },
    get listening() {
      return !!visibility
    },
    advance(ms) {
      const end = now + ms
      while (timer && timer.due <= end) {
        const { cb, due } = timer
        now = due
        timer = undefined
        cb()
      }
      now = end
    },
    native(timestamp = now) {
      const cb = request
      request = undefined
      document.timeline.currentTime = timestamp
      cb(timestamp)
    },
    render() {
      document.timeline.currentTime = now
      observation?.()
    },
    hidden(value) {
      document.hidden = value
      visibility?.()
    },
  }
}

test('healthy refresh rates retain native timestamps and never observe the canvas', () => {
  for (const hz of [60, 180, 240]) {
    const d = display({ keepMusic: () => assert.fail('healthy frames already schedule music') })
    for (let i = 0; i < hz; i++) {
      d.advance(1000 / hz)
      d.native()
    }
    assert.equal(d.observations, 0)
    assert.equal(d.calls.length, hz)
    assert.ok(d.calls.every(([, alternate]) => !alternate))
    assert.ok(Math.abs(d.calls.at(-1)[0] - 1000) < 1e-6)
  }
})

test('missing animation callbacks recover on rendering updates and hand back to one native chain', () => {
  const d = display({ keepMusic: () => assert.fail('recovery frames already schedule music') })
  d.advance(5)
  d.native()
  // Approximate the measured 1.55 s gap at 60 Hz with 93 render opportunities.
  for (let i = 0; i < 93; i++) {
    d.advance(1000 / 60)
    d.render()
  }
  assert.ok(d.calls.length >= 92)
  assert.ok(d.calls.slice(1).every(([, alternate]) => alternate))
  const last = d.calls.at(-1)[0]
  d.native(last - 1) // The held callback arrives with an older timestamp.
  assert.equal(d.calls.at(-1)[0], last)
  d.advance(16)
  d.native()
  assert.deepEqual(d.calls.at(-1), [last + 16, false])
  for (let i = 1; i < d.calls.length; i++) {
    const gap = d.calls[i][0] - d.calls[i - 1][0]
    assert.ok(gap > 0 && gap < 40)
  }
})

test('wall-clock timers alone never play combat during a full display freeze', () => {
  const d = display()
  d.advance(10)
  d.native()
  d.advance(1550)
  assert.deepEqual(d.calls, [[10, false]])
  const late = d.observation
  d.native()
  late()
  assert.deepEqual(d.calls, [
    [10, false],
    [1560, false],
  ])
  assert.equal(frameSeconds(10, 1560), 1 / 60)
  assert.equal(frameSeconds(10, 97.5), 1 / 60)
  assert.equal(frameSeconds(10, 60), 0.05)
  assert.equal(frameSeconds(10, 44), 0.034)
  assert.equal(frameSeconds(10, 9), 0)
})

test('hiding cancels the pending observation and ignores stale callbacks until visible', () => {
  const d = display()
  d.advance(40)
  const late = d.observation,
    native = d.request
  d.hidden(true)
  d.advance(2000)
  late()
  native(2040)
  assert.equal(d.calls.length, 0)
  assert.equal(d.observation, undefined)
  assert.equal(d.request, undefined)
  assert.equal(d.timer, undefined)
  d.hidden(false)
  d.native()
  assert.deepEqual(d.calls, [[2040, false]])
})

test('stopping from either callback releases work and visibility changes cannot restart it', () => {
  for (const alternate of [false, true]) {
    const d = display({ stopAfter: 1, keepMusic: () => assert.fail('refilled after stop') })
    d.advance(alternate ? 35 : 10)
    if (alternate) d.render()
    else d.native()
    d.hidden(true)
    d.hidden(false)
    d.advance(500)
    assert.equal(d.calls.length, 1)
    assert.equal(d.listening, false)
    assert.equal(d.observation, undefined)
    assert.equal(d.request, undefined)
    assert.equal(d.timer, undefined)
  }
})

test('hosts without ResizeObserver continue on native callbacks without extra polling', () => {
  const d = display({ observer: false })
  d.advance(10)
  d.native()
  d.advance(80)
  d.native()
  assert.equal(d.timer, undefined)
  assert.deepEqual(d.calls, [
    [10, false],
    [90, false],
  ])
})

// Drive the real score scheduler against an independent audio clock. Suppress
// both frame sources for 1.55 seconds, but leave wall-clock timers running.
function score(mood, stalled, refill, observer = true) {
  const band = new Soundtrack()
  band.ctx = { state: 'running', currentTime: 0 }
  band.bank = {}
  const beats = []
  band.beat = (i, at) => beats.push([i, at])
  function update(ms) {
    band.ctx.currentTime = ms / 1000
    band.update(mood)
  }
  const d = display({ observer, onFrame: update, keepMusic: refill && update })
  for (let ms = 5; ms <= 5000; ms += 5) {
    d.advance(5)
    if (stalled && ms > 2000 && ms < 3550) continue
    d.native()
  }
  assert.equal(d.calls.length, stalled ? 691 : 1000)
  assert.equal(d.observations, stalled && observer ? 1 : 0)
  return beats
}

test('music keeps the same beat times through a full display stall without advancing combat', () => {
  for (const mood of ['boss', 'ride', 'lantern', 'shutters', 'midnight', 'title']) {
    const smooth = score(mood, false, false)
    assert.ok(score(mood, true, false).length < smooth.length)
    assert.deepEqual(score(mood, true, true), smooth, mood)
    assert.deepEqual(score(mood, true, true, false), smooth, mood)
  }
})

test('hiding during timer-driven music cancels its refill and the pending render', () => {
  const refills = []
  const d = display({ keepMusic: (ms) => refills.push(ms) })
  d.advance(5)
  d.native()
  d.advance(150)
  assert.ok(refills.length > 0)
  const count = refills.length
  const late = d.observation
  d.hidden(true)
  assert.equal(d.observation, undefined)
  assert.equal(d.timer, undefined)
  late()
  d.advance(1550)
  assert.equal(refills.length, count)
  d.hidden(false)
  d.native()
  d.advance(16)
  d.native()
  assert.equal(refills.length, count)
  assert.equal(d.calls.length, 3)
})

test('worker frames use the refresh clock and invalidate stale turns on hide and stop', () => {
  const channel = []
  channel.closed = 0
  const d = display({ channel, stopAfter: 2 })
  d.advance(16)
  d.native()
  assert.deepEqual(d.calls, [])
  channel.shift()()
  assert.deepEqual(d.calls, [[16, false]])
  d.advance(16)
  d.native()
  d.hidden(true)
  d.hidden(false)
  d.native(32) // Visibility can resume on the same timeline timestamp.
  channel.shift()()
  assert.equal(d.calls.length, 1)
  d.advance(16)
  d.native()
  channel.shift()()
  assert.deepEqual(d.calls, [
    [16, false],
    [48, false],
  ])
  assert.equal(channel.closed, 2)
  assert.equal(d.request, undefined)
  assert.equal(d.timer, undefined)
})

test('finished frames get the native refresh before simulation runs on the channel', () => {
  const channel = [],
    releases = []
  const d = display({ channel, refresh: (now) => releases.push(now) })
  for (const stamp of [4, 8, 12]) d.native(stamp)
  assert.deepEqual(releases, [4, 8, 12])
  assert.deepEqual(d.calls, [])
  assert.equal(channel.length, 1)
  d.native(8)
  channel.shift()()
  assert.deepEqual(d.calls, [[12, false]])
  d.hidden(true)
  d.advance(100)
  assert.equal(releases.length, 4)
})

test('high-refresh combat keeps the update due immediately after a missed animation callback', () => {
  const channel = []
  const d = display({ channel, refresh: () => true })
  // The original gap started on the third idle refresh after a tick.
  // Also cover a missed callback starting at every other phase.
  for (let offset = 0; offset < 4; offset++) {
    for (let n = 0; n < 4 + offset; n++) {
      d.advance(1000 / 240)
      d.native()
      assert.equal(d.observation, undefined)
      channel.shift()()
      assert.ok(d.observation)
    }
    const delivered = d.calls.length
    for (let n = 0; n < 8; n++) {
      d.advance(1000 / 240)
      d.render()
    }
    assert.equal(d.calls.length, delivered + 8)
    for (let i = delivered; i < d.calls.length; i++) {
      assert.equal(d.calls[i][1], true)
      assert.ok(d.calls[i][0] - d.calls[i - 1][0] < 4.2)
    }
    // The original callback is still pending. Resuming on the same
    // timestamp must never advance gameplay twice.
    d.native()
    channel.shift()()
    assert.equal(d.calls.length, delivered + 8)
  }
})

test('high-refresh fallback only uses real render signals and respects hide and speed changes', () => {
  let fast = true
  const channel = []
  const d = display({ channel, refresh: () => fast })
  d.advance(4)
  d.native()
  channel.shift()()
  const stale = d.observation
  assert.ok(stale)
  d.advance(36)
  assert.deepEqual(d.calls, [[4, false]])
  d.hidden(true)
  d.render()
  stale()
  assert.equal(d.timer, undefined)
  assert.equal(d.calls.length, 1)
  fast = false
  d.hidden(false)
  d.advance(16)
  d.native()
  channel.shift()()
  assert.equal(d.observation, undefined)
  assert.equal(d.calls.length, 2)
})

test('a delayed task at 240 Hz falls back on the next refresh and is deduplicated', () => {
  const channel = []
  const d = display({ channel, refresh: () => true })
  d.advance(4)
  d.native()
  channel.shift()()
  for (let i = 0; i < 8; i++) {
    d.advance(4)
    d.native()
  }
  assert.equal(channel.length, 1)
  assert.equal(d.calls.length, 8)
  assert.deepEqual(d.calls[1], [12, true])
  channel.shift()()
  assert.equal(d.calls.length, 8)
  d.advance(4)
  d.native()
  channel.shift()()
  assert.deepEqual(d.calls.at(-1), [40, false])
})

test('a backlogged worker clock keeps only the newest timestamp', () => {
  const channel = []
  const d = display({ channel })
  for (let i = 0; i < 2; i++) {
    d.advance(16)
    d.native()
  }
  for (const deliver of channel) deliver()
  assert.deepEqual(d.calls, [[32, false]])
})

test('one delayed turn cannot starve all subsequent worker frames', () => {
  for (const hz of [60, 240]) {
    const channel = []
    const d = display({ channel })
    for (let i = 1; i <= 18; i++) {
      d.advance(1000 / hz)
      d.native()
      d.render()
      if (i !== 2) channel.shift()()
      assert.equal(channel.length, i === 2 ? 1 : 0)
    }
    assert.equal(d.calls.length, 17)
    assert.ok(Math.abs(d.calls.at(-1)[0] - 18000 / hz) < 1e-6)
  }
})

test('a blocked task queue cannot freeze play while Chrome still supplies refreshes', () => {
  for (const hz of [60, 240]) {
    const channel = []
    const d = display({ channel })
    for (const delay of [143.5, 159]) {
      const start = d.calls.length
      for (let ms = 0; ms < delay; ms += 1000 / hz) {
        d.advance(1000 / hz)
        d.native()
        d.render()
      }
      assert.equal(channel.length, 1)
      const frames = d.calls.slice(start)
      assert.ok(frames.length >= Math.floor((delay - 36) * hz / 1000))
      assert.ok(frames.every(([, recovering]) => recovering))
      channel.shift()()
      assert.equal(d.calls.length, start + frames.length, 'no duplicate on recovery')
      d.advance(1000 / hz)
      d.native()
      channel.shift()()
      assert.equal(d.calls.at(-1)[1], false)
    }
  }
})
