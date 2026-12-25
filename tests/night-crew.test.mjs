import test from 'node:test'
import assert from 'node:assert/strict'
import { addFoe, start, stage } from '../run.js'
import { fresh, loopBosses } from '../catalog.js'
import { api, damage, step } from '../sim.js'
import {
  nightCrew,
  setupNightCrew,
  updateNightCrew,
  tickNightCrew,
  drawNightCrew,
  drawNightField,
} from '../night-crew.js'

function setup(id, seats = 1) {
  const g = start(83242, Array(seats).fill('rivet'), fresh(), false, false)
  g.loop = 1
  g.foes = []
  g.gates = []
  g.traps = []
  g.drops = []
  g.tiles = []
  g.track = []
  g.pressure = g.raidEvent = g.freight = g.rivalStrike = g.approach = g.foremanId = null
  g.job = 'locks'
  g.arena = true
  g.right = 504
  const flyer = ['locksmith', 'manta'].includes(id)
  const e = addFoe(g, flyer ? 'wasp' : 'hound', 230, flyer ? 112 : 235)
  setupNightCrew(g)
  e.night = id
  e.cd = 0
  const [p, q] = g.players
  p.x = 124
  if (q) q.x = 50
  return { g, e, p, q }
}

test('only loop patrols change, one per car, without changing RNG, gates or health', () => {
  const g = start(293, ['rail', 'twin'], fresh(), false, false)
  assert.ok(!g.foes.some((e) => e.night))
  g.loop = 1
  g.pursuers = ['digger']
  const seen = new Set()
  for (const job of ['power', 'locks', 'rescue', 'bounty', 'bridge']) {
    stage(g, { job, scene: 0, mod: 'normal' })
    const crews = g.foes.filter((e) => e.night)
    const cars = crews.map((e) => Math.floor(e.x / 448))
    assert.equal(new Set(cars).size, cars.length)
    for (const e of crews) {
      seen.add(e.night)
      assert.ok(!e.object && !e.elite && !e.hunter && !e.boss && !e.foreman)
      assert.ok(e.uid !== g.rivalStrike?.uid && !g.gates.some((gate) => gate.target === e))
    }
    const stats = () => [g.rng, ...g.foes.map((e) => [e.uid, e.kind, e.hp, e.max, e.r])]
    const before = stats()
    setupNightCrew(g)
    assert.deepEqual(stats(), before)
  }
  assert.deepEqual(seen, new Set(Object.keys(nightCrew)))
  for (const job of ['salvo', 'baron', 'ghost', ...loopBosses]) {
    stage(g, { job, scene: 0, mod: 'normal' })
    assert.equal(g.nightWatch, null)
    assert.ok(!g.foes.some((e) => e.night))
  }
})

// Inspect the same poses and coordinates used by the canvas, in memory.
function canvas() {
  return {
    pixels: [],
    save() {},
    restore() {},
    scale() {},
    translate() {},
    fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
      this.pixels.push([this.fillStyle, ...args])
    },
  }
}
for (const id of Object.keys(nightCrew)) {
  test(id + ' has animated poses and locks its warning before any live contact', () => {
    const { g, e, p } = setup(id)
    const one = canvas(),
      two = canvas()
    drawNightCrew(one, g, e, 0)
    drawNightCrew(two, g, e, 0.26)
    assert.ok(one.pixels.length && two.pixels.length)
    assert.notDeepEqual(one.pixels, two.pixels)
    updateNightCrew(g, e, [p], api)
    tickNightCrew(g, api)
    const f = g.nightWatch.attack
    const { x, y } = f
    assert.ok(f.lead >= 0.8)
    p.x = 455
    for (let i = 0; i < 44; i++) {
      tickNightCrew(g, api)
      assert.equal(p.hp, p.max)
      assert.equal(g.enemy.length, 0)
      assert.equal(f.x, x)
      assert.equal(f.y, y)
    }
    const tell = canvas()
    drawNightField(tell, g)
    assert.ok(tell.pixels.length)
    for (let i = 0; i < 42; i++) {
      tickNightCrew(g, api)
      drawNightField(tell, g)
    }
    assert.equal(g.nightWatch.attack, null)
    assert.equal(p.hp, p.max)
    assert.equal(g.enemy.length, id === 'cinder' ? 3 : 0)
  })
}

