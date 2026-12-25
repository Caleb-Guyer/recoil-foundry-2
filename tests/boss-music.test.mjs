import test from 'node:test'
import assert from 'node:assert/strict'
import { allBosses, jobs } from '../catalog.js'
import { guardianNames } from '../guardians.js'
import { Soundtrack, bossIntroFrames, bossMood } from '../audio.js'
import { bossScores } from '../boss-music.js'

const routes = [
  ...allBosses.map((job) => ({ job })),
  ...Object.keys(guardianNames).map((id) => ({
    job: 'locks',
    siding: { id },
    guardian: { name: guardianNames[id] },
  })),
]

function mixer() {
  const band = new Soundtrack()
  band.ctx = { currentTime: 0, state: 'running' }
  band.guitar = {}
  band.band = {}
  band.bank = {}
  return band
}

test('Distinct entrance and battle melodies cover every rival, guardian and return boss', () => {
  for (const job of Object.keys(jobs))
    if (!allBosses.includes(job)) assert.equal(bossMood({ job }), null)
  const front = { job: 'locks', siding: { id: 'loom' }, raidEvent: { id: 'twins' } }
  assert.equal(bossMood(front), null)
  const moods = new Set(),
    entrances = new Set(),
    fights = new Set()
  for (const game of routes) {
    const id = game.siding?.id ?? game.job
    const mood = bossMood(game)
    assert.ok(mood)
    const score = bossScores[mood]
    assert.equal(score.id, id)
    moods.add(mood)
    const [entry, ...fight] = score.lines
    assert.equal(fight.length, 8)
    // Compare intervals from each phrase's first note, ignoring key, sample, pan and tempo.
    const shape = (row) => {
      assert.equal(row.length % 3, 1)
      const intervals = []
      for (let j = 1; j < row.length; j += 3) {
        const [pos, note, len] = row.slice(j, j + 3)
        assert.ok(Number.isInteger(pos) && pos >= 0 && pos < score.steps)
        assert.ok(Number.isFinite(note) && len > 0 && pos + len <= score.steps)
        intervals.push([pos, note - row[2], len])
      }
      return intervals
    }
    entrances.add(JSON.stringify(shape(entry)))
    fights.add(JSON.stringify(fight.map(shape)))
    const frames = bossIntroFrames(id)
    assert.ok(frames >= 81 && frames <= 132)
    assert.ok(Math.abs(frames / 60 - score.tick * score.steps) <= 1 / 120 + 1e-10)
  }
  for (const set of [moods, entrances, fights]) assert.equal(set.size, routes.length)
})

test('Each boss fills in its 32 bars without changing the entrance, tempo or 24-voice limit', () => {
  const band = mixer()
  band.ctx.createBuffer = (_, n, rate) => ({
    duration: n / rate,
    getChannelData: () => new Float32Array(n),
  })
  band.install()
  for (const game of routes) {
    const mood = bossMood(game),
      score = bossScores[mood]
    let previous = 0,
      entrance
    for (const progress of [0, 0.25, 0.5, 0.75, 'burst']) {
      let notes = 0
      const opening = []
      band.restartBoss()
      const landing = 0.01 + score.tick * score.steps
      let entering = false,
        landed = false,
        ends = []
      band.voice = (key, bus, t, gain, pitch, pan, length) => {
        if (band.step < score.steps) opening.push([key, t, gain, pitch, pan, length])
        else notes++
        assert.ok(band.bank[key] && bus)
        assert.ok([t, gain, pitch, pan, length].every(Number.isFinite))
        assert.ok(gain > 0 && pitch > 0 && length > 0 && Math.abs(pan) <= 1)
        if (
          ['twang', 'glass', 'mute', 'horn', 'reed', 'pipe', 'peal', 'drive', 'saws'].includes(key)
        ) {
          if (Math.abs(t - 0.01) < 1e-6) entering = true
          if (Math.abs(t - landing) < 1e-6) landed = true
        }
        ends.push(t + Math.min(length + 0.002, band.bank[key].duration / pitch))
      }
      const through = 33 * score.steps
      for (let frame = 0; frame <= 60 * through * score.tick; frame++) {
        band.ctx.currentTime = frame / 60
        ends = ends.filter((end) => end + 1 / 60 >= band.ctx.currentTime)
        // Burst damage can skip a whole phase right after a busy
        // downbeat while the previous arrangement is still ringing.
        const burst = band.step > 9 * score.steps ? 0.75 : 0.25
        band.update(mood, progress === 'burst' ? burst : progress)
        assert.ok(ends.length <= 24, mood + ' crowded the sampler')
        if (band.step >= through) break
      }
      assert.equal(band.step, through)
      assert.ok(entering && landed, mood + ' missed a downbeat')
      if (!entrance) entrance = opening
      else assert.deepEqual(opening, entrance)
      if (progress !== 'burst') assert.ok(notes > previous, mood + ' lost momentum at ' + progress)
      previous = notes
    }
  }
})

