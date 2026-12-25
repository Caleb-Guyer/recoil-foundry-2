import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, complete, claim, extra } from '../run.js'
import { fresh, midbosses, home } from '../catalog.js'
import {
  stripeExchange as exchange,
  answer,
  inCover,
  inColumn,
  inPress,
  wideCover,
  deckOnly,
  hasShield,
  wire,
  deckEdge,
  railHeight,
  liveReturn,
  rallyDamage,
  piercing,
} from '../showdown.js'
import { observeRun } from '../instinct.js'
import { api, step } from '../sim.js'
import { waveX } from '../rush.js'
import { chimeCall, rivalCue } from '../show-view.js'
import { extraCost } from '../signals.js'
import { resolveBullet } from '../pressure.js'

const tick = (g) => exchange(g, api, () => assert.fail('unexpected kill'))
function setup(job = 'queen', level = 6, size = 2, down = false, rivalArmor = false) {
  const g = start(88806, Array(size).fill('rivet'), fresh(), false, false, {
    totalLegs: [4, 7].includes(level) ? 10 : 24,
    rivalArmor,
  })
  g.level = level - 1
  stage(g, { job, mod: 'normal', scene: home[job] })
  if (down) g.players[1].hp = 0
  g.clock = 2
  observeRun(g)
  for (const b of g.foes.filter((b) => b.boss)) b.hp = Math.ceil(0.45 * b.max)
  tick(g)
  return g
}
// These tests isolate the decisions made at the end of an attack.
// See rally-paths.test.mjs for frame-by-frame replays with real input.
function finish(g, { counter = false, taps = counter ? 3 : 0, hit = 0 } = {}) {
  const s = g.show
  // Walk the press safely before fast-forwarding to the
  // chime. Its collision and one-shot timing have separate tests below.
  if (s.press && !s.press.done) {
    for (const p of g.players) {
      p.x = (s.holes[0][0] + s.holes[0][1]) / 2
      p.y = Math.max(p.y, s.press.cut || 0)
    }
    s.age = s.press.at - 1 / 120
    tick(g)
    assert.ok(s.press.done)
  }
  s.age = s.lead - 0.2
  tick(g)
  for (const p of g.players.filter((p) => p.hp && taps & (1 << p.id))) {
    const [l, r] = s.holes[s.split ? p.id : 0]
    p[s.axis] = (l + r) / 2
    if (s.cross) p.y = s.cross.bands[0].lo === 30 ? 220 : 145
    answer(g, p)
  }
  s.hit |= hit
  s.age = s.lead + s.duration
  tick(g)
}

test('Even passive co-op pairs face Max on strike three at every stop. Solo never enters Rally', () => {
  for (const id of midbosses)
    for (const level of [4, 6, 7, 12, 18])
      for (const size of [1, 2]) {
        const g = setup(id, level, size),
          s = g.show
        const first = [4, 6].includes(level) && size === 2
        assert.equal(s.intro, first)
        if (first) {
          assert.equal(s.guns.length, 0)
          assert.ok(!s.rush && !s.rally)
          assert.equal(s.force, 1)
        }
        if (size === 2) {
          assert.equal(s.need, 4)
          assert.equal(s.count, level === 18 ? 7 : 6)
        }
        while (g.show) {
          assert.equal(s.rally, size === 2 && s.index >= 2)
          assert.equal(s.hot, s.rally)
          const orangeFrom = level === 4 || level === 6 ? 3 : 2
          assert.equal(liveReturn(s), size === 2 && s.index >= orangeFrom)
          assert.equal(s.cover, size === 2 && s.index && !deckOnly(s) ? 3 : 0)
          if (s.rally && s.index % 2 === 0) {
            const { waves } = s.rush
            assert.equal(waves.length, 2)
            assert.equal(waves[0].from, -waves[1].from)
            assert.equal(waves.filter((w) => w.parry).length, 1)
          }
          finish(g)
        }
        assert.equal(s.index, s.count)
        assert.equal(g.rally === 'clear', first)
      }
})

test('Repeated deliberate hits cannot lower Max, delay it or count toward a break', () => {
  const g = setup(),
    s = g.show
  while (g.show) {
    assert.equal(s.rally, s.index >= 2)
    assert.equal(s.hot, s.rally)
    if (s.rally) {
      assert.equal(s.force, 2)
      assert.ok(s.rounds >= 2)
      s.age = s.fireAt
      tick(g)
      assert.ok(g.enemy.length > 0 && g.enemy.every((b) => b.reply && !b.heavy))
    }
    finish(g, { counter: true, hit: 3 })
    assert.equal(s.cover, 0)
  }
  assert.equal(s.returned, 0)
  assert.equal(s.index, 6)
  assert.equal(g.rally, 'clear')
})