test('a hot wreck can finish its move but a kick pulls the fuse before contact', () => {
  const { g, e, p } = setup('ripper')
  damage(g, e, 999, p, 'shot')
  const nearer = addFoe(g, 'hound', e.x - 20, e.y)
  damage(g, nearer, 999, p, 'shot')
  g.freeze = 0
  step(g, [])
  assert.equal(g.nightWatch.attack?.uid, e.uid)
  const c = canvas()
  drawNightField(c, g)
  assert.ok(c.pixels.length)
  step(g, [{ kick: true }])
  assert.equal(g.nightWatch.attack, null)
  assert.equal(p.kicks, 1)
  assert.equal(e.hot, 0)
  assert.ok(nearer.hot > 0)
  for (let i = 0; i < 90; i++) step(g, [])
  assert.equal(p.hp, p.max)
})

test('the crossing blades and both legs of the banked ray deal at most one hit per pilot', () => {
  for (const id of ['ripper', 'manta']) {
    const { g, e, p, q } = setup(id, 2)
    tickNightCrew(g, api)
    const f = g.nightWatch.attack
    q.x = id === 'manta' ? (e.x + f.bx) / 2 : p.x - 32
    q.y = id === 'manta' ? (e.y + f.by) / 2 : p.y
    for (let i = 0; i < 85; i++) {
      p.inv = q.inv = 0
      tickNightCrew(g, api)
    }
    assert.equal(p.hp, p.max - 1)
    assert.equal(q.hp, q.max - 1)
  }
})

test('the cage sweeps the marked band and preserves its safe center', () => {
  const { g, p, q } = setup('locksmith', 2)
  tickNightCrew(g, api)
  q.x = p.x + 40
  for (let i = 0; i < 90; i++) tickNightCrew(g, api)
  assert.equal(p.hp, p.max)
  assert.equal(q.hp, q.max - 1)
})

test('meet the firework at its mint center to snuff it, or parry a live spark', () => {
  const { g, p } = setup('cinder')
  tickNightCrew(g, api)
  p.y = g.nightWatch.attack.y
  for (let i = 0; i < 55; i++) tickNightCrew(g, api)
  assert.equal(g.enemy.length, 0)
  const run = setup('cinder')
  for (let i = 0; i < 55; i++) tickNightCrew(run.g, api)
  assert.equal(run.g.enemy.length, 3)
  const b = run.g.enemy[1]
  b.y = run.p.y - 18
  step(run.g, [{ kick: true }])
  assert.ok(!run.g.enemy.includes(b))
  assert.ok(run.g.fx.some((f) => f.n === 'PARRY'))
})

test('scripted hazards take priority over an active warning', () => {
  const { g } = setup('manta')
  tickNightCrew(g, api)
  assert.ok(g.nightWatch.attack)
  g.raidEvent = { kind: 'baron' }
  tickNightCrew(g, api)
  assert.equal(g.nightWatch.attack, null)
})

test('a burst kill preserves the original aim and timer and cannot double the attack', () => {
  const { g, e, p } = setup('manta')
  tickNightCrew(g, api)
  const f = g.nightWatch.attack
  for (let i = 0; i < 28; i++) tickNightCrew(g, api)
  const age = f.age
  p.x = 416
  damage(g, e, 900, p, 'shot')
  tickNightCrew(g, api)
  assert.equal(g.nightWatch.attack, f)
  assert.equal(f.age, age + api.dt)
  assert.notEqual(f.x, p.x)
  for (let i = 0; i < 80; i++) tickNightCrew(g, api)
  assert.equal(p.hp, p.max)
  assert.equal(g.nightWatch.attack, null)
  assert.equal(g.sounds.filter(([name]) => name === 'warning').length, 1)
})
