import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { blank, fresh, home } from '../catalog.js'
import { step, api } from '../sim.js'
import { exchange } from '../showdown.js'
import { rivalCue, showField } from '../show-view.js'
import { drill, flood, swarm, echo } from '../foundry-acts.js'
import { diveY, floatHeight, crackKick, advanced } from '../reprisals.js'

const acts = { digger: drill, kraken: flood, queen: swarm, oracle: echo }
function room(job, tier = 2, index = 2, seed = 173) {
  const g = start(seed, ['rivet', 'scatter'], fresh(), false, true, { difficulty: tier })
  g.level = 11
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = g.time = 2
  g.drops = []
  for (const p of g.players) {
    p.x = p.id ? 408 : 104
    p.vx = 0
    p.hp = p.max
    p.inv = 0
  }
  const e = g.foes.find((b) => b.boss)
  e.hp = Math.ceil(e.max * 0.45)
  exchange(g, api, assert.fail)
  const s = g.show
  if (index) {
    s.index = index
    s.hot = true
    acts[job].start(g, s, e, api)
  }
  return { g, s, e }
}
function until(g, stop, control = () => blank()) {
  for (let i = 0; i < 700; i++) {
    if (stop()) return
    assert.equal(g.mode, 'play')
    assert.ok(g.show)
    step(g, g.players.map(control))
  }
  assert.fail('Timed out during ' + g.job)
}
test('No reprisal in a demonstration or on Easy. Normal waits through two rounds.', () => {
  for (const job of Object.keys(acts)) {
    for (const [tier, index] of [
      [0, 3],
      [1, 0],
      [1, 1],
      [2, 0],
      [3, 0],
    ]) {
      const { s } = room(job, tier, index)
      assert.equal(advanced(s), false)
      assert.ok(!s.bore?.firstCut && !s.tide?.buoys && !s.hive?.nests.some((n) => n.swing))
      assert.ok(!s.sky?.tracks.some((r) => Number.isFinite(r.nextNova) || Number.isFinite(r.rayAt)))
    }
    assert.ok(advanced(room(job, 1, 2).s))
  }
})
test('A buried crystal locks before the kick. Even two kicks cost one spring and prevent its burst.', () => {
  const { g, s } = room('digger')
  const [p, q] = g.players
  q.x = p.x
  until(g, () => s.bore.cores?.length)
  assert.equal(s.bore.cores.length, 1)
  const k = s.bore.cores[0],
    charge = p.springs + q.springs
  assert.ok(k.due - k.at >= 0.94)
  step(
    g,
    g.players.map(() => ({ ...blank(), kick: true })),
  )
  assert.equal(p.springs + q.springs, charge - 1)
  assert.ok(k.done && !k.popped)
  assert.ok(p.vy < 0)
  until(g, () => s.age > k.due + 0.15)
  assert.ok(!k.popped)
})
test('An unbroken core holds its angle and cannot be kicked after it erupts', () => {
  const { g, s } = room('digger')
  until(g, () => s.bore.cores?.length)
  const k = s.bore.cores[0]
  const fixed = [k.x, k.lean, k.due]
  until(
    g,
    () => k.popped,
    () => ({ ...blank(), move: 1 }),
  )
  assert.deepEqual([k.x, k.lean, k.due], fixed)
  assert.equal(crackKick(g, s, { x: k.x, y: 231, springs: 2, dashCD: 0 }), false)
  until(g, () => s.bore.borers?.length)
  const b = s.bore.borers[0]
  assert.ok(b.due - b.at >= 0.879)
  const target = b.x
  until(
    g,
    () => b.done,
    () => ({ ...blank(), move: -1 }),
  )
  assert.equal(b.x, target)
})
test('Both mines follow the forecast curve. A real valve kick shuts every vent.', () => {
  const { g, s } = room('kraken')
  const v = s.tide,
    q = v.buoys
  assert.ok(q.split && q.launch - q.at >= 0.95)
  assert.ok(Math.abs(floatHeight(q, 0.5, 0) - floatHeight(q, 0.5, 1)) > 40)
  until(g, () => q.vents?.length)
  assert.ok(q.vents.every((k) => k.due - k.at >= 1))
  const p = g.players[0]
  p.x = v.x
  p.y = v.y
  p.inv = 0
  p.dashCD = 0
  p.springs = 1
  assert.equal(rivalCue(g).calls[0], 'KICK')
  step(g, [{ ...blank(), kick: true }, blank()])
  assert.ok(q.done && v.drain)
  assert.equal(q.vents.length, 0)
  assert.equal(p.springs, 0)
})
test('Banked dives follow the marked path and only unbroken cells launch a second brood', () => {
  const banks = new Set()
  for (const seed of [13, 14, 15, 16]) {
    const { g, s, e } = room('queen', 2, 2, seed)
    const h = s.hive
    for (const p of g.players) p.inv = 15
    assert.ok(h.nests.every((n) => n.swing > 0))
    until(g, () => h.sting)
    const q = h.sting
    banks.add(q.bank)
    assert.ok(q.bank >= 0.25 && q.bank <= 0.77)
    until(g, () => s.age > q.at + q.lead + q.span * 0.4)
    const u = (s.age - q.at - q.lead) / q.span
    assert.ok(Math.abs(e.y - diveY(q, u)) < 1e-5)
    until(g, () => q.brood)
    assert.ok(
      q.brood.length &&
        q.brood.every(
          (b) => b.at - s.age > 1.2 && h.nests.some((n) => n.hatched && n.cell === b.cell),
        ),
    )
  }
  assert.equal(banks.size, 4)
})
test('A beam or nova only uses old positions. Each pilot gets one threat and rewind retires both.', () => {
  const { g, s } = room('oracle')
  for (const p of g.players) p.inv = 15
  const m = s.sky
  assert.equal(m.goal, 3)
  const beam = m.tracks.find((r) => isFinite(r.rayAt))
  const nova = m.tracks.find((r) => isFinite(r.nextNova))
  assert.notEqual(beam.id, nova.id)
  until(g, () => beam.chord && nova.nova)
  const ray = beam.chord,
    burst = nova.nova
  assert.ok(ray.due - ray.start >= 54 && burst.due - burst.start >= 54)
  assert.ok(nova.frames.slice(0, burst.start + 1).some((f) => f.x === burst.x && f.y === burst.y))
  const points = [ray.x, ray.y, ray.cos, ray.sin, burst.x, burst.y]
  until(
    g,
    () => m.frame > ray.due,
    () => ({ ...blank(), move: 1 }),
  )
  assert.deepEqual([ray.x, ray.y, ray.cos, ray.sin, burst.x, burst.y], points)
  until(g, () => m.rewind)
  assert.ok(m.tracks.every((r) => !r.nova && !r.chord))
})
test('Advanced cues stay within the existing title strip and draw finite geometry at every step', () => {
  const c = {
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x + y + w + h))
    },
  }
  for (const job of Object.keys(acts)) {
    const { g, s } = room(job, 3)
    for (const p of g.players) p.inv = 20
    until(g, () => {
      if (s.index !== 2) return true
      const cue = rivalCue(g)
      assert.ok(cue.action.length <= 19 && cue.progress >= 0 && cue.progress <= 1, job)
      showField(c, g)
      return false
    })
  }
})
