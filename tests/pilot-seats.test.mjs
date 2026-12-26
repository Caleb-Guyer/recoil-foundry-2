import test from 'node:test'
import assert from 'node:assert/strict'
import { shoulderRoom } from '../view.js'
import { pilotTags } from '../pilot-hud.js'

function offsets(x, otherX, dy = 0, cam = 0, hp = 1) {
  const players = [
    Object.freeze({ x, y: 127, hp: 1, id: 0 }),
    Object.freeze({ x: otherX, y: 127 + dy, hp, id: 1 }),
  ]
  const g = Object.freeze({ players: Object.freeze(players), cam })
  return players.map((p) => shoulderRoom(g, p))
}

test('Overlapping helmets make room in HUD order without moving either pilot', () => {
  assert.deepEqual(offsets(70.3, 69.9), [-7, 7])
  assert.deepEqual(offsets(70.8, 69.9), [7, -7])
  assert.deepEqual(offsets(80, 86), [-4, 4])
  assert.deepEqual(offsets(80, 86, 12), [-2, 2])
  assert.deepEqual(offsets(80, 86, 16), [0, 0])
  assert.deepEqual(offsets(86, 100), [0, 0])
})

test('No shoulder lean against the screen edge, in solo play or next to a downed partner', () => {
  assert.deepEqual(offsets(109, 109, 0, 101), [-2, 7])
  assert.deepEqual(offsets(107, 107, 0, 101), [0, 7])
  assert.deepEqual(offsets(606, 606, 0, 101), [-7, 1])
  assert.deepEqual(offsets(200, 200, 0, 101, 0), [0, 0])
  for (const id of [0, 1]) {
    const p = { id, hp: 1, x: 70, y: 127 }
    assert.equal(shoulderRoom({ players: [p], cam: 0 }, p), 0)
  }
})

test('wide Mythic helmets lean off the edge unless a partner needs room', () => {
  for (const hat of [13, 14, 15, 16]) {
    const p = Object.freeze({ id: 0, x: 108, y: 110, hp: 1, look: { hat } })
    const q = Object.freeze({ ...p, id: 1, x: 604 })
    const g = { cam: 100, players: [p, q] }
    assert.equal(shoulderRoom(g, p), 6)
    assert.equal(shoulderRoom(g, q), -6)
    assert.equal(shoulderRoom(g, p, 2), 4)
    g.players[1] = { ...q, x: p.x }
    assert.deepEqual(g.players.map(v => shoulderRoom(g, v)), [-2, 7])
  }
})

test('A single pixel of drift cannot swap stacked helmets or badges back and forth', () => {
  const players = [0, 1].map((id) => ({ id, hp: 5, x: 304, y: 32 }))
  const g = { players, cam: 0, lift: 0 }
  // A hover, a pass, a second hover and a pass back.
  for (const [dx, first] of [
    [1, 0],
    [0, 0],
    [-1, 0],
    [0, 0],
    [-2, 0],
    [-3, 1],
    [-1, 1],
    [0, 1],
    [1, 1],
    [3, 0],
  ]) {
    players[1].x = players[0].x + dx
    const tags = pilotTags(g, null, null, 0, 10)
    assert.ok(tags[first].left + tags[first].width <= tags[1 - first].left)
    assert.ok(shoulderRoom(g, players[first]) < 0)
    assert.ok(shoulderRoom(g, players[1 - first]) > 0)
  }
})
