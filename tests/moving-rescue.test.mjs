import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh, home } from '../catalog.js'
import { stage, start, deck } from '../run.js'
import { api, step } from '../sim.js'
import { exchange } from '../showdown.js'
import { reviveTime } from '../pressure.js'

function setup(job, id, rescues = 0) {
  const g = start(396542, ['rivet', 'scatter'], fresh(), false, false, { difficulty: 0 })
  g.level = 5
  stage(g, { job, scene: home[job] ?? 0, mod: 'normal' })
  const p = g.players[id],
    q = g.players[1 - id]
  g.clock = 2
  if (job === 'kraken') {
    const boss = g.foes.find((e) => e.boss)
    boss.hp = Math.ceil(boss.max * 0.45)
    exchange(g, api, () => assert.fail('unexpected kill'))
    assert.ok(g.show.tide)
    g.show.age = 2.9
    g.show.tide.water = g.show.tide.top
  } else if (job === 'escape') {
    g.foes = []
    g.drops = []
    g.fire = -500
  }
  g.rescues = rescues
  p.hp = 0
  p.x = q.x = 130
  p.y = q.y = deck - 10
  p.vx = q.vx = p.vy = q.vy = 0
  q.inv = 3
  return {
    g,
    p,
    q,
    go: (u = {}, v = {}) =>
      step(
        g,
        g.players.map((z) => ({ ...blank(), ...(z === p ? u : v) })),
      ),
  }
}

function arena(job, id, paid = 0) {
  const pair = setup(job, id, paid)
  const { g, p, q } = pair
  // Keep the arena and the two real control paths. Isolate the pickup
  // from unrelated AI damage, recoil and moving platforms.
  for (const e of g.foes) e.warn = 20
  g.tiles = []
  g.drops = []
  q.inv = 20
  p.downAt = 0
  return pair
}

test('Both seats can meet overhead, with the full hold and the same heart costs', () => {
  for (const job of ['twins', 'marshal']) for (const id of [0, 1]) for (const paid of [0, 1]) {
    const { g, p, q, go } = arena(job, id, paid)
    const hp = q.hp
    const approach = () => {
      // A helper dropping through the upper platform directly overhead.
      Object.assign(q, { x: p.x + 8, y: 100, ground: false, vy: 80 })
      go({ move: 1 })
    }
    for (let i = 0; i < 40 && !p.revive; i++) approach()
    assert.ok(p.revive > 0 && !p.ground && Math.hypot(q.x - p.x, q.y - p.y) < 34)
    assert.equal(p.stand, null)
    for (let i = 1; i < Math.round(reviveTime / api.dt); i++) {
      assert.deepEqual([p.hp, q.hp], [0, hp])
      approach()
    }
    assert.deepEqual([p.hp, q.hp, g.rescues], [paid ? 1 : 2, hp - paid, paid + 1])
    assert.equal(p.downAt, undefined)
    assert.equal(p.inv, 1.15)
  }
})

test('A high platform, held trigger or last heart cannot be used to force a donation', () => {
  for (const why of ['perch', 'fire', 'last', 'idle']) {
    const { g, p, q, go } = arena('marshal', 0, 1)
    const hp = why === 'last' ? 1 : 4
    q.hp = hp
    if (why === 'perch') g.tiles.push({ x: 90, w: 95, y: 160 })
    for (let i = 0; i < 130; i++) {
      Object.assign(q, { x: p.x, y: 150, ground: why === 'perch', vy: 0, vx: 0, ready: 1 })
      go({ hold: why !== 'idle' }, { fire: why === 'fire' })
    }
    assert.deepEqual([p.y, p.revive, p.hp, q.hp, g.rescues], [deck - 10, 0, 0, hp, 1])
  }
})

test('A real hit or a teleport breaks an airborne hold with no progress or health carried over', () => {
  for (const interrupted of ['hit', 'teleport', 'fire']) {
    const { g, p, q, go } = arena('twins', 1, 1)
    for (let i = 0; i < 55; i++) {
      Object.assign(q, { y: 130, vy: 60, ground: false })
      go({ hold: true })
    }
    assert.ok(p.revive > 0.4)
    const hp = q.hp
    if (interrupted === 'hit') {
      q.inv = 0
      api.hurt(g, q, q.x + 20)
      g.freeze = 0
    } else if (interrupted === 'teleport') q.x = 490
    go({ hold: true }, { fire: interrupted === 'fire' })
    assert.deepEqual([p.hp, p.revive, q.hp, g.rescues], [0, 0, hp - Number(interrupted === 'hit'), 1])
  }
})

