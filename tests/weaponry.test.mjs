import test from 'node:test'
import assert from 'node:assert/strict'
import { weapons, weaponHooks as w } from '../weaponry.js'
import { start, addFoe } from '../run.js'
import { step, api } from '../sim.js'
import { fresh, blank, guns } from '../catalog.js'

const entries = Object.entries(weapons)
test('every gun has three independent modifications with a unique evolution each', () => {
  assert.equal(entries.length, 48)
  assert.equal(new Set(entries.map(([, entry]) => entry[0])).size, 48)
  for (const gun of Object.keys(guns)) {
    const branch = entries.filter(([, v]) => v[3] === gun)
    assert.equal(branch.length, 6, gun)
    const bases = branch.filter(([, v]) => !v[4])
    assert.equal(bases.length, 3, gun)
    for (const [id] of bases) assert.equal(branch.filter(([, v]) => v[4] === id).length, 1, id)
  }
  for (const [id, [name, desc, cat]] of entries) {
    assert.match(id, /^wp_/)
    assert.ok(name.length <= 16 && desc.length <= 39, id)
    assert.equal(cat, 'gun')
  }
})

// Use real projectile creation, collision damage and enemy radii. Move the
// clock manually so a target can't wander out of the effect being measured.
function range(key, evolved = true) {
  const id = 'wp_' + key,
    gun = weapons[id][3]
  const g = start(123, [gun], fresh())
  Object.assign(g, {
    left: 8,
    right: 504,
    cam: 0,
    foes: [],
    enemy: [],
    shots: [],
    m: { [id]: true },
  })
  if (evolved) g.m[id + '2'] = true
  const p = g.players[0]
  Object.assign(p, { x: 100, y: 192, ground: true })
  const fire = (opts = {}) => {
    const f = {
      a: 0,
      d: 12,
      n: 5,
      v: 612,
      spread: 0.1,
      cd: 0.55,
      k: 285,
      echo: false,
      fan: false,
      ...opts,
    }
    w.fire(g, p, f, api)
    return f
  }
  const fireRound = (a = 0) => {
    fire({ a })
    return api.round(g, p, p.x, p.y, a, 440, 25, p.gun, { main: true })
  }
  const target = (x = 120, y = p.y) => {
    const e = addFoe(g, 'wasp', x, y)
    e.hp = e.max = 1000
    return e
  }
  const tick = (n = 1, cmd = {}) => {
    while (n-- > 0) {
      g.clock += api.dt
      w.tick(g, p, { ...blank(), ...cmd }, api)
    }
  }
  const incoming = (x = p.x, y = p.y) => {
    const b = { x, y, vx: -200, vy: 0 }
    g.enemy.push(b)
    return b
  }
  return { g, p, fire, fireRound, target, tick, incoming }
}

test('rivet fences pair impact positions, pulse on crossings and fire seekers', () => {
  const { g, p, fireRound, target, tick } = range('link')
  const e = target(188)
  w.hit(g, fireRound(), target(120), api)
  assert.equal(p.wp.beams.length, 0)
  w.hit(g, fireRound(), target(280), api)
  tick(16)
  assert.ok(e.hp < e.max)
  assert.ok(g.shots.some((b) => b.smart && !b.main))
  tick(90)
  assert.equal(p.wp.beams.length, 0)
})
test('sixth trigger counts real volleys only, slug emits perpendicular broadsides', () => {
  const { g, p, fire } = range('salute')
  for (let i = 0; i < 5; i++) {
    assert.equal(fire().d, 12)
    fire({ echo: true })
  }
  assert.equal(fire().d, 27)
  const b = api.round(g, p, p.x, p.y, 0, 500, 27, p.gun, { main: true })
  assert.ok(b.through >= 10)
  b.t = 0.03
  w.travel(g, b, api)
  assert.equal(g.shots.length, 3)
  assert.ok(g.shots[1].vy * g.shots[2].vy < 0)
})
test('spent brass caps at five, shoots upward once per jump and falls back as darts', () => {
  const { g, p, fire, tick } = range('brass')
  for (let i = 0; i < 14; i++) fire()
  w.jump(g, p, api)
  w.jump(g, p, api)
  assert.equal(g.shots.length, 5)
  assert.ok(g.shots.every((b) => b.vy < 0))
  tick(30)
  assert.equal(g.shots.filter((b) => b.vy > 0 && b.smart).length, 5)
})

