import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank, guns } from '../catalog.js'
import { api, step } from '../sim.js'
import { addFoe, start, stage } from '../run.js'
import {
  oddities,
  secrets,
  oddityHooks as hooks,
  drawOddities,
  setupOddities,
  wrapShot,
} from '../oddities.js'

function lab(items, mutations = ['plain']) {
  const g = start(
    42,
    mutations.map(() => 'rivet'),
    fresh(),
    false,
    true,
    { mutations },
  )
  g.foes = []
  g.tiles = []
  g.drops = []
  g.oddities = items
  setupOddities(g)
  const [p, q] = g.players
  const play = (...inputs) =>
    step(
      g,
      inputs.map((u) => ({ ...blank(), ...u })),
    )
  return { g, p, q, play }
}

test('All ten secrets require both halves and resolve mutation ranks by pilot', () => {
  const { g, p, q } = lab([], ['plain', 'plain'])
  assert.equal(secrets.length, 10)
  assert.deepEqual(Object.keys(oddities).sort(), secrets.map((s) => s.id).sort())
  for (const kind of ['corrupted', 'legendary'])
    assert.equal(Object.values(oddities).filter((o) => o.kind === kind).length, 5)
  for (const { name, line, detail } of Object.values(oddities))
    assert.ok(name.length <= 18 && line.length <= 43 && detail.length <= 43)
  g.oddities = Object.keys(oddities)
  for (const s of secrets) assert.equal(s.active(g, p), false)
  g.cargo = { ice: 1, lens: 1, boot: 1, wheel: 1 }
  Object.assign(g.m, { stomp: true, bat: true, bounce: true })
  p.genes = { arsenal: 1, boiler: 2, heart: 2 }
  for (const s of secrets) {
    assert.ok(s.partner && s.detail.length <= 43)
    assert.equal(s.active(g, p), true, s.name)
    assert.equal(s.active(g, q), !['loan', 'foundry', 'bobbin'].includes(s.id))
    g.oddities = Object.keys(oddities).filter((k) => k !== s.id)
    assert.equal(s.active(g, p), false)
    g.oddities.push(s.id)
  }
})

test('Time Spool catches a shot only once across overlapping pilots and stores it until release', () => {
  const { g, p, q } = lab(['bobbin'], ['plain', 'heart'])
  q.x = p.x
  api.shot(g, p.x + 60, p.y, Math.PI, 170)
  api.shot(g, p.x + 15, p.y, Math.PI, 170)
  const held = { fire: true }
  hooks.tick(g, p, held, api)
  hooks.tick(g, q, held, api)
  assert.ok(g.enemy.every((b) => b.remove))
  assert.deepEqual(
    g.oddityRigs.map((s) => s.load),
    [1, 1],
  )
  for (let i = 0; i < 10; i++) {
    g.clock += 0.45
    api.shot(g, p.x + 25, p.y, Math.PI, 170)
    hooks.tick(g, p, held, api)
    hooks.tick(g, q, held, api)
  }
  assert.deepEqual(
    g.oddityRigs.map((s) => s.load),
    [4, 6],
  )
  hooks.tick(g, q, {}, api)
  assert.equal(g.shots.length, 6)
  assert.ok(g.shots.every((b) => b.p === q && b.smart))
  assert.deepEqual(
    g.oddityRigs.map((s) => s.load),
    [4, 0],
  )
})

test('Arc Loom hits its row twice and Ice pick chills it without tagging other rows', () => {
  const { g, p } = lab(['loom'])
  g.cargo = { ice: 1 }
  const on = addFoe(g, 'bull', 340, 130, true)
  const off = addFoe(g, 'wasp', 222, 96)
  hooks.hit(g, { p }, addFoe(g, 'wasp', 120, 130), api)
  g.clock = 0.15
  hooks.after(g, p, {}, api)
  assert.ok(on.hp < on.max && on.ice > 0)
  const hp = on.hp
  g.clock = 0.45
  hooks.after(g, p, {}, api)
  assert.ok(on.hp < hp)
  assert.equal(off.hp, off.max)
  assert.equal(g.oddityRigs[0].wire, null)
})

