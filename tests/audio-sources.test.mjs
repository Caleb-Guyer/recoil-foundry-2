import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { prepareSources, sourceProgram } from '../audio-sources.js'
import { Soundtrack } from '../audio.js'

function fixture(t) {
  let node, processor, Processor
  const sandbox = {
    AudioWorkletProcessor: class {
      constructor() {
        this.port = { postMessage: (data) => node.port.onmessage({ data }) }
      }
    },
    sampleRate: 48000,
    currentFrame: 0,
    registerProcessor(name, ctor) {
      assert.equal(name, 'rf-sources')
      Processor = ctor
    },
  }
  const old = globalThis.AudioWorkletNode
  t.after(() => {
    if (old === undefined) delete globalThis.AudioWorkletNode
    else globalThis.AudioWorkletNode = old
  })
  const connections = new Map()
  globalThis.AudioWorkletNode = class {
    constructor(ctx, name, options) {
      node = this
      processor = new Processor(options)
      this.port = { postMessage: (data) => processor.port.onmessage({ data }), close() {} }
    }
    connect(gain, i) {
      assert.ok(!connections.has(i))
      connections.set(i, gain)
    }
    disconnect(i) {
      assert.ok(connections.delete(i))
    }
  }
  const ctx = {
    state: 'running',
    currentTime: 0,
    createBufferSource: () => ({ native: true, playbackRate: {}, connect() {}, start() {} }),
    createGain: () => ({ gain: {}, connect() {} }),
    audioWorklet: {
      async addModule(url) {
        const text = decodeURIComponent(url.slice(url.indexOf(',') + 1))
        assert.equal(text, sourceProgram)
        runInNewContext(text, sandbox)
      },
    },
  }
  const band = new Soundtrack()
  const buffer = {
    numberOfChannels: 1,
    length: 5,
    duration: 5 / 24000,
    sampleRate: 24000,
    getChannelData: () => Float32Array.of(0, 1, 0, -1, 0),
  }
  Object.assign(band, { ctx, bank: { shot: buffer }, effects: {}, guitar: {} })
  return {
    band,
    connections,
    get node() {
      return node
    },
    render(n) {
      const channels = Array.from({ length: 32 }, () => [new Float32Array(n)])
      assert.ok(processor.process([], channels))
      sandbox.currentFrame += n
      return channels[0][0]
    },
  }
}

test('stored samples keep sub-frame timing, resampling and release across blocks', async (t) => {
  const f = fixture(t)
  assert.equal(await prepareSources(f.band), true)
  const s = f.band.sourceFor('shot')
  s.connect({})
  let ended = 0
  s.onended = () => {
    ended++
    s.disconnect()
  }
  s.start(1.5 / 48000)
  assert.deepEqual([...f.render(4)], [0, 0, 0.25, 0.75])
  assert.equal(ended, 0)
  s.stop(6 / 48000)
  assert.deepEqual([...f.render(5)], [0.75, 0.25, 0, 0, 0])
  assert.equal(ended, 1)
  const next = f.band.sourceFor('shot')
  next.connect({})
  next.playbackRate.value = 2
  next.onended = () => {
    ended++
    next.disconnect()
  }
  next.start(0)
  f.node.port.onmessage({ data: [0, s.id] })
  assert.equal(f.connections.size, 1)
  assert.deepEqual([...f.render(6)], [0, 1, 0, -1, 0, 0])
  assert.equal(ended, 2)
  assert.equal(f.connections.size, 0)
})

test('the mixer keeps native echo taps, handles overlap and retires failed outputs', async (t) => {
  const f = fixture(t)
  const { band } = f
  assert.ok(await prepareSources(band))
  band.voice('shot', band.guitar, 0, 1)
  assert.ok([...band.active][0].src.native)
  for (let i = 0; i < 33; i++) band.voice('shot', band.effects, 0, 1)
  assert.equal(f.connections.size, 32)
  assert.equal([...band.active].filter((v) => v.src.native).length, 2)
  f.node.onprocessorerror()
  assert.equal(f.connections.size, 0)
  assert.equal(band.active.size, 2)
  assert.equal(band.sourceFor, null)
})

test('blocked worklets and pending loads leave ordinary browser audio available', async (t) => {
  const { band } = fixture(t)
  band.ctx.audioWorklet.addModule = async () => {
    throw Error('blocked')
  }
  assert.equal(await prepareSources(band), false)
  band.voice('shot', band.effects, 0, 1)
  assert.ok([...band.active][0].src.native)
  band.ctx.audioWorklet.addModule = async () => {
    band.ctx.state = 'closed'
  }
  assert.equal(await prepareSources(band), false)
  delete band.ctx.audioWorklet
  assert.equal(await prepareSources(band), false)
})
