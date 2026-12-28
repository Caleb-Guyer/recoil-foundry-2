import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, complete, choose, claimHeirloom, addFoe } from '../run.js'
import { model, act, tick, choices } from '../session.js'
import { api, step, damage } from '../sim.js'
import {
  mutationRank,
  mutationIds,
  carried,
  mutations,
  ranks,
  mutationHooks,
  mutateKick,
  emitters,
  links,
  mixes,
  pods,
  setupMutations,
} from '../mutations.js'
import { fresh } from '../catalog.js'
import { tickSpecimen, takeSpecimen, openSpecimens, specimenOffers } from '../specimens.js'
import { spoilsFor } from '../heirlooms.js'

const newGame = (id = 'plain') => start(43, ['rivet'], fresh(), false, true, { mutations: [id] })

test('One capsule per crew, fresh options plus repeat ranks, no ticket RNG or duplicate pickups', () => {
  const seen = new Set()
  for (let seed = 0; seed < 120; seed++) {
    const g = start(52 + seed, ['scatter', 'rivet'], fresh(), false, true, {
      mutations: ['heart', 'echo'],
    })
    const { rng, specimen } = g
    assert.ok(specimen && specimen.x < 395 && specimen.y >= 158)
    g.players[1].x = specimen.x
    g.players[1].y = specimen.y
    tickSpecimen(g, api)
    tickSpecimen(g, api)
    assert.ok(!g.specimen && g.sampleTaken)
    const q = specimenOffers(g, g.players[0])
    assert.deepEqual(q, specimenOffers(g, g.players[0]))
    assert.equal(g.rng, rng)
    assert.equal(q.length, 3)
    assert.equal(new Set(q).size, 3)
    assert.ok(q.includes('heart'))
    seen.add(q[0])
    complete(g)
    assert.equal(g.splices.length, 2)
    assert.ok(takeSpecimen(g, 1))
    assert.equal(mutationRank(g.players[0], 'heart'), 2)
    assert.equal(g.cargo.planet, 1)
    const scrap = g.scrap
    assert.ok(takeSpecimen(g, -1))
    assert.equal(g.scrap, scrap + 6)
    assert.equal(takeSpecimen(g, 0), false)
    assert.equal(g.splices.length, 0)
  }
  assert.equal(seen.size, 5)
})
test('The full collection caps at three and stops rolling capped powers', () => {
  const g = newGame(),
    p = g.players[0]
  g.mode = 'draft'
  g.awards = []
  for (let i = 0; i < 18; i++) {
    g.sampleTaken = true
    openSpecimens(g)
    for (const k of g.splices[0].options) assert.ok(mutationRank(p, k) < 3)
    assert.ok(takeSpecimen(g, 0))
  }
  assert.deepEqual(carried(p), mutationIds)
  assert.deepEqual(specimenOffers(g, p), [])
  for (const k of mutationIds) {
    assert.equal(mutationRank(p, k), 3)
    assert.equal(mixes(p, k).length, 5)
    assert.equal(ranks[k].length, 2)
  }
  assert.equal(
    Object.values(g.cargo).reduce((s, x) => s + x, 0),
    6,
  )
  stage(g, { job: 'locks', scene: 1, mod: 'normal' })
  assert.equal(g.specimen, null)
})
function lab(...keys) {
  const g = newGame(),
    p = g.players[0]
  p.genes = Object.fromEntries(keys.map((k) => [k, 1]))
  setupMutations(g)
  g.foes = []
  g.gates = []
  g.drops = []
  p.x = 120
  p.y = 172
  return { g, p, s: p.graft }
}
function vent(g, p) {
  p.graft.heat = 0.66
  mutationHooks.jump(g, p, api)
}
function possess(g, p) {
  const e = addFoe(g, 'wasp', 211, 170)
  e.hp = 0
  mutateKick(g, p, e, api)
}
test('All 15 mixes have distinct recipes, regardless of acquisition order', () => {
  assert.equal(new Set(links.map(([a, b]) => [a, b].sort().join())).size, 15)
  for (const [a, b, , tip] of links) {
    assert.ok(mutationIds.includes(a) && mutationIds.includes(b) && a !== b)
    assert.ok(tip.length <= 41)
    assert.deepEqual(mixes(lab(a, b).p, b), mixes(lab(b, a).p, a))
  }
})
test('Double orbit mirrors all guns. Trigger caps and the original recoil still apply.', () => {
  const { g, p } = lab('echo', 'arsenal')
  p.genes.arsenal = 3
  g.cargo = { hive: 1 }
  const guns = emitters(g, p, 0, false, api)
  assert.equal(guns.length, 8)
  assert.equal(guns.filter((o) => o.twin).length, 4)
  p.ground = false
  step(g, [{ fire: true, angle: Math.PI / 2 }])
  const main = g.shots.filter((b) => b.main)
  assert.equal(new Set(main.map((b) => b.volley)).size, 1)
  assert.equal(p.shots, 1)
  assert.ok(p.vy < -110 && p.vy > -140)
})
test('Heart combinations fire through a collapse, slash the mirror line, forge armor and steal a host', () => {
  const { g, p, s } = lab('heart', 'wraith', 'echo', 'scrap', 'arsenal')
  s.hole = { x: 140, y: 172, charge: 0.72 }
  const near = addFoe(g, 'wasp', 138, 172)
  const cross = addFoe(g, 'lock', 259, 172)
  near.hp = 1
  mutationHooks.tick(g, p, {}, api)
  assert.equal(p.host, 'wasp')
  assert.equal(p.plating, 6)
  assert.ok(cross.hp < cross.max)
  assert.ok(g.shots.some((b) => b.source === 'mutation' && b.through))
  assert.equal(s.hole, null)
})
test('Smelter, Flywheels, Solar flare and Flashback all fire on one vent', () => {
  const { g, p, s } = lab('boiler', 'heart', 'scrap', 'arsenal', 'echo')
  s.hole = { x: 139, y: 172, charge: 0.23 }
  vent(g, p)
  assert.equal(s.heat, 0)
  assert.equal(p.plating, 3)
  assert.equal(s.hole, null)
  assert.equal(g.shots.filter((b) => b.source === 'flywheel').length, pods(g, p).length)
  const victim = addFoe(g, 'lock', s.repeat.x, s.repeat.y)
  g.clock += 0.25
  mutationHooks.tick(g, p, {}, api)
  assert.ok(victim.hp < victim.max)
  assert.equal(s.repeat, null)
})
test('Nail mill and Shrapnel share one plate expenditure. No spammable kick.', () => {
  const { g, p, s } = lab('scrap', 'arsenal', 'echo')
  p.plating = 4
  p.genes.scrap = 3
  const victim = addFoe(g, 'lock', g.left + g.right - p.x, p.y)
  step(g, [{ kick: true, angle: 0 }])
  assert.equal(p.springs, 1)
  assert.equal(p.plating, 0)
  assert.ok(victim.hp < victim.max)
  assert.ok(s.turret)
  assert.ok(g.shots.some((b) => b.source === 'scrapsaw'))
  for (let i = 0; i < 35; i++) step(g, [{ kick: true }])
  assert.equal(p.springs, 1)
})
test('Cold start and Body shop repair a stolen host. Ghost crew and Haunting attack together.', () => {
  const { g, p, s } = lab('wraith', 'arsenal', 'boiler', 'scrap', 'echo')
  s.heat = 0.7
  s.lock = 0.2
  possess(g, p)
  assert.equal(s.heat + s.lock, 0)
  assert.equal(p.plating, 6)
  const e = addFoe(g, 'lock', 307, 172)
  mutationHooks.tick(g, p, { hold: true }, api)
  assert.equal(g.shots.length, 4)
  assert.ok(e.hp < e.max)
  assert.ok(p.vy < 0)
})
test('Higher ranks deliver their own actions even with every mutation active', () => {
  const { g, p, s } = lab(...mutationIds)
  g.cargo = { prism: 1 }
  for (const id of mutationIds) p.genes[id] = 3
  assert.equal(pods(g, p).length, 3)
  p.shots = 3
  const lock = addFoe(g, 'lock', 239, 175)
  mutationHooks.fire(g, p, { a: 0, k: 130, cd: 0.22 }, api)
  assert.ok(lock.hp < lock.max)
  g.enemy = [
    { x: s.hole.x, y: s.hole.y },
    { x: s.hole.x, y: s.hole.y, reply: true },
  ]
  mutationHooks.tick(g, p, { fire: true }, api)
  assert.ok(g.enemy[0].remove && !g.enemy[1].remove)
  mutationHooks.tick(g, p, {}, api)
  assert.ok(s.rebound)
  s.heat = 0.39
  mutationHooks.jump(g, p, api)
  assert.equal(s.heat, 0)
  const fly = addFoe(g, 'kite', 235, 191)
  damage(g, fly, 400, p)
  assert.equal(p.host, 'kite')
  const old = g.shots.length
  mutationHooks.land(g, p, 213, api)
  assert.equal(g.shots.length, old + 5)
  const cross = addFoe(g, 'lock', 250, p.y)
  mutateKick(g, p, null, api)
  assert.ok(cross.hp < cross.max)
  const v = { p, volley: {} }
  const start = g.shots.length
  mutationHooks.hit(g, v, cross, api)
  mutationHooks.hit(g, { ...v, reflected: true }, cross, api)
  assert.equal(g.shots.length, start + 8)
})
function saveTest(fn) {
  const mem = {}
  globalThis.localStorage = { getItem: (k) => mem[k], setItem: (k, v) => (mem[k] = v) }
  try {
    fn(() => {
      const a = model()
      act(a, 'Enter', 0)
      return a
    })
  } finally {
    delete globalThis.localStorage
  }
}
function select(a, i = 0, key = 'Enter') {
  a.age = 1
  act(a, key, i)
}
test('Continue at each pilot decision, then keep both additions through the next checkpoint', () =>
  saveTest((resume) => {
    let a = model()
    a.opts.fullStops = true
    select(a, 1)
    select(a, 0, 'KeyX')
    assert.equal(a.screen, 'arm')
    for (let i = 0; i < 4; i++) select(a)
    const g = a.g
    Object.assign(g.players[0], g.specimen)
    tick(a)
    assert.ok(g.sampleTaken)
    g.finish = 0.001
    tick(a)
    assert.equal(a.screen, 'splice')
    a = resume()
    assert.equal(a.screen, 'splice')
    const first = a.g.splices[0].options[0]
    select(a)
    a = resume()
    assert.equal(a.g.splices[0].pilot, 1)
    assert.equal(mutationRank(a.g.players[0], first), 1)
    const second = a.g.splices[0].options[0]
    select(a)
    if (a.screen === 'signal') select(a, 2)
    assert.equal(a.screen, 'draft')
    select(a)
    a = resume()
    assert.equal(a.screen, 'play')
    assert.ok(a.g.players.every((p) => p.graft))
    assert.equal(mutationRank(a.g.players[1], second), 1)
    select(a, 0, 'Escape')
    select(a, 0, 'KeyQ')
    assert.equal(choices(a)[a.cursor], mutations[first][0])
    act(a, 'KeyB')
    assert.ok(a.mixPage)
    act(a, 'KeyQ')
    assert.equal(choices(a)[a.cursor], mutations[second][0])
  }))
