import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, home, scheduledBoss, bosses, loopBosses } from '../catalog.js'
import { stage, loopRide } from '../run.js'
import { signal, decide } from '../signals.js'
import {
  punchTicket,
  conductorCue,
  stepConductor,
  conductorField,
  drawConductor,
} from '../conductor.js'
import { step, api } from '../sim.js'
import { startReplay } from './tour-kit.js'
import { conductorPilot } from './conductor-pilot.mjs'

function arena(seats = 1, max = false) {
  const g = startReplay(
    3615627,
    ['rail', 'twin'].slice(0, seats),
    { difficulty: 2, totalLegs: 24 },
    max,
  )
  g.loop = 3
  g.pursuers = []
  g.level = 23
  stage(g, { job: 'conductor', scene: home.conductor, mod: 'normal' })
  return { g, s: g.conductor, e: g.foes[0], p: g.players[0] }
}
function until(g, condition, buttons = () => blank(), limit = 360) {
  for (let i = 0; i < limit; i++) {
    if (condition()) return
    step(
      g,
      g.players.map((p) => buttons(g, p, i)),
    )
    g.sounds.length = 0
  }
  assert.ok(condition(), String(condition))
}

test('A spotter on Last departure cannot change tickets, targeting or survival', () => {
  for (const id of [0, 1]) {
    const pair = [arena(2, true).g, arena(2, true).g]
    for (const g of pair) {
      g.rescues = 1
      g.players[id].hp = 0
      g.players[1 - id].hp = 1
    }
    for (let f = 0; f < 360 && pair[0].mode === 'play'; f++) {
      for (const [i, g] of pair.entries()) {
        const mate = g.players[1 - id]
        const u = i ? { ...blank(), fire: true, spotX: mate.x, spotY: mate.y } : blank()
        step(g, g.players.map(p => p === mate ? conductorPilot(g, p, f) : u))
      }
    }
    assert.equal(pair[0].spotPlays, 0)
    assert.ok(pair[1].spotPlays > 0)
    assert.equal(pair[1].players[id].callsMade, pair[1].spotPlays)
    assert.equal(pair[1].players[1 - id].callsMade, undefined)
    delete pair[1].players[id].callsMade // only the verified results counter
    const combat = ({ spotter, spotPlays, teamFinishes, ...state }) => state
    assert.deepEqual(combat(pair[0]), combat(pair[1]))
  }
})

test('Last departure is only offered after looping. Both routes alternate the rivals and keep all three final choices', () => {
  for (const totalLegs of [10, 24]) {
    const g = startReplay(47254, ['twin'], { totalLegs })
    assert.ok(loopBosses.every((job) => !bosses.includes(job)))
    assert.equal(signal(g, 'night').choices[1].key, 'day')
    for (let n = 1; n <= totalLegs; n++) assert.ok(!loopBosses.includes(scheduledBoss(g, n)))
    let prior
    for (let lap = 1; lap <= 4; lap++) {
      Object.assign(g, { job: lap === 1 ? 'boss' : 'conductor', level: totalLegs, mode: 'win' })
      assert.ok(loopRide(g))
      const fights = (totalLegs === 10 ? [4, 7] : [6, 18]).map((n) => scheduledBoss(g, n))
      assert.deepEqual(new Set(fights), new Set(['kestrel', 'kiln']))
      assert.notEqual(fights[0], prior)
      prior = fights[0]
      assert.ok(!Object.values(g.stops).includes('switch'))
      for (const [i, id] of ['ghost', 'conductor', 'boss'].entries()) {
        const test = structuredClone(g)
        test.level = totalLegs - 2
        test.mode = 'draft'
        test.signal = signal(test, 'night')
        assert.ok(decide(test, i))
        assert.equal(scheduledBoss(test, totalLegs), id)
      }
    }
  }
})

test('A red signal allows time to release and only prints a held trigger once. Neither stamp retargets', () => {
  const { g, s, p } = arena(2, true)
  until(
    g,
    () => s.lit,
    () => ({ ...blank(), fire: true }),
  )
  assert.ok(s.t < 0.82 && s.ink.every((h) => h.pilot == null))
  until(
    g,
    () => s.t >= 1.07,
    (_, p) => ({ ...blank(), fire: !p.id }),
  )
  const echo = s.ink.find((h) => h.pilot === 0)
  assert.ok((echo.at - s.t) / s.tempo > 0.94)
  const x = echo.x
  p.x = 470
  until(
    g,
    () => s.t > 1.48,
    (_, p) => ({ ...blank(), fire: !p.id }),
  )
  assert.equal(echo.x, x)
  assert.equal(s.ink.filter((h) => h.pilot != null).length, 1)
})

