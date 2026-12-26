import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { pathHooks } from '../gun-paths.js'
import { addFoe, start } from '../run.js'
import { api, projectiles, shoot } from '../sim.js'

test('Pincer keeps Bullseye perpendicular to its original volley while firing in another direction', () => {
  const g = start(143, ['twin'], fresh(), false, false)
  Object.assign(g, { cargo: { lens: 1 }, foes: [], left: 8, right: 504, cam: 0, ceiling: 25 })
  const p = g.players[0]
  Object.assign(p, { evolution: 'pincer', x: 128, y: 190 })
  const e = addFoe(g, 'wasp', 458, 190)
  e.hp = e.max = 1000
  shoot(g, p, 0)
  for (let i = 0; i < 30; i++) {
    if (i === 16) shoot(g, p, -Math.PI / 2)
    g.clock += api.dt
    projectiles(g)
    const beams = g.shots.filter(b => b.kind === 'rail')
    if (!beams.length) continue
    assert.ok(i > 16)
    assert.equal(beams.length, 2)
    assert.ok(beams.every(b => Math.abs(b.vx) < 1e-6))
    assert.ok(beams[0].vy * beams[1].vy < 0)
    return
  }
  assert.fail('The original jaws never closed')
})

test('Hot Streak keeps every Bass drum beat during staggered co-op bursts at boosted speed', () => {
  const g = start(143, ['twin', 'twin'], fresh(), false, false)
  g.cargo = { drum: 1 }
  g.m.clock = true
  for (const p of g.players) Object.assign(p, { evolution: 'hotstreak', boost: 5 })
  pathHooks.stage(g)
  // Give P2 one earlier shot and release it so the two pilots spin up
  // out of phase. The normal two-spoke pulse has its own rate limit.
  shoot(g, g.players[1], 0)
  pathHooks.after(g, g.players[1], { fire: false }, api)
  for (let i = 0; i < 16; i++) {
    g.clock += 6 * api.dt
    g.shots.length = 0
    for (const p of g.players) {
      assert.ok(p.ready <= 6 * api.dt)
      shoot(g, p, 0)
      const sparks = g.shots.filter(b => b.p === p && b.kind === 'spark')
      if (p.shots % 4 === 0) assert.equal(sparks.length, 4, 'missed beat for P' + (p.id + 1))
      else assert.ok(sparks.length <= 2)
    }
  }
})