test('Each secret boss offers only its own pair, pays once, and persists through Continue', () =>
  saveTest((resume) => {
    for (const [key, list] of Object.entries(spoilsFor))
      for (const i of [0, 1]) {
        const g = newGame()
        assert.equal(claimHeirloom(g, 0), false)
        g.sidingPass = key
        complete(g)
        choose(g, 0, true)
        g.done = g.total
        if (key === 'bells') g.clock = 18
        step(g, [])
        assert.ok(g.guardian)
        assert.equal(claimHeirloom(g, i), false)
        const boss = g.foes.find((e) => e.guardian)
        g.players[0].inv = 60
        damage(g, boss, 100000, g.players[0])
        let a = Object.assign(model(), { g, screen: 'play', prof: g.profile })
        for (let f = 0; f < 3000 && a.screen === 'play'; f++) tick(a)
        assert.equal(a.screen, 'heirloom')
        a = resume()
        assert.deepEqual(a.g.chest, list)
        select(a, i)
        assert.deepEqual(a.g.heirlooms, [list[i]])
        assert.equal(claimHeirloom(a.g, 1 - i), false)
        a = resume()
        if (a.screen === 'signal') select(a, 2)
        select(a)
        assert.equal(a.g.guardian, null)
        assert.deepEqual(a.g.heirlooms, [list[i]])
        select(a, 0, 'Escape')
        select(a, 0, 'KeyQ')
        select(a, 0, 'KeyX')
        assert.equal(a.screen, 'vaultbook')
        assert.equal(choices(a).length, 1)
      }
  }))
