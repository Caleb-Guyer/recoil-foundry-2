import test from 'node:test'
import assert from 'node:assert/strict'
import { start, addFoe, claim, stage } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { api, step } from '../sim.js'
import { trophies, trophyHooks as h, drawTrophy } from '../trophies.js'

const fireInfo = { a: 0, d: 31, n: 2, k: 200, v: 510, spread: 0.07, echo: false }
function range(id) {
  const g = start(83, ['rivet'], fresh())
  Object.assign(g, {
    left: 8,
    right: 504,
    foes: [],
    traps: [],
    tiles: [],
    track: [],
    drops: [],
    gates: [],
    gaps: [],
  })
  if (id) g.m[id] = true
  const p = g.players[0]
  const foe = (x = 145, y = 234) => {
    const e = addFoe(g, 'hound', x, y)
    e.hp = 500
    return e
  }
  const fire = () => h.fire(g, p, { ...fireInfo }, api)
  const advance = (u = {}, n = 1) => {
    for (let i = 0; i < n; i++) step(g, [{ ...blank(), ...u }])
  }
  return { g, p, foe, advance, fire }
}
test('A pair per boss with a single claim, short text and fourteen distinct icons', () => {
  const keys = Object.keys(trophies)
  assert.equal(keys.length, 14)
  const icons = new Set()
  for (const boss of ['twins', 'baron', 'marshal', 'queen', 'digger', 'kraken', 'oracle']) {
    const { g } = range()
    g.job = boss
    const ids = keys.filter((id) => trophies[id][3] === boss)
    assert.equal(ids.length, 2)
    for (const id of ids) {
      const [name, desc, type, , need, tip] = trophies[id]
      assert.equal(type, 'trophy')
      assert.ok(!need && name.length <= 16 && desc.length <= 39 && tip.length <= 44)
      const dots = []
      drawTrophy(
        {
          fillRect(...args) {
            dots.push(args)
          },
        },
        id,
        12,
        12,
        0,
      )
      assert.ok(dots.length)
      assert.ok(dots.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= 24 && y + h <= 24))
      icons.add(JSON.stringify(dots))
    }
    g.prize = ids
    claim(g, 0)
    claim(g, 1)
    assert.ok(g.m[ids[0]] && !g.m[ids[1]])
  }
  assert.equal(icons.size, 14)
})
test('Empty loadout leaves fire and movement unchanged', () => {
  const { g, p, foe } = range()
  const e = foe()
  const info = { ...fireInfo }
  h.jump(g, p, api)
  h.tick(g, p, { hold: true, drop: true }, api)
  h.fire(g, p, info, api)
  h.after(g, p, {}, api)
  h.land(g, p, 180, api)
  assert.equal(g.tiles.length + g.shots.length, 0)
  assert.deepEqual(info, fireInfo)
  assert.equal(e.hp, 500)
  assert.equal(p.vx + p.vy, 0)
})
test('Departures from builds before trophies can resume and land', () => {
  const { p, advance } = range()
  delete p.tr
  advance({ jump: true, hold: true })
  advance({ hold: true }, 130)
  assert.ok(p.ground && p.tr.armed)
})
test('Bomb bay needs a new takeoff between passes', () => {
  const { g, p, advance } = range('tr_bay')
  advance({ jump: true, hold: true })
  advance({ drop: true, hold: true })
  assert.ok(p.tr.plane)
  assert.equal(g.shots.length, 1)
  assert.equal(g.shots[0].source, 'trophy')
  for (let j = 0; j < 90; j++) h.tick(g, p, { drop: true }, api)
  assert.ok(!p.tr.plane)
  h.land(g, p, 80, api)
  h.tick(g, p, { drop: true }, api)
  assert.ok(p.tr.plane)
})
test('Sky rails let the player ascend through them, fire once on landing and drop through', () => {
  const { g, p, advance } = range('tr_rails')
  advance({ jump: true, hold: true })
  advance({ hold: true }, 15)
  const y = p.y
  advance({ hold: true, fire: true, angle: 0 })
  const rail = g.tiles.find((t) => t.sky)
  assert.ok(rail && rail.y > y + 10 && p.y < y)
  for (let j = 0; j < 100 && !p.ground; j++) advance({ hold: true })
  assert.equal(p.stand, rail)
  assert.equal(g.shots.filter((b) => b.source === 'trophy').length, 2)
  advance({}, 270)
  assert.equal(p.stand, rail, 'A rail never evaporates underfoot')
  advance({ down: true, drop: true })
  advance({}, 40)
  assert.ok(p.y > rail.y)
  assert.ok(!g.tiles.includes(rail))
})
test('Deadeye stores multiple flyovers and cannot repeatedly mark a stationary target', () => {
  const { g, p, foe, fire } = range('tr_eye')
  const one = foe(),
    two = foe(220)
  p.ground = false
  p.y = 129
  for (const q of [one, two]) {
    p.x = q.x
    h.after(g, p, {}, api)
  }
  assert.equal(p.tr.marks.length, 2)
  fire()
  assert.ok(one.hp < 400 && two.hp < 400)
  h.after(g, p, {}, api)
  assert.equal(p.tr.marks.length, 0)
  h.land(g, p, 165, api)
  h.after(g, p, {}, api)
  assert.equal(p.tr.marks.length, 1)
})
test('Gold splits a coin into a fan. Waiting for silver reflects nearby fire', () => {
  const { g, p, fire } = range('tr_coin')
  h.jump(g, p, api)
  for (let j = 0; j < 14; j++) h.tick(g, p, {}, api)
  fire()
  fire()
  assert.equal(g.shots.length, 7)
  assert.ok(g.shots.every((b) => !b.main && b.smart))
  h.jump(g, p, api)
  for (let j = 0; j < 40; j++) h.tick(g, p, {}, api)
  const bullet = { x: p.tr.coin.x, y: p.tr.coin.y, vx: 104, vy: 0, r: 4 }
  g.enemy.push(bullet)
  fire()
  assert.ok(bullet.remove)
  assert.equal(g.shots.length, 8)
  assert.ok(g.shots.at(-1).vx < 0)
})
test('A taut saw cuts through a target and shots. A stopped saw falls idle', () => {
  const { g, p, foe } = range('tr_saw')
  const q = foe()
  const shot = { x: q.x, y: q.y, r: 4 }
  g.enemy.push(shot)
  h.after(g, p, {}, api)
  p.x += 126
  h.after(g, p, {}, api)
  assert.ok(shot.remove && q.hp < 500)
  const hp = q.hp
  for (let i = 0; i < 40; i++) h.after(g, p, {}, api)
  g.clock = 0.4
  h.after(g, p, {}, api)
  assert.equal(q.hp, hp)
  assert.equal(p.tr.path.length, 29)
})
test('A mirrored gunner inverts horizontal aim and a full crossing has one laser pulse', () => {
  const { g, p, foe, fire } = range('tr_twin')
  const q = foe()
  h.after(g, p, {}, api)
  fire()
  assert.ok(g.shots.every((b) => b.x === g.left + g.right - p.x && b.vx < 0))
  assert.equal(g.shots.length, 2)
  p.x = 262
  h.after(g, p, {}, api)
  assert.equal(q.hp, 428)
  p.x = 252
  h.after(g, p, {}, api)
  assert.equal(q.hp, 428)
  stage(g, { scene: 0, job: 'locks', mod: 'normal' })
  assert.ok(g.m.tr_twin && !p.tr.side)
})
