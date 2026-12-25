import test from 'node:test'
import assert from 'node:assert/strict'
import { relics, relicHooks as h } from '../relics.js'
import { addFoe, start, stage } from '../run.js'
import { api, damage, step } from '../sim.js'
import { fresh, blank } from '../catalog.js'

const families = ['venom', 'acrobat', 'parry', 'debt', 'medic', 'weather']
test('Every relic tree has four roots, three branches, and two capstones', () => {
  assert.equal(Object.keys(relics).length, 54)
  const titles = new Set()
  for (const family of families) {
    const depths = [0, 0, 0]
    for (const [id, [name, desc, type, tree, parent]] of Object.entries(relics)) {
      if (tree !== family) continue
      assert.ok(id.startsWith('rl_'))
      assert.equal(type, 'relic')
      assert.ok(name.length <= 16 && desc.length <= 39)
      assert.ok(!titles.has(name))
      titles.add(name)
      let next = parent,
        n = 0
      while (next) {
        assert.ok(++n <= 2)
        assert.equal(relics[next][3], family)
        next = relics[next][4]
      }
      depths[n]++
    }
    assert.deepEqual(depths, [4, 3, 2])
  }
})

function run(family, co = false) {
  const g = start(371, co ? ['rivet', 'rivet'] : ['rivet'], fresh())
  Object.assign(g, {
    left: 8,
    right: 504,
    foes: [],
    traps: [],
    drops: [],
    tiles: [],
    gates: [],
    track: [],
  })
  for (const [id, row] of Object.entries(relics)) if (!family || family === row[3]) g.m[id] = true
  const p = g.players[0]
  const holder = (x = 115, y = 234) => {
    const e = addFoe(g, 'hound', x, y)
    e.hp = e.max = 600
    return e
  }
  const bullet = (x = 85, y = 234) => {
    const b = { x, y, r: 4, vx: 100, vy: 0, t: 0 }
    g.enemy.push(b)
    return b
  }
  const tick = (t, u = {}, player = p) => {
    g.clock = t
    h.tick(g, player, { ...blank(), ...u }, api)
  }
  const hit = (e, b = { main: true, p }) => h.hit(g, b, e, api)
  return { g, p, holder, bullet, tick, hit }
}

test('Oil slows reversibly, landing ignites it, and fire lingers', () => {
  const { g, p, holder, hit, tick, bullet } = run('venom')
  const e = holder(),
    b = bullet(e.x)
  hit(e)
  tick(0.1)
  assert.equal(b.vx, 34)
  tick(0.2)
  assert.equal(b.vx, 34)
  b.x = 195
  tick(0.21)
  assert.ok(Math.abs(b.vx - 100) < 1e-8)
  h.land(g, p, 186, api)
  assert.equal(e.hp, 552)
  tick(0.54)
  assert.equal(e.hp, 541)
  assert.equal(g.relicState.zones[0].type, 'pit')
})

test('Pellets build acid, separate volleys burst sacs and spread contagion on death', () => {
  const { g, p, holder, hit, tick, bullet } = run('venom', true)
  const a = holder(),
    b = holder(172),
    c = holder(301)
  const volley = { main: true, p }
  h.shot(g, p, volley, api)
  for (let i = 0; i < 5; i++) {
    g.clock += 0.01
    hit(a, volley)
  }
  assert.equal(a.rlAcid.layers, 4)
  assert.equal(a.hp, 600)
  c.wind = 0.4
  tick(0.32)
  tick(0.32, {}, g.players[1])
  assert.equal(a.hp, 592)
  assert.equal(c.hp, 586)
  hit(a)
  assert.equal(a.hp, 561)
  assert.equal(g.shots.length, 7)
  assert.ok(g.shots.every((b) => !b.main))
  damage(g, a, 650, p)
  assert.equal(b.rlAcid.layers, 2)
  assert.equal(c.rlAcid.layers, 1)
  const incoming = bullet(a.x)
  tick(0.4)
  assert.ok(incoming.remove)
})

test('A glide catches three shots at most and a vault returns them', () => {
  const { g, p, holder, tick, bullet } = run('acrobat')
  const e = holder(p.x)
  p.ground = false
  p.y = e.y - 18
  p.vy = 250
  for (let i = 0; i < 5; i++) bullet(p.x, p.y)
  tick(0.08, { hold: true })
  assert.equal(p.vy, 61)
  assert.equal(p.rl.nets, 3)
  h.after(g, p, {}, api)
  assert.equal(p.vy, -244)
  assert.equal(e.hp, 548)
  assert.equal(p.rl.nets, 0)
  assert.equal(g.shots.length, 3)
  assert.equal(g.enemy.filter((b) => !b.remove).length, 2)
})

