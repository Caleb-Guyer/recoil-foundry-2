import test from 'node:test'
import assert from 'node:assert/strict'
import { freightItems } from '../freight.js'
import { mutationIds, mutationRank } from '../mutations.js'
import { act, model, tick } from '../session.js'
import { startReplay } from './tour-kit.js'
import { recordTour } from './tour-record.mjs'

test('Max co-op clears a full Main Line and a return loop on live commands', () => {
  const tape = recordTour({ max: true, loop: true })
  assert.equal(tape.legs.length, 48)
  assert.equal(tape.legs[24][0], 1)
  assert.ok(tape.maxShots <= 300)
})

test('Max co-op replay starts fully equipped and wins all 24 legs on one input tape', () => {
  const tape = recordTour({ max: true })
  const { seed, guns, options, max } = tape
  const g = startReplay(seed, guns, options, max)
  assert.equal(g.level, 1)
  assert.equal(g.totalLegs, 24)
  assert.equal(g.players.length, 2)
  for (const p of g.players) {
    for (const id of mutationIds) assert.equal(mutationRank(p, id), 3, id)
  }
  for (const id of Object.keys(freightItems)) assert.equal(g.cargo[id], 4, id)
  // The benchmark repeats the opening ten seconds without a menu transition.
  assert.ok(tape.legs[0][3] >= 600)

  // Replay the serialized inputs on a fresh session. Never reload a leg or
  // reconstruct a player from the recorder's snapshots.
  const a = Object.assign(model(), { g, prof: g.profile, two: true, screen: 'play' })
  a.opts.fullStops = true
  const legs = []
  let ticks = 0,
    steps = 0,
    peak = 0
  for (const command of JSON.parse(JSON.stringify(tape.actions))) {
    if (a.screen !== 'play') {
      assert.equal(typeof command.key, 'string', a.screen)
      for (let i = 0; i < tape.menuTicks; i++) tick(a, [])
      act(a, command.key, command.index)
      continue
    }
    assert.ok(Array.isArray(command) && command.length === 2)
    tick(a, command)
    g.sounds.length = a.sounds.length = 0
    ticks++
    steps++
    peak = Math.max(peak, g.shots.length)
    if (a.screen !== 'play') {
      assert.equal(g.level, legs.length + 1)
      legs.push([g.level, g.job, g.scene, steps, g.players.map((p) => p.hp)])
      steps = 0
    }
  }
  assert.equal(g.mode, 'win')
  assert.equal(legs.length, g.totalLegs)
  assert.deepEqual(legs, tape.legs)
  assert.equal(ticks, tape.ticks)
  assert.equal(peak, tape.maxShots)
  assert.equal(g.score, tape.score)
  assert.equal(Object.keys(g.m).length, tape.gear)
})