// Isolate separate contacts after the normal invulnerability has worn off.
function hitFor(g, p, amount, source = 'gold') {
  p.inv = 0
  const hp = p.hp
  api.hurt(g, p, 0, 2, source)
  assert.equal(
    hp - p.hp,
    amount,
    `${source}, leg ${g.level}, strike ${g.show.index + 1}, pilot ${p.id + 1}`,
  )
}

// Exercise actual projectile collisions. Cover and plates are tested
// separately below with synthetic two-heart contacts.
test('Each warning can cost one heart from side guns, even after a re-aim', () => {
  for (const size of [1, 2]) {
    const g = setup('queen', 12, size)
    const [p, other] = g.players
    finish(g, { hit: 3 })
    finish(g, { hit: 3 })
    const shot = (piercing) => {
      const b = { x: p.x, y: p.y, r: 10, piercing, reply: true }
      for (const q of g.players) q.inv = 0
      resolveBullet(g, b, g.players, api)
      return !!b.remove
    }
    const hp = p.hp
    p.y = 50
    if (other) other.x = p.x > 256 ? 40 : 465
    assert.ok(shot(false))
    assert.equal(p.hp, hp - 1)
    assert.ok(!shot(true))
    assert.equal(p.hp, hp - 1)
    if (other) {
      // P1 cannot take a deliberate hit to shield P2 in the same lane.
      const before = other.hp
      other.x = p.x
      other.y = p.y
      assert.ok(shot(true))
      assert.equal(other.hp, before - 1)
    }
    hitFor(g, p, 2, 'press')
    assert.equal(g.show.missed, true)
    finish(g, { hit: 3 })
    assert.equal(g.show.lost[p.id], 0)
    p.y = 50
    assert.ok(shot(true))
    assert.equal(p.hp, hp - 4)
  }
})

test('The gun warning names the exposed pilot and clears when neither can be hit', () => {
  const g = setup('queen', 12)
  const s = g.show
  finish(g)
  assert.ok(s.guns.length && !s.rush)
  assert.equal(rivalCue(g).action, 'DODGE OR PARRY')
  s.lost[0] = 1
  assert.equal(rivalCue(g).action, 'P2 DODGE OR PARRY')
  s.lost[1] = 1
  assert.equal(rivalCue(g).action, 'WATCH THE STRIPES')
  assert.equal(rivalCue(g).note, 'GUNS BLOCKED')
})

const center = ([a, b]) => (a + b) / 2
const stripe = (s) => (s.bands[0].lo + s.bands[0].hi) / 2

test('One safe tap gives the other seat cover, even after losing a heart to the volley', () => {
  for (const id of [0, 1]) {
    const g = setup(),
      s = g.show
    const helper = g.players[id],
      partner = g.players[1 - id]
    finish(g, { hit: 3 })
    api.hurt(g, helper, 0)
    assert.equal(g.damageTaken, 1)
    finish(g, { taps: 1 << id, hit: 1 << partner.id })
    assert.ok(s.hot && s.axis === 'x')
    assert.equal(s.cover, 3)
    assert.equal(s.wide, 0)
    assert.equal(s.returned, 0)
    helper.x = partner.x = center(s.holes[0])
    assert.ok(inCover(s, helper))
    hitFor(g, helper, 2)
    assert.ok(inCover(s, partner))
    hitFor(g, partner, 2)
    hitFor(g, partner, 0)
    partner.x = stripe(s)
    assert.equal(inCover(s, partner), false)
    hitFor(g, partner, 2)
    partner.x = center(s.holes[0])
    hitFor(g, partner, 0)
    assert.equal(s.lost[partner.id], 4)
  }
})

test('Only the pilot who avoids the stripe grants cover. A covered pilot still has to dodge the flash', () => {
  const g = setup(),
    s = g.show
  finish(g, { counter: true, hit: 2 })
  assert.equal(s.cover, 3)
  assert.equal(s.returned, 0)
  finish(g, { counter: true })
  assert.equal(s.cover, 3)
  assert.equal(s.returned, 1)
  for (const p of g.players) {
    p.x = center(s.holes[0])
    hitFor(g, p, 2)
    hitFor(g, p, 0)
  }
  s.age = s.lead - 0.36
  tick(g)
  assert.ok(s.chimed)
  for (const p of g.players) {
    assert.equal(inCover(s, p), false)
    p.x = stripe(s)
  }
  s.age = s.lead
  tick(g)
  assert.equal(s.hit, 3)
  assert.deepEqual(s.lost, [4, 4], 'the flash still deals full damage after a covered hit')
  finish(g)
  assert.equal(s.cover, 0)
  assert.deepEqual(s.lost, [0, 0])
  assert.equal(s.returned, 1)
})

