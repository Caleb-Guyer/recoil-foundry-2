import test from 'node:test'
import assert from 'node:assert/strict'
import { battleDisplay } from '../battle-display.js'
import { fresh, scenes } from '../catalog.js'
import { start } from '../run.js'
import { destinations, sceneryPlanner } from '../scenery.js'
import { addPreviews, storeScene, touchScene } from '../world.js'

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
  const { battle, region, host, plan, display } = harness()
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
  // A background preview job can hand off its originals with no clones
  // and no full panorama added to the page's six-region cache.
  const leftover = await run({ scene: 0, full: false, previews: true, reuse: true })
  assert.equal(attempts, 2)
  assert.deepEqual(leftover.result.layers, [])
  const art = leftover.result.copies
  assert.equal(art.length, 5)
  assert.ok(art.filter(Boolean).every((b) => !b.closed && leftover.transfers.includes(b)))
  region.onmessage({ data: leftover.result })
  assert.equal(touchScene(0), undefined)
  assert.equal(battle.sent.at(-1).data.layers, art)
  battle.onmessage({ data: { ready: true } })
  assert.equal(display.share.has(0), true)
  const count = region.sent.length
  plan({ screen: 'play', g: { scene: 0, practice: true, mode: 'play' } })
  assert.equal(region.sent.length, count, 'battle already owns this panorama')
  const duplicate = bitmap()
  await display.share(0, [], [duplicate])
  assert.equal(duplicate.closed, 1)
  assert.equal(clones, 0)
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

test('the 600 ms route forecast reuses battle layers and preserves empty bands', async () => {
  const { battle, display, region, plan, host } = harness()
  const game = start(1, ['twin', 'rail'], fresh())
  const route = [...new Set(destinations(game))].filter((id) => id !== game.scene)
  assert.ok(route.length >= 2)
  for (const id of scenes.keys()) {
    addPreviews(id, { ticket: bitmap(), sample: bitmap(), event: bitmap() })
    await display.share(id, [], [bitmap(), null])
  }
  battle.onmessage({ data: { ready: true } })
  let forecast
  host.setTimeout = (cb, delay) => {
    assert.equal(delay, 600)
    forecast = cb
  }
  plan({ screen: 'play', g: game })
  assert.equal(battle.sent.length, scenes.length)
  forecast()
  for (const page of route) {
    assert.deepEqual(battle.sent.at(-1).data, { page })
    const layers = [bitmap(), null]
    // A menu may have synchronously filled the same cache slot.
    const synchronous = page === route.at(-1) && [bitmap(), null]
    if (synchronous) storeScene(page, synchronous)
    battle.onmessage({ data: { page, layers } })
    await Promise.resolve()
    assert.equal(touchScene(page), synchronous || layers)
    assert.equal(layers[0].closed, synchronous ? 1 : 0)
  }
  assert.equal(region.sent.length, 0)
})

test('failed copies, lost battle layers and worker shutdown fall back to the region worker', async () => {
  for (const [scene, failure] of [
    [10, 'clone'],
    [11, 'missing'],
    [12, 'shutdown'],
  ]) {
    const { battle, display, region, plan } = harness()
    addPreviews(scene, { ticket: bitmap(), sample: bitmap(), event: bitmap() })
    await display.share(scene, [], [bitmap()])
    battle.onmessage({ data: { ready: true } })
    plan({ screen: 'draft', g: { scene, mode: 'draft', choices: [] } })
    assert.deepEqual(battle.sent.at(-1).data, { page: scene })
    if (failure === 'shutdown') battle.onerror()
    else battle.onmessage({ data: { page: scene, missing: failure === 'missing' } })
    await Promise.resolve()
    assert.deepEqual(region.sent[0].data, { scene, full: true, previews: false })
    assert.equal(display.share.has(scene), failure === 'clone')
  }
})