test('scatter choke conserves pellet damage while planted and hits a wide row', () => {
  const { g, p, fire, fireRound, target, tick } = range('choke')
  const f = fire()
  assert.deepEqual([f.n, f.d, f.spread, f.k], [1, 60, 0, 285])
  const e = target(218, 212)
  w.hit(g, fireRound(), target(), api)
  assert.ok(e.hp < e.max)
  tick(1, { move: 1 })
  assert.equal(fire().n, 5)
  p.ground = false
  tick()
  assert.equal(fire().n, 5)
})
test('scatter mines arm after a delay, advanced mines form a shared tripwire', () => {
  for (const evolved of [false, true]) {
    const { g, p, fire, target, tick } = range('mine', evolved)
    p.ground = false
    fire()
    p.x = 400
    fire()
    target(100)
    const e = target(255)
    tick(8)
    assert.equal(p.wp.spots.length, 2)
    tick(4)
    assert.equal(p.wp.spots.length, evolved ? 0 : 1)
    assert.equal(g.shots.length, evolved ? 12 : 6)
    assert.equal(e.hp < e.max, evolved)
  }
})
test('point-blank scatter restores reload once per volley and doubles up once', () => {
  const { g, p, fireRound, target } = range('breach')
  const b = fireRound(),
    e = target()
  p.ready = 1
  w.hit(g, b, e, api)
  w.hit(g, b, e, api)
  assert.equal(p.ready, 0.6)
  assert.equal(g.shots.filter((b) => !b.main).length, 5)
  const far = fireRound()
  far.x += 120
  w.hit(g, far, e, api)
  assert.equal(p.ready, 0.6)
})

test('rested rail draws a line that burns after the first shot', () => {
  const { fire, target, tick } = range('tap')
  const e = target(450)
  fire()
  assert.equal(e.hp, e.max)
  tick(62)
  fire()
  const hp = e.hp
  assert.ok(hp < e.max)
  tick(12)
  assert.ok(e.hp < hp)
})
test('rail spikes follow moving targets and crossfire after the delay', () => {
  const { g, fireRound, target, tick } = range('post')
  const e = target()
  w.hit(g, fireRound(), e, api)
  e.x = 360
  tick(21)
  assert.equal(e.hp, e.max)
  tick(5)
  assert.ok(e.hp < e.max)
  assert.equal(g.shots.filter((b) => !b.main && b.kind === 'rail').length, 2)
})
test('rail landing plays back the takeoff spot and two latest falling shots', () => {
  const { g, p, fire } = range('print')
  w.jump(g, p, api)
  p.ground = false
  p.vy = 70
  for (const x of [110, 125, 150]) {
    p.x = x
    fire()
  }
  w.land(g, p, 230, api)
  w.land(g, p, 230, api)
  assert.deepEqual(
    g.shots.map((b) => b.x),
    [100, 125, 150],
  )
})

