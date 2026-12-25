// Verify the stored controls with fresh actual simulation states. The compact
// tape stores one base-32 character per pilot per frame. Bits 0:1 = movement + 1,
// bit 2 = hold jump, bit 3 = tap jump, bit 4 = drop. Encoded in radix 32.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { home, midbosses, fresh } from '../catalog.js'
import { step, api } from '../sim.js'
function setup(job, n, seed) {
  const g = start(seed, Array(n).fill('rivet'), fresh(), false, false)
  g.level = 17
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 1.85
  // Preserve the exact starting state of these archived stripe recordings.
  step(
    g,
    g.players.map(() => ({})),
  )
  for (const e of g.foes) if (e.boss) e.hp = Math.ceil(e.max * 0.45)
  stripeExchange(g, api, assert.fail)
  assert.ok(g.show?.last)
  assert.equal(g.pup || 0, 0)
  assert.equal(Object.keys(g.m).length, 0)
  assert.equal(g.damageTaken, 0)
  return g
}

import test from 'node:test'
import { guardable, waveX, waveSpeed } from '../rush.js'
import { barrel, stripeExchange } from '../showdown.js'
const routes = JSON.parse(readFileSync(new URL('./sweep-paths.json', import.meta.url)))
function decode(symbol) {
  const bits = parseInt(symbol, 32)
  return { move: (bits & 3) - 1, hold: !!(bits & 4), jump: !!(bits & 8), drop: !!(bits & 16) }
}
test('Every boss has a full clean route using ordinary movement on three late solo and duo stages', () => {
  const seen = new Set()
  let strikes = 0
  for (const { job, seed, inputs } of routes) {
    const g = setup(job, inputs.length, seed)
    seen.add([job, seed, inputs.length].join())
    let index = -1,
      delay = 0
    const hp = g.players.map((p) => p.hp)
    for (let f = 0; f < inputs[0].length; f++) {
      const s = g.show
      assert.ok(s)
      if (s.index !== index) {
        index = s.index
        delay = 12
        strikes++
      }
      const cmd = inputs.map((t) => decode(t[f]))
      if (delay-- > 0) assert.ok(cmd.every((c) => !c.jump && !c.hold && !c.drop && !c.move))
      step(g, cmd)
      assert.equal(g.damageTaken, 0, job + ' ' + seed + ' frame ' + f)
      for (const p of g.players) {
        assert.equal(p.hp, hp[p.id])
        assert.ok(!p.inv && !p.dash && !p.shots && !p.kicks)
      }
    }
    assert.ok(g.showDone && !g.show)
    assert.equal(index, inputs.length === 2 ? 6 : 5)
  }
  for (const seed of [88806, 1347, 910964])
    for (const job of midbosses) for (const n of [1, 2]) assert.ok(seen.has([job, seed, n].join()))
  assert.equal(strikes, 273)
})
test('Marked fire has a full fuse, fixed aim and the same origin and direction as the warning', () => {
  let reloaded = 0,
    slanted = 0,
    volleys = 0
  for (const { job, seed, inputs } of routes) {
    const g = setup(job, inputs.length, seed)
    let old,
      at = -1,
      paths
    for (let f = 0; f < inputs[0].length; f++) {
      const s = g.show
      if (!s.guns.length) {
        step(
          g,
          inputs.map((t) => decode(t[f])),
        )
        continue
      }
      if (s.guns !== old) {
        assert.ok(s.fireAt - s.age >= 0.7 - 1e-8)
        if (s.rearmed) reloaded++
        old = s.guns
        paths = old.map(barrel)
        at = s.fireAt
      }
      assert.equal(at, s.fireAt)
      assert.deepEqual(s.guns.map(barrel), paths)
      const fire = s.volley < s.rounds && s.age + 1 / 60 >= s.fireAt + s.volley * s.cadence
      step(
        g,
        inputs.map((t) => decode(t[f])),
      )
      if (fire) {
        volleys++
        const shots = g.enemy.filter((b) => b.t === 0 && b.reply)
        assert.equal(shots.length, paths.length)
        for (const [i, shot] of shots.entries()) {
          const q = paths[i]
          assert.equal(shot.x, q.x)
          assert.equal(shot.y, q.y)
          assert.ok(Math.abs(shot.vy * q.dx - shot.vx * q.dy) < 1e-7)
          if (shot.vx && shot.vy) slanted++
        }
      }
      if (s.chimed) assert.ok(!s.rush && !s.guns.length && !g.enemy.some((b) => b.reply))
    }
  }
  assert.ok(volleys > 500 && slanted > 500 && reloaded > 100)
})
function ready() {
  const g = setup('kraken', 2, 88806)
  const s = g.show
  const w = s.rush.waves[0]
  w.parry = true
  s.age = w.start + 0.15
  w.x = waveX(w, s.age)
  for (const p of g.players)
    Object.assign(p, {
      x: w.x + w.from * waveSpeed(w) * 0.1,
      y: 234,
      ground: true,
      kickHeld: false,
      kickBuf: 0,
      dashCD: 0,
      springs: 2,
    })
  return { g, s, w }
}
test('A well timed kick clears a wave for both pilots, without a second kick or an accidental launch', () => {
  for (const taps of [
    [true, true],
    [false, true],
    [true, false],
  ]) {
    const { g, s, w } = ready()
    for (const p of g.players) assert.equal(guardable(s, p), w)
    step(
      g,
      taps.map((kick) => ({ kick })),
    )
    assert.ok(w.cancelled)
    assert.equal(s.guards, 1)
    assert.equal(s.lastGuard, 'low')
    assert.equal(g.players[0].springs + g.players[1].springs, 3)
    assert.ok(g.players.every((p) => !p.dash && !p.kickBuf))
  }
})
test('A red edge, an early tap, a missed contact, an empty spring or a held button cannot parry', () => {
  const { g, s, w } = ready()
  const p = g.players[0]
  w.parry = false
  assert.ok(!guardable(s, p))
  w.parry = true
  for (const rule of [
    { springs: 0 },
    { hp: 0 },
    { dashCD: 0.2 },
    { y: 120 },
    { x: w.x + waveSpeed(w) * 0.4 * w.from },
  ])
    assert.ok(!guardable(s, { ...p, ...rule }))
  w.hit = 1
  assert.ok(!guardable(s, p))
  w.hit = 0
  p.kickHeld = true
  step(g, [{ kick: true }, {}])
  assert.ok(!w.cancelled)
})
test('The additional saved fights really have different seeds', () => {
  const seeds = new Set()
  for (const id of ['starts', 'extra']) {
    const saved = JSON.parse(readFileSync(new URL('./midboss-' + id + '.json', import.meta.url)))
    const group = new Set()
    for (const { draft } of saved.fights) {
      const i = (draft.seed - 1347) / 4079
      assert.ok(Number.isInteger(i) && i >= saved.offset && i < saved.offset + saved.n)
      assert.ok(!seeds.has(draft.seed))
      group.add(draft.seed)
    }
    assert.equal(group.size, saved.n)
    for (const seed of group) seeds.add(seed)
  }
})
