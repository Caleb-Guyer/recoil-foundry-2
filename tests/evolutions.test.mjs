import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { api, step } from '../sim.js'
import { addFoe, start } from '../run.js'
import { freightHooks, freightPairs, freightItems, tickCargo, loadCargo } from '../freight.js'
import { stockHooks, tickStock } from '../stock.js'
import { boxHooks, tickBoxes } from '../boxcars.js'
import {
  evolved,
  evolutions,
  evolutionHooks as h,
  setupEvolutions,
  drawEvolutions,
  tickEvolutions,
} from '../evolutions.js'

function scene(cargo, mutations = []) {
  const g = start(81933, ['rivet', 'scatter'], fresh(), false, true, { mutations })
  const [p, q] = g.players
  Object.assign(g, { left: 8, right: 504, foes: [], drops: [], cargo: { ...g.cargo, ...cargo } })
  Object.assign(p, { x: 150, y: 166, ground: false, angle: 0, face: 1 })
  Object.assign(q, { x: 330, y: 166, ground: true, angle: Math.PI, face: -1 })
  function foe(x, y = p.y) {
    const e = addFoe(g, 'bull', x, y)
    e.hp = e.max = 2000
    return e
  }
  const advance = (n) => {
    for (let i = 0; i < n; i++) {
      g.clock += api.dt
      tickCargo(g, api)
      tickStock(g, api)
      tickBoxes(g, api)
      tickEvolutions(g, api)
    }
  }
  const fire = (pilot = p) => {
    for (const kit of [freightHooks, stockHooks, boxHooks, h])
      kit.fire(g, pilot, { a: pilot.angle }, api)
  }
  return { g, p, q, foe, advance, fire }
}

test('All 15 journal evolutions require both types and at least four copies in either order', () => {
  assert.equal(evolutions.length, 15)
  assert.equal(evolutions.length, freightPairs.length)
  assert.equal(new Set(evolutions.map(([name]) => name)).size, evolutions.length)
  assert.equal(evolved({}, 0), false)
  for (const [i, [id, other]] of freightPairs.entries()) {
    const [title, desc] = evolutions[i]
    assert.ok(title.length <= 16 && desc.length <= 37)
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++) {
        const g = { cargo: { [id]: a, [other]: b } }
        assert.equal(evolved(g, i), a > 0 && b > 0 && a + b >= 4, title)
      }
    const g = { cargo: { [id]: 2, [other]: 1 } }
    loadCargo(g, id)
    assert.ok(evolved(g, i))
    assert.equal(evolutions.filter((_, k) => evolved(g, k)).length, 1)
    assert.deepEqual(g.cargo, { [id]: 3, [other]: 1 })
  }
})

test('Return trip changes lanes once and cannot send another return train', () => {
  const { g, p, foe, advance } = scene({ whistle: 3, fuse: 1 })
  const target = foe(310, 66)
  for (let i = 0; i < 3; i++) freightHooks.kill(g, p, { x: 190, y: 176 }, 'shot', api)
  advance(30)
  const back = g.freightFX.filter((o) => o.dir === -1)
  assert.equal(back.length, 1)
  assert.equal(back[0].y, target.y)
  advance(90)
  assert.equal(target.max - target.hp, 49)
  assert.equal(g.freightFX.length, 0)
})

test('Wire saw cuts each foe once for the entire volley, even with three blades', () => {
  const { g, p, foe, fire, advance } = scene({ fork: 1, wheel: 3 })
  p.rig.travel = 175
  fire()
  const wired = g.shots.filter((b) => b.wire)
  assert.equal(g.shots.length, 3)
  assert.equal(wired.length, 1)
  wired[0].x = 287
  const struck = foe(232)
  const protectedFoe = foe(208)
  protectedFoe.warn = 1
  advance(5)
  assert.equal(struck.max - struck.hp, 30)
  assert.equal(protectedFoe.max, protectedFoe.hp)
})

test('Chrysalis grows with airtime and each pilot hatches only their own pods', () => {
  const { g, p, q, advance } = scene({ moth: 2, boot: 2 })
  h.jump(g, p, api)
  advance(48)
  h.jump(g, q, api)
  h.land(g, q, 97, api)
  assert.equal(g.shots.length, 1)
  assert.equal(g.shots[0].p, q)
  h.land(g, p, 109, api)
  h.land(g, p, 109, api)
  assert.equal(g.shots.filter((b) => b.p === p && b.smart && b.kind === 'moth').length, 3)
})

