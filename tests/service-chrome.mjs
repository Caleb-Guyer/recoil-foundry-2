// Passive replay in a disposable Chrome profile. No keyboard, pointer, pad
// or desktop input. Only the page's own in-memory commands drive the game.
// node tests/service-chrome.mjs <output-directory> [--video] [--routes]
// node tests/service-chrome.mjs <output-directory> --arsenal [--duo] [--clips]
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { workerDefine } from '../region-bundle.mjs'
import { start } from '../run.js'
import { step } from '../sim.js'
import { fresh, guns as catalog } from '../catalog.js'
import { control } from './campaign.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(process.argv[2] || 'work/service')
const read = file => readFileSync(join(root, file), 'utf8').replaceAll('\r\n','\n')
const path = '/' + randomUUID()
const routes = []
const arsenal = process.argv.includes('--arsenal')
const clips = process.argv.includes('--clips')
assert.ok(!clips || (arsenal && !process.argv.includes('--video')))
const list = Object.keys(catalog)
const loadouts = arsenal ? list.map((gun, i) => process.argv.includes('--duo')
  ? [gun, list[(i + 3) % list.length]] : [gun]) : [['rivet'], ['rivet', 'rivet'], ['rivet', 'scatter']]
const seeds = process.argv.includes('--routes') ? [920187, 7570, 7572, 7577] : [920187]
for (const seed of (arsenal ? [Number(process.env.SEED || 7572)] : seeds)) for (const guns of loadouts) {
  const count = guns.length
  const intro = !arsenal && seed === seeds[0]
  const options = { firstStops: intro, difficulty: intro ? 0 : 1 }
  const g = start(seed, guns, fresh(), false, intro, options)
  const inputs = []
  while (g.mode === 'play' && inputs.length < 2400) {
    const commands = g.players.map(p => ({ ...control(g, p, 'tech', inputs.length), special: false }))
    inputs.push(commands)
    step(g, commands)
    g.sounds.length = 0
  }
  if (g.mode !== 'draft') throw Error('Unfinished opening ' + guns)
  const pair = guns[1] === 'scatter'
  const name = arsenal ? guns.join('+') : (intro ? 'opening' : g.job) + (pair ? ' pair' : count)
  routes.push({ name, count, guns, seed, intro, options, inputs, score: g.score })
}

let src = read('main.js')
function edit(needle, value) {
  const next = src.replace(needle, () => value)
  if (next === src) throw Error('Outdated replay hook ' + needle)
  src = next
}
// Keep the production commands(), fixed step, renderer, sound and clock.
// Disconnect every desktop binding and supply only the recorded state.
const keyboard = src.slice(src.indexOf("window.addEventListener('keydown'"), src.indexOf('function point('))
  .replaceAll('window.addEventListener', 'bindKey')
edit(/capturePad = \(\) => pads\.capture[\s\S]*?const down = \(k\)/,
  'const bindings = {}; function bindKey(key, fn) { bindings[key] = fn }\n' +
  'function clearInputs() { held.clear(); tap.clear() }\n' + keyboard + 'const down = (k)')
edit('function frame(now, alternate) {', 'function frame(now, alternate) { if (finished) return false')
edit(/    const startingScreen = a\.screen,[\s\S]*?    const presenting =/,
  '    const inputs = nextCommands()\n    const presenting =')
edit('    entrances.observe(inputs)', '    review(inputs)\n    entrances.observe(inputs)')
edit('    tap.clear()', '    tap.clear(); if (finished) break')
edit('  playSounds(speed)\n}', '  playSounds(speed)\n  sampleFrame(now)\n}')
edit('render(c, a)\nrunFrames(surface', read('tests/service-cases.js') + '\nrunFrames(surface')
const js = (await build({
  stdin: { contents: src, resolveDir: root },
  plugins: arsenal ? [{ name: 'hit-log', setup(ctx) {
    ctx.onLoad({ filter: /[\\/]sim\.js$/ }, () => {
      const code = read('sim.js')
      assert.ok(code.includes('  e.hp -= dmg'))
      return { contents: code.replace('  e.hp -= dmg',
        '  globalThis.noteDamage?.(g, e, p, src, shot, Math.min(dmg, e.hp))\n  e.hp -= dmg') }
    })
  }}] : [],
  define: { ...(await workerDefine(build, root)), __ROUTES__: JSON.stringify(routes), __ARSENAL__: String(arsenal),
    __VIDEO__: String(process.argv.includes('--video')), __CLIPS__: String(clips),
    localStorage: 'globalThis.testStore' },
  write: false, bundle: true, platform: 'browser', target: 'es2021', minify: true,
})).outputFiles[0].text
const page = read('index.html').replace('<script type="module" src="main.js"></script>', () =>
  '<script>globalThis.testStore={getItem(){return null},setItem(){}};' +
  js.replace(/<\/script/gi, '<\\/script') + '</script>')
