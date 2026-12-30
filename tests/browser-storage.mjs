// Passive, isolated Chrome check. The page runs its own scripted session.
// No desktop input, user profile, network server, or physical pads.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { workerDefine } from '../region-bundle.mjs'
const require = createRequire(import.meta.url)
const { build } = require('esbuild')
const { chromium } = require('playwright-core')
const root = fileURLToPath(new URL('../', import.meta.url))
const source = readFileSync(root + 'main.js', 'utf8')
const app = source.replace(/^runFrames\(surface,.*$/m, '')
if (app === source) throw Error('Could not isolate the frame loop')

function verify(a, act, choices, save, samplePads, renderPause, devices) {
  const key = 'rf2.express.1', run = key + '.run'
  function expect(ok, problem) { if (!ok) throw Error(problem) }
  function pick(label) {
    const i = choices(a).indexOf(label)
    expect(i >= 0, 'No ' + label + ' on ' + a.screen)
    a.age = 1
    act(a, 'Enter', i)
  }
  a.intro = null
  if (location.pathname === '/writer') {
    // The old tab must not be able to replace this new career or ride.
    a.prof.xp = 100
    save(a)
    pick('Continue')
    act(a, 'Escape')
    pick('End ride')
    act(a, 'Enter', 1)
    expect(a.screen === 'title', 'Could not abandon a saved ride')
    localStorage.setItem('ready', '1')
    return
  }
  if (!sessionStorage.seed) {
    let remaining = 8 * 1024 * 1024, bytes = 0
    while (remaining >= 128) {
      try {
        localStorage.setItem('padding', 'x'.repeat(bytes + remaining))
        bytes += remaining
      } catch (error) {
        if (error.name !== 'QuotaExceededError') throw error
        remaining /= 2
      }
      if (bytes > 32 * 1024 * 1024) throw Error('Expected a bounded Chrome quota')
    }
    pick('Local co-op')
    pick('Easy')
    expect(!localStorage.getItem(run) && a.offline, 'Real quota rejection went unnoticed')
    a.opts.music = 3
    save(a)
    expect(JSON.parse(localStorage.getItem(key)).opts.music === 3, 'Small edit should still fit')
    act(a, 'Escape')
    pick('Save + quit')
    expect(a.screen === 'pause' && a.offline, 'Lost the run while full')
    renderPause()
    sessionStorage.seed = a.g.seed
    localStorage.removeItem('padding')
    pick('Save + quit')
    expect(a.screen === 'title' && !a.offline, 'Could not retry checkpoint')
    location.reload()
  } else if (!sessionStorage.checked) {
    pick('Continue')
    expect(a.g.seed === Number(sessionStorage.seed) && a.g.players.length === 2, 'Reload lost the ride')
    expect(a.opts.music === 3, 'Lost settings')
    samplePads()
    devices[0].axes = [-1, 0]
    devices[1].connected = false
    const loss = samplePads()
    expect(a.screen === 'pause' && a.padLost === 2, 'Did not pause for P2')
    expect(loss.players[0].move === -1 && !loss.players[1].move, 'Pad moved to wrong seat')
    renderPause()
    devices[1].connected = true
    devices[1].buttons[0] = 1
    expect(!samplePads().press.length, 'Reconnect confirmed an action')
    devices[1].buttons = []
    samplePads()
    pick('Resume')
    window.addEventListener('storage', e => {
      if (e.key !== 'ready') return
      expect(a.screen === 'pause' && a.staleSave, 'Missed another tab changing the save')
      renderPause()
      a.opts.music = 6
      save(a)
      pick('Save + quit')
      expect(a.screen === 'pause' && a.offline, 'Stale session overwrote a save')
      sessionStorage.checked = '1'
      location.reload()
    })
    console.log('open writer')
  } else {
    expect(!a.check && a.prof.xp === 100 && a.opts.music === 3, 'Other tab rolled back progress')
    console.log('quota, retry, two reloads, pads and cross-tab protection passed')
  }
}
const bundle = await build({
  stdin: {
    contents: "import { choices, save } from './session.js'\n" +
      "const devices = [0, 1].map(index=>({id:'Mock', index, mapping:'standard', axes:[], buttons:[]}))\n" +
      "Object.defineProperty(navigator, 'getGamepads', {value:()=>devices})\n" +
      app + '\n;(' + verify + ')(a, act, choices, save, samplePads, ()=>render(c,a), devices)',
    resolveDir: root,
  },
  define: await workerDefine(build, root),
  write: false, platform: 'browser', format: 'iife', target: 'es2021', bundle: true,
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium'),
  headless: true, args: ['--mute-audio'],
})
let timer
try {
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  const url = 'https://rf2.test/'
  await ctx.route('**/*', route => {
    const path = route.request().url()
    if (path === url + 'probe.js')
      return route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text })
    if (path !== url && path !== url + 'writer') return route.abort()
    return route.fulfill({ contentType: 'text/html', body:
      '<canvas id="rail" width="512" height="288"></canvas><script src="/probe.js"></script>' })
  })
  const { promise, resolve, reject } = Promise.withResolvers()
  timer = setTimeout(() => reject(Error('Chrome stability check timed out')), 30000)
  ctx.on('page', tab => tab.on('pageerror', reject))
  const tab = await ctx.newPage()
  tab.on('console', msg => {
    if (msg.text() === 'open writer')
      ctx.newPage().then(p => p.goto(url + 'writer')).catch(reject)
    if (msg.text().endsWith('protection passed')) resolve(msg.text())
  })
  await tab.goto(url, { waitUntil: 'commit' })
  console.log(browser.version(), await promise)
} finally {
  clearTimeout(timer)
  await browser.close()
}
