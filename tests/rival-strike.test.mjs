import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { blank, fresh, jobs, midbosses, bosses, route, scheduledBoss } from '../catalog.js'
import { api, step } from '../sim.js'
import { leadIn, stepStrike, tapStrike } from '../rival-strike.js'
import { chimeWindow } from '../showdown.js'

function room(kind, level = 5, crew = 1, job = 'locks', difficulty = 0, totalLegs = 24) {
  const g = start(396542, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true,
    { difficulty, totalLegs, firstStops: true })
  g.firstBoss = kind
  g.level = level - 1
  stage(g, { scene: 0, job, mod: 'normal' })
  return g
}
function until(g, predicate, input = () => blank()) {
  for (let n = 0; n < 220 && !predicate(); n++) step(g, g.players.map(input))
  assert.ok(predicate(), 'a single volley must resolve at full speed')
}

test('every rival previews both directions, then hands off to the real scheduled fight', () => {
  for (const kind of midbosses) {
    for (const [total, stop] of [[10, 4], [24, 6]]) {
      const g = room(kind, stop - 2, 2, 'locks', 0, total)
      const axis = ['kraken', 'marshal'].includes(kind) ? 'y' : 'x'
      assert.equal(g.rivalStrike.kind, kind)
      assert.notEqual(g.rivalStrike.axis, axis)
      assert.equal(g.rivalStrike.first, true)
      stage(g, { scene: 2, job: 'power', mod: 'normal' })
      assert.equal(g.rivalStrike.kind, kind)
      assert.equal(g.rivalStrike.axis, axis)
      assert.equal(g.rivalStrike.split, axis === 'x')
      const seed = g.rng
      assert.deepEqual(leadIn(g), { kind, ahead: 1 })
      const card = route(g, 1)
      assert.equal(g.rng, seed)
      assert.equal(card.job, kind)
      stage(g, card)
      assert.equal(g.rivalStrike, null)
      assert.equal(g.foremanId, null)
      assert.equal(g.replacedPulse, false)
    }
  }
})
test('one enemy casts on every standard job, including waves and duel arrivals', () => {
  for (const job of Object.keys(jobs).filter(j => !bosses.includes(j))) {
    const g = room('oracle', 4, 2, job)
    const s = g.rivalStrike
    assert.ok(s, job)
    const e = g.foes.find(q => q.uid === s.uid)
    assert.ok(!e.object && !e.boss && !e.cart)
    // Clear the first saw and stay ahead of the independently moving fire.
    const move = p => job === 'escape' ?
      { ...blank(), move: p.x < 370 ? 1 : 0, jump: p.ground && p.x > 138, hold: true } : blank()
    until(g, () => s.chimed, move)
    assert.equal(e.mode, 'idle')
    assert.ok(g.clock < (g.pressure?.at ?? Infinity))
    if (job === 'pulse') assert.equal(g.replacedPulse, true)
    if (job === 'salvo') assert.ok(g.mortar > 0)
    until(g, () => !g.rivalStrike, move)
    assert.equal(g.players[0].hp, g.players[0].max, job)
    assert.ok(g.clock < 3.2)
  }
})
test('the live rematch overrides later rivals and previewing never advances the deal', () => {
  const g = room('kraken', 6, 1, 'bounty')
  g.line.duelAt = 8
  g.line.rival = 'digger'
  const rng = g.rng
  assert.deepEqual(leadIn(g), { kind: 'digger', ahead: 2 })
  assert.equal(g.rng, rng)
  stage(g, { scene: 0, job: 'siege', mod: 'storm', raid: 'queen' })
  assert.equal(g.rivalStrike.kind, 'digger')
  assert.equal(scheduledBoss(g, 8), 'digger')
  assert.ok(g.raidAt > g.rivalStrike.lead - g.rivalStrike.age)
  assert.ok(g.mortar > g.rivalStrike.lead - g.rivalStrike.age)
  for (const extra of [{ practice: true }, { siding: {} }, { job: 'queen' }, { level: 1 }])
    assert.equal(leadIn({ ...g, ...extra }), undefined)
})

