// Test the offline report in memory, including both downloads, the normal
// click-to-start path and a simulated late callback with a healthy timer.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'

const source = readFileSync(new URL('portable-ui.js', import.meta.url), 'utf8')
const markup = readFileSync(new URL('portable.html', import.meta.url), 'utf8')
function fixture(total = 24) {
  const listeners = {},
    elements = {},
    files = []
  let now = 0,
    frame,
    beat,
    launched = 0
  const marks = []
  const element = () => ({
    children: [],
    appendChild(child) {
      this.children.push(child)
      return child
    },
    insertRow() {
      return this.appendChild(element())
    },
    insertCell() {
      return this.appendChild(element())
    },
    getContext() {
      return { fillRect() {} }
    },
    click() {
      files.push(this.download)
    },
  })
  for (const [, key] of markup.matchAll(/ id="(.*?)"/g)) elements[key] = element()
  const data = []
  const context = {
    location: { hash: '' },
    navigator: {},
    devicePixelRatio: 1,
    performance: { now: () => now, mark: (name) => marks.push(name), timeOrigin: 0 },
    Blob,
    URL: { createObjectURL: (blob) => data.push(blob), revokeObjectURL() {} },
    setInterval: (f) => {
      beat = f
    },
    clearInterval() {},
    setTimeout() {},
    requestAnimationFrame: (f) => {
      frame = f
    },
    addEventListener: (name, cb) => (listeners[name] = cb),
    removeEventListener() {},
    document: {
      getElementById: (id) => elements[id],
      createElement: element,
      addEventListener: (name, cb) => (listeners[name] = cb),
      removeEventListener() {},
    },
    launch: () => launched++,
    expected: { legs: Array(total), ticks: 1, menuTicks: 24 },
  }
  context.window = context
  runInNewContext(source + '\nboot({expected,dictionary:[[]],keys:[0]},launch)', context)
  assert.equal(launched, 0)
  elements.launch.onclick()
  elements.launch.onclick()
  assert.equal(launched, 1)
  const advance = (ms) => {
    for (let i = 0; i < ms; i += 50) {
      now += 50
      beat()
    }
  }
  const present = (alternate, phase = 'campaign', stop = 1) =>
    context.testPanel.frame(
      now,
      alternate,
      1,
      phase === 'setup'
        ? null
        : { level: ((stop - 1) % 24) + 1, loop: Number(stop > 24), stop, steps: 100, friendly: 20 },
      phase === 'repeat',
      'play',
    )
  const terminal = (alternate) =>
    context.testPanel.terminal(now, alternate, { level: 1, steps: 600 }, 'play')
  const finish = () => {
    const levels = Array.from({ length: total }, (_, i) => ({
      level: (i % 24) + 1,
      stop: i + 1,
      loop: Math.floor(i / 24),
      job: 'test',
      scene: 1,
      steps: 61,
      intervalCount: 60,
      sampledMs: i === 47 ? 2000 : 1000,
      over50: i === 47 ? 2 : 0,
      friendly: i === 47 ? 235 : 20,
      busyCount: i === 47 ? 12 : 0,
      busy: { p95: i === 47 ? 2.5 : 0 },
      busyGaps: i === 47 ? 1 : 0,
      wall: { max: 20 },
      matched: { p95: 1 },
      work: { p95: 2 },
      deliveredFps: 59.75,
      latency: { p95: 7.8 },
      callbackLag: { p95: 2.7 },
      queued: 120,
      presented: 119,
      overBudgetToCanvas: 1,
      interval: { max: 16.7 },
      draw: { p95: 1 },
      menuGaps: { max: 17 },
    }))
    context.testPanel.finish({ levels, repeat: levels[0], validated: true })
    frame()
    for (let i = 0; i < 600; i++) {
      advance(50)
      frame()
    }
  }
  return { context, elements, files, data, listeners, present, advance, terminal, finish, marks }
}
test('Report separates animation loss from timer and render loss, exports JSON and 24 rows', async () => {
  const t = fixture()
  t.present(false)
  for (let i = 0; i < 30; i++) {
    t.advance(50)
    t.present(true)
  }
  t.advance(50)
  t.present(false)
  t.finish()
  assert.equal(t.elements.headline.textContent, 'Run verified')
  assert.equal(t.elements.rows.children.length, 24)
  t.elements.save.onclick()
  t.elements.csv.onclick()
  assert.match(t.files[0], /\.json$/)
  assert.match(t.files[1], /\.csv$/)
  const r = JSON.parse(await t.data[0].text())
  assert.equal(r.summary.combatFps, 60)
  assert.equal(r.diagnostics.nativeStalls[0].ms, 1550)
  assert.equal(r.diagnostics.nativeStalls[0].timerTicks, 31)
  assert.equal(r.diagnostics.nativeStalls[0].backupFrames, 30)
  assert.equal(r.diagnostics.maxCampaignDeliveredMs, 50)
  assert.deepEqual(r.diagnostics.timerStalls, [])
  assert.deepEqual(r.diagnostics.allFrameStalls, [])
  const rows = (await t.data[1].text()).split('\r\n')
  assert.equal(rows.length, 25)
  for (const row of rows) assert.equal(row.split(',').length, 14)
})
test('Loop keeps stops distinct and weights combat FPS by elapsed time in each half', async () => {
  const t = fixture(48)
  assert.match(t.elements.route.textContent, /Loop.*48 levels/)
  t.present(false)
  t.advance(600)
  t.present(false, 'campaign', 25)
  assert.match(t.elements.stage.textContent, /Loop.*25 of 48/)
  assert.equal(t.elements.track.children[24].className, 'next')
  t.finish()
  t.elements.save.onclick()
  t.elements.csv.onclick()
  const r = JSON.parse(await t.data[0].text())
  assert.equal(r.diagnostics.nativeStalls[0].stop, 25)
  assert.equal(r.summary.peakShots, 235)
  assert.equal(r.summary.mainLine.combatFps, 60)
  assert.equal(r.summary.loop.combatFps, 57.6)
  assert.equal(r.summary.loop.combatOver50, 2)
  assert.equal(r.summary.combatFps, 58.78)
  assert.equal(t.elements.rows.children.length, 48)
  assert.match(t.elements.rows.children[24].children[0].textContent, /25.*Loop/)
  assert.match(t.elements.badge.textContent, /48 of 48/)
  const rows = (await t.data[1].text()).split('\r\n')
  assert.equal(rows.length, 49)
  assert.match(rows[0], /,stop,loop,frames120Shots,/)
  assert.match(
    rows[0],
    /,canvasFps,timeToCanvasP95Ms,callbackLagP95Ms,workerFrames,workerReplies,overBudgetToCanvas$/,
  )
  assert.match(rows[25], /^1,test,.*,25,1,0,,0,20,59\.75,7\.8,2\.7,120,119,1$/)
  assert.match(rows[48], /^24,test,.*,48,1,12,2\.5,1,20,59\.75,7\.8,2\.7,120,119,1$/)
  assert.equal(t.elements.rows.children[24].children[3].textContent, '7.8 ms')
})
test('Hidden tabs invalidate the timing comparison without fabricating a browser stall', async () => {
  const t = fixture()
  t.present(false)
  t.context.document.visibilityState = 'hidden'
  t.listeners.visibilitychange()
  t.advance(1500)
  t.context.document.visibilityState = 'visible'
  t.listeners.visibilitychange()
  t.present(false)
  t.finish()
  t.elements.save.onclick()
  const r = JSON.parse(await t.data[0].text())
  assert.equal(r.summary.interrupted, true)
  assert.equal(t.elements.headline.textContent, 'Run interrupted')
  assert.deepEqual(r.diagnostics.nativeStalls, [])
})
test('Failed recordings cannot report a verified run', async () => {
  const t = fixture()
  t.context.testPanel.finish({ levels: [], validated: false })
  assert.equal(t.elements.headline.textContent, 'Run stopped')
  t.elements.save.onclick()
  assert.match(JSON.parse(await t.data[0].text()).error, /diverged/)
})
test('The first campaign, repeat and terminal callbacks close the preceding gaps', async () => {
  const t = fixture()
  t.present(false, 'setup')
  t.advance(1200)
  t.present(false)
  t.advance(1550)
  t.present(false, 'repeat')
  t.advance(1700)
  t.terminal(false)
  t.finish()
  t.elements.save.onclick()
  const { diagnostics: d } = JSON.parse(await t.data[0].text())
  assert.equal(d.maxCampaignNativeMs, 1550)
  assert.equal(d.maxCampaignDeliveredMs, 1550)
  assert.deepEqual(
    d.nativeStalls.map((e) => [e.phase, e.resumedIn, e.ms]),
    [
      ['setup', 'campaign', 1200],
      ['campaign', 'repeat', 1550],
      ['repeat', 'repeat', 1700],
    ],
  )
  assert.deepEqual(
    d.allFrameStalls.map((e) => e.ms),
    [1200, 1550, 1700],
  )
  assert.equal(t.marks.filter((m) => m === 'rf-gap').length, 3)
})
test('A native gap crossing into the repeat is counted once and clipped for campaign totals', async () => {
  const t = fixture()
  t.present(false)
  for (let i = 0; i < 31; i++) {
    t.advance(50)
    t.present(true, i < 19 ? 'campaign' : 'repeat')
  }
  t.advance(50)
  t.terminal(true)
  t.finish()
  t.elements.save.onclick()
  const { diagnostics: d } = JSON.parse(await t.data[0].text())
  assert.equal(d.nativeStalls.length, 1)
  assert.equal(d.nativeStalls[0].ms, 1600)
  assert.equal(d.nativeStalls[0].backupFrames, 32)
  assert.equal(d.nativeStalls[0].resumedIn, 'control')
  assert.equal(d.maxCampaignNativeMs, 1000)
  assert.equal(d.maxCampaignDeliveredMs, 50)
  assert.deepEqual(d.allFrameStalls, [])
})

