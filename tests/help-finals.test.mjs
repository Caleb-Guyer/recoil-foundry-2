import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { start, stage } from '../run.js'
import { api, step, damage, move } from '../sim.js'
import { observe } from '../read.js'
import { engineAct } from '../ironsides.js'
import { nightAct } from '../nightfall.js'
import { runaway } from '../runaway.js'
import { parallax } from '../parallax.js'
import { backfire } from '../backfire.js'
import { splitHeart, heartStep, strikeHeart, circuit } from '../heart.js'

function arena(job, count = 2) {
  const g = start(18461, Array(count).fill('rivet'), fresh(), false, false, { totalLegs: 24 })
  g.level = 23
  stage(g, { scene: job === 'boss' ? 6 : 10, job, mod: 'normal' })
  g.difficulty = 0
  const [e] = g.foes
  for (let i = 0; i < 60; i++) observe(g, e)
  const hits = []
  const a = { ...api, hurt: (_, p) => hits.push(p.id) }
  return { g, e, a, hits }
}

test('Ironsides gives a full second of warning before piston, flood or wheel contact', () => {
  for (const phase of [0, 1, 2]) {
    const { g, a, hits } = arena('boss')
    const s = { phase, duo: true }
    for (let i = 1; i <= 60; i++) {
      s.t = i / 60
      engineAct(g, s, a)
    }
    assert.equal(hits.length, 0)
    assert.ok(s.progress < 1)
    if (phase === 2) assert.equal(s.dirs.length, 1)
  }
})

test('Both Runaway charges preserve every pass and telegraph steam only after landing', () => {
  for (const count of [1, 2])
    for (const brake of [1, 2]) {
      const { g, e, a } = arena('boss', count)
      e.brakes = brake
      const b = { x: 184, y: 117 }
      const passes = new Set()
      let warned = false, released = false
      for (let i = 0; i < 540 && !b.wave?.done; i++) {
        runaway(g, e, b, a)
        const s = b.wave
        if (s.pass >= 0) {
          passes.add(s.pass)
          assert.ok(s.start - s.cue >= 0.99)
          assert.ok(!s.vents)
        }
        if (s.vents) {
          assert.equal(s.pass, -1)
          assert.ok(s.vents.length <= count)
          if (s.ventTime < -1) warned = true
          if (s.vented) released = true
        }
      }
      assert.equal(passes.size, brake * 2)
      assert.ok(warned && released && b.wave.done)
    }
})

test('Two pilots can share one diamond even on a fully loaded final shield', () => {
  const { g, e, a, hits } = arena('ghost')
  e.phase = 2
  e.loaded = true
  e.overloads = 1
  const beats = new Set()
  let jump = false
  for (let i = 0; i < 480 && !e.prism?.done; i++) {
    parallax(g, e, a)
    const s = e.prism
    assert.equal(s.echoes.length, 0)
    assert.equal(s.clash, -1)
    assert.ok(s.strike >= 80)
    if (s.air) jump = true
    if (s.age === s.strike) beats.add(s.beat)
    const gem = s.gems[0]
    for (const p of g.players) {
      p.x = gem.x
      p.y = gem.y
    }
  }
  assert.ok(jump && e.prism.done)
  assert.equal(beats.size, 4)
  assert.deepEqual(hits, [])
})

test('One stock jump can damage the high assisted coil without a kick or recoil lift', () => {
  const { g, e, a } = arena('boss', 1)
  const [p] = g.players
  splitHeart(g, e, a)
  e.heart.ready[0] = true
  g.left = 8
  g.right = 504
  p.jumpBuf = 0.12
  let reachable = 0
  for (let i = 0; i < 60; i++) {
    move(g, p, { ...blank(), hold: true })
    if (circuit(e, p) === 0) {
      assert.ok(strikeHeart(g, e, p, 1, a) > 0)
      reachable++
    }
  }
  assert.ok(reachable >= 10)
})

for (const job of ['boss', 'ghost']) {
  test(job + ' backfire keeps green counters and sealed blasts without rebounds or paired arming', () => {
    const { g, e, a } = arena(job)
    const s = { duo: true, phase: 2 }
    const beats = new Set()
    let red = false, green = false, done = false
    for (let i = 0; i < 580 && !done; i++) {
      done = backfire(g, e, s, a)
      const h = e.backfire
      beats.add(h.beat)
      assert.ok(h.lead >= 66 && !h.reply && !h.split)
      if (h.sealed) red = true
      if (h.open) green = true
      if (h.age === 0) for (const p of g.players) p.x = p.x < 256 ? 494 : 18
    }
    assert.ok(done && red && green)
    assert.equal(beats.size, 5)
  })

  test(job + ' assisted Overdrive keeps both damage gates and the window after each dodge', () => {
    const { g, e, a } = arena(job)
    const [p] = g.players
    e.overloads = 2
    splitHeart(g, e, a)
    const h = e.heart
    const opened = new Set()
    for (let i = 0; i < 560 && opened.size < 4; i++) {
      heartStep(g, e, {}, a)
      assert.ok(h.overdrive && !h.twin && !h.flare && !h.cut)
      assert.ok(h.lead >= 64 && h.period >= h.lead + 50)
      assert.ok(h.targets.length >= 1 && h.targets.length <= 2)
      if (h.age !== h.lead + 11) continue
      opened.add(h.turn)
      const j = (h.first + h.turn) % 2
      p.x = j ? 420 : 60
      p.y = j ? 220 : 90
      assert.ok(strikeHeart(g, e, p, e.max, a) > 0)
      assert.equal(h.hp[j], h.turn < 2 ? h.max[j] / 2 : 0)
    }
    assert.equal(opened.size, 4)
    assert.deepEqual(h.hp, [0, 0])
  })
}

test('All five Ironsides shutters stay active with either gap shared by both pilots', () => {
  const { g, a, hits } = arena('boss')
  const s = { duo: true, phase: 3 }
  const gates = new Set()
  let done = false
  for (let i = 1; i <= 450 && !done; i++) {
    s.t = i / 60
    done = engineAct(g, s, a)
    if (s.n === 5) continue
    gates.add(s.n)
    assert.equal(s.shared, true)
    const [l, r] = s.gaps.slice().sort((u, v) => u.x - v.x)
    assert.ok(l.x - l.half > 0 && l.x + l.half < r.x - r.half && r.x + r.half < 512)
    for (const p of g.players) p.x = r.x
  }
  assert.ok(done)
  assert.equal(gates.size, 5)
  assert.deepEqual(hits, [])
})

test('Lantern retains all escape attack types and the last eclipse in seven seconds', () => {
  const { g, a, hits } = arena('ghost')
  const s = { duo: true, phase: 3 }
  const beats = []
  for (let i = 1; i <= 420; i++) {
    s.t = i / 60
    assert.equal(nightAct(g, s, a), i === 420)
    if (!s.done && s.age === s.lead) beats.push(s.kind)
    assert.ok(!s.bound)
    if (i < 61) assert.equal(hits.length, 0)
  }
  assert.deepEqual(beats, ['echo', 'blades', 'moon', 'echo', 'dawn'])
  assert.ok(hits.length > 0)
  assert.equal(s.remaining, 0)
})

test('Real assisted finales still require the full encounter before the escape', () => {
  for (const job of ['boss', 'ghost']) {
    const { g, e } = arena(job)
    const hp = e.hp
    const [p] = g.players
    damage(g, e, hp * 4, p)
    step(g, g.players.map(blank))
    assert.equal(g.mode, 'play')
    assert.ok(e.duel && e.hp > hp * 0.6)
    assert.equal(g.profile.bosses, 0)
  }
})
