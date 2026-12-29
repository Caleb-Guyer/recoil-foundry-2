import { workerDefine } from '../region-bundle.mjs'
// A passive replay. Browser configuration occurs before navigation. All
// gameplay, menu choices, timing and telemetry run in the page itself.
import { createRequire } from 'node:module'
import { dirname, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { recordTour } from './tour-record.mjs'
const require = createRequire(import.meta.url)
const { build } = require('esbuild')
const portable = process.argv[2] === '--portable'
const tests = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.env.BENCH_ROOT || join(tests, '..'))
const read = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n')
const cpu = Number(process.env.CPU || 1)
const software = process.env.SOFTWARE === '1'
const loop = process.argv.includes('--loop') || process.env.RETURN_LOOP === '1'
const tape = await recordTour({ max: loop || portable || process.env.MAX_BUILD === '1', loop })
const total = tape.legs.length
delete tape.initial
if (!Number.isFinite(cpu) || cpu < 1) throw Error('Invalid CPU throttle')
const limit = Number(process.env.LEGS_LIMIT || total)
if (!Number.isInteger(limit) || limit < 1 || limit > total)
  throw Error('Expected 1 to ' + total + ' legs')
if (portable && limit !== total) throw Error('Portable runs must cover all ' + total + ' levels')
if (limit < total) {
  let legs = 0,
    playing = false
  const end = tape.actions.findIndex((v) => {
    if (Array.isArray(v) && !playing) legs++
    playing = Array.isArray(v)
    return legs > limit
  })
  if (end > 0) tape.actions.length = end
}
console.log(
  'Tape',
  tape.seed,
  tape.actions.length,
  'events',
  cpu + 'x',
  software ? 'software' : 'default',
)
let src = read(join(root, 'main.js'))
function edit(find, sub) {
  const out = src.replace(find, () => sub)
  if (out === src) throw Error('Tour instrumentation out of sync: ' + find)
  src = out
}
edit(
  /const held =[\s\S]*?let last = 0/,
  `const mouse={active:false}
const meter=tourMeter(a,band,window.replay,tick,act,totals)
let last = 0`,
)
if (src.includes('display?.draw(')) edit('display?.draw()', 'display?.draw(meter.completion())')
const clock = src.includes('runFrames(surface, frame')
const signature = clock ? 'function frame(now, alternate) {' : 'function frame(now) {'
edit(
  signature,
  signature +
    ` const state=meter.begin(now, ${clock ? 'alternate' : 'false'});if(!state){${src.includes('display?.draw(') ? 'display?.reset();' : ''}keepDisplay(false);return false}; if(state==="start"){last=0;lag=0}`,
)
if (src.includes('while (steps-- > 0)')) {
  edit(
    /while \(steps-- > 0\) \{[\s\S]*?tap.clear\(\)/,
    'while (steps-- > 0 && meter.pending()) {meter.advance()',
  )
} else
  edit(
    /while \(lag \+ 1e-8 >= 1 \/ 60\) \{[\s\S]*?tap.clear\(\)/,
    'while (lag + 1e-8 >= 1/60 && meter.pending()) {meter.advance()',
  )
const tail = clock ? '\n}' : '\n  requestAnimationFrame(frame)'
if (src.includes('  playSounds(speed)'))
  edit(
    '  paint()\n  playSounds(speed)',
    '  meter.paint();const drew=paint(),drawn=performance.now();playSounds(speed);meter.end(alternate,drew,drawn)',
  )
else
  edit(
    '  paint()' + tail,
    '  meter.paint();const drew=paint();meter.end(' +
      (clock ? 'alternate' : 'false') +
      ',drew)' +
      tail,
  )
const js = (
  await build({
    define: {
      ...(await workerDefine(build, root)),
      ...(portable ? { localStorage: 'globalThis.benchStore' } : {}),
      __PORTABLE__: String(portable),
    },
    stdin: {
      contents:
        "import {totals} from './world.js'\n" + read(join(tests, 'tour-meter.js')) + '\n' + src,
      resolveDir: root,
    },
    plugins: [
      {
        name: 'scenery-sizes',
        setup(b) {
          b.onLoad({ filter: /[\\/]world\.js$/ }, ({ path }) => ({
            contents:
              'let coldStarts=0;\n' +
              read(path).replace(
                'if (!cache.has(s)) storeScene(s, buildScene(s))',
                'if (!cache.has(s)) {coldStarts++;storeScene(s,buildScene(s))}',
              ) +
              `
export function totals(){
  let pixels=0
  for(const layers of cache.values()) for(const img of layers)if(img)pixels+=img.width*img.height
  let strips=0
  if(typeof previews!=='undefined')for(const group of previews.values())for(const img of Object.values(group))strips+=img.width*img.height
  return {coldStarts,stripsMiB:Math.round(strips*4/1048576*100)/100,regions:cache.size,MiB:Math.round(pixels*4/1048576*100)/100}
}`,
          }))
        },
      },
    ],
    write: false,
    platform: 'browser',
    format: 'iife',
    target: 'es2021',
    minify: true,
    bundle: true,
    legalComments: 'none',
  })
).outputFiles[0].text
if (portable) {
  // Intern recurring pairs of controls. Expand before the timing window, never mid-fight.
  const { actions, ...expected } = tape
  const dictionary = [],
    lookup = new Map()
  const keys = actions.map((input) => {
    const key = JSON.stringify(input)
    if (!lookup.has(key)) {
      lookup.set(key, dictionary.length)
      dictionary.push(input)
    }
    return lookup.get(key)
  })
  const output = resolve(
    process.argv.slice(3).find((v) => v !== '--loop') || 'Recoil Foundry 2 - Co-op Test.html',
  )
  const data = JSON.stringify({ expected, dictionary, keys }).replaceAll('<', '\\u003c')
  const ui = read(join(tests, 'portable-ui.js'))
  const page = read(join(tests, 'portable.html')).replace(
    '/* BOOT */',
    () =>
      ui + '\nboot(' + data + ',function(){\n' + js.replace(/<\/script/gi, '<\\/script') + '\n})',
  )
  writeFileSync(output, page)
  console.log('Wrote', output)
  process.exit(0)
}
const { chromium } = require('playwright-core')
const page = read(join(root, 'index.html')).replace(
  '<script type="module" src="main.js"></script>',
  () =>
    '<script>onerror=(message,url,line,col,error)=>fetch("/result",{method:"POST",body:JSON.stringify({error:String(message),stack:error?.stack})});window.replay=' +
    JSON.stringify(tape).replaceAll('<', '\\u003c') +
    ';' +
    js.replace(/<\/script/gi, '<\\/script') +
    '</script>',
)
let finish
const complete = new Promise((ok) => {
  finish = ok
})
const id = '/' + randomUUID()
const server = createServer((req, res) => {
  if (req.url === id) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(page)
    return
  }
  if (
    req.method === 'POST' &&
    req.headers.origin === base &&
    ['/result', '/progress'].includes(req.url)
  ) {
    let data = ''
    req.setEncoding('utf8')
    req.on('data', (s) => {
      if (data.length < 1e6) data += s
    })
    req.on('end', () => {
      res.end('OK')
      const out = JSON.parse(data)
      if (req.url === '/progress') {
        console.log(
          'Reached',
          out.stop,
          out.job,
          out.fps,
          'fps, p95',
          out.work.p95,
          'ms, heap',
          out.heap,
          'MiB, gaps',
          out.over25,
          'rAF',
          out.rafOver25,
          'cold draws',
          out.scenery.coldStarts,
        )
        if (process.env.OUT) writeFileSync(process.env.OUT + '.progress', data)
      } else finish(out)
    })
    return
  }
  res.statusCode = 404
  res.end()
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = 'http://127.0.0.1:' + server.address().port
let browser, timeout
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME ||
      (process.platform === 'win32'
        ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
        : '/usr/bin/chromium'),
    headless: true,
    args: [
      '--headless=new',
      ...(process.env.TRACE_OUT
        ? [
            '--trace-startup=disabled-by-default-display.framedisplayed,blink.user_timing' +
              (process.env.TRACE_GPU === '1' ? ',gpu,v8,disabled-by-default-v8.gc' : ''),
            '--trace-startup-format=json',
            '--trace-startup-duration=1200',
            '--trace-startup-file=' + resolve(process.env.TRACE_OUT),
          ]
        : []),
      '--enable-precise-memory-info',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      ...(software ? ['--disable-gpu', '--disable-accelerated-2d-canvas'] : []),
    ],
  })
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const tab = await context.newPage()
  tab.on('pageerror', (e) => finish({ error: String(e) }))
  tab.on('crash', () => finish({ error: 'Browser crashed' }))
  if (cpu > 1) {
    const config = await context.newCDPSession(tab)
    await config.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  }
  timeout = setTimeout(
    () => finish({ error: 'Timed out' }),
    Math.max(120000, tape.actions.length * 65),
  )
  await tab.goto(base + id)
  const result = await complete
  if (result.error) throw Error(JSON.stringify(result))
  result.cpu = cpu
  result.software = software
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(result, null, 2))
  for (const r of result.levels)
    console.log(
      r.stop,
      r.job,
      r.scene,
      r.steps,
      r.fps,
      r.combined,
      r.work.p95,
      r.work.max,
      r.interval.max,
      r.menus.max,
      r.menuGaps.max,
      r.heap,
      r.scenery.MiB,
    )
  console.log(result.outcome, result.ticks, result.audio)
  if (
    limit === total &&
    (!result.validated ||
      result.levels.length !== total ||
      result.outcome !== 'win' ||
      result.ticks !== tape.ticks ||
      result.score !== tape.score ||
      result.repeat?.steps !== 600)
  )
    throw Error('Incomplete tour')
} finally {
  clearTimeout(timeout)
  // Chrome may take longer than Playwright's shutdown grace period to
  // serialize a full GPU trace. Let Chrome close itself before cleanup.
  if (process.env.TRACE_GPU === '1' && process.env.TRACE_OUT && browser?.isConnected()) {
    let deadline
    async function finishTrace() {
      const finished = new Promise((done) => browser.once('disconnected', done))
      const cdp = await browser.newBrowserCDPSession()
      await cdp.send('Browser.close')
      await finished
    }
    try {
      const limit = new Promise((done) => (deadline = setTimeout(done, 180000)))
      await Promise.race([finishTrace(), limit])
    } catch {
      // Browser.close can disconnect the session before acknowledging.
    } finally {
      clearTimeout(deadline)
    }
  }
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
