import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, groups, model, save, tick } from '../session.js'
import { blank, home, mods } from '../catalog.js'
import { drills } from '../practice.js'
import { newcomer } from '../onboarding.js'

const career = 'rf2.express.1'
const checkpoint = career + '.run'
function boot(t) {
  const previous = globalThis.localStorage
  const data = new Map()
  const writes = []
  globalThis.localStorage = {
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      writes.push(k)
      data.set(k, v)
    },
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
  return { a: model(), data, writes }
}

// Allow confirm delays to elapse on shared menu screens.
function press(a, key = 'Enter', index) {
  a.age = 0.5
  act(a, key, index)
}
function lose(a) {
  for (const p of a.g.players) p.hp = 0
  tick(a)
  assert.equal(a.g.mode, 'dead')
  assert.equal(a.screen, 'over')
}
function finish(a) {
  // Skip combat time, but take the same session transition and award path.
  a.g.freeze = 0
  a.g.finish = 0.001
  tick(a)
}
function launch(a, difficulty = 0) {
  press(a, 'Enter', 1)
  press(a, newcomer(a.prof) ? 'KeyX' : 'Enter', difficulty)
  a.seed = 87166
  a.starters = ['split', 'bounce', 'wings']
  press(a, 'KeyQ')
  for (let i = 0; i < 4; i++) press(a)
  assert.equal(a.screen, 'play')
  assert.equal(a.g.difficulty, difficulty)
  assert.equal(a.g.players.length, 2)
  assert.equal(a.g.totalLegs, 10)
}
function watch(a, data, writes) {
  const profile = structuredClone(a.prof)
  const companion = a.opts.pup
  const run = structuredClone(a.check)
  const raw = data.get(checkpoint)
  const start = writes.length
  return () => {
    assert.deepEqual(a.prof, profile)
    assert.equal(a.opts.pup, companion)
    assert.deepEqual(JSON.parse(data.get(career)).prof, profile)
    assert.deepEqual(a.check, run)
    assert.equal(data.get(checkpoint), raw)
    assert.ok(!writes.slice(start).includes(checkpoint), 'practice wrote to the active ride slot')
  }
}

test('Title shortcut runs every kit on both finals with one or two pilots', (t) => {
  const { a, data, writes } = boot(t)
  const verify = watch(a, data, writes)
  assert.equal(drills.length, 4)
  press(a, 'KeyX')
  assert.equal(a.screen, 'finals')
  assert.equal(choices(a).length, 9)
  for (const crew of [1, 2]) {
    if (crew === 2) press(a, 'KeyX')
    for (const [i, kit] of drills.entries()) {
      assert.equal(a.drill, i)
      for (const job of ['boss', 'ghost']) {
        press(a)
        const g = a.g
        assert.equal(a.screen, 'play')
        assert.ok(g.practice)
        assert.notEqual(g.profile, a.prof)
        assert.equal(g.job, job)
        assert.equal(g.scene, home[job])
        assert.equal(g.level, 24)
        assert.equal(a.two, crew === 2)
        assert.deepEqual(
          g.players.map((p) => p.gun),
          kit.guns.slice(0, crew),
        )
        assert.deepEqual(
          g.players.map((p) => p.core),
          kit.cores.slice(0, crew),
        )
        if (i === 3) assert.equal(Object.keys(g.m).length, 38)
        for (const k of Object.keys(g.m)) assert.ok(mods[k], k)
        for (const k of kit.parts) assert.ok(g.m[k], k)
        for (let f = 0; f < 12; f++)
          tick(
            a,
            g.players.map(() => ({ ...blank(), fire: true })),
          )
        assert.ok(g.finale && g.players.every((p) => p.shots > 0))
        press(a, 'Escape')
        press(a, 'Enter', 4)
        assert.equal(a.screen, 'finals')
        assert.equal(a.g, null)
        press(a, job === 'boss' ? 'ArrowDown' : 'ArrowUp')
      }
      press(a, 'KeyQ')
    }
    assert.equal(a.drill, 0)
  }
  press(a, 'Escape')
  assert.equal(a.screen, 'title')
  verify()
})

