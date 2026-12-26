// A software canvas can miss GPU path rasterization bugs. Compare the
// worker's real ImageBitmap against unbatched integer bars pixel by pixel.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const { build } = require('esbuild')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function drawFrames(text, cream, dark, mint) {
  const canvas = new OffscreenCanvas(512, 288)
  const c = canvas.getContext('2d', { alpha: false })
  const direct = {
    set fillStyle(v) {
      c.fillStyle = v
    },
    fillRect(...args) {
      c.fillRect(...args)
    },
  }
  self.onmessage = ({ data: frame }) => {
    c.fillStyle = '#503465'
    c.fillRect(0, 0, 512, 288)
    for (const [i, target] of [c, direct].entries()) {
      c.save()
      c.translate(0, i * 144)
      const x = 65 + (frame % 50) * 0.73
      for (const d of [1, -1]) {
        text(target, 'GET', x + d, 6, dark, 1, 'center')
        text(target, 'GET', x, 6 + d, dark, 1, 'center')
      }
      text(target, 'GET', x, 6, cream, 1, 'center')
      for (const [j, word] of ['MOVE', 'JUMP', 'FIRE', 'KICK', 'SPECIAL'].entries())
        text(target, word, x + 65 + j * 65, 6, cream)
      const labels = [
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        "0123456789 .:/!?-+'> <%,[]*=#()",
        'A/D MOVE  W JUMP   F FIRE   G KICK',
        'GET HP   RELOAD  SHIELD  AIR MAIL',
      ]
      for (const [j, word] of labels.entries()) {
        text(target, word, x + j * 24, 24 + j * 12, cream)
        text(target, word, x + 4, 72 + j * 17, mint, 2)
      }
      c.restore()
    }
    const bitmap = canvas.transferToImageBitmap()
    self.postMessage(bitmap, [bitmap])
  }
}

function compare(source) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  const worker = new Worker(url)
  URL.revokeObjectURL(url)
  const c = document.querySelector('canvas').getContext('2d', { willReadFrequently: true })
  let frame = 0
  worker.onerror = (e) => {
    throw Error(e.message)
  }
  worker.onmessage = ({ data: bitmap }) => {
    c.drawImage(bitmap, 0, 0)
    bitmap.close()
    const pixels = c.getImageData(0, 0, 512, 288).data
    const half = pixels.length / 2
    for (let k = 0; k < half; k++)
      if (pixels[k] !== pixels[k + half])
        throw Error('Frame ' + frame + ' differs at pixel ' + Math.floor(k / 4))
    if (++frame < 150) worker.postMessage(frame)
    else console.log('HUD pixels verified')
  }
  worker.postMessage(frame)
}

const bundle = await build({
  stdin: {
    contents:
      "import { text, cream, dark, mint } from './ink.js'\n(" +
      drawFrames +
      ')(text, cream, dark, mint)',
    resolveDir: root,
  },
  platform: 'browser',
  target: 'es2021',
  bundle: true,
  write: false,
  minify: true,
})
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ||
    (process.platform === 'win32'
      ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
      : '/usr/bin/chromium'),
  headless: true,
  args: ['--headless=new', '--mute-audio'],
})
let timer
try {
  const page = await browser.newPage({ offline: true })
  const complete = new Promise((ok, fail) => {
    timer = setTimeout(() => fail(Error('Worker HUD check timed out')), 30000)
    page.on('pageerror', fail)
    page.on('console', (m) => {
      if (m.text() === 'HUD pixels verified') ok(m.text())
    })
  })
  const code = '(' + compare + ')(' + JSON.stringify(bundle.outputFiles[0].text) + ')'
  const html = '<canvas width="512" height="288"></canvas><script>' + code + '</script>'
  await page.goto('data:text/html;base64,' + Buffer.from(html).toString('base64'))
  assert.equal(await complete, 'HUD pixels verified')
  console.log('150 worker frames matched the reference at both text sizes.')
} finally {
  clearTimeout(timer)
  await browser.close()
}
