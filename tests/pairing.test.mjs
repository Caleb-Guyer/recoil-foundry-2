import test from 'node:test'
import assert from 'node:assert/strict'
import { act, model } from '../session.js'
import { choose, complete, extra, start } from '../run.js'
import { fresh, fusions, mods, toward } from '../catalog.js'
import { guideOpeningDeal, pairHint } from '../pairing.js'

test('each Ride now starter gets a usable pair without moving a destination or changing RNG', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => {} },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  let i = 0
  t.mock.method(Math, 'random', () => ((i * 104729 + 113) % 900000) / 900000)
  const starters = new Set()
  for (; i < 240; i++) {
    const a = model()
    act(a, 'Enter', i % 2)
    act(a, 'Enter', 0)
    const g = a.g
    starters.add(g.starter)
    const plain = start(g.seed, g.initialKit, fresh(), false, true, {
      starter: g.starter, difficulty: 0,
    })
    complete(g)
    complete(plain)
    assert.equal(g.rng, plain.rng)
    assert.equal(new Set(g.choices.map(c => c.id)).size, 3)
    const hint = g.choices.map(c => pairHint(g, c.id)).find(Boolean)
    assert.equal(hint?.owned, g.starter)
    for (const [k, { id, ...route }] of g.choices.entries()) {
      const { id: originalId, ...originalRoute } = plain.choices[k]
      assert.deepEqual(route, originalRoute)
      assert.equal(toward(g, id), id)
      if (mods[originalId][3]) assert.equal(id, originalId)
    }
    assert.equal(g.cursor, 0)
  }
  assert.equal(starters.size, 24)
})

test('pins, chosen gear, practice, later stops and an existing combo are left alone', () => {
  const g = start(221, ['rivet'], fresh(), false, true, { starter: 'split', firstStops: true })
  g.starter = 'split'
  g.choices = [{ id: 'rl_acid' }, { id: 'wp_link' }, { id: 'shell' }]
  for (const override of [
    { pin: 'shell' }, { firstStops: false }, { practice: true }, { level: 4 },
    { level: 2 }, { m: { split: true, heal: true } },
  ]) {
    const copy = { ...g, choices: structuredClone(g.choices), ...override }
    guideOpeningDeal(copy)
    assert.deepEqual(copy.choices, g.choices)
  }
  guideOpeningDeal(g)
  assert.equal(g.choices[2].id, 'smart')
})

test('buying a partner retires the hint and still allows a free pick on another route', () => {
  const g = start(745, ['rivet'], fresh(), false, true, { starter: 'wings', firstStops: true })
  g.scrap = 30
  complete(g)
  const i = g.choices.findIndex(c => pairHint(g, c.id))
  const free = (i + 1) % 3
  const { id, job } = g.choices[free]
  extra(g, i)
  assert.equal(pairHint(g, g.choices[i].id), undefined)
  assert.ok(g.m.wings && g.m.cloud)
  choose(g, free)
  assert.ok(g.m[id])
  assert.equal(g.fittedPair.leg, g.level)
  assert.ok(g.m[g.fittedPair.owned] && g.m[g.fittedPair.id])
  assert.equal(g.job, job)
  assert.equal(g.level, 2)
})

test('every formal recipe works in either direction and every pair fits the tip strip', () => {
  const hint = (owned, id) => pairHint({ firstStops: true, level: 1, m: { [owned]: true } }, id)
  for (const [a, b, , payoff] of fusions) {
    assert.equal(hint(a, b).payoff, payoff)
    assert.equal(hint(b, a).payoff, payoff)
  }
  const stock = Object.keys(mods).filter(id => !mods[id][3])
  for (const a of stock) for (const b of stock) {
    const match = hint(a, b)
    if (!match) continue
    assert.equal(match.owned, a)
    assert.equal(match.id, b)
    assert.equal(match.payoff, hint(b, a).payoff)
    const chars = mods[a][0].length + mods[b][0].length + match.payoff.length
    assert.ok(48 + 2 * 37 + chars * 6 <= 494, a + ' + ' + b)
  }
})