test('Cash out and Scrap King discharge together only on a paid kick', () => {
  const { g, p } = scene({ coin: 3 }, ['scrap', 'plain'])
  p.plating = 4
  stockHooks.collect(g, p, { kind: 'coin' }, api)
  const scrap = g.scrap
  p.springs = 0
  step(g, [{ ...blank(), kick: true }, blank()])
  assert.equal(g.stock[0].orbit.length, 1)
  step(g, [blank(), blank()])
  p.springs = 1
  step(g, [{ ...blank(), kick: true }, blank()])
  assert.equal(g.stock[0].orbit.length, 0)
  assert.equal(g.shots.filter((b) => b.source === 'cash' && b.banks === 2).length, 1)
  assert.ok(g.shots.some((b) => b.source === 'mutation'))
  assert.equal(p.plating, 0)
  assert.equal(p.springs, 0)
  assert.equal(g.scrap, scrap)
})

test('Undertow reaches both sides of a landing but needs a deployed kite', () => {
  const { g, p, foe, advance } = scene({ kite: 2, anchor: 2 })
  const left = foe(41, 142),
    right = foe(284, 140)
  advance(30)
  stockHooks.land(g, p, 201, api)
  h.land(g, p, 201, api)
  p.ground = true
  advance(42)
  assert.equal(left.max - left.hp, 30)
  assert.equal(right.max - right.hp, 30)
  h.land(g, p, 201, api)
  assert.equal(g.evo[0].waves.length, 0)
})

test('Blood bond splits damage once per volley and loses marks in two seconds', () => {
  const { g, p, foe, advance } = scene({ needle: 1, spool: 3 })
  const a = foe(195),
    b = foe(256)
  h.hit(g, { p, d: 50, volley: {} }, a, api)
  const volley = {}
  for (let i = 0; i < 7; i++) h.hit(g, { p, d: 50, volley }, b, api)
  assert.equal(a.max - a.hp, 21)
  advance(121)
  h.hit(g, { p, d: 50, volley: {} }, b, api)
  assert.equal(a.max - a.hp, 21)
})

test('Reprise records real ricochets but never echoes extra copies or repeats a main trigger', () => {
  const { g, p, q, fire, advance } = scene({ clap: 3 }, ['boiler', 'plain'])
  for (let i = 0; i < 4; i++) fire()
  fire(q)
  const attrs = { main: true, banks: 2, through: 3, boomer: true, volley: {} }
  for (let i = 0; i < 3; i++) api.round(g, p, p.x, p.y, i * 0.1, 500, 35, 'saw', attrs)
  api.round(g, p, p.x, p.y, 0, 500, 35, 'saw', { ...attrs, extra: true })
  api.round(g, q, q.x, q.y, 0, 500, 35, 'saw', attrs)
  advance(14)
  const copies = g.shots.filter((b) => b.source === 'replay')
  assert.equal(copies.length, 3)
  assert.ok(
    copies.every((b) => !b.main && b.p === p && b.banks === 2 && b.through === 3 && b.boomer),
  )
  assert.equal(g.evo[0].tape.length, 0)
  assert.equal(g.stock[0].turn, 4)
})

test('Tumbleweed keeps shooting, moves to a target and bites just once', () => {
  const { g, p, foe, advance } = scene({ seed: 3, bloom: 1 })
  const e = foe(263)
  stockHooks.kill(g, p, { x: 170, y: p.y }, 'shot', api)
  advance(82)
  assert.ok(g.stock[0].beds[0].x > 205)
  assert.equal(e.max - e.hp, 21)
  assert.ok(g.shots.length > 1)
})

test('Lighthouse sweeps a moving aim point and cannot melt the same target repeatedly', () => {
  const { g, fire, foe, advance } = scene({ lens: 3, prism: 1 })
  for (let i = 0; i < 5; i++) fire()
  const a = foe(220, 103),
    b = foe(321, 166)
  advance(4)
  assert.equal(a.max - a.hp, 29)
  advance(25)
  assert.equal(b.max - b.hp, 29)
  assert.equal(g.evo[0].beam, null)
})

test('Permafrost spreads the ice debuff only to active ordinary foes after a boil', () => {
  const { g, p, foe } = scene({ wick: 1, ice: 3 })
  const e = foe(178)
  const near = foe(224),
    boss = foe(225),
    far = foe(429),
    warn = foe(217)
  boss.boss = true
  warn.warn = 0.31
  const b = { p, x: e.x, y: e.y, vx: 1, vy: 0, volley: {}, cold: true }
  boxHooks.hit(g, b, e, api)
  h.hit(g, b, e, api)
  assert.ok(near.ice > 0 && near.hp < near.max)
  for (const other of [far, boss, warn]) assert.equal(other.ice, 0)
})

