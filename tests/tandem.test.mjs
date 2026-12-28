import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, blank, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { exchange } from '../showdown.js'
import { api, step } from '../sim.js'
import { trioTick } from '../showdown-trio.js'
import { rivalAct } from '../rival-act.js'
import { rivalCue, showField } from '../show-view.js'
import { observeRun } from '../instinct.js'

function duel({ difficulty = 2, seed = 810, level = 18, totalLegs = 24, index = 2,
  high = 32, seats = 2, spare = false, history = false } = {}) {
  const g = start(seed, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true,
    { difficulty, totalLegs })
  g.level = level - 1
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  g.clock = g.time = 2
  g.drops = []
  for (const p of g.players) {
    Object.assign(p, { x: p.id ? 365 : 136, y: p.id ? 234 : high, vy: 0,
      vx: 0, ground: !!p.id, stand: null, inv: 0 })
  }
  if (history) {
    for (let i = 0; i < 90; i++) observeRun(g)
    g.players[0].y = 234
  }
  const [e, mate] = g.foes.filter(b => b.boss)
  e.hp = Math.ceil(e.max * 0.45)
  if (spare) mate.hp = 0
  exchange(g, api, assert.fail)
  const s = g.show
  if (index) {
    s.index = index
    // Re-enter through the same pattern selection as a live exchange.
    rivalAct.start(g, s, e, api)
  }
  const t = s.trio
  function at(time) {
    s.age = t.start + time
    trioTick(g, s, e, api)
  }
  return { g, s, e, t, at }
}

test('the upper rail responds to height or sustained flight only in later Hard+ co-op', () => {
  for (const opts of [{ difficulty: 0 }, { difficulty: 1 }, { seats: 1 }, { index: 0 },
    { level: 6 }, { totalLegs: 10, level: 4 }, { high: 234 },
    { totalLegs: 10, level: 7, difficulty: 1, index: 4 },
    { totalLegs: 10, level: 7, difficulty: 2, index: 1 }])
    assert.equal(duel(opts).t.tandem, null)
  for (const opts of [{ difficulty: 3 }, { high: 89 }, { totalLegs: 10, level: 7 },
    { history: true }, { level: 12 }])
    assert.ok(duel(opts).t.tandem)
})

test('committed tracks keep an open center and clear the press before contact', () => {
  const bends = new Set()
  for (let seed = 50; seed < 72; seed++) {
    const { g, t, at } = duel({ seed, high: seed % 2 ? 32 : 80, difficulty: seed % 3 ? 2 : 3 })
    const upper = t.tandem
    const low = g.foes.find(e => e.uid === t.uid)
    const mate = g.foes.find(e => e.uid === upper.uid)
    assert.ok(t.aux.start >= 0.9 && t.wind >= t.aux.start + 0.54)
    bends.add(t.hop + '/' + t.curve)
    for (const p of g.players) Object.assign(p, { x: 256, y: 130, vy: -10 })
    for (let i = 0; i <= 60; i++) {
      at(t.wind + i * t.run / 60)
      assert.equal(t.aux, null)
      assert.ok(Math.abs(mate.x + low.x - 512) < 1e-6)
      assert.ok(Math.abs(mate.x - upper.x) < 1e-7)
      assert.ok(Math.abs(mate.y - upper.y) < 1e-7)
      assert.ok(low.y - mate.y >= 105)
      assert.equal(t.touched, 0)
      assert.ok(!t.crash)
    }
  }
  assert.ok(bends.size >= 3)
})

test('roof riding meets a real blade, with shared damage and no revival of a lost wheel', () => {
  for (const spare of [false, true]) {
    const { g, e, t, at } = duel({ spare })
    const p = g.players[0], hp = p.hp
    assert.equal(t.tandem.uid == null, spare)
    at(t.wind - 0.02)
    Object.assign(p, { x: 512 - t.origin, y: 32 })
    assert.equal(rivalCue(g).calls[0], 'DROP')
    assert.equal(p.hp, hp)
    at(t.wind)
    assert.equal(p.hp, hp - 2)
    p.inv = 0
    Object.assign(p, { x: e.x, y: e.y })
    at(t.wind + 0.01)
    assert.equal(p.hp, hp - 2)
    assert.equal(g.foes.filter(b => b.hp > 0).length, spare ? 1 : 2)
    showField({ fillRect(x, y, w, h) { assert.ok(Number.isFinite(x + y + w + h)) } }, g)
  }
})

test('an ordinary drop from the roof clears the upper blade without a dash or upgrades', () => {
  const { g, s, t, at } = duel()
  const p = g.players[0], hp = p.hp
  at(t.wind - 0.02)
  Object.assign(p, { x: 512 - t.origin - t.dir * 150, y: 32 })
  assert.equal(rivalCue(g).calls[0], 'DROP')
  for (let i = 0; i < 60; i++) {
    step(g, [{ ...blank(), drop: i === 8 }, blank()])
    if ((t.tandem.x - p.x) * t.dir < -40) break
  }
  assert.equal(g.show, s)
  assert.ok((t.tandem.x - p.x) * t.dir < -40)
  assert.ok(p.y > 107 && p.hp === hp && !t.touched)
})

test('stomping either active low hub saves a partner on the upper blade on that same tick', () => {
  for (const spare of [false, true]) {
    const { g, t, at } = duel({ spare })
    const [jumper, partner] = g.players
    const hp = partner.hp
    const rim = t.rim
    const now = t.wind + 0.55 * t.run
    at(now)
    assert.ok(rim.rays.length)
    const low = g.foes.find(q => q.uid === t.uid)
    Object.assign(jumper, { x: low.x, y: low.y - 38, vy: 101, ground: false })
    Object.assign(partner, { x: t.tandem.x, y: t.tandem.y })
    at(now + api.dt)
    assert.ok(t.won && t.crash && t.tandem.jammed)
    assert.ok(!t.rim && !t.aux && !rim.shattered)
    assert.equal(partner.hp, hp)
    assert.equal(rivalCue(g).action, 'AXLE JAMMED')
  }
})

test('split bumper teeth follow their own locked lines with a full second of warning', () => {
  let fixture
  for (let seed = 1; seed < 32; seed++) {
    fixture = duel({ seed })
    if (fixture.t.tandem.bank) break
  }
  const { g, t, at } = fixture
  const r = t.rim
  assert.ok(t.tandem.bank)
  at(r.at - 1.02)
  assert.equal(r.rays.length, 0)
  at(r.at - 1)
  assert.ok(r.rays.length <= 4)
  assert.deepEqual(new Set(r.rays.map(v => v.ox)), new Set([30, 482]))
  const locked = r.rays.map(v => [v.ox, v.oy, v.dx, v.dy])
  for (const p of g.players) Object.assign(p, { x: 256, y: 141, vy: -50 })
  at(r.at + 0.25)
  assert.ok(r.shattered)
  for (const [i, v] of r.rays.entries()) {
    const [x, y, dx, dy] = locked[i]
    assert.ok(Math.abs(v.x - x - dx * r.speed * 0.25) < 1e-5)
    assert.ok(Math.abs(v.y - y - dy * r.speed * 0.25) < 1e-5)
  }
})
