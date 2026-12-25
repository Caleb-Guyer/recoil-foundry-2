import test from 'node:test'
import assert from 'node:assert/strict'
import { nightAct, drawNightAct } from '../nightfall.js'
import { start, stage } from '../run.js'
import { blank, fresh } from '../catalog.js'
import { step } from '../sim.js'

function play(phase, duo = false) {
  const s = { t: 0, phase, duo }
  const p = { hp: 7, x: 125, y: 230, id: 0 },
    q = { hp: 7, x: 162, y: 230, id: 1 }
  const g = { players: duo ? [p, q] : [p] },
    hits = []
  const numbers = (...xs) => assert.ok(xs.every(Number.isFinite))
  const effects = {
    hurt(g, p, x) {
      numbers(x)
      hits.push(p.id)
    },
    sound() {},
    impact: (_g, n) => numbers(n),
    ring: (_g, x, y, r) => numbers(x, y, r),
    burst: (_g, x, y, col, n) => numbers(x, y, n),
  }
  const c = { fillRect: numbers }
  let frame = 0
  function run(n = 1) {
    let escaped = false
    for (let i = 0; i < n; i++) {
      s.t = ++frame / 60
      escaped = nightAct(g, s, effects)
      assert.ok(s.progress >= 0 && s.progress <= 1)
      assert.equal(s.hint, s.hint.toUpperCase())
      assert.ok(s.hint.length <= 31)
      if (phase === 3) assert.ok(s.remaining >= 0 && s.remaining <= 7)
    }
    drawNightAct(c, g, s)
    return escaped
  }
  return { s, g, p, q, run, hits, c }
}

test('Each phase shows its warning before its first contact and locks in world coordinates', () => {
  for (const [i, frame] of [44, 50, 52, 44].entries()) {
    for (const dodge of [false, true]) {
      const { s, p, hits, run } = play(i)
      run(20)
      const points = structuredClone(s.marks)
      if (dodge) p.x = 398
      run(frame - 21)
      assert.equal(hits.length, 0)
      assert.deepEqual(points, s.marks)
      run()
      assert.deepEqual(hits, dodge ? [] : [0])
    }
  }
})
test('Afterimages replay a moving pilot in order and leave an open retreat', () => {
  const { s, p, hits, run } = play(0)
  for (let j = 0; j < 4; j++) {
    p.x = 50 + j * 55
    run(6)
  }
  assert.deepEqual(
    s.marks.map((m) => m.x),
    [50, 105, 160, 215],
  )
  assert.deepEqual(
    s.marks.map((m) => m.at),
    [44, 50, 56, 62],
  )
  p.x = 290
  run(43)
  assert.deepEqual(hits, [])
})
test('Both engraved borders of a star knife correspond to the drawn damage strip', () => {
  for (const side of [-1, 1])
    for (const delta of [0, 1]) {
      const { s, p, hits, run } = play(1)
      run(49)
      p.x += side * (s.marks[0].width + delta)
      run()
      assert.equal(hits.length, delta === 0 ? 1 : 0)
    }
})
test('Once the curse breaks it cannot relink before the next attack. Either knockout cancels it', () => {
  for (const action of ['together', 'split', 'P1 down', 'P2 down']) {
    const { s, p, q, hits, run } = play(2, true)
    run()
    assert.ok(s.bound)
    p.x = 320
    q.x = 331
    if (action === 'split') q.x = 430
    if (action === 'P1 down') p.hp = 0
    if (action === 'P2 down') q.hp = 0
    run()
    assert.equal(s.bound, action === 'together')
    q.x = 331
    run(50)
    assert.deepEqual(hits, action === 'together' ? [0, 1] : [])
  }
})
test('A spread pair can dodge both locked eclipses with no player-specific immunity', () => {
  const { s, p, q, hits, run } = play(2, true)
  q.x = 389
  run()
  assert.ok(!s.bound)
  assert.equal(s.marks.length, 2)
  p.x = 227
  q.x = 290
  run(60)
  assert.deepEqual(hits, [])
})
test('Celestial clock survives a complete seven seconds, draws finite geometry and uses six beats', () => {
  for (const duo of [true, false]) {
    const { s, g, c, run } = play(3, duo)
    const beats = []
    for (let i = 1; i <= 420; i++) {
      assert.equal(run(), i === 420)
      if (s.age === 1) beats.push(s.kind)
      if (i % 48 === 1) {
        const before = JSON.stringify({ g, s })
        drawNightAct(c, g, s)
        assert.equal(JSON.stringify({ g, s }), before)
      }
    }
    assert.deepEqual(beats, ['echo', 'blades', 'moon', 'echo', 'blades', 'dawn'])
    assert.equal(s.remaining, 0)
    assert.equal(s.progress, 1)
    assert.deepEqual(s.marks, [])
  }
})
test('A single heart is enough for a clean Midnight escape on foot, solo or in co-op', () => {
  for (const count of [1, 2])
    for (const dodge of [false, true]) {
      const g = start(45882, Array(count).fill('rivet'), fresh())
      g.level = 23
      stage(g, { scene: 10, job: 'ghost', mod: 'normal' })
      g.foes[0].hp = 0
      g.drops = []
      for (const p of g.players) {
        p.x = p.id ? 460 : 52
        p.y = 234
        p.hp = 1
      }
      // Move into the open lane and back on successive warnings, with the two
      // players in opposite halves. No damage or invulnerability overrides.
      for (let i = 0; i < 600 && g.mode === 'play'; i++) {
        const t = Math.round((g.finale?.t || 0) * 60)
        const frame = t % 70,
          direction = Math.floor(t / 70) % 2 ? -1 : 1
        step(
          g,
          g.players.map((p) => ({
            ...blank(),
            move: dodge && frame >= 4 && frame < 41 ? (p.id ? -direction : direction) : 0,
          })),
        )
      }
      assert.equal(g.mode, dodge ? 'win' : 'dead')
      if (dodge) {
        assert.equal(g.hitsTaken, 0)
        assert.ok(g.finale.escaped)
        assert.equal(g.profile.nightWins, 1)
      } else assert.equal(g.profile.nightWins, 0)
    }
})
