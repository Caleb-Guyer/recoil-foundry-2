import test from 'node:test'
import assert from 'node:assert/strict'
import { act, model, tick } from '../session.js'
import { blank, fresh, fusions, guns, mods, toward } from '../catalog.js'
import { start, complete } from '../run.js'
import { gunPaths, nextSmith, pathFor } from '../gun-paths.js'
import { carried } from '../mutations.js'
import { freightPairs, waybills } from '../freight.js'
import { quickLoad } from '../quick-builds.js'
import { combinations, combinationsFor, openingParts } from '../quick-combos.js'
import { planStop, boardingTicket } from '../quick-stops.js'
import { safePart } from '../quick-ticket.js'

test('every freight family has two attainable combinations with no automatic control changes', () => {
  const g = start(293, ['rivet'], fresh())
  assert.deepEqual(Object.keys(combinations).sort(), freightPairs.map(([a]) => a).sort())
  for (const options of Object.values(combinations)) {
    assert.equal(options.length, 2)
    assert.notDeepEqual(...options)
    for (const ids of options) {
      g.m = {}
      for (const id of ids) {
        assert.ok(mods[id], id)
        while (!g.m[id]) {
          const part = toward(g, id)
          assert.ok(safePart(g, part), part)
          g.m[part] = true
        }
      }
      assert.ok(Object.keys(g.m).length <= 4, ids.join('+'))
    }
  }
})

test('every early combination has an immediately usable action and a reachable fusion', () => {
  const g = start(293, ['rivet'], fresh())
  const actions = new Set()
  for (const [a] of freightPairs) {
    const choices = new Set()
    for (let key = 0; key < 64; key++) {
      const [action, lead, partner] = openingParts({ a, key })
      actions.add(action)
      assert.ok([action, lead, partner].every(id => safePart(g, id)))
      assert.ok(fusions.some(([x, y]) => x === lead && y === partner || y === lead && x === partner))
      choices.add([action, lead].join('/'))
    }
    assert.equal(choices.size, 4, a)
  }
  assert.ok(actions.size >= 10)
})

test('the smith changes the second set without abandoning the first or duplicating either gun family', () => {
  const g = start(143652, ['rivet', 'scatter'], fresh())
  const [first] = combinationsFor(g)
  const keys = new Set()
  for (const a of gunPaths.rivet) for (const b of gunPaths.scatter) {
    g.players[0].evolution = a.id
    g.players[1].evolution = b.id
    const [opening, later] = combinationsFor(g)
    assert.deepEqual(opening, first)
    assert.notEqual(opening.a, later.a)
    for (const path of [a, b]) assert.ok(![later.a, later.b].includes(path.cargo))
    keys.add(later.key)
  }
  assert.equal(keys.size, 9)
})

test('an all-manual hidden deal keeps the safest route and pays one safe part, with no new stop', () => {
  const g = start(3423, ['rail'], fresh(), false, false)
  g.level = 2
  complete(g)
  g.signal = null
  g.choices = ['clock', 'cloud', 'dive'].map((id, scene) => ({
    id, scene, job: 'locks', raid: scene === 0 ? 'queen' : null, mod: scene === 2 ? 'hard' : 'normal',
  }))
  const routes = g.choices.map(({ id, ...route }) => route)
  const { rng, scrap, freeRoll } = g
  planStop(g)
  const slot = boardingTicket(g)
  assert.equal(slot, 1)
  const load = quickLoad(g, slot)
  assert.ok(safePart(g, load.id))
  assert.equal(!!load.cargo, !!waybills(g)[slot])
  assert.deepEqual(g.choices.map(({ id, ...route }) => route), routes)
  assert.deepEqual([g.rng, g.scrap, g.freeRoll], [rng, scrap, freeRoll])
})

test('crowd recipes can finish before the last rival and leave the final stop for an active branch', () => {
  const g = start(1924, ['rivet'], fresh(), false, false)
  g.m = { pierce: true, wp_link: true }
  g.choices = [{ id: 'flak' }]
  g.level = 17
  assert.equal(quickLoad(g, 0).id, 'flak')
  g.level = 23
  assert.equal(quickLoad(g, 0).id, 'wp_link2')
  g.pin = 'flak'
  assert.equal(quickLoad(g, 0).id, 'flak')
})

function run(seed, crew, legs, slot) {
  const a = model()
  const g = a.g = start(seed, crew, a.prof, false, false, { totalLegs: legs })
  a.screen = 'play'
  a.two = crew.length === 2
  let prompts = 0, firstFusion
  for (let level = 1; level <= legs; level++) {
    assert.equal(a.screen, 'play')
    assert.equal(g.level, level)
    if (!firstFusion && fusions.some(([x, y]) => g.m[x] && g.m[y])) firstFusion = level
    // Resolve only the end-of-leg flow. No pickups or extra purchases.
    g.finish = 0.001
    tick(a, g.players.map(blank))
    if (level === legs) break
    while (a.screen !== 'play') {
      assert.ok(++prompts < legs * 2)
      assert.notEqual(a.screen, 'splice')
      let i = 0
      if (a.screen === 'evolve') i = (nextSmith(g).id + slot) % 3
      if (a.screen === 'signal' && !['night', 'current', 'cache'].includes(g.signal.id)) i = 2
      a.age = 1
      act(a, 'Enter', i)
    }
  }
  assert.equal(g.mode, 'win')
  assert.ok(!g.purchases)
  assert.ok(g.players.every(p => !carried(p).length))
  return { prompts, firstFusion, parts: g.path.slice(1).map(row => row.part),
    support: g.players.every(p => g.cargo?.[pathFor(p).cargo]),
    fused: fusions.filter(([x, y]) => g.m[x] && g.m[y]).map(row => row[2]),
    links: freightPairs.filter(([x, y]) => g.cargo?.[x] && g.cargo[y]).map(row => row[2]) }
}

test('Quick builds vary across crews, seeds and evolutions without collecting anything', t => {
  const old = globalThis.localStorage
  globalThis.localStorage = { getItem: () => null, setItem() {} }
  t.after(() => {
    if (old) globalThis.localStorage = old
    else delete globalThis.localStorage
  })
  const arms = Object.keys(guns)
  const seen = new Set()
  for (const legs of [10, 24]) for (const seats of [1, 2]) {
    const rows = []
    for (let n = 0; n < 8; n++) {
      const crew = [arms[n], arms[(n + 3) % arms.length]].slice(0, seats)
      for (let slot = 0; slot < 3; slot++) rows.push(run(630371, crew, legs, slot))
    }
    assert.ok(new Set(rows.map(x => x.parts.join('/'))).size >= 18)
    const fixed = Array.from({ length: 16 }, (_, i) => run(58174 + i * 57113, arms.slice(0, seats), legs, 0))
    assert.ok(new Set(fixed.map(r => [...r.fused, ...r.links].sort().join('/'))).size >= 12)
    const all = [...rows, ...fixed]
    assert.ok(all.filter(r => r.firstFusion <= 6).length >= 34)
    for (const r of all) for (const name of r.fused) seen.add(name)
    assert.ok(all.filter(r => r.support).length >= 36)
    assert.ok(all.filter(r => r.fused.length || r.links.length).length >= 38)
    assert.ok(all.reduce((sum, r) => sum + r.prompts, 0) / all.length < legs * 0.75)
  }
  for (const [, , name] of fusions.slice(10)) assert.ok(seen.has(name), name)
})
