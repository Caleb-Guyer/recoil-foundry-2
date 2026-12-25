import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, midbosses } from '../catalog.js'
import { addFoe, stage, start } from '../run.js'
import { api, damage, step, validMark } from '../sim.js'
import { setupForeman, stepForeman } from '../foreman.js'
import { outsideDamage } from '../outsiders.js'

function room(kind, n = 1) {
  const g = start(184, Array(n).fill('rivet'), fresh())
  Object.assign(g, { contract: 'untouched', foes: [], gates: [], drops: [], tiles: [], traps: [] })
  const e = addFoe(g, 'gunner', 291)
  g.foremanId = setupForeman(g, kind).uid
  const [p, q] = g.players
  p.x = 120
  p.y = 234
  const tick = (frames = 1) => {
    for (let i = 0; i < frames; i++) stepForeman(g, api)
  }
  return { g, e, p, q, tick }
}

test('the live rival gets one regular carrier and Express keeps it off the striped car', () => {
  for (const totalLegs of [10, 24]) {
    for (const kind of midbosses) {
      const g = start(187, ['rivet'], fresh(), false, false, { totalLegs })
      g.firstBoss = kind
      g.level = totalLegs === 10 ? 1 : 2
      const card = { job: 'vault', mod: 'normal', scene: 1 }
      stage(g, card)
      const crew = g.foes.filter(e => e.foreman)
      assert.equal(crew.length, 1)
      const [e] = crew
      assert.equal(g.foremanId, e.uid)
      assert.equal(e.foreman.kind, kind)
      assert.ok(!e.elite && !e.boss && !e.object)
      if (totalLegs === 10) {
        assert.ok(g.rivalStrike && g.rivalStrike.uid !== e.uid)
        assert.ok(e.x > 520)
        stepForeman(g, api)
        assert.equal(e.foreman.id, undefined)
      }
      stage(g, card)
      assert.equal(g.foremanId, null)
    }
  }
})
test('skip conflicting contracts, objectives and cars that cannot separate the two lessons', () => {
  const { g, e } = room('marshal')
  e.foreman = null
  g.contract = 'boots'
  assert.equal(setupForeman(g, 'kraken'), undefined)
  addFoe(g, 'gunner', 660, null, true)
  addFoe(g, 'coil', 700)
  addFoe(g, 'marshal', 720)
  g.gates.push({ target: addFoe(g, 'hound', 750) })
  g.rivalStrike = { uid: addFoe(g, 'gunner', 800).uid }
  const rng = g.rng
  assert.equal(setupForeman(g, 'marshal'), undefined)
  assert.equal(g.rng, rng)
})
test('a falling pilot can spring from the exact edge of the Marshal brim, once', () => {
  const { g, e, p, q, tick } = room('marshal', 2)
  p.y = e.y - 44
  p.x = e.x - e.face * 5 + 25
  p.vy = 24
  tick()
  assert.equal(e.hp, e.max)
  p.vy = 25
  p.x++
  tick()
  assert.equal(e.hp, e.max)
  p.x--
  Object.assign(q, { x: p.x, y: p.y, vy: p.vy })
  tick()
  assert.equal(p.vy, -248)
  assert.equal(p.airJump, 0)
  assert.equal(q.vy, 25)
  assert.equal(e.hp, 0)
  assert.equal(g.foremanId, null)
  assert.ok(!g.fx.some(f => f.type === 'msg'))
})
test('the hatch follows Queen rules, two separate shots and no projectile consumed', () => {
  const { g, p, e, tick } = room('queen')
  tick()
  const h = e.foreman.hive
  const round = () => ({ p, x: h.x, y: h.y, r: 2 })
  g.shots.push({ ...round(), remove: true }, round())
  tick(5)
  assert.equal(h.pips, 1)
  assert.equal(e.hp, e.max)
  g.shots.push(round())
  tick()
  assert.equal(e.hp, 0)
  assert.ok(!g.shots[1].remove && !g.shots[2].remove)
  const missed = room('queen')
  missed.tick(150)
  assert.equal(missed.e.mode, 'idle')
  assert.equal(missed.e.hp, missed.e.max)
  assert.equal(missed.g.foes.length, 1)
})
test('the valve is kickable at full health and reacts to either a boot or a wreck', () => {
  const { g, p, e } = room('kraken')
  assert.ok(validMark(g, e))
  p.x = e.x - 88
  step(g, [{ ...blank(), kick: true }])
  assert.equal(p.kicks, 1)
  assert.equal(e.hp, 0)
  assert.equal(g.wrecks.length, 1)
  const wreck = room('kraken')
  damage(wreck.g, wreck.e, 10, wreck.p, 'shot')
  assert.equal(wreck.e.hp, wreck.e.max - 10)
  damage(wreck.g, wreck.e, 10, wreck.p, 'wreck')
  assert.equal(wreck.e.hp, wreck.e.max - 40)
  assert.ok(!wreck.e.foreman)
})
test('crossing the rear radiator gives the same bonus as Motherlode in both directions', () => {
  for (const face of [-1, 1]) {
    const { g, p, e } = room('digger')
    e.face = face
    for (const d of [12, 13]) {
      p.x = e.x - face * d
      const hp = e.hp
      damage(g, e, 20, p, 'shot')
      assert.equal(hp - e.hp, outsideDamage(g, { kind: 'digger', x: e.x, face }, 20, p, 'shot'))
    }
  }
})
for (const kind of ['oracle', 'twins', 'baron']) {
  test(kind + ' commits to one pilot, awards one clean dodge and cannot hurt on a miss', () => {
    for (const dodge of [true, false]) {
      const { g, e, p, q, tick } = room(kind, 2)
      q.x = 38
      const hp = [p.hp, q.hp]
      tick(36)
      const f = e.foreman
      assert.equal(f.id, p.id)
      if (kind === 'oracle') assert.equal(f.mode, 'seal')
      const path = structuredClone(f.charts || f.route)
      q.x = p.x
      if (dodge) p.x = 411
      tick(6)
      assert.deepEqual(f.charts || f.route, path)
      tick(250)
      assert.equal(g.drops.length, dodge ? 1 : 0)
      if (dodge) assert.equal(g.drops[0].kind, 'coin')
      assert.deepEqual([p.hp, q.hp], hp)
      assert.ok(!g.enemy.length && !g.fx.some(f => f.foreman || f.type === 'msg'))
      assert.equal(e.mode, 'idle')
      assert.ok(!e.foreman)
    }
  })
}
test('the first patrol windup is replaced and killing its owner removes just its own warning', () => {
  const { g, p, e } = room('twins')
  e.cd = 0
  step(g, [blank()])
  assert.equal(e.mode, 'foreman')
  assert.ok(g.fx.some(f => f.foreman === e.uid))
  assert.ok(!g.fx.some(f => f.patrol === e.uid))
  api.effect(g, 'warn', 0, 40, '#fff', 1, 0.3, 82, 40)
  damage(g, e, e.hp, p, 'shot')
  assert.equal(g.fx.filter(f => f.type === 'warn').length, 1)
  assert.equal(g.foremanId, null)
  assert.ok(!g.drops.length)
})