test('Intro cover absorbs the second volley on either side after gear shields are spent', () => {
  const g = setup('baron'),
    s = g.show
  finish(g, { counter: true })
  assert.equal(s.axis, 'y')
  g.m.shield = 1
  for (const p of g.players) {
    p.x = p.id ? 480 : 32
    p.y = stripe(s)
    assert.ok(inCover(s, p))
    hitFor(g, p, 0)
    assert.ok(p.shield > 0)
    assert.equal(s.lost[p.id], 0)
    hitFor(g, p, 0)
    hitFor(g, p, 0)
  }
  finish(g, { counter: true })
  assert.equal(s.returned, 2)
  assert.equal(s.cover, 3)
  assert.deepEqual(s.lost, [0, 0])
})

test('Parrying a boss bullet protects the opposite seat in every lane for one approach', () => {
  for (const id of [0, 1]) {
    const g = setup(),
      s = g.show
    finish(g)
    const p = g.players[id],
      partner = g.players[1 - id]
    g.enemy.push({ x: p.x + 15, y: p.y, vx: -325, vy: 0, t: 0, r: 7, reply: true })
    step(
      g,
      g.players.map((q) => ({ kick: q === p })),
    )
    assert.equal(s.parried, 1 << id)
    assert.equal(s.wide, 0)
    finish(g)
    assert.equal(s.wide, 1 << partner.id)
    assert.equal(s.cover, 3)
    partner.x = stripe(s)
    assert.ok(inCover(s, partner))
    hitFor(g, partner, 2)
    hitFor(g, partner, 0)
    s.age = s.lead - 0.36
    tick(g)
    assert.equal(inCover(s, partner), false)
    finish(g)
    assert.equal(s.wide, 0)
    assert.equal(s.cover, 3)
  }
})

test('A wave kick cancels the pass for both pilots without granting bullet cover', () => {
  const g = setup(),
    s = g.show
  finish(g)
  finish(g)
  const w = s.rush.waves.find((w) => w.parry)
  s.age = w.start + 0.25
  w.x = waveX(w, s.age)
  for (const p of g.players) {
    p.x = w.x + w.from * 50
    p.y = w.low ? 220 : 120
  }
  step(g, [{ kick: true }, {}])
  assert.ok(w.cancelled)
  assert.equal(s.parried, 0)
  finish(g, { hit: 3 })
  assert.equal(s.wide, 0)
  assert.equal(s.cover, 0)
})

test('The press marks a column once, never the horizontal band or a counter', () => {
  for (const level of [4, 6, 7, 12, 18]) {
    const g = setup('queen', level)
    const s = g.show
    assert.equal(s.press, null)
    finish(g)
    assert.equal(s.press, null)
    finish(g)
    const [a, b] = g.players,
      [out, back] = s.rush.waves
    assert.ok(s.press && s.cross && s.hot)
    const at = s.press.at
    assert.ok(at - out.start - out.span >= 0.495 - 1e-8 && back.start - at >= 0.495 - 1e-8)
    a.x = stripe(s)
    b.x = center(s.holes[0])
    a.y = b.y = Math.max(s.press.cut || 0, (s.cross.bands[0].lo + s.cross.bands[0].hi) / 2)
    const hp = [a.hp, b.hp]
    a.inv = b.inv = 0
    s.age = at - 0.8
    tick(g)
    assert.ok(s.press.warned && !s.press.done)
    assert.equal(a.hp, hp[0])
    s.age = at - 1 / 120
    tick(g)
    assert.ok(s.press.done && !s.live && !s.chimed && s.missed)
    assert.equal(hp[0] - a.hp, level === 4 || level === 6 ? 1 : 2)
    assert.equal(b.hp, hp[1])
    b.x = a.x
    tick(g)
    assert.equal(b.hp, hp[1])
    assert.equal(s.hit, 0)
    finish(g, { counter: true })
    assert.equal(s.returned, 0)
    assert.equal(s.cover, 3)
  }
})

test('A gun-only press is earlier than the first round and clear of the counter bell', () => {
  const g = setup('twins', 12),
    s = g.show
  for (let i = 0; i < 3; i++) finish(g)
  assert.ok(s.press && !s.rush)
  assert.equal(s.press.at, 1.38)
  assert.ok(s.fireAt - s.press.at >= 0.74)
  const [pilot] = g.players
  pilot.x = s.holes[0][1]
  assert.equal(inColumn(s, pilot), false)
  for (const p of g.players) p.x = pilot.x
  s.age = s.press.at - 1 / 120
  tick(g)
  assert.ok(s.press.done && !s.missed && !s.volley && !s.chimed)
})
test('The introductory parry keeps wide cover through the second aim', () => {
  for (const level of [4, 6]) {
    const g = setup('queen', level),
      s = g.show
    finish(g)
    s.parried = 2
    finish(g)
    assert.equal(s.press.force, 1)
    assert.equal(s.foldAt, null)
    const p = g.players[0]
    p.x = stripe(s)
    const first = s.rounds
    for (let i = 0; i < first; i++) {
      s.age = s.fireAt + s.cadence * i
      tick(g)
    }
    assert.equal(s.locks, 1)
    s.age = s.fireAt - 0.05
    assert.ok(wideCover(s, p) && inCover(s, p))
    finish(g)
    assert.equal(s.wide, 0)
    assert.equal(s.cover, 3)
  }
})

