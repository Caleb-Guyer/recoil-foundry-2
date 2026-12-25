import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, blank, home } from '../catalog.js'
import { observeRun } from '../instinct.js'
import { danger, raids, drawRaid } from '../raids.js'
import { api, step } from '../sim.js'

const c = {
  fillRect(...v) {
    assert.ok(v.every(Number.isFinite))
  },
}
function fight(kind, habit, job = 'bounty') {
  const g = start(13112, ['rivet'], fresh(), false, false)
  g.level = 11
  const [p] = g.players
  if (habit)
    for (let i = 0; i < 90; i++) {
      Object.assign(p, {
        x: habit === 'run' ? 42 + 3 * i : 191,
        y: habit === 'air' ? 84 : 234,
        vx: habit === 'run' ? 180 : 0,
      })
      observeRun(g)
    }
  stage(g, { job, scene: home[job] ?? 4, mod: 'normal', raid: job === 'bounty' ? kind : null })
  if (job !== 'bounty') g.support = [kind]
  else for (const k of ['foes', 'tiles', 'gates', 'drops', 'traps', 'track']) g[k] = []
  g.raidAt = 0
  Object.assign(p, { x: 246, y: 234, vx: 0, vy: 0 })
  observeRun(g)
  const rng = g.rng
  danger(g, [p], api)
  const f = g.raidEvent
  assert.equal(g.rng, rng)
  assert.equal(g.raidCount, 1)
  return { g, p, f }
}
for (const kind of Object.keys(raids))
  test(kind + ' reprisal and support read old habits, then lock through the warning', () => {
    const other = ['baron', 'oracle'].includes(kind) ? 'run' : 'air'
    const cold = fight(kind, 'deck')
    const fast = fight(kind, other)
    const backup = fight(kind, other, 'queen')
    assert.ok(cold.f.tactic && cold.f.tactic.length <= 10 && cold.f.hint.length <= 38)
    assert.notDeepEqual(cold.f, fast.f)
    assert.equal(backup.f.tactic, fast.f.tactic)
    assert.deepEqual(fast.f, fight(kind, other).f)
    const { g, f, p } = fast
    const duration = fight(kind, null)
    const x = f.x,
      y = f.y
    let frames = 0
    while (g.raidEvent) {
      assert.ok(++frames < 186)
      drawRaid(c, g)
      assert.equal(f.x, x)
      assert.equal(f.y, y)
      if (frames < 45) assert.equal(g.hitsTaken, 0)
      p.x += 1
      p.y = 146
      observeRun(g)
      danger(g, [p], api)
      danger(duration.g, [duration.p], api)
      assert.equal(!!duration.g.raidEvent, !!g.raidEvent)
    }
    assert.equal(g.raidAt, duration.g.raidAt)
  })
test('Both final engines retain every original backup move regardless of the crew’s prior route', () => {
  for (const job of ['boss', 'ghost'])
    for (const kind of Object.keys(raids)) {
      const a = fight(kind, null, job)
      const b = fight(kind, 'run', job)
      for (let i = 0; i < 180; i++) {
        assert.deepEqual(a.g.raidEvent, b.g.raidEvent)
        assert.equal(a.p.hp, b.p.hp)
        danger(a.g, [a.p], api)
        danger(b.g, [b.p], api)
      }
    }
})
test('Crossing saws retain a safe lane and ceiling drills leave the floor open', () => {
  for (const habit of ['air', 'run', 'deck']) {
    const { saws } = fight('twins', habit).f
    assert.ok(Math.abs(saws[0].y - saws[1].y) >= 82)
  }
  const { g, p, f } = fight('digger', 'air')
  p.x = f.drills[1].x
  for (let i = 0; i < 84; i++) danger(g, [p], api)
  assert.equal(g.hitsTaken, 0)
  assert.ok(f.drills[1].from != null)
  p.y = 100
  danger(g, [p], api)
  assert.equal(g.hitsTaken, 1)
})
test('A stock jump clears the highest part of an adaptive tide without a kick or gun', () => {
  const { g, p, f } = fight('kraken', 'deck')
  assert.equal(f.height, 55)
  assert.equal(f.crest, p.x)
  for (let i = 0; i < 111; i++) step(g, [{ ...blank(), jump: i === 54, hold: true }])
  assert.equal(g.hitsTaken, 0)
  assert.equal(g.raidEvent, null)
})
