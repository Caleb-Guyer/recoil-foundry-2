import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank } from '../catalog.js'
import { addFoe, start, choose, complete } from '../run.js'
import { api, step, validMark } from '../sim.js'
import { startGuardian, stepGuardian } from '../guardians.js'
import { resolveBullet } from '../pressure.js'
import { beats, direction, opening, openBeat, strikeBeat, warnBeat } from '../guardian-steps.js'

const ids = ['loom', 'bells', 'mint']
function arena(id = 'loom', duo = true, late = false) {
  const g = start(42 + ids.indexOf(id), duo ? ['rivet', 'scatter'] : ['rivet'], fresh())
  g.sidingPass = id
  complete(g)
  choose(g, 0, true)
  if (late) g.level = 12
  g.done = g.total
  const e = startGuardian(g, api, addFoe)
  return { g, e, h: g.guardian }
}
test('Boss health and gate count are independent of the number of answers', () => {
  for (const id of ids)
    for (const duo of [false, true])
      for (const late of [false, true]) {
        const { g, e, h } = arena(id, duo, late)
        assert.equal(e.max, Math.round((925 + g.level * 22) * (duo ? 1.53 : 1)))
        assert.equal(h.cuts.length, late ? 5 : 4)
        const n = beats(h)
        assert.ok(duo ? n > 0 : n === Number(late))
        h.round = 2
        assert.ok(beats(h) > n)
        h.round = 5
        assert.equal(beats(h), 0)
      }
})

test('Slots lock on warning, stay separated, fit the car and allow a single held jump', () => {
  let moving = 0,
    turns = 0
  for (const id of ids)
    for (const duo of [false, true])
      for (const late of [false, true]) {
        const { g, h, e } = arena(id, duo, late)
        const rng = g.rng
        for (let k = 0; k < 48; k++) {
          h.round = k % h.cuts.length
          h.encore = h.round === 4
          for (const p of g.players) {
            p.x = [8, 504, 256, 8 + ((41 * k + 179 * p.id) % 497)][k % 4]
            p.y = k % 2 ? 32 : 234
            p.vx = ((k * 163 + 550 * p.id) % 1100) - 550
            p.ground = p.y === 234
            p.inv = 100
          }
          for (let i = 0; i < beats(h); i++) {
            openBeat(g, e, h, g.players, api, i)
            const { slots, heavy } = h.phrase
            assert.ok(h.delay >= (heavy ? 1.24 : 1))
            assert.ok(!h.counter && !h.live && !h.wind)
            assert.equal(slots.length, g.players.length)
            assert.equal(h.hint.includes('2 HP'), heavy)
            if (id === 'bells' && duo) {
              const high = slots.filter((s) => s.bottom < 244).length
              if (h.unison && (i === 1 || i === 2)) assert.equal(high, i === 1 ? 0 : 2)
              else assert.equal(high, 1)
            }
            for (const s of slots) {
              if (s.bolts) {
                moving++
                assert.ok(s.boltTime >= 0.59 && s.boltTime + (s.bolts - 1) * 0.14 <= h.delay)
              }
              if (s.returning) turns++
              if (s.bottom < 244) assert.ok(!s.returning && h.duration <= 0.7)
            }
            const locked = structuredClone(slots)
            for (const p of g.players) p.x = 512 - p.x
            stepGuardian(g, e, g.players, api)
            assert.deepEqual(slots, locked)
            for (let v = 0; v <= 20; v++) {
              h.progress = v / 20
              strikeBeat(g, h, g.players, api)
              if (duo) assert.ok(slots[1].x - slots[0].x >= 2 * slots[0].half + 13.99)
              for (const s of slots) {
                const y = s.bottom === 244 ? 234 : 159
                const x = s.x + s.slope * (y - 160)
                assert.ok(x >= g.left && x <= g.right)
                assert.equal(direction(s, { x, y }), 'CLEAR')
                assert.equal(direction(s, { x: x - s.half - 1, y }), 'GO RIGHT')
                assert.equal(direction(s, { x: x + s.half + 1, y }), 'GO LEFT')
              }
            }
            for (const s of slots) assert.equal(s.x, s.start + (s.returning ? 0 : s.slide))
          }
        }
        assert.equal(g.rng, rng)
      }
  assert.ok(moving > 1000 && turns > 100)
})

test('Pilots crossing in flight can continue across, with a longer tell to brake when necessary', () => {
  const { g, e, h } = arena()
  h.round = 2
  h.beatSeed = 4433
  const [left, right] = g.players
  Object.assign(left, { x: 245, y: 34, vx: 400, ground: false })
  Object.assign(right, { x: 253, y: 34, vx: -400, ground: false })
  openBeat(g, e, h, g.players, api)
  assert.ok(opening(g, left).x > opening(g, right).x)
  Object.assign(left, { x: 320, vx: 540 })
  Object.assign(right, { x: 260, vx: -540 })
  openBeat(g, e, h, g.players, api)
  assert.ok(h.delay > 1.5)
})