test('Pocket Foundry makes a bounded, separate convoy per pilot even against a single boss', () => {
  const { g, p, q } = lab(['foundry'], ['plain', 'arsenal'])
  const e = addFoe(g, 'baron', 211, 164)
  for (let i = 0; i < 20; i++) hooks.hit(g, { p }, e, api)
  for (let i = 0; i < 8; i++) hooks.kill(g, q, { x: 206, y: 155 }, '', api)
  assert.deepEqual(
    g.oddityRigs.map((s) => s.tanks.length),
    [1, 3],
  )
  g.clock = 0.35
  for (const pilot of g.players) hooks.after(g, pilot, {}, api)
  assert.equal(g.shots.filter((b) => b.p === p).length, 1)
  assert.equal(g.shots.filter((b) => b.p === q).length, 6)
  g.clock = 8
  for (const pilot of g.players) hooks.after(g, pilot, {}, api)
  assert.deepEqual(
    g.oddityRigs.map((s) => s.tanks.length),
    [0, 0],
  )
})

test('A Turntable round wraps just once and preserves banks, hit history resets only on passage', () => {
  const { g, p } = lab(['turntable'])
  g.m.bounce = 1
  const b = { p, x: 513, y: 200, vx: 300, vy: 0, banks: 2, hits: [22], main: true }
  assert.ok(wrapShot(g, b, 0, 512, 244, api))
  assert.equal(b.x, 0)
  assert.ok(b.smart && b.banks === 2)
  assert.deepEqual(b.hits, [])
  b.hits.push(33)
  b.x = 520
  assert.equal(wrapShot(g, b, 0, 512, 244, api), false)
  assert.deepEqual(b.hits, [33])
  const vertical = { ...b, looped: false, x: 180, y: 251, vy: 1 }
  assert.ok(wrapShot(g, vertical, 0, 512, 244, api))
  assert.equal(vertical.y, g.ceiling - 18)
})

test('Devil’s Mint spends from a shared wallet, respects the shot cap and never charges for echoes', () => {
  const { g, p, q } = lab(['loan'], ['boiler', 'plain'])
  g.scrap = 1
  const info = { a: 0 }
  hooks.fire(g, p, info, api)
  addFoe(g, 'bull', 200, 223)
  hooks.fire(g, p, { ...info, echo: true }, api)
  g.shots = Array(160).fill({})
  hooks.fire(g, p, info, api)
  assert.equal(g.scrap, 1)
  g.shots = []
  hooks.fire(g, p, info, api)
  hooks.fire(g, q, info, api)
  assert.equal(g.scrap, 0)
  assert.equal(g.shots.filter((b) => b.source === 'loan').length, 3)
  assert.equal(g.shots.filter((b) => b.source === 'vent').length, 3)
  g.scrap = 1
  hooks.fire(g, p, info, api)
  assert.equal(g.scrap, 1)
})

test('Real jumps drop one Sky Anvil with two Pile driver shock waves', () => {
  const { g, play } = lab(['anvil'])
  g.m.stomp = 1
  let peak = false
  for (let i = 0; i < 72; i++) {
    play({ jump: i === 0, hold: true })
    if (g.oddityRigs[0]?.anvil) peak = true
    if (g.shots.some((b) => b.source === 'anvil')) break
  }
  assert.ok(peak)
  assert.equal(g.shots.filter((b) => b.source === 'anvil').length, 2)
})

test('Guillotine halves fire rate while Sun Eater rewards aerial hits', () => {
  const { g, p, play } = lab(['guillotine', 'zenith'])
  g.cargo = { wheel: 1, lens: 1 }
  play({ fire: true, angle: 0 })
  assert.equal(p.ready, 2 * guns.rivet[2])
  const b = g.shots.find((b) => b.main)
  assert.ok(b.kind === 'saw' && b.r >= 6 && b.through >= 2 && b.boomer)
  assert.equal(b.d, 1.5 * guns.rivet[4])
  p.ready = 0
  play({ jump: true, hold: true, fire: true, angle: 0 })
  assert.equal(g.shots.filter((b) => b.main).at(-1).d, 6 * guns.rivet[4])
  const victim = addFoe(g, 'bull', 220, 229)
  hooks.hit(g, b, addFoe(g, 'wasp', 220, 94), api)
  assert.ok(victim.hp < victim.max)
})

test('Thorn Crown cuts nearby threats, swats shots and makes spring recovery slower', () => {
  const { g, p, play } = lab(['thorn'])
  g.m.bat = true
  play({ kick: true, angle: 0 })
  const e = addFoe(g, 'wasp', p.x + 46, p.y)
  api.shot(g, e.x, e.y, Math.PI, 170)
  hooks.after(g, p, {}, api)
  assert.ok(e.hp < e.max)
  assert.ok(g.enemy[0].remove)
  for (let i = 0; i < 155; i++) play({})
  assert.equal(p.springs, 1)
  for (let i = 0; i < 44; i++) play({})
  assert.equal(p.springs, 2)
})