test('Wall jumps and midair reversals have separate windows', () => {
  const { g, p, tick } = run('acrobat')
  p.x = g.left
  p.ground = false
  p.coyote = 0
  tick(0.1, { jump: true })
  assert.ok(p.vy < 0 && p.vx > 0)
  assert.equal(g.shots.length, 1)
  assert.ok(g.shots[0].through)
  tick(0.2, { jump: true, move: -1 })
  tick(0.3, { jump: true, move: -1 })
  assert.equal(g.shots.length, 4)
})

test('Perfect jumps bank one volley and a landing wave, never spent on echoes', () => {
  const { g, p } = run('acrobat')
  h.land(g, p, 140, api)
  g.clock = 0.085
  p.vy = -278
  h.jump(g, p, api)
  assert.ok(p.vy < -365)
  const fire = (echo) => {
    const info = { d: 40, k: 100, echo }
    h.fire(g, p, info, api)
    return info.d
  }
  assert.equal(fire(true), 40)
  assert.equal(fire(false), 70)
  assert.equal(fire(false), 40)
  h.land(g, p, 200, api)
  assert.equal(g.shots.length, 2)
  assert.ok(g.shots[0].vx * g.shots[1].vx < 0)
})

test('Only distinct passes count for a graze. Three discharges hit chilled foes', () => {
  const { g, p, tick, holder, bullet } = run('parry')
  const e = holder(),
    f = holder(200)
  f.ice = 0.4
  for (let j = 0; j < 3; j++) {
    bullet()
    tick(0.1 * j)
  }
  assert.equal(p.rl.grazes, 3)
  assert.ok(e.ice && e.hp < 600 && f.hp < 600)
  const shot = { k: 1, d: 100 }
  h.fire(g, p, shot, api)
  assert.equal(shot.d, 184)
  assert.equal(p.rl.charge, 0)
})

test('Quick guard returns one shot plus a lance, then stasis releases old velocity', () => {
  const { g, p, tick, bullet } = run('parry')
  const a = bullet(),
    b = bullet(90)
  h.fire(g, p, { a: 0 }, api)
  assert.ok(a.remove)
  assert.equal(b.vx, 0)
  assert.equal(g.shots.length, 2)
  tick(0.05)
  h.fire(g, p, { a: 0 }, api)
  assert.equal(g.shots.length, 2)
  tick(1)
  assert.equal(b.vx, 100)
  h.jump(g, p, api)
  assert.ok(b.remove)
  assert.equal(g.shots.length, 3)
})

test('Bracing decelerates incoming fire before a single block', () => {
  const { g, p, tick, bullet } = run('parry')
  const a = bullet(),
    b = bullet()
  for (let i = 0; i < 25; i++) tick(i / 60)
  assert.equal(a.vx, 31)
  for (let i = 25; i < 52; i++) tick(i / 60)
  assert.ok(a.remove && !b.remove)
  assert.ok(p.rl.brace < 0.1)
})

test('A slow gun held down cannot automatically parry every volley', () => {
  const { g, p, tick, bullet } = run('parry')
  const b = bullet()
  for (let j = 0; j < 36; j++) tick(j / 60, { fire: true, move: 1 })
  h.fire(g, p, { a: 0, d: 1 }, api)
  assert.ok(!b.remove)
  tick(1.2, { fire: false })
  tick(1.23, { fire: true })
  h.fire(g, p, { a: 0, d: 1 }, api)
  assert.ok(b.remove)
})

test('Repeated hits refresh a single slick at one location', () => {
  const { g, holder, hit, tick } = run('venom')
  const e = holder()
  for (let j = 0; j < 3; j++) {
    tick(j)
    hit(e)
  }
  assert.equal(g.relicState.zones.length, 1)
  assert.ok(g.relicState.zones[0].until > 5)
})

test('Scrap advance caps at eight, paid retaliation heals once, streaks detonate coins', () => {
  const { g, p, holder, hit } = run('debt')
  const e = holder(),
    f = holder(132),
    q = holder(118)
  g.scrap = 7
  hit(e)
  hit(e)
  hit(f)
  assert.equal(g.scrap, 8)
  assert.equal(h.hurt(g, p, 190, api), false)
  p.hp = 4
  assert.equal(g.shots.length, 5)
  assert.equal(g.scrap, 5)
  hit(e)
  assert.equal(g.scrap, 5)
  g.chain = 4
  damage(g, e, 700, p)
  damage(g, f, 700, p)
  assert.equal(g.scrap, 9)
  assert.equal(p.hp, 5)
  assert.equal(p.boost, 3)
  h.collect(g, p, { kind: 'coin' }, api)
  assert.ok(q.hp < 600)
})

