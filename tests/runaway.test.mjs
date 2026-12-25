import test from 'node:test'
import assert from 'node:assert/strict'
import { runaway, drawRunaway } from '../runaway.js'
import { start, stage } from '../run.js'
import { blank, fresh } from '../catalog.js'
import { step } from '../sim.js'
import { observe } from '../read.js'

function encounter(wave, crew = 1, totalLegs = 24) {
  const g = start(12533, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs })
  g.level = totalLegs - 1
  stage(g, { scene: 6, job: 'boss', mod: 'normal' })
  g.left = 8
  g.right = 504
  const [e] = g.foes
  e.brakes = wave
  const b = (g.brake = { x: 184, y: 117, mainSet: false })
  if (crew === 2) b.twin = { x: 432, y: 154 }
  const hits = [],
    silent = () => {}
  const a = {
    dt: 1 / 60,
    sound: silent,
    impact: silent,
    burst: silent,
    ring: silent,
    hurt(g, p, x, power) {
      hits.push([p.id, b.wave.pass, b.wave.t.toFixed(2), round(p.x), round(p.y), power])
    },
  }
  const round = Math.round
  const tick = () => {
    g.clock += a.dt
    runaway(g, e, b, a)
    assert.ok(Number.isFinite(e.x + e.y + e.speed + e.wind + e.open))
    const s = b.wave
    assert.ok(s.progress >= 0 && s.progress <= 1)
    assert.ok(s.hint.length <= 34)
    return s
  }
  return { g, e, b, hits, tick }
}
for (const wave of [1, 2]) {
  test(
    'Ironsides charge ' + wave + ' commits to a horn before each hit and returns to the siding',
    () => {
      const { g, e, b, hits, tick } = encounter(wave, 2)
      const c = {
        fillRect(x, y, w, h) {
          assert.ok(Number.isFinite(x + y + w + h))
        },
      }
      const pass = new Set()
      const hp = e.hp
      for (let i = 0; i < 400 && !b.wave?.done; i++) {
        const s = tick()
        if (s.running) {
          assert.ok(s.t - s.cue >= 0.66)
          pass.add(s.pass)
        }
        if (i % 3 === 0) drawRunaway(c, g, e, b)
      }
      assert.ok(b.wave.done)
      assert.equal(e.hp, hp)
      assert.deepEqual([e.x, e.y, e.rushDir], [449, 202, -1])
      assert.equal(pass.size, 2 * wave)
      assert.ok(Math.abs(g.clock - (wave === 1 ? 4.22 : 5.32)) < 0.02)
      for (const pilot of [0, 1]) {
        const force = hits.filter((h) => h[0] === pilot).map((h) => h[5])
        assert.equal(force.filter((n) => n === 2).length, wave === 2 ? 4 : 1)
        assert.equal(force.filter((n) => n === 1).length, wave === 2 ? 0 : 1)
      }
      for (let n = 0; n < 10; n++) tick()
      assert.equal(e.x, 449)
    },
  )
  test('Charge ' + wave + ' catches stationary pilots on each ledge or on the ceiling', () => {
    for (let [x, y] of [
      [8, 234],
      [504, 234],
      [66, 171],
      [190, 113],
      [308, 169],
      [367, 32],
    ]) {
      const { g, b, hits, tick } = encounter(wave)
      Object.assign(g.players[0], { x, y })
      for (let i = 0; i < 400 && !b.wave?.done; i++) tick()
      assert.ok(
        hits.some((h) => h[5] === 2),
        x + ',' + y,
      )
    }
  })
  test('Recoil, drop and movement inputs alone clear charge ' + wave + ' in solo and co-op', () => {
    for (const crew of [1, 2]) {
      const { g, b, e } = encounter(wave, crew)
      e.duel = b
      for (const p of g.players) p.x = p.id ? 412 : 100
      for (let i = 0; i < 400 && !b.wave?.done; i++) {
        const s = b.wave
        const commands = g.players.map((p) => {
          const u = blank()
          if (s?.low && s.pass >= 0) {
            // Jump a little before the ram reaches this part of the train.
            const crossing = s.start + ((s.end - s.start) * (p.x - s.origin) * s.dir) / 393
            if (s.t > crossing - 0.65 && s.t < crossing && (p.ground || (p.y > 105 && p.vy > 0))) {
              u.jump = p.ground
              u.down = u.fire = true
              u.angle = Math.PI / 2
            }
            u.hold = true
          } else {
            u.drop = true
            // Cancel a rising jump when the whistle announces a high pass.
            if (s?.pass >= 0 && p.y < 118 && p.vy < 130) {
              u.angle = -Math.PI / 2
              u.fire = true
            }
            if (p.x > 142 && p.x < 233) u.move = p.x > 186 ? 1 : -1
          }
          // Allow 230 ms to read the new crossfire before steering away.
          if (s?.vents && s.ventTime > -0.58) {
            if (s.pressure && !s.ventDown && !s.low) {
              u.drop = p.y < 158
              u.jump = p.ground && p.y > 208 && s.ventTime > -0.27
              u.hold = p.y > 201
            }
            const options = s.vents
              .flatMap((v) => [v.x - 50, v.x + 50])
              .filter((x) => x > 8 && x < 504 && s.vents.every((v) => Math.abs(x - v.x) > 32))
            const target = options.sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0]
            const dx = target - p.x - p.vx * 0.13
            u.move = Math.abs(dx) > 7 ? Math.sign(dx) : 0
          }
          return u
        })
        step(g, commands)
      }
      assert.ok(b.wave.done)
      assert.equal(g.hitsTaken, 0)
      for (const p of g.players) assert.ok(p.shots >= wave)
    }
  })
}
test('Banking the brake does not erase the return charge or stall the wave', () => {
  const { g, b, tick, hits, e } = encounter(2)
  g.players[0].y = 95
  for (let frame = 0; frame < 360 && !b.wave?.done; frame++) {
    if (frame === 48) {
      b.mainSet = true
      g.brake = null
    }
    tick()
  }
  assert.deepEqual(
    hits.filter((h) => h[5] === 2).map((h) => h[1]),
    [1, 3],
  )
  assert.ok(b.wave.done)
  assert.equal(e.x, 449)
})
test('Main Line co-op targets both pilots in the open lane on the second charge', () => {
  const { g, b, hits, tick } = encounter(2, 2)
  const locks = new Map()
  for (const p of g.players) p.x = p.id ? 380 : 127
  for (let i = 0; i < 400 && !b.wave?.done; i++) {
    const s = tick()
    // These pilots read the train correctly but never sidestep.
    for (const p of g.players) p.y = s.low ? 90 : 210
    if (!s.vents) continue
    const xs = s.vents.map((v) => v.x)
    if (!locks.has(s.ventAt)) {
      assert.ok(s.ventTime <= -0.79)
      locks.set(s.ventAt, s.ventDown)
    }
    assert.deepEqual(xs.slice(0, 2), [127, 380])
  }
  assert.deepEqual([...locks.values()], [true, false, true, false])
  for (const p of g.players) {
    const taken = hits.filter(([id]) => id === p.id)
    assert.equal(taken.length, 4)
    for (const [i, hit] of taken.entries()) {
      assert.equal(hit[5], 2)
      assert.ok(Number(hit[2]) >= [...locks.keys()][i])
    }
  }
})
test('Steam locks stay put after the tell, leaving a gap for each pilot', () => {
  const { g, b, hits, tick } = encounter(2, 2)
  Object.assign(g.players[0], { x: 127, y: 90 })
  Object.assign(g.players[1], { x: 380, y: 90 })
  for (let i = 0; i < 60 && !b.wave?.vents; i++) tick()
  const xs = b.wave.vents.map((v) => v.x)
  g.players[0].x += 54
  g.players[1].x -= 54
  for (let i = 0; i < 90 && b.wave.vents; i++) {
    const s = tick()
    if (s.vents)
      assert.deepEqual(
        s.vents.map((v) => v.x),
        xs,
      )
  }
  assert.equal(b.wave.vents, null)
  assert.equal(hits.length, 0)
})
test('Express, solo and unobserved first charges retain their single-heart deck vents', () => {
  for (const [wave, crew, legs] of [
    [2, 2, 10],
    [2, 1, 24],
    [1, 2, 24],
  ]) {
    const { g, b, hits, tick } = encounter(wave, crew, legs)
    const locks = new Set()
    for (let i = 0; i < 400 && !b.wave?.done; i++) {
      const s = tick()
      if (!s.vents) continue
      assert.ok(!s.heavy && !s.ventDown)
      locks.add(s.ventAt)
    }
    assert.deepEqual([...locks], wave === 1 ? [3.83] : [2.53, 5.02])
    for (const p of g.players)
      assert.equal(hits.filter((h) => h[0] === p.id && h[5] === 1).length, wave)
  }
})
test('The same seed favors opposite tracks for air and deck crews, then honors the whistle', () => {
  function startPass(seed, y) {
    const { g, b, tick, e } = encounter(2, 2)
    g.seed = seed
    for (const p of g.players) p.y = y
    observe(g, e)
    tick()
    const { low, start, edge, dir } = b.wave
    assert.ok(start >= 0.78)
    for (const p of g.players) p.y = y > 140 ? 70 : 234
    while (!b.wave.running) {
      observe(g, e)
      tick()
      assert.deepEqual([b.wave.low, b.wave.start, b.wave.edge, b.wave.dir], [low, start, edge, dir])
    }
    return [low, start]
  }
  let changes = 0
  const timings = new Set()
  for (let seed = 0; seed < 24; seed++) {
    const deck = startPass(seed, 234)
    const air = startPass(seed, 70)
    if (deck[0] && !air[0]) changes++
    timings.add(deck[1])
    assert.deepEqual(deck, startPass(seed, 234))
  }
  assert.ok(changes >= 15)
  assert.ok(timings.size > 10)
})
test('Ironsides remembers each sidestep and shows the extra nozzle before the next jet', () => {
  const { g, e, b, tick } = encounter(2, 2)
  const [p, q] = g.players
  p.x = 170
  q.x = 342
  observe(g, e)
  while (!b.wave?.vents) tick()
  const marks = () => b.wave.vents.map((v) => v.x)
  const locked = marks()
  p.x -= 47
  q.x += 47
  while (!b.wave.vented) {
    observe(g, e)
    tick()
    assert.deepEqual(marks(), locked)
  }
  assert.deepEqual(e.slip, [-1, 1])
  while (b.wave.ventAt < 2) {
    observe(g, e)
    tick()
  }
  assert.equal(e.read.cue, 'SIDESTEP')
  assert.ok(b.wave.ventTime < -0.78)
  assert.deepEqual(marks(), [123, 89, 389, 423])
  assert.ok([p.x + 40, q.x - 40].every((x) => marks().every((v) => Math.abs(v - x) > 21)))
})
test('Only a full Main Line pair faces the opening crossfire, always at one heart', () => {
  for (const [crew, legs] of [
    [2, 24],
    [1, 24],
    [2, 10],
  ]) {
    const { g, b, e, tick, hits } = encounter(1, crew, legs)
    for (const p of g.players) p.x = p.id ? 390 : 110
    observe(g, e)
    const times = new Set()
    while (!b.wave?.done) {
      const s = tick()
      for (const p of g.players) p.y = s.low ? 75 : 234
      if (s.vents && s.cross) times.add(s.ventAt)
    }
    const paired = crew === 2 && legs === 24
    assert.equal(times.size, paired ? 2 : 0)
    if (paired) {
      const jets = hits.filter((h) => h[1] >= 0)
      assert.equal(jets.length, 4)
      assert.ok(jets.every((h) => h[5] === 1))
    }
  }
})
test('A steam front closes only the outside edge and shares its hit with the nozzles', () => {
  const seen = new Set()
  const c = {
    fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
    },
  }
  for (const y of [70, 234]) {
    const { g, e, b, tick, hits } = encounter(2, 2)
    g.seed = 2
    const [p, q] = g.players
    p.x = 120
    q.x = 390
    p.y = q.y = y
    observe(g, e)
    while (!b.wave?.pressure) tick()
    const { pressure, ventDown, edge } = b.wave
    seen.add(ventDown)
    assert.ok(Math.abs(pressure - edge) >= 40)
    assert.ok(b.wave.ventTime < -0.78)
    // P1 hugs the surface inside a jet. P2 dodges one lane inward and
    // holds the height of the advertised gap as the train passes.
    p.y = ventDown ? 35 : 234
    q.y = (pressure + edge) / 2
    q.x += 50
    while (b.wave.vents) {
      assert.equal(b.wave.pressure, pressure)
      drawRunaway(c, g, e, b)
      observe(g, e)
      tick()
    }
    assert.deepEqual(
      hits.map((h) => [h[0], h[5]]),
      [[0, 2]],
    )
  }
  assert.equal(seen.size, 2)
})
