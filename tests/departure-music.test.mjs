import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundtrack } from '../audio.js'

function player() {
  const s = new Soundtrack()
  s.ctx = { state: 'running', currentTime: 0 }
  s.band = {}
  s.guitar = {}
  s.bank = {}
  return s
}

test('title and gear keep one audible pulse across quick changes and respect music off', () => {
  const s = player()
  const hits = []
  s.voice = (key, _, t) => hits.push([key, t])
  assert.equal(s.menuPhase(), null)
  s.update('title')
  const downbeat = hits[0][1]
  const quarter = (4 * (s.next - downbeat)) / s.step
  assert.ok(hits.some(([key, t]) => key === 'kickDrum' && t === downbeat))
  assert.ok(hits.some(([key, t]) => key === 'twang' && t === downbeat))
  assert.ok(Math.abs(quarter - 60 / 144) < 1e-6)
  const start = s.next,
    total = hits.length
  s.ctx.baseLatency = 0.01
  s.ctx.outputLatency = 0.02
  s.ctx.currentTime = downbeat + 0.03
  for (const page of ['gear', 'title', 'gear']) {
    s.update(page)
    assert.equal(s.next, start)
    assert.equal(hits.length, total)
    assert.ok(s.menuPhase() < 1e-6)
  }
  s.ctx.currentTime += quarter / 2
  s.update('gear')
  assert.ok(Math.abs(s.menuPhase() - 0.5) < 1e-6)
  s.music = 0
  const last = hits.length
  s.ctx.currentTime += 1
  s.update('title')
  assert.equal(s.menuPhase(), null)
  assert.equal(hits.length, last)
  s.music = 1
  s.update('ride')
  assert.equal(s.menuPhase(), null)
})

test('loadout adds to the theme and all 32 bars leave space in the mixer for effects', () => {
  const s = player()
  // Use the real patches for their durations without opening an audio device.
  s.ctx.createBuffer = (_, n, rate) => ({
    duration: n / rate,
    getChannelData: () => new Float32Array(n),
  })
  s.install()
  const parts = {}
  for (const mood of ['title', 'gear', 'rest', 'ride', 'boss']) {
    // Compare each arrangement from its own first downbeat.
    s.update('pause')
    const notes = (parts[mood] = [])
    let ends = []
    s.voice = (key, bus, t, gain, pitch, pan, length) => {
      assert.ok(s.bank[key] && bus)
      assert.ok([t, gain, pitch, pan, length].every(Number.isFinite))
      assert.ok(pitch > 0 && gain > 0 && length > 0)
      notes.push([key, t, pitch])
      ends.push(t + Math.min(length + 0.002, s.bank[key].duration / pitch))
    }
    for (let frame = 0; frame < 4500; frame++) {
      s.ctx.currentTime = frame / 60
      ends = ends.filter((end) => end + 1 / 60 >= s.ctx.currentTime)
      s.update(mood)
      assert.ok(ends.length <= 24, mood + ' crowded the sample pool')
      if (s.step >= 512) break
    }
    assert.equal(s.step, 512)
  }
  const hook = ([key]) => key === 'twang'
  assert.deepEqual(parts.gear.filter(hook), parts.title.filter(hook))
  assert.ok(parts.gear.length > parts.title.length)
  assert.ok(parts.rest.length < parts.title.length)
})
