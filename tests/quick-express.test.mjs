import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, fusions } from '../catalog.js'
import { start } from '../run.js'
import { act, choices, model, tick } from '../session.js'
import { nextSmith } from '../gun-paths.js'
import { quickLoad } from '../quick-builds.js'
import { prepareExpress, rememberExpress } from '../quick-express.js'
import { safePart } from '../quick-ticket.js'

function express(seed, guns = ['rail', 'saw'], profile = fresh()) {
  const g = start(seed, guns, profile, false, false, { totalLegs: 10, difficulty: 0 })
  prepareExpress(g)
  g.choices = [{ id: 'pierce' }, { id: 'cash' }, { id: 'mirror' }]
  return g
}

test('Express rotates automatic openers on the same profile, separately per crew size', () => {
  const profile = fresh()
  for (let n = 0; n < 64; n++) {
    for (const guns of [['rail'], ['rail', 'saw']]) {
      const g = express(298507 + 113 * n, guns, profile)
      const before = structuredClone(g)
      const { id } = quickLoad(g, 0)
      assert.deepEqual(g, before)
      assert.ok(safePart(g, id))
      assert.notEqual(id, 'pierce')
      assert.ok(!g.expressPast.some(row => row.start === id))
      g.m[id] = true
      rememberExpress(g, profile, id)
      assert.equal(profile.recentExpress[guns.length].length, Math.min(n + 1, 3))
      assert.equal(g.expressPast.length, Math.min(n, 3))
    }
  }
})

test('Express picks two working combinations by the second boss without a pickup or a paid roll', () => {
  for (const guns of [['rivet'], ['rail', 'saw'], ['maul', 'twin']]) {
    const sets = new Set()
    for (let n = 0; n < 64; n++) {
      const g = express(147343 + 9191 * n, guns)
      for (g.level = 1; g.level < 7; g.level++) {
        const load = quickLoad(g, 0)
        assert.ok(safePart(g, load.id))
        assert.deepEqual(quickLoad(JSON.parse(JSON.stringify(g)), 0), load)
        g.m[load.id] = true
        rememberExpress(g, g.profile, load.id)
        if (g.level === 3) assert.ok(fusions.some(([a, b]) => g.m[a] && g.m[b]))
      }
      assert.ok(fusions.filter(([a, b]) => g.m[a] && g.m[b]).length >= 2)
      assert.equal(g.profile.recentExpress[guns.length].length, 1)
      sets.add(Object.keys(g.m).sort().join('/'))
    }
    assert.ok(sets.size >= 56)
  }
})

test('solo Express brings the opening pair forward to make room for cover against volleys', () => {
  const defenses = new Set()
  for (let n = 0; n < 80; n++) {
    const g = express(701201 + 137 * n, ['rivet'])
    g.firstBoss = 'queen'
    const equipped = []
    for (g.level = 1; g.level <= 3; g.level++) {
      const before = structuredClone(g)
      const { id } = quickLoad(g, 0)
      assert.deepEqual(g, before)
      assert.ok(safePart(g, id))
      equipped.push(id)
      g.m[id] = true
    }
    assert.ok(fusions.some(([a, b]) => g.m[a] && g.m[b]))
    if (g.m.orbit && g.m.shield) continue
    const [lead, mate, guard] = equipped
    assert.ok(fusions.some(([a, b]) => [lead, mate].includes(a) && [lead, mate].includes(b)))
    assert.ok(['rl_rescue', 'rl_patch', 'rl_gust', 'rl_brace', 'shield'].includes(guard))
    defenses.add(guard)
  }
  assert.equal(defenses.size, 5)
})

test('Express cover respects a pin and leaves room to finish the second fusion', () => {
  const guards = new Set()
  for (let n = 0; n < 60; n++) {
    const g = express(811002 + 31 * n, ['rivet'])
    g.firstBoss = 'queen'
    g.secondBoss = 'twins'
    g.level = 6
    g.m.impact = g.m.big = g.m.mine = true
    assert.equal(quickLoad(g, 0).id, 'shock')
    g.m.shock = true
    const { id } = quickLoad(g, 0)
    assert.ok(safePart(g, id))
    guards.add(id)
    g.pin = 'cash'
    assert.equal(quickLoad(g, 0).id, 'cash')
  }
  assert.deepEqual(guards, new Set(['rl_patch', 'rl_rescue', 'rl_gust', 'rl_tar', 'rl_toss', 'heal', 'steal']))
})