let publish, fail
const result = new Promise((ok, error) => { publish = ok; fail = error })
const server = createServer((req, res) => {
  if (req.url === path && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    return res.end(page)
  }
  if (req.url === path && req.method === 'POST') {
    let str = ''
    req.on('data', b => { str += b })
    req.on('end', () => { res.end(); publish(str) })
    return
  }
  res.writeHead(404).end()
})
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
let browser, timer
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || (process.platform === 'win32'
      ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome'),
    headless: true, args: ['--headless=new', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
  })
  const tab = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  tab.on('pageerror', fail)
  tab.on('crash', () => fail(Error('Chrome crashed')))
  timer = setTimeout(() => fail(Error('Replay timed out')), 60000 + routes.reduce((n, r) => n + 20 * r.inputs.length, 0))
  console.log('Chrome', browser.version(), 'opening lengths', routes.map(r => r.inputs.length))
  const [raw] = await Promise.all([result, tab.goto('http://127.0.0.1:' + server.address().port + path)])
  const { frames, video, samples, ...report } = JSON.parse(raw)
  mkdirSync(output, { recursive: true })
  if (clips) {
    assert.equal(samples.length, routes.length)
    for (const [i, data] of samples.entries()) {
      const file = Buffer.from(data.split(',')[1], 'base64')
      assert.ok(file.length > 10000 && file.readUInt32BE(0) === 0x1a45dfa3)
      writeFileSync(join(output, routes[i].name + '.webm'), file)
    }
  }
  if (video) writeFileSync(join(output, 'Service.webm'), Buffer.from(video.split(',')[1], 'base64'))
  for (const [i, image] of frames.entries())
    writeFileSync(join(output, 'frame-' + i + '.png'), Buffer.from(image.split(',')[1], 'base64'))
  report.chrome = browser.version()
  writeFileSync(join(output, 'service.json'), JSON.stringify(report, null, 2))
  console.table(report.cases)
  console.log(report.timing)
  if (arsenal) {
    report.cases.forEach(c => assert.ok(c.damage > 0, c.scene + ' inactive pilot'))
    assert.equal(report.timing.ticks, routes.reduce((n, r) => n + r.inputs.length, 0))
    assert.equal(report.cases.length, routes.length * loadouts[0].length)
    assert.ok(report.cases.every(c => !c.mismatch && c.shots > 0 && Number.isFinite(c.damage)))
  } else checkService(report)
} finally {
  clearTimeout(timer)
  await browser?.close()
  server.close()
}

function checkService(report) {
  const trial = (name, seat = 1) => report.cases.find(c => c.scene === name && c.seat === seat)
  assert.ok(report.cases.every(c => !c.mismatch), 'shot and pose diverged')
  assert.ok(trial('together').peak > 150)
  assert.ok(Math.abs(trial('down first').peak - trial('together').peak) < 5)
  assert.ok(trial('dash').peak >= trial('level').peak)
  assert.ok(trial('flight').peak > 330 && trial('flight').shots === 4)
  for (const seat of [1, 2]) {
    const tap = trial('quick tap', seat), freeze = trial('hitstop', seat)
    assert.ok(tap.shots === 1 && tap.jumps === 1 && tap.peak >= 115)
    assert.ok(freeze.peak >= 17 && freeze.shots === 5)
  }
  for (const dir of ['diagonal', 'diagonal left'])
    assert.ok(trial(dir).skips === 1 && trial(dir).peak > 8)
  assert.ok(trial('tank').lift && trial('tank').peak > 55)
  assert.ok(trial('queued shot').skips === 1 && trial('queued shot').shots === 2)
  assert.ok(trial('held turn').skips === 1 && trial('held turn').shots === 5)
  assert.ok(!trial('let go').skips && trial('let go').shots === 1)
  assert.ok(report.traces.some(([scene, tick, , , y]) => scene === 'plain drop' && tick === 0 && y > 152))
  assert.ok(trial('pair tank', 2).peak > 140 && trial('pair tank', 2).lift && !trial('pair tank').peak)
  assert.equal(report.timing.ticks, routes.reduce((n, r) => n + r.inputs.length, 15 * 60 + 42))
}
