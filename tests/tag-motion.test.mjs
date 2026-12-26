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

// Measure motion relative to the pilot. The camera, recoil and dash
// displacement are real movement and should be followed immediately.
const offset = (t) => t.left + (t.width >> 1) - t.x

test('Live and numbered markers follow the helmet order through repeated passes', () => {
  for (const calls of [null, ['', ''], ['GO RIGHT', 'GO LEFT'], ['CLEAR', 'JUMP']]) {
    const g = crew()
    g.show = {}
    g.loop = 1
    let prev
    for (const [i, x] of [251, 253, 256, 259, 261, 258, 256, 254, 251].entries()) {
      g.clock = i / 60
      g.players[0] = { id: 0, hp: 7, x, y: 170 }
      g.players[1] = { id: 1, hp: 7, x: 510 - x, y: 170 }
      const tags = pilotTags(g, { calls: calls || ['', ''] }, null, i % 3, 10, !!calls)
      assert.equal(tags.length, 2)
      for (const [id, t] of tags.entries()) {
        assert.equal(t.p, g.players[id])
        assert.equal(t.label, calls?.[id] || '')
        assert.ok(Math.abs(offset(t)) <= 10)
        if (prev) assert.ok(Math.abs(offset(t) - offset(prev[id])) < 17)
      }
      const [a, b] = x < 255 ? tags : [tags[1], tags[0]]
      if (Math.abs(a.x - b.x) >= 3) assert.ok(a.left + a.width < b.left)
      prev = tags
    }
  }
})

test('A tall pair of WAIT prompts stays together as both pilots drop away from the ceiling', () => {
  // The Marshal, second trip. P2 once moved 51px out and back on ticks 271–272.
  for (const mirror of [false, true]) {
    const g = crew()
    g.show = {}
    let prev
    for (const [x, y, u, v] of [
      [41, 80, 9, 77], [39, 80, 8, 78], [39, 83, 8, 80], [39, 87, 9, 84],
      [38, 91, 8, 88], [38, 93, 9, 90], [37, 95, 8, 92],
    ]) {
      Object.assign(g.players[0], { x: mirror ? 512 - x : x, y: y - 10 })
      Object.assign(g.players[1], { x: mirror ? 512 - u : u, y: v - 10 })
      const tags = pilotTags(g, { calls: ['WAIT', 'WAIT'] }, null, 0, 10, true)
      assert.equal(tags.length, 2)
      for (const [i, t] of tags.entries()) {
        assert.ok(t.below)
        if (prev) assert.ok(Math.abs(offset(t) - offset(prev[i])) <= 3)
      }
      prev = tags
    }
  }
})

test('Two passing shots cannot send EMPTY from one side of the pilot to the other', () => {
  const g = crew()
  Object.assign(g.players[0], { x: 439, y: 33, dry: 0.25 })
  Object.assign(g.players[1], { x: 71, y: 33 })
  let prior
  for (const [i, x] of [451, 446, 442, 436, 429, 426, 418, 410, 402, 394].entries()) {
    g.clock = i / 60
    g.enemy = [x, x + 5].map(x => ({ x, y: 50, r: 5 }))
    const [t] = pilotTags(g, null, null, 0, 10, true)
    assert.equal(t.label, 'EMPTY')
    if (prior) assert.ok(Math.abs(offset(t) - offset(prior)) < 17)
    for (const shot of g.enemy)
      assert.ok(t.top > 68 || t.left > shot.x + 8 || t.left + t.width <= shot.x - 8)
    prior = t
  }
  assert.equal(offset(prior), 0)
})
