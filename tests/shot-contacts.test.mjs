import assert from 'node:assert/strict'
import test from 'node:test'
import { areaHooks, canRefract } from '../areas.js'
import { fresh } from '../catalog.js'
import { addFoe, start } from '../run.js'
import { api, nearest, step } from '../sim.js'

test('Grazing the rim and entering the corner of the bounds do not hit a circular target', () => {
  const g = start(12, ['rivet'], fresh(), false, false)
  g.foes = []
  const e = addFoe(g, 'gunner', 180, 130)
  Object.assign(e, { r: 8, warn: 0 })
  const shots = [[10, 0], [0, 10], [9, 9], [6, 8], [6, 7]].map(([dx, dy]) =>
    api.round(g, g.players[0], e.x + dx - 1, e.y + dy, 0, 60, 1),
  )
  step(g, [])
  assert.deepEqual(shots.map((s) => s.hits), [[], [], [], [], [e.uid]])
})

test('Homing compares rim distance even inside overlapping targets and keeps the first tie', () => {
  const shot = { x: 100, y: 90 }
  const a = { x: 100, y: 90, r: 5, hp: 1 }
  const b = { x: 106, y: 98, r: 16, hp: 1 }
  const c = { x: 100, y: 92, r: 8, hp: 1 }
  const g = { cam: 0, right: 504, foes: [a, b, c] }
  assert.equal(nearest(g, shot), b)
  assert.equal(nearest(g, shot, 470, (e) => e !== b), c)
  assert.equal(nearest(g, shot, -6), undefined)
})

test('Prism and gate entrances accept the rim while the remote gate exit is strict', () => {
  const gate = { kind: 'portal', x: 50, y: 80, X: 390, Y: 180, cd: 0 }
  const prism = { kind: 'prism', x: 230, y: 115, cd: 0 }
  const g = { flora: [{ kind: 'wind' }, gate, prism], shots: [], fx: [] }
  const contact = (x, y) => {
    const shot = { x, y, vx: 53, vy: 0, d: 10, p: {} }
    areaHooks.travel(g, shot, api)
    return !!shot.refracted
  }
  assert.ok(canRefract(g))
  assert.equal(contact(414, 180), false)
  assert.equal(contact(413, 180), true)
  assert.equal(contact(74, 80), false)
  assert.equal(contact(250, 115), true)
  assert.equal(canRefract(g), false)
  gate.cd = 0
  assert.equal(contact(74, 80), true)
})
