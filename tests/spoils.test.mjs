import test from 'node:test'
import assert from 'node:assert/strict'
import { start, fit, addFoe } from '../run.js'
import { fresh, blank } from '../catalog.js'
import { api, step } from '../sim.js'
import { spoilsHooks as S } from '../spoils.js'
function setup(id, n = 1) {
  const g = start(1867, Array(n).fill('rivet'), fresh())
  fit(g, 'tr_' + id)
  for (const k of ['gates', 'drops', 'traps', 'tiles', 'foes', 'track']) g[k] = []
  g.left = 8
  g.right = 504
  S.stage(g)
  const p = g.players[0],
    s = p.spoils
  const move = (n = 1) => {
    for (let i = 0; i < n; i++) S.tick(g, p, blank(), api)
  }
  return { g, p, s, move }
}
test('Black pearl catches one nearby bullet and returns three pearls with no immediate repeat', () => {
  const { g, s, move } = setup('pearl')
  g.enemy = [
    { x: 94, y: 230 },
    { x: 110, y: 223 },
  ]
  move(2)
  assert.ok(g.enemy[0].remove)
  assert.ok(!g.enemy[1].remove)
  assert.equal(s.pearls.length, 1)
  move(36)
  assert.equal(g.shots.filter((q) => q.source === 'pearl').length, 3)
  assert.ok(!g.enemy[1].remove)
})
test('Riptide requires impact and passes through each low machine once', () => {
  const { g, p, s, move } = setup('tide')
  S.land(g, p, 110, api)
  assert.equal(s.waves.length, 0)
  S.land(g, p, 230, api)
  assert.equal(s.waves.length, 2)
  const bull = addFoe(g, 'bull', 165, 231),
    other = addFoe(g, 'bull', 275, 231),
    bee = addFoe(g, 'wasp', 207, 103)
  move(42)
  for (const e of [bull, other]) assert.equal(e.max - e.hp, 68)
  assert.equal(bee.hp, bee.max)
})
test('Royal jelly grows only on kill five and another pilot can collect it', () => {
  const { g, p, s, move } = setup('honey', 2)
  const item = { x: 151, y: 231 }
  for (let i = 0; i < 4; i++) S.kill(g, p, item)
  assert.equal(s.honey.length, 0)
  S.kill(g, p, item)
  assert.equal(s.honey.length, 1)
  const other = g.players[1]
  other.x = item.x
  other.hp = 4
  move(22)
  assert.equal(other.hp, 5)
  assert.equal(s.honey.length, 0)
})
test('Stinger nest arms once for a volley and hatches two hunters after the target dies', () => {
  const { g, p, s, move } = setup('sting')
  const e = addFoe(g, 'bull', 157, 231)
  for (let i = 0; i < 5; i++) S.hit(g, { p }, e, api)
  assert.equal(s.stings.length, 1)
  e.hp = 0
  move(33)
  assert.equal(g.shots.filter((b) => b.smart && b.source === 'sting').length, 2)
})
test('Foresight spends once per pilot per stage and never sends the pilot behind the camera', () => {
  const { g, p } = setup('fate', 2)
  S.jump(g, p, api)
  p.x = 377
  g.left = 155
  assert.equal(S.hurt(g, p, 477, api), true)
  assert.equal(p.x, 155)
  assert.equal(p.hp, p.max)
  assert.equal(S.hurt(g, p, 477, api), false)
  assert.equal(S.hurt(g, g.players[1], 477, api), true)
  S.stage(g)
  assert.equal(S.hurt(g, p, 477, api), true)
})
test('Night chart links two separate takeoffs and handles a vertical pair safely', () => {
  const { g, p, s } = setup('sky')
  const e = addFoe(g, 'bull', 146, 231)
  S.jump(g, p, api)
  p.x = 235
  S.jump(g, p, api)
  assert.equal(s.beams.length, 1)
  assert.equal(s.star, null)
  S.after(g, p, blank(), api)
  assert.equal(e.hp, e.max - 34)
  S.jump(g, p, api)
  S.jump(g, p, api)
  for (let i = 0; i < 170; i++) S.after(g, p, blank(), api)
  assert.equal(s.beams.length, 0)
  assert.ok(Number.isFinite(e.hp))
})
test('Tunnel bore draws real dash geometry for one second and takes no extra charge', () => {
  const { g, p, s } = setup('drill')
  S.tick(g, p, blank(), api)
  p.x = 220
  p.dash = 0.1
  S.after(g, p, blank(), api)
  p.dash = 0
  const e = addFoe(g, 'bull', 150, 231)
  for (let i = 0; i < 21; i++) S.after(g, p, blank(), api)
  assert.equal(e.hp, e.max - 28)
  assert.equal(p.springs, 2)
  for (let i = 0; i < 45; i++) S.after(g, p, blank(), api)
  assert.equal(s.trails.length, 0)
})
test('Gem cutter only counts actual triggers and the crystal can bounce and pierce', () => {
  const { g, p } = setup('ore')
  for (let i = 0; i < 3; i++) {
    S.fire(g, p, { a: 0, echo: false }, api)
    S.fire(g, p, { a: 0, echo: true }, api)
  }
  assert.equal(g.shots.length, 0)
  S.fire(g, p, { a: 0, echo: false }, api)
  assert.equal(g.shots.length, 1)
  assert.equal(g.shots[0].banks, 2)
  assert.equal(g.shots[0].through, 2)
})
test('A real kick activates the drill trail and an incoming round triggers an unused star', () => {
  const { g, p, s } = setup('drill')
  fit(g, 'tr_fate')
  const victim = addFoe(g, 'wasp', 151, 213)
  api.damage(g, victim, 22, p)
  step(g, [{ ...blank(), kick: true }])
  assert.equal(s.trails.length, 1)
  assert.equal(p.springs, 1)
  assert.equal(s.spent, undefined)
  for (let i = 0; i < 20; i++) step(g, [blank()])
  g.enemy.push({ x: p.x, y: p.y, vx: 0, vy: 0, t: 0, r: 5 })
  step(g, [blank()])
  assert.ok(s.spent)
  assert.equal(p.hp, p.max)
})
