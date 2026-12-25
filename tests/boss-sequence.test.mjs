import test from 'node:test'
import assert from 'node:assert/strict'
import { allBosses, loopBosses, midbosses } from '../catalog.js'
import { guardianNames } from '../guardians.js'
import { bossSequence } from '../boss-sequence.js'
import { drawTurns, drawFalls } from '../encounter-art.js'

function scene(id) {
  const e = { uid: 1, kind: id, x: 327, y: 141, phase: 0, boss: true, hp: 100, max: 100 }
  const g = { clock: 0, level: 6, loop: 0, job: id, players: [{ x: 80, hp: 1 }], foes: [e] }
  if (guardianNames[id]) {
    g.job = 'locks'
    e.guardian = id
    g.siding = { id }
    g.guardian = { round: 0, cuts: [0.2, 0.4, 0.6, 0.8], banked: 1000 }
  } else if (loopBosses.includes(id)) {
    g.loop = 1
    g[id === 'conductor' ? 'conductor' : 'loopBoss'] = { phase: 0, seals: 6 }
  } else if (!midbosses.includes(id)) g.finale = { phase: 0 }
  if (id === 'twins') g.foes.push({ ...e, uid: 2, x: 400 })
  return g
}

// Record the real drawing instructions without a DOM or a pixel backend.
function capture(g, state, quiet = false) {
  const calls = [],
    stack = []
  const c = {
    globalAlpha: 1,
    save() {
      stack.push(this.globalAlpha)
    },
    restore() {
      this.globalAlpha = stack.pop()
    },
    beginPath() {},
    clip() {},
  }
  for (const op of ['fillRect', 'rect', 'translate', 'scale', 'rotate'])
    c[op] = (...args) => {
      assert.ok(args.every(Number.isFinite))
      calls.push([op, ...args, c.fillStyle, c.globalAlpha])
    }
  const machine = (ctx, scene, b) => {
    assert.equal(b.warn, 0)
    assert.equal(b.mark, 0)
    assert.equal(b.mode, 'idle')
    calls.push(['sprite', b.x, b.y, c.globalAlpha])
  }
  const snapshot = structuredClone(g)
  if (!quiet) drawTurns(c, g, state, g.foes)
  drawFalls(c, g, state, g.foes, machine, [], quiet)
  assert.equal(c.globalAlpha, 1)
  assert.equal(stack.length, 0)
  assert.deepEqual(g, snapshot)
  return calls
}

test('All bosses have distinct phase choreography and a clean, finite defeat', () => {
  const ids = [...allBosses, ...Object.keys(guardianNames)]
  const first = new Set(),
    second = new Set(),
    ends = new Set()
  for (const id of ids) {
    const track = bossSequence(),
      g = scene(id)
    const state = track(g)
    assert.equal(state.id, id)
    assert.equal(state.progress, 0)
    assert.deepEqual(capture(g, state), [])
    for (const n of [1, 2]) {
      g.clock = 10 * n
      if (g.guardian) g.guardian.round = n + 1
      else if (g.loop)
        Object.assign(g.loopBoss || g.conductor, { phase: 1, seals: n === 1 ? 3 : 1 })
      else if (g.finale) g.foes[0][id === 'boss' ? 'brakes' : 'phase'] = n
      else g.show = { index: n === 1 ? 0 : 2, count: 6 }
      assert.equal(track(g).phase, n, id)
      const at = state.shiftAt
      g.clock += 0.3
      const snapshot = structuredClone(track(g))
      assert.equal(snapshot.shiftAt, at)
      const moves = capture(g, snapshot)
      assert.ok(moves.length, id)
      const key = JSON.stringify(moves)
      if (n === 2) assert.ok(!first.has(key), id)
      ;(n === 1 ? first : second).add(key)
      g.clock += 0.4
      assert.deepEqual(capture(g, track(g)), [])
    }
    for (const e of g.foes) e.hp = 0
    if (g.finale) g.wreckAt = g.clock
    else g.finish = 1.04
    assert.equal(track(g).endAt, g.clock)
    g.clock += 0.32
    const fall = capture(g, track(g))
    assert.ok(fall.length, id)
    ends.add(JSON.stringify(fall))
    const still = capture(g, state, true)
    assert.equal(still.length, g.foes.length)
    assert.ok(still.every(([tag, x, y, alpha]) => tag === 'sprite' && alpha > 0 && alpha < 1))
    g.clock += 0.6
    assert.deepEqual(capture(g, track(g)), [])
  }
  for (const rows of [first, second, ends]) assert.equal(rows.size, ids.length)
})

test('One wreck per brother and only the second death ends the score', () => {
  for (const i of [0, 1]) {
    const g = scene('twins'),
      track = bossSequence(),
      state = track(g)
    g.clock = 4
    g.foes[i].hp = 0
    assert.equal(track(g).phase, 1)
    assert.equal(state.endAt, null)
    assert.equal(state.progress >= 0.5, true)
    g.clock = 9
    g.foes[1 - i].hp = 0
    assert.equal(track(g).endAt, 9)
    assert.equal(state.falls[g.foes[i].uid], 4)
    assert.equal(state.falls[g.foes[1 - i].uid], 9)
    g.clock += 0.5
    assert.equal(track(g).endAt, 9)
    assert.equal(state.progress, 1)
  }
})

test('Stored damage cannot skip the arrangement, repeated paints do not replay a cue and retries reset it', () => {
  const track = bossSequence(),
    g = scene('baron')
  g.foes[0].stored = 1e5
  const live = track(g)
  assert.equal(live.progress, 0)
  g.clock = 18
  assert.ok(track(g).progress >= 0.25)
  g.show = { index: 0, count: 6 }
  assert.equal(track(g).phase, 1)
  const peak = live.progress
  g.show = null
  g.clock = 19
  assert.equal(track(g).progress, peak)
  assert.equal(track(g).shiftAt, 18)
  g.clock = 0
  assert.equal(track(g).progress, 0)
  assert.notEqual(track(g), live)
  assert.equal(track({ job: 'locks' }), null)
  assert.equal(track(null), null)
})

test('Both Main Line heart forms reach the final arrangement before escape', () => {
  for (const id of ['boss', 'ghost']) {
    const track = bossSequence(),
      g = scene(id)
    const state = track(g)
    g.foes[0].heart = {}
    assert.equal(track(g).phase, 3)
    assert.ok(state.progress >= 0.95)
    assert.equal(state.endAt, null)
    g.foes[0].hp = 0
    g.wreckAt = 7
    g.clock = 7.1
    assert.equal(track(g).endAt, 7)
    assert.equal(state.falls[1], 7)
  }
})
