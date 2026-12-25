import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundtrack } from '../audio.js'
test('Night train reprises the junction phrase over a faster full-band part', () => {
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
  globalThis.AudioContext = class {
    state = 'running'
    currentTime = 0
    createBuffer(channels, n) {
      const pcm = new Float32Array(n)
      return { getChannelData: () => pcm }
    }
    createDelay = node
    createGain = node
    createDynamicsCompressor = node
  }
  const s = new Soundtrack()
  s.unlock()
  assert.ok(s.ctx)
  const glass = s.bank.glass.getChannelData(0)
  assert.ok(glass.every(Number.isFinite))
  assert.ok(glass.some((v) => v > 0.05))
  function part(id) {
    const notes = []
    s.voice = (name, track, t, v, pitch, pan, len) => {
      assert.ok(s.bank[name] && track)
      assert.ok([t, v, pitch, pan, len].every(Number.isFinite) && len > 0)
      notes.push([name, pitch])
    }
    s.update(id)
    const delta = s.next / s.step
    for (let i = s.step; i < 96; i++) s.beat(i, i * delta, delta, id)
    return { notes, delta, melody: notes.filter(([key]) => key === 'glass') }
  }
  const slow = part('junction'),
    fast = part('lantern')
  assert.ok(fast.delta < slow.delta)
  assert.deepEqual(slow.melody, fast.melody)
  assert.ok(slow.melody.length >= 24)
  assert.ok(fast.notes.length > 2 * slow.notes.length)
  const steel = part('shutters'),
    clock = part('midnight')
  assert.ok(steel.notes.some(([id]) => id === 'mute'))
  assert.equal(steel.melody.length, 0)
  assert.ok(clock.melody.length >= 32)
  assert.ok(clock.delta < fast.delta)
  delete globalThis.AudioContext
})
