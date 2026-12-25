import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { runInNewContext } from 'node:vm'
import { Soundtrack } from '../audio.js'

function setup(t) {
  const workers = []
  let contexts = 0
  const node = () => ({
    threshold: {},
    ratio: {},
    knee: {},
    attack: {},
    release: {},
    gain: {},
    delayTime: {},
    connect() {},
  })
  const { document, Worker, AudioContext } = globalThis
  t.after(() => Object.assign(globalThis, { document, Worker, AudioContext }))
  globalThis.AudioContext = class {
    constructor() {
      contexts++
    }
    state = 'running'
    currentTime = 0
    createBuffer(channels, n, rate) {
      assert.equal(channels, 1)
      assert.equal(rate, 24000)
      const pcm = new Float32Array(n)
      return { getChannelData: () => pcm }
    }
    createDelay = node
    createGain = node
    createDynamicsCompressor = node
  }
  globalThis.document = {}
  globalThis.Worker = class {
    constructor(url) {
      this.url = url
      workers.push(this)
    }
    terminate() {
      this.terminated = true
    }
    async render() {
      const source = await resolveObjectURL(this.url).text()
      // No ambient game variables or audio device in this sandbox.
      runInNewContext(source, {
        postMessage: (data, transfer) => {
          assert.equal(transfer.length, 46)
          this.onmessage({ data: structuredClone(data, { transfer }) })
        },
      })
    }
  }
  return { workers, contexts: () => contexts }
}

test('Title preloads all 46 exact samples without opening an audio device', async (t) => {
  const { workers, contexts } = setup(t)
  const band = new Soundtrack()
  assert.equal(workers.length, 1)
  await workers[0].render()
  assert.equal(contexts(), 0)
  assert.equal(workers[0].terminated, true)
  assert.equal(resolveObjectURL(workers[0].url), undefined)
  band.unlock()
  await Promise.resolve()
  globalThis.Worker = undefined
  const direct = new Soundtrack()
  direct.unlock()
  assert.equal(Object.keys(band.bank).length, 46)
  for (const [id, buf] of Object.entries(direct.bank))
    assert.deepEqual(band.bank[id].getChannelData(0), buf.getChannelData(0), id)
})

test('An early gesture unlocks once and retains the first cues while the worker finishes', async (t) => {
  const { workers, contexts } = setup(t)
  const band = new Soundtrack()
  const cues = []
  band.voice = (key) => cues.push(key)
  band.unlock()
  band.play('select')
  band.unlock()
  band.play('start')
  band.update('title')
  assert.equal(contexts(), 1)
  assert.equal(band.bank, undefined)
  assert.deepEqual(cues, [])
  await workers[0].render()
  assert.deepEqual(cues, ['select', 'start'])
  band.update('title')
  assert.ok(cues.length > 2)
  assert.equal(workers.length, 1)
})

test('Blocked and failed workers fall back to local synthesis', async (t) => {
  const { workers } = setup(t)
  const band = new Soundtrack()
  band.unlock()
  workers[0].onerror({ preventDefault() {} })
  await Promise.resolve()
  assert.ok(band.bank.select)
  assert.equal(workers[0].terminated, true)
  assert.equal(resolveObjectURL(workers[0].url), undefined)

  globalThis.Worker = class {
    constructor() {
      throw Error('Not allowed')
    }
  }
  const blocked = new Soundtrack()
  blocked.unlock()
  assert.ok(blocked.bank.start)
})