test('returning saw is consumed for either an immediate shot or an orbiting blade', () => {
  for (const evolved of [false, true]) {
    const { g, p, fireRound, target, tick } = range('catch', evolved)
    const b = fireRound()
    b.t = 0.44
    b.back = true
    w.travel(g, b, api)
    assert.ok(b.remove)
    assert.equal(p.wp.units.length, evolved ? 1 : 0)
    assert.equal(g.shots.length, evolved ? 1 : 2)
    const e = target(133)
    tick(60)
    assert.equal(e.hp < e.max, evolved)
    assert.equal(g.shots.length, 2)
  }
})
test('saw teeth linger, then pursue a second victim', () => {
  const { g, fireRound, target, tick } = range('tree')
  const e = target()
  w.hit(g, fireRound(), e, api)
  tick()
  assert.ok(e.hp < e.max)
  e.hp = 0
  const next = target(195)
  tick(39)
  assert.ok(next.hp < next.max)
})
test('downward saw rides the deck before spiraling up', () => {
  const { g, fireRound } = range('grind')
  const b = fireRound(Math.PI / 2)
  b.t = 0.13
  b.y = 232
  w.travel(g, b, api)
  assert.equal(b.vy, 0)
  assert.ok(b.vx > 0)
  b.t += 0.36
  w.travel(g, b, api)
  assert.ok(b.vy < 0)
})

test('swarm release spends a bounded bank with a giant stinger', () => {
  const { g, fire, tick } = range('hive')
  tick(1, { fire: true })
  for (let i = 0; i < 11; i++) fire()
  tick(3)
  assert.equal(g.shots.length, 9)
  assert.equal(g.shots.filter((b) => b.r === 9).length, 1)
  assert.ok(g.shots.every((b) => b.smart && !b.main))
})
test('swarm escorts cap at two, block bullets and expire', () => {
  const { g, p, incoming, tick, target } = range('wing')
  for (let i = 0; i < 5; i++) w.kill(g, p, target(), 'shot', api)
  const enemy = incoming()
  tick(16)
  assert.ok(enemy.remove)
  assert.equal(g.shots.length, 2)
  assert.equal(p.wp.units.length, 2)
  tick(214)
  assert.equal(p.wp.units.length, 0)
})
test('weaving swarm rounds pierce and arc to two distinct targets once', () => {
  const { g, fireRound, target } = range('coil')
  const b = fireRound(),
    e = target(),
    a = target(148),
    c = target(176)
  w.travel(g, b, api)
  assert.ok(b.vy && b.through > 0)
  w.hit(g, b, e, api)
  const hp = a.hp
  assert.ok(hp < a.max && c.hp < c.max)
  w.hit(g, b, e, api)
  assert.equal(a.hp, hp)
})

test('slag flows down, burns the deck and then erupts into the air', () => {
  const { g, fireRound, target, tick } = range('pool')
  const high = target(100, 120),
    low = target(100, 231)
  w.hit(g, fireRound(), high, api)
  tick(8)
  assert.ok(low.hp < low.max)
  assert.equal(high.hp, high.max)
  tick(40)
  assert.ok(high.hp < high.max)
})
test('forge releases detonate live shells and secondary bombs cannot recursively split', () => {
  const { g, fireRound, tick, target } = range('fuse')
  const e = target()
  tick(1, { fire: true })
  const b = fireRound()
  tick()
  assert.ok(e.hp < e.max && b.remove)
  tick(1, { fire: true })
  tick()
  assert.equal(g.shots.filter((v) => !v.remove && v.kind === 'forge' && !v.main).length, 5)
})
test('gravity well pulls ordinary foes and converts up to six incoming rounds', () => {
  const { g, fireRound, incoming, target, tick } = range('well')
  const e = target(160)
  for (let i = 0; i < 10; i++) incoming()
  w.hit(g, fireRound(), e, api)
  tick()
  assert.ok(e.x < 160)
  assert.equal(g.enemy.filter((b) => b.remove).length, 6)
  tick(68)
  assert.equal(g.shots.filter((b) => b.smart).length, 6)
})