test('Wanted rewards the first quick kill and a hit cancels the second bounty', () => {
  const { g, p, tick, holder } = run('debt')
  const first = holder(),
    next = holder(208)
  p.hp = 4
  tick(0.3)
  assert.equal(g.relicState.bounty, first.uid)
  damage(g, first, 700, p)
  assert.equal(g.scrap, 6)
  assert.equal(p.hp, 5)
  tick(0.4)
  assert.equal(g.relicState.bounty, next.uid)
  h.hurt(g, p, 180, api)
  const remaining = g.scrap
  damage(g, next, 700, p)
  assert.equal(g.scrap, remaining + 1)
  assert.equal(g.relicState.bounty, 0)
})

test('Triage needs quiet time and a cooldown. Distress response chills and boosts', () => {
  const { g, p, holder, tick } = run('medic')
  const e = holder()
  p.hp = 4
  p.coreCD = 7
  g.clock = 3.2
  h.hurt(g, p, 120, api)
  assert.ok(e.ice > 0 && p.boost > 0)
  tick(7)
  assert.equal(p.hp, 4)
  tick(7.3)
  assert.equal(p.hp, 5)
  assert.equal(p.coreCD, 0)
  tick(15)
  assert.equal(p.hp, 5)
  tick(15.4)
  assert.equal(p.hp, 6)
})

test('A stored heart attracts from afar, zaps on pickup and screens shots', () => {
  const { g, p, tick, holder, bullet } = run('medic')
  const e = holder()
  g.drops.push({ kind: 'heart', x: p.x + 92, y: p.y })
  for (let j = 0; j < 26; j++) tick(j / 60)
  assert.ok(p.rl.reserve)
  assert.equal(g.drops.length, 0)
  assert.equal(e.hp, 579)
  const b = bullet()
  tick(0.55)
  assert.ok(b.remove)
  p.hp--
  tick(2.7)
  assert.ok(!p.rl.reserve)
  assert.equal(p.hp, p.max)
})

test('Hail follows targets, chills, launches shards and freezes a column', () => {
  const { g, tick, holder, bullet } = run('weather')
  const e = holder(),
    a = bullet(),
    b = bullet(310)
  tick(1.5)
  assert.equal(e.hp, 600)
  tick(1.86)
  assert.equal(g.shots.length, 8)
  assert.ok(e.ice > 0 && e.hp < 600)
  assert.equal(a.vx, 0)
  assert.equal(b.vx, 100)
  tick(3)
  assert.equal(a.vx, 100)
})

test('Sprinting deflects once. Travel summons lightning and cloud arcs', () => {
  const { g, p, tick, holder, bullet } = run('weather')
  const e = holder(),
    f = holder(237),
    incoming = bullet()
  p.vx = 171
  for (let j = 0; j < 85; j++) {
    tick(j / 60)
    p.x += j % 2 ? 4 : -4
    h.after(g, p, {}, api)
  }
  assert.equal(incoming.vy, -126)
  assert.ok(e.hp < 600)
  tick(2)
  assert.ok(f.hp < 600)
})

test('Fog slows nearby fire and guides friendly projectiles only once', () => {
  const { g, p, holder, tick, bullet } = run('weather')
  const e = holder(),
    b = bullet()
  damage(g, e, 700, p)
  tick(0.3)
  assert.equal(b.vx, 48)
  const round = { main: true, x: e.x, y: e.y, d: 100 }
  h.travel(g, round, api)
  h.travel(g, round, api)
  assert.ok(round.smart)
  assert.equal(round.d, 122)
  tick(3)
  assert.equal(b.vx, 100)
})

test('Full crew simulations are repeatable, remain finite and reset at the next leg', () => {
  function simulate() {
    const { g, p } = run(null, true)
    for (let j = 0; j < 7; j++) addFoe(g, 'gunner', 170 + 47 * j, 234)
    for (let j = 0; j < 640; j++) {
      const inputs = g.players.map((q, i) => ({
        ...blank(),
        fire: (j + i) % 75 < 50,
        angle: 0,
        hold: true,
        jump: (j + 5 * i) % 90 === 0,
        move: j % 50 < 25 ? 1 : -1,
      }))
      step(g, inputs)
      assert.ok(Number.isFinite(p.x + p.y + g.scrap + g.score))
      assert.ok(g.relicState.zones.length <= 36)
      assert.ok(g.shots.length <= 300)
    }
    const result = [g.kills, g.score, g.scrap, p.x, p.y]
    assert.ok(g.kills > 0)
    stage(g, { job: 'locks', scene: 0, mod: 'normal' })
    assert.equal(g.relicState.zones.length, 0)
    assert.equal(p.rl.steps, 0)
    assert.doesNotThrow(() => JSON.stringify(g.relicState))
    return result
  }
  assert.deepEqual(simulate(), simulate())
})
