import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh } from '../catalog.js'
import { start, complete, choose, addFoe } from '../run.js'
import { api, step } from '../sim.js'
import { startGuardian, stepGuardian } from '../guardians.js'
import { openSpecial } from '../guardian-specials.js'
import { direction, opening } from '../guardian-steps.js'
import { guardianField } from '../guardian-art.js'

function fight(id, duo = false, difficulty = 0, round = 1) {
  const g = start(122334, duo ? ['rivet', 'scatter'] : ['rivet'], fresh(), false, true, {
    difficulty,
  })
  g.sidingPass = id
  complete(g)
  choose(g, 0, true)
  g.done = g.total
  const e = startGuardian(g, api, addFoe),
    h = g.guardian
  const [p, mate] = g.players
  Object.assign(p, { x: 137, y: 234, vx: 0, vy: 0, ground: true, inv: 0 })
  if (mate) Object.assign(mate, { x: 328, y: 234, vx: 0, vy: 0, ground: true, inv: 0 })
  Object.assign(e, { x: 393, y: 91 })
  if (round != null) {
    h.round = round
    openSpecial(g, e, h, g.players, api, 0, 1)
  }
  return { g, e, h, p, mate, q: h.phrase, tick: () => stepGuardian(g, e, g.players, api) }
}

test('Easy follows each guardian attack with its own mechanic, with no numbered gaps', () => {
  for (const id of ['loom', 'bells', 'mint']) {
    const { g, e, h } = fight(id, true, 0, null)
    for (const p of g.players) p.inv = 120
    api.damage(g, e, e.max * 4, g.players[0], 'shot')
    const seen = new Set()
    for (let f = 0; f < 3000 && !h.defeated; f++) {
      step(g, [])
      if (h.phrase) {
        seen.add(h.phrase.key)
        assert.equal(h.phrase.signature, id)
        assert.equal(h.phrase.slots.length, 0)
        assert.ok(!h.phrase.heavy && !h.counter && h.delay >= 1.6)
      }
    }
    assert.ok(h.defeated)
    assert.equal(seen.size, 4)
  }
})

test('Every difficulty reaches the signature moves, takes turns in co-op and limits consecutive sweeps', () => {
  for (const difficulty of [0, 1, 2, 3])
    for (const id of ['loom', 'bells', 'mint']) {
      const { g, e, h } = fight(id, true, difficulty, null)
      const seen = new Set()
      let prior,
        chain = 0
      for (const p of g.players) p.inv = 150
      api.damage(g, e, e.max * 4, g.players[0], 'shot')
      for (let f = 0; f < 4800 && !h.defeated; f++) {
        step(g, [])
        if (!h.phrase) chain = 0
        if (h.phrase === prior) continue
        prior = h.phrase
        if (!h.phrase) continue
        if (h.phrase.signature) {
          assert.equal(h.phrase.signature, id)
          seen.add(h.lastSpecialPilot)
          chain = 0
        } else assert.ok(++chain <= 2)
      }
      assert.ok(h.defeated)
      assert.equal(seen.size, 2)
    }
})

test('Ripper lets a stock auto-aimed shot cut the knot and carry on to the boss', () => {
  const { g, e, h, p, q } = fight('loom')
  assert.equal(direction(opening(g, p), p), 'FIRE')
  const start = e.hp
  for (let f = 0; f < 60 && !q.returned; f++) step(g, [{ ...blank(), fire: true }])
  assert.ok(q.returned && h.live)
  assert.ok(g.shots.some((b) => b.main && !b.remove))
  for (let f = 0; f < 60 && h.phrase === q; f++) step(g, [])
  assert.ok(start - e.hp > 78)
  assert.equal(p.hp, p.max)
})

