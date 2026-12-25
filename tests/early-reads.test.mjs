import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, home } from '../catalog.js'
import { observeRun, intel } from '../instinct.js'
import { stepBoss } from '../boss-ai.js'
import { stepMarshal } from '../marshal.js'

function encounter(job, seed, habit, crew = 1) {
  const g = start(seed, Array(crew).fill('rivet'), fresh(), false, false)
  g.level = 17
  for (let i = 0; i < 108; i++) {
    for (const p of g.players) {
      p.vx = habit === 'sprint' ? 156 : 0
      p.x = habit === 'sprint' ? 50 + i * 2.6 : 99 + p.id * (habit === 'split' ? 295 : 30)
      p.y = habit === 'flight' ? 83 : 234
    }
    observeRun(g)
  }
  stage(g, { scene: home[job], job, mod: 'normal' })
  const [p] = g.players,
    [e, mate] = g.foes
  for (const pilot of g.players)
    Object.assign(pilot, { x: 164 + pilot.id * 179, y: 234, vx: 0, vy: 0 })
  const warnings = [],
    shots = [],
    hits = []
  const rules = {
    warn(g, ...args) {
      warnings.push(args)
    },
    hurt(g, p, x) {
      hits.push(p.id)
    },
    shot(g, ...args) {
      shots.push(args)
    },
  }
  const rng = g.rng
  function next() {
    observeRun(g)
    if (job === 'marshal') stepMarshal(g, e, p, 1 / 60, rules)
    else {
      stepBoss(g, e, p, 1 / 60, rules)
      if (mate) stepBoss(g, mate, p, 1 / 60, rules)
    }
  }
  next()
  assert.equal(g.rng, rng)
  assert.equal(hits.length, 0)
  assert.ok(e.tactic)
  return { g, e, mate, p, next, warnings, shots, hits }
}
function opening(run) {
  const { e, warnings } = run
  return [e.mode, e.tactic, e.coinY, warnings]
}
for (const job of ['baron', 'twins', 'marshal']) {
  test(
    job + ' uses the previous stop to change an opener, even from the same starting pose',
    () => {
      const variants = new Set()
      let changes = 0
      for (let i = 1; i <= 24; i++) {
        const deck = encounter(job, i, 'deck'),
          air = encounter(job, i, 'flight'),
          sprint = encounter(job, i, 'sprint')
        assert.equal(intel(deck.g, deck.p).deck, 1)
        assert.ok(intel(air.g, air.p).air > 0.9)
        assert.equal(air.e.hp, deck.e.hp)
        assert.deepEqual(opening(air), opening(encounter(job, i, 'flight')))
        if (JSON.stringify(opening(deck)) !== JSON.stringify(opening(air))) changes++
        for (const r of [air, deck, sprint]) variants.add(r.e.tactic)
      }
      assert.ok(changes > 4)
      assert.ok(variants.size >= 3, [...variants].join(' '))
    },
  )
}
test('Baron flies the exact sloping line drawn at the whistle', () => {
  let count = 0
  for (let seed = 1; seed <= 20; seed++) {
    const { e, p, warnings, next } = encounter('baron', seed, 'sprint')
    if (e.mode !== 'dive') continue
    count++
    const [x, y, u, v, wait] = warnings[0]
    assert.ok(wait >= 0.7 && v > y)
    p.y = 44
    for (let i = 0; i < 150 && e.mode !== 'rise'; i++) {
      next()
      assert.ok(Math.abs((e.x - x) * (v - y) - (e.y - y) * (u - x)) < 1e-6)
    }
    assert.equal(e.mode, 'rise')
    assert.equal(e.x, u)
    assert.equal(e.y, v)
  }
  assert.ok(count)
})
test('Baron flak and wind shear launch parallel shots along the old warning after a dodge', () => {
  const seen = new Set()
  for (const habit of ['sprint', 'flight'])
    for (let seed = 1; seed <= 32; seed++) {
      const { e, p, shots, warnings, next } = encounter('baron', seed, habit)
      if (e.mode !== 'airdrop') continue
      seen.add(e.tactic)
      p.y = 83
      p.x = 401
      const lines = structuredClone(warnings)
      for (let n = 0; n < 39; n++) next()
      assert.equal(shots.length, 0)
      for (let n = 0; n < 4; n++) next()
      assert.equal(shots.length, lines.length)
      assert.ok(shots.length >= 2)
      for (const [i, [x, y, angle]] of shots.entries()) {
        const [u, v, a, b] = lines[i]
        assert.equal(x, u)
        assert.equal(y, v)
        assert.equal(angle, Math.atan2(b - v, a - u))
        assert.ok(Math.abs(angle - shots[0][2]) < 1e-7)
      }
    }
  assert.ok(seen.has('WIND SHEAR') && seen.has('FLAK RIGHT'))
})
test('Buzz Brothers pass the dodge to the other wheel without changing a cut in flight', () => {
  let reversals = 0
  for (let seed = 1; seed <= 12; seed++) {
    const { p, e, mate, next, warnings } = encounter('twins', seed, 'deck')
    const path = structuredClone(e.route)
    assert.deepEqual(
      path,
      warnings.map((w) => w.slice(2, 4)),
    )
    p.x += 117
    for (let i = 0; i < 32; i++) {
      next()
      assert.deepEqual(e.route, path)
    }
    for (let i = 0; i < 300 && mate.mode !== 'wind'; i++) next()
    assert.equal(mate.mode, 'wind')
    assert.equal(e.mode, 'idle')
    assert.equal(mate.handoff[0].x, 117)
    if (mate.tactic === 'CUT BACK') {
      assert.equal(mate.route.length, 3)
      assert.ok(mate.route[0][0] > p.x)
      reversals++
    }
  }
  assert.ok(reversals > 0)
})
test('Buzz Brothers choose a paired cut after spreading out and a V cut after stacking', () => {
  let changed = 0
  for (let seed = 1; seed <= 20; seed++) {
    const wide = encounter('twins', seed, 'split', 2)
    const close = encounter('twins', seed, 'deck', 2)
    if (wide.e.tactic !== 'SCISSORS' || close.e.tactic !== 'V CUT') continue
    assert.equal(wide.e.route[0][0], wide.g.players[1].x)
    assert.equal(close.e.route[0][0], close.p.x)
    changed++
  }
  assert.ok(changed > 6)
})
test('Marshal varies the bank chambers, changes height after an interruption and spends six rounds', () => {
  const schedules = new Set()
  for (let seed = 1; seed <= 18; seed++) {
    const { g, e, next, shots } = encounter('marshal', seed, 'flight')
    const banks = []
    for (let i = 0; i < 1200 && e.ammo; i++) {
      if (e.mode === 'bank' && banks.length < 2 && banks.at(-1)?.[0] !== e.ammo) {
        banks.push([e.ammo, e.coinY])
        if (banks.length === 1) g.shots.push({ x: e.coinX, y: e.coinY, r: 2 })
      }
      next()
      g.shots = []
    }
    assert.equal(e.ammo, 0)
    assert.equal(shots.length, 5)
    assert.equal(banks.length, 2)
    assert.ok(banks[0][0] >= 4 && banks[1][0] <= 3)
    assert.notEqual(banks[0][1], banks[1][1])
    schedules.add(banks.map((b) => b[0]).join('-'))
  }
  assert.ok(schedules.size > 2)
})
test('Marshal can lead the last dodge but cannot retarget after a draw', () => {
  let old = 0
  for (let seed = 1; seed <= 20; seed++) {
    const { e, p, next, shots } = encounter('marshal', seed, 'deck')
    if (e.mode !== 'sight') continue
    const angle = e.angle
    p.y = 100
    for (let i = 0; i < 60 && !shots.length; i++) next()
    assert.equal(shots[0][2], angle)
    assert.equal(e.dodge[0].dy, -134)
    p.y = 234
    for (let i = 0; i < 90 && !['sight', 'bank'].includes(e.mode); i++) next()
    if (e.tactic === 'OLD DODGE') old++
  }
  assert.ok(old > 0)
})

test('Marshal announces a fixed loop after a draw. Stepping out or stomping the hat prevents the snap', () => {
  for (const response of ['hold', 'leave', 'hat']) {
    const { p, e, next, hits } = encounter('marshal', 11, 'deck')
    for (let i = 0; i < 220 && !e.loop; i++) next()
    assert.ok(e.loop)
    const { x, y, span, r } = e.loop
    assert.ok(span >= 0.9)
    p.x = x
    p.y = y
    for (let i = 0; i < 32; i++) next()
    assert.equal(hits.length, 0)
    if (response === 'leave') p.x = x + r + 22
    if (response === 'hat') {
      p.x = e.x - 5 * e.face
      p.y = e.y - 42
      p.vy = 46
      next()
      assert.equal(e.mode, 'dazed')
      assert.equal(e.loop, null)
    } else {
      next()
      assert.equal(e.loop.x, x)
      assert.equal(e.loop.y, y)
    }
    for (let i = 0; i < 70; i++) next()
    assert.equal(hits.length, response === 'hold' ? 1 : 0)
  }
})
