import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, home } from '../catalog.js'
import { stage } from '../run.js'
import { api, shoot, step } from '../sim.js'
import { kickLoopBoss } from '../loop-boss.js'
import { punchTicket } from '../conductor.js'
import { startReplay } from './tour-kit.js'

function advance(g, ready) {
  for (let i = 0; i < 480 && !ready(); i++) {
    step(
      g,
      g.players.map(() => blank()),
    )
    g.sounds.length = 0
  }
  assert.ok(ready(), g.job + ' never reached ' + String(ready))
}

function arena(job, id = 0, solo = false) {
  const g = startReplay(3615627, solo ? ['rivet'] : ['rivet', 'rivet'], { difficulty: 1 })
  g.loop = 1
  g.pursuers = []
  g.level = job === 'conductor' ? 23 : 17
  stage(g, { job, scene: home[job], mod: 'normal' })
  const e = g.foes[0],
    s = g.conductor || g.loopBoss
  const gunner = g.players[id],
    runner = solo ? gunner : g.players[1 - id]
  // Keep unrelated column and sweep damage out of the repair accounting.
  for (const p of g.players) p.inv = 12
  api.damage(g, e, e.max * 10, runner, 'shot')
  assert.equal(e.stored, e.max)
  return { g, e, s, gunner, runner }
}

function ready({ g, s, runner }) {
  if (g.conductor) {
    advance(g, () => s.tickets.length === g.players.length && s.tickets.every((q) => q.live))
    return s.tickets.find((q) => q.owner === runner.id)
  }
  advance(g, () => s.locked && (s.kind === 'kiln' ? s.t >= s.cool : s.targets[0].live))
  return s.targets[0]
}

// Keep a reference to the round even after projectiles() removes it.
// A negative control must actually connect with the boss.
function fire({ g, e, gunner }, kind = 'manual') {
  const before = g.teamFinishes
  const dir = e.x < 256 ? -1 : 1
  Object.assign(gunner, { x: e.x - dir * (e.r + 9), y: e.y, vx: 0, vy: 0 })
  if (kind === 'mirror') g.m.mirror = 1
  const aim = (kind === 'mirror' ? -dir : dir) > 0 ? 0 : Math.PI
  const volley = kind === 'echo' ? { canSetUp: true } : {}
  shoot(g, gunner, aim, kind === 'echo', false, volley, kind === 'auto')
  const b = g.shots.at(-1)
  assert.equal(b.p, gunner)
  advance(g, () => b.hits.includes(e.uid))
  assert.equal(g.teamFinishes, before)
}

function kick({ g, runner }, q) {
  Object.assign(runner, { x: q.x, y: q.y, vx: 0, vy: 0 })
  assert.ok((g.conductor ? punchTicket : kickLoopBoss)(g, runner, api))
  assert.ok(q.sent != null)
}

for (const job of ['kiln', 'kestrel', 'conductor']) {
  test(job + ' lets either gunner set up a live return even with a full damage bank', () => {
    for (const id of [0, 1]) {
      const a = arena(job, id)
      const { g, e, s, gunner, runner } = a
      const q = ready(a)
      fire(a)
      gunner.hp -= 2
      gunner.cracks = 2
      runner.cracks = 0
      const hp = g.players.map((p) => p.hp)
      runner.coreCD = gunner.coreCD = 4
      kick(a, q)
      assert.equal(g.teamFinishes, 1)
      assert.deepEqual(
        g.players.map((p) => p.hp),
        hp,
      )
      assert.deepEqual([gunner.cracks, runner.cracks], [1, 0])
      assert.deepEqual([runner.coreCD, gunner.coreCD], [3.4, 3.4])
      assert.deepEqual([runner.springs, gunner.springs, g.spent], [1, 2, 1])
      assert.equal(e.hp, e.max)
      assert.equal(e.stored, e.max)
      if (g.conductor) advance(g, () => q.done)
      assert.equal(g.fx.filter((f) => f.type === 'ring' && f.paired).length, 1)
      if (!g.conductor) advance(g, () => s.turn === 1)
      // One ticket pays half of one seal. A loop return pays one seal.
      assert.equal(e.hp, g.conductor ? e.max - Math.ceil(e.max / 12) : Math.ceil((e.max * 5) / 6))
      assert.equal(e.stored, e.hp)
    }
  })
}

test('Only a recent manual hit by a living partner qualifies for a ticket setup', () => {
  for (const kind of ['solo', 'self', 'down', 'stale', 'auto', 'mirror', 'echo', 'red']) {
    const a = arena('conductor', 0, kind === 'solo')
    const { g, s, gunner, runner } = a
    if (kind === 'red') {
      advance(g, () => s.lit && s.t >= 1.38)
      fire(a)
      assert.ok(s.lit)
    }
    const q = ready(a)
    if (kind !== 'red') fire(kind === 'self' ? { ...a, gunner: runner } : a, kind)
    if (kind === 'stale') {
      const hit = g.clock
      advance(g, () => g.clock - hit > 0.9)
    }
    if (kind === 'down') gunner.hp = 0
    runner.coreCD = 4
    kick(a, q)
    assert.equal(g.teamFinishes || 0, 0, kind)
    assert.equal(runner.coreCD, 4, kind)
    assert.equal(runner.springs, 1, kind)
  }
})

test('Both pilots can return a ticket, with one team play per round and repair priority for the kicker', () => {
  const a = arena('conductor')
  const { g, s, gunner, runner } = a
  ready(a)
  fire(a)
  fire({ ...a, gunner: runner })
  for (const p of g.players) {
    p.hp -= 2
    p.cracks = 2
    p.coreCD = 4
  }
  kick(a, s.tickets[1])
  assert.deepEqual([runner.cracks, gunner.cracks], [1, 2])
  kick({ ...a, runner: gunner }, s.tickets[0])
  assert.equal(s.returned, 2)
  assert.equal(g.teamFinishes, 1)
  assert.deepEqual([runner.cracks, gunner.cracks], [1, 1])
  assert.deepEqual([runner.springs, gunner.springs], [1, 1])
  assert.deepEqual([runner.coreCD, gunner.coreCD], [3.4, 3.4])
  assert.equal(s.tickets.filter((q) => q.paired).length, 1)
  advance(g, () => s.round === 1)
  const next = ready(a)
  fire(a)
  kick(a, next)
  assert.equal(g.teamFinishes, 2)
  assert.ok(next.paired)
})

test('A partner can finish a Kiln setup by landing on an ingot without paying for a kick', () => {
  const a = arena('kiln')
  const { g, s, runner } = a
  const q = ready(a)
  fire(a)
  Object.assign(runner, { x: q.x, y: q.y - 33, vy: 122, vx: 0, ground: false, stand: null })
  step(g, [blank(), blank()])
  assert.equal(q.owner, runner.id)
  assert.ok(q.sent != null && runner.vy < 0)
  assert.equal(s.parries, 1)
  assert.equal(g.teamFinishes, 1)
  assert.equal(runner.springs, 2)
  assert.equal(g.spent || 0, 0)
})

test('A recent recharge suppresses the cooldown bonus without hiding a shared return', () => {
  const a = arena('conductor')
  const { g, gunner, runner } = a
  const q = ready(a)
  fire(a)
  const lastCharge = (g.teamChargeAt = g.time - 1)
  runner.coreCD = gunner.coreCD = 4
  kick(a, q)
  assert.ok(q.paired)
  assert.equal(g.teamFinishes, 1)
  assert.equal(g.teamChargeAt, lastCharge)
  assert.deepEqual([runner.coreCD, gunner.coreCD], [4, 4])
})
