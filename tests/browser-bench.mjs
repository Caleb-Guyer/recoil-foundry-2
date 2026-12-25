import { presentation } from '../windows.mjs'
import { pauseTrace } from './pause-trace.mjs'
import { workerDefine } from '../region-bundle.mjs'
// A self-running benchmark. No automation protocol, interactive controls, or
// synthetic browser events. Input tapes are recorded in Node before launch.
// Use CHROME to specify a Chrome/Chromium executable, and optional OUT for JSON.
// Run with Node 24 from the source directory. npm run bench -- ghost-3 boss-3
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join, dirname } from 'node:path'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { control } from './campaign.mjs'
import { react } from './chime.mjs'
import { step } from '../sim.js'
import { replayCase } from './replay-case.js'
const { build } = createRequire(import.meta.url)('esbuild')
const tests = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.env.BENCH_ROOT || join(tests, '..'))
const read = (dir, file) => readFileSync(join(dir, file), 'utf8').replaceAll('\r\n', '\n')
const check = process.env.PIXEL_CHECK === '1'
const args = process.argv.slice(2)
const diagnose = args[0] === '--pauses'
if (diagnose) args.shift()
const keys = args.length
  ? args
  : diagnose
    ? ['boss-3-max', 'ghost-0-max', 'escape-3-max', 'ghost-2-max', 'kraken-0-max']
    : ['kraken-0', 'boss-2', 'escape-3', 'ghost-3', 'boss-3']
globalThis.localStorage = { getItem: () => null, setItem: () => {} }
// Chrome-only test: change the display signal interval for this isolated
// process, independently of any page callbacks. Never ship this flag.
const signal = Number(process.env.DISPLAY_MS || 0)
if (
  signal &&
  (process.platform !== 'win32' || signal < 100 || signal > 2000 || check || process.env.STALL_MS)
)
  throw Error('Use DISPLAY_MS=100..2000 alone on Windows')
if (!Number.isFinite(signal)) throw Error('Invalid DISPLAY_MS')
const limit = signal ? 9 : Number(process.env.FRAMES || 420)
if (
  diagnose &&
  (check ||
    process.env.CHECK_OUTPUT ||
    process.env.STALL_MS ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit * keys.length > 2700)
)
  throw Error('Use a timed replay of up to 2700 ticks for the GPU trace')
const tapes = keys.map((key) => {
  const g = replayCase(key),
    data = []
  for (let f = 0; f < limit && g.mode === 'play' && !g.finish; f++) {
    const u = g.players.map((p) => {
      const v = control(g, p, 'tech', f)
      return g.show && p.hp ? react(g, p, f, v) : v
    })
    data.push(structuredClone(u))
    step(g, u)
    g.sounds.length = 0
  }
  if (g.mode !== 'play') data.pop()
  if (data.length < (signal ? limit : 45)) throw Error('Too few frames: ' + key)
  return { key, data, warm: signal ? 2 : Math.min(60, Math.floor(data.length / 4)) }
})
// Same esbuild target and frame loop as build.mjs, with only in-memory
// commands, a timing observer and no input listeners in the test bundle.
const meter = read(tests, 'replay-meter.js')
  .replace("import { replayCase } from './replay-case.js'", '')
  .replace('export function measure', 'function measure')
const fixture = read(tests, 'replay-case.js')
  .replaceAll("'../", "'./")
  .replace('export function replayCase', 'function replayCase')
