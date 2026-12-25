import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { addFoe, deck, start } from '../run.js'
import { api, dt, step } from '../sim.js'

function field() {
  const g = start(12, ['rivet'], fresh(), false, false)
  g.foes = []
  return g
}

test('Substeps still hit the first point at speed boundaries and miss it for stationary shots', () => {
  for (const speed of [0, 0.25, 380, 495, 778, 990, 1210, 1485, 1980]) {
    for (const factor of [1 - Number.EPSILON, 1, 1 + Number.EPSILON]) {
      const g = field()
      const shot = api.round(g, g.players[0], 180, 130, 0.7, speed * factor, 1, 'spark', { r: 0.05 })
      // Place a very small target exactly at the first sample of the original pass.
      const n = Math.ceil(Math.hypot(shot.vx, shot.vy) / 495)
      const x = shot.x + (shot.vx * dt) / (n || 1)
      const y = shot.y + (shot.vy * dt) / (n || 1)
      const e = addFoe(g, 'gunner', x, y)
      Object.assign(e, { r: 0.05, warn: 0 })
      step(g, [])
      assert.deepEqual(shot.hits, n ? [e.uid] : [], String(speed * factor))
      assert.equal(shot.x, x)
      assert.equal(shot.y, y)
    }
  }
})

test('A corner bank reflects both components during the remaining substep', () => {
  const g = field()
  const shot = api.round(g, g.players[0], 3, deck - 3, 0, 1, 1, 'spark', {
    vx: -690, vy: 690, banks: 1,
  })
  step(g, [])
  assert.deepEqual([shot.banks, shot.vx, shot.vy], [0, 690, -690])
  assert.deepEqual([shot.x, shot.y], [5.75, deck - 5.75])
})

test('A volley keeps its order when expired shots and hits leave the field together', () => {
  const g = field()
  const make = (x, extra) => api.round(g, g.players[0], x, 130, 0, 60, 1, 'spark', extra)
  const a = make(80)
  make(90, { remove: true })
  make(100, { life: 0 })
  const b = make(110)
  const e = addFoe(g, 'gunner', 180, 130)
  e.warn = 0
  make(179)
  const c = make(240)
  step(g, [])
  assert.deepEqual(g.shots, [a, b, c])
  assert.deepEqual(g.shots.map((s) => s.x), [81, 111, 241])
})

test('Prism shards launch before recall and fog restores homing after recall', () => {
  const g = field()
  g.flora = [{ kind: 'prism', x: 200, y: 130, cd: 0 }]
  g.m.rl_sight = 1
  g.line.reverse = true
  g.relicState.zones.push({ type: 'fog', x: 200, y: 130, r: 40, until: g.clock + 1 })
  const shot = api.round(g, g.players[0], 200, 130, 0, 610, 100, 'rivet', {
    main: true,
    t: 0.49,
  })
  step(g, [])
  assert.ok(shot.refracted && shot.returned && shot.rlSight && shot.smart)
  assert.equal(shot.d, 122)
  assert.ok(shot.x < 200)
  assert.equal(g.shots.length, 6)
  assert.ok(g.shots.slice(1).every((b) => b.x > 200 && b.t === dt))
})
