import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { step, damage } from '../sim.js'
import { fresh, blank } from '../catalog.js'
import { act, model } from '../session.js'
test('Each order of brake controls prevents skipping and allows a clean finish', () => {
  const types = ['baron', 'twins', 'marshal']
  for (let first of types)
    for (let second of types)
      if (first !== second) {
        const g = start(371, ['rivet'], fresh())
        g.firstBoss = first
        g.secondBoss = second
        g.level = g.totalLegs - 1
        stage(g, { job: 'boss', scene: 6, mod: 'normal' })
        const p = g.players[0],
          e = g.foes[0]
        for (let kind of [first, second]) {
          damage(g, e, 99999, p)
          assert.equal(g.brake.origin, kind)
          const hp = e.hp
          damage(g, e, 99999, p)
          assert.equal(e.hp, hp)
          p.x = g.brake.x
          p.y = g.brake.y
          for (let i = 0; i < 9; i++) step(g, [blank()])
          assert.equal(g.brake, null)
          assert.ok(e.duel)
          // Isolate the handle order from the recoil tests in runaway.test.
          p.inv = 7
          for (let n = 0; e.duel && n < 345; n++) step(g, [blank()])
          assert.equal(e.duel, null)
          p.inv = 0
        }
        damage(g, e, 99999, p)
        assert.ok(e.heart)
        p.inv = 4
        for (let n = 0; n < 170 && !e.heart.ready.every(Boolean); n++) step(g, [blank()])
        assert.ok(e.heart.ready.every(Boolean))
        p.inv = 0
        for (p.y of [90, 222]) damage(g, e, e.max, p)
        assert.equal(e.hp, 0)
        // The engine is scrap but the crew still has to escape all five doors.
        for (let i = 0; i < 250 && g.finale?.phase !== 3; i++) step(g, [blank()])
        assert.equal(g.mode, 'play')
        assert.equal(g.finale.phase, 3)
        assert.equal(g.profile.bosses, 0)
        for (let i = 0; i < 570 && g.mode === 'play'; i++) {
          const dx = g.finale.gaps[0].x - p.x
          step(g, [{ ...blank(), move: Math.abs(dx) > 10 ? Math.sign(dx) : 0 }])
        }
        assert.ok(g.finale.escaped)
        assert.equal(g.mode, 'win')
        assert.equal(g.profile.bosses, 1)
      }
})
test('Saving a leg and resuming preserves gear and linked targets', () => {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, s) => (data[k] = s) }
  let a = model()
  for (let k of [
    'Enter',
    'Enter',
    'Enter',
    'Enter',
    'Escape',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'Enter',
  ])
    act(a, k)
  assert.equal(a.screen, 'title')
  act(a, 'Enter')
  assert.equal(a.screen, 'play')
  const seed = a.g.seed
  let b = model()
  act(b, 'ArrowDown')
  act(b, 'Enter')
  assert.equal(b.screen, 'replace')
  act(b, 'Enter')
  assert.equal(b.g.seed, seed)
  assert.deepEqual(b.g.m, a.g.m)
  for (let gate of b.g.gates) assert.ok(b.g.foes.includes(gate.target))
})