test('A missed pickup lets the fallen pilot run back without pulling a heart or crossing a gap', () => {
  for (const id of [0, 1]) {
    const { g, p, q, go } = arena('marshal', id, 1)
    q.x = 420
    const before = p.x
    p.downAt = g.clock
    for (let i = 0; i < 210; i++) go({ move: 1 })
    assert.equal(p.x, before)
    for (let i = 0; i < 120; i++) go({ move: 1 })
    assert.deepEqual([q.x - p.x, p.hp, p.revive], [38, 0, 0])
    p.x = 90
    g.gaps = [{ x: 150, w: 75 }]
    for (let i = 0; i < 60; i++) go({ move: 1 })
    assert.equal(p.x, 150)
    stage(g, { job: 'twins', mod: 'normal', scene: home.twins })
    assert.equal(p.downAt, undefined)
  }
})

test('A boss KO clears the frozen muzzle, flashing helmet, slam and stale platform', () => {
  const { g, p } = arena('twins', 0)
  Object.assign(p, { hp: 1, inv: 0, fireAnim: 1, y: 90, stand: {}, slam: true, airJump: 1 })
  api.hurt(g, p, p.x + 30)
  assert.deepEqual([p.hp, p.inv, p.flash, p.fireAnim, p.vx, p.vy], [0, 0, 0, 0, 0, 0])
  assert.deepEqual([p.stand, p.ground, p.slam, p.airJump, p.downAt], [null, true, false, 0, g.clock])
})

test('Either pilot can meet a runner on Escape and travel through a full first rescue', () => {
  for (const id of [0, 1]) {
    const { g, p, q, go } = setup('escape', id)
    const hp = q.hp
    for (let i = 0; i < Math.round(reviveTime / api.dt); i++) {
      assert.equal(p.hp, 0)
      go({ move: 1 }, { move: 1 })
    }
    assert.ok(q.x > 260 && Math.abs(p.x - q.x) < 34)
    assert.deepEqual([p.hp, q.hp, g.rescues], [2, hp, 1])
  }
})

test('The flood brings a first rescue to the surface for either seat', () => {
  for (const id of [0, 1]) {
    const { g, p, q, go } = setup('kraken', id)
    const y = g.show.tide.water - 10
    q.y = y
    go()
    assert.equal(p.y, y)
    assert.ok(p.revive > 0)
    assert.equal(p.stand, null)
    q.flash = 0.12
    go()
    assert.equal(p.revive, 0)
    assert.equal(g.rescues, 0)
    assert.equal(p.hp, 0)
  }
})

test('A hit or separation breaks a moving rescue. Stopping fire cannot pull a paid rescue along', () => {
  for (const job of ['escape', 'kraken']) {
    const { p, q, go, g } = setup(job, 1, 1)
    const hp = q.hp
    go()
    assert.ok(p.revive > 0)
    assert.equal(p.y, deck - 10)
    q.x += 36
    go()
    assert.equal(p.revive, 0)
    assert.equal(p.x, 130)
    assert.deepEqual([p.hp, q.hp, g.rescues], [0, hp, 1])
  }
  const { p, q, go } = setup('escape', 0)
  go()
  q.x += 70
  go()
  assert.equal(p.revive, 0)
  assert.equal(p.hp, 0)
})

test('Storm damage cannot claim a setup, finish a team play or pass a wreck for the first pilot', () => {
  const g = start(310004, ['rivet', 'scatter'], fresh(), false, false)
  const [p, q] = g.players
  const e = g.foes.find((e) => !e.object && !e.boss)
  e.warn = 0
  api.damage(g, e, 1, p, 'thunder')
  assert.equal(e.hitByOne, undefined)
  api.damage(g, e, 1, q, 'shot')
  api.damage(g, e, e.hp, p, 'thunder')
  assert.equal(e.hp, 0)
  assert.equal(e.wreckOwner, undefined)
  assert.ok(!g.teamFinishes)
})
