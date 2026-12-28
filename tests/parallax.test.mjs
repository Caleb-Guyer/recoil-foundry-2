import test from 'node:test'
import assert from 'node:assert/strict'
import { parallax, drawParallax } from '../parallax.js'
import { start, stage, addFoe } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { move, step, api } from '../sim.js'
import { observe } from '../read.js'

function arena(count, totalLegs = 24) {
  const g = start(84302, Array(count).fill('rivet'), fresh(), false, false, { totalLegs })
  g.level = totalLegs - 1
  stage(g, { scene: 10, job: 'ghost', mod: 'normal' })
  g.left = 8
  g.right = 504
  return g
}
function field(phase, count = 1, totalLegs = 24) {
  const g = arena(count, totalLegs)
  const e = g.foes[0],
    lamps = []
  e.phase = phase
  e.shroud = true
  for (let i = 0; i <= phase; i++) {
    const f = addFoe(g, 'coil', 82 + (342 * i) / phase, i % 2 ? 84 : 185)
    f.lamp = true
    f.id = i
    lamps.push(f)
  }
  const hits = []
  const log = {
    ...api,
    hurt(g, p, x, n) {
      hits.push({ frame: e.prism.frame + 1, who: p.id, n })
    },
  }
  const wait = (n) => {
    for (let i = 0; i < n; i++) parallax(g, e, log)
  }
  return { g, e, p: g.players[0], q: g.players[1], lamps, hits, wait }
}
test('Both parallax movements telegraph and resolve every pulse even after instant lamp kills', () => {
  for (const phase of [1, 2]) {
    const { g, e, p, lamps, hits, wait } = field(phase)
    const attacks = phase === 1 ? [65, 145, 225] : [62, 137, 212, 287]
    const length = phase === 1 ? 240 : 300
    // In red glass above the highest opening.
    p.y = 48
    for (const lamp of lamps) lamp.hp = 0
    const initial = e.hp,
      rng = g.rng
    wait(length - 1)
    assert.equal(e.prism.done, false)
    assert.deepEqual(
      hits,
      attacks.map((frame) => ({ frame, who: 0, n: 2 })),
    )
    wait(1)
    assert.ok(e.prism.done)
    const final = structuredClone(e.prism)
    wait(65)
    assert.deepEqual(e.prism, final)
    assert.equal(e.hp, initial)
    assert.equal(g.rng, rng)
  }
})
test('Extinguished lamps leave afterglows at their last positions and widen existing seams', () => {
  const { g, e, lamps, wait } = field(2)
  lamps[1].x += 24
  wait(1)
  const size = e.prism.gems[0].w
  const x = lamps[1].x
  lamps[1].hp = 0
  g.foes = g.foes.filter((f) => f.hp > 0)
  wait(5)
  assert.ok(e.prism.gems.every((m) => m.w > size))
  assert.deepEqual(e.prism.nodes[1], { x, y: 84, lit: false })
  assert.equal(e.prism.nodes.filter((m) => m.lit).length, 2)
})
test('A pair sharing a gem overloads it, but a KO immediately gives the survivor the shelter', () => {
  for (const down of [false, true]) {
    const { e, p, q, hits, wait } = field(1, 2)
    p.x = 101
    q.x = 107
    wait(64)
    assert.equal(e.prism.clash, 0)
    assert.ok(e.prism.hint.includes('OVERLOAD'))
    if (down) q.hp = 0
    wait(1)
    assert.deepEqual(
      hits.map((h) => h.who),
      down ? [] : [0, 1],
    )
  }
})
test('Different heights count as separate shelters, including the last pixel of each facet', () => {
  for (const dx of [0, 1]) {
    const { e, p, q, hits, wait } = field(2, 2)
    wait(1)
    const [low, high] = [e.prism.gems[0], e.prism.gems[4]]
    p.x = low.x + low.w + dx
    p.y = low.y
    q.x = high.x
    q.y = high.y + high.h + dx
    wait(61)
    assert.deepEqual(
      hits.map((h) => h.who),
      dx ? [0, 1] : [],
    )
  }
})
test('There is no camping spot on the deck even at maximum seam width', () => {
  for (const phase of [1, 2]) {
    const { e, lamps, wait } = field(phase)
    for (const l of lamps) l.hp = 0
    const safe = new Set(Array.from({ length: 497 }, (_, i) => i + 8))
    while (!e.prism?.done) {
      wait(1)
      if (e.prism.age !== 1) continue
      for (const x of safe) {
        const clear = e.prism.gems.some(
          (m) => Math.abs(x - m.x) / m.w + Math.abs(234 - m.y) / m.h <= 1,
        )
        if (!clear) safe.delete(x)
      }
    }
    assert.equal(safe.size, 0)
  }
})
test('First shields, Easy Express and Normal solo allow walking after a quarter second reaction', () => {
  for (const [totalLegs, phase, difficulty, crews] of [
    [10, 1, 2, [1, 2]],
    [10, 1, 1, [1, 2]],
    [10, 2, 0, [1, 2]],
    [10, 2, 1, [1]],
    [24, 1, 2, [1, 2]],
  ])
    for (const count of crews) {
      const { e, g } = field(phase, count, totalLegs)
      g.difficulty = difficulty
      for (const p of g.players) p.hp = 1
      for (let n = 0; n < 400 && !e.prism?.done; n++) {
        const s = e.prism
        for (const p of g.players) {
          const i = p.id === 0 ? 0 : phase === 2 && s?.beat === 2 ? 2 : 1
          const goal = s?.gems[i].x ?? p.x
          const dx = goal - p.x - 0.043 * p.vx
          const axis = !s || s.age < 15 || Math.abs(dx) < 5 ? 0 : Math.sign(dx)
          move(g, p, { ...blank(), move: axis })
        }
        parallax(g, e, api)
        assert.equal(e.prism.air, false)
      }
      assert.ok(e.prism.done)
      assert.equal(g.hitsTaken, 0)
      assert.ok(g.players.every((p) => p.hp === 1 && p.y === 234 && p.shots === 0))
    }
})
test('Main Line removes every deck shelter on beats two and four, even with all lamps broken', () => {
  for (const destroyed of [false, true]) {
    const { e, p, q, hits, lamps, wait } = field(2, 2)
    if (destroyed) for (const lamp of lamps) lamp.hp = 0
    for (let beat = 0; beat < 4; beat++) {
      wait(1)
      const { air, hint, gems } = e.prism
      assert.equal(air, beat % 2 === 1)
      assert.equal(hint.includes('JUMP'), air)
      assert.equal(
        gems.every((m) => m.y + m.h < 234),
        air,
      )
      // Standing directly below two different gems still fails an air pulse.
      p.x = gems[0].x
      q.x = gems[1].x
      wait(74)
    }
    assert.deepEqual(
      hits,
      [137, 287].flatMap((frame) => [0, 1].map((who) => ({ frame, who, n: 2 }))),
    )
  }
})
test('No platform lets a stationary pilot wait out all four Main Line pulses', () => {
  const { g, e, lamps, wait } = field(2)
  for (const lamp of lamps) lamp.hp = 0
  const beats = []
  for (let j = 0; j < 4; j++) {
    wait(75)
    beats.push(e.prism.gems)
  }
  for (const tile of g.tiles) {
    const y = tile.y - 10
    for (let x = tile.x - 4; x <= tile.x + tile.w + 4; x++) {
      assert.ok(
        beats.some((gems) =>
          gems.every((m) => Math.abs(x - m.x) / m.w + Math.abs(y - m.y) / m.h > 1),
        ),
        `safe at ${x},${y}`,
      )
    }
  }
})
test('Stock jumps clear the live airborne shields with one heart and all three lamps armed', () => {
  for (const [legs, difficulty, count] of [
    [24, 2, 1], [24, 2, 2], [10, 1, 2],
    [10, 2, 1], [10, 2, 2], [10, 3, 1], [10, 3, 2],
  ])
    for (const jumpAt of [20, 26, 34]) {
      const g = arena(count, legs)
      g.difficulty = difficulty
      const e = g.foes[0]
      e.phase = 1
      e.warn = 0
      api.damage(g, e, e.hp, g.players[0])
      for (const p of g.players) p.hp = 1
      const lifted = []
      for (let n = 0; n < 360 && !e.prism?.done; n++) {
        const s = e.prism
        step(
          g,
          g.players.map((p) => {
            const goal = s?.gems[p.id].x ?? p.x
            const dx = goal - p.x - (p.ground ? 0.043 : 0.13) * p.vx
            const axis = !s || s.age < 15 || Math.abs(dx) < 5 ? 0 : Math.sign(dx)
            return { ...blank(), move: axis, jump: s?.air && s.age === jumpAt, hold: s?.air }
          }),
        )
        if (e.prism?.air && e.prism.age === 62) {
          assert.ok(g.players.every((p) => p.y < 170 && !p.ground))
          lifted.push(e.prism.frame)
        }
      }
      assert.deepEqual(lifted, [137, 287])
      assert.ok(e.prism.done && e.shroud)
      assert.equal(g.foes.filter((f) => f.lamp && f.hp === f.max).length, 3)
      assert.equal(g.hitsTaken, 0)
      assert.ok(g.players.every((p) => p.hp === 1 && p.shots === 0))
    }
})
test('Prism geometry is finite, drawing is read-only and full attack state round-trips', () => {
  const c = {
    fillRect(...values) {
      assert.ok(values.every(Number.isFinite))
    },
  }
  const { g, e, lamps, wait } = field(2, 2)
  drawParallax(c, g, e)
  for (let j = 1; j <= 300; j++) {
    if (j % 68 === 0 && lamps.length) lamps.pop().hp = 0
    wait(1)
    assert.ok(e.prism.hint.length <= 34 && e.prism.progress >= 0 && e.prism.progress <= 1)
    if (j % 12 === 0 || e.prism.age === 62) {
      const before = JSON.stringify(e.prism)
      drawParallax(c, g, e)
      assert.equal(JSON.stringify(e.prism), before)
      e.prism = JSON.parse(before)
    }
  }
})