const main = read(root, 'main.js')
function edit(src, find, sub) {
  const out = src.replace(find, () => sub)
  if (out === src) throw Error('Benchmark instrumentation out of sync: ' + find)
  return out
}
let src = edit(
  main,
  /const held =[\s\S]*?let last = 0/,
  `const mouse={active:false};const meter=measure(a,c,band,${JSON.stringify(tapes)},${check})
let last = 0`,
)
const clock = main.includes('runFrames(surface, frame')
const signature = clock ? 'function frame(now, alternate) {' : 'function frame(now) {'
src = edit(
  src,
  signature,
  `${signature}
 const state=meter.begin(now, ${clock ? 'alternate' : 'false'})
 if(!state){keepDisplay(false);return false}
 if(state==='reset'){last=lag=0;${clock ? '' : 'requestAnimationFrame(frame);'}return}
`,
)
const due = main.includes('while (steps-- > 0)') ? 'steps-- > 0' : 'lag + 1e-8 >= 1 / 60'
src = edit(src, 'while (' + due + ') {', 'while (' + due + ' && meter.pending()) {')
src = edit(
  src,
  /(?:if \(!focused\) \{[\s\S]*?\}\s*)?const startingScreen = a.screen,[\s\S]*?tap.clear\(\)/,
  'tick(a,meter.commands())',
)
const paint = main.includes('function paint()') ? 'paint()' : 'render(c, a)'
const tail = clock ? '\n}' : '\n  requestAnimationFrame(frame)'
if (main.includes('  playSounds(speed)'))
  src = edit(
    src,
    '  paint()\n  playSounds(speed)',
    '  meter.update();meter.paint();paint();const drawn=performance.now();playSounds(speed);meter.end(drawn)',
  )
else {
  src = edit(src, '  let g = a.g,', '  meter.update(); let g = a.g,')
  src = edit(src, '  ' + paint + tail, '  meter.paint(); ' + paint + '; meter.end()' + tail)
}
if (check) src = edit(src, /lag \+= speed \* [^\n]*/, 'lag = 1/60')
const js = (
  await build({
    define: { ...(await workerDefine(build, root)), __PAUSES__: String(diagnose) },
    stdin: { contents: [fixture, meter, src].join('\n'), resolveDir: root },
    write: false,
    platform: 'browser',
    format: 'iife',
    target: 'es2021',
    minify: true,
    bundle: true,
    legalComments: 'none',
  })
).outputFiles[0].text
// Withhold one request from the game. The browser still has to produce
// real rendering updates. No extra animation loop drives the fallback.
const stall = Number(process.env.STALL_MS || 0)
if (!Number.isFinite(stall) || stall < 0 || stall > 5000 || (check && stall))
  throw Error('Use a delay of 0–5000 ms in a timed replay')
// Optional visual check in a separate pass. Sample only this test page's
// own canvas, not desktop output. Retain counts and timing, never images.
const inspect =
  process.env.CHECK_OUTPUT === '1'
    ? `
{
 const [track]=document.getElementById('rail').captureStream().getVideoTracks()
 const stream=new MediaStreamTrackProcessor({track}).readable.getReader()
 const thumb=new OffscreenCanvas(64,36).getContext('2d',{willReadFrequently:true})
 let sample,previous,when
 window.collectFrames=active=>{
   const end=performance.now()
   if(active){
     sample={distinct:0,maxGap:0}
     when=end
   }else{
     sample.maxGap=Math.round(Math.max(sample.maxGap,end-when)*10)/10
     window.inspected=sample
     sample=null
   }
 }
 async function read(){
   for(;;){
     const {done,value}=await stream.read()
     if(done)return
     if(sample){
       thumb.drawImage(value,0,0,64,36)
       const pixels=new Uint32Array(thumb.getImageData(0,0,64,36).data.buffer)
       let hash=0
       for(const x of pixels)hash=(Math.imul(hash,31)+x)|0
       if(hash!==previous){
         const time=performance.now()
         sample.distinct++
         sample.maxGap=Math.max(sample.maxGap,time-when)
         when=time
         previous=hash
       }
     }
     value.close()
   }
 }
 read()
}
`
    : ''
const injection = stall
  ? `
{
 const native=window.requestAnimationFrame.bind(window)
 let hold=false
 window.holdNextFrame=()=>{hold=true}
 window.requestAnimationFrame=fn=>{
   if(!hold)return native(fn)
   hold=false
   window.collectFrames?.(true)
   performance.mark('rf-hold')
   setTimeout(()=>native(t=>{
     performance.mark('rf-resume')
     window.collectFrames?.(false)
     fn(t)
   }),${stall})
   return -1
 }
}
`
  : ''