test('Practice cannot pin over a saved ride, and pause retry restores the exact kit', (t) => {
  const { a, data, writes } = boot(t)
  a.prof.xp = 200
  save(a)
  launch(a)
  // Pin a part legally during the real ride, then leave for practice.
  press(a, 'Escape')
  press(a, 'KeyB')
  press(a, 'ArrowRight')
  press(a)
  const pin = a.g.pin
  assert.ok(pin)
  press(a, 'Escape')
  press(a, 'Enter', 3)
  assert.equal(a.screen, 'title')
  const verify = watch(a, data, writes)
  press(a, 'KeyX')
  press(a)
  const initial = structuredClone(a.g)
  // Try both side channels that normally write through on the next tick.
  a.g.newPup = 1
  a.g.letterCredited = true
  tick(a, [{ ...blank(), fire: true, special: true }])
  a.g.players[0].hp = 1
  press(a, 'Escape')
  press(a, 'KeyB')
  const page = groups(a).findIndex(([, ids]) => ids.some((id) => id !== pin && !a.g.m[id]))
  assert.ok(page > 0)
  for (let i = 0; i < page; i++) press(a, 'ArrowRight')
  press(
    a,
    'Enter',
    choices(a).findIndex((id) => id !== pin && !a.g.m[id]),
  )
  assert.equal(a.g.pin, initial.pin)
  verify()
  press(a, 'KeyB')
  press(a, 'Enter', 3)
  assert.equal(a.screen, 'play')
  assert.deepEqual(JSON.parse(JSON.stringify(a.g)), JSON.parse(JSON.stringify(initial)))
  press(a, 'Escape')
  press(a, 'Enter', 4)
  press(a, 'Escape')
  verify()
  press(a)
  assert.equal(a.screen, 'play')
  assert.ok(!a.g.practice)
  assert.equal(a.two, true)
  assert.equal(a.g.pin, pin)
  assert.equal(a.g.totalLegs, 10)
})

test('Practice win, death and retries leave an existing draft and all career awards untouched', (t) => {
  const { a, data, writes } = boot(t)
  a.opts.fullStops = true
  launch(a)
  finish(a)
  assert.equal(a.screen, 'draft')
  const ticket = structuredClone(a.g.choices)
  const b = model()
  const verify = watch(b, data, writes)
  press(b, 'KeyX')
  press(b, 'ArrowDown')
  press(b, 'KeyX')
  press(b)
  assert.equal(b.g.job, 'ghost')
  tick(b)
  finish(b)
  assert.equal(b.screen, 'over')
  assert.equal(b.g.mode, 'win')
  verify()
  press(b)
  assert.equal(b.g.clock, 0)
  assert.equal(b.g.job, 'ghost')
  b.g.score = 999999
  lose(b)
  verify()
  press(b, 'Enter', 1)
  assert.equal(b.screen, 'finals')
  press(b)
  lose(b)
  press(b, 'Enter', 2)
  assert.equal(b.screen, 'title')
  verify()
  const resumed = model()
  press(resumed)
  assert.equal(resumed.screen, 'draft')
  assert.deepEqual(resumed.g.choices, ticket)
})

for (const win of [false, true])
  test(
    'Hard Express finale ' + (win ? 'win' : 'loss') + ' can retry the departure in isolation',
    (t) => {
      const { a, data, writes } = boot(t)
      a.prof.difficultyClears = 2
      a.opts.fullStops = true
      launch(a, 2)
      while (a.g.level < 10) {
        finish(a)
        while (a.screen === 'evolve') press(a)
        if (a.screen === 'signal') press(a, 'Enter', a.g.signal.id === 'night' && win ? 0 : 1)
        if (a.screen === 'prize') press(a)
        assert.equal(a.screen, 'draft')
        press(a)
      }
      const departure = structuredClone(a.check)
      assert.equal(departure.job, win ? 'ghost' : 'boss')
      tick(a)
      assert.ok(a.g.finale)
      if (win) finish(a)
      else lose(a)
      assert.equal(a.screen, 'over')
      assert.equal(a.prof.wins, Number(win))
      assert.equal(a.check, null)
      assert.equal(JSON.parse(data.get(checkpoint)), null)
      const verify = watch(a, data, writes)
      press(a, 'KeyX')
      for (let retry = 0; retry < 2; retry++) {
        assert.ok(a.g.practice)
        assert.equal(a.screen, 'play')
        assert.notEqual(a.g.profile, a.prof)
        assert.deepEqual({ ...a.g, profile: null }, { ...departure, practice: true })
        tick(a)
        if (retry === 0) lose(a)
        else finish(a)
        press(a, 'KeyX')
        assert.equal(a.screen, 'over')
        verify()
        press(a, 'Enter', retry === 0 ? 0 : 2)
      }
      assert.equal(a.screen, 'title')
      verify()
      assert.ok(!choices(model()).includes('Continue'))
    },
  )