test('drill and flood defenses can help without a kill, a kick or a bullet to catch', () => {
  for (const boss of ['digger', 'kraken']) {
    for (let i = 0; i < 24; i++) {
      const g = express(619051 + i * 719, ['rivet'])
      g.level = 6
      g.firstBoss = 'queen'
      g.secondBoss = boss
      g.m.jet = g.m.stomp = g.m.impact = g.m.big = true
      assert.ok(['rl_rescue', 'rl_patch', 'rl_gust', 'shield'].includes(quickLoad(g, 0).id))
    }
  }
})

test('a spare solo ticket completes a loose pair before the last regular leg', () => {
  const g = express(349118, ['rivet'])
  g.level = 8
  g.m.jet = g.m.stomp = g.m.burst = g.m.mirror = g.m.ember = true
  g.oddities = []
  assert.equal(quickLoad(g, 0).id, 'ice')
})

test('co-op and protected solo builds keep the same opening when the rival changes', () => {
  for (const guns of [['rail', 'saw'], ['rivet']]) {
    for (let n = 0; n < 24; n++) {
      const g = express(235600 + n * 151, guns)
      if (guns.length === 1) g.m.rl_patch = true
      g.secondBoss = 'twins'
      for (g.level = 1; g.level <= 3; g.level++) {
        g.firstBoss = 'marshal'
        const original = quickLoad(g, 0)
        g.firstBoss = 'queen'
        assert.deepEqual(quickLoad(g, 0), original)
        g.m[original.id] = true
      }
    }
  }
})

test('an Express pin and both shop picks take priority over automatic combinations', () => {
  const g = express(5593)
  g.level = 2
  g.pin = 'cash'
  g.m.ice = g.m.stomp = true
  g.lastShop = 1
  g.path[1] = { part: 'ice', extra: 'stomp' }
  assert.equal(quickLoad(g, 0).id, 'cash')
  g.pin = null
  assert.equal(quickLoad(g, 0).id, 'jet')
  g.m.jet = true
  g.level++
  assert.equal(quickLoad(g, 0).id, 'ember')
})

test('Continue and Same seed replay the departure history even after the profile has changed', t => {
  const saved = globalThis.localStorage
  const files = new Map()
  globalThis.localStorage = { getItem: k => files.get(k) ?? null, setItem: (k, v) => files.set(k, v) }
  t.after(() => {
    if (saved) globalThis.localStorage = saved
    else delete globalThis.localStorage
  })
  const prof = { ...fresh(), xp: 600, runs: 8, mastery: { rivet: 3 },
    recentExpress: { 1: [{ start: 'jet', pairs: ['twin', 'swarm'] }] } }
  files.set('rf2.express.1', JSON.stringify({ prof }))
  let a = model()
  const pick = i => {
    a.age = 1
    act(a, 'Enter', i)
  }
  pick(0)
  pick(0)
  a.seed = 691122
  act(a, 'KeyQ')
  a.roll = a.starters.length
  pick(0)
  pick(0)
  const previous = structuredClone(a.g.expressPast)
  assert.deepEqual(previous, prof.recentExpress[1])
  function ride(resume) {
    for (let level = 1; level <= 10; level++) {
      assert.equal(a.screen, 'play')
      assert.equal(a.g.level, level)
      assert.deepEqual(a.g.expressPast, previous)
      a.g.finish = 0.001
      tick(a, [blank()])
      if (resume && level === 3) {
        a = model()
        pick(choices(a).indexOf('Continue'))
      }
      if (level === 10) break
      for (let i = 0; i < 8 && a.screen !== 'play'; i++)
        pick(a.screen === 'signal' ? 2 : a.screen === 'evolve' ? nextSmith(a.g).id : 0)
    }
    assert.equal(a.g.mode, 'win')
    assert.equal(a.prof.recentExpress[1].length, 2)
    return a.g.path.map(row => row.part)
  }
  const original = ride(true)
  pick(choices(a).indexOf('Same seed'))
  assert.deepEqual(ride(false), original)
})
