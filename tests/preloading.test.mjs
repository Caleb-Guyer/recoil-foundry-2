import test from 'node:test'
import assert from 'node:assert/strict'
import { sceneryPlanner } from '../scenery.js'
import { hasPreviews, touchScene } from '../world.js'
import { scenes } from '../catalog.js'

test('panorama builds yield between transfers and new routes take priority', () => {
  let worker,
    pending,
    scheduled = 0,
    stopped = false
  const sent = []
  const host = {
    Worker: class {
      constructor() {
        worker = this
      }
      postMessage(request) {
        sent.push(request)
      }
      terminate() {
        stopped = true
      }
    },
    location: { protocol: 'https:' },
    OffscreenCanvas: class {
      transferToImageBitmap() {}
    },
    setTimeout(cb, ms) {
      assert.equal(pending, undefined)
      assert.ok(ms >= 16)
      pending = cb
      scheduled++
      return 0
    },
    clearTimeout(id) {
      assert.equal(id, 0)
      pending = undefined
    },
  }
  const warm = sceneryPlanner(host)
  const app = { screen: 'title', seed: 1 }
  function answer() {
    const { scene, previews, full } = sent.at(-1)
    worker.onmessage({
      data: {
        scene,
        crops: previews ? { ticket: {}, sample: {}, event: {} } : {},
        layers: full ? [{}] : [],
      },
    })
  }
  warm(app)
  assert.equal(sent.length, 1)
  answer()
  warm(app)
  assert.equal(sent.length, 1)
  assert.equal(scheduled, 1)
  assert.ok(pending)
  // An actual destination interrupts background requests.
  app.screen = 'play'
  app.g = { level: 3, practice: true, scene: 12, mode: 'play' }
  warm(app)
  assert.equal(pending, undefined)
  assert.equal(sent.length, 2)
  assert.equal(sent[1].scene, 12)
  app.g = { ...app.g, scene: 13 }
  warm(app)
  assert.equal(sent.length, 2)
  answer()
  assert.equal(sent.length, 2)
  const resume = pending
  pending = undefined
  resume()
  assert.equal(sent.length, 3)
  assert.equal(sent[2].scene, 13)
  answer()
  assert.ok(touchScene(13))
  assert.equal(sent.length, 3)
  let count = 0
  while (pending && count++ < scenes.length + 2) {
    const cb = pending
    pending = undefined
    const before = sent.length
    cb()
    if (before !== sent.length) answer()
  }
  assert.equal(pending, undefined)
  assert.ok(scenes.every((_, s) => hasPreviews(s)))
  assert.equal(new Set(sent.map((m) => m.scene)).size, scenes.length)
  worker.onerror({ preventDefault() {} })
  assert.equal(stopped, true)
})
