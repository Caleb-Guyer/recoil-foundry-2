import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe } from '../run.js'
import { damage, step, api, mortarRadius } from '../sim.js'
import { fresh, blank } from '../catalog.js'
import { rivalCue, pilotOrder } from '../show-view.js'
import { finalOrder, pilotTags } from '../pilot-hud.js'
import { observeRun } from '../instinct.js'
import { stripeExchange as exchange, chimeWindow, inBand } from '../showdown.js'
import { needsLift, technique } from '../onboarding.js'

function room(job, level = 6, crew = 1, difficulty = 0) {
  const g = start(396542, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true, {
    difficulty,
    firstStops: true,
  })
  g.level = level - 1
  stage(g, { job, scene: 0, mod: 'normal' })
  return g
}
function fight(kind, seats) {
  const g = room(kind, 6, seats)
  g.clock = 2
  observeRun(g)
  const e = g.foes.find((f) => f.boss)
  e.hp = Math.ceil(e.max * 0.45)
  exchange(g, api, () => assert.fail('unexpected kill'))
  assert.ok(g.show)
  return g
}
const order = (g, i = 0) => pilotOrder(g.show, g.players[i], rivalCue(g))

test('First stripe uses the gap and release calls even when unfired rounds are reserved', () => {
  const g = fight('queen', 2),
    s = g.show
  assert.ok(!s.guns.length && s.rounds > 0)
  assert.equal(s.axis, 'x')
  g.players[0].x = (s.bands[0].lo + s.bands[0].hi) / 2
  assert.equal(rivalCue(g).action, 'FIND A GAP')
  assert.match(order(g), /^GO /)
  for (const p of g.players) {
    const [l, h] = s.holes[p.id]
    p.x = (l + h) / 2
    p.fireHeld = true
  }
  assert.equal(rivalCue(g).action, 'RELEASE FIRE')
  assert.equal(order(g), 'RELEASE')
  for (const p of g.players) p.fireHeld = false
  assert.equal(order(g), 'WAIT')
  assert.equal(rivalCue(g).note, '')
  s.chimed = true
  s.chimeMask = 3
  s.age = s.lead - chimeWindow(s)
  assert.equal(order(g), 'TAP FIRE')
  s.flags = 3
  g.players[1].x = g.players[0].x
  assert.equal(order(g), 'SPLIT')
  assert.equal(rivalCue(g).action, 'SPLIT GAPS')
  s.missed = true
  assert.equal(order(g), 'CLEAR')
  assert.equal(rivalCue(g).action, 'HOLD THE GAP')
  s.live = true
  assert.equal(rivalCue(g).action, 'COUNTER MISSED')
})

test('An airborne round gets priority until it passes each player', () => {
  const g = fight('queen', 2),
    s = g.show
  s.volley = s.rounds
  const [a, b] = g.players
  a.x = 80
  b.x = 360
  const bullet = { x: 120, y: 234, vx: 488, vy: 0, reply: true }
  g.enemy = [bullet]
  assert.equal(rivalCue(g).action, 'DODGE')
  assert.equal(order(g), '')
  assert.equal(order(g, 1), 'JUMP')
  bullet.x = 390
  assert.notEqual(rivalCue(g).action, 'DODGE')
  Object.assign(bullet, { x: 356, y: 83, vx: 0, vy: 325 })
  assert.equal(order(g, 1), 'GO RIGHT')
})

test('Jumping on the first low-stripe cue clears the entire hit, even with a reaction delay', () => {
  for (const delay of [0, 12, 21]) {
    const g = fight('kraken', 1),
      s = g.show
    assert.equal(s.axis, 'y')
    assert.ok(s.low)
    g.tiles = []
    g.drops = []
    assert.notEqual(order(g), 'JUMP')
    const p = g.players[0]
    let wait,
      held = 0
    for (let i = 0; i < 250 && s.index === 0; i++) {
      if (wait == null && order(g) === 'JUMP') wait = delay
      const jump = wait != null && wait-- === 0
      if (jump) held = 40
      step(g, [{ ...blank(), jump, hold: held-- > 0 }])
      if (s.live && s.index === 0) assert.ok(!inBand(s, p))
    }
    assert.equal(p.jumps, 1)
    assert.equal(s.index, 1)
    assert.equal(p.hp, p.max)
  }
})

test('Easy spaces floor threats and uses existing coins without changing later layouts or rolls', () => {
  for (const leg of [2, 3, 4, 5, 7, 9, 11, 13]) {
    const easy = room('locks', leg),
      normal = room('locks', leg, 1, 1)
    assert.equal(easy.rng, normal.rng)
    assert.equal(
      easy.drops.filter((d) => d.kind === 'coin').length,
      normal.drops.filter((d) => d.kind === 'coin').length,
    )
    if (leg < 12) {
      const cars = [...easy.track, ...easy.traps].map((t) => Math.floor(t.x / 448))
      assert.equal(new Set(cars).size, cars.length)
      assert.ok(easy.track.length > 0)
      assert.ok(easy.track.length < normal.track.length)
    } else assert.deepEqual(easy.track, normal.track)
  }
})

