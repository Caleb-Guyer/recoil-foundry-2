import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank } from '../catalog.js'
import { addFoe, start } from '../run.js'
import { api, step } from '../sim.js'
import { pathHooks } from '../gun-paths.js'

function range(id, gene) {
  const g = start(141, ['scatter', 'scatter'], fresh(), false, false, { mutations: [gene, gene] })
  Object.assign(g, { foes: [], enemy: [], traps: [], tiles: [], gaps: [], drops: [], clock: 1, cargo: {} })
  const [p, partner] = g.players
  for (const pilot of g.players)
    Object.assign(pilot, { evolution: id, x: pilot.id ? 390 : 62, y: 234, ground: true })
  pathHooks.stage(g)
  return { g, p, partner }
}

function vortex(p) {
  p.pathState.wells = [{ x: 180, y: 215, age: 0, hits: 2, caught: 0, angle: 0 }]
}

test('Supernova preserves charges, bosses and the floor, with or without Black Hole Heart', () => {
  for (const gene of ['plain', 'heart']) {
    const { g, p } = range('supernova', gene)
    vortex(p)
    const fixed = ['wind', 'ram', 'boss', 'elite', 'object', 'heart', 'backfire', 'foreman']
      .map(key => Object.assign(addFoe(g, 'wasp', 228, 180), { [key]: 1 }))
    const ground = addFoe(g, 'hound', 228, 235)
    const flyer = addFoe(g, 'wasp', 228, 180)
    pathHooks.tick(g, p, blank(), api)
    for (const e of fixed) assert.deepEqual([e.x, e.y], [228, 180])
    assert.ok(ground.x < 228 && ground.y === 235)
    assert.ok(flyer.x < 228 && flyer.y > 180)
  }
})

test('a Buckshot vortex cannot pull a body onto either pilot or consume scripted boss shots', () => {
  for (const seat of [0, 1]) {
    const { g, p } = range('supernova', 'heart')
    const pilot = g.players[seat]
    Object.assign(pilot, { x: 191, y: 215 })
    const e = addFoe(g, 'wasp', 248, 230)
    vortex(p)
    const shot = { x: 180, y: 215 }
    g.enemy.push(shot)
    for (const phase of ['show', 'brake', 'finale', 'guardian']) {
      g[phase] = {}
      for (let i = 0; i < 4; i++) pathHooks.tick(g, p, blank(), api)
      assert.ok(!shot.remove)
      delete g[phase]
    }
    assert.ok(e.x < 248 && e.x >= pilot.x + e.r + 20)
    pathHooks.tick(g, p, blank(), api)
    assert.ok(shot.remove)
  }
})

test("Dragon's Breath vents once on a powered jump even when firing on the same frame", () => {
  for (const ready of [0, 0.08]) for (const fire of [false, true]) {
    const { g, p, partner } = range('dragon', 'boiler')
    p.ready = ready
    p.graft.heat = 0.6
    p.graft.last = g.clock
    partner.graft.heat = 0.1
    step(g, [{ ...blank(), jump: true, fire }, { ...blank(), jump: true }])
    assert.equal(p.graft.heat > 0, fire && !ready)
    const vent = () => g.shots.filter(b => b.source === 'vent')
    assert.ok(vent().length > 0 && vent().every(b => b.p === p))
    const first = new Set(vent())
    step(g, [blank(), blank()])
    assert.ok(vent().every(b => first.has(b)))
  }
})
