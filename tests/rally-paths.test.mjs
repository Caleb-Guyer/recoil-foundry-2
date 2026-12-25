import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fresh, home, midbosses } from '../catalog.js'
import { stage, start } from '../run.js'
import { barrel, stripeExchange } from '../showdown.js'
import { waveX } from '../rush.js'
import { step, api } from '../sim.js'

const routes = JSON.parse(readFileSync(new URL('./rally-paths.json', import.meta.url)))
const seeds = [88806, 1347, 910964]
const stops = [4, 6, 7, 12, 18]

// Start at the exchange threshold. After this setup, both recordings
// use only real inputs. Neither forces a difficulty, pattern or aim.
function setup({ job, seed, level }) {
  const g = start(seed, ['rivet', 'rivet'], fresh(), false, false, {
    totalLegs: [4, 7].includes(level) ? 10 : 24,
  })
  g.level = level - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 1.85
  // Preserve the exact starting state of these archived stripe recordings.
  step(g, [{}, {}])
  for (const e of g.foes) if (e.boss) e.hp = Math.ceil(e.max * 0.45)
  stripeExchange(g, api, assert.fail)
  assert.ok(g.show?.team)
  assert.equal(g.show.intro, level === 4 || level === 6)
  assert.ok(!g.pup && !Object.keys(g.m).length)
  return g
}

// One base-32 symbol per frame. Counter tapes tap once on the first bell.
function decode(symbol, fire) {
  const bits = parseInt(symbol, 32)
  assert.ok(Number.isInteger(bits) && (bits & 3) < 3)
  return {
    move: (bits & 3) - 1,
    hold: !!(bits & 4),
    jump: !!(bits & 8),
    drop: !!(bits & 16),
    fire,
  }
}

function guns(s) {
  const paths = s.guns.map(barrel)
  if (paths.length) assert.ok(s.fireAt - s.age >= 0.74 - 1e-8)
  return { paths, at: s.fireAt, rounds: s.rounds, cadence: s.cadence }
}

function checkFire(g, warning, due, trajectories) {
  const shots = g.enemy.filter((b) => b.reply && b.t === 0)
  assert.equal(shots.length, due ? warning.paths.length : 0)
  for (const [i, b] of shots.entries()) {
    const q = warning.paths[i]
    assert.equal(b.x, q.x)
    assert.equal(b.y, q.y)
    assert.ok(b.vx * q.dx + b.vy * q.dy > 0)
    assert.ok(Math.abs(b.vy * q.dx - b.vx * q.dy) < 1e-7)
    trajectories.set(b, { x: b.x, y: b.y, vx: b.vx, vy: b.vy })
  }
  // A subsequent lock must never steer rounds already in flight.
  for (const b of g.enemy) {
    if (!b.reply) continue
    const origin = trajectories.get(b)
    assert.equal(b.vx, origin.vx)
    assert.equal(b.vy, origin.vy)
    assert.ok(Math.abs(b.x - origin.x - b.t * origin.vx) < 1e-6)
    assert.ok(Math.abs(b.y - origin.y - b.t * origin.vy) < 1e-6)
  }
  return shots.length
}

test('Movement and counter recordings cover every rival, all five co-op stops and three seeds', () => {
  const seen = new Set(
    routes.map(({ job, level, seed, tap }) => [job, level, seed, tap !== undefined].join()),
  )
  assert.equal(routes.length, midbosses.length * seeds.length * stops.length * 2)
  for (const job of midbosses)
    for (const seed of seeds)
      for (const level of stops)
        for (const counter of [false, true]) assert.ok(seen.has([job, level, seed, counter].join()))
})

function field(s) {
  return JSON.stringify([
    s.axis, s.holes, s.bands, s.cross, s.lead, s.duration, s.hot, s.press?.at, s.press?.cut,
  ])
}