const page = read(root, 'index.html').replace(
  '<script type="module" src="main.js"></script>',
  () =>
    `<img hidden src="/loading"><script>onerror=(message,url,line,col,error)=>fetch('/result',{method:'POST',body:JSON.stringify({error:String(message),stack:error?.stack})})</script><script>${inspect}${injection}${js.replace(/<\/script/gi, '<\\/script')}</script>`,
)
const browser =
  process.env.CHROME ||
  (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
    : 'chromium')
const profile = mkdtempDisposableSync(join(tmpdir(), 'rf-bench-'))
const traceFile = process.env.TRACE_OUT || (diagnose ? join(profile.path, 'timing.json') : null)
const id = '/' + randomUUID()
let waiting,
  report,
  expired = false
const server = createServer((req, res) => {
  if (req.url === id) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(page)
  } else if (req.url === '/loading' && !report && !expired) waiting = res
  else if (req.url === '/result' && req.method === 'POST' && req.headers.origin === base) {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (v) => {
      if (body.length < 1e6) body += v
    })
    req.on('end', () => {
      report = body
      res.end('OK')
      waiting?.end()
    })
  } else {
    res.statusCode = 404
    res.end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = 'http://127.0.0.1:' + server.address().port
// The pending image holds load open for --dump-dom. Real display ticks run
// throughout. Only the explicit DISPLAY_MS test alters Chrome's clock.
const timer = setTimeout(
  () => {
    expired = true
    waiting?.end()
  },
  Math.max(30000, tapes.length * limit * (signal ? signal * 2 : 90)),
)
try {
  const child = spawn(
    browser,
    [
      '--headless=new',
      ...(process.env.RF2_WINDOWS === '1' ? [presentation] : []),
      ...(signal ? ['--fake-vsync-rate=' + 1000 / signal] : []),
      ...(traceFile
        ? [
            '--trace-startup=disabled-by-default-display.framedisplayed,blink.user_timing' +
              (signal || diagnose ? ',gpu' : ''),
            '--trace-startup-format=json',
            '--trace-startup-duration=1200',
            '--trace-startup-file=' + resolve(traceFile),
          ]
        : []),
      '--user-data-dir=' + profile.path,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-sync',
      '--disable-extensions',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      '--window-size=1920,1080',
      '--dump-dom',
      base + id,
    ],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] },
  )
  let err = ''
  child.stderr.on('data', (buf) => {
    err = (err + buf).slice(-800)
  })
  const code = await new Promise((ok, fail) => {
    child.once('close', ok)
    child.once('error', fail)
  })
  if (!report || code !== 0) throw Error('Browser failed. Exit ' + code + ' ' + err)
  const result = JSON.parse(report)
  if (result.error) throw Error(report)
  if (signal) {
    result.requestedDisplayIntervalMs = signal
    if (result.cases.some((c) => c.nativeMax < 0.9 * signal))
      throw Error('Chrome did not reproduce display stall')
  }
  if (diagnose) {
    result.trace = await pauseTrace(traceFile, result.callbackGaps)
    delete result.callbackGaps
    console.log('Chrome timing', JSON.stringify(result.trace))
  }
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(result, null, 2))
  console.log(result.browser, result.viewport, 'audio', result.audio)
  for (const {
    key,
    level,
    steps,
    frames,
    nativeMax,
    recoveries,
    peaks,
    fps,
    over25,
    over50,
    gap,
    work,
    sim,
    draw,
    hashes,
    busy,
    skipped,
    overBudget,
    first,
    warmMax,
  } of result.cases)
    console.log(
      key,
      level,
      steps,
      frames,
      peaks,
      check
        ? [hashes.length, 'frames sampled']
        : {
            fps,
            nativeMax,
            recoveries,
            first,
            warmMax,
            skipped,
            busy,
            overBudget,
            over25,
            over50,
            gap95: gap.p95,
            work95: work.p95,
            sim95: sim.p95,
            draw95: draw.p95,
            max: gap.max,
          },
    )
} finally {
  clearTimeout(timer)
  server.close()
  server.closeAllConnections()
  profile.remove()
}
