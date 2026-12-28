import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model, playSpeed, tick } from '../session.js'

// Each test can reload its own checkpoint without touching a real save.
test.beforeEach((t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
})

function select(a, label) {
  const items = choices(a)
  const index = items.indexOf(label)
  assert.notEqual(index, -1, `Missing ${label} on ${a.screen}`)
  for (let i = 0; i < items.length && a.cursor !== index; i++) act(a, 'ArrowDown')
  assert.equal(items[a.cursor], label)
  act(a, 'Enter')
}

function launch(a) {
  const seats = a.two ? 2 : 1
  assert.equal(a.screen, 'arm')
  for (let i = a.guns.length; i < seats; i++) act(a, 'Enter')
  assert.equal(a.screen, 'core')
  for (let i = 0; i < seats; i++) act(a, 'Enter')
  assert.equal(a.screen, 'play')
  assert.equal(a.g.players.length, seats)
}

function idleToGameOver(a) {
  for (let i = 0; i < 3600 && a.screen === 'play'; i++) tick(a, [{}, {}])
  assert.equal(a.screen, 'over')
  for (let i = 0; i < 20; i++) tick(a)
}

const levels = ['Easy', 'Normal', 'Hard', 'Overtime']

for (const ride of ['Ride solo', 'Local co-op']) {
  test(ride + ' locks higher difficulties before choosing guns and cores', () => {
    const a = model()
    a.prof.wins = 8  // No old shortcut to Overtime via wins on Easy.
    select(a, ride)
    assert.equal(a.screen, 'difficulty')
    assert.deepEqual(choices(a), levels)
    for (const k of [1, 2, 3]) {
      act(a, 'click', k)
      assert.equal(a.screen, 'difficulty')
      act(a, 'Enter')
      assert.equal(a.screen, 'difficulty')
    }
    act(a, 'ArrowRight')
    assert.equal(a.cursor, 0)
    act(a, 'Enter')
    act(a, 'Escape')
    assert.equal(a.screen, 'difficulty')
    act(a, 'Escape')
    assert.equal(choices(a)[a.cursor], ride)
    select(a, ride)
    select(a, 'Easy')
    act(a, 'KeyR')
    while (a.screen === 'arm') act(a, 'Enter')
    assert.equal(a.screen, 'core')
    act(a, 'KeyX')
    while (a.screen === 'core') act(a, 'Enter')
    assert.equal(a.g.difficulty, 0)
    assert.equal(a.g.challenge, false)
    assert.equal(a.g.rivalArmor, false)
    assert.equal(a.check.difficulty, 0)
    assert.equal(playSpeed(a), 1)
    act(a, 'Escape')
    select(a, 'Options')
    assert.deepEqual(choices(a), ['Music', 'Effects', 'Motion', 'Auto aim', 'Contrast', 'Stops', 'Back'])
  })
}

test('Continue and Same seed keep the chosen tier, New ride reopens selection', () => {
  const a = model()
  a.prof.difficultyClears = 3
  select(a, 'Local co-op')
  select(a, 'Normal')
  launch(a)
  const seed = a.g.seed
  const b = model()
  select(b, 'Ride solo')
  select(b, 'New ride')
  assert.equal(b.screen, 'difficulty')
  assert.equal(b.cursor, 3)
  act(b, 'Escape')
  select(b, 'Continue')
  assert.equal(b.g.difficulty, 1)
  assert.equal(b.g.players.length, 2)
  idleToGameOver(b)
  assert.equal(b.prof.difficultyClears, 3)
  select(b, 'Same seed')
  assert.equal(b.g.difficulty, 1)
  assert.equal(b.g.seed, seed)
  idleToGameOver(b)
  select(b, 'New ride')
  assert.equal(b.screen, 'difficulty')
  assert.equal(b.two, true)
  select(b, 'Hard')
  launch(b)
  assert.equal(b.g.difficulty, 2)
})

test('Express and Main Line unlock one tier at a time across solo, co-op and reloads', () => {
  for (const [tier, next] of [[0, 1], [0, 1], [1, 2], [2, 3], [3, 4], [3, 4], [1, 4]]) {
    const a = model()
    const before = a.prof.difficultyClears
    select(a, tier % 2 ? 'Local co-op' : 'Ride solo')
    assert.equal(a.cursor, Math.min(3, before))
    if (tier === 0 && before === 0) act(a, 'KeyX')
    else select(a, levels[tier])
    if (tier === 0 || tier === 3) act(a, 'KeyQ')
    launch(a)
    assert.equal(a.g.difficulty, tier)
    assert.equal(a.g.challenge, tier === 3)
    assert.equal(a.g.totalLegs, [0, 3].includes(tier) ? 10 : 24)
    // Fast-forward to the finish countdown, leaving the real win,
    // checkpoint, results and career-saving code in charge.
    a.g.level = a.g.totalLegs
    a.g.finish = 0.001
    tick(a)
    assert.equal(a.g.mode, 'win')
    assert.equal(a.screen, 'over')
    assert.equal(a.g.clearedTier, before === tier ? tier : undefined)
    assert.equal(a.prof.difficultyClears, next)
    assert.equal(model().prof.difficultyClears, next)
    assert.equal(model().check, null)
  }
})

test('old settings cannot stack with difficulty, old wins grant only Normal', () => {
  const a = model()
  select(a, 'Local co-op')
  act(a, 'KeyX')
  launch(a)
  const old = structuredClone(a.check)
  delete old.difficulty
  const profile = structuredClone(a.prof)
  delete profile.difficultyClears
  profile.wins = 27
  localStorage.setItem('rf2.express.1', JSON.stringify({ prof: profile, opts: { bossAssist: true, rivalPace: 50 } }))
  for (const challenge of [false, true]) {
    localStorage.setItem('rf2.express.1.run', JSON.stringify({ ...old, rivalArmor: true, bossAssist: true, challenge }))
    const b = model()
    assert.equal(b.prof.difficultyClears, 1)
    assert.equal(b.opts.bossAssist, undefined)
    assert.equal(b.opts.rivalPace, undefined)
    select(b, 'Continue')
    assert.equal(b.g.rivalArmor, false)
    assert.equal(b.g.difficulty, challenge ? 3 : 0)
    assert.equal(playSpeed(b), 1)
    b.g.level = b.g.totalLegs
    b.g.finish = 0.001
    tick(b)
    assert.equal(model().prof.difficultyClears, 1)
  }
})
