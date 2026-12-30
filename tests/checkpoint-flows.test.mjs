import assert from 'node:assert/strict'
import test from 'node:test'
import { exportCareer } from '../career.js'
import { blank, fresh } from '../catalog.js'
import { act, choices, model, tick } from '../session.js'

function replaceGlobal(t, key, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key)
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, key, previous)
    else delete globalThis[key]
  })
}

function storage(t) {
  const data = new Map()
  replaceGlobal(t, 'localStorage', {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  })
  return data
}

function select(a, value = a.cursor) {
  const i = typeof value === 'number' ? value : choices(a).indexOf(value)
  assert.ok(i >= 0, 'Missing ' + value + ' on ' + a.screen)
  a.age = 1
  act(a, 'Enter', i)
}

function importer(t, a) {
  let input
  replaceGlobal(t, 'document', {
    createElement() {
      input = { click() {} }
      return input
    },
  })
  return () => {
    const { promise, resolve } = Promise.withResolvers()
    act(a, 'KeyI')
    input.files = [{ size: 1024, text: () => promise }]
    const reading = input.onchange()
    return async profile => {
      resolve(exportCareer({ ...fresh(), ...profile }))
      await reading
    }
  }
}

test('a late career file cannot attach the real profile to an active boss drill', async t => {
  storage(t)
  const a = model()
  select(a, 'Career')
  const upload = importer(t, a)
  const loaded = upload()
  act(a, 'Escape')
  select(a, 'Boss practice')
  select(a)
  assert.equal(a.g.practice, true)
  const before = structuredClone(a.prof)
  await loaded({ xp: 80 })
  assert.notEqual(a.g.profile, a.prof)
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'over')
  assert.deepEqual(a.prof, before)
  assert.deepEqual(model().prof, before)
})

test('career files finishing out of order merge against the latest profile and leave Continue alone', async t => {
  storage(t)
  const a = model()
  select(a, 'Local co-op')
  select(a, 0)
  act(a, 'Escape')
  select(a, 'Save + quit')
  const departure = structuredClone(a.check)
  select(a, 'Career')
  const upload = importer(t, a)
  const first = upload()
  const second = upload()
  await second({ xp: 130, kills: 9, mastery: { scatter: 8 } })
  await first({ xp: 80, kills: 50, mastery: { rivet: 4 } })
  const b = model()
  assert.equal(b.prof.xp, 130)
  assert.equal(b.prof.kills, 50)
  assert.equal(b.prof.mastery.scatter, 8)
  assert.equal(b.prof.mastery.rivet, 4)
  assert.deepEqual(b.check, departure)
  select(b, 'Continue')
  assert.equal(b.g.players.length, 2)
  assert.equal(b.g.profile, b.prof)
})

// Compare the same decisions with and without a complete session restart at
// every stop, between pilots and after every departure, including the loop.
// Run a short input sequence to check restored object references, then skip
// only the remainder of the fight via its normal victory countdown.
function ride(totalLegs, duo, fullStops, reload) {
  let a = model()
  a.opts.fullStops = fullStops
  const crew = duo ? 2 : 1
  select(a, duo ? 'Local co-op' : 'Ride solo')
  act(a, 'KeyX', 0)
  if (totalLegs === 10) act(a, 'KeyQ')
  for (let i = 0; i < 2 * crew; i++) select(a)
  assert.equal(a.screen, 'play')
  assert.equal(a.g.totalLegs, totalLegs)
  const trace = []
  let evolutions = 0
  for (let n = 0; n < 300; n++) {
    const screen = a.screen
    const g = a.g
    if (screen === 'over') {
      assert.equal(g.mode, 'win')
      assert.equal(a.check, null)
      if (g.loop) break
      select(a, 'Loop 1')
      continue
    }
    if (reload) {
      act(a, 'Escape')
      select(a, 'Save + quit')
      assert.equal(a.screen, 'title')
      a = model()
      select(a, 'Continue')
      assert.equal(a.screen, screen)
      assert.equal(a.g.seed, g.seed)
      assert.equal(a.g.level, g.level)
      assert.equal(a.g.loop, g.loop)
    }
    if (screen !== 'play') {
      if (screen === 'evolve') evolutions++
      select(a, screen === 'evolve' ? evolutions : a.cursor)
      continue
    }
    const commands = a.g.players.map(() => ({ ...blank(), move: 1, fire: true }))
    for (let i = 0; i < 10; i++) tick(a, commands)
    // Audio requests are transient and purposely excluded from a save.
    trace.push(JSON.parse(JSON.stringify({ ...a.g, sounds: [] })))
    a.g.freeze = 0
    a.g.finish = 0.001
    tick(a, commands)
  }
  assert.equal(evolutions, crew)
  assert.equal(trace.length, 2 * totalLegs)
  assert.equal(a.prof.runs, 1)
  assert.equal(a.prof.wins, 1)
  const final = model()
  assert.equal(final.check, null)
  assert.deepEqual(final.prof, a.prof)
  return trace
}

for (const totalLegs of [10, 24]) {
  for (const fullStops of [false, true]) {
    for (const duo of [false, true]) {
      test('reloading every decision matches uninterrupted ' + (duo ? 'co-op' : 'solo') +
        ' across ' + 2 * totalLegs + ' legs with ' + (fullStops ? 'Full' : 'Quick') + ' stops', t => {
        const data = storage(t)
        t.mock.method(Math, 'random', () => 0.321)
        const expected = ride(totalLegs, duo, fullStops, false)
        data.clear()
        const actual = ride(totalLegs, duo, fullStops, true)
        for (const [i, state] of expected.entries())
          assert.deepEqual(actual[i], state, 'different state after leg ' + (i + 1) + ' departure')
      })
    }
  }
}