function verify(route, stats) {
  const g = setup(route)
  const { job, seed, level, inputs, tap } = route
  const counter = tap !== undefined
  // First stops deliberately allow a novice's longer reaction pause.
  const wait = level === 4 || level === 6 ? 22 : 12
  const trajectories = new WeakMap()
  const hp = g.players.map((p) => p.hp)
  assert.equal(inputs.length, 2)
  assert.equal(inputs[0].length, inputs[1].length)
  if (counter) assert.ok(Number.isInteger(tap) && tap >= wait && tap < inputs[0].length)
  let index = -1,
    locks = 0,
    pause = 0,
    thirdAims = 0,
    returns = 0,
    geometry,
    waves,
    warning
  for (let f = 0; f < inputs[0].length; f++) {
    const s = g.show
    assert.ok(s)
    stats.frames++
    if (s.index !== index) {
      assert.equal(s.index, index + 1)
      index = s.index
      assert.equal(s.rally, index >= 2)
      assert.equal(s.returned, counter && index > 0 ? 1 : 0)
      assert.equal(s.hot, index >= 2)
      stats.strikes++
      if (s.rally) stats.rallies++
      if (s.hot) stats.hot++
      assert.equal(s.locks, 0)
      locks = 0
      pause = wait
      warning = guns(s)
      geometry = field(s)
      waves = structuredClone(s.rush?.waves || [])
      stats.waves += waves.length
      assert.equal(!!s.press, s.hot && s.axis === 'x')
      if (s.press) {
        assert.equal(s.press.done, false)
        assert.equal(s.press.cut, level === 4 ? undefined : level === 7 || !waves.length ? 145 : 125)
        assert.equal(s.press.force, s.intro ? 1 : 2)
        if (waves.length) {
          const [out, back] = waves
          // Neither wave crosses the car while the vertical stripes close.
          const turn = (out.start + out.span + back.start) / 2
          assert.ok(Math.abs(s.press.at - turn) < 1e-8)
        } else {
          assert.ok(s.press.at >= 1.38)
          assert.ok(s.fireAt - s.press.at >= 0.74 - 1e-8)
        }
      }
      if (s.rally && index % 2 === 0) {
        assert.equal(waves.length, 2)
        const [out, back] = waves
        assert.equal(back.from, -out.from)
        assert.notEqual(out.parry, back.parry)
        const gap = back.start - out.start - out.span
        assert.ok(gap >= (out.low && back.low ? 1.29 : 0.99) - 1e-8)
        returns++
      }
    } else if (s.locks !== locks) {
      assert.equal(s.locks, locks + 1)
      assert.ok(s.rearmed && s.locks <= 2)
      if (s.hot) {
        const eased = level === 7 && s.index < 4
        assert.equal(s.rounds, eased ? 1 : s.rush ? 2 : 3)
      }
      locks = s.locks
      if (locks === 2) {
        assert.ok(s.hot && level === 18 && !s.rush)
        thirdAims++
        stats.thirdAims++
      }
      stats.reloads++
      pause = wait
      warning = guns(s)
    }
    assert.equal(field(s), geometry)
    if (s.rush) {
      assert.equal(s.rush.waves.length, waves.length)
      for (const [i, w] of s.rush.waves.entries()) {
        const start = waves[i]
        assert.equal(w.x, waveX(start, s.age))
        for (const k of ['from', 'low', 'start', 'span', 'r', 'parry']) assert.equal(w[k], start[k])
        assert.ok(!w.hit && !w.cancelled)
      }
    }
    // A reload changes the aim in the same tick the old volley launches.
    // Compare that shot to the previous warning, before snapshotting the new one.
    if (s.guns.length) {
      assert.equal(s.fireAt, warning.at)
      assert.equal(s.rounds, warning.rounds)
      assert.equal(s.cadence, warning.cadence)
      assert.deepEqual(s.guns.map(barrel), warning.paths)
    }
    const next = s.age + 1 / 60
    const due =
      warning.paths.length > 0 &&
      next < s.lead - 0.4 &&
      s.volley < warning.rounds &&
      next >= warning.at + s.volley * warning.cadence
    if (due) {
      stats.volleys++
      if (s.rally && s.roof && s.guns.some((q) => q.axis === 'y' && q.at === 44))
        stats.ceilingFire++
    }
    assert.equal(s.chimed, s.age >= s.lead - 0.35)
    if (s.chimed) assert.ok(!s.rush && !s.guns.length && !g.enemy.some((b) => b.reply))
    if (f === tap) assert.ok(index === 0 && s.chimed)
    const cmd = inputs.map((t) => decode(t[f], f === tap))
    if (pause-- > 0)
      assert.ok(cmd.every((u) => !u.move && !u.jump && !u.drop && !u.hold && !u.fire))
    const incoming = g.enemy
    const press = s.press
    if (press) {
      assert.equal(press.warned, s.age >= press.at - 0.8)
      assert.equal(press.done, s.age >= press.at)
    }
    const pressing = press && !press.done && next >= press.at
    step(g, cmd)
    if (pressing) {
      assert.ok(press.done)
      if (press.cut) {
        stats.clamps++
        if (press.cut === 145) stats.lowerClamps++
        for (const pilot of g.players) assert.ok(pilot.y >= press.cut)
      }
      if (waves.length) stats.turns++
      else stats.openers++
      for (const pilot of g.players)
        assert.ok(!s.bands.some(({ lo, hi }) => pilot.x > lo && pilot.x < hi))
    }
    // Verify actual separation as well as HP. A shield or damage
    // reduction should never turn a collision into a no-hit route.
    for (const shot of incoming) {
      if (!shot.reply || shot.t === 0) continue
      for (const pilot of g.players) {
        const x = shot.x - pilot.x,
          y = shot.y - pilot.y
        assert.ok(x * x + y * y >= (shot.r + 7) ** 2)
      }
    }
    assert.equal(s.hit, 0)
    assert.ok(s.lost[0] === 0 && s.lost[1] === 0)
    stats.rounds += checkFire(g, warning, due, trajectories)
    assert.equal(g.damageTaken, 0, [job, level, seed, f].join(' '))
    assert.equal(g.hitsTaken, 0)
    for (const p of g.players) {
      assert.equal(p.hp, hp[p.id])
      assert.ok(!p.inv && !p.dash && !p.kicks)
      assert.equal(p.shots, counter && f >= tap ? 1 : 0)
    }
  }
  assert.equal(index, level === 18 ? 6 : 5)
  assert.equal(thirdAims, level === 18 ? 2 : 0)
  assert.equal(returns, level === 18 ? 3 : 2)
  if (level === 4 || level === 6) assert.equal(g.rally, 'clear')
  assert.ok(g.showDone && !g.show)
}

for (const counter of [false, true]) {
  const label = counter ? 'One opening counter' : 'Only movement'
  test(
    label + ' clears without damage after 22 neutral frames at opening stops and 12 later',
    (t) => {
      const stats = {
        frames: 0,
        strikes: 0,
        rallies: 0,
        hot: 0,
        waves: 0,
        turns: 0,
        clamps: 0,
        lowerClamps: 0,
        openers: 0,
        reloads: 0,
        thirdAims: 0,
        volleys: 0,
        rounds: 0,
        ceilingFire: 0,
      }
      for (const route of routes) if ((route.tap !== undefined) === counter) verify(route, stats)
      assert.ok(stats.turns > 0 && stats.openers > 0)
      assert.ok(stats.clamps > 0 && stats.clamps < stats.turns + stats.openers)
      assert.ok(stats.lowerClamps > 0 && stats.lowerClamps < stats.clamps)
      assert.ok(stats.ceilingFire > 0)
      assert.equal(stats.thirdAims, midbosses.length * seeds.length * 2)
      assert.equal(stats.hot, stats.rallies)
      t.diagnostic(JSON.stringify(stats))
    },
  )
}