test('On the same seed and final positions the Lantern punishes the previous flight or deck habit', () => {
  function seen(y) {
    const { g, e, p, q, wait } = field(2, 2)
    e.loaded = true
    p.y = q.y = y
    for (let i = 0; i < 90; i++) observe(g, e)
    p.y = q.y = 158
    observe(g, e)
    wait(1)
    const locked = e.prism.gems.map(({ x, y }) => [x, y])
    p.x = 483
    q.x = 34
    p.y = q.y = 45
    observe(g, e)
    wait(e.prism.strike - 2)
    assert.deepEqual(
      e.prism.gems.map(({ x, y }) => [x, y]),
      locked,
    )
    return locked
  }
  const deck = seen(234),
    flight = seen(70)
  assert.deepEqual(seen(234), deck)
  assert.ok(deck.every(([, y]) => y === 91))
  assert.ok(flight.every(([, y]) => y > 91))
})

test('Charged diamonds vary on retries with a separate reachable center for each pilot', () => {
  const arrangements = new Set()
  for (const [a, b] of [
    [8, 8],
    [504, 504],
    [8, 504],
    [218, 282],
    [150, 350],
  ])
    for (let attempt = 0; attempt < 15; attempt++) {
      const { g, e, p, q, wait } = field(2, 2)
      e.loaded = true
      g.attempt = attempt
      p.x = a
      q.x = b
      observe(g, e)
      wait(1)
      const s = e.prism
      const [l, r] = s.gems
      assert.ok(r.x - l.x > l.w + r.w)
      assert.ok(Math.abs(a - l.x) <= 135 && Math.abs(b - r.x) <= 135)
      assert.ok(s.strike >= 56 && s.strike <= 67)
      arrangements.add([l.x, r.x, s.strike].join(','))
    }
  assert.ok(arrangements.size > 32)
})

