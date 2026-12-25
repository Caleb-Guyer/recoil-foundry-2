import test from 'node:test'
import assert from 'node:assert/strict'
import { Soundtrack } from '../audio.js'
import { scenes } from '../catalog.js'
import { landscapeMood, landscapeScores, nextLayer } from '../landscape-music.js'
import { trackAction } from '../track-action.js'

function band() {
  const s = new Soundtrack()
  s.ctx = {
    currentTime: 0,
    state: 'running',
    createBuffer: (_, n, rate) => ({
      duration: n / rate,
      getChannelData: () => new Float32Array(n),
    }),
  }
  s.guitar = {}
  s.band = {}
  s.bank = {}
  return s
}

test('Each environment has a distinct tune and fully scored measures', () => {
  const heads = new Set(),
    grooves = new Set()
  assert.equal(Object.keys(landscapeScores).length, scenes.length)
  for (const id of scenes.keys()) {
    const s = landscapeScores[landscapeMood(id)]
    assert.equal(s.scene, id)
    assert.equal(s.steps, s.pick.length)
    assert.equal(s.steps % s.pulse, 0)
    assert.equal(s.bars.length, 8)
    assert.ok([...s.bass, ...s.pick].every((x) => '.R358'.includes(x)))
    for (const step of [...s.kick, ...s.back, ...s.lift]) assert.ok(step >= 0 && step < s.steps)
    const melody = []
    for (const bar of s.bars) {
      assert.equal((bar.length - 1) % 3, 0)
      let last = -1
      for (let i = 1; i < bar.length; i += 3) {
        assert.ok(bar[i] > last && bar[i] + bar[i + 2] <= s.steps && bar[i + 2] > 0)
        melody.push(bar[i + 1])
        last = bar[i]
      }
    }
    // Changing just the key, tempo or instrument isn't a new theme.
    heads.add(melody.map((note) => note - melody[0]).join(','))
    grooves.add([s.bass, s.kick, s.back].join('/'))
  }
  assert.equal(heads.size, scenes.length)
  assert.equal(grooves.size, scenes.length)
  assert.equal(landscapeMood(999), 'ride')
})

test('All four arrangements build on the same grid and leave room for co-op effects', () => {
  const s = band()
  s.install()
  for (const track of Object.values(landscapeScores)) {
    let previous = 0
    for (const action of [0, 0.27, 0.54, 0.95, 'wave']) {
      s.update('dead')
      let ends = [],
        count = 0,
        peak = 0
      s.voice = (key, bus, t, gain, rate, pan, length) => {
        assert.ok(s.bank[key] && bus)
        assert.ok([t, gain, rate, pan, length].every(Number.isFinite))
        assert.ok(length > 0 && gain > 0 && rate > 0 && Math.abs(pan) <= 1)
        if (s.step < track.steps * 32) count++
        ends.push(t + Math.min(s.bank[key].duration / rate, length + 0.002))
      }
      for (let frame = 0; frame < 60 * track.tick * track.steps * 32; frame++) {
        s.ctx.currentTime = frame / 60
        ends = ends.filter((end) => end + 1 / 60 >= s.ctx.currentTime)
        s.update(track.mood, action === 'wave' ? (frame % 79) / 79 : action)
        peak = Math.max(peak, ends.length)
      }
      assert.ok(peak <= 24, scenes[track.scene] + ' peak ' + peak)
      assert.ok(Math.abs(s.next - (s.step * track.tick + 0.01)) < 1e-6)
      if (action !== 'wave') assert.ok(count > previous, scenes[track.scene])
      previous = count
    }
  }
})