test('One miss per pilot across the entire marked volley and sweep, even after immunity ends', () => {
  for (const index of [0, 1, 2, 3]) {
    const { g, e, h } = arena('mint')
    h.round = 3
    const [p, q] = g.players
    openBeat(g, e, h, g.players, api, index)
    const loss = h.phrase.heavy ? 2 : 1
    h.age = h.delay
    warnBeat(g, h, api)
    warnBeat(g, h, api)
    assert.equal(g.enemy.length, 4)
    const [b, , next, stale] = g.enemy
    Object.assign(p, { x: b.x, y: b.y, inv: 0 })
    q.inv = 0
    resolveBullet(g, b, [p], api)
    assert.equal(p.hp, 7 - loss)
    p.inv = 0
    resolveBullet(g, next, [p], api)
    assert.ok(!next.remove)
    Object.assign(p, { x: 8, y: 234 })
    Object.assign(q, { x: 504, y: 234 })
    h.age = h.delay - api.dt / 2
    stepGuardian(g, e, g.players, api)
    assert.ok(h.live)
    strikeBeat(g, h, g.players, api)
    assert.equal(p.hp, 7 - loss)
    assert.equal(q.hp, 7 - loss)
    assert.equal(h.struck, 3)
    q.inv = 0
    Object.assign(q, { x: next.x, y: next.y })
    resolveBullet(g, next, [q], api)
    assert.equal(q.hp, 7 - loss)
    openBeat(g, e, h, g.players, api, (index + 1) % 4)
    Object.assign(q, { x: stale.x, y: stale.y })
    resolveBullet(g, stale, [q], api)
    assert.ok(stale.remove)
    assert.equal(q.hp, 7 - loss)
  }
})

test('Revival never takes back an opening that became shared during the warning', () => {
  const { g, e, h } = arena('mint')
  h.round = 2
  const [p, q] = g.players
  openBeat(g, e, h, g.players, api)
  const theirs = opening(g, q)
  Object.assign(p, { x: theirs.x, y: 234, inv: 0 })
  assert.notEqual(opening(g, p), theirs)
  q.hp = 0
  stepGuardian(g, e, [p], api)
  assert.equal(opening(g, p), theirs)
  Object.assign(q, { hp: 2, x: p.x, y: p.y })
  stepGuardian(g, e, [p, q], api)
  assert.equal(opening(g, p), theirs)
  assert.equal(opening(g, q), theirs)
  strikeBeat(g, h, [p, q], api)
  assert.equal(p.hp, 7)
  q.hp = 0
  openBeat(g, e, h, [p], api, 1)
  q.hp = 2
  assert.equal(opening(g, p), opening(g, q))
  openBeat(g, e, h, g.players, api, 2)
  assert.notEqual(opening(g, p), opening(g, q))
})

test('A volley can be parried and a moving opening leaves dash, invulnerability and shields intact', () => {
  const { g, e, h } = arena('bells')
  const [p, q] = g.players
  h.round = 2
  openBeat(g, e, h, g.players, api)
  e.mark = 1
  assert.ok(!validMark(g, e))
  h.age = h.delay
  warnBeat(g, h, api)
  const b = g.enemy[0]
  Object.assign(p, { x: b.x, y: b.y + 19, inv: 0, ground: false })
  step(g, [{ ...blank(), kick: true, angle: Math.PI / 2 }])
  assert.ok(b.remove)
  assert.equal(p.springs, 1)
  assert.equal(p.hp, 7)
  assert.equal(h.struck, 0)
  p.dash = 0.1
  p.inv = 0
  q.inv = 0.1
  p.x = q.x = 8
  strikeBeat(g, h, [p, q], api)
  assert.equal(h.struck, 0)
  g.m.shield = 1
  p.dash = 0
  strikeBeat(g, h, [p, q], api)
  assert.ok(p.shield)
  assert.equal(p.hp, 7)
  assert.equal(h.struck, 1)
})

test('A simultaneous counter consumes one spring. An aimed second dash still works', () => {
  for (const aimed of [false, true]) {
    const { g, e, h } = arena()
    for (let i = 0; i < 160 && !h.counter; i++) step(g, [])
    assert.ok(h.counter)
    for (const p of g.players)
      Object.assign(p, { x: e.x + 38, y: e.y, ground: false, vx: 0, vy: 0 })
    step(g, [
      { ...blank(), kick: true },
      { ...blank(), kick: true, angle: aimed ? 0 : null },
    ])
    assert.equal(h.round, 1)
    assert.equal(g.players[0].springs, 1)
    assert.equal(g.players[1].springs, aimed ? 1 : 2)
  }
})
