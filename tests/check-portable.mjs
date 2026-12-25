import { presentation } from '../windows.mjs'
// Optional developer check for the standalone file. The page plays itself.
// No input, focus changes or virtual time. CPU and SOFTWARE are opt-in
// stress settings for the disposable browser only, never the game.
import { watchClock } from './watch-clock.mjs'
import { analyzeTrace, traceEvents } from './watch-trace.mjs'
import { profileAudioCleanup } from './audio-cleanup.mjs'
import { checkTrace } from './frame-trace.mjs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve, join } from 'node:path'
import { writeFileSync, mkdtempDisposableSync, readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright-core')
import { tmpdir } from 'node:os'
const windows = process.env.RF2_WINDOWS === '1'
const cleanup = process.argv[2] === '--cleanup'
const watch = process.argv[2] === '--watch'
const cpu = Number(process.env.CPU || 1)
if (!Number.isFinite(cpu) || cpu < 1) throw Error('Invalid CPU throttle')
const software = process.env.SOFTWARE === '1'
const file = resolve(process.argv[watch || cleanup ? 3 : 2] || 'Recoil Foundry 2 - Co-op Test.html')
const html = readFileSync(file, 'utf8')
if (!html.includes('RF2_') || /fetch\(|localStorage|XMLHttpRequest|<script\s+src=/.test(html))
  throw Error('Expected an offline benchmark')
// A full loop plus the opening repeat and control already exceeds fifteen
// minutes at normal speed. Leave headroom for slower machines.
const timeoutSeconds = 36 * 60
const folder = mkdtempDisposableSync(join(tmpdir(), 'rf-test-'))
const trace =
  watch && process.env.TRACE_OUT ? resolve(process.env.TRACE_OUT) : join(folder.path, 'events.json')
let capture
async function verify() {
  const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME ||
      (process.platform === 'win32'
        ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
        : '/usr/bin/chromium'),
    args: [
      '--headless=new',
      ...(windows ? [presentation] : []),
      ...(software ? ['--disable-gpu', '--disable-accelerated-2d-canvas'] : []),
      ...(watch || cleanup
        ? []
        : [
            '--trace-startup=disabled-by-default-display.framedisplayed,blink.user_timing',
            '--trace-startup-format=json',
            '--trace-startup-duration=' + timeoutSeconds,
            '--trace-startup-file=' + trace,
          ]),
      '--enable-precise-memory-info',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  let timeout, monitor
  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
    const page = await context.newPage()
    if (cpu > 1) {
      const config = await context.newCDPSession(page)
      await config.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    }
    const finishCleanup = cleanup && (await profileAudioCleanup(browser))
    if (watch) monitor = await watchClock(browser, page)
    const wait = new Promise((ok, fail) => {
      timeout = setTimeout(() => fail(Error('Timed out')), timeoutSeconds * 1000)
      page.on('pageerror', fail)
      page.on('crash', () => fail(Error('crash')))
      page.on('request', (r) => {
        if (/^https?:/.test(r.url())) fail(Error('external request'))
      })
      page.on('console', (m) => {
        const msg = m.text()
        if (msg.startsWith('RF2_COMPLETE ')) ok(JSON.parse(msg.slice(13)))
        else if (msg.startsWith('RF2_')) {
          console.log(new Date().toISOString(), msg)
          if (cleanup && msg.startsWith('RF2_LEVEL [8,')) ok({ sampleStops: 8 })
        } else if (m.type() === 'error') console.log(msg.slice(0, 500))
      })
    })
    console.log(
      new Date().toISOString(),
      browser.version(),
      cpu + 'x',
      software ? 'software' : 'default',
    )
    await page.goto(pathToFileURL(file).href + '#verify')
    const r = await wait
    r.cpu = cpu
    r.software = software
    r.build = { version: browser.version(), sha: createHash('sha256').update(html).digest('hex') }
    if (cleanup) {
      if (!r.sampleStops) throw Error('Missing opening sample')
      r.cleanup = await finishCleanup()
      return r
    }
    const expected = r.expectedLevels ?? 24 // Original standalone files predate loop support.
    if (
      !r.validated ||
      r.error ||
      !r.maxBuild ||
      r.repeat?.steps !== 600 ||
      ![24, 48].includes(expected) ||
      r.levels.length !== expected ||
      r.levels.some(
        (row, i) =>
          row.level !== (i % 24) + 1 ||
          (r.expectedLevels != null && (row.stop !== i + 1 || row.loop !== Math.floor(i / 24))),
      ) ||
      !r.diagnostics?.control
    )
      throw Error(JSON.stringify([r.error, r.levels.length, r.hp, r.ticks, r.parts, r.score]))
    if (monitor) {
      capture = await monitor.save(trace)
      capture.build = {
        version: browser.version(),
        presentation: windows ? presentation : 'default',
        sha: createHash('sha256').update(html).digest('hex'),
      }
    }
    return r
  } finally {
    monitor?.cancel()
    clearTimeout(timeout)
    await browser.close()
  }
}
try {
  const result = await verify()
  // Keep the in-page sample even on systems where Chrome exposes no
  // compositor stream or the trace buffer ends before the last stop.
  const output = process.env.OUT || (watch ? 'rf2-watch-' + Date.now() + '.json' : null)
  if (output) writeFileSync(output, JSON.stringify(result, null, 2))
  if (cleanup) {
    const { cleanupCount, maxCleanupMs, gaps, dataLossOccurred } = result.cleanup
    console.log({ cleanupCount, maxCleanupMs, gapsOver25: gaps.length, dataLossOccurred })
    if (dataLossOccurred) throw Error('Incomplete audio trace')
  } else if (capture) {
    result.watch = await analyzeTrace(
      traceEvents(trace),
      capture.raw,
      result,
      capture.dataLossOccurred,
    )
    result.watch.traceUtilization = capture.usage
    result.watch.build = capture.build
    const c = result.watch.campaign
    console.log(result.summary, {
      presentation: result.watch.build.presentation,
      callbacksOver100ms: result.watch.raw.gaps.length,
      campaignDisplayGaps: c?.displayGaps.length,
      maxDisplayIntervalMs: c?.compositor.maxIntervalMs,
      dxgiPresents: c?.dxgi.count,
      surfaceDraws: c?.surface.count,
      lowLatencyPresents: c?.canvas.count,
      maxDxgiCallMs: c?.dxgi.maxCallMs,
      blockedPresents: c?.displayGaps.filter((g) => g.blockedPresent).length,
    })
    if (!result.watch.fullCampaignTrace) console.warn('Partial GPU trace, see coverage in report')
  } else {
    result.compositor = checkTrace(trace)
    console.log(result.summary, result.compositor)
  }
  if (output) {
    writeFileSync(output, JSON.stringify(result, null, 2))
    console.log('Report', output)
  }
} finally {
  folder.remove()
}