test('A short bridge miss costs one hit and offers a landing to each seat', () => {
  for (const crew of [1, 2]) {
    const g = room('bridge', 2, crew)
    g.foes = []
    g.drops = []
    g.flora = []
    const p = g.players.at(-1)
    const hole = g.gaps[0]
    assert.ok(needsLift(g, p))
    p.x = hole.x + 14
    p.y = 264
    p.ground = false
    let landed = false
    for (let i = 0; i < 100; i++) {
      step(
        g,
        g.players.map((q) => ({ ...blank(), move: q === p ? 1 : 0 })),
      )
      if (p.ground && p.stand) {
        landed = true
        break
      }
    }
    assert.ok(landed)
    assert.equal(p.hp, p.max - 1)
  }
})

test('No revive instructions appear on a solo death or a team wipe', () => {
  for (const crew of [1, 2]) {
    const g = room('locks', 2, crew)
    for (const p of g.players) p.hp = 0
    assert.deepEqual(pilotTags(g, null, null, 0, 0), [])
  }
})

test('Normal Firestorm has one warning per shell and the stroke edges are safe', () => {
  const g = room('salvo', 2, 2, 1)
  g.foes = []
  g.mortar = 0
  step(g, [blank(), blank()])
  assert.equal(g.blasts.length, 3)
  assert.ok(g.blasts.every((b) => b.duration && b.t < b.duration))
  assert.ok(!g.fx.some((f) => f.type === 'warn'))
  const [a, b] = g.players
  const shell = g.blasts.at(-1)
  g.blasts = [shell]
  shell.x = 220
  a.x = shell.x - mortarRadius
  b.x = shell.x + mortarRadius - 1
  while (g.blasts.length) step(g, [blank(), blank()])
  assert.equal(a.hp, a.max)
  assert.equal(b.hp, b.max - 1)
})

test('A co-op pilot can double back on screen for a missed key', () => {
  const g = room('heist', 2, 2)
  const gate = g.gates[0]
  for (const p of g.players) p.x = gate.x - 10
  for (let i = 0; i < 60; i++) step(g, [blank(), blank()])
  assert.ok(gate.target.x - g.cam >= 68)
  assert.ok(!gate.open)
})

test('An automatic kick toward an armed vault cannot grab a wreck behind the runner', () => {
  const g = room('vault', 2),
    p = g.players[0]
  const lock = g.gates[0].target
  g.foes = [lock]
  p.x = lock.x - 146
  const wreck = addFoe(g, 'hound', p.x - 14, p.y)
  damage(g, wreck, 999, p)
  damage(g, lock, 99, p)
  while (g.freeze > 0) step(g, [blank()])
  step(g, [{ ...blank(), move: 1 }])
  assert.equal(p.target, lock.uid)
  step(g, [{ ...blank(), move: 1, kick: true }])
  assert.ok(g.gates[0].open)
})

test('The exit only suggests releasing fire after sustained lost ground and resets on release', () => {
  const g = room('locks', 2),
    p = g.players[0]
  g.foes = []
  g.traps = []
  g.track = []
  g.drops = []
  g.tiles = []
  g.gates.forEach((q) => (q.open = true))
  g.done = g.total
  const push = { ...blank(), move: 1, fire: true }
  for (let t = 0; t < 80; t++) step(g, [push])
  assert.notEqual(technique(g, p), 'coast')
  for (let t = 0; t < 80; t++) {
    p.vx = -60
    step(g, [push])
  }
  assert.equal(technique(g, p), 'coast')
  step(g, [{ ...blank(), move: 1 }])
  assert.notEqual(technique(g, p), 'coast')
})

test('An overshoot at an empty striped pad calls for release without altering the shot', () => {
  const g = room('tower', 2)
  g.foes = []
  g.drops = []
  const p = g.players[0]
  Object.assign(p, { x: g.post.x - 10, y: g.post.y - 3, vx: 325, ground: false })
  step(g, [{ ...blank(), move: 1, fire: true }])
  assert.equal(p.shots, 1)
  assert.equal(technique(g, p), 'coast')
  step(g, [blank()])
  assert.notEqual(technique(g, p), 'coast')
})
test('Only one open, surviving coil gets a direction, and only after the vent clears', () => {
  const g = room('boss', 24)
  const e = g.foes.find((f) => f.boss),
    p = g.players[0]
  g.finale = { heart: true }
  const h = (e.heart = {
    assisted: true,
    ready: [true, true],
    hp: [90, 0],
    age: 49,
    lead: 40,
    vent: -1,
  })
  const action = () => finalOrder(g, p, e)
  assert.equal(action(), '')
  h.age++
  assert.equal(action(), 'JUMP')
  p.y = 100
  assert.equal(action(), 'FIRE')
  h.hp = [0, 90]
  assert.equal(action(), 'DROP')
  e.kind = 'ghost'
  assert.equal(action(), 'GO RIGHT')
  h.cut = {}
  assert.equal(action(), '')
  h.cut = null
  h.assisted = false
  assert.equal(action(), '')
})
