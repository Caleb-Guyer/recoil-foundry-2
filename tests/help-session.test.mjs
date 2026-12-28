import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model, playSpeed, tick } from '../session.js'
import { bosses, fresh, home } from '../catalog.js'
import { addFoe, record, stage, start } from '../run.js'
import { api, damage } from '../sim.js'

test.beforeEach((t) => {
  t.mock.method(Math, 'random', () => 0.329492)
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  })
  t.after(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
    else delete globalThis.localStorage
  })
})

function click(a, text) {
  a.age = 0.6
  const i = choices(a).indexOf(text)
  assert.notEqual(i, -1, text + ' missing on ' + a.screen)
  act(a, 'click', i)
}
function lose(a) {
  for (const p of a.g.players) p.hp = 0
  tick(a)
  assert.equal(a.screen, 'over')
}
function clear(a) {
  a.g.freeze = 0
  a.g.finish = 0.001
  tick(a)
}
function launch(duo, id, secret, tier = 0, legs = 24) {
  const a = model()
  a.opts.fullStops = true
  a.prof.difficultyClears = tier
  click(a, duo ? 'Local co-op' : 'Ride solo')
  click(a, ['Easy', 'Normal', 'Hard', 'Overtime'][tier])
  if (a.totalLegs !== legs) act(a, 'KeyQ')
  while (a.screen === 'arm' || a.screen === 'core') act(a, 'Enter')
  assert.equal(a.g.totalLegs, legs)
  assert.equal(a.g.difficulty, tier)
  if (secret) a.g.sidingPass = secret
  if (id === 'boss' || id === 'ghost') a.g.level = legs - 1
  clear(a)
  while (a.screen === 'evolve') click(a, choices(a)[0])
  if (a.screen === 'signal') click(a, 'Pass')
  assert.equal(a.screen, 'draft')
  if (secret) a.g.boardSiding = true
  else Object.assign(a.g.choices[0], { job: id, scene: home[id] })
  a.age = 1
  act(a, 'Enter', 0)
  assert.equal(a.screen, 'play')
  if (secret) {
    a.g.done = a.g.total
    if (a.g.job === 'pulse') a.g.clock = a.g.total
    a.g.players.at(-1).hp = duo ? 0 : 1
    tick(a)
    assert.ok(a.g.guardian)
  } else assert.equal(a.g.job, id)
  return a
}

test('New Normal Express crews get one shot at either engine, including after Continue', () => {
  for (const job of ['boss', 'ghost']) {
    const a = launch(true, job, null, 1, 10)
    assert.ok(a.check.singleFinale)
    const resumed = model()
    click(resumed, 'Continue')
    assert.equal(resumed.g.job, job)
    lose(resumed)
    assert.ok(!choices(resumed).includes('Retry boss'))
    assert.equal(model().check, null)
    assert.equal(model().prof.difficultyClears, 1)
  }
})

test('Express preserves retries for rivals, secret guardians, solo and previous saves', () => {
  for (const [duo, id, secret, old] of [
    [true, 'queen'], [true, null, 'bells'], [false, 'boss'], [true, 'ghost', null, true],
  ]) {
    const a = launch(duo, id, secret, 1, 10)
    if (old) {
      delete a.check.singleFinale
      localStorage.setItem('rf2.express.1.run', JSON.stringify(a.check))
    }
    const resumed = model()
    click(resumed, 'Continue')
    lose(resumed)
    assert.ok(choices(resumed).includes('Retry boss'))
    click(resumed, 'Retry boss')
    lose(resumed)
    assert.ok(!choices(resumed).includes('Retry boss'))
    assert.equal(model().check, null)
  }
})

test('Normal Main Line has one extra attempt per boss even after a reload', () => {
  for (const [id, secret] of [['baron'], [null, 'bells'], ['ghost']]) {
    const a = launch(true, id, secret, 1)
    assert.equal(playSpeed(a), 1)
    lose(a)
    assert.equal(a.check.bossRetries, 1)
    assert.ok(choices(a).includes('Retry boss'))
    const b = model()
    click(b, 'Continue')
    assert.equal(b.g.difficulty, 1)
    assert.equal(b.g.bossRetries, 1)
    lose(b)
    assert.equal(model().check, null)
    assert.ok(!choices(b).includes('Retry boss'))
    click(b, 'Same seed')
    assert.equal(b.g.bossRetries, 0)
    assert.equal(b.g.difficulty, 1)
    localStorage.setItem('rf2.express.1.run', 'null')
  }
})

test('A Normal finale won on the second attempt unlocks Hard once', () => {
  const a = launch(true, 'ghost', null, 1)
  lose(a)
  click(a, 'Retry boss')
  assert.equal(a.g.bossRetries, 1)
  clear(a)
  assert.equal(a.g.mode, 'win')
  assert.equal(a.g.clearedTier, 1)
  assert.equal(a.g.profile, a.prof)
  assert.equal(model().prof.difficultyClears, 2)
  assert.equal(model().check, null)
  click(a, 'New ride')
  assert.equal(a.screen, 'difficulty')
  assert.equal(choices(a)[a.cursor], 'Hard')
})

test('Hard and Overtime end the ride after one defeat', () => {
  for (const tier of [2, 3]) {
    const a = launch(false, 'baron', null, tier)
    lose(a)
    assert.equal(a.check, null)
    assert.ok(!choices(a).includes('Retry boss'))
    assert.equal(model().prof.difficultyClears, tier)
  }
})

