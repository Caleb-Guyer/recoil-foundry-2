import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { addFoe, choose, complete, fit, start } from '../run.js'
import { api, damage, step } from '../sim.js'
import { startGuardian, stepGuardian } from '../guardians.js'
import { beats, direction, opening, openBeat } from '../guardian-steps.js'
import { spoilsFor } from '../heirlooms.js'
import { createPilot } from './secret-pilot.mjs'

const patterns = {
  loom: { snip: 'wire', zip: 'rail', shuttle: 'wire' },
  bells: { toll: 'ring', clamor: 'rail', echo: 'ring' },
  mint: { stamp: 'mine', strike: 'rain', jackpot: 'rain' },
}
const ids = Object.keys(patterns)
function fight(id, duo, late = true, assisted = true) {
  const g = start(42 + ids.indexOf(id), duo ? ['rivet', 'scatter'] : ['rivet'], fresh())
  g.sidingPass = id
  complete(g)
  choose(g, 0, true)
  if (late) g.level = 12
  g.difficulty = assisted ? 0 : 2
  g.done = g.total
  const e = startGuardian(g, api, addFoe)
  return { g, e, h: g.guardian }
}

test('Help keeps both attacks and the late reprise without overlaying another hazard', () => {
  for (const id of ids)
    for (const duo of [false, true])
      for (const late of [false, true]) {
        const { g, e, h } = fight(id, duo, late)
        const normal = fight(id, duo, late, false)
        assert.equal(e.max, normal.e.max)
        assert.deepEqual(h.cuts, normal.h.cuts)
        // Bank enough damage to end at the last gate. Watch every warning.
        for (const p of g.players) p.inv = 60
        damage(g, e, e.max * 10, g.players[0], 'shot')
        const attacks = []
        const follow = h.cuts.map(() => 0)
        for (let i = 0; i < 3000 && !h.defeated; i++) {
          step(g, [])
          assert.doesNotMatch(h.hint, /2 HP|Heavy/)
          assert.equal(g.enemy.length, 0)
          if (e.mode !== 'wind' || h.age !== 0) continue
          if (!h.phrase) {
            attacks.push(h.attack)
            assert.ok(h.delay >= 1.5)
            assert.deepEqual([...new Set(h.zones.map((z) => z.type))], [patterns[id][h.attack]])
            continue
          }
          follow[h.round]++
          assert.ok(h.delay >= 1.6)
          assert.ok(h.phrase.shared && !h.phrase.heavy)
          for (const s of h.phrase.slots) {
            assert.ok(s.half >= 56 && !s.bolts && !s.returning)
            assert.ok(Math.abs(s.slide) <= 52)
            if (s.top > 30 || s.bottom < 244) assert.equal(s.slide, 0)
          }
        }
        assert.ok(h.defeated)
        assert.deepEqual(follow, late ? [0, 1, 1, 2, 1] : [0, 1, 1, 2])
        const [first, second, encore] = Object.keys(patterns[id])
        for (const i of [0, 2])
          assert.deepEqual(attacks.slice(i, i + 2).sort(), [first, second].sort())
        if (late) assert.equal(attacks[4], encore)
      }
})

test('Help lets both pilots shelter in either marked opening, but the hazard still hits', () => {
  for (const id of ids) {
    const { g, e, h } = fight(id, true)
    h.round = 3
    openBeat(g, e, h, g.players, api)
    const [p, q] = g.players
    const other = h.phrase.slots.find((s) => s.pilot === q.id)
    for (const player of g.players) {
      Object.assign(player, { x: other.x, y: (other.top + other.bottom) / 2, inv: 0 })
      assert.equal(direction(opening(g, player), player), 'CLEAR')
    }
    e.mode = 'strike'
    h.live = true
    stepGuardian(g, e, g.players, api)
    assert.deepEqual([p.hp, q.hp], [7, 7])
    p.x = 8
    stepGuardian(g, e, g.players, api)
    assert.deepEqual([p.hp, q.hp], [6, 7])
    assert.equal(beats(h), 2)
    assert.equal(beats({ ...h, assist: false }), 5)
  }
})

test('A slower control script can earn all three chests at normal speed with Help', () => {
  for (const id of ids)
    for (const duo of [false, true]) {
      const { g } = fight(id, duo)
      for (const part of ['big', 'split', 'bounce', 'clock', 'pierce', 'impact', 'smart', 'skip'])
        fit(g, part)
      const pilot = createPilot('slow')
      for (let i = 0; i < 4200 && g.mode === 'play'; i++) step(g, pilot(g, i))
      assert.equal(g.mode, 'draft')
      assert.deepEqual(g.chest, spoilsFor[id])
      assert.equal(g.profile.bosses, 1)
    }
})
