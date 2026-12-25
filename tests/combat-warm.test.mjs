import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spriteSheet } from '../sprite-sheet.js'
import { sceneryPlanner } from '../scenery.js'
import { storeScene } from '../world.js'

test('Priming sheets never uses a slot or leaves a test pixel in the first sprite', (t) => {
  const original = globalThis.OffscreenCanvas
  t.after(() => {
    if (original === undefined) delete globalThis.OffscreenCanvas
    else globalThis.OffscreenCanvas = original
  })
  const pages = []
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      this.width = width
      this.height = height
      pages.push(this)
    }
    getContext() {
      return this
    }
    fillRect() {
      this.dot = true
    }
    clearRect(x, y, w, h) {
      if (x + this.x === 0 && y + this.y === 0 && w && h) this.dot = false
    }
    translate(x, y) {
      this.x = x
      this.y = y
    }
    beginPath() {}
    rect() {}
    clip() {}
    save() {}
    restore() {}
  }
  const copies = []
  const preview = { drawImage: (surface) => copies.push(surface) }
  const sheet = spriteSheet(192, 14, 130, 16)
  sheet.prime(preview)
  sheet.prime(preview)
  assert.equal(pages.length, 3)
  assert.deepEqual(copies, pages)
  assert.ok(pages.every((p) => p.dot && p.width === 768 && p.height === 224))
  const paint = (ctx) => assert.equal(ctx.dot, false)
  for (let i = 0; i < 130; i++) sheet.make(i, 32, 14, paint)
  assert.equal(pages.length, 3)
  assert.equal(sheet.get(63).x, 576)
  assert.equal(sheet.get(63).y, 210)
  assert.equal(sheet.get(64).sheet, pages[1])
  assert.equal(sheet.get(64).y, 0)
  sheet.prime(preview)
  assert.equal(copies.length, 3)
  assert.equal(sheet.get(0).sheet, pages[0])
  sheet.make(130, 42, 14, paint)
  assert.equal(sheet.get(0), undefined)
  assert.equal(sheet.get(1).x, 192)
})

function planner() {
  const sent = [],
    shared = [],
    timers = new Map()
  let id = 0,
    worker
  const host = {
    location: { protocol: 'https:' },
    Worker: class {
      constructor() {
        worker = this
      }
      postMessage(message) {
        sent.push(message)
      }
    },
    OffscreenCanvas: class {
      transferToImageBitmap() {}
    },
    setTimeout(fn, ms) {
      timers.set(++id, { fn, ms })
      return id
    },
    clearTimeout(id) {
      timers.delete(id)
    },
  }
  const plan = sceneryPlanner(host, (scene) => shared.push(scene))
  const g = { scene: 0, level: 1, practice: true, mode: 'play' }
  const a = { g, screen: 'play' }
  storeScene(0, [{}])
  return { plan: () => plan(a), g, timers, sent, shared, worker }
}

test('A ready departure shares the current region immediately and delays future work once', () => {
  const { plan, timers, shared, sent } = planner()
  plan()
  plan()
  assert.deepEqual(shared, [0])
  assert.equal(sent.length, 0)
  assert.equal(timers.size, 1)
  const [{ fn, ms }] = timers.values()
  assert.equal(ms, 600)
  fn()
  assert.deepEqual(sent, [{ scene: 0, full: false, previews: true }])
})

test('An urgent region cancels stale forecasts, including across an in-flight reply', () => {
  const { plan, timers, g, worker, sent } = planner()
  plan()
  g.scene = 5
  g.level++
  plan()
  assert.equal(timers.size, 0)
  assert.deepEqual(sent, [{ scene: 5, full: true, previews: true }])
  g.scene = 0
  g.level++
  plan()
  worker.onmessage({ data: { scene: 5, layers: [{}], crops: {} } })
  assert.deepEqual(
    [...timers.values()].map((t) => t.ms),
    [600],
  )
  assert.equal(sent.length, 1)
})
