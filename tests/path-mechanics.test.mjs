import test from 'node:test'
import assert from 'node:assert/strict'
import { gunPaths, pathHooks } from '../gun-paths.js'
import { start, addFoe } from '../run.js'
import { api, shoot } from '../sim.js'
import { fresh, guns } from '../catalog.js'
import { mutationHooks } from '../mutations.js'

// Freeze enemy movement and drive the actual hooks and projectile factory.
// Run each scenario bare, with each link alone and with both links active.
function range({ gun, id, gene, cargo }, mutated, loaded) {
  const g = start(141, [gun], fresh(), false, false, { mutations: [mutated ? gene : 'plain'] })
  Object.assign(g, {
    foes: [], enemy: [], shots: [], left: 8, right: 504, cam: 0, ceiling: 12,
    lift: 0, clock: 1, cargo: loaded ? { [cargo]: 1 } : {},
  })
  const p = g.players[0]
  Object.assign(p, { x: 100, y: 192, ground: true, angle: 0, face: 1, evolution: id })
  pathHooks.stage(g)
  const [, , cd, k, d, n, v, spread] = guns[gun]
  const fire = () => {
    const f = { a: 0, cd, k, d, n, v, spread }
    pathHooks.fire(g, p, f, api)
    return f
  }
  const foe = (x, y = p.y) => Object.assign(addFoe(g, 'wasp', x, y), { hp: 10000, max: 10000, warn: 0 })
  const shot = (o = p, opts = {}) => api.round(g, p, o.x, o.y, opts.side ? Math.PI : 0, v, d,
    gun, { main: true, volley: {}, ...opts })
  const hit = (b, e) => pathHooks.hit(g, b, e, api)
  const advance = (frames = 1, fire = true) => {
    for (let i = 0; i < frames; i++) {
      g.clock += api.dt
      pathHooks.tick(g, p, { fire }, api)
      pathHooks.after(g, p, { fire }, api)
    }
  }
  return {
    g, p, s: p.pathState, mutated, loaded, fire, foe, shot, hit, advance,
    release: () => advance(1, false),
    jump: () => pathHooks.jump(g, p, api),
    kick: () => pathHooks.kick(g, p, null, api),
    land: () => pathHooks.land(g, p, 240, api),
    travel: b => pathHooks.travel(g, b, api),
    count: (kind) => g.shots.filter(b => !b.main && (!kind || b.kind === kind)).length,
  }
}

