import test from 'node:test'
import assert from 'node:assert/strict'
import { model, act, tick, choices } from '../session.js'
import { fresh, blank, jobs, bosses } from '../catalog.js'
import { start, stage } from '../run.js'
import { learning, newcomer, objective, controls, technique, simpleRide, pairedOpening } from '../onboarding.js'

test.beforeEach(t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
})
function pick(a, title, key = 'Enter') {
  const i = choices(a).indexOf(title)
  assert.ok(i >= 0, a.screen + ' missing ' + title)
  a.age = 1
  act(a, key, i)
}

for (const two of [false, true]) {
  const title = two ? 'Local co-op' : 'Ride solo'
  test(title + ' starts fully equipped, preserves the quiet ride through Continue and Same seed', () => {
    const a = model()
    pick(a, title)
    pick(a, 'Normal', 'KeyX')
    pick(a, 'Overtime', 'KeyQ')
    assert.equal(a.screen, 'difficulty')
    pick(a, 'Easy', two ? 'click' : 'Enter')
    assert.equal(a.screen, 'play')
    assert.equal(a.g.difficulty, 0)
    assert.equal(a.g.totalLegs, 24)
    assert.ok(a.g.m[a.g.starter])
    assert.deepEqual(a.g.players.map(p => [p.gun, p.core]),
      [['rivet', 'cr_wing'], ['scatter', 'cr_saber']].slice(0, two ? 2 : 1))
    const b = model()
    pick(b, 'Continue')
    assert.equal(b.g.firstStops, true)
    assert.equal(b.g.seed, a.g.seed)
    for (const p of b.g.players) p.hp = 0
    tick(b)
    pick(b, 'Same seed')
    assert.equal(b.g.seed, a.g.seed)
    assert.equal(b.g.firstStops, true)
    assert.deepEqual(b.g.m, a.g.m)
    assert.ok(learning(b.g))
    assert.equal(b.g.specimen, null)
  })
  test(title + ' still offers full gear and both routes to a first-time player', () => {
    const a = model()
    pick(a, title)
    pick(a, 'Easy', 'KeyX')
    assert.equal(a.screen, 'arm')
    act(a, 'KeyQ')
    for (let i = 0; i < (two ? 4 : 2); i++) act(a, 'Enter')
    assert.equal(a.screen, 'play')
    assert.equal(a.g.totalLegs, 10)
    assert.equal(a.g.firstStops, false)
    assert.ok(a.g.specimen && a.g.switchKey)
    const coins = a.g.drops.filter(d => d.kind === 'coin' && d.x < 448)
    assert.deepEqual(coins.map(d => [d.x, d.y]), [[295, 136], [322, 97], [344, 82]])
  })
}

test('career milestones preserve normal starts while Easy can still introduce a friend', () => {
  assert.equal(newcomer({ ...fresh(), runs: 6, furthest: 2, xp: 89 }), true)
  for (const progress of [{ wins: 1 }, { difficultyClears: 1 }, { furthest: 3 }, { xp: 90 }])
    assert.equal(newcomer({ ...fresh(), ...progress }), false)
  const a = model()
  Object.assign(a.prof, { difficultyClears: 3, xp: 600, runs: 20 })
  pick(a, 'Local co-op')
  pick(a, 'Hard', 'KeyQ')
  assert.equal(a.screen, 'difficulty')
  pick(a, 'Easy')
  assert.equal(a.screen, 'arm')
  act(a, 'Escape')
  pick(a, 'Easy', 'KeyQ')
  assert.ok(learning(a.g))
  assert.equal(a.g.job, 'locks')
  assert.equal(a.g.difficulty, 0)
  assert.equal(model().prof.difficultyClears, 3)
  a.g.level = 4
  assert.ok(simpleRide(a.g) && !learning(a.g))
  a.g.practice = true
  assert.ok(!simpleRide(a.g))
})

test('each discovery starts on its own leg without changing the seeded encounters', () => {
  for (const seed of [396542, 1347, 1577, 987662]) {
    const depart = firstStops => start(seed, ['rivet'], fresh(), false, true, { firstStops, difficulty: 0 })
    const a = depart(true)
    const b = depart(false)
    for (let n = 1; n <= 4; n++) {
      if (n > 1) for (const g of [a, b]) stage(g, { job: 'locks', scene: 0, mod: 'normal' })
      assert.deepEqual(a.foes, b.foes)
      assert.equal(a.rng, b.rng)
      if (n === 1) {
        const trail = d => d.x < 448 && d.kind === 'coin'
        assert.deepEqual(a.drops.filter(trail).map(d => [d.x, d.y]), [[295, 136], [322, 97], [344, 82]])
      }
      assert.deepEqual(a.drops, b.drops)
      assert.ok(b.specimen && b.switchKey)
      assert.deepEqual(a.specimen, n < 2 ? null : b.specimen)
      assert.deepEqual(a.freight, n < 3 ? null : b.freight)
      assert.deepEqual(a.nextLocker, n < 3 ? null : b.nextLocker)
      assert.deepEqual(a.switchKey, n < 4 ? null : b.switchKey)
    }
  }
})