test('a normal held jump on the chime clears the low sweep on all four difficulties', () => {
  for (const tier of [0, 1, 2, 3]) {
    const g = room('oracle', 4, 1, 'locks', tier)
    const s = g.rivalStrike
    until(g, () => s.chimed)
    assert.ok(Math.abs(s.lead - s.age - chimeWindow(s)) <= api.dt)
    step(g, [{ ...blank(), jump: true, hold: true }])
    until(g, () => !g.rivalStrike, p => ({
      ...blank(), hold: true, fire: p.y < s.bands[0].lo && !s.flags,
    }))
    assert.equal(s.hit, 0)
    assert.equal(s.flags, 1)
    assert.ok(g.scrap > 0)
  }
})
test('a split can be reached by walking and jumping from spawn, without a dash or upgrade', () => {
  for (const difficulty of [0, 1, 2, 3]) for (const k of [1, 11, 16, 29, 54]) {
    const g = start(k * 2139, ['rivet', 'scatter'], fresh(), false, true, { difficulty })
    g.level = 4
    g.firstBoss = 'queen'
    stage(g, { scene: k % 14, job: 'locks', mod: 'normal' })
    const s = g.rivalStrike
    const track = g.track[0]
    const [ , band ] = s.bands
    assert.ok(track.x - track.slide - 16 >= band.lo && track.x + track.slide + 16 <= band.hi)
    until(g, () => !g.rivalStrike, p => {
      const [l, r] = s.holes[p.id]
      const dx = (l + r) / 2 - p.x - p.vx * 0.079
      return {
        ...blank(), hold: true, down: true,
        jump: !!p.id && p.ground && p.x > track.x - 82 && p.x < track.x,
        move: g.clock > 0.44 && Math.abs(dx) > 8 ? Math.sign(dx) : 0,
        fire: s.chimed && !(s.flags & (1 << p.id)) && p.x >= l + 8 && p.x <= r - 8,
      }
    })
    assert.equal(s.flags, 3)
    assert.equal(s.hit, 0)
    // The first Easy car has a saw, hammer or arc instead of a second
    // hazard. Only vents in the marked opening can interfere with it.
    assert.ok(g.traps.filter(t => t.x < 512).every(t => t.t < 2.17))
  }
})
test('trigger icons stay inside the openings and clear of rooftop pickups', () => {
  for (const k of [1, 4, 26, 37]) {
    const g = start(k * 2139, ['rivet', 'scatter'], fresh(), false, true, { difficulty: 0 })
    g.level = 4
    g.firstBoss = 'queen'
    stage(g, { scene: k % 14, job: 'locks', mod: 'normal' })
    const s = g.rivalStrike
    for (const [i, pin] of s.pins.entries()) {
      const [lo, hi] = s.holes[i]
      assert.ok(pin.x - 15 > lo && pin.x + 15 < hi)
      for (const d of g.drops)
        assert.ok(Math.abs(d.x - pin.x) >= 27 || Math.abs(d.y - pin.y) >= 22)
    }
  }
})
test('holding the trigger misses, releasing and tapping works during reload, with actual input', () => {
  for (const tap of [false, true]) {
    const g = room('twins')
    const p = g.players[0], s = g.rivalStrike
    p.x = 129
    p.ready = 5
    const hold = () => ({ ...blank(), fire: true })
    until(g, () => s.chimed, hold)
    assert.equal(s.flags, 0)
    if (tap) step(g, [blank()])
    until(g, () => !g.rivalStrike, hold)
    assert.equal(s.flags, +tap)
    assert.equal(s.hit, 0)
    assert.equal(p.shots, 0)
    assert.ok(g.scrap >= 1)
    assert.equal(g.foes.some(e => e.uid === s.uid && e.hp > 0), !tap)
  }
})

function playChord(xs, taps) {
  const g = room('queen', 5, 2)
  const s = g.rivalStrike
  g.players.forEach((p, i) => {
    const hole = s.holes[xs[i]]
    p.x = hole ? (hole[0] + hole[1]) / 2 : 55
  })
  g.drops = []
  while (!s.chimed) stepStrike(g, api)
  for (const i of taps) tapStrike(g, g.players[i])
  while (g.rivalStrike) stepStrike(g, api)
  return g.drops.map(d => d.kind)
}
test('co-op dodges pay individually and both pilots must answer in distinct openings', () => {
  const both = playChord([0, 1], [0, 1])
  assert.equal(both.filter(d => d === 'coin').length, 2)
  assert.ok(both.includes('bag'))
  assert.deepEqual(playChord([0, 1], [0]), ['coin', 'coin'])
  assert.deepEqual(playChord([0, 0], [0, 1]), ['coin', 'coin'])
  assert.deepEqual(playChord([-1, 1], [0, 1]), ['coin'])
})
test('only a live caster on the second encounter can cost a heart, never the last', () => {
  for (const [level, hp, killed, expected] of [[4, 3, false, 3], [5, 3, false, 2],
    [5, 3, true, 3], [5, 1, false, 1]]) {
    const g = room('oracle', level)
    const p = g.players[0]
    Object.assign(p, { x: 39, hp, inv: 0 })
    const s = g.rivalStrike
    if (killed) g.foes.find(e => e.uid === s.uid).hp = 0
    while (g.rivalStrike) stepStrike(g, api)
    assert.equal(s.hit, 1)
    assert.equal(p.hp, expected)
  }
})
test('passing the carriage leaves the live run alone and pays no remote reward', () => {
  const g = room('baron')
  while (!g.rivalStrike.chimed) stepStrike(g, api)
  const count = g.drops.length
  g.players[0].x = 542
  stepStrike(g, api)
  assert.equal(g.rivalStrike, null)
  assert.equal(g.drops.length, count)
  assert.equal(g.mode, 'play')
})
