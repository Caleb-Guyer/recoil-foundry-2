import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, home, midbosses, blank } from '../catalog.js'
import { step, damage, api } from '../sim.js'
import { stripeExchange as exchange, answer, inBand, sharing, bank } from '../showdown.js'
import { observeRun } from '../instinct.js'

function setup(job, crew = 2, level = 12, seed = 88806) {
  const totalLegs = [4, 7].includes(level) ? 10 : 24
  const g = start(seed, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs })
  g.level = level - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 2
  g.left = 8
  g.right = 504
  observeRun(g)
  return g
}
const tick = (g, kill = () => assert.fail('unexpected kill')) => exchange(g, api, kill)
function begin(g) {
  const e = g.foes[0]
  e.hp = Math.ceil(e.max * 0.45)
  tick(g)
  return g.show
}
const chime = (g) => {
  const s = g.show
  s.age = s.lead - 0.3
  tick(g)
  assert.equal(s.chimed, true)
  assert.equal(s.guns.length, 0)
  assert.equal(
    g.enemy.some((b) => b.reply),
    false,
  )
}
const center = ([l, r]) => (l + r) / 2
function dodge(g, split = true) {
  const s = g.show
  for (const p of g.players) {
    p[s.axis] = center(s.holes[split && s.split ? p.id : 0])
    if (s.cross) p.y = s.cross.bands[0].lo === 30 ? 220 : 145
    assert.equal(inBand(s, p), false)
  }
}
function finish(g, kill) {
  const s = g.show
  s.age = s.lead + s.duration
  tick(g, kill)
}

test('All earlier boss health values match Playtest 08 on both routes and crew sizes', () => {
  const old = {
    baron: [1952, 3085, 2480, 3919, 2304, 3641, 3360, 5309, 4416, 6978],
    twins: [1464, 2314, 1860, 2939, 1728, 2731, 2520, 3982, 3312, 5233],
    marshal: [2074, 3277, 2635, 4164, 2448, 3868, 3570, 5641, 4692, 7414],
    kraken: [2245, 3547, 2852, 4507, 2650, 4187, 3864, 6106, 5079, 8024],
    queen: [2123, 3355, 2697, 4262, 2506, 3959, 3654, 5774, 4803, 7588],
    oracle: [2233, 3528, 2837, 4482, 2636, 4164, 3843, 6072, 5051, 7981],
    digger: [2392, 3779, 3038, 4801, 2823, 4460, 4116, 6504, 5410, 8548],
  }
  for (const job of midbosses) {
    let i = 0
    for (const l of [4, 7, 6, 12, 18])
      for (const n of [1, 2]) {
        const hp = old[job][i++]
        const g = setup(job, n, l)
        const team = g.foes.filter((e) => e.boss)
        assert.equal(team.length, job === 'twins' ? 2 : 1)
        for (const e of team) assert.equal(e.hp, hp)
      }
  }
})
for (const job of midbosses)
  test(job + ' preserves every point through the stripe, then settles only once', () => {
    const g = setup(job)
    const p = g.players[0]
    if (job === 'twins') damage(g, g.foes[0], 1e6, p, 'shot')
    const e = g.foes.find((b) => b.hp > 0 && b.boss)
    p.x = e.x
    const paid = Math.floor(0.62 * e.max)
    damage(g, e, paid, p, 'shot')
    assert.equal(e.hp, Math.ceil(0.45 * e.max))
    assert.equal(e.hp - e.stored, e.max - paid)
    g.enemy.push({ x: p.x, y: p.y })
    tick(g)
    assert.ok(g.show)
    assert.equal(g.enemy.length, 0)
    p.x = e.x
    damage(g, e, 13, p, 'burn')
    assert.equal(e.hp - e.stored, e.max - paid - 13)
    const s = g.show
    for (let n = 0; n < s.count; n++) finish(g)
    assert.equal(g.show, null)
    assert.equal(e.hp, e.max - paid - 13)
    assert.equal(e.stored, 0)
    tick(g)
    assert.equal(g.show, null)
  })
