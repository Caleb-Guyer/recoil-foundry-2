import test from 'node:test'
import assert from 'node:assert/strict'
import { pilotTags, drawTags, finalOrder, rescueCall } from '../pilot-hud.js'
import { pilotOrder, rivalCue } from '../show-view.js'
import { fieldOffset } from '../combat-ui.js'
import { waveX } from '../rush.js'

function scene() {
  return {
    job: 'baron',
    players: [0, 1].map((id) => ({ id, x: 100 + id * 210, y: 220, hp: 5, springs: 2, dashCD: 0 })),
    show: {
      team: true,
      axis: 'x',
      holes: [
        [70, 130],
        [280, 340],
      ],
      bands: [
        { lo: 0, hi: 70 },
        { lo: 130, hi: 280 },
        { lo: 340, hi: 512 },
      ],
      age: 1.6,
      lead: 2,
      hot: true,
      index: 2,
      count: 6,
      guns: [],
      volley: 0,
      rounds: 0,
      flags: 0,
      hit: 0,
      split: true,
    },
  }
}
const calls = (g) => g.players.map((p) => pilotOrder(g.show, p, rivalCue(g)))
test('A late rescue cannot force a split. A registered tap can still require movement.', () => {
  const g = scene(),
    s = g.show,
    [p, q] = g.players
  p.fireHeld = true
  q.x = 110
  assert.deepEqual(calls(g), ['RELEASE', 'SPLIT'])
  Object.assign(s, { chimed: true, chimeMask: 1 })
  assert.deepEqual(calls(g), ['RELEASE', 'TAP FIRE'])
  p.fireHeld = false
  s.flags = 3
  assert.deepEqual(calls(g), ['SET', 'SET'])
  q.x = 235
  assert.equal(calls(g)[1], 'GO RIGHT')
  assert.notEqual(rivalCue(g).action, 'HOLD THE GAP')
  s.hit = 3
  assert.deepEqual(calls(g), ['MISSED', 'MISSED'])
  assert.equal(rivalCue(g).action, 'COUNTER MISSED')
})
test('Rush arrows wait for the wave to approach each seat. Only a real guard gets KICK.', () => {
  const g = scene(),
    s = g.show,
    [p, q] = g.players
  const w = { start: 1, span: 0.9, from: 1, r: 18, low: true, parry: true, hit: 0 }
  s.rush = { waves: [w] }
  s.lead = 3
  p.x = 30
  q.x = 490
  function frame(t) {
    s.age = t
    w.x = waveX(w, t)
    return calls(g)
  }
  assert.deepEqual(frame(0.65), ['JUMP', ''])
  assert.deepEqual(frame(0.98), ['KICK', ''])
  p.kickHeld = true
  assert.deepEqual(frame(0.98), ['JUMP', ''])
  p.springs = 0
  p.kickHeld = false
  assert.deepEqual(frame(0.98), ['JUMP', ''])
  assert.deepEqual(frame(1.5), ['', 'JUMP'])
  q.dashCD = 0.1
  assert.deepEqual(frame(1.75), ['', 'JUMP'])
  q.dashCD = 0
  assert.deepEqual(frame(1.75), ['', 'KICK'])
  w.hit = 2
  assert.deepEqual(frame(1.75), ['', ''])
})
test('An early parry reveals the press, including the actual roof and excluding the later cross row', () => {
  const g = scene(),
    s = g.show,
    [a, b] = g.players
  const wave = { start: 1, span: 0.9, cancelled: true }
  s.rush = {
    waves: [wave, { ...wave, start: 3, cancelled: false, x: 550, from: -1, r: 20, low: true }],
  }
  s.press = { at: 2.5, cut: 145 }
  s.lead = 5
  s.cross = { axis: 'y', bands: [{ lo: 182, hi: 244 }] }
  b.y = 100
  assert.deepEqual(calls(g), ['CLEAR', 'DROP'])
  a.x = 135
  assert.equal(calls(g)[0], 'GO LEFT')
  s.press.done = true
  assert.equal(calls(g)[1], '')
})
test('Finale cues respect the Backfire latch, actual target, partner turn and closed window', () => {
  const g = scene(),
    [a, b] = g.players
  g.finale = { backfire: true }
  const h = { age: 21, lead: 58, split: true, highLow: true }
  const e = { uid: 4, backfire: h }
  a.x = b.x = 245
  const orders = () => g.players.map((p) => finalOrder(g, p, e))
  assert.deepEqual(orders(), ['JUMP', ''])
  h.highLow = false
  assert.deepEqual(orders(), ['GO LEFT', 'GO RIGHT'])
  h.split = false
  assert.deepEqual(orders(), ['', ''])
  h.open = true
  h.first = 0
  a.target = b.target = 4
  assert.deepEqual(orders(), ['', 'KICK'])
  b.target = 0
  assert.deepEqual(orders(), ['', ''])
  b.target = 4
  h.cancelled = true
  assert.deepEqual(orders(), ['', ''])
})
test('Heart and escape tags cannot recommend a vent, an overload or the other seat’s locked door', () => {
  const g = scene(),
    [a, b] = g.players
  const e = {
    kind: 'boss',
    heart: { age: 16, lead: 10, hp: [10, 10], ready: [true, true], vent: 1 },
  }
  g.finale = { heart: true }
  assert.equal(finalOrder(g, a, e), 'MOVE')
  e.heart.age = 21
  assert.equal(finalOrder(g, a, e), 'FIRE')
  e.heart.cut = { age: 1 }
  assert.equal(finalOrder(g, a, e), '')
  g.finale = { duel: true }
  e.prism = { age: 1, strike: 4, clash: 0 }
  assert.equal(finalOrder(g, b, e), 'SPLIT')
  g.finale = {
    phase: 3,
    n: 1,
    duo: true,
    gaps: [
      { x: 320, half: 30 },
      { x: 100, half: 30 },
    ],
  }
  assert.equal(finalOrder(g, a, e), 'GO RIGHT')
  g.finale.shared = true
  assert.equal(finalOrder(g, a, e), 'CLEAR')
})
test('Downed pilots display the correct rescue cost. A plate prevents a false health warning.', () => {
  const g = scene(),
    [a, b] = g.players
  g.show = null
  a.hp = 0
  const tags = () => pilotTags(g, undefined, undefined, 0, 0)
  assert.equal(tags()[0].label, 'REVIVE')
  g.rescues = 1
  assert.equal(tags()[0].label, 'GIVE 1 HP')
  b.hp = 1
  assert.equal(rescueCall(g), 'NEED 2 HP')
  assert.equal(tags()[0].label, 'NEED 2 HP')
  assert.equal(tags()[1].low, true)
  g.show = { ...scene().show, age: 0, plates: [0, 1] }
  assert.equal(pilotTags(g, rivalCue(g), undefined, 0, 0)[1].low, false)
})
test('Two stacked tags fit under shake, scrolling, corners, ceiling and rescue conditions', () => {
  const g = scene(),
    [a, b] = g.players
  assert.equal(fieldOffset({ job: 'locks' }), 0)
  for (const hp of [5, 0])
    for (const shake of [-5, 0, 5])
      for (const x of [8, 24, 69, 169, 438, 475, 504])
        for (const off of [-24, -4, 0, 4, 24])
          for (const y of [32, 48, 57, 75, 100, 200, 234])
            for (const dy of [-36, -19, 0, 13, 27, 44]) {
              Object.assign(a, { hp, x: x + 512, y, fireHeld: true })
              Object.assign(b, {
                x: Math.min(504, Math.max(8, x + off)) + 512,
                y: Math.min(234, Math.max(32, y + dy)),
                fireHeld: true,
              })
              g.rescues = 1
              const [t, u] = pilotTags(
                g,
                rivalCue(g),
                undefined,
                shake - 512,
                shake + fieldOffset(g),
              )
              for (const v of [t, u])
                assert.ok(
                  v.left >= 2 && v.left + v.width <= 510 && v.top >= 35 && v.top + 15 <= 257,
                )
              assert.ok(
                t.left + t.width <= u.left ||
                  u.left + u.width <= t.left ||
                  t.top + 15 <= u.top ||
                  u.top + 15 <= t.top,
              )
              for (const [tag, other] of [
                [t, u],
                [u, t],
              ]) {
                assert.ok(
                  tag.left + tag.width <= other.x - 10 ||
                    tag.left > other.x + 10 ||
                    tag.top + 15 <= other.y - 10 ||
                    tag.top > other.y + 10,
                  JSON.stringify([tag, other]),
                )
              }
            }
})

