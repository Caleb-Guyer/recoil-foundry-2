import test from 'node:test'
import assert from 'node:assert/strict'
import { battleDisplay } from '../battle-display.js'
import { sceneryPlanner } from '../scenery.js'
import { touchScene } from '../world.js'

function bitmap(source) {
  return {
    source,
    closed: 0,
    close() {
      this.closed++
    },
  }
}
class Surface {
  getContext() {
    return this
  }
  createLinearGradient() {
    return { addColorStop() {} }
  }
  translate() {}
  fillRect() {}
  drawImage() {}
  transferToImageBitmap() {
    return bitmap(this)
  }
}

function harness() {
  const workers = []
  const host = {
    location: { protocol: 'https:' },
    OffscreenCanvas: Surface,
    Worker: class {
      sent = []
      constructor() {
        workers.push(this)
      }
      postMessage(data, transfers) {
        this.sent.push({ data, transfers })
      }
      terminate() {}
    },
    setTimeout() {},
    createImageBitmap: async (image) => bitmap(image),
  }
  const display = battleDisplay({}, {}, host)
  const plan = sceneryPlanner(host, display.share)
  const [battle, region] = workers
  return { battle, region, display, host, plan }
}

test('Region worker sends complete, independent battle layers without copying on the page', async (t) => {
  const { battle, region, host, plan } = harness()
  const old = { self: globalThis.self, OffscreenCanvas: globalThis.OffscreenCanvas }
  t.after(() => {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.OffscreenCanvas = Surface
  globalThis.self = { createImageBitmap: async (image) => bitmap(image) }
  await import('../region-worker.js')
  const run = (data) =>
    new Promise((resolve) => {
      self.postMessage = (result, transfers) => resolve({ result, transfers })
      self.onmessage({ data })
    })

  let clones = 0
  host.createImageBitmap = async (image) => {
    clones++
    return bitmap(image)
  }
  plan({ screen: 'play', g: { scene: 4, practice: true, mode: 'play' } })
  const request = region.sent[0].data
  assert.equal(request.battle, true)
  const { result, transfers } = await run(request)
  const { layers, copies, crops } = result
  assert.equal(layers.length, 5)
  assert.equal(copies[1], null)
  assert.deepEqual(copies.map((copy) => copy?.source ?? null), layers)
  assert.equal(transfers.length, 11)
  assert.deepEqual(
    new Set(transfers),
    new Set([...layers, ...copies, ...Object.values(crops)].filter(Boolean)),
  )
  region.onmessage({ data: result })
  assert.equal(touchScene(4), layers)
  assert.equal(clones, 0)
  assert.equal(battle.sent[0].data.layers, copies)
  assert.deepEqual(battle.sent[0].transfers, copies.filter(Boolean))

  // A partially successful clone leaves the original panorama intact.
  const partial = bitmap()
  let attempts = 0
  self.createImageBitmap = async () => {
    if (attempts++) throw Error('copy unavailable')
    return partial
  }
  const retry = await run({ ...request, previews: false })
  assert.equal(partial.closed, 1)
  assert.equal(retry.result.copies, undefined)
  assert.deepEqual(retry.transfers, retry.result.layers.filter(Boolean))
  assert.ok(retry.transfers.every((image) => !image.closed))
  const preview = await run({ ...request, full: false })
  assert.equal(preview.transfers.length, 3)
  assert.equal(attempts, 2)
})

test('A prepared scene supersedes a slow refill and releases copies if the worker stops', async () => {
  const { battle, display, region, host, plan } = harness()
  const stale = bitmap()
  host.createImageBitmap = async () => stale
  const refill = display.share(1, [bitmap()])
  const layers = [bitmap()]
  const copies = [bitmap()]
  await display.share(1, layers, copies)
  await refill
  assert.equal(battle.sent.length, 1)
  assert.equal(battle.sent[0].data.layers, copies)
  assert.equal(stale.closed, 1)
  battle.postMessage = () => {
    throw Error('transfer failed')
  }
  const failed = bitmap()
  await display.share(2, layers, [failed])
  assert.equal(failed.closed, 1)
  battle.onerror()
  const late = bitmap()
  await display.share(2, layers, [late])
  assert.equal(late.closed, 1)
  assert.equal(layers[0].closed, 0)
  plan({ screen: 'play', g: { scene: 2, practice: true, mode: 'play' } })
  assert.equal(region.sent[0].data.battle, undefined)
})
