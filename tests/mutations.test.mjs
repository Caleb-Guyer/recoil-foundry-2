import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank } from '../catalog.js'
import { api, damage, step } from '../sim.js'
import { addFoe, fit, stage, start } from '../run.js'
import { act, model, tick } from '../session.js'
import { mutationHooks, mutationKeys, mutations, starters, mastery } from '../mutations.js'
import { nextEvolution, waybills } from '../freight.js'
import { evolved } from '../evolutions.js'
import { sidingOffer } from '../sidings.js'

function lab(mutation, gun = 'rivet') {
  const g = start(42, [gun], fresh(), false, true, { mutations: [mutation] })
  g.foes = []
  g.tiles = []
  g.drops = []
  const p = g.players[0]
  const play = (u) => step(g, [{ ...blank(), ...u }])
  return { g, p, play }
}
test('The unmodified pilot retains an empty rack. Each mutation adds just its own freight.', () => {
  for (const id of mutationKeys) {
    const { g, p } = lab(id)
    assert.equal(p.mutation, id)
    assert.deepEqual(g.cargo ?? {}, id === 'plain' ? {} : { [starters[id]]: 1 })
    assert.ok(mutations[id].every((s) => s.length <= 40))
    if (id !== 'plain') assert.ok(mastery[id].length <= 42)
  }
  const g = start(81, ['scatter', 'rivet'], fresh(), false, true, {
    mutations: ['wraith', 'wraith'],
  })
  assert.deepEqual(g.cargo, { ghost: 2 })
  assert.notEqual(g.players[0].graft, g.players[1].graft)
})
test('Living Arsenal finds separate targets, gains a gun from Wax cells and never stalls manual recoil', () => {
  const { g, p, play } = lab('arsenal', 'scatter')
  g.cargo.hive = 1
  addFoe(g, 'lock', 280, 160)
  addFoe(g, 'lock', 220, 90)
  play()
  assert.equal(p.shots, 1)
  assert.equal(g.shots.filter((b) => b.main).length, 15)
  assert.equal(p.vx, 0)
  assert.ok(new Set(p.graft.podAngles).size > 1)
  play({ jump: true, hold: true, fire: true, angle: Math.PI / 2 })
  assert.ok(p.vy < -450)
  assert.equal(p.shots, 2)
})
test('Arsenal manual aim converges on close targets at every pod angle', () => {
  for (let i = 0; i < 32; i++) {
    const { g, p, play } = lab('arsenal')
    const e = addFoe(g, 'lock', p.x + 45, p.y)
    g.clock = (i * 2 * Math.PI) / (32 * 3.1)
    delete g.cargo.wasp
    play({ fire: true, angle: 0 })
    for (let j = 0; j < 9; j++) play({})
    assert.ok(e.hp < e.max, i)
  }
})
test('A gravity field catches ordinary machines, leaves a wind-up alone, and fires debris on release', () => {
  const { g, p, play } = lab('heart')
  fit(g, 'chain')
  const target = addFoe(g, 'lock', 171, p.y)
  const prey = addFoe(g, 'wasp', 215, 202)
  const warning = addFoe(g, 'wasp', 219, 202)
  warning.wind = 1
  play({ fire: true, angle: 0 })
  assert.equal(p.graft.hole.x, target.x)
  const x = prey.x,
    y = warning.x

  mutationHooks.tick(g, p, { fire: true }, api)
  assert.ok(prey.x < x)
  assert.equal(warning.x, y)
  p.graft.hole.charge = 0.82
  mutationHooks.tick(g, p, {}, api)
  assert.equal(p.graft.hole, null)
  assert.ok(g.shots.filter((b) => b.source === 'mutation').length === 4)
  assert.ok(target.hp < target.max)
})