const damaged = e => e.hp < e.max
const scenarios = {
  quickdraw({ foe, advance, fire, s, count, mutated, loaded }) {
    const targets = [foe(160), foe(230)]
    advance(30, false)
    assert.ok(targets.every(e => s.marks.includes(e.uid)))
    fire()
    assert.ok(targets.every(damaged))
    assert.equal(s.marks.length, 0)
    assert.equal(count('rail'), 2 * mutated)
    assert.equal(count('spark'), 6 * loaded)
  },
  redshift({ p, advance, fire, shot, count, mutated, loaded }) {
    const cold = fire()
    if (mutated) p.graft.heat = 0.9
    advance(40)
    assert.equal(fire().cd < cold.cd, mutated)
    p.vx = 360
    advance()
    for (let i = 0; i < 4; i++) assert.ok(fire().cd < cold.cd)
    assert.ok(shot().through > 0)
    assert.equal(count('saw'), +loaded)
  },
  relay({ p, foe, jump, fire, kick, s, count, mutated, loaded }) {
    jump()
    p.x += 40
    jump()
    const e = foe(p.x)
    p.x += 140
    fire()
    assert.equal(count('rivet'), 1 + mutated)
    kick()
    assert.ok(s.guns.every(o => o.x === p.x))
    assert.equal(damaged(e), loaded)
  },
  supernova({ g, foe, fire, shot, hit, advance, count, mutated, loaded }) {
    const center = foe(160), near = foe(222)
    const bullet = { x: center.x, y: center.y }
    const protectedShots = ['heavy', 'piercing', 'reply'].map(key => ({ ...bullet, [key]: true }))
    g.enemy.push(...protectedShots, bullet)
    fire()
    hit(shot(center), center)
    advance(30)
    assert.ok(near.x < 222 && damaged(center))
    assert.equal(!!bullet.remove, mutated)
    assert.ok(protectedShots.every(b => !b.remove))
    assert.equal(count(), +loaded + mutated)
  },
  dragon({ g, p, foe, fire, advance, mutated, loaded }) {
    const front = foe(155), back = foe(74)
    foe(215)
    if (mutated) p.graft.heat = 0.6
    fire()
    advance(10)
    assert.ok(front.burn && damaged(front) && !damaged(back))
    assert.equal(g.shots.some(b => b.smart), loaded)
    if (mutated) mutationHooks.jump(g, p, api)
    pathHooks.after(g, p, { fire: false }, api)
    assert.equal(g.shots.some(b => b.source === 'vent' && !b.smart), mutated)
  },
  aftershock({ p, foe, fire, advance, land, count, mutated, loaded }) {
    const back = foe(55), front = foe(140), far = foe(201)
    p.ground = false
    fire()
    advance(15)
    assert.ok(damaged(back) && !damaged(front))
    assert.equal(count(), 3 * mutated)
    land()
    advance(15)
    assert.ok(damaged(front))
    assert.equal(damaged(far), loaded)
  },
  bankrobber({ foe, shot, travel, count, mutated, loaded }) {
    foe(220, 138)
    const b = shot()
    assert.ok(b.banks > 0)
    b.banks--
    travel(b)
    assert.ok(b.vy < 0)
    assert.equal(count('rail'), +mutated)
    assert.equal(count('spark'), 2 * loaded)
  },
  stormloom({ p, s, foe, shot, hit, advance, release, mutated, loaded }) {
    const b = shot(), first = foe(150), last = foe(250), mid = foe(200), near = foe(160, 149)
    hit(b, first)
    hit(b, first)
    hit(b, last)
    assert.equal(s.pins.length, 2)
    assert.equal(s.pins[0].charge, 1)
    if (mutated) p.graft.hole = { x: 250, y: 214 }
    advance()
    assert.ok(!damaged(mid))
    release()
    assert.ok(damaged(first) && damaged(mid))
    assert.equal(last.hp < first.hp, mutated)
    assert.equal(damaged(near), loaded)
    assert.equal(s.pins.length, 0)
  },
  railrain({ g, p, foe, fire, advance, count, mutated, loaded }) {
    const e = foe(200)
    p.ground = false
    fire()
    advance(13)
    assert.ok(g.shots.some(b => b.x === e.x && b.vy > 0))
    assert.equal(count('rail'), 1 + 2 * mutated + 2 * loaded)
  },
  tetherwheel({ s, foe, fire, advance, release, count, mutated, loaded }) {
    const e = foe(185)
    fire()
    advance(40)
    assert.ok(damaged(e))
    assert.equal(s.arm.tips.length, 1 + mutated)
    release()
    assert.equal(count('saw'), 1 + mutated + 2 * loaded)
    assert.equal(s.arm, null)
  },
  hitchhiker({ s, foe, shot, hit, advance, kick, count, mutated, loaded }) {
    const host = foe(179), next = foe(215)
    hit(shot(), host)
    advance(13)
    assert.equal(host.max - host.hp, loaded ? 16 : 9)
    host.hp = 0
    advance()
    assert.equal(s.pack[0]?.uid, mutated ? next.uid : undefined)
    kick()
    assert.equal(s.pack.length, 0)
    assert.equal(count('saw'), 2 * mutated)
  },
  scissorlift({ p, foe, jump, advance, land, count, mutated, loaded }) {
    jump()
    p.y = 100
    const e = foe(168)
    advance()
    assert.ok(damaged(e))
    assert.equal(!!e.burn, mutated)
    p.y = 192
    land()
    assert.equal(count('saw'), 2 + 2 * loaded)
  },
  swarmhalo({ g, p, s, fire, advance, kick, mutated, loaded }) {
    for (let i = 0; i < 12; i++) fire()
    assert.equal(s.count, mutated ? 6 : 4)
    const b = { x: p.x + 29, y: p.y, r: 2 }
    g.enemy.push(b)
    advance()
    assert.equal(!!b.remove, loaded)
    kick()
    assert.equal(s.count, 0)
    assert.equal(g.shots.filter(b => b.banks).length, mutated ? 6 - loaded : 0)
  },
  ripcord({ p, foe, shot, hit, advance, mutated, loaded }) {
    const pin = foe(220), behind = foe(290)
    advance()
    hit(shot(), pin)
    assert.ok(!damaged(pin))
    p.face = -1
    advance()
    assert.ok(damaged(pin))
    assert.equal(damaged(behind), mutated || loaded)
  },
  airraid({ p, foe, fire, land, count, mutated, loaded }) {
    const e = foe(220)
    p.ground = false
    fire()
    assert.ok(!damaged(e))
    land()
    assert.ok(damaged(e))
    assert.equal(count(), 2 * loaded + mutated)
  },
  sunskip({ foe, shot, travel, count, mutated, loaded }) {
    const e = foe(290, 229)
    const b = shot({ x: 220, y: 239 }, { vx: 0, vy: 700, gravity: 455 })
    travel(b)
    assert.ok(b.vy < 0 && b.vx > 0 && b.skips === 1)
    assert.equal(damaged(e), loaded)
    assert.equal(count(), +mutated)
  },
  glasshouse({ p, s, foe, shot, hit, advance, travel, count, mutated, loaded }) {
    const e = foe(220)
    hit(shot(e), e)
    assert.equal(s.sites.length, 1)
    if (mutated) {
      p.graft.hole = { x: 350, y: e.y }
      advance()
      p.graft.hole = null
      advance()
    } else travel(shot(e))
    assert.equal(s.sites.length, 0)
    assert.ok(damaged(e))
    assert.equal(count(), 3 * loaded)
  },
  demolition({ p, foe, shot, hit, advance, kick, count, mutated, loaded }) {
    const e = foe(220)
    if (mutated) p.plating = 4
    hit(shot(e), e)
    advance()
    assert.ok(!damaged(e))
    kick()
    assert.ok(damaged(e))
    assert.equal(!!e.burn, loaded)
    assert.equal(count(), 2 * mutated)
  },
  chainbreaker({ p, s, foe, shot, hit, advance, release, count, mutated, loaded }) {
    const pin = foe(195), mid = foe(145)
    if (mutated) p.graft.hole = { x: 0, y: 0 }
    hit(shot(pin), pin)
    advance()
    assert.ok(damaged(mid))
    if (mutated) assert.equal(p.graft.hole.x, pin.x)
    const hp = mid.hp
    release()
    assert.ok(mid.hp < hp && !s.pin)
    assert.equal(count('rail'), +loaded)
  },
  stampede({ fire, kick, count, mutated, loaded }) {
    for (let i = 0; i < 8; i++) fire()
    kick()
    kick()
    assert.equal(count('maul'), 1)
    assert.equal(count('spark'), 4 * mutated)
    assert.equal(count('saw'), 2 * loaded)
  },
  skyforge({ fire, foe, jump, advance, count, mutated, loaded }) {
    for (let i = 0; i < 3; i++) {
      foe(160 + i * 52)
      fire()
    }
    jump()
    advance(61)
    assert.equal(count('maul'), 3)
    assert.equal(count('saw'), 3 * mutated)
    assert.equal(count('moth'), 3 * loaded)
  },
  pincer({ p, foe, shot, hit, count, mutated, loaded }) {
    const e = foe(195), front = shot(), rear = shot(p, { side: true, volley: front.volley })
    assert.ok(rear.x > e.x && rear.vx < 0)
    hit(front, e)
    assert.equal(count(), 0)
    hit(rear, e)
    assert.equal(count('rail'), 2 * loaded + mutated)
  },
  bankheist({ s, foe, jump, fire, mutated, loaded }) {
    const targets = [foe(150), foe(220), foe(290)]
    jump()
    fire()
    assert.equal(s.coins.length, +mutated)
    assert.equal(targets.filter(damaged).length, 1 + loaded)
  },
  hotstreak({ g, p, fire, advance, release, count, mutated, loaded }) {
    for (let i = 0; i < 4; i++) {
      fire()
      p.shots++
      advance(12)
    }
    assert.equal(count(), 6 + 2 * loaded)
    if (mutated) p.graft.lock = 1
    release()
    assert.equal(count(), 14 + 2 * loaded)
    assert.equal(g.shots.filter(b => b.source === 'vent').length, 8 * mutated)
  },
}