test('Royal guard flies from nest to pilot and expires after the nest', () => {
  const { g, p, foe, advance } = scene({ hive: 3 }, ['arsenal', 'plain'])
  foe(255)
  boxHooks.kill(g, p, { x: 345, y: p.y }, 'shot', api)
  advance(19)
  assert.ok(g.evo[0].drone.x < 180)
  assert.ok(g.shots.some((b) => b.source === 'guard' && b.smart))
  advance(100)
  assert.equal(g.boxcars[0].nest, null)
  assert.ok(g.evo[0].drone)
  advance(90)
  assert.equal(g.evo[0].drone, null)
})

test('Reversal reads a real graze once and cannot feed off gold counters', () => {
  const { g, p, q, advance } = scene({ shell: 2, mirror: 2 })
  const bullet = { x: p.x + 24, y: p.y, r: 3, vx: 25, vy: 0, reply: true }
  g.enemy = [bullet]
  advance(1)
  assert.ok(!g.evo[0]?.primed)
  bullet.reply = false
  advance(1)
  const shoot = (pilot, volley) =>
    api.round(g, pilot, pilot.x, pilot.y, 0, 543, 12, 'scatter', { main: true, volley })
  const v = {}
  assert.ok(!shoot(q, {}).smart)
  assert.ok(shoot(p, v).smart)
  assert.equal(shoot(p, v).banks, 2)
  advance(2)
  assert.ok(!shoot(p, {}).smart)
  assert.ok(!bullet.remove)
})

test('Big bang stores the impact point, arms after impact and cannot detonate twice', () => {
  const { g, p, foe, fire, advance } = scene({ comet: 3 }, ['heart', 'plain'])
  const e = foe(251)
  fire()
  h.jump(g, p, api)
  assert.equal(e.max, e.hp)
  advance(33)
  const hp = e.hp
  h.jump(g, p, api)
  h.jump(g, p, api)
  assert.equal(hp - e.hp, 43)
  assert.equal(g.evo[0].craters.length, 0)
})

test('Wild hunt tracks moving bitten foes and stops after one contact', () => {
  const { g, p, foe, advance } = scene({ fang: 2, claw: 2 })
  const e = foe(411)
  for (let i = 0; i < 2; i++) boxHooks.hit(g, { p, volley: {} }, e, api)
  h.kick(g, p, api)
  const hp = e.hp
  advance(12)
  assert.equal(g.evo[0].hounds.length, 1)
  e.y = 77
  advance(45)
  assert.equal(hp - e.hp, 58)
  assert.equal(g.evo[0].hounds.length, 0)
})

test('Spirit gate relays a shot through both active emitters and respects pilot ownership', () => {
  const { g, p, q, foe, advance } = scene({ lantern: 3 }, ['wraith', 'plain'])
  const e = foe(312)
  boxHooks.jump(g, p, api)
  boxHooks.hit(g, { p, volley: {} }, e, api)
  for (const who of [p, p, q])
    api.round(g, who, who.x, who.y, 0, 360, 50, 'maul', { main: true, volley: {} })
  const copy = g.shots.filter((b) => b.source === 'replay')
  assert.equal(copy.length, 1)
  assert.equal(copy[0].x, e.x)
  assert.equal(copy[0].p, p)
  assert.equal(copy[0].kind, 'spark')
  advance(50)
  api.round(g, p, p.x, p.y, 0, 450, 50, 'rail', { main: true, volley: {} })
  assert.equal(g.shots.filter((b) => b.source === 'replay').length, 1)
})

test('Living Arsenal lets the escort copy one orbital spread per cooldown', () => {
  const { g, p, foe, advance } = scene({ hive: 3 }, ['arsenal', 'plain'])
  foe(237)
  boxHooks.kill(g, p, { x: 310, y: 154 }, 'shot', api)
  advance(1)
  const shoot = () => {
    const volley = {}
    for (let i = -2; i <= 2; i++)
      api.round(g, p, p.x, p.y, i * 0.12, 512, 13, 'scatter', { main: true, volley })
    api.round(g, p, p.x, p.y, 0, 512, 13, 'scatter', { main: true, volley, extra: true })
  }
  const copies = () => g.shots.filter((b) => b.source === 'replay')
  shoot()
  shoot()
  assert.equal(copies().length, 5)
  assert.ok(copies().every((b) => b.x === g.evo[0].drone.x && !b.main))
  advance(50)
  shoot()
  assert.equal(copies().length, 10)
})

