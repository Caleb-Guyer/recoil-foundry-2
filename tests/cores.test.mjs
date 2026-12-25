import test from 'node:test'
import assert from 'node:assert/strict'
import { coreHooks, cores, coreParts, drawCore } from '../cores.js'
import { start, stage, addFoe } from '../run.js'
import { api, step } from '../sim.js'
import { fresh, blank } from '../catalog.js'

const families = Object.keys(cores)
const hostile = (x, y) => ({ x, y, vx: -123, vy: 0, r: 4, t: 0 })
const weapon = { a: 0, d: 19, n: 1, v: 430, echo: false }
function setup(core, second, ...parts) {
  const g = start(4321, ['rivet'], fresh(), false, true, {
    cores: [core],
    seconds: [second],
    rule: second ? 3 : 0,
  })
  g.left = 8
  g.right = 504
  for (let field of ['foes', 'enemy', 'tiles', 'track', 'drops', 'traps', 'gates']) g[field] = []
  for (let part of parts) g.m['cr_' + part] = 1
  const p = g.players[0]
  p.x = 126
  const tick = (special = false, u = {}) => {
    g.clock += api.dt
    coreHooks.tick(g, p, { special, ...u }, api)
  }
  const frame = (n) => {
    for (let i = 0; i < n; i++) tick()
  }
  return { g, p, tick, frame }
}
test('Each core has three immediate options and four reachable branches', () => {
  assert.equal(families.length, 6)
  assert.equal(Object.keys(coreParts).length, 42)
  for (const id of families) {
    const choices = Object.entries(coreParts).filter(([, part]) => part[3] === id)
    const roots = choices.filter(([, part]) => part[4] === null).map(([id]) => id)
    assert.equal(choices.length, 7)
    assert.equal(roots.length, 3)
    for (const [key, [title, text, group, family, needs]] of [[id, cores[id]], ...choices]) {
      assert.match(key, /^cr_/)
      assert.ok(title.length <= 16 && text.length <= 39)
      assert.equal(group, 'core')
      assert.equal(id, family)
      assert.ok(!needs || roots.includes(needs))
    }
  }
})
test('Solo and every ordered core pair activate once per shared cooldown', () => {
  for (let first of families)
    for (let second of [undefined, ...families]) {
      if (first === second) continue
      const { p, g, tick, frame } = setup(first, second)
      const slower = Math.max(setup(first).p.coreMax, second ? setup(second).p.coreMax : 0)
      tick(true)
      assert.equal(g.casts, 1)
      assert.equal(p.coreCD, slower)
      assert.ok(p.coreState.life > 0)
      if (second) assert.ok(p.secondState.life > 0)
      tick(true)
      assert.equal(g.casts, 1)
      frame(Math.round(slower * 60) - 2)
      assert.ok(p.coreCD > 0)
      tick(true)
      assert.equal(g.casts, 2)
      assert.equal(p.springs, 2)
      assert.doesNotThrow(() => JSON.stringify(g))
      stage(g, { job: 'locks', mod: 'normal', scene: 1 })
      assert.equal(p.coreCD, 0)
      assert.equal(g.casts, 0)
      assert.equal(p.coreState.life, 0)
      if (second) assert.equal(p.secondState.life, 0)
    }
})
test('Barnstorm takes off on a buffered press, climbs, and can bomb again on landing', () => {
  const { p, g } = setup('cr_wing', null, 'carpet', 'skids', 'skip', 'burner', 'flare')
  g.freeze = api.dt
  step(g, [{ ...blank(), special: true }])
  assert.equal(g.casts, 0)
  step(g, [blank()])
  assert.equal(g.casts, 1)
  assert.equal(p.coreState.fire.length, 2)
  assert.ok(p.vy < -250 && !p.ground)
  for (let i = 0; i < 48; i++) step(g, [{ ...blank(), hold: true }])
  assert.ok(p.y < 80)
  assert.ok(p.coreState.fire.length > 0 && p.coreState.flares.length > 0)
  p.y = 233
  p.vy = 235
  step(g, [blank()])
  assert.ok(p.ground && p.coreState.skip > 0)
  const life = p.coreState.life
  step(g, [{ ...blank(), jump: true, hold: true }])
  assert.ok(p.coreState.life > life + 0.9)
  assert.equal(p.coreState.skip, 0)
})
test('Riposte reads the blade arc, reflects one shot, and rewards every third attack', () => {
  const { p, g, tick, frame } = setup('cr_saber', null, 'combo', 'wake', 'duel', 'return', 'storm')
  const front = addFoe(g, 'bull', 151, 234),
    back = addFoe(g, 'bull', 93, 234)
  g.enemy.push(hostile(159, 234), hostile(90, 234))
  tick(true)
  assert.ok(front.hp < front.max && back.hp === back.max)
  assert.ok(g.enemy[0].remove && !g.enemy[1].remove)
  assert.equal(g.shots.filter((b) => b.boomer).length, 2)
  frame(12)
  coreHooks.fire(g, p, weapon, api)
  frame(12)
  coreHooks.fire(g, p, weapon, api)
  assert.ok(p.coreState.spin)
  assert.ok(back.hp < back.max)
  assert.ok(g.enemy[1].remove)
})
test('Gunner links shots, moves to its pilot, and spends only three armor plates', () => {
  const { p, g, tick, frame } = setup(
    'cr_turret',
    null,
    'blind',
    'scrap',
    'tread',
    'mortar',
    'battery',
    'grid',
    'ram',
  )
  addFoe(g, 'bull', 202, 234)
  for (let i = 0; i < 4; i++) g.enemy.push(hostile(101, 230))
  tick(true)
  assert.equal(g.enemy.filter((b) => b.remove).length, 3)
  assert.equal(g.scrap, 3)
  assert.equal(g.shots.length, 1)
  coreHooks.fire(g, p, weapon, api)
  frame(8)
  assert.equal(g.shots.length, 2)
  const x = p.coreState.x
  p.x += 100
  frame(26)
  assert.ok(p.coreState.x > x + 45)
  assert.equal(p.coreState.shells.length, 1)
})
test('Rewind restores a safe pose and wound while replaying shots in both directions', () => {
  const { p, g, tick, frame } = setup(
    'cr_echo',
    null,
    'patch',
    'reverse',
    'print',
    'final',
    'phase',
    'debt',
    'splice',
  )
  for (let i = 0; i < 90; i++) {
    tick()
    p.x = 75 + i
    if (i === 0 || i === 89) coreHooks.fire(g, p, weapon, api)
    coreHooks.after(g, p, {}, api)
  }
  p.hp -= 2
  p.springs = 0
  g.scrap = 16
  g.enemy.push(hostile(141, 234))
  tick(true)
  assert.equal(p.x, 75)
  assert.equal(p.hp, p.max - 1)
  assert.equal(p.springs, 0)
  assert.equal(g.scrap, 16)
  assert.equal(p.coreState.ghosts[1].x, 164)
  assert.equal(g.shots.length, 4)
  assert.equal(g.shots.filter((b) => b.main).length, 0)
  assert.equal(g.enemy[0].x + g.enemy[0].vx * api.dt, 141)
  frame(89)
  assert.equal(g.shots.length, 20)
  frame(1)
  assert.equal(p.coreState.ghosts.length, 0)
})
test('Rewind clears a dive, keeps real platforms and gives room above a newly clamped gap', () => {
  const { g, p, tick } = setup('cr_echo')
  g.tiles = [{ x: 100, y: 158, w: 50 }]
  p.y = 148
  coreHooks.after(g, p, {}, api)
  p.x = 162
  p.y = 225
  p.ground = false
  p.slam = true
  p.drop = 0.09
  tick(true)
  assert.equal(p.stand, g.tiles[0])
  assert.ok(p.ground && !p.slam && !p.drop)
  coreHooks.stage(g)
  p.y = 234
  p.stand = null
  coreHooks.after(g, p, {}, api)
  g.left = 171
  g.gaps = [{ x: 148, w: 156 }]
  tick(true)
  assert.ok(p.x >= 171 && p.y <= 176 && p.vy < 0 && !p.ground)
  assert.equal(p.stand, null)
})
test('A Rewind tape preserves a real shotgun spread without recursive primary hits', () => {
  const { p, g } = setup('cr_echo')
  p.gun = 'scatter'
  step(g, [{ ...blank(), fire: true, angle: 0 }])
  const rounds = g.shots.map((b) => [b.vx, b.vy])
  assert.equal(rounds.length, 5)
  for (let i = 1; i < 90; i++) step(g, [blank()])
  g.shots.length = 0
  step(g, [{ ...blank(), special: true }])
  assert.equal(g.shots.length, 5)
  for (const [j, b] of g.shots.entries()) {
    assert.equal(b.kind, 'scatter')
    assert.ok(!b.main)
    assert.ok(Math.hypot(b.vx - rounds[j][0], b.vy - rounds[j][1]) < 1e-6)
  }
  assert.doesNotThrow(() => JSON.stringify(p))
})
test('Salvager raises two plus recent kills, converts crew kills, and caps at six', () => {
  const { p, g, tick, frame } = setup(
    'cr_pack',
    null,
    'brood',
    'queen',
    'junk',
    'dive',
    'hive',
    'screen',
    'stars',
  )
  for (let j = 0; j < 2; j++) api.damage(g, addFoe(g, 'wasp', 120, 214), 200, p, 'shot')
  const scrap = g.scrap
  tick(true)
  assert.equal(p.coreState.helpers.length, 4)
  const d = p.coreState.helpers[0]
  g.enemy.push(hostile(d.x, d.y))
  for (let j = 0; j < 4; j++) api.damage(g, addFoe(g, 'wasp', 125, 214), 200, p, 'cr_pack')
  assert.equal(p.coreState.helpers.length, 6)
  assert.equal(g.scrap, scrap + 12)
  const target = addFoe(g, 'bull', 212, 215)
  target.hp = 5000
  target.mark = 2
  frame(46)
  assert.ok(g.enemy[0].remove)
  assert.ok(g.shots.some((b) => b.smart))
  assert.equal(p.coreState.seeds.length, 1)
  assert.ok(target.hp < 5000)
  frame(320)
  assert.equal(p.coreState.helpers.length, 0)
})
test('Gravity well eats rounds, drags enemies, leaves bosses in place, and releases a capped nova', () => {
  const { p, g, tick, frame } = setup('cr_void', null, 'frost', 'halo', 'nova', 'disk')
  const target = addFoe(g, 'bull', 177, 219)
  const other = addFoe(g, 'hound', 229, 224)
  const boss = addFoe(g, 'baron', 255, 210)
  g.enemy.push(hostile(177, 219))
  tick(true)
  assert.equal(p.coreState.orbs, 1)
  assert.ok(g.enemy[0].remove)
  assert.ok(other.x < 229 && other.ice > 0)
  assert.equal(boss.x, 255)
  for (let i = 0; i < 10; i++) coreHooks.hit(g, { p }, target, api)
  assert.equal(p.coreState.orbs, 6)
  frame(151)
  assert.equal(g.shots.filter((b) => b.smart).length, 6)
})
test('Fully upgraded core artwork uses finite coordinates and leaves simulation untouched', () => {
  const pixels = (...coords) => assert.ok(coords.every(Number.isFinite))
  const c = {
    save() {},
    restore() {},
    beginPath() {},
    rect: pixels,
    clip() {},
    fillRect: pixels,
    translate: pixels,
    scale: pixels,
    rotate: pixels,
  }
  for (let id of families) {
    const { p, g, tick } = setup(id)
    for (let key of Object.keys(coreParts)) g.m[key] = 1
    addFoe(g, 'bull', 180, 233)
    tick(true)
    const before = JSON.stringify(p)
    drawCore(c, id, 40, 40, 1)
    coreHooks.draw(c, g, g.clock)
    assert.equal(JSON.stringify(p), before)
  }
})
