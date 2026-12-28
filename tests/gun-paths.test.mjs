import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model, tick } from '../session.js'
import { start, stage, loopRide } from '../run.js'
import { fresh, guns, mods } from '../catalog.js'
import { mutations } from '../mutations.js'
import { freightItems } from '../freight.js'
import { nextSmith, pathFor, evolveGun, gunPaths } from '../gun-paths.js'
import { measure } from '../panels.js'

function memory(t) {
  const data = new Map()
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
  } })
  t.after(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved)
    else delete globalThis.localStorage
  })
}
function resume() {
  const a = model()
  a.age = 1
  act(a, 'click', choices(a).indexOf('Continue'))
  return a
}

test('each base gun offers three distinct paths and two real, independently usable links', () => {
  const ids = new Set(), names = new Set(Object.values(mods).map(m => m[0].toLowerCase()))
  for (const gun of Object.keys(guns)) {
    const paths = gunPaths[gun]
    assert.equal(paths.length, 3)
    for (const [i, path] of paths.entries()) {
      assert.equal(path.gun, gun)
      assert.equal(path.slot, i)
      assert.ok(mutations[path.gene] && freightItems[path.cargo])
      assert.ok(path.combo.length === 2 && path.combo.every(line => line.length <= 35))
      assert.ok(measure(path.name) <= 143 && !names.has(path.name.toLowerCase()), path.name)
      names.add(path.name.toLowerCase())
      ids.add(path.id)
    }
  }
  assert.equal(ids.size, 24)
})

test('same-gun pilots can stop between picks, resume and take different paths before the next ticket', t => {
  memory(t)
  let a = model()
  a.opts.fullStops = true
  const g = a.g = start(731252, ['scatter', 'scatter'], a.prof, false, false)
  a.screen = 'play'
  g.level = 3
  g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'evolve')
  assert.deepEqual(choices(a), ['Supernova', "Dragon's Breath", 'Aftershock'])
  act(a, 'Enter')
  assert.equal(nextSmith(g).id, 0)
  a.age = 1
  act(a, 'ArrowRight')
  act(a, 'Enter')
  assert.equal(nextSmith(g).id, 1)
  act(a, 'Enter')
  assert.equal(nextSmith(g).id, 1)
  a = resume()
  assert.equal(a.screen, 'evolve')
  assert.equal(pathFor(a.g.players[0]).id, 'dragon')
  assert.equal(nextSmith(a.g).id, 1)
  a.age = 1
  act(a, 'click', 2)
  assert.equal(a.screen, g.signal ? 'signal' : g.prize ? 'prize' : 'draft')
  a = resume()
  assert.deepEqual(a.g.players.map(p => p.evolution), ['dragon', 'aftershock'])
  assert.equal(nextSmith(a.g), undefined)
  assert.equal(evolveGun(a.g, 0), false)
  assert.equal(a.g.rng, g.rng)
})

test('a path travels through both routes and loops while its targets and charge stay behind', () => {
  for (const totalLegs of [10, 24]) for (const gun of Object.keys(guns)) for (let i = 0; i < 3; i++) {
    const g = start(473, [gun], fresh(), false, false, { totalLegs })
    const p = g.players[0]
    g.mode = 'draft'
    g.level = 2
    assert.equal(nextSmith(g), undefined)
    g.level = 3
    assert.equal(nextSmith(g), p)
    assert.equal(evolveGun(g, -1), false)
    assert.equal(evolveGun(g, 3), false)
    assert.ok(evolveGun(g, i))
    const path = gunPaths[gun][i]
    p.pathState.target = 53
    stage(g, { job: 'boss', scene: 6, mod: 'normal' })
    assert.equal(pathFor(p), path)
    assert.deepEqual(p.pathState, {})
    p.pathState.charge = 9
    g.mode = 'win'
    g.level = totalLegs
    assert.ok(loopRide(g))
    assert.equal(pathFor(g.players[0]), path)
    assert.deepEqual(g.players[0].pathState, {})
    g.mode = 'draft'
    assert.equal(nextSmith(g), undefined)
  }
})

test('an old ticket catches up, a mismatched or unknown path is inert, practice stays unchanged', () => {
  const g = start(473, ['rail'], fresh(), false, false)
  const p = g.players[0]
  g.mode = 'draft'
  g.level = 14
  for (const old of [undefined, 'missing', 'dragon']) {
    p.evolution = old
    assert.equal(pathFor(p), undefined)
    assert.equal(nextSmith(g), p)
  }
  g.practice = true
  assert.equal(evolveGun(g, 2), false)
})