test('a rapid fourth Buckshot blast accelerates the first vortex instead of erasing it', () => {
  const path = gunPaths.scatter.find(path => path.id === 'supernova')
  const { g, s, fire, advance } = range(path, false, false)
  for (let j = 0; j < 4; j++) {
    fire()
    advance(1)
  }
  assert.equal(s.wells.length, 3)
  assert.ok(g.fx.some(f => f.type === 'ring' && f.n === 47))
})

test('a manual downshot still launches each pilot with identical evolutions in co-op', () => {
  for (const { gun, id, gene } of Object.values(gunPaths).flat()) {
    const g = start(141, [gun, gun], fresh(), false, false, { mutations: [gene, gene] })
    for (const p of g.players) Object.assign(p, { ground: false, vy: 0, evolution: id })
    pathHooks.stage(g)
    const [a, b] = g.players
    assert.notEqual(a.pathState, b.pathState)
    for (const p of g.players) {
      assert.ok(shoot(g, p, Math.PI / 2), id)
      assert.ok(p.vy <= -guns[gun][3], id)
      assert.ok(g.shots.some(b => b.p === p && b.main), id)
    }
  }
})

for (const path of Object.values(gunPaths).flat()) {
  test(path.name + ' with and without ' + path.gene + ' and ' + path.cargo, () => {
    for (const mutated of [false, true]) for (const loaded of [false, true]) {
      const r = range(path, mutated, loaded)
      scenarios[path.id](r)
      for (const b of r.g.shots) {
        assert.equal(b.p, r.p)
        assert.ok(Number.isFinite(b.x + b.y + b.vx + b.vy + b.d))
      }
    }
  })
}
