import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { step, damage } from '../sim.js'
import { stepOutside, outside, outsideDamage, drawOutside } from '../outsiders.js'

const goals = {
  kraken: ['bubbles', 'harpoons', 'valve', 'flood', 'vent'],
  queen: ['sow', 'stinger', 'warnHive', 'comb'],
  oracle: ['read', 'seal', 'retrace', 'dial', 'hands', 'eclipse'],
  digger: ['rev', 'charge', 'jam', 'tunnel', 'erupt', 'fissure', 'shards'],
}
function setup(job, n = 1) {
  const g = start(18183, Array(n).fill('rivet'), fresh())
  g.level = 5
  stage(g, { job, mod: 'normal', scene: Object.keys(outside).indexOf(job) + 8 })
  return { g, e: g.foes[0], p: g.players[0] }
}
const idle = { hurt() {}, warn() {}, shot() {}, damage }
const dt = 1 / 60
function waitFor(ctx, mode) {
  for (let i = 0; i < 740 && ctx.e.mode !== mode; i++) stepOutside(ctx.g, ctx.e, ctx.p, dt, idle)
  assert.equal(ctx.e.mode, mode)
}
for (const job of Object.keys(outside))
  test(job + ' visits every attack across both phases, can be beaten, and pays once', () => {
    const { g, e, p } = setup(job, 2)
    const visited = new Set()
    const c = {
      save() {},
      restore() {},
      fillRect(x, y, w, h) {
        assert.ok(Number.isFinite(x + y + w + h))
      },
      scale() {},
      translate() {},
      rotate() {},
      beginPath() {},
      clip() {},
      rect() {},
    }
    for (const pilot of g.players) pilot.inv = 150
    assert.equal(e.kind, job)
    assert.equal(e.boss, true)
    drawOutside(c, g, e, 0)
    // No shots or kicks here. Allow all hives to hatch, every echo to
    // finish and the opponent to return to their normal attack cycle.
    for (let i = 0; i < 720 + 70 * 60; i++) {
      if (i === 720) damage(g, e, e.hp * 0.56, p)
      step(
        g,
        g.players.map((_, j) => ({
          ...blank(),
          move: Math.sign(Math.sin(i / 20 + j * 3)),
          jump: i % 120 === j * 47,
          hold: true,
        })),
      )
      assert.ok(Number.isFinite(e.x + e.y + e.vx + e.vy + e.wind + e.hp))
      assert.ok(e.x > 0 && e.x < 512 && e.y > 30 && e.y <= 244)
      if (!visited.has(e.mode) || i % 46 === 0) drawOutside(c, g, e, g.clock)
      visited.add(e.mode)
      if (g.showDone && goals[job].every((mode) => visited.has(mode))) break
    }
    assert.ok(g.showDone && !g.show)
    assert.equal(e.phase, 1)
    for (let mode of goals[job]) assert.ok(visited.has(mode), mode)
    damage(g, e, e.max * 10, p)
    for (let j = 0; j < 90; j++) step(g, [blank(), blank()])
    assert.equal(g.profile.bosses, 1)
    assert.equal(g.mode, 'draft')
    assert.equal(g.prize?.length, 2)
  })
test('A marked Bell Diver can be vented before the water rises, without a kick reset', () => {
  const ctx = setup('kraken'),
    { g, e, p } = ctx
  waitFor(ctx, 'valve')
  assert.ok(e.mark > 0)
  p.x = e.x - 90
  p.y = e.y
  step(g, [{ ...blank(), kick: true }])
  assert.equal(e.mode, 'vent')
  assert.equal(p.springs, 1)
  assert.ok(outsideDamage(g, e, 10, p, 'shot') > 10)
})
test('A pair of shots pops a pod once, damaging the queen instead of spawning a wasp', () => {
  const ctx = setup('queen'),
    { g, e, p } = ctx
  waitFor(ctx, 'stinger')
  const pod = e.hives[0]
  const hp = e.hp
  const shot = () => ({ p, x: pod.x, y: pod.y, r: 2 })
  g.shots = [shot()]
  for (let i = 0; i < 4; i++) stepOutside(g, e, p, dt, idle)
  assert.equal(pod.pips, 1)
  g.shots.push(shot())
  stepOutside(g, e, p, dt, idle)
  assert.ok(!e.hives.includes(pod))
  assert.ok(e.hp < hp)
})
test('Star Reader commits to both recorded routes and only damages along the retrace', () => {
  const ctx = setup('oracle', 2),
    { g, e, p } = ctx
  waitFor(ctx, 'seal')
  assert.equal(e.charts.length, 2)
  for (const ch of e.charts) assert.ok(ch.route.length > 75)
  const original = e.charts[0].route[0][0]
  p.x = 490
  waitFor(ctx, 'retrace')
  const seen = []
  stepOutside(g, e, p, dt, { ...idle, hurt: (g, w) => seen.push(w.id) })
  assert.deepEqual(seen, [1])
  assert.equal(e.charts[0].route[0][0], original)
})
test('Motherlode locks its exit and exposes its rear after the charge', () => {
  const ctx = setup('digger'),
    { g, e, p } = ctx
  p.x = e.x + 19
  assert.equal(outsideDamage(g, e, 100, p, 'shot'), 165)
  p.x = 95
  assert.equal(outsideDamage(g, e, 100, p, 'shot'), 100)
  waitFor(ctx, 'tunnel')
  const pos = e.dest
  p.x = 411
  waitFor(ctx, 'erupt')
  assert.equal(e.x, pos)
})
test('The deck beyond the drill is still in reach of a warned eruption', () => {
  for (let x of [8, 504]) {
    const ctx = setup('digger'),
      { g, p, e } = ctx
    p.x = x
    waitFor(ctx, 'tunnel')
    const exit = e.dest
    let hit = false
    const sample = {
      ...idle,
      hurt() {
        hit = true
      },
    }
    for (let j = 0; j < 35; j++) stepOutside(g, e, p, dt, sample)
    assert.ok(!hit)
    assert.equal(e.dest, exit)
    for (let j = 0; j < 42; j++) stepOutside(g, e, p, dt, sample)
    assert.ok(hit)
  }
})