test('The roaming shield warns before narrowing, stays between columns and cannot reopen on third aim', () => {
  const g = setup('twins', 18),
    s = g.show
  for (let i = 0; i < 2; i++) finish(g)
  s.parried = 1
  finish(g)
  const partner = g.players[1]
  partner.x = stripe(s)
  assert.ok(s.hot && s.wide === 2 && s.press && !s.rush)
  assert.ok(inCover(s, partner))
  const collapse = s.foldAt
  partner.x = center(s.holes[0])
  s.age = s.press.at
  tick(g)
  assert.equal(s.lost[1], 0)
  partner.x = stripe(s)
  while (s.locks < 1) {
    s.age = s.fireAt + s.volley * s.cadence
    tick(g)
  }
  assert.ok(collapse - s.age > 0.44)
  s.age = collapse - 0.001
  assert.ok(wideCover(s, partner) && inCover(s, partner))
  s.age = collapse
  assert.ok(!wideCover(s, partner) && !inCover(s, partner))
  partner.x = center(s.holes[0])
  assert.ok(inCover(s, partner))
  for (let n = 0; n < 3 && s.locks === 1; n++) {
    s.age = s.fireAt + s.volley * s.cadence
    tick(g)
  }
  assert.equal(s.locks, 2)
  assert.equal(s.foldAt, collapse)
  assert.ok(inCover(s, partner) && !wideCover(s, partner))
})

test('A partner already down at the threshold cannot skip Rally or prevent a break', () => {
  const g = setup('queen', 6, 2, true),
    s = g.show
  for (let i = 0; i < 4; i++) {
    assert.equal(s.rally, i >= 2)
    assert.equal(s.hot, i >= 2)
    assert.equal(s.cover, i ? 1 : 0)
    finish(g, { counter: true })
    assert.equal(s.returned, i + 1)
  }
  assert.ok(!g.show && g.showDone && g.rally === 'break')
})

test('A survivor keeps the current lock and faces only one round per gun on the next aim', () => {
  const g = setup(),
    s = g.show
  finish(g, { counter: true })
  finish(g, { counter: true })
  const locked = structuredClone(s.guns)
  g.players[1].hp = 0
  const last = s.rounds
  for (let i = 0; i < last; i++) {
    assert.deepEqual(s.guns, locked)
    s.age = s.fireAt + s.cadence * i
    tick(g)
  }
  assert.ok(s.rearmed && s.fireAt - s.age >= 0.74 - 1e-8)
  assert.equal(s.rounds, 1)
  finish(g, { counter: true })
  finish(g, { counter: true })
  assert.ok(!g.show && s.returned === 4 && g.rally === 'break')
})

test('Rally pays on clearing the stop. A break also buys one extra part on this draft only', () => {
  for (const kind of ['clear', 'break', 'practice', 'later', 'solo']) {
    const g = setup('queen', kind === 'later' ? 12 : 6, kind === 'solo' ? 1 : 2)
    if (kind === 'practice') g.practice = true
    while (g.show) finish(g, { counter: kind !== 'clear' })
    if (kind !== 'clear') assert.equal(g.rally === 'break', ['break', 'practice'].includes(kind))
    const before = g.scrap
    complete(g)
    assert.equal(
      g.scrap - before - (g.lastJob ? 9 : 0),
      kind === 'clear' || kind === 'break' ? 15 : 0,
    )
    assert.equal(extraCost(g) === 0, kind === 'break')
    if (kind === 'break') {
      assert.equal(g.rally, false)
      claim(g, 0)
      const cash = g.scrap,
        id = g.choices[0].id
      extra(g, 0)
      assert.ok(g.m[id] && g.bonus && extraCost(g) > 0)
      assert.equal(g.scrap, cash + (id === 'cash' ? 10 : 0))
      const another = g.choices[1].id
      extra(g, 1)
      assert.ok(!g.m[another])
    }
  }
})

test('The wire affects the shield alone. Returning below it restores the same shield', () => {
  for (const level of [4, 6, 7, 12, 18]) {
    const g = setup('queen', level)
    const s = g.show
    finish(g, { counter: true })
    finish(g, { counter: true })
    for (const p of g.players) {
      p.x = center(s.holes[0])
      p.y = wire(s)
      assert.ok(hasShield(s, p) && !inCover(s, p))
      p.y++
      assert.ok(inCover(s, p))
      hitFor(g, p, level === 4 ? 1 : 2)
      hitFor(g, p, 0)
      p.hp = 1
      hitFor(g, p, 0)
      p.y = wire(s) - 3
      assert.equal(inCover(s, p), false)
      assert.equal(p.hp, 1)
    }
  }
})

