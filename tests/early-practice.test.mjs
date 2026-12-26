import test from 'node:test'
import assert from 'node:assert/strict'
import { model, choices, act, tick } from '../session.js'
import { practiceBosses, drills, kitSize } from '../practice.js'
import { midbosses, home, blank } from '../catalog.js'

function press(a, key = 'Enter', index) {
  a.age = 0.51
  act(a, key, index)
}
function boot(t) {
  const previous = globalThis.localStorage
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
  const a = model()
  // These fixtures cover the full-pressure drill with its backup rival.
  a.prof.difficultyClears = 2
  press(a, 'Enter', 1)
  press(a, 'Enter', 2)
  press(a, 'KeyQ')
  while (['arm', 'core'].includes(a.screen)) press(a)
  assert.equal(a.g.difficulty, 2)
  assert.equal(a.g.totalLegs, 10)
  return { a, store }
}
function finish(a) {
  a.g.freeze = 0
  a.g.finish = 0.001
  tick(a)
}
test('all seven regular bosses have late Main Line practice with every kit, both crew sizes and safe results', (t) => {
  const { a, store } = boot(t)
  press(a, 'Escape')
  press(a, 'Enter', 3)
  const saved = structuredClone(store),
    check = structuredClone(a.check)
  press(a, 'KeyX')
  assert.deepEqual(practiceBosses, ['boss', 'ghost', ...midbosses])
  assert.equal(choices(a).length, 9)
  for (const n of [1, 2]) {
    if (n === 2) press(a, 'KeyX')
    press(a, 'ArrowDown')
    press(a, 'ArrowDown')
    for (const id of midbosses) {
      for (const [index, kit] of drills.entries()) {
        assert.equal(a.drill, index)
        assert.equal(practiceBosses[a.cursor], id)
        press(a)
        const g = a.g
        assert.equal(g.level, 18)
        assert.equal(g.job, id)
        assert.equal(g.scene, home[id])
        assert.equal(g.support.length, 2)
        assert.ok(!g.support.includes(id))
        assert.equal(g.players.length, n)
        assert.deepEqual(
          g.players.map((p) => p.gun),
          kit.guns.slice(0, n),
        )
        assert.equal(Object.keys(g.m).length, kitSize(kit))
        if (index === 3) assert.equal(Object.keys(g.m).length, 38)
        assert.notEqual(g.profile, a.prof)
        tick(a, g.players.map(blank))
        assert.ok(g.scout.alert)
        finish(a)
        assert.equal(a.screen, 'over')
        assert.equal(g.mode, 'win')
        press(a)
        assert.equal(a.g.job, id)
        assert.equal(a.g.clock, 0)
        press(a, 'Escape')
        press(a, 'Enter', 4)
        assert.equal(a.screen, 'finals')
        press(a, 'KeyQ')
      }
      press(a, 'ArrowDown')
    }
    assert.equal(a.cursor, 0)
  }
  assert.deepEqual(a.check, check)
  assert.deepEqual(store, saved)
})
test('On Hard a lost Express midboss can retry the actual departure in isolation', (t) => {
  const { a, store } = boot(t)
  while (a.g.level < 4) {
    finish(a)
    while (a.screen === 'evolve') press(a)
    if (a.screen === 'signal') press(a)
    press(a)
  }
  const before = structuredClone(a.check)
  assert.ok(midbosses.includes(before.job))
  for (const p of a.g.players) p.hp = 0
  tick(a)
  assert.equal(a.screen, 'over')
  assert.equal(a.check, null)
  const saved = structuredClone(store),
    career = structuredClone(a.prof)
  press(a, 'KeyX')
  assert.equal(a.screen, 'play')
  assert.deepEqual({ ...a.g, profile: null }, { ...before, practice: true })
  assert.equal(a.earlyAttempt, 0)
  assert.equal(a.drillAttempt, undefined)
  press(a, 'Escape')
  press(a, 'Enter', 3)
  assert.deepEqual({ ...a.g, profile: null }, { ...before, practice: true })
  assert.equal(a.earlyAttempt, 1)
  tick(a, a.g.players.map(blank))
  assert.ok(a.g.foes[0].decision >= 1)
  assert.equal(a.drillAttempt, undefined)
  finish(a)
  press(a, 'Enter', 1)
  assert.equal(a.screen, 'finals')
  assert.equal(practiceBosses[a.cursor], before.job)
  assert.deepEqual(a.prof, career)
  assert.deepEqual(store, saved)
  assert.equal(a.check, null)
})
