import test from 'node:test'
import assert from 'node:assert/strict'
import { markBacklash, resolveBacklash, backlashCue, drawBacklash } from '../backlash.js'

test('Burning tracks start in the second loop, merge stacked pilots and never follow the crew', () => {
  const p = { id: 0, x: 195, y: 215, hp: 5 },
    q = { id: 1, x: 210, y: 205, hp: 5 }
  const s = { turn: 4, seals: 3 }
  const g = { players: [p, q], loop: 1, clock: 14, difficulty: 2, loopBoss: s }
  const a = {
    burst() {},
    ring() {},
    sound() {},
    hurt(g, p, x, n) {
      p.hp -= n
    },
  }
  markBacklash(g, s, p, a)
  assert.ok(!s.prints)
  g.loop = 2
  p.dash = 0.14
  markBacklash(g, s, p, a)
  assert.ok(!s.prints)
  p.dash = 0
  markBacklash(g, s, p, a)
  markBacklash(g, s, q, a)
  assert.equal(s.prints.length, 1)
  const [mark] = s.prints
  assert.equal(mark.x, p.x)
  assert.equal(mark.due - g.clock, 1.25)
  assert.match(backlashCue(g, 'KICK NOW'), /LEAVE THE RING/)
  g.clock = mark.due - 0.01
  p.x += 120
  const snapshot = JSON.stringify(g)
  drawBacklash(
    {
      fillRect(...a) {
        assert.ok(a.every(Number.isFinite))
      },
    },
    g,
  )
  resolveBacklash(g, a)
  assert.equal(JSON.stringify(g), snapshot)
  g.clock = mark.due
  resolveBacklash(g, a)
  assert.equal(q.hp, 3)
  assert.equal(p.hp, 5)
  markBacklash(g, s, p, a)
  assert.equal(s.prints.length, 0)
  s.turn++
  markBacklash(g, s, p, a)
  assert.equal(s.prints.length, 1)
  s.finished = true
  g.clock += 1.5
  resolveBacklash(g, a)
  assert.equal(p.hp, 5)
})