test('A plus folds on damage after the first stop. It still works inside the gap', () => {
  const g = setup('queen', 12)
  const s = g.show
  finish(g)
  s.parried = 3
  finish(g)
  for (const p of g.players) {
    p.x = stripe(s)
    p.y = 200
    assert.ok(wideCover(s, p))
    hitFor(g, p, 2)
    assert.ok(!wideCover(s, p) && !inCover(s, p))
    p.x = center(s.holes[0])
    assert.ok(inCover(s, p))
    hitFor(g, p, 0)
  }
})

test('Two parries cannot buy the closing deck shield without a pair of chime taps', () => {
  for (const [level, n] of [
    [4, 0],
    [6, 0],
    [7, 1],
    [12, 2],
    [18, 3],
  ]) {
    for (const job of midbosses) {
      const g = setup(job, level)
      const s = g.show
      let seen = 0
      while (g.show) {
        assert.equal(deckOnly(s), s.index >= s.count - n)
        if (deckOnly(s)) {
          seen++
          assert.equal(s.wide | s.cover, 0)
          for (const p of g.players) assert.ok(!hasShield(s, p) && !inCover(s, p))
        }
        s.parried = 3
        finish(g)
      }
      assert.equal(seen, n)
    }
  }
})

test('Later re-aims keep firing with one surviving pilot. Max keeps room above a sweep', () => {
  for (const level of [7, 12, 18]) {
    for (const job of midbosses) {
      const g = setup(job, level, 2, true)
      const s = g.show
      while (g.show) {
        if (s.hot) {
          const sweep = !!s.rush
          if (sweep) assert.ok(!s.guns.some((q) => q.axis === 'y' && q.at === 49))
          else assert.ok(s.guns.some((q) => q.axis === 'y' && q.at <= 49))
          const expected = !sweep && s.last ? 2 : 1
          for (let n = 1; n <= expected; n++) {
            for (let i = 0, rounds = s.rounds; i < rounds; i++) {
              if (s.press) g.players[0].x = center(s.holes[0])
              s.age = s.fireAt + s.volley * s.cadence
              tick(g)
            }
            assert.equal(s.locks, n)
            if (level === 7 && s.index < 4) assert.equal(s.rounds, 1)
            else assert.ok(s.rounds >= 2)
            assert.ok(s.fireAt - s.age >= 0.74 - 1e-8)
          }
        }
        finish(g)
      }
    }
  }
})
test('Two safe chime taps buy deck cover even after the team has lost its counter', () => {
  for (const level of [7, 12, 18]) {
    for (const taps of [1, 2, 3]) {
      const g = setup('queen', level)
      const s = g.show
      while (!deckOnly(s, s.index + 1)) finish(g)
      s.missed = true
      finish(g, { taps })
      assert.ok(deckOnly(s))
      assert.equal(s.returned, 0)
      assert.equal(s.cover, taps === 3 ? 3 : 0)
      for (const p of g.players) {
        if (s.axis === 'x') p.x = center(s.holes[0])
        p.y = deckEdge
        assert.equal(inCover(s, p), taps === 3)
        if (taps === 3) {
          hitFor(g, p, 2)
          hitFor(g, p, 0)
        }
        p.y -= 0.01
        assert.ok(!inCover(s, p))
      }
    }
  }
})

test('An introductory plus reaches above the wire. A regular tap protects below it', () => {
  for (const level of [4, 6]) {
    const g = setup('queen', level)
    const s = g.show
    finish(g)
    s.parried = 1
    finish(g, { taps: 3 })
    assert.equal(wire(s), 54)
    for (const p of g.players) {
      p.x = center(s.holes[0])
      p.y = wire(s) - 1
      assert.equal(inCover(s, p), p.id === 1)
      p.y += 2
      assert.ok(inCover(s, p))
      hitFor(g, p, level === 4 ? 1 : 2, 'wave')
      hitFor(g, p, 0, 'wave')
    }
  }
})

test('Gold protection at one heart expires on the next strike', () => {
  const g = setup('queen', 12)
  const s = g.show
  finish(g)
  finish(g, { taps: 3 })
  const p = g.players[0]
  p.hp = 3
  p.x = center(s.holes[0])
  p.y = 180
  hitFor(g, p, 2)
  assert.equal(p.hp, 1)
  hitFor(g, p, 0)
  finish(g, { taps: 3 })
  assert.equal(s.lost[0], 0)
  if (s.axis === 'x') p.x = center(s.holes[0])
  p.y = 180
  assert.ok(inCover(s, p))
  assert.equal(rallyDamage(s, p, 2, 'gold'), 2)
  hitFor(g, p, 1)
  assert.equal(p.hp, 0)
})