test('A lethal burst before the first warning waits for the attack and credits its pilot once', () => {
  const g = setup('queen')
  const e = g.foes[0]
  g.clock = 0.5
  damage(g, e, 1e6, g.players[1])
  tick(g)
  assert.ok(e.hp > 0 && !g.show)
  assert.equal(e.hp, e.stored)
  damage(g, e, 1e6, g.players[0])
  g.clock = 2
  tick(g)
  const s = g.show
  const kills = []
  for (let n = 0; n < s.count; n++) finish(g, (_, b, p) => kills.push([b.uid, p.id]))
  assert.equal(e.hp, 0)
  assert.deepEqual(kills, [[e.uid, 1]])
  assert.ok(g.showDone)
  stage(g, { job: 'baron', scene: home.baron, mod: 'normal' })
  assert.ok(!g.showDone && !g.show)
})
test('The finale and ordinary support never borrow an earlier boss phase', () => {
  for (const job of ['boss', 'ghost']) {
    const g = setup(job, 2, 24)
    const e = g.foes[0]
    e.hp = 1
    assert.equal(bank(g, e, 137, g.players[0]), 137)
    tick(g)
    assert.ok(!g.show)
  }
  const g = setup('baron')
  assert.equal(bank(g, { kind: 'queen', hp: 8, max: 10 }, 7, g.players[0]), 7)
})
test('A held trigger cannot counter. Release and tap during the bell, even on cooldown', () => {
  const g = setup('queen', 1, 6)
  const s = begin(g)
  dodge(g)
  const p = g.players[0]
  answer(g, p)
  assert.equal(s.flags, 0)
  chime(g)
  p.fireHeld = true
  const frame = (fire) => step(g, [{ ...blank(), fire }])
  frame(true)
  assert.equal(s.flags, 0)
  frame(false)
  p.cd = 1
  frame(true)
  assert.equal(s.flags, 1)
  finish(g)
  assert.equal(s.returned, 1)
})
test('Sharing a safe pocket costs no life. Both live pilots must tap from separate pockets when asked', () => {
  for (const [split, taps, expected] of [
    [false, 2, 0],
    [true, 1, 0],
    [true, 2, 1],
  ]) {
    const g = setup('baron')
    const s = begin(g)
    assert.equal(s.split, true)
    const hp = g.players.map((p) => p.hp)
    dodge(g, split)
    chime(g)
    for (const p of g.players.slice(0, taps)) answer(g, p)
    assert.equal(sharing(s, g.players), !split)
    s.age = s.lead
    tick(g)
    finish(g)
    assert.equal(s.returned, expected)
    assert.deepEqual(
      g.players.map((p) => p.hp),
      hp,
    )
  }
})
test('A survivor can break the remaining attacks alone and each counter pays damage once', () => {
  const g = setup('oracle', 2, 18)
  const s = begin(g),
    e = g.foes[0],
    hp = e.hp
  assert.equal(s.need, 4)
  assert.equal(s.count, 7)
  g.players[0].hp = 0
  for (let i = 0; i < s.need; i++) {
    dodge(g)
    chime(g)
    answer(g, g.players[1])
    answer(g, g.players[1])
    finish(g)
  }
  assert.equal(g.show, null)
  assert.equal(s.index, 4)
  assert.ok(Math.abs(e.hp - (hp - 4 * e.max * 0.055)) < 1e-6)
})
test('A crossing of two red bands can hurt a pilot only once, even across several live frames', () => {
  const g = setup('twins', 2, 18)
  const s = begin(g)
  finish(g)
  assert.ok(s.cross)
  const p = g.players[0],
    hp = p.hp
  dodge(g)
  p.x = (s.bands[0].hi + s.bands[0].lo) / 2
  p.y = s.cross.bands[0].lo === 30 ? 120 : 210
  s.age = s.lead
  for (let i = 0; i < 4; i++) {
    p.inv = p.dash = 0
    tick(g)
  }
  assert.equal(p.hp, hp - 2)
  assert.equal(s.hit, 1)
})
test('The warning locks before pilots move. All side shots clear before the chime on every pattern', () => {
  for (const job of midbosses)
    for (const n of [1, 2])
      for (const l of [4, 6, 7, 12, 18]) {
        const g = setup(job, n, l)
        const s = begin(g)
        for (let i = 0; i < s.count; i++) {
          // Finish each solo approach on its actual clock. Jumping to
          // the gun time here would still leave the gate on screen.
          let gates = 0
          while (s.gate) {
            // Up to two 101-frame fixed warnings and two travelling openings.
            assert.ok(++gates <= 2 * (101 + 162))
            assert.equal(s.age, 0)
            assert.ok(!s.chimed && !g.enemy.some(b => b.reply))
            g.players[0].x = center(s.gate.holes[0])
            tick(g)
          }
          assert.ok(s.lead >= 1.21)
          const geometry = () => JSON.stringify([s.axis, s.bands, s.holes, s.cross])
          const before = geometry()
          const lockedGuns = JSON.stringify(s.guns)
          if (s.axis === 'x') {
            assert.ok(s.holes.length >= 2)
            for (const [l, r] of s.holes) assert.ok(r - l >= 43)
          }
          dodge(g)
          if (s.guns.length) {
            assert.ok(s.fireAt >= 0.66)
            const guns = s.guns.length
            s.age = s.fireAt - 0.04
            tick(g)
            assert.equal(g.enemy.length, 0)
            assert.equal(JSON.stringify(s.guns), lockedGuns)
            s.age = s.fireAt
            tick(g)
            assert.equal(g.enemy.length, guns)
          }
          chime(g)
          assert.equal(geometry(), before)
          s.age = s.lead
          tick(g)
          assert.equal(s.hit, 0)
          assert.equal(geometry(), before)
          finish(g)
        }
      }
})