test('Meter excludes hidden time from combat, browser and menu intervals', () => {
  // The tour meter is normally bundled into main.js. Drive the same observer
  // here with a tiny three-command recording and a controllable display clock.
  const meterSource = readFileSync(new URL('tour-meter.js', import.meta.url), 'utf8')
    .replace(/^import .*\n/, '')
    .replace('export function tourMeter', 'function tourMeter')
  let now = 0,
    visibility,
    report
  const context = {
    __PORTABLE__: true,
    navigator: {},
    innerWidth: 512,
    innerHeight: 288,
    startReplay: () => ({
      level: 1,
      players: [],
      m: {},
      mode: 'play',
      shots: [],
      enemy: [],
      fx: [],
    }),
    performance: { now: () => now, mark() {} },
    document: {
      addEventListener: (name, cb) => {
        visibility = cb
      },
      removeEventListener: () => {
        visibility = null
      },
    },
    window: {
      testPanel: {
        open() {},
        frame() {},
        terminal() {},
        finish: (r) => {
          report = r
        },
      },
    },
  }
  const meter = runInNewContext(meterSource + '\ntourMeter', context)(
    { opts: {} },
    { unlock() {} },
    { actions: [[], [], []], legs: [[1, 'test', 1, 3, []]] },
    () => {},
    () => {},
    () => ({}),
  )
  const frame = (ms, step = false) => {
    now = ms
    if (meter.begin(ms, false) === false) return
    if (step) meter.advance()
    meter.paint()
    meter.end(false)
  }
  for (const ms of [0, 1000, 1500, 2000, 2500]) frame(ms)
  frame(3000, true)
  frame(3017, true)
  visibility()
  now += 1550
  visibility()
  frame(4584, true)
  frame(4600)
  const level = report.levels[0]
  assert.equal(level.interval.max, 17)
  assert.equal(level.intervalCount, 1)
  assert.equal(level.nativeMax, 17)
  assert.equal(level.menuGaps.max, 0)
  assert.equal(level.over50, 0)
  assert.equal(visibility, null)
})