test('Joint deck cover catches a low sweep without consuming the first gold hit', () => {
  const g = setup('kraken', 12)
  const s = g.show
  while (!deckOnly(s, s.index + 1)) finish(g)
  finish(g, { taps: 3 })
  assert.ok(deckOnly(s) && s.rush.waves[0].low)
  const p = g.players[0]
  p.x = center(s.holes[0])
  p.y = 232
  assert.ok(inCover(s, p))
  const w = s.rush.waves[0]
  const d = w.from === 1 ? p.x : 512 - p.x
  const eta = w.start + ((d + w.r) * w.span) / (512 + 2 * w.r)
  s.age = eta - 1 / 60
  p.inv = 0
  const hp = p.hp
  tick(g)
  assert.equal(hp - p.hp, 0)
  assert.ok(w.hit & (1 << p.id))
  assert.equal(w.cancelled, false)
  assert.equal(s.lost[p.id], 0)
  hitFor(g, p, 2)
  hitFor(g, p, 0)
})

test('Both full-speed lead-ins cover the whole lower car without requiring a tap', () => {
  for (const level of [7, 12, 18]) {
    const g = setup('queen', level),
      s = g.show
    for (let i = 0; i < 2; i++) {
      assert.equal(s.index, i)
      for (const p of g.players) {
        p.x = p.id ? 480 : 32
        p.y = railHeight
        assert.ok(inCover(s, p))
        assert.equal(rallyDamage(s, p, 2, 'wave'), 0)
        assert.equal(rallyDamage(s, p, 2, 'gold'), 0)
        p.y = wire(s)
        assert.equal(inCover(s, p), false)
        assert.equal(rallyDamage(s, p, 2, 'gold'), 2)
        p.y = railHeight
      }
      finish(g)
    }
    assert.ok(s.hot)
    assert.equal(s.cover, 3)
    assert.ok(g.players.every((p) => hasShield(s, p)))
  }
})

test('An orange re-aim keeps its own identity. Old gold rounds stay gold', () => {
  for (const level of [4, 6, 7, 12, 18]) {
    const g = setup('twins', level),
      s = g.show
    for (let i = 0; i < 3; i++) finish(g)
    assert.ok(s.hot && s.press && !s.rush)
    for (const p of g.players) p.x = center(s.holes[0])
    s.age = s.press.at
    tick(g)
    assert.equal(piercing(s), false)
    while (!s.rearmed && s.volley < s.rounds) {
      s.age = s.fireAt + s.volley * s.cadence
      tick(g)
    }
    assert.ok(s.rearmed)
    assert.equal(piercing(s), true)
    const count = g.enemy.length
    assert.ok(count && s.fireAt - s.age >= 0.74 - 1e-8)
    s.age = s.fireAt
    tick(g)
    assert.ok(g.enemy.length > count)
    assert.ok(g.enemy.slice(0, count).every((b) => !b.piercing))
    assert.ok(g.enemy.slice(count).every((b) => b.piercing === true))
  }
})

test('Late Main Line orange rounds pierce even a full deck shield', () => {
  const g = setup('queen', 12),
    s = g.show
  while (!deckOnly(s, s.index + 1)) finish(g)
  finish(g, { taps: 3 })
  assert.ok(s.hot && s.axis === 'x' && deckOnly(s))
  for (const p of g.players) {
    p.x = center(s.holes[0])
    p.y = deckEdge
    hitFor(g, p, 2)
    hitFor(g, p, 0)
    const hp = p.hp
    p.inv = 0
    api.hurt(g, p, 0, 2, 'return')
    assert.equal(p.hp, hp - 2)
    api.hurt(g, p, 0, 2, 'return')
    assert.equal(p.hp, hp - 2, 'normal hit immunity still applies')
    p.y = deckEdge - 1
    assert.equal(rallyDamage(s, p, 2, 'return'), 2)
    p.y = deckEdge
    p.x = stripe(s)
    assert.equal(rallyDamage(s, p, 2, 'return'), 2)
    assert.equal(rallyDamage(s, p, 2, 'wave'), 2)
    assert.equal(rallyDamage(s, p, 2, 'press'), 2)
  }
})

test('A rematch before the first scheduled rival teaches the opening and pays no extra scrap', () => {
  const g = setup('twins', 5),
    s = g.show
  assert.ok(s.intro && !s.rush && !s.guns.length)
  while (g.show) finish(g, { counter: true })
  assert.ok(!g.rally)
})

