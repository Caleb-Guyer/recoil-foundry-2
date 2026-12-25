import test from 'node:test'
import assert from 'node:assert/strict'
import { beasts, stepBeast, drawBeast, drawBeastField } from '../bestiary.js'
import { start, addFoe } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { step, damage } from '../sim.js'

function setup(kind, elite = false) {
  const g = start(7111, ['rivet'], fresh())
  for (let key of ['tiles', 'foes', 'traps', 'track', 'gates', 'drops']) g[key] = []
  g.left = 8
  g.right = 504
  g.width = 512
  const p = g.players[0]
  p.x = 212
  const e = addFoe(g, kind, 286, kind === 'jelly' ? 186 : undefined, elite)
  e.cd = 0
  const hits = [],
    shots = []
  const attack = {
    hurt(g, q, x) {
      hits.push({ mode: e.mode, q, x })
    },
    shot(g, x, y, a, v, r) {
      shots.push({ x, y, a, v, r })
    },
  }
  function advance(frames = 1) {
    for (let i = 0; i < frames; i++) stepBeast(g, e, p, 1 / 60, attack)
  }
  function until(mode) {
    for (let i = 0; i < 240 && e.mode !== mode; i++) advance()
    assert.equal(e.mode, mode)
  }
  return { g, p, e, hits, shots, advance, until }
}

test('Each machine has a distinct tip, a visible windup and no instant damage', () => {
  assert.equal(Object.keys(beasts).length, 8)
  const hints = new Set()
  for (const [kind, [name, tip, hp, r, fly, ground]] of Object.entries(beasts)) {
    const { e, shots, hits, advance } = setup(kind)
    assert.ok(name.length <= 16 && tip.length <= 38)
    hints.add(tip)
    assert.equal(e.max, hp)
    assert.equal(e.r, r)
    assert.equal(e.fly, fly)
    assert.equal(e.ground, ground)
    advance(12)
    assert.equal(e.mode, 'wind')
    assert.ok(e.wind > 0)
    assert.equal(shots.length + hits.length, 0)
  }
  assert.equal(hints.size, 8)
})

test('Bell jar is a moving wave, with a safe center after the front has passed', () => {
  const { e, p, until, advance, hits } = setup('jelly')
  until('pulse')
  p.y = e.y
  p.x = e.x + 26
  advance(14)
  assert.ok(hits.length)
  hits.length = 0
  p.x = e.x
  until('idle')
  assert.equal(hits.length, 0)
})

test('Puffcap locks its pod to a marked shelf, leaving the next one safe', () => {
  for (const move of [false, true]) {
    const { g, e, p, advance, until, hits } = setup('spore')
    g.tiles = [
      { x: 174, y: 158, w: 100 },
      { x: 188, y: 91, w: 88 },
    ]
    p.y = 148
    advance()
    assert.deepEqual(e.to, { x: 212, y: 153 })
    until('pod')
    if (move) p.x = 303
    until('idle')
    assert.equal(hits.length, move ? 0 : 1)
  }
})

test('Starling dives across the original sightline and cannot steer during attack', () => {
  const { e, p, advance, until, hits } = setup('wisp')
  advance()
  const goal = { ...e.to }
  p.x = 52
  until('dive')
  until('idle')
  assert.equal(hits.length, 0)
  assert.equal(e.x, goal.x)
  assert.equal(e.y, goal.y)
})

test('Rock tumbler pauses after its roll and telegraphs a fan of rising shards', () => {
  for (const elite of [true, false]) {
    const { p, until, hits, shots, advance } = setup('geode', elite)
    until('roll')
    p.y = 135
    until('split')
    advance(9)
    assert.equal(hits.length, 0)
    assert.equal(shots.length, 0)
    until('vent')
    assert.equal(shots.length, elite ? 5 : 3)
    assert.ok(shots.every((b) => Math.sin(b.a) < 0))
  }
})

