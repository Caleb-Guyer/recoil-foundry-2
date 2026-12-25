import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, blank } from '../catalog.js'
import { addFoe, start, stage } from '../run.js'
import { step, api } from '../sim.js'
import {
  contraband,
  contrabandHooks as h,
  setupContraband,
  drawContraband,
  contrabandIcon,
} from '../contraband.js'

function lab(ids, mutations = ['plain']) {
  const g = start(
    1717,
    mutations.map(() => 'rivet'),
    fresh(),
    false,
    true,
    { mutations },
  )
  g.loop = 1
  g.pursuers = ['digger']
  g.foes = []
  g.tiles = []
  g.drops = []
  g.contraband = ids
  setupContraband(g)
  const [p, q] = g.players
  const play = (...inputs) =>
    step(
      g,
      inputs.map((u) => ({ ...blank(), ...u })),
    )
  return { g, p, q, play }
}

test('All six animated outlaw stamps fit the 23-pixel journal plate', () => {
  const signatures = new Set()
  for (const [id, { name, line, detail, kind }] of Object.entries(contraband)) {
    assert.ok(name.length <= 18 && line.length <= 43 && detail.length <= 43 && kind === 'outlaw')
    for (let j = 0; j < 40; j++) {
      const pixels = []
      const c = {
        fillRect(x, y, w, h) {
          assert.ok(x >= -11 && y >= -11 && x + w <= 12 && y + h <= 12, id)
          pixels.push([x, y, w, h, this.fillStyle])
        },
      }
      contrabandIcon(c, id, j / 10)
      assert.ok(pixels.length > 10)
      if (!j) signatures.add(JSON.stringify(pixels))
    }
  }
  assert.equal(signatures.size, 6)
})
test('A first ride leaves recoil, trigger input, parries and the shot stream untouched', () => {
  const { g, p } = lab(Object.keys(contraband))
  delete g.loop
  delete g.outlawGear
  const info = { a: 0.3, k: 230 },
    u = { jump: true, hold: true, fire: true }
  const before = structuredClone({ g, info, u })
  setupContraband(g)
  h.tick(g, p, u, api)
  assert.equal(h.parry(g, p, api), false)
  h.kick(g, p, null, api)
  h.fire(g, p, info, api)
  h.hit(g, { p }, {}, api)
  h.after(g, p, u, api)
  drawContraband(null, g)
  assert.deepEqual({ g, info, u }, before)
})
test('Recoil Winch leaves normal takeoff untouched and only banks a new airborne press', () => {
  const { g, p, play } = lab(['winch'])
  const plain = lab([])
  for (let i = 0; i < 9; i++) {
    const u = { jump: i === 0, hold: true, fire: i === 0, angle: Math.PI / 2 }
    play(u)
    plain.play(u)
    assert.equal(p.vy, plain.p.vy)
  }
  const s = g.outlawGear[0]
  assert.equal(s.wind, 0)
  p.ready = 0
  play({ jump: true, hold: true, fire: true, angle: 0 })
  assert.equal(s.wind, 65)
  assert.ok(p.vx > -70)
  g.m.jet = 1
  p.ready = 0
  play({ hold: true, fire: true, angle: 0 })
  assert.equal(s.wind, 130)
  const vx = p.vx
  play({})
  assert.equal(s.wind, 0)
  assert.ok(p.vx < vx - 170)
  assert.ok(g.shots.some((b) => b.source === 'winch'))
})
test('A kick parry trades only its refund for one precise shot on the next tap', () => {
  const { g, p, play } = lab(['spur'])
  p.springs = 1
  p.chargeTime = 2
  api.shot(g, p.x + 21, p.y, Math.PI, 120)
  play({ kick: true, angle: 0 })
  assert.ok(g.outlawGear[0].loaded)
  assert.ok(p.chargeTime > 2 && p.chargeTime < 2.03)
  assert.equal(h.parry(g, p, api), false)
  const e = addFoe(g, 'bull', 290, p.y, true)
  const side = addFoe(g, 'bull', 282, p.y - 75, true)
  const protectedFoe = addFoe(g, 'bull', 227, p.y, true)
  protectedFoe.warn = 0.5
  g.oddities = ['loom']
  h.fire(g, p, { a: 0, auto: true }, api)
  assert.ok(g.outlawGear[0].loaded)
  play({ fire: true, angle: 0 })
  assert.equal(g.outlawGear[0].loaded, false)
  assert.equal(e.max - e.hp, 115)
  assert.equal(side.max - side.hp, 26)
  assert.equal(protectedFoe.hp, protectedFoe.max)
})
test('Wreck Sling pockets an actual twin kick and releases both bank shots into fresh aim', () => {
  const { g, p, play } = lab(['sling'])
  Object.assign(g.m, { pool: true, twin: true })
  const foe = addFoe(g, 'hound', p.x + 64, p.y)
  foe.hp = 1
  foe.mark = 2
  play({ kick: true, fire: true, angle: 0 })
  assert.equal(g.wrecks.length, 0)
  const s = g.outlawGear[0]
  assert.equal(s.sling.load.length, 2)
  assert.doesNotThrow(() => JSON.stringify(s))
  g.freeze = 0
  play({ angle: -Math.PI / 2 })
  assert.equal(s.sling, null)
  assert.equal(g.wrecks.length, 2)
  assert.ok(g.wrecks.every((w) => w.vy < -620 && w.banks === 5 && w.contacts === 7 && w.p === p))
})
test('A held wreck expires, and it cannot swallow a partner’s same-frame kick', () => {
  const { g, p, q } = lab(['sling'], ['plain', 'plain'])
  const e = { uid: 9 }
  for (const owner of [p, q])
    g.wrecks.push({ p: owner, kind: 'hound', hits: [9], t: 0, banks: 0, contacts: 2 })
  h.tick(g, p, { fire: true }, api)
  h.kick(g, p, e, api)
  assert.equal(g.wrecks.length, 1)
  assert.equal(g.wrecks[0].p, q)
  g.clock = 3.2
  h.after(g, p, {}, api)
  assert.equal(g.outlawGear[0].sling, null)
  assert.equal(g.wrecks.length, 1)
})
test('Crosscut requires the same pilot to flank within two seconds even with Mirror Twin', () => {
  const { g, p, q } = lab(['crosscut'], ['echo', 'plain'])
  const e = addFoe(g, 'bull', 200, 200, true)
  g.cargo = { fang: 1 }
  h.hit(g, { p }, e, api)
  q.x = 300
  h.hit(g, { p: q }, e, api)
  p.x = 320
  h.hit(g, { p, reflected: true }, e, api)
  assert.equal(e.hp, e.max)
  g.clock = 2.2
  h.hit(g, { p }, e, api)
  assert.equal(e.hp, e.max)
  p.x = 100
  g.clock = 3.8
  h.hit(g, { p }, e, api)
  assert.ok(e.hp < e.max && e.ice > 0)
  const hp = e.hp
  p.x = 320
  h.hit(g, { p }, e, api)
  assert.equal(e.hp, hp)
})
test('Each pilot earns one die per departing bullet. Damage wipes only that pilot and a kick cashes out', () => {
  const { g, p, q, play } = lab(['dice'], ['plain', 'plain'])
  g.cargo = { coin: 1 }
  q.x = p.x
  for (let i = 0; i < 4; i++) api.shot(g, p.x + 17, p.y, 0, 100)
  g.enemy[2].heavy = true
  g.enemy[3].echoOf = 0
  for (const pilot of [p, q, p, q]) h.tick(g, pilot, {}, api)
  assert.deepEqual(
    g.outlawGear.map((s) => s.dice),
    [3, 2],
  )
  api.hurt(g, p, p.x - 1)
  g.freeze = 0
  play({}, { kick: true, angle: 0 })
  assert.deepEqual(
    g.outlawGear.map((s) => s.dice),
    [0, 0],
  )
  const spent = g.shots.filter((b) => b.source === 'dice')
  assert.equal(spent.length, 4)
  assert.ok(spent.every((b) => b.p === q && b.smart && b.banks === 2))
})
test('Blast Bellows counts distinct shots, keeps heavy and scripted bullets, and reflects with Batting cage', () => {
  const { g, p, play } = lab(['bellows'])
  g.m.bat = 1
  const tap = () => {
    p.ready = 0
    play({ fire: true, angle: 0 })
  }
  tap()
  const s = g.outlawGear[0]
  assert.equal(s.pumps, 1)
  tap()
  assert.equal(s.pumps, 0)
  for (let i = 0; i < 2; i++) {
    play({})
    tap()
    h.fire(g, p, { echo: true }, api)
    h.fire(g, p, { auto: true }, api)
  }
  assert.equal(s.pumps, 2)
  play({})
  const refs = []
  for (const flag of [
    {},
    {},
    {},
    {},
    { heavy: true },
    { reply: true },
    { beat: 1 },
    { echoOf: 1 },
  ]) {
    api.shot(g, p.x + 62, p.y, Math.PI, 100)
    refs.push(Object.assign(g.enemy.at(-1), flag))
  }
  h.tick(g, p, { fire: true }, api)
  h.fire(g, p, { a: 0 }, api)
  assert.equal(s.pumps, 0)
  assert.ok(refs.slice(0, 3).every((b) => b.remove) && refs.slice(3).every((b) => !b.remove))
  assert.equal(g.shots.filter((b) => b.source === 'bellows').length, 3)
})
test('A tap buffered entirely inside hit stop still operates Deadeye Spur and the bellows', () => {
  const { g, p, play } = lab(['spur', 'bellows'])
  h.parry(g, p, api)
  g.freeze = 0.04
  play({ fire: true, angle: 0 })
  for (let i = 0; i < 4; i++) play({})
  assert.equal(p.shots, 1)
  assert.equal(g.outlawGear[0].pumps, 1)
  assert.equal(g.outlawGear[0].loaded, false)
})
test('A full projectile pool does not spend a banked dice roll', () => {
  const { g, p } = lab(['dice'])
  api.shot(g, p.x + 17, p.y, 0, 100)
  h.tick(g, p, {}, api)
  g.shots = Array(164).fill({})
  h.kick(g, p, null, api)
  assert.equal(g.outlawGear[0].dice, 1)
  g.shots.pop()
  h.kick(g, p, null, api)
  assert.equal(g.outlawGear[0].dice, 0)
  assert.equal(g.shots.length, 165)
})
test('Stamps stay across legs while timing windows, dice and aim marks reset', () => {
  const ids = Object.keys(contraband)
  const { g, p } = lab(ids)
  h.tick(g, p, { fire: true }, api)
  h.parry(g, p, api)
  const s = g.outlawGear[0]
  Object.assign(s, { sling: { until: 3 }, wind: 100, heading: 0.7, dice: 3, pumps: 2 })
  const before = structuredClone(s)
  drawContraband(
    {
      fillRect(...args) {
        assert.ok(args.every(Number.isFinite))
      },
    },
    g,
  )
  assert.deepEqual(s, before)
  stage(g, { job: 'bridge', scene: 2, mod: 'normal' })
  assert.deepEqual(g.contraband, ids)
  assert.deepEqual(g.outlawGear, [])
})
