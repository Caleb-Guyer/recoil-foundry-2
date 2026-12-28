import test from 'node:test'
import assert from 'node:assert/strict'
import { arrivals } from '../arrival.js'
import { allBosses, fresh, home, loopBosses } from '../catalog.js'
import { bossMood, bossIntroFrames } from '../audio.js'
import { start, stage, addFoe, choose, complete } from '../run.js'
import { guardianNames, startGuardian } from '../guardians.js'
import { api } from '../sim.js'
import { model, tick, act } from '../session.js'

function fight(id) {
  const a = model()
  a.g = start(123, ['rivet', 'scatter'], fresh(), false, false, { difficulty: 0, totalLegs: 24 })
  a.screen = 'play'
  const g = a.g
  if (loopBosses.includes(id)) {
    g.loop = 1
    g.pursuers = []
  }
  if (allBosses.includes(id)) {
    g.level = ['ghost', 'boss', 'conductor'].includes(id) ? 23 : 5
    stage(g, { job: id, scene: home[id], mod: 'normal' })
  } else {
    g.sidingPass = id
    complete(g)
    choose(g, 0, true)
    g.done = g.total
  }
  return a
}
test('Every live rival and guardian gets one bar before combat with untouched RNG, HP and telegraphs', () => {
  const tracks = new Set()
  for (const id of [...allBosses, ...Object.keys(guardianNames)]) {
    const a = fight(id),
      g = a.g,
      plays = []
    const director = arrivals(a, (id) => {
      plays.push(id)
      return bossIntroFrames(id)
    })
    director.observe()
    if (g.siding) {
      assert.ok(!a.arrival)
      startGuardian(g, api, addFoe)
      director.observe([])
    }
    const opening = structuredClone(g)
    assert.equal(a.arrival.id, id)
    const music = bossMood(g)
    assert.ok(music && !tracks.has(music))
    tracks.add(music)
    const frames = bossIntroFrames(id)
    for (let i = 1; i < frames; i++) {
      assert.equal(director.holding([]), true)
      tick(a, [], true)
      director.observe([])
    }
    assert.equal(director.holding([]), false)
    assert.ok(!a.arrival)
    assert.deepEqual(g, opening)
    director.observe([])
    assert.deepEqual(plays, [id])
  }
})
test('An existing trigger or small stick drift cannot skip a guardian, but a new P2 jump lands on tick one', () => {
  const a = fight('loom'),
    d = arrivals(a, bossIntroFrames)
  d.observe()
  startGuardian(a.g, api, addFoe)
  d.observe([{ fire: true, move: 0.71 }, {}])
  assert.equal(d.holding([{ fire: true, move: 0.7 }, {}]), true)
  const input = [{}, { jump: true, hold: true }]
  const before = a.g.players[1].y
  const wait = d.holding(input)
  assert.equal(wait, false)
  tick(a, input, wait)
  assert.ok(a.g.players[1].y < before)
})
test('Crossing directly into a boss preserves held triggers and sticks until a new command arrives', () => {
  const a = model()
  a.g = start(123, ['rivet', 'scatter'], a.prof, false, false, { difficulty: 0, totalLegs: 24 })
  a.screen = 'play'
  const g = a.g
  g.level = 5
  const d = arrivals(a, bossIntroFrames)
  d.observe()
  assert.ok(!a.arrival)
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  d.observe([{ move: 0.77 }, { fire: true }])
  assert.equal(a.arrival.id, 'twins')
  const held = [{ move: 0.7 }, { fire: true }]
  const before = structuredClone(g)
  for (let i = 0; i < 16; i++) {
    const wait = d.holding(held)
    assert.equal(wait, true)
    tick(a, held, wait)
    d.observe(held)
  }
  assert.deepEqual(g, before)
  assert.equal(a.arrival.age, 16)
  const command = [{ move: 0.7 }, { fire: true, jump: true, hold: true }]
  tick(a, command, d.holding(command))
  d.observe(command)
  assert.ok(!a.arrival)
  assert.ok(g.players[1].y < before.players[1].y)
})

test('Pause preserves the entrance, practice retry restarts it, and half-speed drills keep the bar duration', () => {
  const a = model(),
    d = arrivals(a, bossIntroFrames)
  function press(key) {
    act(a, key)
    d.observe()
  }
  press('KeyX')
  press('Enter')
  d.holding([], false, 0.5)
  const active = a.arrival
  assert.equal(active.age, 2)
  press('Escape')
  assert.equal(d.holding([]), false)
  assert.equal(active.age, 2)
  press('Escape')
  assert.equal(a.arrival, active)
  press('Escape')
  a.cursor = 3
  press('Enter')
  assert.notEqual(a.arrival, active)
  assert.equal(a.arrival.age, 0)
  assert.equal(d.holding([], true), false)
  assert.ok(!a.arrival)
})
test('Calm, reduced motion and a cleared checkpoint skip the visual hold', () => {
  for (const choice of ['calm', 'reduced', 'finish']) {
    const a = fight('ghost'),
      d = arrivals(a, bossIntroFrames)
    if (choice === 'calm') a.opts.calm = true
    if (choice === 'reduced') a.reduceMotion = true
    if (choice === 'finish') a.g.finish = 0.02
    d.observe()
    assert.ok(!a.arrival)
    assert.equal(d.holding([]), false)
  }
})