test('maul rotary sweep cuts close targets, a complete revolution throws two blades', () => {
  const { g, tick, target } = range('edge')
  const e = target()
  tick(10, { fire: true })
  assert.ok(e.hp < e.max)
  assert.equal(g.shots.length, 0)
  tick(28, { fire: true })
  assert.equal(g.shots.length, 2)
})
test('maul dive requires falling and arms only one impact', () => {
  const { g, p, target, fire } = range('drop')
  const e = target()
  p.ground = false
  p.vy = -300
  fire()
  w.land(g, p, 145, api)
  assert.equal(e.hp, e.max)
  p.vy = 234
  fire()
  w.land(g, p, 145, api)
  w.land(g, p, 145, api)
  assert.ok(e.hp < e.max)
  assert.equal(g.shots.length, 2)
})
test('rested guard parries one bullet, then ripostes against every enemy', () => {
  const { g, target, incoming, tick } = range('guard')
  target()
  target(225)
  const a = incoming(),
    b = incoming()
  tick(40, { fire: true })
  assert.ok(!a.remove)
  tick(24)
  assert.ok(a.remove && !b.remove)
  assert.equal(g.shots.length, 3)
})

test('reversing with twins cuts an X with an extra vertical tear', () => {
  const { target, tick } = range('cross')
  const center = target(209, 173),
    above = target(209, 87)
  tick(5, { move: -1, fire: true })
  assert.equal(center.hp, center.max)
  tick(1, { move: 1, fire: true })
  assert.ok(center.hp < center.max && above.hp < above.max)
})
test('twin gun trail lights on release and spreads along the deck', () => {
  const { p, target, tick } = range('sign')
  const air = target(140, 109),
    deck = target(181, 234)
  p.y = 109
  for (let x = 100; x < 200; x += 20) {
    p.x = x
    tick(1, { fire: true })
  }
  assert.equal(air.hp, air.max)
  tick(27)
  assert.ok(air.hp < air.max && deck.hp < deck.max)
  tick(100)
  assert.equal(p.wp.beams.length + p.wp.spots.length, 0)
})
test('midair twin shots post two double-ended sentries on landing', () => {
  const { g, p, fire, target, tick } = range('fork')
  target(310)
  for (let i = 0; i < 4; i++) {
    p.ground = false
    fire()
    p.ground = true
    w.land(g, p, 124, api)
  }
  assert.equal(p.wp.units.length, 2)
  tick(8)
  assert.equal(g.shots.length, 4)
  assert.equal(g.shots.filter((b) => b.vx < 0).length, 2)
})

test('co-op state is pilot-local, gun-specific and cleared between stages', () => {
  const g = start(200, ['rivet', 'rivet'], fresh())
  const [a, b] = g.players
  g.m.wp_brass = true
  w.fire(g, a, { echo: false }, api)
  w.jump(g, b, api)
  assert.equal(g.shots.length, 0)
  w.jump(g, a, api)
  assert.equal(g.shots.length, 1)
  w.stage(g)
  assert.ok(g.players.every((p) => !p.wp))
  b.gun = 'rail'
  w.tick(g, b, blank(), api)
  assert.ok(!b.wp)
})
test('each complete gun tree survives live simulation with echo and split', () => {
  for (const gun of Object.keys(guns)) {
    const g = start(123, [gun], fresh())
    const p = g.players[0]
    p.inv = 100
    Object.assign(g.m, { echo: true, split: true })
    for (const [id, v] of entries) if (v[3] === gun) g.m[id] = true
    for (let i = 0; i < 540; i++) {
      step(g, [
        {
          ...blank(),
          jump: i % 95 === 0,
          hold: true,
          move: i % 110 < 64 ? 1 : -1,
          fire: i % 132 < 66,
          down: i % 42 < 12,
        },
      ])
      for (const b of g.shots) assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy + b.d), gun)
      assert.ok(g.shots.length <= 300, gun)
    }
    assert.ok(p.wp?.trigger > 0, gun)
    assert.ok(p.wp.spots.length <= 10 && p.wp.beams.length <= 12 && p.wp.units.length <= 5, gun)
    assert.doesNotThrow(() => JSON.stringify(p.wp), gun)
  }
})
