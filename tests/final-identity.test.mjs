import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, home } from '../catalog.js'
import { start, stage } from '../run.js'
import { step, damage, api } from '../sim.js'
import { finalOrder } from '../pilot-hud.js'
import { drawFinale, storeHit } from '../finale.js'
import { parallax } from '../parallax.js'

function room(job, crew = 1, difficulty = 0, totalLegs = 24) {
  const g = start(254801, Array(crew).fill('rivet'), fresh(), false, false, {
    totalLegs,
    difficulty,
  })
  g.level = totalLegs - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.firstBoss = 'digger'
  const [p, q] = g.players,
    [e] = g.foes
  damage(g, e, e.max, p)
  const tick = (a = {}, b = {}) =>
    step(g, [
      { ...blank(), ...a },
      { ...blank(), ...b },
    ])
  return { g, e, p, q, tick }
}

function draw(g) {
  const snapshot = JSON.stringify(g.finale)
  drawFinale(
    {
      fillRect(...xs) {
        assert.ok(xs.every(Number.isFinite))
      },
    },
    g,
  )
  assert.equal(JSON.stringify(g.finale), snapshot)
}

test('One brake releases one coupler. A real spring sends the plow back and swaps the next launch rail', () => {
  for (const total of [10, 24])
    for (const tier of [0, 1, 2, 3]) {
      const { g, e, p, tick } = room('boss', 1, tier, total)
      const b = g.brake
      Object.assign(p, { x: b.x, y: b.y })
      for (let f = 0; f < 160 && finalOrder(g, p, e) !== 'KICK'; f++) tick()
      const s = b.wave
      assert.ok(!g.brake && s.coupler && s.pass === 0)
      assert.equal(finalOrder(g, p, e), 'KICK')
      draw(g)
      const before = e.hp
      tick({ kick: true })
      assert.equal(g.spent, 1)
      assert.equal(e.hp, before)
      assert.ok(s.reversed && s.recoil && !s.coupler)
      assert.equal(s.dest, s.origin)
      assert.equal(e.charge, 42)
      const start = s.origin
      for (let f = 0; f < 160 && s.pass === 0; f++) {
        tick()
        if (f === 10) draw(g)
        assert.ok(!s.coupler)
      }
      assert.equal(s.pass, 1)
      assert.equal(s.origin, start)
      assert.equal(s.dir, -1)
      assert.ok(s.start - s.t > 0.7)
      assert.equal(g.hitsTaken, 0)
      for (let f = 0; f < 400 && !s.done; f++) {
        tick()
        assert.ok(!s.coupler)
      }
      assert.ok(s.done)
      assert.equal(e.x, 449)
      assert.equal(e.hp, before - 42)
    }
})

test('A shot, a kick from behind or an unpulled brake cannot break the pin. A full charge can', () => {
  const { g, e, p } = room('boss')
  const s = (e.duel.wave = { pass: 0, origin: 449, dir: -1, t: 1, end: 1.67, coupler: true })
  e.loaded = true
  storeHit(g, e, 42, p, api, 'kick')
  assert.ok(!s.recoil)
  g.brake = null
  storeHit(g, e, 42, p, api, 'shot')
  assert.ok(!s.recoil)
  p.x = e.x + 5
  storeHit(g, e, 42, p, api, 'kick')
  assert.ok(!s.recoil)
  p.x = e.x - 5
  storeHit(g, e, 42, p, api, 'kick')
  assert.ok(s.recoil)
})

test('Once both lamps break the stolen star feeds only the exposed segment', () => {
  const { g, e, p, tick } = room('ghost')
  p.x = 256
  for (let f = 0; f < 100 && !e.prism?.stars[0]; f++) {
    tick({ jump: e.prism?.age === 23, hold: true })
  }
  const s = e.prism
  assert.ok(s.stars[0])
  for (const lamp of g.foes.filter((f) => f.lamp)) damage(g, lamp, lamp.max, p)
  const hp = e.hp
  // Use an actual fire press during cooldown to isolate the star's charge.
  p.ready = 2
  for (let f = 0; f < 100 && s.age < s.strike; f++) tick({ fire: true })
  assert.ok(!e.shroud && s.stars[0].primed)
  assert.equal(e.hp, hp)
  assert.equal(e.charge, e.max * 0.025)
  assert.equal(e.charger, p.id)
  assert.equal(p.shots, 0)
})

test('A stock jump can steal the Lantern light. The ward follows through red glass and lasts one bell', () => {
  for (const total of [10, 24])
    for (const tier of [0, 1, 2, 3]) {
      const { g, e, p, tick } = room('ghost', 1, tier, total)
      p.x = 256
      for (let j = 0; j < 120 && !e.prism?.stars[0]; j++) {
        const s = e.prism
        tick({ jump: s && s.age === Math.round(s.strike * 0.61) - 28, hold: true })
      }
      const s = e.prism
      assert.ok(s.stars[0] && s.beat === 0 && s.age < s.strike)
      assert.equal(finalOrder(g, p, e), 'CLEAR')
      draw(g)
      const lamps = g.foes.filter((f) => f.lamp)
      // Isolate the reward from the damage of the shot itself.
      Object.assign(p, { x: 8, y: 38, fireHeld: true })
      while (s.age < s.strike) parallax(g, e, api)
      assert.ok(s.gems.every((m) => !m.owners.includes(0)))
      assert.equal(s.safe.length, 1)
      assert.equal(g.hitsTaken, 0)
      assert.equal(lamps.filter((f) => f.hp === Math.floor(f.max / 2)).length, 1)
      for (let i = 0; i < 38 && s.beat === 0; i++) parallax(g, e, api)
      assert.equal(s.beat, 1)
      assert.equal(s.stars.length, 0)
      assert.ok(e.shroud)
    }
})

test('Each star protects only its catcher. Partners can carry their own even if they swap sides', () => {
  for (const miss of [false, true]) {
    const { g, e, p, q } = room('ghost', 2, 2)
    const hits = []
    const a = {
      ...api,
      hurt(g, p) {
        hits.push(p.id)
      },
    }
    for (const pilot of [p, q]) Object.assign(pilot, { x: 8, y: 40 })
    for (let i = 0; i < 33; i++) parallax(g, e, a)
    const s = e.prism
    for (const [i, pilot] of [p, q].entries()) {
      if (miss && i) continue
      Object.assign(pilot, { x: s.comets[i].x, y: s.comets[i].y, ground: false })
    }
    parallax(g, e, a)
    assert.ok(s.stars[0])
    assert.equal(!!s.stars[1], !miss)
    p.x = 501
    q.x = 8
    p.y = q.y = 40
    while (s.age < s.strike) parallax(g, e, a)
    assert.deepEqual(hits, miss ? [1] : [])
    assert.ok(g.foes.filter((f) => f.lamp).every((l) => l.hp === l.max))
  }
})