test('The audible beat drives scenery, including triplets, lookahead, pauses and muting', () => {
  for (const id of scenes.keys()) {
    const s = band(),
      mood = landscapeMood(id),
      score = landscapeScores[mood]
    let notes = 0
    s.voice = () => notes++
    s.update(mood, 0.84)
    assert.equal(s.lineLayer, 3)
    s.ctx.outputLatency = 0.02
    s.ctx.baseLatency = 0.01
    const half = 0.04 + score.tick * score.pulse * 0.5
    while (s.ctx.currentTime + 1 / 60 < half) {
      s.ctx.currentTime += 1 / 60
      s.update(mood)
    }
    s.ctx.currentTime = half
    s.update(mood)
    assert.ok(Math.abs(s.landscapeBeat(id) - 0.5) < 1e-6)
    assert.equal(s.landscapeBeat(id + 1), null)
    assert.equal(s.lineAction, 0.84)
    const expected = Math.ceil((s.ctx.currentTime - 0.01) / score.tick)
    s.update('pause')
    assert.equal(s.lineSteps[id], expected)
    assert.equal(s.landscapeBeat(id), null)
    s.ctx.currentTime += 30
    s.update(mood, 0.84)
    assert.ok(s.step >= expected && s.step <= expected + 2)
    const played = notes
    s.music = 0
    s.ctx.currentTime += 2
    s.update(mood, 0.1)
    assert.equal(notes, played)
    assert.equal(s.landscapeBeat(id), null)
    s.update('rest')
    assert.equal(s.lineSteps[id] % score.steps, 0)
    s.update('title')
    assert.equal(s.lineSteps.length, 0)
  }
})

test('Sustained fire leaves room for the band without weakening warnings or effects-only play', () => {
  const s = band()
  s.effects = {}
  const effects = []
  s.voice = (key, bus, t, gain, pitch, pan, duration = Infinity) => {
    if (bus === s.effects) effects.push({ key, gain, duration })
  }
  s.update(landscapeMood(6), 0.9)
  for (const key of ['shoot', 'scatter', 'warning']) {
    s.play(key)
    s.ctx.currentTime += 0.24
    s.play(key)
    s.ctx.currentTime += 0.24
    s.music = 0
    s.play(key)
    s.ctx.currentTime += 1
    s.music = 0.7
    const [first, repeat, unscored] = effects.splice(0)
    assert.deepEqual(first, unscored)
    if (key === 'warning') assert.deepEqual(first, repeat)
    else {
      assert.ok(repeat.gain < first.gain)
      assert.ok(repeat.duration < first.duration)
    }
  }
})

test('The action envelope hears visible threats and new hits, never the size of an idle volley', () => {
  const read = trackAction()
  const g = {
    level: 1,
    clock: 0,
    cam: 0,
    chain: 0,
    chainT: 0,
    foes: [{ hp: 4, x: 800, y: 205, elite: true }],
    players: [{ hp: 5, x: 190, y: 210 }],
    sounds: [['shoot'], ['rail']],
    shots: Array(700).fill({}),
    enemy: [],
    blasts: [],
  }
  const observation = read(g)
  function run(count) {
    for (let i = 0; i < count; i++) {
      g.clock += 1 / 60
      read(g, 0.5)
    }
    return observation.action
  }
  const before = structuredClone(g)
  assert.equal(run(90), 0)
  assert.deepEqual(g, { ...before, clock: g.clock })
  g.foes[0].x = 210
  g.enemy = Array(6).fill({ x: 151, y: 82 })
  g.sounds = [['kick'], ['kill']]
  g.chain = 3
  g.chainT = 2.3
  assert.ok(run(48) > 0.8)
  const frozen = observation.action
  assert.equal(read(g, 0.2).action, frozen)
  g.foes = []
  g.enemy = []
  g.sounds = []
  g.chainT = 0
  assert.ok(run(8) > 0.5)
  assert.ok(run(180) < 0.05)
  g.chainT = 2.3
  run(30)
  g.level++
  assert.equal(read(g).action, 0)
  assert.equal(read(null), null)
  assert.equal(nextLayer(3, 0.65), 3)
  assert.equal(nextLayer(2, 0.65), 2)
  assert.equal(nextLayer(3, 0), 0)
})
