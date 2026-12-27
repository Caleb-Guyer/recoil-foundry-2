import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, blank, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { step } from '../sim.js'
import { showField } from '../show-view.js'
import { gold, mint, cream } from '../ink.js'

function room(job, x, seats = 1) {
  const g = start(612694, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true, { difficulty: 0, totalLegs: 24 })
  g.level = 5
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 2
  for (const p of g.players) p.x = x
  const boss = g.foes.find((e) => e.boss)
  boss.hp = Math.ceil(boss.max * 0.45)
  step(g, g.players.map(() => blank()))
  return g
}

// Count the top coat only. A dark stroke over a colored arrowhead
// used to leave the expected draw calls but erase the direction.
function field(g) {
  const rows = Array.from({ length: 244 }, () => Array(512))
  showField(
    {
      fillRect(x, y, w, h) {
        for (let j = y; j < y + h; j++)
          rows[j]?.fill(this.fillStyle, Math.max(0, x), Math.max(0, x + w))
      },
    },
    g,
  )
  return (x, y, w, h, color) => {
    let count = 0
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++)
        if (color ? rows[j][i] === color : rows[j][i]) count++
    return count
  }
}

test('Motherlode lights only a reachable seam and clears the lane behind the drill', () => {
  for (const d of [-1, 1]) {
    const g = room('digger', 256 + d * 16)
    const b = g.show.bore
    const edge = d < 0 ? 0 : 487
    const cap = 244 - 44 * g.show.piers[b.side]
    const count = field(g)
    assert.equal(b.dir, d)
    assert.ok(!b.baited && !count(edge, cap, 25, 44, mint))
    assert.ok(count(206, 219, 100, 15, gold) > 80, 'bright chevrons in either direction')
    for (let i = 0; i < 150 && !b.locked; i++) step(g, [{ ...blank(), move: d }])
    assert.ok(b.locked && b.baited)
    const locked = field(g)
    assert.ok(locked(edge, cap, 25, 44, mint))
    assert.equal(locked(edge, cap + 44, 25, 44, mint), 0)
    assert.ok(locked(206, 219, 100, 15, cream) > 80)
    for (let i = 0; i < 150 && g.show.age < b.launch + 0.64; i++) step(g, [blank()])
    assert.ok(b.go && !b.stopped)
    const moving = field(g)
    assert.equal(moving(b.from - 10, 178, 20, 60), 0)
    assert.ok(moving(b.end - 10, 178, 20, 60))
  }
})

test('The lift travels ahead of the drill, waits for thaw, and leaves time to clear the tip', () => {
  for (const d of [-1, 1]) {
    const x = 256 + 140 * d
    const g = room('digger', x)
    const b = g.show.bore
    if (d > 0) g.foes.find((e) => e.boss).ice = 5
    for (let i = 0; i < 160 && !b.locked; i++) step(g, [blank()])
    assert.ok(b.locked && b.baited)
    assert.equal(!!b.thaw, d > 0)
    assert.equal(field(g)(156, 204, 200, 4, cream), 0)
    if (b.thaw) {
      for (let i = 0; i < 40 && g.show.age < b.thaw - 0.1; i++) step(g, [blank()])
      assert.equal(field(g)(36, 204, 440, 4, cream), 0)
    }
    // The same three chevrons pass through empty space and then by the pilot.
    for (const across of [256, x]) {
      const entry = b.launch + ((across - b.from) * d - 72) / b.speed
      for (let i = 0; i < 140 && g.show.age < entry - 0.75; i++) step(g, [blank()])
      const count = field(g)
      assert.ok(count(across - 4, 204, 9, 3, cream), 'bright upward point')
      for (const side of [-1, 1])
        assert.ok(count(across + side * 22 - 4, 215, 9, 3, gold), 'rising shoulders')
    }
    for (let i = 0; i < 23; i++) step(g, [blank()])
    for (let i = 0; i < 60 && !b.stopped; i++) step(g, [{ ...blank(), jump: !i, hold: true }])
    assert.ok(b.crash && !b.hits)
    assert.equal(field(g)(x - 4, 204, 9, 3, cream), 0)
  }
})

test('The co-op lift clears both markers without changing the arrival time', () => {
  for (const d of [-1, 1]) {
    const x = 256 + 140 * d
    const g = room('digger', x, 2)
    const b = g.show.bore
    const entry = b.launch + ((x - b.from) * d - 72) / b.speed
    for (let i = 0; i < 300 && g.show.age < entry - 0.75; i++) step(g, [blank(), blank()])
    assert.ok(b.locked && b.baited)
    const count = field(g)
    assert.ok(count(x - 5, 192, 11, 4, cream))
    assert.equal(count(x - 5, 204, 11, 4, cream), 0)
  }
})

test('The drill carries its white peak over either wall without losing the diamond', () => {
  for (const seats of [1, 2]) for (const d of [-1, 1]) {
    const wall = d > 0 ? 499 : 12, tip = d > 0 ? 490 : 22
    const g = room('digger', 256 + 140 * d, seats)
    const s = g.show, b = s.bore
    for (let i = 0; i < 160 && !b.locked; i++) step(g, [])
    assert.ok(b.locked && b.baited)
    const eta = b.launch + ((wall - b.from) * d - 72) / b.speed
    s.age = eta - 0.74
    for (const layers of [1, 2, 3]) {
      s.piers[b.side] = layers
      const count = field(g)
      const y = seats === 2 ? 193 : 198
      assert.ok(count(tip, y, 1, 1, cream))
      for (const side of [-1, 1]) assert.ok(count(tip + 5 * side, y + 5, 1, 1, cream))
      assert.ok(count(wall, 264 - 44 * layers, 1, 1, cream))
    }
    s.age = eta - 0.45
    assert.equal(field(g)(tip - 1, 192, 3, 8, cream), 0)
  }
})

test('The approach arrows follow a height change on both legs of a star chase', () => {
  const g = room('oracle', 75)
  const p = g.players[0], q = g.show.sky.tracks[0]
  const x = Math.round(q.x)
  for (const d of [-1, 1]) {
    p.y = d > 0 ? 152 : 234
    q.y = d > 0 ? 224 : 163
    for (const age of [0, 0.14, 0.31]) {
      g.show.age = age
      const count = field(g)
      assert.ok(count(x - 7, q.y - d * 32 - 10, 15, 21, mint))
      assert.equal(count(x - 45, q.y - 7, 23, 15, mint), 0)
    }
  }
})

test('Star Reader switches from an approach arrow to the echo visor and stops the trail at contact', () => {
  const g = room('oracle', 75)
  const m = g.show.sky,
    q = m.tracks[0]
  const x = Math.round(q.x)
  assert.ok(field(g)(x - 45, q.y - 7, 30, 15, mint))
  for (let i = 0; i < m.length && q.tag == null; i++) step(g, [{ ...blank(), move: 1 }])
  assert.ok(q.tag != null)
  for (let i = 0; i < 40; i++) step(g, [{ ...blank(), move: 1 }])
  const tagged = field(g)
  assert.ok(g.players[0].x > x + 55)
  assert.ok(tagged(x - 9, q.y - 7, 18, 14, '#ff75a4'), 'matching pink visor')
  assert.equal(tagged(x + 30, q.y - 15, 55, 31), 0, 'no replay beyond the catch')
  for (let i = 0; i < m.delay && !q.caught; i++) step(g, [blank()])
  assert.ok(q.caught)
  assert.equal(field(g)(x - 20, q.y - 15, 40, 31, '#ff75a4'), 0)
})