for (const lead of [0, 1]) {
  test('P' + (lead + 1) + ' learns recoil on a progressed Easy crew without a second reward', t => {
    t.mock.method(Math, 'random', () => 0.329492)
    const a = model()
    Object.assign(a.prof, { xp: 250, runs: 8 })
    pick(a, 'Local co-op')
    pick(a, 'Easy')
    for (let i = 0; i < 4; i++) act(a, 'Enter')
    const g = a.g
    assert.equal(g.firstStops, false)
    assert.equal(simpleRide(g), false)
    assert.ok(pairedOpening(g))
    for (const flags of [{ level: 2 }, { difficulty: 1 }, { practice: true }, { loop: 1 },
      { players: [g.players[0]] }, { siding: {} }, { guardian: {} }])
      assert.equal(pairedOpening({ ...g, ...flags }), false)
    g.foes = []
    g.drops = []
    const scrap = g.scrap
    for (let f = 0; f < 20; f++)
      tick(a, g.players.map(p => p.id === lead
        ? { ...blank(), jump: !f, hold: true, down: true, fire: true }
        : blank()))
    const other = g.players[1 - lead]
    assert.ok(g.players[lead].recoilLift && !other.recoilLift)
    assert.equal(technique(g, other), 'start')
    assert.equal(g.scrap, scrap)
  })
}

test('prompts follow each pilot independently, including real jump, fire and power inputs', () => {
  const a = model()
  pick(a, 'Local co-op')
  pick(a, 'Easy')
  const g = a.g
  const [p, q] = g.players
  const mark = { uid: 75, hot: 1.1, hp: 0 }
  const keys = (pilot, pad) => controls(g, pilot, pad, technique(g, pilot, mark)).map(([key]) => key)
  assert.deepEqual(keys(p), ['A/D', 'W', 'F'])
  assert.deepEqual(keys(q), ['< >', 'Up', 'K'])
  assert.deepEqual(keys(q, true), ['Stick', 'A', 'RT'])
  tick(a, [{ ...blank(), fire: true, jump: true, hold: true }, blank()])
  tick(a, [{ ...blank(), hold: true, special: true }, blank()])
  assert.ok(p.jumps && p.shots && p.usedCore)
  assert.ok(!q.jumps && !q.shots && !q.usedCore)
  g.clock = 65
  g.done = 1
  p.target = q.target = mark.uid
  assert.deepEqual(keys(p), ['E'])
  assert.deepEqual(keys(q), ['< >', 'Up', 'K'])
  q.shots = q.jumps = 1
  assert.ok(!keys(q).includes('L'), 'only one prompt on a shared mark')
  p.kicks = 1
  assert.deepEqual(keys(q), ['L'])
  assert.deepEqual(keys(q, true), ['B'])
  g.done = 2
  q.target = 0
  assert.deepEqual(keys(q, true), ['A', 'Down+RT'])
  q.ground = false
  q.coyote = 0
  assert.deepEqual(keys(q, true), ['Down+RT'])
  q.ground = true
  g.done = 3
  q.kicks = 1
  q.recoilLift = true
  assert.deepEqual(keys(q), ['J'])
  assert.deepEqual(keys(q, true), ['Y'])
  g.lift = 85
  p.y = 10
  assert.deepEqual(keys(p), ['S'])
  assert.deepEqual(keys(q), ['J'])
})

test('every regular goal and controller combination fits within its own co-op lane', () => {
  for (const job of Object.keys(jobs).filter(j => !bosses.includes(j))) {
    const g = { job, level: 1, done: 0, total: 18 }
    const goal = objective(g)
    assert.ok(goal && (goal.length + 7) * 6 <= 240, job)
    for (const id of [0, 1]) for (const pad of [false, true]) {
      for (const done of [0, 1, 2, 3]) for (const shots of [0, 1]) {
        const p = { id, shots, jumps: shots, kicks: done >= 3 ? 1 : 0 }
        const action = technique({ ...g, done }, p)
        const items = controls({ ...g, done }, p, pad, action)
        const demo = action === 'lift' ? 42 : action === 'kick' ? 56 : 0
        const gap = action === 'lift' ? 19 : 10
        const width = items.reduce((n, [key, label]) => n + 14 + gap + 6 * (key.length + label.length), demo - gap)
        assert.ok(width <= 240, JSON.stringify({ job, items, width }))
      }
    }
  }
  assert.equal(objective({ job: 'locks', total: 4, done: 4 }), 'Next car  >')
})