test('Black Hole Heart draws armed craters into the live hole and leaves pending impacts alone', () => {
  const { g, p, foe, fire, advance } = scene({ comet: 3 }, ['heart', 'plain'])
  const near = foe(211),
    far = foe(421)
  fire()
  advance(72)
  fire()
  const before = near.hp,
    target = far.hp
  p.graft.hole = { x: far.x, y: far.y, charge: 0.4 }
  h.jump(g, p, api)
  assert.equal(target - far.hp, 43)
  assert.equal(before, near.hp)
  assert.equal(g.evo[0].craters.length, 1)
  assert.ok(p.graft.hole)
})

test('Scrap King catches boomerang money for plates and cannot double count or exceed six', () => {
  const { g, p, q } = scene({ coin: 3 }, ['scrap', 'plain'])
  p.ground = true
  p.y = 233
  p.plating = 5
  for (let i = 0; i < 3; i++) stockHooks.collect(g, p, { kind: 'coin' }, api)
  h.kick(g, p, api)
  const coins = g.shots.filter((b) => b.source === 'cash')
  assert.equal(coins.length, 3)
  assert.ok(coins.every((b) => b.boomer))
  for (let i = 0; i < 50; i++) step(g, [blank(), blank()])
  assert.equal(p.plating, 6)
  assert.ok(coins.some((b) => b.back && b.remove))
  assert.ok(!q.plating)
  assert.equal(g.scrap, 0)
})

test('Afterlife possesses a machine and opens both Spirit gate exits on one trigger', () => {
  const { g, p, foe } = scene({ lantern: 3 }, ['wraith', 'plain'])
  p.host = 'wasp'
  const target = foe(312)
  boxHooks.jump(g, p, api)
  boxHooks.hit(g, { p, volley: {} }, target, api)
  const volley = {}
  for (let i = 0; i < 3; i++) api.round(g, p, p.x, p.y, 0, 621, 40, 'rail', { main: true, volley })
  assert.deepEqual(
    g.shots.filter((b) => b.source === 'replay').map((b) => b.x),
    [p.x, target.x],
  )
})

test('Overclock replays a vented volley from where pressure was released, on jump or overheat', () => {
  for (const manual of [false, true]) {
    const { g, p, advance } = scene({ clap: 3 }, ['boiler', 'plain'])
    p.ground = true
    p.graft.heat = manual ? 0.6 : 0.99
    if (manual) api.round(g, p, p.x - 20, p.y, 0, 380, 27, 'rivet', { main: true, volley: {} })
    const x = p.x
    step(g, [{ ...blank(), fire: !manual, jump: manual, hold: true }, blank()])
    assert.equal(p.graft.heat, 0)
    assert.equal(g.evo[0].tape.length, 1)
    p.x += 60
    advance(24)
    assert.equal(g.shots.filter((b) => b.source === 'replay').length, 0)
    advance(2)
    const copies = g.shots.filter((b) => b.source === 'replay')
    assert.equal(copies.length, 1)
    assert.equal(copies[0].x, x)
    assert.ok(!copies[0].main)
  }
})

test('Mirror Twin repeats Lighthouse from the live reflection with independent hit sets', () => {
  const { g, p, foe, fire, advance } = scene({ lens: 3 }, ['echo', 'plain'])
  for (let i = 0; i < 5; i++) fire()
  const target = foe(320, 127)
  advance(3)
  assert.equal(target.max - target.hp, 20)
  assert.equal(g.evo[0].beam.twin.origin.x, g.left + g.right - p.x)
  p.x -= 6
  advance(21)
  assert.equal(g.evo[0].beam.twin.origin.x, g.left + g.right - p.x)
  assert.equal(target.max - target.hp, 49)
})

test('Evolved co-op is drawable from old checkpoints with bounded storage and no RNG consumption', () => {
  const { g, p, foe, fire, advance } = scene(
    Object.fromEntries(Object.keys(freightItems).map((id) => [id, 4])),
  )
  delete g.evo
  const target = foe(312)
  const rng = g.rng
  p.rig.travel = 160
  stockHooks.kill(g, p, target, 'shot', api)
  boxHooks.kill(g, p, target, 'shot', api)
  for (let i = 0; i < 10; i++) {
    h.jump(g, p, api)
    fire()
  }
  advance(2)
  assert.equal(g.evo[0].pods.length, 2)
  const save = JSON.stringify(g)
  let count = 0
  drawEvolutions(
    {
      fillRect(...args) {
        assert.ok(args.every(Number.isFinite))
        count++
      },
    },
    g,
  )
  assert.ok(count > 30)
  assert.equal(save, JSON.stringify(g))
  assert.equal(g.rng, rng)
  setupEvolutions(g)
  assert.deepEqual(g.evo, [])
})