test('Only successful shelters leave an echo. Its danger circle and timing lock at the bell.', () => {
  const { g, e, p, q, hits, wait } = field(2, 2)
  observe(g, e)
  wait(1)
  p.x = e.prism.gems[0].x
  q.y = 34
  wait(74)
  e.loaded = true
  observe(g, e)
  wait(1)
  const s = e.prism
  assert.deepEqual(s.echoes, [{ x: p.x, y: p.y }])
  assert.ok(s.hint.includes('RED'))
  p.x += s.radius
  q.x = p.x + 1
  q.y = p.y
  wait(s.flash - 2)
  assert.equal(hits.length, 1)
  const before = structuredClone(s)
  drawParallax(
    {
      fillRect(...v) {
        assert.ok(v.every(Number.isFinite))
      },
    },
    g,
    e,
  )
  assert.deepEqual(s, before)
  wait(1)
  assert.deepEqual(hits, [
    { frame: 62, who: 1, n: 2 },
    { frame: 75 + s.flash, who: 0, n: 2 },
  ])
})

test('An overloaded first shield marks both opening positions on Main Line only', () => {
  for (const [pilots, legs] of [
    [2, 24],
    [1, 24],
    [2, 10],
  ]) {
    const { g, e, wait } = field(2, pilots, legs)
    e.overloads = 1
    const opening = g.players.map(({ x, y }) => ({ x, y }))
    observe(g, e)
    wait(1)
    for (const p of g.players) p.x += 130
    wait(10)
    const active = pilots === 2 && legs === 24
    assert.equal(e.prism.risen, active)
    assert.deepEqual(e.prism.echoes, active ? opening : [])
  }
})

test('A stock Rail pair can escape all three charged echoes and land the mixed final row', () => {
  const g = start(60, ['rail', 'rail'], fresh(), false, false, { totalLegs: 24 })
  g.level = 23
  stage(g, { scene: 10, job: 'ghost', mod: 'normal' })
  const e = g.foes[0]
  e.phase = 1
  e.warn = 0
  api.damage(g, e, e.hp, g.players[0])
  let bells = 0
  for (let i = 0; i < 330 && !e.prism?.done; i++) {
    const s = e.prism
    if (i === 46) for (const f of g.foes.filter((f) => f.lamp)) api.damage(g, f, 1e5, g.players[0])
    if (i === 53) api.damage(g, e, e.hp, g.players[0])
    if (s?.age === 1 && s.echoes.length === 2) bells++
    step(
      g,
      g.players.map((p) => {
        if (!s || s.age < 11 || s.age >= s.strike) return blank()
        const target = s.gems[p.id]
        const x = target.x - p.x - (p.ground ? 0.043 : 0.13) * p.vx
        const left = s.strike - s.age
        const rise = target.y !== 220 && left < (target.y === 91 ? 40 : 36)
        const thrust = target.y === 91 && left < 23 && p.y > 110 && p.vy > -130
        return {
          ...blank(),
          move: Math.abs(x) < 5 ? 0 : Math.sign(x),
          jump: rise && p.ground,
          hold: rise,
          down: thrust,
          fire: thrust,
          drop: !rise && !!p.stand,
        }
      }),
    )
  }
  assert.equal(g.hitsTaken, 0)
  assert.equal(bells, 3)
  assert.ok(e.prism.done && e.prism.mixed)
})
