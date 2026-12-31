import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { engineAct } from '../ironsides.js'
import { nightAct } from '../nightfall.js'
import { complete, stage, start } from '../run.js'
import { api } from '../sim.js'
import { checkSpot, currentCalls, spotScore, steerSpotter } from '../spotter.js'

function escape(job, id = 0) {
  const g = start(396542, ['rivet', 'rivet'], fresh(), false, false, { difficulty: 1 })
  g.level = g.totalLegs - 1
  stage(g, { job, scene: 6, mod: 'normal' })
  g.rescues = 1
  const p = g.players[id], q = g.players[1 - id]
  Object.assign(p, { x: 90, y: 234, hp: 0, downAt: g.clock })
  Object.assign(q, { x: 100, y: 234, hp: 1, inv: 0 })
  const s = g.finale = { phase: 3, duo: true, t: 0 }
  const act = job === 'boss' ? engineAct : nightAct
  let frame = 0
  const tick = (spotX = q.x, fire = true) => {
    s.t = ++frame / 60
    steerSpotter(g, g.players.map(z => z === p ? { spotX, spotY: q.y, fire } : {}), api.dt)
    const done = act(g, s, api)
    checkSpot(g)
    return done
  }
  return { g, s, p, q, tick }
}

for (const [job, kind, frames, count] of [['boss', 'door', 429, 5], ['ghost', 'dawn', 420, 6]]) {
  test(kind + ' calls resolve once per hazard and have their own half of the score', () => {
    for (const id of [0, 1]) {
      const { g, s, p, q, tick } = escape(job, id)
      // Compare an empty fight tally with one already past its cap.
      g.spotPlays = id * 8
      g.teamFinishes = id * 5
      assert.equal(currentCalls(g), 0)
      assert.equal(spotScore(g), id * 10)
      for (let frame = 1; frame <= frames; frame++) {
        if (job === 'boss' && s.gaps) q.x = s.gaps[s.n % 2].x
        if (job === 'ghost' && s.age === 20) q.x = 512 - q.x
        assert.equal(tick(), frame === frames)
        const calls = job === 'boss'
          ? Math.min(5, s.n + Number(s.hit))
          : s.cycle + Number(s.age >= s.lead)
        assert.equal(currentCalls(g), calls)
        assert.equal(spotScore(g), id * 10 + Math.min(5, calls) * 2)
      }
      assert.equal(g.spotter.lastCall, kind)
      assert.deepEqual([p.hp, q.hp, g.rescues], [0, 1, 1])
      assert.deepEqual([g.spotPlays, g.exitCalls, g.teamFinishes], [id * 8 + count, count, id * 5 + 5])
      const expected = g.score + 200 * g.level + 25 + id * 10 + 10
      complete(g)
      assert.equal(g.score, expected)
    }
  })

  test(kind + ' calls cannot protect the last heart from a real hit', () => {
    const { g, p, q, tick } = escape(job)
    tick()
    if (job === 'boss') q.x = 256 // Between the two doors.
    for (let i = 0; i < 120 && q.hp; i++) tick()
    assert.deepEqual([p.hp, q.hp, g.spotPlays, g.exitCalls, spotScore(g)], [0, 0, 0, 0, 0])
    assert.ok(!g.spotter)
  })

  test(kind + ' calls must be live and correct at impact, even with a safe partner', () => {
    for (const reason of ['expired', 'wrong']) {
      const { g, s, q, tick } = escape(job)
      tick()
      const impact = job === 'boss' ? 117 : s.lead
      const safe = job === 'boss' ? s.gaps[0].x : q.x + 35
      // The second door is safe but unused. The echo center is near the
      // partner's destination but inside the actual blast.
      const wrong = job === 'boss' ? s.gaps[1].x : q.x
      for (let frame = 2; frame <= impact; frame++) {
        if (frame === 20) q.x = safe
        if (reason === 'expired') tick(safe, false)
        else tick(wrong)
      }
      for (let i = 0; i < 6; i++) tick(safe)
      assert.deepEqual([q.hp, g.spotPlays, g.exitCalls, spotScore(g)], [1, 0, 0, 0])
    }
  })
}