test('all nine route bosses respect five starting hearts, recovery and one damage per hit', () => {
  for (const job of bosses) for (const duo of [false, true]) {
    const g = start(42, duo ? ['rail', 'rivet'] : ['rail'], fresh(), false, false, { difficulty: 0 })
    for (const p of g.players) p.hp = 1
    stage(g, { scene: home[job], job, mod: 'normal' })
    for (const p of g.players) {
      assert.equal(p.hp, 5)
      p.inv = 0
      api.hurt(g, p, 256, 2)
      assert.equal(p.hp, 4)
      assert.equal(p.inv, 1.55)
      api.hurt(g, p, 256, 2)
      assert.equal(p.hp, 4)
    }
    assert.equal(g.damageTaken, g.players.length)
  }
})

test('ordinary hazards, Glass cannon and Salvage retain their rules', () => {
  const g = start(11, ['rivet'], fresh(), false, false, { difficulty: 0 })
  const p = g.players[0]
  p.inv = 0
  api.hurt(g, p, 400, 2)
  assert.equal(p.hp, 5)
  assert.equal(p.inv, 1.12)
  p.hp = 0
  const a = Object.assign(model(), { g, prof: g.profile, screen: 'play' })
  lose(a)
  assert.ok(!choices(a).includes('Retry boss'))
  for (const rule of [1, 2]) {
    const b = start(12, ['rivet'], fresh(), false, false, { difficulty: 0, rule })
    b.players[0].hp = 1
    stage(b, { job: 'oracle', scene: home.oracle, mod: 'normal' })
    assert.equal(b.players[0].hp, rule === 2 ? 1 : 3)
  }
})

test('retry restores the actual crew, build, seed and danger without duplicating career stats', () => {
  for (const [id, duo] of [['queen', false], ['twins', true], ['boss', false], ['ghost', true]]) {
    localStorage.setItem('rf2.express.1.run', 'null')
    let a = launch(duo, id)
    const snapshot = structuredClone(a.check)
    const xp = a.prof.xp
    const kills = a.prof.kills
    const kicks = a.prof.kicks
    const defeated = a.prof.defeated.wasp || 0
    for (let i = 0; i < 3; i++) {
      const g = a.g
      assert.deepEqual(g.m, snapshot.m)
      assert.deepEqual(g.players.map(p => p.gun), snapshot.players.map(p => p.gun))
      assert.equal(g.time, snapshot.time)
      assert.equal(g.seed, snapshot.seed)
      assert.equal(g.rng, snapshot.rng)
      assert.equal(g.scrap, snapshot.scrap)
      g.scrap += 200
      record(g, 'kicks')
      damage(g, addFoe(g, 'wasp', 150, 125), 9999, g.players[0])
      lose(a)
      assert.equal(a.prof.kills, kills + 1)
      assert.equal(a.prof.kicks, kicks + 1)
      assert.equal(a.prof.defeated.wasp, defeated + 1)
      assert.equal(a.prof.xp, xp)
      assert.equal(choices(a)[0], 'Retry boss')
      assert.deepEqual(a.check, snapshot)
      if (i === 1) {
        a = model()
        click(a, 'Continue')
      } else click(a, 'Retry boss')
      assert.equal(a.g.practice, undefined)
      assert.equal(a.g.mode, 'play')
    }
    clear(a)
    assert.equal(a.g.profile, a.prof)
    assert.ok(a.prof.xp > xp)
    assert.equal(a.prof.kills, kills + 1)
    if (id === 'boss' || id === 'ghost') {
      assert.equal(a.g.mode, 'win')
      assert.equal(model().check, null)
    } else assert.equal(model().check.mode, 'draft')
  }
})

test('all three secret routes resume directly at the guardian with the approach loot', () => {
  for (const secret of ['loom', 'bells', 'mint']) {
    localStorage.setItem('rf2.express.1.run', 'null')
    const a = launch(true, null, secret)
    const arrival = structuredClone(a.check)
    assert.ok(arrival.guardian)
    assert.ok(arrival.guardian.assist)
    assert.equal(arrival.siding.id, secret)
    assert.ok(a.g.players.every(p => p.hp >= 5))
    const p = a.g.players[0]
    p.inv = 0
    p.shield = 10
    const hp = p.hp
    api.hurt(a.g, p, 300, 2)
    assert.equal(p.hp, hp - 1)
    lose(a)
    const b = model()
    click(b, 'Continue')
    assert.equal(b.g.guardian.name, arrival.guardian.name)
    assert.equal(b.g.done, arrival.done)
    assert.ok(b.g.done >= b.g.total)
    assert.equal(b.g.scrap, arrival.scrap)
    assert.ok(b.g.foes.some(e => e.guardian === secret))
    for (let k = 0; k < 48; k++) tick(b)
    lose(b)
    click(b, 'Retry boss')
    assert.equal(b.g.guardian.round, 0)
    b.g.guardian.defeated = true
    clear(b)
    assert.equal(b.screen, 'heirloom')
  }
})

test('practice after an Easy wipe cannot consume the real retry', () => {
  const a = launch(true, 'marshal')
  lose(a)
  const original = structuredClone(a.check)
  a.age = 1
  act(a, 'KeyX')
  assert.ok(a.g.practice)
  clear(a)
  click(a, 'Title')
  assert.deepEqual(model().check, original)
  click(a, 'Continue')
  assert.equal(a.g.job, 'marshal')
  assert.ok(!a.g.practice)
})
