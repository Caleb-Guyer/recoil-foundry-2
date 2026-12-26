import test from 'node:test'
import assert from 'node:assert/strict'
import { pilotTags } from '../pilot-hud.js'

function crew() {
  return { level: 12, players: [0, 1].map(id => ({ id, hp: 7 })) }
}

// Buckshot and Rail Spike, return leg 12, frames 90–92. Both pilots
// ride the ceiling and move only a few pixels between frames.
test('Crossing markers stay with the helmets through a recoil bounce at either wall', () => {
  for (const mirror of [false, true]) {
    const g = crew()
    for (const [a, b, y] of [[10, 25, 32], [9, 27, 33], [8, 24, 34]]) {
      for (const [id, x] of [a, b].entries())
        g.players[id] = { ...g.players[id], x: mirror ? 512 - x : x, y }
      const tags = pilotTags(g, null, null, 0, 10, true)
      assert.equal(tags.length, 2)
      for (const t of tags) {
        assert.ok(t.below)
        assert.ok(Math.abs(t.left + (t.width >> 1) - t.x) <= 2)
      }
    }
  }
})

test('Both WAIT indicators fit by the wall when one pilot rises past the other', () => {
  const g = crew()
  g.show = {}
  for (const y of [130, 136, 145, 139, 130]) {
    Object.assign(g.players[0], { x: 31, y: 130 })
    Object.assign(g.players[1], { x: 8, y })
    const [a, b] = pilotTags(g, { calls: ['WAIT', 'WAIT'] }, null, 0, 10, true)
    assert.equal(a.top, b.top)
    assert.ok(b.left + b.width <= a.left)
    assert.ok(b.left >= 2 && a.left + a.width <= 76)
  }
})

test('An overhead instruction switches sides once per climb and clears on the next leg', () => {
  const g = crew()
  g.show = {}
  Object.assign(g.players[1], { x: 410, y: 120 })
  const below = (y) => {
    g.players[0] = { ...g.players[0], x: 150, y }
    return pilotTags(g, { calls: ['FIRE', ''] }, null, 0, 10, true)[0].below
  }
  assert.equal(below(70), false)
  for (const y of [65, 66, 63, 67, 72, 75]) assert.equal(below(y), true)
  assert.equal(below(76), false)
  assert.equal(below(65), true)
  g.level++
  assert.equal(below(70), false)
})
