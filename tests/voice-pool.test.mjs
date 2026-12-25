import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Soundtrack } from '../audio.js'

function mixer(stereo = true) {
  const band = new Soundtrack()
  const sources = [],
    gains = [],
    panners = []
  function node(list, fields) {
    const n = {
      ...fields,
      connect(to) {
        assert.equal(this.to, undefined, 'duplicate connection')
        this.to = to
      },
      disconnect() {
        assert.ok(this.to, 'already disconnected')
        this.to = undefined
      },
    }
    list.push(n)
    return n
  }
  const ctx = {
    currentTime: 1,
    state: 'running',
    close() {
      this.state = 'closed'
    },
    createBufferSource() {
      return node(sources, {
        playbackRate: {},
        start(t) {
          this.startAt = t
        },
        stop(t) {
          this.stopAt = t
        },
      })
    },
    createGain() {
      const events = []
      const gain = {
        events,
        cancelScheduledValues(t) {
          events.push(['cancel', t])
        },
        setValueAtTime(v, t) {
          events.push(['set', v, t])
        },
        linearRampToValueAtTime(v, t) {
          events.push(['ramp', v, t])
        },
        setTargetAtTime(v, t, k) {
          events.push(['fade', v, t, k])
        },
      }
      return node(gains, { gain })
    },
  }
  if (stereo) ctx.createStereoPanner = () => node(panners, { pan: {} })
  Object.assign(band, { ctx, bank: { hit: { duration: 2 } }, effects: {}, band: {}, guitar: {} })
  return { band, ctx, sources, gains, panners }
}

test('Finished notes release their controls without retaining or restarting the source', () => {
  const { band, ctx, sources, gains, panners } = mixer()
  band.voice('hit', band.guitar, 1.1, 0.7, 1.2, -0.8, 0.5)
  const [first] = sources
  const [gain] = gains
  assert.equal(first.buffer, band.bank.hit)
  assert.equal(first.startAt, 1.1)
  assert.equal(first.stopAt, 1.1 + 0.5 + 0.002)
  assert.equal(first.playbackRate.value, 1.2)
  assert.equal(gain.gain.value, 0.7)
  assert.equal(gain.to, panners[0])
  assert.equal(panners[0].to, band.guitar)
  assert.equal(panners[0].pan.value, -0.8)
  assert.deepEqual(gain.gain.events, [
    ['set', 0.7, 1.1 + 0.5 * 0.77],
    ['ramp', 0, 1.6],
  ])
  ctx.currentTime = 1.2
  band.update('pause')
  assert.deepEqual(gain.gain.events.slice(-2), [
    ['cancel', 1.2],
    ['fade', 0, 1.2, 0.012],
  ])
  assert.equal(first.stopAt, 1.2 + 0.067)
  const stale = first.onended
  stale()
  assert.equal(first.onended, null)
  assert.equal(first.to, undefined)
  assert.equal(band.idle[0].src, null)
  ctx.currentTime = 2
  band.voice('hit', band.guitar, 2.09, 0.3, 0.9, 2)
  const second = sources[1]
  assert.notEqual(second, first)
  assert.equal(second.startAt, 2.09)
  assert.equal(second.playbackRate.value, 0.9)
  assert.equal(second.stopAt, undefined)
  assert.equal(second.to, gain)
  assert.equal(gains.length, 1)
  assert.equal(panners.length, 1)
  assert.equal(panners[0].pan.value, 1)
  assert.deepEqual(gain.gain.events.slice(-2), [
    ['cancel', 0],
    ['set', 0.3, 2],
  ])
  stale()
  assert.equal(band.active.size, 1)
  assert.equal(band.idle.length, 0)
  assert.equal(second.to, gain)
  second.onended()
  assert.equal(band.active.size, 0)
})

test('Effects, dry music and delayed music keep their destinations and panner bypass', () => {
  const { band, sources, gains, panners } = mixer()
  const buses = [band.effects, band.band, band.guitar]
  for (let pass = 0; pass < 10; pass++) {
    for (const dest of buses) {
      for (const pan of [0, -0.5]) {
        band.voice('hit', dest, 1, 0.1, 1, pan)
        const src = sources.at(-1)
        if (!pan) assert.equal(src.to.to, dest)
        else assert.equal(src.to.to.to, dest)
        src.onended()
      }
    }
  }
  assert.equal(sources.length, 60)
  assert.equal(gains.length, 6)
  assert.equal(panners.length, 3)
  band.voice('hit', band.effects, 1, 0.1)
  band.voice('hit', band.band, 1, 0.1)
  band.update('pause')
  assert.equal(sources.at(-2).stopAt, undefined)
  assert.equal(sources.at(-1).stopAt, 1.067)
})

test('An unavailable stereo panner retains the original direct route', () => {
  const { band, sources, gains } = mixer(false)
  for (const pan of [0, -0.1, 0.8]) {
    band.voice('hit', band.effects, 1, 0.25, 1, pan)
    assert.equal(sources.at(-1).to.to, band.effects)
    sources.at(-1).onended()
  }
  assert.equal(gains.length, 1)
})

test('Overlapping voices remain independent, idle controls are bounded and shutdown releases both', () => {
  const { band, sources, gains, panners, ctx } = mixer()
  for (let i = 0; i < 100; i++) band.voice('hit', band.effects, 1, 0.1, 1, 0.25)
  assert.equal(sources.length, 64)
  assert.equal(gains.length, 64)
  assert.equal(panners.length, 64)
  for (const src of sources) src.onended()
  assert.equal(band.idle.length, 32)
  assert.equal(gains.filter((g) => g.to).length, 32)
  assert.equal(panners.filter((p) => p.to).length, 32)
  band.voice('hit', band.effects, 2, 0.3, 1, -0.5)
  const late = sources.at(-1).onended
  band.disable()
  late()
  assert.equal(ctx.state, 'closed')
  assert.equal(band.idle.length, 0)
  assert.equal(band.active.size, 0)
  assert.ok([...sources, ...gains, ...panners].every((n) => !n.to))
})
