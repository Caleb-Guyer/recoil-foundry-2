import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, mods } from '../catalog.js'
import { addFoe, stage, start, fit } from '../run.js'
import { api, step } from '../sim.js'
import {
  heirlooms,
  spoilsFor,
  setupHeirlooms,
  tickHeirlooms,
  drawHeirlooms,
  heirloomIcon,
  heirloomHooks as h,
  useWing,
} from '../heirlooms.js'

function arena(loot, mutations = ['plain']) {
  const g = start(
    140829,
    mutations.map(() => 'rivet'),
    fresh(),
    false,
    false,
    { mutations },
  )
  g.heirlooms = [...loot]
  stage(g, { job: 'locks', scene: 0, mod: 'normal' })
  g.foes = []
  g.drops = []
  g.tiles = []
  g.gates = []
  const [p, q] = g.players
  const s = g.treasury?.seats[0]
  function play(u = {}, v = {}) {
    step(g, [
      { ...blank(), ...u },
      { ...blank(), ...v },
    ])
  }
  function tick(n = 1) {
    for (let i = 0; i < n; i++) {
      g.clock += api.dt
      tickHeirlooms(g, api)
    }
  }
  return { g, p, q, s, play, tick }
}

test('Each siding offers two exclusive, identifiable relics outside the normal part pool', () => {
  const ids = Object.values(spoilsFor).flat()
  assert.equal(new Set(ids).size, 6)
  assert.deepEqual(Object.keys(heirlooms).sort(), ids.sort())
  const art = new Set()
  for (const id of ids) {
    assert.equal(mods[id], undefined)
    const [title, a, b] = heirlooms[id]
    assert.ok(title.length <= 17 && a.length <= 38 && b.length <= 38, id)
    const pixels = []
    const c = {
      fillRect(x, y, w, h) {
        assert.ok(x >= 0 && y >= 0 && x + w <= 23 && y + h <= 23)
        pixels.push([this.fillStyle, x, y, w, h])
      },
    }
    heirloomIcon(c, id, 11, 11, 0.29)
    assert.ok(pixels.length > 95)
    art.add(JSON.stringify(pixels))
  }
  assert.equal(art.size, 6)
})

test('Moth Mantle respects Spring Steel, grants one wing leap, then needs a landing', () => {
  const { g, p, s, play } = arena(['mantle'])
  fit(g, 'skip')
  g.cargo = { moth: 2 }
  play({ jump: true, hold: true, fire: true, angle: Math.PI / 2 })
  assert.equal(s.wing, 'ready')
  play({ jump: true, hold: true })
  assert.equal(s.wing, 'ready')
  assert.equal(p.airJump, 1)
  play({ jump: true, hold: true })
  assert.equal(s.wing, 'spent')
  assert.equal(p.airJump, 2)
  assert.equal(g.shots.filter((o) => o.source === 'needleFan').length, 7)
  h.fire(g, p, { a: Math.PI / 2 })
  assert.equal(useWing(g, p), false)
  play({ jump: true, hold: true })
  assert.equal(p.airJump, 2)
  for (let i = 0; i < 200 && !p.ground; i++) play()
  assert.ok(p.ground)
  assert.equal(s.wing, 'folded')
  assert.equal(p.springs, 2)
})

test('Paid kicks set Silver Shears. A trigger closes the blades once per target and reflected blades leave crossfire', () => {
  const { g, p, s, play, tick } = arena(['shears'], ['echo'])
  p.springs = 0
  play({ kick: true, angle: 0 })
  assert.equal(s.cut, undefined)
  play()
  p.springs = 1
  play({ kick: true, angle: 0 })
  assert.equal(p.springs, 0)
  assert.ok(s.cut)
  const e = addFoe(g, 'bull', 256, s.cut.y)
  const far = addFoe(g, 'bull', 256, s.cut.y - 90)
  const hp = e.hp
  fit(g, 'ice')
  tick(12)
  assert.equal(e.hp, hp)
  h.fire(g, p, { a: 0 })
  tick(32)
  assert.equal(e.hp, hp - 78)
  assert.ok(e.ice > 0)
  assert.equal(far.hp, far.max)
  assert.equal(s.cut, null)
  assert.equal(g.shots.filter((o) => o.source === 'crosscut').length, 2)
})

test('Molten Clapper waits for a hold, burns a whole row and aims at a singularity', () => {
  const { g, p, s, tick } = arena(['clapper'], ['heart'])
  for (let i = 0; i < 12; i++) h.after(g, p, { fire: true }, api)
  h.after(g, p, {}, api)
  assert.equal(s.hammer, undefined)
  const one = addFoe(g, 'bull', 140, p.y),
    two = addFoe(g, 'bull', 252, p.y)
  p.angle = -Math.PI / 2
  p.graft.hole = { x: 180, y: p.y }
  for (let i = 0; i < 62; i++) h.after(g, p, { fire: true }, api)
  p.graft.hole = null
  h.after(g, p, {}, api)
  assert.equal(s.hammer.power, 1)
  assert.equal(s.hammer.dir, 0)
  tick(38)
  for (const e of [one, two]) {
    assert.equal(e.hp, e.max - 85)
    assert.ok(e.burn > 1)
    assert.equal(e.litBy, p)
  }
})

