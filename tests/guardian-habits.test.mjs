import assert from 'node:assert/strict'
import test from 'node:test'
import { habits, remember, slideProgress } from '../guardian-habits.js'
import { openBeat, strikeBeat, warnBeat } from '../guardian-steps.js'
import { api } from '../sim.js'

function sample(h, id, x, y, vx = 0, n = 30) {
  for (let i = 0; i < n; i++) remember(h, { id, x, y, vx })
}

function warning(id, history, seed = 1, duo = false, round = 3, index = 0) {
  const h = { round, duo, late: true, beatSeed: seed * 137999 }
  const e = { x: 256, y: 90, guardian: id }
  const crew = Array.from({ length: duo ? 2 : 1 }, (_, i) => ({
    id: i,
    x: duo ? (i ? 350 : 162) : 256,
    y: 234,
    vx: 0,
    ground: true,
    hp: 7,
    inv: 0,
  }))
  const g = { guardian: h, players: crew, left: 8, right: 504, enemy: [], sounds: [], rng: 43 }
  history(h)
  h.phrase = null
  openBeat(g, e, h, crew, { sound() {} }, index)
  assert.equal(g.rng, 43)
  return { g, h, s: h.phrase.slots[0] }
}

const deck = (h) => sample(h, 0, 252, 234)
const air = (h) => sample(h, 0, 252, 85)
function leader(h) {
  h.phrase = { slots: [{ pilot: 0, slide: 110, x: 224, slope: 0 }] }
  h.live = true
  h.age = 0.18
  sample(h, 0, 244, 178, 170)
}

test('The read is local to one pilot, needs sustained movement and expires', () => {
  const h = {}
  sample(h, 0, 68, 234, 164, 9)
  assert.equal(habits(h, 0), null)
  sample(h, 0, 68, 234, 164, 1)
  sample(h, 1, 437, 71, -140)
  const left = habits(h, 0)
  assert.ok(left.low && left.running && left.wall === -1 && left.drift === 1)
  assert.ok(habits(h, 1).high && habits(h, 1).wall === 1)
  air(h)
  assert.equal(h.habits[0].length, 30)
  assert.ok(!habits(h, 0).low && !habits(h, 0).running && !habits(h, 0).wall)
  assert.equal(habits({}, 0), null)
})

test('Past altitude changes the next opening at the same location with the same seed', () => {
  for (const id of ['loom', 'mint', 'bells']) {
    let matched = 0,
      normal = 0
    for (let seed = 1; seed <= 48; seed++) {
      const a = warning(id, deck, seed),
        b = warning(id, air, seed)
      if (!a.h.phrase.read) {
        normal++
        continue
      }
      assert.equal(a.h.phrase.read.reason, 'floor')
      assert.equal(b.h.phrase.read.reason, 'air')
      assert.equal(a.s.bottom, 185)
      assert.equal(b.s.top, 165)
      assert.ok(!a.s.returning && a.h.duration <= 0.7)
      matched++
    }
    assert.ok(matched > 20 && normal > 0)
    assert.deepEqual(warning(id, deck, 77).h, warning(id, deck, 77).h)
    assert.equal(warning(id, deck, 77, false, 1).h.phrase.read, null)
  }
})

test('No input, power, damage or profile information is needed to predict a path', () => {
  const h = {}
  const p = new Proxy(
    { id: 0, x: 380, y: 173, vx: 132 },
    {
      get(target, k) {
        assert.ok(Object.hasOwn(target, k), String(k))
        return target[k]
      },
    },
  )
  for (let j = 0; j < 30; j++) remember(h, p)
  assert.ok(habits(h, 0).running)
  const fallen = (h) => {
    leader(h)
    h.struck = 1
    h.banked = 5000
  }
  for (let k = 1; k <= 16; k++) {
    const a = warning('mint', leader, k),
      b = warning('mint', fallen, k)
    assert.deepEqual(a.h.phrase, b.h.phrase)
    assert.equal(a.h.delay, b.h.delay)
  }
})

test('An intercept stays fixed and fires only one shot with the sweep’s hit limit', () => {
  let count = 0
  for (let k = 1; k <= 36; k++) {
    const { g, h, s } = warning('bells', leader, k)
    if (!s.boltY) continue
    const old = structuredClone(s)
    const [p] = g.players
    p.x = 10
    air(h)
    h.age = s.boltTime - 0.02
    warnBeat(g, h, api)
    assert.equal(g.enemy.length, 0)
    h.age += 0.021
    warnBeat(g, h, api)
    warnBeat(g, h, api)
    assert.ok(old.boltTime >= 0.6 && h.delay >= 1.03)
    assert.equal(g.enemy.length, 1)
    assert.equal(g.enemy[0].beat, h.phrase.key)
    assert.equal(g.enemy[0].x, old.boltX)
    assert.deepEqual(s, { ...old, fired: 1 })
    count++
  }
  assert.ok(count > 10)
})

test('The pause precedes motion. The return and release chime follow the displayed clock', () => {
  const modes = new Set()
  for (let k = 1; k <= 96; k++) {
    const { g, h, s } = warning('mint', leader, k)
    const { short, rest } = h.phrase
    const start = s.x
    const notes = []
    const effects = { sound: (g, name) => notes.push(name) }
    if (short) {
      assert.equal(rest, 0)
      assert.equal(Math.abs(s.slide), 64)
      modes.add('short')
    } else if (!rest) modes.add('normal')
    else {
      modes.add('pause')
      h.live = true
      for (const t of [0, rest * 0.9]) {
        h.progress = t / h.duration
        strikeBeat(g, h, [], effects)
        assert.equal(slideProgress(h), 0)
        assert.equal(s.x, start)
      }
      assert.equal(notes.length, 0)
      h.progress = (rest + (h.duration - rest) * 0.5) / h.duration
      strikeBeat(g, h, [], effects)
      if (s.returning) {
        modes.add('return')
        assert.ok(Math.abs(s.x - start - s.slide) < 1e-7)
      }
      h.progress = 1
      strikeBeat(g, h, [], effects)
      assert.equal(s.x, s.returning ? start : start + s.slide)
      assert.deepEqual(notes, ['ratchet'])
    }
  }
  assert.equal(modes.size, 4)
})

test('Both pilots keep separate records. The solo pauses and intercepts never appear on a team', () => {
  const team = (h) => {
    deck(h)
    sample(h, 1, 250, 74)
  }
  const seen = new Set()
  for (let k = 1; k <= 40; k++)
    for (const index of [0, 3]) {
      const { h } = warning('bells', team, k, true, 3, index)
      const { read, slots, rest, short } = h.phrase
      assert.ok(!rest && !short && slots.length === 2 && slots.every((s) => !s.boltY))
      if (read) {
        seen.add(read.pilot)
        const own = slots.find((s) => s.pilot === read.pilot)
        assert.equal(read.reason, read.pilot ? 'air' : 'floor')
        assert.equal(own.bottom, read.pilot ? 244 : 185)
      }
    }
  assert.equal(seen.size, 2)
})