test('Each defeat resolves the theme once and leaves effects and subsequent escapes live', () => {
  const band = mixer(),
    endings = new Set()
  const events = []
  band.voice = (key, bus, t, gain, pitch, pan, length) =>
    events.push([key, t, gain, pitch, pan, length])
  const stops = []
  for (const music of [true, false])
    band.active.add({
      music,
      gain: { gain: { cancelScheduledValues() {}, setTargetAtTime() {} } },
      src: {
        stop() {
          stops.push(music)
        },
      },
    })
  for (const game of routes) {
    const mood = bossMood(game),
      { id } = bossScores[mood]
    band.restartBoss()
    band.ctx.currentTime = 0
    band.update(mood)
    events.length = stops.length = 0
    band.bossFall(id)
    assert.deepEqual(stops, [true])
    const count = events.length
    assert.ok(count >= 4 && count <= 7)
    for (const [, t, gain, pitch, pan, length] of events) {
      assert.ok(t >= 0 && t + length <= 1)
      assert.ok(gain > 0 && gain < 0.4 && pitch > 0 && Math.abs(pan) <= 1)
    }
    endings.add(JSON.stringify(events.map(([, t]) => t)))
    band.bossFall(id)
    band.ctx.currentTime += 0.2
    band.update(mood, 1)
    assert.equal(events.length, count)
    if (id === 'boss' || id === 'ghost') {
      band.update(id === 'boss' ? 'shutters' : 'midnight')
      assert.deepEqual(stops, [true])
      assert.ok(events.length > count)
      band.update('pause')
      assert.deepEqual(stops, [true, true])
    }
    band.restartBoss()
    band.music = 0
    events.length = 0
    band.update(mood)
    band.bossFall(id)
    band.music = 1
    band.update(mood)
    assert.equal(events.length, 0)
    band.restartBoss()
    band.update(mood)
    assert.ok(events.length > 0)
  }
  assert.equal(endings.size, routes.length)
})

test('Paused and inspected fights resume the phrase. Fresh retries replay the entrance even in place', () => {
  const band = mixer(),
    mood = bossMood({ job: 'oracle' })
  const played = []
  band.beat = (n, t) => played.push([n, t])
  for (let i = 0; i < 220; i++) {
    band.ctx.currentTime = i / 60
    band.update(mood, i / 250)
  }
  for (const [step, t] of played)
    assert.ok(Math.abs(t - 0.01 - step * bossScores[mood].tick) < 1e-6)
  band.update(mood)
  band.update(mood, 0.2)
  assert.equal(band.rivalProgress, 219 / 250)
  const next = played.find(([_, t]) => t > band.ctx.currentTime)[0]
  assert.ok(next > bossScores[mood].steps)
  band.update('pause')
  band.ctx.currentTime += 3
  band.update('rest')
  band.update('pause')
  band.ctx.currentTime += 8
  played.length = 0
  band.update(mood)
  assert.equal(played[0][0], next)
  assert.equal(band.rivalProgress, 219 / 250)
  played.length = 0
  band.restartBoss()
  band.update(mood)
  assert.equal(band.rivalProgress, 0)
  assert.equal(played[0][0], 0)
  band.update('dead')
  band.restartBoss()
  band.music = 0
  played.length = 0
  band.update(mood)
  assert.equal(played.length, 0)
  band.music = 0.5
  band.update(mood)
  assert.equal(played[0][0], 0)
})

test('Only sustained fire yields to a boss theme. First shots, warnings and effects-only play stay intact', () => {
  const band = mixer(),
    gains = []
  band.effects = {}
  band.voice = (key, bus, t, gain) => {
    if (bus === band.effects) gains.push(gain)
  }
  band.update(bossMood({ job: 'twins' }))
  for (const cue of ['shoot', 'shoot', 'warning', 'warning', 'shoot']) {
    band.play(cue)
    band.ctx.currentTime += 0.4
  }
  band.music = 0
  band.play('shoot')
  assert.equal(gains.length, 6)
  assert.ok(gains[1] < gains[0])
  assert.equal(gains[2], gains[3])
  assert.equal(gains[4], gains[0])
  assert.equal(gains[5], gains[0])
})

test('Only the scored entrance shortens the old brass cue. Music off keeps the full warning', () => {
  const band = mixer()
  band.effects = {}
  band.duck = { gain: { cancelScheduledValues() {}, setTargetAtTime() {} } }
  const cues = []
  band.voice = (key, bus, t, gain, pitch, pan, length) => {
    if (bus === band.effects) cues.push([key, length])
  }
  const mood = bossMood({ job: 'boss' })
  band.update(mood)
  band.play('boss')
  for (let i = 1; i <= 42; i++) {
    band.ctx.currentTime = i / 60
    band.update(mood)
  }
  band.play('boss')
  band.ctx.currentTime += 1
  band.music = 0
  band.restartBoss()
  band.update(mood)
  band.play('boss')
  assert.deepEqual(cues, [
    ['boss', 0.22],
    ['boss', undefined],
    ['boss', undefined],
  ])
})
