import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank } from '../catalog.js'
import { addFoe, choose, complete, start } from '../run.js'
import { damage, step, api } from '../sim.js'
import { guardianNames, startGuardian, stepGuardian } from '../guardians.js'
import { spoilsFor } from '../heirlooms.js'

const keys = Object.keys(guardianNames)
function arena(id, duo = false) {
  const g = start(42 + keys.indexOf(id), duo ? ['rivet', 'scatter'] : ['rivet'], fresh())
  g.sidingPass = id
  complete(g)
  choose(g, 0, true)
  assert.equal(g.siding.id, id)
  assert.ok(!g.guardian)
  return g
}
function fight(id, duo = false) {
  const g = arena(id, duo)
  g.done = g.total
  const e = startGuardian(g, api, addFoe)
  return { g, e, h: g.guardian }
}
function wait(g, until, limit = 3000) {
  while (limit-- > 0 && !until()) step(g, [])
  assert.ok(until(), 'Timed out in ' + g.guardian?.attack)
}

test('Finishing each regular objective switches to exactly one guardian, clearing live hazards', () => {
  for (const id of keys) {
    const g = arena(id)
    assert.equal(startGuardian(g, api, addFoe), undefined)
    g.clock = 18.01
    g.done = g.total
    g.drops = g.drops.filter((item) => !item.hoop && item.kind !== 'ore')
    g.players[0].inv = 5
    g.blasts.push({ x: 241, y: 140, t: 1 })
    api.shot(g, 398, 71, 0, 122)
    step(g, [])
    const [e] = g.foes
    assert.ok(e.boss && e.guardian === id)
    assert.equal(g.guardian.name, guardianNames[id])
    assert.equal(g.enemy.length + g.blasts.length + g.traps.length, 0)
    assert.equal(g.finish, 0)
    assert.ok(!g.chest)
    const uid = e.uid
    for (let i = 0; i < 91; i++) step(g, [])
    assert.deepEqual(
      g.foes.map((z) => z.uid),
      [uid],
    )
    assert.equal(g.done, g.total)
    assert.equal(g.mode, 'play')
  }
})

test('An opening burst is preserved across both phases. Loot waits for all four waves', () => {
  const patterns = new Set()
  for (const id of keys)
    for (const duo of [false, true]) {
      const { g, e, h } = fight(id, duo)
      for (const p of g.players) p.inv = 60
      damage(g, e, e.max * 100, g.players.at(-1), 'shot')
      assert.equal(e.hp, Math.ceil((e.max * 4) / 5))
      assert.equal(h.banked, e.hp)
      const phases = [new Set(), new Set()]
      const progress = g.siding.progress
      for (let i = 0; i < 3000 && !h.defeated; i++) {
        assert.equal(g.finish, 0)
        assert.ok(!g.chest)
        assert.ok(h.hint.length <= 36, h.hint)
        if (h.live) phases[e.phase].add(h.attack)
        step(g, [])
        assert.equal(g.siding.progress, progress)
        assert.ok(Number.isFinite(e.hp + e.x + e.y + h.banked))
      }
      assert.equal(h.round, 4)
      assert.ok(h.defeated)
      assert.equal(e.hp, 0)
      assert.equal(h.banked, 0)
      assert.equal(phases[0].size, 2)
      assert.deepEqual(phases[1], phases[0])
      for (const name of phases[0]) patterns.add(name)
      wait(g, () => g.mode === 'draft')
      assert.deepEqual(g.chest, spoilsFor[id])
      assert.equal(g.profile.defeated[e.kind], 1)
      assert.equal(g.profile.bosses, 1)
      choose(g, 0)
      assert.equal(g.mode, 'draft')
    }
  assert.equal(patterns.size, 6)
})

test('A real kick can counter during mint, then the next move must resolve even with two pilots', () => {
  for (const id of keys) {
    const { g, e, h } = fight(id, true)
    wait(g, () => h.counter)
    const [p, q] = g.players
    Object.assign(p, { x: e.x + 38, y: e.y, ground: false, vx: 0, vy: 0 })
    step(g, [{ ...blank(), kick: true }])
    assert.equal(p.springs, 1)
    assert.equal(g.spent, 1)
    assert.equal(h.round, 1)
    assert.equal(h.zones.length, 0)
    assert.ok(h.braced)
    wait(g, () => h.wind > 0.81)
    assert.ok(!h.counter)
    assert.match(h.hint, /Braced/)
    Object.assign(q, { x: e.x - 38, y: e.y, ground: false, vx: 0, vy: 0 })
    e.mark = 1
    step(g, [blank(), { ...blank(), kick: true }])
    assert.equal(q.springs, 1)
    assert.equal(h.round, 1)
    wait(g, () => h.live)
    wait(g, () => h.round === 2)
    assert.ok(!h.braced)
  }
})