test('Each pilot gets their own movement, release, tap and confirmation cue at full speed', () => {
  const g = setup('queen', 12)
  const s = g.show
  const [a, b] = g.players
  finish(g)
  finish(g)
  assert.equal(s.axis, 'x')
  const [l, r] = s.holes[1]
  const y = s.cross.bands[0].hi === 244 ? 140 : 218
  Object.assign(a, { x: l - 1, y, fireHeld: true })
  Object.assign(b, { x: r + 1, y, fireHeld: false })
  assert.equal(chimeCall(s, a), 'GO RIGHT')
  assert.equal(chimeCall(s, b), 'GO LEFT')
  a.x = b.x = (l + r) / 2
  assert.equal(chimeCall(s, a), 'RELEASE')
  assert.equal(chimeCall(s, b), 'READY')
  s.chimed = true
  assert.equal(chimeCall(s, a), 'RELEASE')
  assert.equal(chimeCall(s, b), 'TAP FIRE')
  answer(g, b)
  assert.equal(chimeCall(s, b), 'SET')
  b.y = center([s.cross.bands[0].lo, s.cross.bands[0].hi])
  assert.equal(chimeCall(s, b), y === 140 ? 'JUMP' : 'DROP')
  s.hit = 2
  assert.equal(chimeCall(s, b), 'MISSED')
  a.hp = 0
  assert.equal(chimeCall(s, a), 'DOWN')
})

test('A dodge without a tap protects only the matching seat and earns no counter', () => {
  for (const level of [4, 6, 7, 12, 18]) for (const id of [0, 1]) {
    const g = setup('queen', level)
    finish(g)
    finish(g, { hit: 1 << (1 - id) })
    assert.equal(g.show.cover, 1 << id)
    assert.equal(g.show.returned, 0)
    assert.equal(g.show.hot, true)
    assert.equal(g.show.bothSafe, false)
  }
})

test('The press spares the exact roof edge and overlapping columns never double-hit', () => {
  for (const [level, sweepCut, gunCut] of [
    [4, undefined, undefined],
    [6, 125, 145],
    [7, 145, 145],
    [12, 125, 145],
    [18, 125, 145],
  ]) {
    for (const [job, index, cut] of [
      ['queen', 2, sweepCut],
      ['twins', 3, gunCut],
    ]) {
      const g = setup(job, level)
      const s = g.show
      while (s.index < index) finish(g)
      assert.equal(!!s.rush, index === 2)
      assert.equal(s.press.cut, cut, `leg ${level}, ${job}`)
      const [a, b] = g.players
      a.x = center(s.holes[0])
      a.y = cut ?? 30
      assert.equal(inPress(s, a), false)
      if (cut) a.y -= 0.01
      assert.equal(inPress(s, a), !!cut)
      b.x = stripe(s)
      b.y = 50
      assert.equal(inPress(s, b), true)
      const hp = [a.hp, b.hp]
      s.age = s.press.at - 1 / 120
      tick(g)
      assert.equal(hp[0] - a.hp, cut ? s.press.force : 0)
      assert.equal(hp[1] - b.hp, s.press.force)
      assert.equal(s.hit, 0, 'the press does not count as the final flash')
      a.inv = b.inv = 0
      tick(g)
      assert.equal(hp[0] - a.hp, cut ? s.press.force : 0)
      assert.equal(hp[1] - b.hp, s.press.force)
    }
  }
})

test('Opening orange rounds need both parries to block an exposed hit. A press still lands', () => {
  for (const level of [4, 6, 7, 12, 18]) {
    const g = setup('twins', level)
    const s = g.show
    while (s.index < 3) finish(g, { hit: 3 })
    const pilot = g.players[0]
    pilot.y = 50
    for (const mask of [0, 1, 2, 3]) {
      s.parried = mask
      assert.equal(rallyDamage(s, pilot, 2, 'return'), s.intro && mask === 3 ? 0 : 2)
      assert.equal(rallyDamage(s, pilot, 2, 'press'), 2)
    }
    finish(g)
    if (g.show) assert.equal(s.parried, 0)
    else assert.equal(s.index, s.count)
  }
})

test('Opening Max cover softens orange rounds and only Express caps them at two hearts lost', () => {
  for (const level of [4, 6]) {
    const g = setup('twins', level)
    const s = g.show
    while (s.index < 3) finish(g)
    const [goldFirst, orangeFirst] = g.players
    for (const p of g.players) {
      if (s.axis === 'x') p.x = center(s.holes[0])
      p.y = deckEdge
      assert.ok(inCover(s, p))
    }
    hitFor(g, goldFirst, level === 4 ? 1 : 2)
    hitFor(g, goldFirst, 0)
    hitFor(g, goldFirst, 1, 'return')
    hitFor(g, goldFirst, level === 4 ? 0 : 1, 'return')
    hitFor(g, orangeFirst, 1, 'return')
    hitFor(g, orangeFirst, 1, 'return')
    hitFor(g, orangeFirst, level === 4 ? 0 : 1, 'return')
    hitFor(g, orangeFirst, 0)
  }
})