test('Co-op tickets use actual springs, count kicks once, mend one heart and never double-pay a frozen stamp', () => {
  const { g, s, p, e } = arena(2)
  p.inv = 0
  api.hurt(g, p, p.x, 2)
  const hp = p.hp
  api.heal(g, p, 10)
  assert.equal(p.hp, hp)
  assert.equal(p.cracks, 2)
  // Isolate the ticket repair from the next scheduled column hit.
  p.inv = 3
  e.ice = 45
  api.damage(g, e, e.max * 300, p, 'shot')
  assert.equal(e.hp, e.max)
  assert.equal(e.stored, e.max)
  until(g, () => s.tickets.every((q) => q.live) && s.tickets.length === 2)
  const q = s.tickets[0]
  Object.assign(p, { x: q.x, y: q.y, dashCD: 0, springs: 0 })
  g.players[1].springs = 0
  assert.notEqual(conductorCue(g), 'KICK NOW')
  assert.equal(punchTicket(g, p, api), false)
  p.springs = 2
  assert.equal(conductorCue(g), 'KICK NOW')
  assert.ok(punchTicket(g, p, api))
  assert.equal(punchTicket(g, p, api), false)
  assert.equal(p.springs, 1)
  assert.equal(p.cracks, 1)
  assert.equal(g.kicks, 1)
  assert.equal(g.profile.kicks, 1)
  assert.equal(g.spent, 1)
  api.heal(g, p, 5)
  assert.equal(p.hp, hp + 1)
  until(g, () => q.done)
  assert.equal(e.max - e.hp, Math.ceil(e.max / 12))
  assert.equal(e.stored, e.hp)
})

test('A downed partner cannot strand the last ticket, and unreturned cards never cash themselves in', () => {
  const { g, s, p, e } = arena(2)
  api.damage(g, e, e.max, p)
  until(
    g,
    () => s.round === 1,
    () => blank(),
    500,
  )
  assert.equal(e.hp, e.max)
  assert.equal(s.misses, 2)
  until(g, () => s.tickets[0]?.live)
  const q = s.tickets[0]
  Object.assign(p, { x: q.x, y: q.y, dashCD: 0, springs: 1 })
  g.players[1].hp = 0
  assert.ok(punchTicket(g, p, api))
  until(g, () => q.done)
  assert.equal(e.hp, Math.ceil((e.max * 5) / 6))
})

test('Repeat stamps remember the last kick. Express warnings commit their track in advance and survive save round trips', () => {
  const { g, s, e } = arena(2, true)
  until(g, () => s.returns.length, conductorPilot)
  const x = s.returns[0]
  until(g, () => s.trains.length, conductorPilot)
  assert.equal(s.ink.find((h) => h.repeat).x, x)
  const tr = s.trains[0]
  assert.ok((tr.launch - s.t) / s.tempo > 1)
  const y = tr.y
  const mirror = JSON.parse(JSON.stringify(g))
  for (let i = 0; i < 100; i++) {
    stepConductor(g, e, api)
    stepConductor(mirror, mirror.foes[0], api)
    assert.equal(tr.y, y)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(s)), mirror.conductor)
})

test('The Conductor can be beaten in solo and co-op with live controls, all three phases rendered without mutating the fight', () => {
  for (const seats of [1, 2]) {
    const { g, s, e } = arena(seats, true)
    const phases = new Set()
    let draws = 0
    const c = {
      fillRect(...a) {
        assert.ok(a.every(Number.isFinite))
        draws++
      },
      save() {},
      restore() {},
      translate() {},
      scale() {},
    }
    for (let i = 0; i < 3600 && !s.finished; i++) {
      phases.add(s.phase)
      if (i % 17 === 0) {
        const before = JSON.stringify(s)
        drawConductor(c, g, e, s.age)
        conductorField(c, g)
        assert.equal(before, JSON.stringify(s))
        assert.ok(conductorCue(g).length < 56)
      }
      step(
        g,
        g.players.map((p) => conductorPilot(g, p, i)),
      )
      g.sounds.length = 0
    }
    assert.equal(phases.size, 3)
    assert.ok(s.returned >= 6 && s.finished && g.finish)
    assert.ok(draws > 9000)
    assert.equal(e.hp, 0)
    assert.equal(s.seals, 0)
    assert.ok(s.age > 21)
  }
})
