import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../catalog.js'
import { mergeCareer } from '../career.js'
import { start, complete } from '../run.js'
import { act, choices, model, tick } from '../session.js'

const key = 'rf2.express.1'
function storage(t, profile, opts) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const files = new Map([[key, JSON.stringify({ prof: profile, opts })]])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(k) { return files.get(k) ?? null },
      setItem(k, s) { files.set(k, s) },
      removeItem(k) { files.delete(k) },
    },
  })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  })
  return g => files.set(key + '.run', JSON.stringify(g))
}

test('broken profile fields do not poison counters, forge rewards or silence the mixer', t => {
  storage(t, {
    xp: '10', kills: -1, runs: 7, mail: 1, wins: 1,
    defeated: { twins: 2, queen: '9', marshal: false, constructor: 5 },
    mastery: { rivet: 12, scatter: '5', forge: -1 },
    parts: ['jet', 'jet', ['split'], '__proto__', 'constructor', {}, null],
  }, { music: 'loud', fx: 999, fullStops: 'false', contrast: true, pup: 3 })
  // Check the migrated data on a second page load as well.
  for (const a of [model(), model()]) {
    assert.equal(a.prof.xp, 0)
    assert.equal(a.prof.kills, 0)
    assert.equal(a.prof.runs, 7)
    assert.equal(a.prof.difficultyClears, 1)
    assert.deepEqual(a.prof.defeated, { twins: 2 })
    assert.deepEqual(a.prof.mastery, { rivet: 12 })
    assert.deepEqual(a.prof.parts, ['jet'])
    assert.ok(!a.owned.has('hat7'))
    assert.deepEqual([a.opts.music, a.opts.fx, a.opts.fullStops, a.opts.contrast, a.opts.pup],
      [5, 8, false, true, 0])
  }
})

test('partial modern careers keep both clocks and legitimate zero settings', t => {
  storage(t, { bestTime: 1200.2, expressTime: 231.45, defeated: 'invalid' },
    { music: 0, fx: 0, assist: false })
  for (const a of [model(), model()]) {
    assert.deepEqual([a.prof.bestTime, a.prof.expressTime], [1200.2, 231.45])
    assert.deepEqual(a.prof.defeated, {})
    assert.deepEqual(a.prof.mastery, {})
    assert.deepEqual([a.opts.music, a.opts.fx, a.opts.assist], [0, 0, false])
  }
})

test('pre-ladder careers still migrate their single clock, first win and loop history', t => {
  storage(t, { bestTime: 298.9, wins: 2, defeated: { conductor: 1 } })
  for (const a of [model(), model()]) {
    assert.deepEqual([a.prof.bestTime, a.prof.expressTime], [0, 298.9])
    assert.equal(a.prof.difficultyClears, 1)
    assert.equal(a.prof.loopRank, 2)
  }
})

test('malformed checkpoint members cannot crash title, offer a broken Continue or erase XP', t => {
  const put = storage(t, { xp: 210 })
  const g = start(10001, ['rivet', 'scatter'], fresh())
  function check(patch) {
    put({ ...g, ...patch })
    const a = model()
    assert.equal(a.check, null, Object.keys(patch).join())
    assert.ok(!choices(a).includes('Continue'))
    assert.equal(a.prof.xp, 210)
  }
  for (const name of ['foes', 'tiles', 'journal', 'gates', 'path', 'players']) check({ [name]: [null] })
  for (const patch of [
    { scene: 500 }, { job: 'constructor' }, { m: { toString: true } },
    { flora: 'x' }, { show: {} }, { guardian: 'boss' }, { pressure: {} },
    { loopBoss: {} }, { conductor: {} }, { incident: { id: 'missing' } }, { treasury: {} },
    { players: [{ ...g.players[0], hp: null }] },
    { players: [{ ...g.players[0], core: 'missing' }] },
    { players: [g.players[0], g.players[0]] },
    { gates: [{ target: { uid: -1 } }] },
  ]) check(patch)
  put(g)
  const resumed = model()
  act(resumed, 'Enter')
  tick(resumed)
  assert.equal(resumed.screen, 'play')
  assert.equal(resumed.g.players.length, 2)
  complete(g)
  for (const patch of [
    { choices: 'abc' }, { choices: [null, null, null] }, { prize: ['__proto__', null] },
    { signal: { id: 'cache', choices: [null, null] } },
    { signal: { id: 'night', choices: 'ab' } },
    { splices: [{ pilot: 4, options: ['heart'] }] },
    { chest: [] },
  ]) check(patch)
  put(g)
  const draft = model()
  act(draft, 'Enter')
  assert.equal(draft.screen, 'draft')
})

test('invalid career envelopes fail without merging any progress', () => {
  const p = fresh()
  for (const profile of [undefined, null, { ...p, mastery: [], xp: 100 }, { ...p, parts: 'jet' }])
    assert.throws(() => mergeCareer(p, JSON.stringify({ format: 'rf2-career-v1', profile })), /Invalid file/)
  assert.throws(() => mergeCareer(p, ' '.repeat(262145)), /Oversize file/)
  assert.deepEqual(p, fresh())
})
