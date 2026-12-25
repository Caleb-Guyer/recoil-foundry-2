import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { home, fresh } from '../catalog.js'
import { observeRun } from '../instinct.js'
import { stepBoss } from '../boss-ai.js'
import { stepMarshal } from '../marshal.js'

function duel(kind, seed, sprint = false, level = 18, n = 2) {
  const g = start(seed, Array(n).fill('rivet'), fresh(), false, false)
  g.level = level - 1
  for (let i = 0; i < 90; i++) {
    for (const p of g.players)
      Object.assign(p, { x: 45 + (sprint ? 2 * i : 0) + p.id * 163, vx: sprint ? 120 : 0, y: 234 })
    observeRun(g)
  }
  stage(g, { job: kind, scene: home[kind], mod: 'normal' })
  const [p, q] = g.players,
    [e, mate] = g.foes
  for (const who of g.players) Object.assign(who, { x: 87 + 168 * who.id, y: 234, vx: 0, vy: 0 })
  const shots = [],
    hits = []
  const attack = {
    warn(g, ...args) {
      g.fx.push({ type: 'warn', args })
    },
    shot(g, ...args) {
      shots.push(args)
    },
    hurt(g, who) {
      hits.push(who.id)
    },
  }
  function tick() {
    observeRun(g)
    if (kind === 'marshal') stepMarshal(g, e, p, 1 / 60, attack)
    else {
      stepBoss(g, e, p, 1 / 60, attack)
      if (mate) stepBoss(g, mate, p, 1 / 60, attack)
    }
  }
  const run = { g, p, q, e, mate, tick, shots, hits }
  tick()
  return run
}

function marshal(mode) {
  for (let i = 1; i < 90; i++) {
    const v = duel('marshal', i, mode === 'hop')
    if (v.e.mode === mode) return v
  }
  assert.fail('No ' + mode + ' opener')
}

for (const job of ['twins', 'baron'])
  test(
    job + ' holds the second battery through the whole tell and fires along the announced lines',
    () => {
      const { g, e, p, q, mate, tick, shots } = duel(job, 42)
      for (let i = 0; i < 35 && !e.jet; i++) tick()
      const { t, lines, speed } = e.jet
      assert.ok(t >= 0.6)
      const w = g.fx.filter((f) => f.battery === e.uid)
      assert.deepEqual(
        w.map((f) => f.args),
        lines.map((ray) => [...ray, t]),
      )
      if (job === 'baron') {
        assert.equal(lines.length, 2)
        assert.ok(Math.hypot(lines[0][0] - lines[1][0], lines[0][1] - lines[1][1]) >= 72)
      }
      p.y = 77
      q.x = 402
      const fired = () => shots.filter((s) => s[3] === speed)
      for (let n = 0; n < Math.ceil(t * 60) - 1; n++) {
        tick()
        if (mate) assert.deepEqual([mate.x, mate.y], lines[0].slice(0, 2))
      }
      assert.equal(fired().length, 0)
      for (let i = 0; i < 2 && !fired().length; i++) tick()
      assert.deepEqual(
        fired(),
        w.map(({ args: [x, y, a, b] }) => [x, y, Math.atan2(b - y, a - x), speed, 6]),
      )
      assert.ok(!g.fx.some((f) => f.battery === e.uid))
    },
  )

test('losing either brother during the windup cancels covering fire', () => {
  for (const index of [0, 1]) {
    const { e, g, tick, shots } = duel('twins', 70)
    for (let i = 0; i < 25 && !e.jet; i++) tick()
    const speed = e.jet.speed
    g.foes[index].hp = 0
    for (let i = 0; i < 51; i++) tick()
    assert.ok(!shots.some((s) => s[3] === speed))
    assert.ok(!g.fx.some((f) => f.battery))
  }
})

test('the double lasso leaves a fixed exit, catches each pilot once, and allows a hat interrupt', () => {
  for (const response of ['hold', 'move', 'stomp']) {
    const { e, p, q, tick, hits } = marshal('sight')
    for (let i = 0; i < 35 && !e.loop; i++) tick()
    const h = e.loop
    assert.ok(h.span >= 1)
    assert.ok(h.other.x - h.x - h.r - h.other.r >= 48)
    if (response === 'move') p.x = q.x = (h.x + h.other.x) / 2
    if (response === 'stomp') {
      p.x = e.x - 5 * e.face
      p.y = e.y - 42
      p.vy = 58
      tick()
      assert.equal(e.mode, 'dazed')
      assert.equal(e.loop, null)
    }
    for (let i = 0; i < 55; i++) tick()
    assert.equal(hits.length, 0)
    for (let i = 0; i < 26; i++) tick()
    assert.deepEqual(hits, response === 'hold' ? [0, 1] : [])
  }
})

test('shooting the Marshal’s coin interrupts both bank lines and the loop', () => {
  for (const cancel of [true, false]) {
    const { e, p, q, g, tick, shots } = marshal('toss')
    for (let i = 0; i < 60 && e.mode !== 'bank'; i++) tick()
    assert.notEqual(e.coin.second, undefined)
    const { x, y, second } = e.coin
    if (cancel) g.shots.push({ x, y, r: 1 })
    p.y = 97
    q.y = 49
    for (let i = 0; i < 60 && e.mode === 'bank'; i++) tick()
    if (cancel) {
      assert.equal(e.loop, null)
      assert.equal(shots.length, 0)
      assert.ok(!g.fx.some((f) => f.marshal === e.uid))
    } else {
      assert.equal(shots.length, 2)
      assert.deepEqual(shots[1].slice(0, 3), [x, y, second])
    }
  }
})

test('the Marshal’s deck strike respects the two marked heights', () => {
  const { e, p, q, g, tick, hits } = marshal('hop')
  assert.ok(e.shock)
  assert.deepEqual(
    g.fx.filter((f) => f.marshal === e.uid).map((f) => f.args[1]),
    [205, 235],
  )
  p.y = 204
  q.y = 205
  for (let i = 0; i < 46; i++) tick()
  assert.deepEqual(hits, [])
  for (let i = 0; i < 10; i++) tick()
  assert.deepEqual(hits, [1])
})

test('the first solo stop leaves the pilot room to learn', () => {
  for (const job of ['marshal', 'baron', 'twins']) {
    const { e, tick } = duel(job, 42, false, 6, 1)
    for (let i = 0; i < 94; i++) {
      tick()
      assert.ok(!e.jet && !e.shock && !e.loop?.other)
    }
  }
})
