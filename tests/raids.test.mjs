import test from 'node:test'
import assert from 'node:assert/strict'
import { danger, drawRaid, raids } from '../raids.js'
import { start, stage } from '../run.js'
import { api, step } from '../sim.js'
import { fresh, blank } from '../catalog.js'

function arena(raid, two = false) {
  const g = start(118, two ? ['rivet', 'saw'] : ['rivet'], fresh())
  stage(g, { job: 'duel', scene: 3, mod: 'normal', raid })
  for (const key of ['foes', 'tiles', 'traps', 'track', 'drops', 'gates']) g[key] = []
  g.job = 'bounty'
  // No scrolling or unrelated damage. Use the actual pilot physics and
  // the same player command object as the game.
  for (const [index, p] of g.players.entries()) p.x = 212 + index * 159
  g.raidAt = 0
  return g
}
const valid = (...n) => assert.ok(n.every(Number.isFinite))
const c = { fillRect: valid }
const kinds = ['kraken', 'queen', 'oracle', 'digger']
for (const raid of kinds)
  test(raid + ' reprisal is warned, avoidable, visible and finite', () => {
    assert.ok(raids[raid][0].length <= 11 && raids[raid][1].length <= 38)
    for (let dodge of [false, true]) {
      const g = arena(raid)
      for (let i = 0; i < 151; i++) {
        const u = blank()
        if (dodge) {
          if (raid === 'kraken') {
            u.jump = i === 57
            u.hold = true
          } else if (raid === 'digger') u.move = i > 34 && i < 52 ? 1 : 0
          else u.move = i > 27 ? 1 : 0
        }
        step(g, [u])
        if (i < 55) assert.equal(g.hitsTaken, 0)
        drawRaid(c, g)
        if (i % 23 === 0) JSON.stringify(g.raidEvent)
      }
      assert.equal(g.hitsTaken, dodge ? 0 : 1)
      assert.equal(g.raidEvent, null)
      assert.ok(g.raidAt > 5)
    }
  })
test('Oracle samples the chosen pilot then freezes its route. Later warnings alternate pilots', () => {
  const g = arena('oracle', true),
    [p, q] = g.players
  for (let i = 0; i < 57; i++) {
    p.x = i * 2 + 100
    danger(g, g.players, api)
  }
  const event = g.raidEvent
  assert.equal(event.pilot, p.id)
  assert.equal(event.echoes.length, 4)
  assert.equal(new Set(event.echoes.map((u) => u.x)).size, 4)
  const first = event.echoes[0].x
  p.x = 457
  q.x = first
  for (let i = 0; i < 76; i++) danger(g, g.players, api)
  assert.equal(p.hp, p.max)
  assert.equal(q.hp, q.max - 1)
  g.clock = g.raidAt + 0.1
  danger(g, g.players, api)
  assert.equal(g.raidEvent.pilot, q.id)
})
test('The Queen and Motherlode leave their strike points fixed while the camera moves', () => {
  for (const raid of ['queen', 'digger']) {
    const g = arena(raid)
    danger(g, g.players, api)
    const f = g.raidEvent
    const before = (f.cells ?? f.drills).map((b) => b.x)
    for (let i = 0; i < 50; i++) {
      g.cam += 2
      g.players[0].x += 2
      danger(g, g.players, api)
    }
    assert.deepEqual(
      (f.cells ?? f.drills).map((b) => b.x),
      before,
    )
  }
})
