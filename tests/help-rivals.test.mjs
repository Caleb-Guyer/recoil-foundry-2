import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, home, midbosses, bosses } from '../catalog.js'
import { api } from '../sim.js'
import { observeRun } from '../instinct.js'
import { answer, chimeWindow, stripeExchange as exchange, inBand } from '../showdown.js'
import { rivalCue, showBar } from '../show-view.js'
import { guardable, waveSpeed } from '../rush.js'
import { danger } from '../raids.js'
import { opening } from '../boss-pressure.js'
import { mint } from '../ink.js'

function fight(job, level, seats, assist = true) {
  const g = start(88806, Array(seats).fill('rivet'), fresh(), false, false, {
    totalLegs: [4, 7].includes(level) ? 10 : 24,
  })
  g.level = level - 1
  g.difficulty = assist === true ? 0 : 2
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = 2
  observeRun(g)
  for (const e of g.foes) if (e.boss) e.hp = Math.ceil(0.45 * e.max)
  return g
}

// Isolate the attack clock. Skipping all taps exercises every strike.
const clock = { ...api, hurt() {} }
const advance = (g) => exchange(g, clock, () => assert.fail('unexpected kill'))

test('Boss help separates waves, presses, volleys and counters on all seven rivals', () => {
  for (const job of midbosses)
    for (const level of [4, 6, 7, 12, 18])
      for (const seats of [1, 2]) {
        const g = fight(job, level, seats)
        advance(g)
        const s = g.show
        assert.equal(s.guns.length, 0)
        assert.equal(s.rush, null)
        assert.equal(s.cross, null)
        assert.ok(s.lead >= 1.8)
        assert.equal(s.count, (seats === 2 ? 6 : s.early ? 4 : 5) + Number(level === 18))
        while (g.show) {
          const i = s.index
          assert.equal(s.rally, seats === 2 && i >= 2)
          if (s.axis === 'x') {
            assert.ok(s.holes.length >= 2)
            for (const [l, r] of s.holes) {
              assert.ok(r - l >= (l && r < 512 ? 72 : 43))
              assert.ok(!s.bands.some((b) => b.lo < r && b.hi > l))
            }
          }
          if (s.rush) {
            assert.equal(s.guns.length, 0)
            const [first, back] = s.rush.waves
            assert.ok(first.start >= 1)
            assert.ok(s.lead - s.rush.end >= 1.2)
            if (s.rally) {
              assert.equal(first.from, -back.from)
              assert.notEqual(first.parry, back.parry)
              if (s.press) {
                assert.ok(s.press.at - (first.start + first.span) >= 0.8)
                assert.ok(back.start - s.press.at >= 0.8)
              }
            }
          } else if (i) {
            assert.ok(s.guns.length && s.guns.length <= seats)
            assert.equal(new Set(s.guns.map((q) => q.axis)).size, 1)
            assert.ok(s.rounds <= 2)
            assert.ok(s.fireAt - (s.press?.at ?? 0) >= 1)
          }
          while (g.show && s.index === i) {
            advance(g)
            assert.equal(s.rearmed, false)
            if (s.chimed) {
              assert.ok(!s.rush && !s.guns.length)
              assert.ok(!g.enemy.some((b) => b.reply))
              assert.ok(!s.press || s.press.done)
            }
          }
        }
        assert.equal(s.index, s.count)
        assert.equal(s.returned, 0)
      }
})

test('The painted mint window, cue and valid trigger agree. Standard stays at 350 ms', () => {
  for (const [setting, window] of [[true, 0.55], [false, 0.35], ['true', 0.35]]) {
    const g = fight('baron', 6, 2, setting)
    advance(g)
    const s = g.show
    assert.equal(chimeWindow(s), window)
    const bells = []
    const c = {
      fillRect(x, y, w, h) {
        if (y === 259 && w === 2 && h === 4 && this.fillStyle === mint) bells.push(x)
      },
    }
    showBar(c, g, rivalCue(g))
    assert.deepEqual(bells, [109 + Math.round(394 * (1 - window / s.lead))])
    s.age = s.lead - window - api.dt * 1.5
    advance(g)
    for (const p of g.players) {
      const [l, r] = s.holes[p.id]
      p.x = (l + r) / 2
      assert.equal(inBand(s, p), false)
      answer(g, p)
    }
    assert.equal(s.flags, 0)
    advance(g)
    assert.equal(rivalCue(g).action, 'TAP FIRE')
    for (const p of g.players) answer(g, p)
    assert.equal(s.flags, 3)
    while (s.index === 0) advance(g)
    assert.equal(s.returned, 1)
  }
})

test('Assisted kick gets more time against a gold wave but cannot cancel an armored edge', () => {
  const w = { from: 1, r: 20, span: 0.89, x: 40, low: true, parry: true }
  const p = { id: 0, hp: 3, y: 224, x: w.x + w.r + 0.25 * waveSpeed(w), springs: 2, dashCD: 0 }
  const s = { rush: { waves: [w] } }
  assert.equal(guardable(s, p), undefined)
  s.easyTier = true
  assert.equal(guardable(s, p), w)
  w.parry = false
  assert.equal(guardable(s, p), undefined)
})

test('Help suppresses backup in boss fights and finales but leaves reprisal tickets intact', () => {
  for (const job of bosses) {
    const g = fight(job, 18, 2)
    g.support = ['marshal']
    g.raidAt = 0
    g.clock = 4
    danger(g, g.players, api)
    assert.equal(g.raidEvent, null)
    assert.equal(g.raidCount, 0)
    if (midbosses.includes(job)) assert.ok(opening(g, g.players[0], 0.8) >= 1)
    g.difficulty = 2
    danger(g, g.players, api)
    assert.equal(g.raidEvent?.kind, 'marshal')
    if (midbosses.includes(job)) assert.equal(opening(g, g.players[0], 0.8), 0)
  }
  const g = fight('baron', 12, 1)
  stage(g, { job: 'ride', scene: 0, raid: 'marshal', mod: 'normal' })
  g.clock = 4
  danger(g, g.players, api)
  assert.equal(g.raidEvent?.kind, 'marshal')
})