test('Attack positions lock before moving pilots can be hit, with a full second of warning', () => {
  for (const id of keys) {
    const { g, e, h } = fight(id, true)
    for (const p of g.players) p.inv = 60
    for (let i = 0; i < 4; i++) {
      wait(g, () => e.mode === 'wind')
      const advertised = structuredClone(h.zones)
      const turn = g.clock
      for (const p of g.players) p.x = 512 - p.x
      wait(g, () => h.live)
      assert.ok(g.clock - turn >= 1)
      assert.deepEqual(h.zones, advertised)
      wait(g, () => h.round === i + 1)
    }
    assert.deepEqual(
      g.players.map((p) => p.hp),
      [7, 7],
    )
  }
})

// Drive only the guardian for fixed geometric checks. No motion from
// recoil or platforms can change which side of the warning each pilot is on.
test('Every hazard honors its visible boundary and a given wave hits each pilot at most once', () => {
  for (const type of ['wire', 'rail', 'ring', 'mine', 'rain']) {
    const { g, e, h } = fight('loom', true)
    const [safe, danger] = g.players
    Object.assign(e, { mode: 'strike', x: 256, y: 100 })
    const zone = { type, x: 256, y: 100, X: 256, Y: 100, r: 43, arc: 0.8, gap: Math.PI / 2 }
    let progress = 0.2
    Object.assign(safe, { x: 456, y: 191, hp: 7, inv: 0 })
    Object.assign(danger, { x: 256, y: 100, hp: 7, inv: 0 })
    if (type === 'wire') Object.assign(zone, { x: 0, X: 512 })
    if (type === 'rail') zone.r = 23
    if (type === 'rain') {
      zone.r = 12
      progress = (100 - 29) / 232
    }
    if (type === 'ring') {
      Object.assign(safe, { x: 256, y: 206 })
      Object.assign(danger, { x: 362, y: 100 })
    }
    Object.assign(h, { live: true, age: progress - api.dt, duration: 1, zones: [zone], struck: 0 })
    stepGuardian(g, e, g.players, api)
    assert.equal(safe.hp, 7, type)
    assert.equal(danger.hp, 6, type)
    danger.inv = 0
    stepGuardian(g, e, g.players, api)
    assert.equal(danger.hp, 6, type)
  }
})

test('All three optional bosses release damage even when the pilot who earned it goes down', () => {
  for (const id of keys) {
    const { g, e, h } = fight(id, true)
    const [fallen, alive] = g.players
    alive.inv = 60
    damage(g, e, e.max, fallen)
    fallen.hp = 0
    const rng = g.rng
    wait(g, () => h.defeated)
    assert.equal(g.rng, rng)
    assert.equal(h.round, 4)
    assert.equal(g.profile.bosses, 1)
  }
})

test('Main Line 12, Express 6 and Danger 6 each add a telegraphed two-heart reprise', () => {
  const combos = { loom: ['rail', 'wire'], bells: ['ring', 'rail'], mint: ['rain', 'mine'] }
  for (const id of keys)
    for (const [totalLegs, level, danger] of [
      [24, 12, 0],
      [10, 6, 0],
      [24, 2, 6],
    ]) {
      const g = arena(id, true)
      g.level = level
      g.totalLegs = totalLegs
      g.rideTicks = danger * 32 * 60
      g.done = g.total
      const e = startGuardian(g, api, addFoe)
      const h = g.guardian
      const [p, q] = g.players
      p.inv = q.inv = 60
      damage(g, e, e.max * 20, p)
      assert.equal(h.cuts.length, 5)
      wait(g, () => h.encore && h.wind > 0)
      assert.ok(e.hp > 0 && h.round === 4)
      assert.match(h.hint, /2 HP/)
      assert.deepEqual([...new Set(h.zones.map((z) => z.type))], combos[id])
      assert.ok(h.delay >= 1.4)
      wait(g, () => h.wind > 0.78)
      assert.ok(!h.counter)
      damage(g, e, 1000, q, 'kick')
      wait(g, () => h.live)
      assert.equal(e.mark, 0)
      const target = h.zones.find((z) => z.type === 'rail' || z.type === 'mine')
      Object.assign(p, { x: target.x, y: target.y, inv: 0 })
      stepGuardian(g, e, g.players, api)
      assert.equal(p.hp, 5)
      // The original reprise only hits once. Its answers are separate warnings.
      wait(g, () => h.phrase)
      assert.equal(p.hp, 5)
      p.inv = 30
      wait(g, () => h.defeated)
      assert.equal(h.round, 5)
      assert.equal(p.hp, 5)
    }
})

test('A danger threshold reached mid-fight does not move the health gates', () => {
  const { g, h, e } = fight('bells')
  g.rideTicks = 6 * 32 * 60
  g.players[0].inv = 60
  damage(g, e, 999999, g.players[0])
  wait(g, () => h.defeated)
  assert.equal(h.cuts.length, 4)
  assert.equal(h.round, 4)
})