test('Every later Max shield catches waves and repeated gold. Orange and presses always pierce', () => {
  for (const level of [7, 12, 18]) {
    const g = setup('twins', level)
    const s = g.show
    finish(g)
    finish(g)
    while (g.show) {
      const p = g.players[0]
      p.y = deckEdge
      if (s.axis === 'x') p.x = center(s.holes[0])
      assert.ok(s.hot && inCover(s, p))
      assert.equal(s.lost[p.id], 0)
      for (const lost of [0, 1, 2, 4]) {
        s.lost[p.id] = lost
        const where = `leg ${level}, strike ${s.index + 1}, ${lost} HP lost`
        assert.equal(rallyDamage(s, p, 2, 'gold'), lost ? 0 : 2, `gold, ${where}`)
        assert.equal(rallyDamage(s, p, 2, 'wave'), 0, `wave, ${where}`)
        assert.equal(rallyDamage(s, p, 2, 'return'), 2, `orange, ${where}`)
        assert.equal(rallyDamage(s, p, 2, 'press'), 2, `press, ${where}`)
      }
      // Earn the next deck shield without ending the exchange on four counters.
      s.missed = true
      finish(g, { taps: 3 })
    }
  }
})

test('Rival Armor loads on strike three for both seats without changing the rival or the timing', () => {
  for (const level of [4, 6, 7, 12, 18]) {
    for (const job of midbosses) {
      const regular = setup(job, level)
      const assisted = setup(job, level, 2, false, true)
      for (const g of [regular, assisted]) {
        assert.equal(g.show.plates, undefined)
        finish(g)
        assert.equal(g.show.plates, undefined)
        finish(g)
      }
      assert.equal(regular.show.plates, undefined)
      const { plates, plateMax, ...attack } = assisted.show
      assert.equal(plateMax, { 4: 3, 6: 3, 7: 4, 12: 6, 18: 7 }[level])
      assert.deepEqual(plates, [plateMax, plateMax])
      assert.deepEqual(attack, regular.show)
      assert.deepEqual(regular.players.map(p => p.hp), assisted.players.map(p => p.hp))
    }
  }
  const solo = setup('queen', 6, 1, false, true)
  assert.equal(solo.rivalArmor, false)
  finish(solo)
  finish(solo)
  assert.equal(solo.show.plates, undefined)
})

test('Cover, invulnerability and gear resolve before armor. A dent costs the counter and keeps recoil', () => {
  const g = setup('queen', 12, 2, false, true)
  const [pilot, other] = g.players
  finish(g)
  finish(g)
  const s = g.show
  const n = s.plateMax
  const hp = pilot.hp
  pilot.y = 225
  pilot.x = center(s.holes[0])
  assert.ok(inCover(s, pilot))
  api.hurt(g, pilot, 0, 2, 'wave')
  assert.deepEqual(s.plates, [n, n])
  g.m.shield = 1
  api.hurt(g, pilot, 0, 2, 'return')
  assert.ok(pilot.shield && pilot.inv)
  assert.deepEqual(s.plates, [n, n])
  pilot.inv = 0
  api.hurt(g, pilot, 0, 2, 'return')
  assert.ok(pilot.inv && pilot.vy < 0 && pilot.vx > 0)
  assert.ok(s.missed)
  assert.equal(pilot.hp, hp)
  assert.equal(g.hitsTaken, 1)
  assert.equal(g.damageTaken, 0)
  assert.equal(s.lost[0], 2)
  api.hurt(g, pilot, 0, 2, 'return')
  assert.deepEqual(s.plates, [n-1, n])
  pilot.inv = 0
  api.hurt(g, pilot, 0, 2, 'gold')
  assert.deepEqual(s.plates, [n-1, n])
  finish(g, { taps: 3 })
  assert.equal(s.returned, 0)
  assert.deepEqual(s.plates, [n-1, n])
  assert.ok(other.hp)
})

test('No plate refresh on a down, recovery or another strike. A depleted rack cannot borrow from P2', () => {
  const g = setup('queen', 18, 2, false, true)
  const [p, q] = g.players
  finish(g)
  finish(g)
  const s = g.show
  const hp = p.hp
  for (let i = 0; i < s.plateMax; i++) {
    p.inv = 0
    api.hurt(g, p, 0, 2, 'press')
  }
  assert.equal(p.hp, hp)
  assert.deepEqual(s.plates, [0, s.plateMax])
  p.hp = 0
  finish(g)
  p.hp = hp
  p.inv = 0
  api.hurt(g, p, 0, 2, 'return')
  assert.equal(p.hp, hp-2)
  assert.deepEqual(s.plates, [0, s.plateMax])
  assert.ok(q.hp)
})
