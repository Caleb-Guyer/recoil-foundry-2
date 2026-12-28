import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh, home, midbosses } from '../catalog.js'
import { addFoe, choose, complete, stage, start } from '../run.js'
import { api, move } from '../sim.js'
import { observeRun } from '../instinct.js'
import { chimeWindow, stripeExchange as exchange } from '../showdown.js'
import { startGuardian } from '../guardians.js'
import { beats, openBeat } from '../guardian-steps.js'
import { circuit, heartStep, splitHeart } from '../heart.js'
import { nightAct } from '../nightfall.js'
import { runaway } from '../runaway.js'
import { parallax } from '../parallax.js'

const clock = { ...api, hurt() {} }
const run = (seats, difficulty = 1) =>
  start(88806, Array(seats).fill('rivet'), fresh(), false, false, { totalLegs: 24, difficulty })

test('Normal keeps crossfire and heavy hits but clears each volley before the longer chime', () => {
  for (const job of midbosses)
    for (const seats of [1, 2]) {
      const g = run(seats)
      g.level = 17
      stage(g, { job, scene: home[job], mod: 'normal' })
      g.clock = 2
      observeRun(g)
      for (const e of g.foes) if (e.boss) e.hp = Math.ceil(0.45 * e.max)
      const advance = () => exchange(g, clock, () => assert.fail('unexpected kill'))
      advance()
      const s = g.show
      assert.equal(chimeWindow(s), 0.45)
      let crossfire = false
      for (let i = 0; g.show && i < 3600; i++) {
        if (s.guns.length) {
          assert.ok(s.rounds <= 2)
          if (seats === 1) assert.equal(s.guns.length, new Set(s.guns.map(gun => gun.axis)).size)
          if (new Set(s.guns.map((gun) => gun.axis)).size === 2) crossfire = true
        }
        if (s.chimed) {
          assert.ok(!s.rush && !s.guns.length && !g.enemy.some((b) => b.reply))
          if (s.index > 0) assert.equal(s.force, 2)
        }
        assert.equal(s.rearmed, false)
        advance()
      }
      assert.ok(crossfire)
      assert.equal(s.index, s.count)
    }
})

test('Normal secret bosses keep the split openings, heavy warnings and reprise', () => {
  for (const id of ['loom', 'bells', 'mint']) {
    const g = run(2)
    g.sidingPass = id
    complete(g)
    choose(g, 0, true)
    g.level = 12
    g.done = g.total
    const e = startGuardian(g, api, addFoe)
    const h = g.guardian
    h.round = 3
    openBeat(g, e, h, g.players, api)
    assert.equal(beats(h), 3)
    assert.equal(beats({ ...h, encore: true }), 2)
    assert.equal(h.phrase.shared, false)
    assert.match(h.hint, /2 HP/)
    assert.ok(h.delay >= 1.44)
    assert.ok(h.phrase.slots.every((slot) => slot.half >= 34 && !(slot.bolts > 1)))
  }
})

test('Normal lets a stock jump reach the high coil and leaves time to fire after a dodge', () => {
  const g = run(1)
  g.level = 23
  stage(g, { job: 'boss', scene: 6, mod: 'normal' })
  const [p] = g.players
  const [e] = g.foes
  splitHeart(g, e, api)
  heartStep(g, e, {}, clock)
  assert.equal(e.heart.lead, 66)
  assert.equal(e.heart.period - e.heart.lead, 40)
  p.jumpBuf = 0.12
  let frames = 0
  for (let i = 0; i < 60; i++) {
    move(g, p, { ...blank(), hold: true })
    if (circuit(e, p) === 0) frames++
  }
  assert.ok(frames >= 5)
})

test('Normal fits all six final eclipses into seven seconds with extra warning', () => {
  const g = run(2)
  const s = { phase: 3 }
  const strikes = []
  for (let i = 1; i <= 420; i++) {
    s.t = i / 60
    nightAct(g, s, clock)
    if (s.age === s.lead) strikes.push(s.kind)
  }
  assert.deepEqual(strikes, ['echo', 'blades', 'moon', 'echo', 'blades', 'dawn'])
  assert.equal(s.lead, 58)
  assert.ok(s.done)
})

for (const loop of [0, 1]) test('Normal train keeps four passes with ' +
  (loop ? 'two steam volleys on a loop' : 'four steam volleys on the first trip'), () => {
  const g = run(2)
  g.loop = loop
  g.pursuers = []
  g.level = 23
  stage(g, { job: 'boss', scene: 6, mod: 'normal' })
  const [e] = g.foes
  e.brakes = 2
  const b = { x: 184, y: 117 }
  const passes = new Set(), volleys = new Set()
  for (let i = 0; i < 360 && !b.wave?.done; i++) {
    runaway(g, e, b, clock)
    const s = b.wave
    if (s.pass >= 0) passes.add(s.pass)
    if (s.vents) volleys.add(s.ventAt)
  }
  assert.ok(b.wave.done)
  assert.equal(passes.size, 4)
  assert.equal(volleys.size, loop ? 2 : 4)
})

for (const loop of [0, 1]) test('Normal overcharged diamonds ' +
  (loop ? 'stay wider on a loop' : 'match the Hard pattern on the first trip'), () => {
  const [normal, hard] = [1, 2].map((difficulty) => {
    const g = run(2, difficulty)
    g.loop = loop
    g.pursuers = []
    g.level = 23
    stage(g, { job: 'ghost', scene: 10, mod: 'normal' })
    const [e] = g.foes
    e.phase = 2
    e.loaded = true
    parallax(g, e, clock)
    return e.prism
  })
  assert.ok(normal.risen)
  assert.equal(normal.strike, hard.strike + (loop ? 10 : 0))
  assert.equal(normal.gems.length, hard.gems.length)
  for (const [i, gem] of normal.gems.entries()) {
    assert.equal(gem.w, hard.gems[i].w + (loop ? 4 : 0))
    assert.equal(gem.h, hard.gems[i].h + (loop ? 3 : 0))
  }
})
