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
  } else {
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
