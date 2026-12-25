import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh } from '../catalog.js'
import { addFoe, choose, complete, stage, start } from '../run.js'
import { api, step } from '../sim.js'
import { startGuardian, stepGuardian } from '../guardians.js'
import { sidingOffer } from '../sidings.js'

const rooms = { loom: 'wire', bells: 'ring', mint: 'mine' }

function enter(id, difficulty = 2, duo = false, raid = null) {
  const seed = { loom: 42, bells: 43, mint: 44 }[id]
  const guns = duo ? ['rivet', 'scatter'] : ['rivet']
  const g = start(seed, guns, fresh(), false, false, { difficulty })
  g.sidingPass = id
  complete(g)
  if (raid) {
    const card = sidingOffer(g)
    g.level = 12
    stage(g, { ...card, raid })
  } else choose(g, 0, true)
  assert.equal(g.siding.id, id)
  assert.ok(!g.approach && !g.rivalStrike)
  return g
}

function wait(g, until, inputs = []) {
  for (let i = 0; i < 210 && !until(); i++) step(g, inputs)
  assert.ok(until(), g.siding.name)
}

test('Each siding locks one real first-phase hazard and yields immediately to its guardian', () => {
  for (const [id, type] of Object.entries(rooms)) {
    for (const difficulty of [0, 2]) {
      const g = enter(id, difficulty)
      wait(g, () => g.siding.approach)
      const h = g.siding.approach
      assert.deepEqual(h.zones.map((z) => z.type), [type])
      const warned = g.clock
      wait(g, () => h.live)
      const elapsed = g.clock - warned
      // A fast finish cancels the move even during its strike. Keep the
      // pilot in the same spot for a direct comparison with the boss.
      g.done = g.total
      const e = startGuardian(g, api, addFoe)
      assert.ok(!g.siding.approach)
      const boss = g.guardian
      g.players[0].inv = 60
      const locked = () => e.mode === 'wind' && boss.zones[0]?.type === type
      for (let i = 0; i < 900 && !locked(); i++) stepGuardian(g, e, g.players, api)
      assert.ok(locked() && !e.phase)
      assert.deepEqual(boss.zones[0], h.zones[0])
      assert.equal(boss.duration, h.duration)
      assert.ok(elapsed >= boss.delay)
    }
  }
})

test('A stock jump, a run into the gap or a sidestep earns a single normal pickup', () => {
  for (const id of Object.keys(rooms)) {
    const g = enter(id)
    const [p] = g.players
    const before = g.scrap
    wait(g, () => g.siding.approach)
    const h = g.siding.approach
    const locked = structuredClone(h.zones)
    if (id === 'loom') {
      wait(g, () => h.wind > 0.78)
      step(g, [{ ...blank(), jump: true, hold: true }])
    } else wait(g, () => p.x >= 220, [{ ...blank(), move: 1 }])
    wait(g, () => h.live, [{ ...blank(), hold: true }])
    assert.deepEqual(h.zones, locked)
    wait(g, () => h.over)
    assert.equal(g.scrap - before, id === 'mint' ? 2 : 1)
    assert.equal(g.hitsTaken, 0)
    assert.equal(g.spent, 0)
    assert.equal(g.siding.progress, 0)
  }
})

test('Missing costs no health, combo or contract on any difficulty', () => {
  for (const id of Object.keys(rooms)) {
    for (const difficulty of [0, 1, 2, 3]) {
      const g = enter(id, difficulty)
      // Isolate the warning from ordinary enemy damage.
      g.foes = []
      g.nextWave = 99
      const [p] = g.players
      p.x = 8
      g.chain = 3
      g.chainT = 9
      const { hp } = p
      const { scrap, rng, toast } = g
      wait(g, () => g.siding.approach?.over)
      assert.ok(g.siding.approach.pilots[0].missed)
      assert.equal(p.hp, hp)
      assert.equal(g.chain, 3)
      assert.equal(g.hitsTaken, 0)
      assert.equal(g.scrap, scrap)
      assert.equal(g.rng, rng)
      assert.equal(g.toast, toast)
      assert.ok(!g.fx.some((f) => f.type === 'msg'))
    }
  }
})

test('The ring replaces exactly one pulse and each pilot earns their own dodge', () => {
  const g = enter('bells', 2, true)
  g.foes = []
  g.nextWave = 99
  const [p, q] = g.players
  const before = g.scrap
  wait(g, () => q.x >= 220, [blank(), { ...blank(), move: 1 }])
  const h = g.siding.approach
  wait(g, () => h.over)
  assert.ok(g.clock < 3 && h.wave === 0)
  assert.ok(h.pilots[0].missed && !h.pilots[1].missed)
  assert.equal(g.scrap, before + 1)
  assert.equal(g.hitsTaken, 0)
  g.clock = 4.31
  p.y = 149
  step(g, [])
  assert.equal(g.hitsTaken, 1)
  assert.equal(g.siding.approach, h)
  g.clock = 18
  wait(g, () => g.guardian)
  assert.ok(!g.siding.approach)
})

test('Even Overtime gives the move a clear beat and preserves the ticket raid', () => {
  for (const id of Object.keys(rooms)) {
    const g = enter(id, 3, true, 'marshal')
    wait(g, () => g.raidEvent || g.pressure?.event || g.pressure?.fuse)
    assert.equal(g.raidEvent?.kind, 'marshal')
    assert.ok(g.siding.approach?.over)
  }
})