test('Dynamo fires once along the locked wire. Breaking the other end cancels it', () => {
  for (const broken of [false, true]) {
    const { g, p, e, hits, advance, until } = setup('rotor')
    e.y = 85
    const f = addFoe(g, 'gunner', 136)
    f.warn = -0.001
    advance()
    assert.equal(e.ally, f.uid)
    p.x = (e.x + f.x) / 2
    p.y = (e.y + f.y) / 2
    if (broken) f.hp = 0
    until('idle')
    assert.equal(hits.length, broken ? 0 : 1)
    assert.ok(!e.ally)
  }
})
test('Foxfire swaps sides safely, then attacks across the floor', () => {
  for (const jump of [false, true]) {
    const { e, p, hits, until } = setup('fox')
    assert.ok(e.x > p.x)
    until('draw')
    assert.ok(e.x < p.x)
    assert.equal(hits.length, 0)
    if (jump) p.y = 129
    until('idle')
    assert.equal(hits.length > 0, !jump)
  }
})
test('Ironclad reduces frontal shots only. Jumps, a flank and the vent window bypass the shield', () => {
  for (const kind of ['front', 'flank', 'jump', 'kick', 'vent']) {
    const { g, p, e, until } = setup('bunker')
    if (kind === 'vent') until('vent')
    if (kind === 'flank') p.x = e.x + 25
    if (kind === 'jump') p.y = 118
    damage(g, e, 10, p, kind === 'kick' ? 'kick' : 'shot')
    assert.ok(Math.abs(e.max - e.hp - (kind === 'front' ? 3.8 : 10)) < 1e-8)
  }
})

test('Patchwork cannot repair objectives, bosses or other medics, and taking a hit interrupts repairs', () => {
  const { g, p, e, advance } = setup('stitch')
  for (const k of ['lock', 'baron', 'stitch']) {
    const f = addFoe(g, k, 205, 145)
    f.hp = 1
  }
  const patient = addFoe(g, 'hound', 198)
  patient.hp = 4
  advance()
  assert.equal(e.ally, patient.uid)
  damage(g, e, 5, p, 'shot')
  assert.equal(e.mode, 'idle')
  advance(38)
  assert.equal(patient.hp, 4)
  advance(180)
  assert.ok(patient.hp > 4)
  assert.ok(patient.hp <= 4 + 0.3 * patient.max)
})
test('Both pilots can cross a Dynamo field. A defeated owner cannot resolve it', () => {
  const { g, p, e, hits, advance } = setup('rotor')
  e.y = 130
  advance()
  const q = { ...p, id: 1 }
  g.players.push(q)
  for (const [index, pilot] of [p, q].entries()) {
    const t = index ? 0.75 : 0.25
    pilot.x = e.x * (1 - t) + e.to.x * t
    pilot.y = e.y * (1 - t) + e.to.y * t
  }
  advance(70)
  assert.equal(hits.length, 2)
  advance(115)
  e.hp = 0
  advance(170)
  assert.equal(hits.length, 2)
})

test('All eight enemy types survive a fixed-step co-op run, with finite draw geometry and serializable attack state', () => {
  const g = start(812, ['rivet', 'rail'], fresh(), true)
  for (const key of ['foes', 'traps', 'track', 'gates', 'drops', 'tiles']) g[key] = []
  g.width = 512
  g.arena = true
  g.mod = 'fast'
  g.players.forEach((p, i) => {
    p.inv = 45
    p.x = 177 + i * 145
  })
  const brush = (...args) => assert.ok(args.every(Number.isFinite))
  const c = {
    save() {},
    restore() {},
    translate: brush,
    rotate: brush,
    scale: brush,
    fillRect: brush,
  }
  const modes = new Set()
  for (const [i, k] of Object.keys(beasts).entries()) {
    const e = addFoe(g, k, 46 + i * 59, null, i % 2 === 1)
    if (i % 3 === 0) e.ice = 4
  }
  for (let i = 0; i < 740; i++) {
    step(g, [blank(), blank()])
    if (i % 6 === 0)
      for (const e of g.foes) {
        modes.add(e.mode)
        assert.ok(Number.isFinite(e.x + e.y + e.vx + e.vy + e.hp + e.cd))
        drawBeastField(c, g, e, g.time)
        drawBeast(c, e, g.time)
      }
    if (i % 100 === 0) JSON.stringify(g)
  }
  assert.ok(modes.size >= 8)
})
