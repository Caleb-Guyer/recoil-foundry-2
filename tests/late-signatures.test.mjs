import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { api } from '../sim.js'
import {
  playSpecial,
  openSpecial,
  windSpecial,
  threadEdge,
  specialCall,
} from '../guardian-specials.js'
import { runaway, kickCoupler, drawRunaway } from '../runaway.js'
import { observe } from '../read.js'
import { parallax } from '../parallax.js'

function guardian(id, seed = 1, tier = 2, round = 3) {
  const e = { x: 411, y: 110, guardian: id }
  const crew = [0, 1].map((id) => ({ id, hp: 7, x: 134, y: 234, inv: 0 }))
  const g = { seed, shots: [], players: crew, scrap: 0 }
  const h = { round, assist: tier === 0, normal: tier === 1 }
  const hits = []
  const a = {
    sound() {},
    burst() {},
    hurt(g, p, x, n) {
      hits.push([p.id, n])
    },
  }
  openSpecial(g, e, h, crew, a, 1, 5)
  const q = h.phrase
  const wind = (u) => {
    h.wind = u
    h.age = u * h.delay
    windSpecial(g, e, h, crew, a)
  }
  const strike = (u) => {
    h.progress = u
    q.live = true
    playSpecial(g, e, h, crew, a)
  }
  return { g, h, q, p: crew[0], mate: crew[1], hits, wind, strike }
}

test('The first demonstration and both introductory tiers skip the advanced signature moves', () => {
  for (const id of ['loom', 'bells', 'mint'])
    for (const [tier, round] of [
      [0, 3],
      [1, 3],
      [2, 1],
      [3, 1],
    ]) {
      const { q } = guardian(id, 1, tier, round)
      assert.ok(!(q.pin || q.lift || q.twin))
    }
})

test('Seam Ripper fixes the teeth before the knot swings across the shot line', () => {
  const { q, p, mate, wind, strike, hits } = guardian('loom')
  const edge = threadEdge(q, q.pin)
  assert.ok(edge >= 165 && edge < q.edge)
  p.x = mate.x = q.pin
  p.y = edge + 1
  mate.y = edge - 1
  wind(0.5)
  assert.equal(q.y, q.start)
  wind(1)
  assert.equal(threadEdge(q, mate.x), edge)
  assert.equal(q.y, q.start - q.swing)
  strike(0.1)
  strike(0.8)
  assert.deepEqual(hits, [[0, 2]])
})

test('The returning side of a double toll can be kicked before it hits either pilot', () => {
  const { q, p, mate, strike, hits } = guardian('bells')
  assert.ok(q.twin)
  p.x = mate.x = q.twin.dir === 1 ? 122 : 390
  assert.equal(specialCall(q, p), 'WAIT')
  p.dash = 0.1
  strike(0.25)
  assert.ok(q.returned)
  assert.equal(q.source.x, q.twin.x)
  assert.deepEqual(hits, [])
  const center = guardian('bells')
  center.p.x = center.mate.x = 256
  for (const t of [0.48, 0.5, 0.52]) center.strike(t)
  assert.deepEqual(center.hits, [
    [0, 2],
    [1, 2],
  ])
})

test('King Midas pays for a midair catch, otherwise he hits only inside the advertised landing', () => {
  const toss = () => {
    for (let seed = 1; seed < 40; seed++) {
      const a = guardian('mint', seed)
      if (a.q.lift) return a
    }
    assert.fail('No bounce')
  }
  const { g, q, p, wind } = toss()
  p.x = q.start + q.roll / 2
  p.y = 223 - q.lift
  wind(0.5)
  assert.ok(q.returned && g.scrap === 3)
  const miss = toss()
  miss.p.x = miss.q.landing + miss.q.r - 1
  miss.mate.x = miss.p.x + 2
  miss.p.y = miss.mate.y = 223
  miss.wind(1)
  assert.equal(miss.q.x, miss.q.landing)
  miss.strike(0.3)
  assert.deepEqual(miss.hits, [[0, 2]])
})

function engine(job, seed = 1, tier = 2) {
  const g = start(seed, ['rivet'], fresh(), false, false, { totalLegs: 24, difficulty: tier })
  g.level = 23
  stage(g, { job, scene: home[job], mod: 'normal' })
  const [p] = g.players,
    [e] = g.foes
  Object.assign(p, { x: 256, y: 234, hp: 7 })
  observe(g, e)
  return { g, p, e }
}

test('Ironsides reserves a later pass, warns from the other rail and cancels the cart on reversal', () => {
  const passes = new Set()
  for (let seed = 1; seed < 16; seed++) {
    const { g, p, e } = engine('boss', seed)
    e.brakes = 2
    const b = { x: 184, y: 117, mainSet: true }
    g.brake = null
    p.inv = 20
    for (let i = 0; i < 320 && !b.wave?.cart; i++) runaway(g, e, b, api)
    const s = b.wave
    assert.ok(s.cart && s.pass >= 1 && s.start - s.t > 0.62)
    passes.add(s.pass)
    assert.equal(s.cart.x, s.dest)
    while (!s.coupler && !s.running) runaway(g, e, b, api)
    assert.ok(s.coupler)
    drawRunaway(
      {
        fillRect(...v) {
          assert.ok(v.every(Number.isFinite))
        },
      },
      g,
      e,
      b,
    )
    e.duel = b
    kickCoupler(g, e, p, api)
    assert.ok(s.reversed && !s.cart)
  }
  assert.equal(passes.size, 3)
})

test('The plow and handcar share a rail and one hit even if a pilot crosses both vehicles', () => {
  for (const safe of [true, false]) {
    const { g, p, e } = engine('boss')
    e.brakes = 2
    const b = { x: 184, y: 117, mainSet: true }
    p.inv = 20
    for (let i = 0; i < 320 && !b.wave?.cart; i++) runaway(g, e, b, api)
    const s = b.wave
    p.inv = 0
    p.x = s.dest
    p.y = s.edge + (s.low ? 1 : -1) * (safe ? -1 : 1)
    const hits = []
    const a = {
      ...api,
      hurt(g, p, x, power) {
        if (power === 2) hits.push(x)
      },
    }
    for (let i = 0; i < 120 && s.t + a.dt < s.end; i++) runaway(g, e, b, a)
    assert.deepEqual(hits, safe ? [] : [s.dest])
  }
})

test('Missed stars flare only on a later landing bell and leave the jump beat clear', () => {
  for (const tier of [0, 1, 2, 3]) {
    const { g, p, e } = engine('ghost', 1, tier)
    e.phase = 2
    const hit = []
    const a = {
      ...api,
      hurt(g, p) {
        hit.push(e.prism.age)
      },
    }
    for (let i = 0; i < 235 && e.prism?.beat !== 1; i++) parallax(g, e, a)
    const s = e.prism
    assert.equal(s.echoes.length, 0)
    for (let i = 0; i < 100 && s.beat === 1; i++) parallax(g, e, a)
    assert.equal(s.echoes.length, tier < 2 ? 0 : 1)
    if (tier < 2) continue
    assert.ok(!s.air)
    hit.length = 0
    Object.assign(p, s.echoes[0])
    for (let j = 1; j < s.flash; j++) parallax(g, e, a)
    assert.deepEqual(hit, [s.flash])
  }
})