test('Pitch Pipe trades foot speed for a trail, Steam heel detonates all overlapping patches once', () => {
  const { g, p, play } = lab(['tar'])
  const normal = lab([])
  for (let i = 0; i < 40; i++) {
    play({ move: 1 })
    normal.play({ move: 1 })
  }
  assert.ok(p.x < normal.p.x)
  const patches = g.oddityRigs[0].trail
  assert.ok(patches.length >= 3)
  g.cargo = { boot: 1 }
  const e = addFoe(g, 'bull', patches[1].x, 234, true)
  play({ jump: true, hold: true })
  assert.equal(patches.length, 0)
  assert.equal(e.max - e.hp, 58)
})

test('Co-op world drawing is read-only and stage setup clears transient state without losing ownership', () => {
  const items = Object.keys(oddities)
  const { g, play } = lab(items, ['heart', 'boiler'])
  g.scrap = 10
  addFoe(g, 'bull', 285, 220, true)
  for (let i = 0; i < 130; i++) {
    play(
      { fire: i % 12 > 0, jump: i === 23, hold: true, move: 1 },
      { fire: true, kick: i === 4, angle: 0 },
    )
    const before = JSON.stringify(g.oddityRigs)
    drawOddities(
      {
        fillRect(...args) {
          assert.ok(args.every(Number.isFinite))
        },
      },
      g,
    )
    assert.equal(JSON.stringify(g.oddityRigs), before)
  }
  assert.equal(g.oddityRigs.length, 2)
  stage(g, { scene: 0, job: 'vault', mod: null })
  assert.deepEqual(g.oddityRigs, [])
  assert.deepEqual(g.oddities, items)
})

test('The starting rivet can hit one machine on both passes through the scrolling playfield', () => {
  const { g, p, play } = lab(['turntable'])
  const lock = addFoe(g, 'lock', 180, p.y)
  lock.hp = lock.max = 500
  play({ fire: true, angle: 0 })
  for (let i = 0; i < 70; i++) play({})
  assert.equal(p.shots, 1)
  assert.equal(lock.max - lock.hp, 2 * guns.rivet[4])
  assert.equal(g.shots.length, 0)
})

test('Time Spool respects personal shots and holds a full release until projectile slots free up', () => {
  const { g, p } = lab(['bobbin'])
  for (const flag of [
    { echoOf: 1 },
    { reply: true },
    { heavy: true },
    { piercing: true },
    { echoOf: 0 },
  ]) {
    api.shot(g, p.x + 10, p.y, Math.PI, 177)
    Object.assign(g.enemy.at(-1), flag)
  }
  hooks.tick(g, p, { fire: true }, api)
  assert.deepEqual(
    g.enemy.map((b) => !!b.remove),
    [false, false, false, false, true],
  )
  g.shots = Array(165).fill({})
  hooks.tick(g, p, {}, api)
  assert.equal(g.oddityRigs[0].load, 1)
  g.shots.pop()
  hooks.tick(g, p, {}, api)
  assert.equal(g.shots.at(-1).source, 'bobbin')
  assert.equal(g.oddityRigs[0].load, 0)
})

test('Old saves with no item list leave pilots, inputs, projectiles and random streams unchanged', () => {
  const { g, p } = lab(undefined)
  delete g.oddityRigs
  const e = addFoe(g, 'bull', 200, 230)
  const b = { p, x: 520, y: 230, vx: 400, vy: 0, main: true, d: 24, r: 2, through: 0 }
  const u = { ...blank(), fire: true, move: 1 }
  const info = { a: 0, cd: 0.22 }
  g.scrap = 50
  const before = structuredClone({ g, b, u, info })
  hooks.tick(g, p, u, api)
  hooks.jump(g, p, api)
  hooks.fire(g, p, info, api)
  hooks.shot(g, p, b, api)
  hooks.hit(g, b, e, api)
  hooks.kill(g, p, e, 'shot', api)
  hooks.after(g, p, u, api)
  assert.equal(wrapShot(g, b, 0, 512, 244, api), false)
  drawOddities(null, g)
  assert.deepEqual({ g, b, u, info }, before)
})
