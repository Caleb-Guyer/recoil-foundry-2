import test from 'node:test'
import assert from 'node:assert/strict'
import { act, model, tick } from '../session.js'
import { blank, midbosses, mods, home } from '../catalog.js'
import { drills, kitSize, practiceBosses } from '../practice.js'
import { Pads } from '../pad.js'

function press(a, key = 'Enter', index) {
  a.age = 0.5
  act(a, key, index)
}

function practice(t) {
  const writes = []
  const previous = globalThis.localStorage
  globalThis.localStorage = { getItem: () => null, setItem: (k) => writes.push(k) }
  t.after(() => {
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
  const a = model()
  writes.length = 0
  const career = structuredClone(a.prof)
  t.after(() => {
    assert.deepEqual(a.prof, career)
    assert.deepEqual(writes, [])
  })
  press(a, 'KeyX')
  press(a, 'ArrowDown')
  press(a, 'ArrowDown')
  assert.equal(a.practiceLeg, 18)
  return a
}

test('first encounters use the actual route, no previous rivals and four distinct early kits', (t) => {
  const a = practice(t)
  for (const crew of [1, 2]) {
    if (crew === 2) press(a, 'KeyX')
    for (const [leg, length, count] of [
      [4, 10, 5],
      [6, 24, 9],
    ]) {
      press(a, 'KeyR')
      for (const id of midbosses) {
        const builds = new Set()
        for (const [index, kit] of drills.entries()) {
          assert.equal(practiceBosses[a.cursor], id)
          assert.equal(a.drill, index)
          press(a)
          const g = a.g
          assert.equal(g.practice, true)
          assert.equal(g.job, id)
          assert.equal(g.firstBoss, id)
          assert.equal(g.level, leg)
          assert.equal(g.totalLegs, length)
          assert.equal(g.scene, home[id])
          assert.deepEqual(g.support, [])
          assert.deepEqual(
            g.players.map((p) => p.gun),
            kit.guns.slice(0, crew),
          )
          assert.deepEqual(
            g.players.map((p) => p.core),
            kit.cores.slice(0, crew),
          )
          const parts = Object.keys(g.m).sort()
          assert.equal(parts.length, count)
          assert.equal(parts.length, kitSize(kit, leg))
          assert.ok(parts.every((k) => mods[k]))
          builds.add(parts.join(','))
          tick(a, g.players.map(blank))
          g.finish = 0.001
          g.freeze = 0
          tick(a)
          assert.equal(a.screen, 'over')
          press(a, 'Enter', 1)
          assert.equal(a.practiceLeg, leg)
          press(a, 'ArrowRight')
        }
        assert.equal(builds.size, drills.length)
        press(a, 'ArrowDown')
      }
      press(a, 'ArrowDown')
      press(a, 'ArrowDown')
    }
    for (const [leg, length, count] of [
      [7, 10, 11],
      [12, 24, 18],
    ]) {
      press(a, 'KeyR')
      for (const id of midbosses) {
        for (let i = 0; i < drills.length; i++) {
          assert.equal(a.practiceLeg, leg)
          press(a)
          const g = a.g
          assert.equal(g.practice, true)
          assert.equal(g.level, leg)
          assert.equal(g.job, id)
          assert.equal(g.secondBoss, id)
          assert.notEqual(g.firstBoss, id)
          assert.deepEqual(g.support, [g.firstBoss])
          assert.equal(g.totalLegs, length)
          assert.equal(kitSize(drills[i], leg), count)
          assert.equal(Object.keys(g.m).length, count)
          assert.ok(Object.keys(g.m).every((k) => mods[k]))
          tick(a, g.players.map(blank))
          g.finish = 0.001
          g.freeze = 0
          tick(a)
          press(a, 'Enter', 1)
          press(a, 'ArrowRight')
        }
        press(a, 'ArrowDown')
      }
      press(a, 'ArrowDown')
      press(a, 'ArrowDown')
    }
    press(a, 'KeyR')
    assert.equal(a.practiceLeg, 18)
  }
})

test('pad LB changes the leg once per tap, preserves selection and cannot alter either finale', (t) => {
  const a = practice(t)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const pad = { mapping: 'standard', buttons: { 4: 1 } }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { getGamepads: () => [pad] },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'navigator', previous)
    else delete globalThis.navigator
  })
  const pads = new Pads()
  for (let i = 0; i < 3; i++) for (const key of pads.sample(false).press) press(a, key)
  assert.equal(a.practiceLeg, 4)
  press(a, 'ArrowLeft')
  press(a, 'KeyX')
  for (const job of ['ghost', 'boss']) {
    press(a, 'ArrowUp')
    press(a, 'KeyR')
    press(a)
    assert.equal(a.g.job, job)
    assert.equal(a.g.level, 24)
    assert.equal(Object.keys(a.g.m).length, 38)
    press(a, 'Escape')
    press(a, 'Enter', 4)
  }
  press(a, 'ArrowDown')
  press(a, 'ArrowDown')
  press(a)
  assert.equal(a.g.level, 4)
  assert.equal(a.g.players.length, 2)
  const departure = JSON.parse(JSON.stringify(a.g))
  for (const p of a.g.players) p.hp = 0
  tick(a)
  press(a)
  assert.deepEqual(a.g, departure)
})
