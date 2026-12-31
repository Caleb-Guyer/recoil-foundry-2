import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guns, fresh, blank } from '../catalog.js'
import { start, addFoe } from '../run.js'
import { shoot, move, step, projectiles } from '../sim.js'

function range(gun, seat = 0) {
  const g = start(7572, Array(seat + 1).fill(gun), fresh(), false, false, { difficulty: 1 })
  for (const key of ['foes', 'tiles', 'drops', 'traps', 'gates', 'track', 'gaps']) g[key] = []
  g.right = 504
  g.total = 0
  const p = g.players[seat]
  p.x = 200
  const fire = (u = {}) => move(g, p, { ...blank(), fire: true, ...u })
  const fly = ticks => { while (ticks-- > 0) projectiles(g) }
  const target = (x, y = 0, kind = 'wasp') => addFoe(g, kind, p.x + x, p.y + y)
  return { g, p, fire, fly, target }
}

for (const [gun, [name, , cooldown, impulse]] of Object.entries(guns)) {
  test(name + ' keeps its full launch, normal trigger interval and tank lift in both seats', () => {
    for (const seat of [0, 1]) {
      for (const tilt of [-0.01, 0, 0.01]) {
        const { g, p, target, fly } = range(gun, seat)
        const tank = target(0, 0, 'can')
        const a = Math.PI / 2 + tilt
        shoot(g, p, a, false, false, {}, false, true)
        assert.ok(Math.abs(p.vy + impulse * Math.sin(a)) < 1e-7)
        assert.equal(p.ready, cooldown)
        const start = p.vy
        fly(3)
        assert.ok(!tank.hp, gun)
        assert.equal(p.vy, start - 118)
        assert.equal(g.fx.filter(e => e.type === 'piston').length, 1)
        if (seat) assert.equal(g.players[0].vy, 0)
      }
      const { g, p } = range(gun, seat)
      let taps = 0
      for (let i = 0; i < 50 && p.shots < 2; i++) {
        const down = i > 0 && p.ready < 0.075 && !taps
        if (down) taps++
        const inputs = g.players.map(() => blank())
        inputs[seat] = { ...blank(), fire: true, down, drop: down }
        step(g, inputs)
      }
      assert.equal(taps, 1)
      assert.equal(p.shots, 2)
      assert.equal(p.angle, Math.PI / 2)
    }
  })
}

test('Rail pierces a target against the barrel and the whole line beyond without touching the rear', () => {
  const { p, g, target, fly } = range('rail')
  const row = [-2, 1, 45, 92, 200].map(dx => target(dx, 0, 'gunner'))
  for (const e of row) e.hp = e.max = 200
  shoot(g, p, 0)
  fly(12)
  assert.deepEqual(row.map(e => e.max - e.hp), [0, 90, 90, 90, 90])
  assert.equal(g.fx.filter(f => f.pierced).length, 3)
})

test('Buzz saw catches a target grazing its turnaround in both directions, once per pass', () => {
  for (const dx of [-162, 162]) {
    const { p, g, target, fly } = range('saw')
    const edge = target(dx, 0, 'gunner')
    edge.hp = edge.max = 200
    shoot(g, p, dx < 0 ? Math.PI : 0)
    fly(17)
    assert.equal(edge.max - edge.hp, 40)
    fly(24)
    assert.equal(edge.max - edge.hp, 80)
  }
})

test('Hornet tracks active threats past warnings and fuel and can turn back on a level pass', () => {
  for (const blocker of ['can', 'warning', 'reverse']) {
    const { p, g, target, fly } = range('swarm')
    const e = target(blocker === 'reverse' ? -70 : 180)
    if (blocker === 'can') target(65, -38, 'can')
    if (blocker === 'warning') target(65, -38).warn = 1
    shoot(g, p, 0)
    if (blocker === 'reverse') Object.assign(g.shots[0], { vx: 435, vy: 0 })
    fly(87)
    assert.equal(e.max - e.hp, 10, blocker)
  }
})

test('Furnace takes the low arc to reachable platforms without correcting manual aim', () => {
  for (const x of [-170, 170, 260]) for (const y of [-100, -50, 0]) {
    const { p, target, fire, fly } = range('forge')
    const e = target(x, y)
    fire()
    assert.ok(Math.sin(p.angle) < 0)
    fly(80)
    assert.ok(e.hp <= 0)
  }
  const { g, target, fire } = range('forge')
  target(185, -80)
  fire({ angle: 0 })
  assert.equal(g.shots[0].vy, 0)
})

test('Flywheel carries a lunge into its swing but its recoil stays the same', () => {
  for (const vx of [-190, 0, 190]) {
    const { p, g, target, fly } = range('maul')
    const edge = target(85)
    p.vx = vx
    shoot(g, p, 0)
    assert.equal(p.vx, vx - 0.21 * 164)
    fly(10)
    assert.equal(edge.hp <= 0, vx > 0)
  }
})

test('only a close, incoming reply counts as the Flywheel pilot’s team parry', () => {
  for (const [dx, vx, bit] of [[16, -95, 2], [16, 95, 0], [44, -95, 0]]) {
    const { p, g, fly } = range('maul', 1)
    g.show = { team: true, parried: 0 }
    const reply = { x: p.x + dx, y: p.y, vx, vy: 0, reply: true }
    g.enemy.push(reply)
    shoot(g, p, 0)
    fly(6)
    assert.ok(reply.remove)
    assert.equal(g.show.parried, bit)
  }
})

test('Sidewinder uses separate muzzles and leaves manually aimed barrels opposed', () => {
  for (const auto of [true, false]) {
    const { p, g, target, fire, fly } = range('twin')
    const front = target(4), rear = target(-100, -65)
    fire(auto ? {} : { angle: 0 })
    assert.ok(g.shots[1].x < p.x && g.shots[0].x > p.x)
    assert.equal(g.shots.length, 2)
    assert.equal(p.vx, -111 * 0.21 * 0.992)
    fly(18)
    assert.equal(front.max - front.hp, 19)
    assert.equal(rear.max - rear.hp, auto ? 19 : 0)
  }
})
