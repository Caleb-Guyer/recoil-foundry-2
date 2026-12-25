import { decide } from '../signals.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, complete } from '../run.js'
import { fit, claim, choose, extra, reroll, addFoe } from '../run.js'
import { fresh, blank, guns, mods, jobs, unlocked, bosses } from '../catalog.js'
import { step, damage } from '../sim.js'
import { model, act, tick } from '../session.js'
const launch = (seed = 103, gun = 'rivet') => start(seed, [gun], fresh())
function range(g = launch()) {
  g.foes = []
  g.tiles = []
  g.drops = []
  g.traps = []
  g.gates = []
  g.track = []
  g.total = 0
  return g
}
function advance(g, command, n = 1) {
  for (let i = 0; i < n; i++) step(g, [{ ...blank(), ...command }])
}
test('Stock jump and recoil match original at 40 percent scale', () => {
  const heights = []
  for (let n = 0; n <= 3; n++) {
    let g = range(),
      p = g.players[0],
      apex = p.y
    for (let i = 0; i < 95; i++) {
      advance(g, { jump: i === 0, hold: true, down: true, fire: i < n * 14 })
      apex = Math.min(p.y, apex)
    }
    heights.push(Math.round(234 - apex))
  }
  assert.ok(Math.abs(heights[0] - 77) <= 1)
  assert.ok(Math.abs(heights[1] - 154) <= 1)
  assert.ok(Math.abs(heights[2] - 231) <= 3)
  assert.ok(heights[3] > 293)
})
test('No surprise fire on release and no lost tap through freeze', () => {
  const g = range(),
    p = g.players[0]
  advance(g, { fire: true }, 8)
  advance(g, {}, 9)
  assert.equal(p.shots, 1)
  g.freeze = 0.035
  advance(g, { jump: true, hold: true, fire: true, down: true })
  advance(g, { hold: true }, 5)
  assert.equal(p.shots, 2)
  assert.ok(p.vy < -350)
})
test('Tagged wreck launches through a second machine', () => {
  const g = range(),
    p = g.players[0]
  let e = addFoe(g, 'hound', 150, 235),
    b = addFoe(g, 'gunner', 275, 232)
  damage(g, e, 24, p)
  advance(g, { kick: true })
  advance(g, {}, 26)
  assert.equal(e.hp, 0)
  assert.equal(b.hp, 0)
  assert.equal(g.kicks, 1)
  assert.equal(g.chain, 2)
})
test('Safecracker needs a kick, then gate releases even on armored runs', () => {
  let g = launch()
  stage(g, { job: 'vault', scene: 0, mod: 'hard' })
  let e = g.gates[0].target,
    p = g.players[0]
  p.x = e.x - 26
  g.foes = [e]
  damage(g, e, 501, p)
  assert.equal(e.hp, e.max)
  advance(g, { kick: true })
  assert.ok(g.gates[0].open)
})
test('Air mail can be collected with recoil. No state manipulation after launch', () => {
  const g = range()
  g.drops = [{ kind: 'mail', x: 70, y: -47, t: 0 }]
  advance(g, { fire: true, down: true, jump: true, hold: true })
  advance(g, { fire: true, down: true, hold: true }, 67)
  assert.equal(g.pup, 1)
  assert.equal(g.profile.mail, 1)
  assert.ok(g.lift > 80)
})
test('Seeded draft unaffected by extra shots', () => {
  const a = range(launch(5743, 'swarm')),
    b = range(launch(5743, 'swarm'))
  advance(a, { fire: true }, 98)
  advance(b, {}, 98)
  complete(a)
  complete(b)
  assert.deepEqual(a.choices, b.choices)
})
test('Distinct playable itineraries with unique parts, three different midbosses and both endings', () => {
  const paths = new Set(),
    content = new Set()
  for (let i = 1; i <= 120; i++) {
    let g = launch(i * 1177)
    while (g.level <= 24) {
      content.add(g.job)
      complete(g)
      if (g.mode === 'win') break
      assert.equal(new Set(g.choices.map((c) => c.id)).size, 3)
      if (!bosses.includes(g.choices[0].job))
        assert.equal(new Set(g.choices.map((c) => c.job)).size, 3)
      if (g.signal) decide(g, g.signal.id === 'night' && i % 2 ? 0 : 2)
      if (g.prize) claim(g, i % 2)
      let j = (i + g.level) % 3
      choose(g, j)
    }
    assert.equal(g.profile.wins, 1)
    assert.equal(new Set([5, 11, 17].map((i) => g.path[i].job)).size, 3)
    assert.equal(g.path[23].job, i % 2 ? 'ghost' : 'boss')
    paths.add(g.path.map((c) => c.job).join())
  }
  assert.equal(content.size, Object.keys(jobs).length)
  assert.ok(paths.size >= 110)
})
test('Buying an extra part never grants it twice', () => {
  let g = launch()
  complete(g)
  g.scrap = 30
  extra(g, 0)
  extra(g, 1)
  choose(g, 0)
  assert.equal(Object.keys(g.m).length, 1)
  assert.equal(g.level, 1)
  reroll(g)
  choose(g, 1)
  assert.equal(Object.keys(g.m).length, 2)
})
test('Persistence, two controllers, checkpoint targets and broken storage fallback', () => {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, s) => (data[k] = s) }
  let a = model()
  act(a, 'ArrowDown')
  act(a, 'Enter')
  act(a, 'Enter', 0)
  act(a, 'Enter')
  act(a, 'Enter')
  act(a, 'Enter')
  act(a, 'Enter')
  assert.equal(a.g.players.length, 2)
  let b = model()
  act(b, 'Enter')
  assert.equal(b.g.seed, a.g.seed)
  assert.equal(b.g.players.length, 2)
  assert.equal(
    b.g.foes.find((e) => e.kind === 'lock'),
    b.g.gates[0].target,
  )
  for (let i = 0; i < 17; i++) damage(b.g, addFoe(b.g, 'wasp', 74, 132), 200, b.g.players[1])
  tick(b)
  assert.ok(unlocked(model().prof, 'rail'))
  const key = Object.keys(data).find((k) => k.endsWith('.run'))
  data[key] = '{"gates":[]}'
  assert.equal(model().check, null)
  globalThis.localStorage = {
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  }
  assert.ok(model().offline)
})
test('All weapons with many overlapping effects stay finite', () => {
  for (const gun of Object.keys(guns)) {
    const g = launch(5252, gun)
    for (let id of Object.keys(mods)) fit(g, id)
    for (let i = 0; i < 340; i++) {
      advance(g, { fire: true, kick: i % 15 === 0, jump: i % 50 === 0, hold: true, move: 1 })
      assert.ok(Number.isFinite(g.players[0].x + g.players[0].y + g.lift))
      assert.ok(g.shots.length <= 300)
    }
  }
})