test('Scrap King trades a full rack for a block or a paid bomb with bank shots', () => {
  const { g, p, play } = lab('scrap')
  const coin = () => mutationHooks.collect(g, p, { kind: 'coin' }, api)
  for (let i = 0; i < 7; i++) coin()
  assert.equal(p.plating, 6)
  api.hurt(g, p, p.x)
  assert.equal(p.hp, 7)
  assert.equal(p.plating, 0)
  g.cargo.coin = 1
  fit(g, 'hot')
  for (let i = 0; i < 4; i++) coin()
  g.freeze = 0
  play({ kick: true, angle: 0 })
  assert.equal(p.springs, 1)
  assert.equal(p.plating, 0)
  assert.ok(g.shots.some((b) => b.source === 'mutation' && b.banks > 0))
  coin()
  play({ kick: true })
  assert.equal(p.plating, 1)
})
test('Afterlife needs a wreck. A stolen host and spent rescue survive departures', () => {
  const { g, p, play } = lab('wraith')
  let e = addFoe(g, 'wasp', 122, 149)
  damage(g, e, 200, p)
  g.freeze = 0
  play({ kick: true })
  assert.equal(p.host, 'wasp')
  assert.equal(p.hostFly, true)
  stage(g, { job: 'locks', scene: 0, mod: 'normal' })
  assert.equal(p.host, 'wasp')
  play({ hold: true })
  assert.ok(p.vy < 0)
  p.hp = 1
  p.inv = 0
  p.dash = 0
  api.hurt(g, p, p.x)
  assert.equal(p.hp, 2)
  assert.equal(p.spentHost, true)
  stage(g, { job: 'locks', scene: 0, mod: 'normal' })
  p.hp = 1
  p.inv = 0
  api.hurt(g, p, p.x)
  assert.equal(p.hp, 0)
})
test('Overclock accelerates, vents into a powered jump, or detonates and cools', () => {
  const { g, p, play } = lab('boiler')
  g.cargo.clap = 2
  play({ fire: true })
  const initial = p.ready
  for (let i = 0; i < 130 && p.graft.heat < 0.5; i++) play({ fire: true })
  assert.ok(p.ready < initial)
  play({ jump: true, hold: true })
  assert.ok(p.vy < -350)
  assert.ok(g.shots.some((b) => b.source === 'vent'))
  assert.equal(p.graft.heat, 0)
  for (let i = 0; i < 180 && !p.graft.lock; i++) play({ fire: true })
  assert.ok(p.graft.lock > 1)
  const shots = p.shots
  for (let i = 0; i < 55; i++) play({ fire: true })
  assert.equal(p.shots, shots)
  for (let i = 0; i < 25; i++) play({ fire: true })
  assert.ok(p.shots > shots)
})
test('Mirror crossfire tracks hits separately. Swapping costs a spring and respects a closed gate.', () => {
  const { g, p, play } = lab('echo')
  const e = addFoe(g, 'lock', (g.right + g.left) / 2, p.y)
  e.hp = 500
  fit(g, 'mirror')
  play({ fire: true, angle: 0 })
  for (let i = 0; i < 20 && !p.graft.pulse; i++) play({})
  const spikes = g.shots.filter((b) => b.source === 'mutation')
  assert.ok(spikes.length >= 3)
  assert.notEqual(spikes[0].hits, spikes[1].hits)
  assert.ok(spikes.every((b) => b.hits.includes(e.uid)))
  e.mark = 0
  play({ kick: true, angle: 0 })
  assert.equal(p.springs, 1)
  assert.ok(p.x > 300 && p.x < g.gates[0].x)
})
test('Bonus freight hints cover 3+1, 2+2 and the late counterpart at 4+1', () => {
  for (const [a, b, id, index] of [
    [3, 0, 'whistle', 0],
    [1, 2, 'fuse', 0],
    [4, 0, 'whistle', 0],
    [2, 2, 'fuse', -1],
    [3, 0, 'fuse', -1],
  ]) {
    const g = { seed: 5, level: 4, arena: true, cargo: { fuse: a, whistle: b } }
    assert.equal(nextEvolution(g, id), index)
    if (index === 0) assert.ok(waybills(g).some((item) => nextEvolution(g, item) === 0))
    assert.equal(evolved(g, 0), a === 2 && b === 2)
  }
})
test('Both pilots equip, inspect and resume mutations independently. A toggled route survives Continue.', () => {
  const mem = {}
  globalThis.localStorage = { getItem: (k) => mem[k], setItem: (k, v) => (mem[k] = v) }
  try {
    let a = model()
    const send = (key, i) => {
      a.age = 1
      act(a, key, i)
    }
    send('Enter', 1)
    send('KeyX', 0)
    send('Enter', 0)
    send('Enter', 1)
    for (const [i, cursor] of [5, 6].entries()) {
      send('KeyQ')
      assert.equal(a.mutantPilot, i)
      send('Enter', cursor)
      assert.equal(a.screen, 'core')
      send('Enter', 0)
    }
    assert.equal(a.screen, 'play')
    const ids = () => a.g.players.map((p) => p.mutation)
    assert.deepEqual(ids(), ['boiler', 'echo'])
    send('Escape')
    send('KeyQ')
    send('KeyQ')
    assert.equal(a.mutantPilot, 1)
    assert.equal(a.cursor, 6)
    send('Enter', 2)
    assert.equal(a.screen, 'pause')
    assert.deepEqual(ids(), ['boiler', 'echo'])
    a = model()
    send('Enter', 0)
    assert.equal(a.screen, 'play')
    assert.deepEqual(ids(), ['boiler', 'echo'])
    a.g.sidingPass = 'bells'
    a.g.finish = 0.001
    tick(a)
    if (a.screen === 'signal') send('Enter', 2)
    assert.ok(sidingOffer(a.g))
    send('ArrowUp')
    a = model()
    send('Enter', 0)
    assert.ok(a.g.boardSiding)
    const part = a.g.choices[2].id
    send('Enter', 2)
    assert.equal(a.g.siding.id, 'bells')
    assert.equal(a.g.m[part], true)
    assert.equal(a.g.boardSiding, false)
    a = model()
    send('Enter', 0)
    tick(a, [{ fire: true }, { fire: true }])
    assert.equal(a.g.siding.id, 'bells')
    assert.deepEqual(ids(), ['boiler', 'echo'])
  } finally {
    delete globalThis.localStorage
  }
})
