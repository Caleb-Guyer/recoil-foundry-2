import test from 'node:test'
import assert from 'node:assert/strict'
import { fit, start, stage } from '../run.js'
import { blank, fresh, home } from '../catalog.js'
import { damage, step, api } from '../sim.js'
import { backfire, drawBackfire } from '../backfire.js'
import { drawHeart, circuit } from '../heart.js'

const surface = {
  fillRect(...args) {
    assert.ok(args.every(Number.isFinite))
  },
}
const fight = (job, crew = 2, totalLegs = 24) => {
  const g = start(5743, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs })
  g.level = totalLegs - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  const [e] = g.foes,
    [p, q] = g.players
  const tick = (ids = []) =>
    step(
      g,
      g.players.map((u) => ({ ...blank(), kick: ids.includes(u.id) })),
    )
  return { g, e, p, q, tick }
}
for (const job of ['boss', 'ghost']) {
  test(
    job + ' charges only an exposed segment and preserves the frost multiplier exactly once',
    () => {
      const { g, e, p, tick } = fight(job, 1)
      g.firstBoss = 'baron'
      damage(g, e, 1e7, p)
      assert.ok(e.duel)
      const hp = e.hp
      damage(g, e, 1e7, p)
      assert.ok(!e.charge)
      if (g.brake) {
        p.x = g.brake.x
        p.y = g.brake.y
      }
      for (let f = 0; f < 40; f++) tick()
      for (const lamp of g.foes.filter((f) => f.lamp)) damage(g, lamp, 1e7, p)
      for (let f = 0; f < 8; f++) tick()
      assert.ok(!g.brake && !e.shroud && e.duel)
      e.ice = 8
      damage(g, e, 80, p, 'shot')
      assert.equal(e.charge, 100)
      assert.equal(e.hp, hp)
      for (let f = 0; f < 320 && e.duel; f++) tick()
      assert.equal(e.hp, hp - 100)
      assert.equal(e.charge, 0)
      assert.ok(!e.loaded && !e.backfire && !g.wreckAt)
    },
  )
  test(job + ' cannot lose either coil to overflow or damage from outside a lit zone', () => {
    const { g, e, p, q, tick } = fight(job)
    e.phase = e.brakes = 2
    p.x = q.x = 256
    const reserve = Math.ceil(e.max * 0.14)
    damage(g, e, 1e9, p)
    const h = e.heart
    assert.equal(e.hp, reserve)
    assert.equal(h.hp[0] + h.hp[1], reserve)
    const move = (j) => {
      p.x = j === 0 ? 166 : j === 1 ? 346 : 256
      p.y = j === 0 ? 110 : j === 1 ? 185 : 150
      assert.equal(circuit(e, p), j)
    }
    for (let j of [0, 1]) {
      move(j)
      damage(g, e, 1e9, p)
      assert.equal(e.hp, reserve)
    }
    for (let f = 0; f < 220 && !h.ready.every(Boolean); f++) {
      tick()
      drawHeart(surface, g, e)
      if (h.frame === 48) assert.equal(h.ready.filter(Boolean).length, 1)
    }
    assert.ok(h.ready.every(Boolean))
    q.hp = 0
    move(-1)
    damage(g, e, 1e9, p)
    assert.equal(e.hp, reserve)
    move(0)
    damage(g, e, 1e9, p)
    damage(g, e, 1e9, p)
    assert.equal(e.hp, h.max[1])
    assert.equal(h.hp[0], 0)
    move(1)
    damage(g, e, 1e9, p)
    assert.equal(e.hp, 0)
    for (let f = 0; f < 15; f++) tick()
    assert.equal(g.finale.phase, 3)
    assert.ok(g.wreckAt != null && !g.finale.escaped && !g.finale.heart)
  })
  test(job + ' ends Express combat at zero without a split heart', () => {
    const { e, p, g, tick } = fight(job, 2, 10)
    e.phase = e.brakes = 2
    damage(g, e, 1e9, p)
    for (let i = 0; i < 12; i++) tick()
    assert.ok(!e.heart && !e.hp)
    assert.equal(g.finale.phase, 3)
  })
}
test('Green needs a split, the whole crew gets a warning and one kick covers the pair', () => {
  for (const job of ['ghost', 'boss']) {
    const { g, e, p, q } = fight(job)
    g.seed = 0
    const s = { duo: true, phase: 1 }
    p.x = 90
    q.x = 92
    e.duel = {}
    e.loaded = true
    const run = () => backfire(g, e, s, api)
    for (let i = 0; i < 76; i++) {
      assert.ok(!run())
      assert.ok(e.backfire.sealed && !e.backfire.open)
      if (i === 44) assert.equal(g.hitsTaken, 0)
      drawBackfire(surface, e)
    }
    assert.equal(g.damageTaken, 4)
    for (let i = 0; i < 42; i++) run()
    assert.ok(e.backfire.split && !e.backfire.open)
    q.x = 400
    run()
    assert.ok(e.backfire.open)
    damage(g, e, 42, p, 'kick')
    assert.ok(e.backfire.cancelled && !e.backfire.broken)
    for (let n = 0; n < 33; n++) run()
    assert.equal(g.damageTaken, 4)
    q.hp = 0
    assert.ok(run())
  }
})
test('An unassisted pair can trade real kick inputs for a clean Backfire cancel', () => {
  const { g, e, p, q, tick } = fight('boss')
  // Only the starting pose is staged. The attack, spring costs, pilot
  // motion, timing and trigger detection run through the actual game.
  g.seed = 8
  e.brakes = 1
  e.hp = Math.ceil(e.max * 0.66)
  e.duel = { mainSet: true, wave: { done: true } }
  e.loaded = true
  e.charge = e.hp - Math.ceil(e.max * 0.32)
  e.charger = 0
  p.x = 201
  q.x = 384
  const fired = []
  for (let i = 0; i < 430 && e.brakes === 1; i++) {
    const h = e.backfire
    let ids = []
    if (h?.open && h.age === h.lead - 13) {
      const j = h.first == null ? 1 : 0
      ids = [j]
      fired.push(j)
    }
    const u = g.players.map((w) => ({
      ...blank(),
      jump: h?.highLow && h.split && w.id === 0 && w.ground,
      hold: !!h?.highLow && w.id === 0 && !!h.split,
      move: w.id === 0 && w.x < 342 && h?.first === 1 && h?.linked ? 1 : 0,
      kick: ids.includes(w.id),
    }))
    step(g, u)
  }
  assert.equal(e.brakes, 2, JSON.stringify([fired, g.kicks, g.mode, g.clock, p.x, q.x]))
  assert.deepEqual(fired, [1, 0])
  assert.equal(g.kicks, 2)
  assert.equal(g.spent, 2)
  assert.ok(!g.wreckAt && g.brake && e.duel)
})
test('A returning Flywheel can hit both Lantern coils from the corresponding firing lanes', () => {
  for (const j of [0, 1]) {
    const { g, e, p, tick } = fight('ghost', 1)
    p.gun = 'maul'
    fit(g, 'return')
    e.phase = 2
    damage(g, e, e.max, p)
    for (let i = 0; i < 190 && !e.heart.ready.every(Boolean); i++) tick()
    const h = e.heart
    assert.equal(e.x, 256)
    assert.ok(h.ready.every(Boolean))
    Object.assign(p, { x: j ? 346 : 166, y: 140, vx: 0, vy: 0, ground: false })
    for (let i = 0; i < 8; i++) step(g, [{ ...blank(), fire: true }])
    assert.ok(h.hp[j] < h.max[j])
    assert.equal(h.hp[1 - j], h.max[1 - j])
  }
})
test('A dual overload splits the same two coils and keeps them live through four aimed volleys', () => {
  for (const job of ['boss', 'ghost']) {
    const { g, e, p, tick } = fight(job)
    e.phase = e.brakes = e.overloads = 2
    damage(g, e, e.max, p)
    const h = e.heart
    assert.ok(h.overdrive)
    for (const pilot of g.players) pilot.inv = 10
    for (const turn of [0, 1, 2, 3]) {
      for (let f = 0; f < 140 && !(h.turn === turn && h.age === h.lead); f++) tick()
      assert.equal(h.turn, turn)
      assert.equal(h.twin, turn % 2 === (h.doubleFirst ? 0 : 1))
      if (job === 'ghost') assert.equal(h.targets.length, 3)
      const side = (h.first + turn) % 2
      const fire = () => {
        p.x = side ? 382 : 130
        p.y = side ? 199 : 91
        damage(g, e, e.max, p)
      }
      const hp = e.hp
      fire()
      assert.equal(e.hp, hp)
      assert.equal(g.wreckAt, null)
      for (let f = 0; f < 28 && h.live; f++) tick()
      fire()
      assert.equal(h.hp[side], turn < 2 ? h.max[side] / 2 : 0)
      assert.equal(e.hp, h.hp[0] + h.hp[1])
      if (turn < 3) assert.ok(e.hp > 0)
    }
    assert.equal(e.hp, 0)
    for (let f = 0; f < 12; f++) tick()
    assert.ok(g.wreckAt && !g.finale.heart && !g.finale.drive)
  }
})
test('The charged sky pattern locks at the bell, and cannot strand a lone pilot on the next beat', () => {
  const { g, e, p, q, tick } = fight('ghost')
  e.phase = 1
  damage(g, e, e.max, p)
  for (let i = 0; i < 40; i++) tick()
  for (const f of g.foes.filter((f) => f.lamp)) damage(g, f, 1e5, p)
  for (let i = 0; i < 10; i++) tick()
  const old = e.prism.gems.map((m) => [m.x, m.y])
  damage(g, e, e.max, p)
  assert.ok(e.loaded)
  tick()
  assert.deepEqual(
    e.prism.gems.map((m) => [m.x, m.y]),
    old,
  )
  for (let i = 0; i < 86 && e.prism.beat === 0; i++) tick()
  assert.ok(e.prism.high && e.prism.gems.every((m) => m.y === 91))
  q.hp = 0
  for (let i = 0; i < 90 && e.prism.beat === 1; i++) tick()
  assert.ok(!e.prism.risen && e.prism.gems.some((m) => m.y === 220))
})