test('A travelling pulse can be jumped or returned by a real kick', () => {
  for (const kick of [false, true]) {
    const { g, e, h, p, q } = fight('bells')
    let responded = false
    for (let f = 0; f < 280 && h.phrase === q; f++) {
      const call = direction(opening(g, p), p)
      const u = blank()
      if (!responded && call === (kick ? 'KICK' : 'JUMP')) {
        if (kick) u.kick = true
        else u.jump = true
        responded = true
      }
      u.hold = true
      step(g, [u])
      if (q.returned) assert.ok(Number.isFinite(q.x + q.y))
    }
    assert.ok(responded)
    assert.equal(!!q.returned, kick)
    assert.equal(e.max - e.hp, kick ? 78 : 0)
    assert.equal(p.hp, p.max)
    assert.equal(p.springs, kick ? 1 : 2)
  }
})

test('Midas pays one shared steal and removes its blast immediately, even with overlapping pilots', () => {
  const { g, h, e, p, mate, q, tick } = fight('mint', true)
  const before = g.scrap,
    reward = g.mod === 'jackpot' ? 6 : 3
  p.x = mate.x = q.x
  tick()
  assert.equal(g.scrap, before + reward)
  assert.ok(q.returned)
  for (let f = 0; f < 60 && h.phrase === q; f++) tick()
  assert.equal(g.scrap, before + reward)
  assert.equal(e.max - e.hp, 78)
  assert.deepEqual([p.hp, mate.hp], [p.max, mate.max])
})

test('The lethal silk, bell and coin boundaries match the warning and hit at most once', () => {
  for (const id of ['loom', 'bells', 'mint']) {
    const { p, mate, h, q, tick } = fight(id, true)
    if (id === 'mint') {
      p.x = q.x + q.r - 1
      mate.x = q.x + q.r + 1
      p.y = mate.y = q.y
    } else {
      p.y = q.edge + 1
      mate.y = q.edge - 1
      p.x = mate.x = 190
    }
    for (let f = 0; f < 280 && h.phrase === q; f++) {
      if (!h.live) assert.equal(p.hp, p.max)
      p.inv = 0
      tick()
      if (p.hp < p.max) assert.equal(h.struck, 1)
    }
    assert.equal(p.hp, p.max - 1, id)
    assert.equal(mate.hp, mate.max, id)
  }
})

test('Dead Ringer gives a full warning before its higher difficulty echo, with shared damage protection', () => {
  const { g, e, h, p, tick } = fight('bells', false, 2, 3)
  openSpecial(g, e, h, [p], api, 1, 5)
  const ring = h.phrase
  assert.ok(ring.echo)
  const dir = ring.dir
  for (let f = 0; f < 260 && ring.echo; f++) tick()
  assert.equal(e.mode, 'wind')
  assert.equal(ring.dir, -dir)
  assert.ok(!h.live && !ring.low && h.delay >= 1 && !h.wind)
  assert.equal(p.hp, p.max - 2)
  Object.assign(p, { inv: 0, y: 100 })
  for (let f = 0; f < 260 && h.phrase === ring; f++) tick()
  assert.equal(p.hp, p.max - 2)
})

test('A kick pays for both pilots and stops the second toll', () => {
  const { g, e, h, p, mate } = fight('bells', true, 2, 3)
  const q = h.phrase
  assert.ok(q.echo)
  let attacks = 0
  for (let f = 0; f < 340 && h.phrase === q; f++) {
    const wasLive = h.live
    const u = g.players.map((player) => ({
      ...blank(),
      kick: direction(opening(g, player), player) === 'KICK',
    }))
    step(g, u)
    if (h.live && !wasLive) attacks++
  }
  assert.equal(attacks, 1)
  assert.ok(q.returned)
  assert.equal(e.max - e.hp, 78)
  assert.deepEqual([p.hp, mate.hp], [p.max, mate.max])
})

test('Signature art stays finite from windup to impact for all three guardians', () => {
  for (const id of ['loom', 'bells', 'mint']) {
    const { g, h, q, tick } = fight(id, false, 2, 2)
    for (let f = 0; f < 240 && h.phrase === q; f++) {
      if (f % 5 === 0) {
        let drawn = 0
        const c = {
          save() {},
          beginPath() {},
          rect() {},
          clip() {},
          restore() {},
          fillRect(x, y, w, height) {
            assert.ok(Number.isFinite(x + y + w + height))
            drawn++
          },
        }
        guardianField(c, g, f / 60)
        assert.ok(drawn > 0)
      }
      tick()
    }
  }
})