test('Overclock hurls a full hammer at lockout without holding onto an extra charge', () => {
  const { g, p, s } = arena(['clapper'], ['boiler'])
  h.after(g, p, { fire: true }, api)
  p.graft.lock = 1
  h.after(g, p, { fire: true }, api)
  assert.equal(s.hammer.power, 1)
  const current = s.hammer
  h.after(g, p, {}, api)
  assert.equal(s.hammer, current)
  assert.equal(s.heat, 0)
})

test('Choir Bell needs a real cast. A partner can split shots, but echoes cannot split again', () => {
  const { g, p, q, s, play, tick } = arena(['choir'], ['plain', 'plain'])
  play({ special: true })
  const b = s.bell
  assert.ok(b)
  assert.equal(b.strike, 0)
  play()
  play({ special: true })
  assert.equal(s.bell, b)
  const origin = api.round(g, q, b.x + b.r, b.y, 0, 428, 57, 'spark', {
    main: true,
    through: 2,
    banks: 1,
    smart: true,
    hits: [18],
    volley: {},
  })
  tick()
  const twin = g.shots.find((v) => v.source === 'chorus')
  assert.ok(twin)
  assert.equal(twin.p, q)
  assert.notEqual(twin.hits, origin.hits)
  assert.deepEqual(twin.hits, [18])
  assert.equal(twin.banks, 1)
  assert.equal(twin.through, 2)
  assert.ok(twin.smart && !twin.main)
  tick(106)
  assert.equal(b.strike, 2)
  tick(42)
  assert.equal(s.bell, null)
  assert.equal(g.shots.filter((v) => v.source === 'chorus').length, 1)
})

test('King’s Knuckle banks one coin per volley. A Scrap King punch returns through the crowd', () => {
  const { g, p, s, tick } = arena(['fist'], ['scrap'])
  const e = addFoe(g, 'bull', 155, p.y)
  e.max = e.hp = 400
  g.cargo = { coin: 2 }
  const shot = { p, volley: {} }
  for (let i = 0; i < 9; i++) h.hit(g, shot, e)
  assert.equal(s.coins, 1)
  for (let i = 0; i < 8; i++) h.hit(g, { p, volley: {} }, e)
  assert.equal(s.coins, 5)
  h.kick(g, p, api)
  assert.equal(s.coins, 0)
  tick(53)
  assert.equal(e.hp, 400 - 92)
  assert.ok(s.fist.back)
  assert.equal(g.shots.filter((o) => o.source === 'dividend').length, 3)
  tick(52)
  assert.equal(e.hp, 400 - 92 - 64)
  assert.equal(s.fist, null)
})

test('Prism Crown shares pickups, caps crystals, and drops from sustained boss fire', () => {
  const { g, p, q, tick } = arena(['crown'], ['plain', 'plain'])
  q.x = 320
  g.cargo = { prism: 2 }
  for (let i = 0; i < 10; i++) h.kill(g, p, { x: q.x, y: q.y })
  assert.equal(g.treasury.gems.length, 6)
  tick(24)
  assert.equal(g.treasury.gems.length, 0)
  const rain = g.shots.filter((o) => o.source === 'prismRain')
  assert.equal(rain.length, 30)
  assert.ok(rain.every((b) => b.p === q && !b.main && b.smart))
  const e = addFoe(g, 'baron', 208, 117)
  for (let i = 0; i < 6; i++) h.hit(g, { p, volley: {} }, e)
  assert.equal(g.treasury.gems.length, 1)
  tick(248)
  assert.equal(g.treasury.gems.length, 0)
})
test('Relics survive the next leg, discard transient state and never mutate the game in draw', () => {
  const { g, p, play } = arena(['mantle', 'choir', 'crown'], ['arsenal', 'wraith'])
  play({ jump: true, hold: true, fire: true, angle: Math.PI / 2, special: true })
  h.kill(g, p, { x: 177, y: 108 })
  const before = JSON.stringify(g)
  drawHeirlooms({ fillRect() {} }, g, 1.5)
  assert.equal(JSON.stringify(g), before)
  stage(g, { job: 'heist', scene: 2, mod: 'normal' })
  assert.deepEqual(g.heirlooms, ['mantle', 'choir', 'crown'])
  assert.equal(g.treasury.seats[0].bell, undefined)
  assert.equal(g.treasury.seats[0].wing, 'folded')
  assert.equal(g.treasury.gems.length, 0)
  g.heirlooms = []
  setupHeirlooms(g)
  assert.equal(g.treasury, null)
  assert.equal(useWing(g, p), false)
})