test('A passing shot clears the tag, which eases back across worker snapshots', () => {
  const g = scene()
  const [p, q] = g.players
  Object.assign(p, { x: 220, y: 40, dry: 1 })
  Object.assign(q, { x: 405, y: 120 })
  g.show = null
  g.clock = 1
  g.enemy = []
  const tag = () => pilotTags(g, null, undefined, 0, 0)[0]
  const home = tag()
  g.enemy.push({ x: p.x + 6, y: home.top + 6, r: 5 })
  const moved = tag()
  assert.ok(moved.left + moved.width < p.x + 6 - 7)
  g.enemy.length = 0
  g.players[0] = { ...p }
  g.clock += 1 / 60
  const back = tag()
  assert.ok(back.left > moved.left && back.left < home.left)
  g.clock += 0.3
  assert.equal(tag().left, home.left)
})

test('A fan of shots leaves the empty warning and its pointer clear beside a pilot at the ceiling', () => {
  // Bridge out, stop 20. Play the same fan from both sides of the train.
  for (const direction of [1, -1]) {
    const g = scene()
    g.show = null
    const x = (v) => (direction === 1 ? v : 512 - v)
    Object.assign(g.players[0], { x: x(29), y: 80 })
    let side
    for (let i = 0; i < 3; i++) {
      g.clock = (396 + i) / 60
      Object.assign(g.players[1], { x: x(244 + 3 * i), y: 42, dry: (4 - i) / 60 })
      g.enemy = [
        { x: x(202 - 2 * i), y: 77 - 2 * i, r: 4 },
        { x: x(235), y: 63 - 3 * i, r: 4 },
        { x: x(268 + 2 * i), y: 77 - 2 * i, r: 4 },
      ]
      const [tag] = pilotTags(g, null, null, 0, 0, true)
      assert.equal(tag.label, 'EMPTY')
      assert.ok(tag.side)
      side ??= tag.side
      assert.equal(tag.side, side)
      let pointer = false
      drawTags({
        fillRect(x, y, w, h) {
          if (x < tag.left || x >= tag.left + tag.width) pointer = true
          assert.ok(y >= 35 && y + h <= 261)
          for (const b of g.enemy)
            assert.ok(x + w <= b.x - 6 || x > b.x + 6 || y + h <= b.y - 6 || y > b.y + 6)
        },
      }, g, [tag])
      assert.ok(pointer)
    }
  }
})

test('Twin FIRE prompts stay separate when a shot traps both pilots at the upper wall', () => {
  const g = scene()
  g.job = 'queen'
  const [p, q] = g.players
  Object.assign(p, { x: 504, y: 47 })
  Object.assign(q, { x: 499, y: 50 })
  const tags = () => pilotTags(g, { calls: ['FIRE', 'FIRE'] }, null, 0, 0, true)
  tags()
  q.x = p.x
  g.enemy = [{ x: 444, y: 80, r: 5 }]
  const [a, b] = tags()
  // The exposed flank used to send P2 around the side of the helmet.
  // Both words now fit one above the other, on the safe side of the shot.
  assert.ok(a.top >= 35 && a.top + 19 <= b.top)
  for (const t of [a, b]) {
    assert.equal(t.label, 'FIRE')
    assert.ok(t.left > g.enemy[0].x + g.enemy[0].r + 3)
    assert.ok(t.left + t.width <= 510)
    assert.ok(Math.abs(t.left + (t.width >> 1) - t.x) <= 10)
  }
})
