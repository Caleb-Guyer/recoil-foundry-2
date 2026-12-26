import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, blank } from '../catalog.js'
import { start, addFoe } from '../run.js'
import { api, shoot, projectiles } from '../sim.js'
import { pathHooks } from '../gun-paths.js'
import { weaponHooks } from '../weaponry.js'

function setup(gun, evolution, m = {}) {
  const g = start(141, [gun], fresh(), false, false)
  Object.assign(g, { arena: true, foes: [], enemy: [], left: 8, right: 504, cam: 0,
    ceiling: 12, lift: 0, clock: 1, cargo: {}, m })
  const p = g.players[0]
  Object.assign(p, { x: 105, y: 167, ground: false, angle: 0, face: 1, evolution })
  weaponHooks.stage(g)
  pathHooks.stage(g)
  const e = addFoe(g, 'wasp', 242, 167)
  Object.assign(e, { hp: 1e5, max: 1e5, r: 15 })
  return { g, p, e }
}

test('Corner Pocket respects purchased banks and only plants one post per target on free returns', () => {
  function volley(path, bounce, posts) {
    const { g, p, e } = setup('rail', path, { bounce, wp_post: posts, wp_post2: posts })
    e.boss = true
    shoot(g, p, 0)
    for (let i = 0; i < 140; i++) {
      g.clock += api.dt
      weaponHooks.tick(g, p, blank(), api)
      projectiles(g)
    }
    return e.max - e.hp
  }
  for (const paid of [false, true]) {
    const direct = volley(null, paid, false)
    const guided = volley('bankrobber', paid, false)
    assert.ok(guided > direct && guided < 1.5 * direct)
    const extra = volley('bankrobber', paid, true) - guided
    assert.ok(Math.abs(extra - (volley(null, paid, true) - direct)) < 0.01)
  }
})

test('Storm Loom trips after three distinct volleys even when fire stays held', () => {
  const { g, p, e } = setup('rail', 'stormloom')
  for (let i = 1; i <= 3; i++) {
    const b = { p, volley: {} }
    for (let j = 0; j < 5; j++) pathHooks.hit(g, b, e, api)
    pathHooks.after(g, p, { fire: true }, api)
    assert.equal(e.hp < e.max, i === 3)
    g.clock += 0.6
  }
  assert.deepEqual(p.pathState.pins, [])
})

test('a grounded Buckshot blast can prime exactly one Aftershock landing', () => {
  const { g, p, e } = setup('scatter', 'aftershock')
  p.ground = true
  e.x = p.x + 60
  shoot(g, p, 0)
  g.clock += 0.05
  pathHooks.jump(g, p, api)
  pathHooks.land(g, p, 210, api)
  assert.ok(e.hp < e.max)
  const hp = e.hp
  pathHooks.jump(g, p, api)
  pathHooks.land(g, p, 210, api)
  assert.equal(e.hp, hp)
})

test('a direct Sun Skipper hit can start a skip but never cancels paid penetration', () => {
  for (const pierce of [false, true]) {
    const { g, p, e } = setup('forge', 'sunskip', { pierce })
    shoot(g, p, 0)
    const b = g.shots[0], damage = b.d
    for (let i = 0; i < 24; i++) projectiles(g)
    assert.ok(e.hp < e.max && !b.remove)
    assert.equal(!!b.dropped, !pierce)
    assert.equal(b.d === damage, pierce)
  }
})

test('Silver Dollar rewards a high bank without multiplying damage through rapid ground taps', () => {
  const { g, p, e } = setup('twin', 'bankheist')
  function bank(pause, height) {
    g.clock += pause
    const old = e.hp
    pathHooks.jump(g, p, api)
    p.pathState.coins[0].y -= height
    pathHooks.fire(g, p, {}, api)
    return old - e.hp
  }
  const opening = bank(1, 0)
  assert.ok(opening > 0)
  assert.ok(bank(0.2, 0) < opening / 3)
  assert.ok(bank(1, 48) > opening)
})

test('rapid dive cycles retain both Scissor Lift blades but reward full jumps more', () => {
  const { g, p } = setup('saw', 'scissorlift')
  function snap(delay) {
    g.clock += delay
    pathHooks.jump(g, p, api)
    pathHooks.land(g, p, 250, api)
    const shots = g.shots.splice(0)
    assert.equal(shots.length, 2)
    return shots[0].d
  }
  const full = snap(1)
  assert.ok(snap(0.2) < full / 3)
  assert.equal(snap(1), full)
})
