import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { runInNewContext } from 'node:vm'
import { Soundtrack } from '../audio.js'
import { gunPaths } from '../gun-paths.js'

const paths = Object.values(gunPaths).flat()
const samples = 46 + paths.length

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
          assert.equal(transfer.length, samples)
          this.onmessage({ data: structuredClone(data, { transfer }) })
        },
      })
    }
  }
  return { workers, contexts: () => contexts }
}

test('Title preloads the exact original and evolved samples without opening an audio device', async (t) => {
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
  assert.equal(Object.keys(band.bank).length, samples)
  for (const [id, buf] of Object.entries(direct.bank))
    assert.deepEqual(band.bank[id].getChannelData(0), buf.getChannelData(0), id)
  for (const { id } of paths) {
    const pcm = band.bank['shot:' + id].getChannelData(0)
    assert.ok(pcm.every(Number.isFinite) && pcm.some((v) => v > 0.25), id)
    assert.ok(pcm.length < 24000 * 0.5, id)
  }
})

test('Rapid-fire co-op keeps both evolved shots audible and limits echoes without reducing warnings', async (t) => {
  const { workers } = setup(t)
  const band = new Soundtrack()
  const cues = []
  band.voice = (key, bus, t, volume, pitch, pan) => cues.push({ key, volume, pan })
  band.unlock()
  const burst = () => {
    for (let i = 0; i < 4; i++) {
      band.play('shoot', -1, 'redshift')
      band.play('shoot', 1, 'swarmhalo')
    }
  }
  burst()
  band.play('warning')
  await workers[0].render()
  assert.deepEqual(cues.map((v) => v.key), ['shot:redshift', 'shot:swarmhalo', 'warning'])
  assert.ok(cues[0].pan < 0 && cues[1].pan > 0)
  assert.ok(cues[1].volume < cues[0].volume)
  assert.equal(cues[2].volume, 0.46)
  for (let frame = 1; frame < 60; frame++) {
    band.ctx.currentTime = frame / 60
    burst()
  }
  assert.ok(cues.length > 20 && cues.length <= 41)
  band.ctx.currentTime = 2
  band.play('shoot', 0, 'removed-path')
  assert.equal(cues.at(-1).key, 'shoot')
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
