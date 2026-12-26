import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { step, api } from '../sim.js'
import { blank, fresh, home } from '../catalog.js'
import { pilotOrder, rivalCue, showField } from '../show-view.js'
import { observeRun } from '../instinct.js'
import { exchange } from '../showdown.js'
import { rivalAct } from '../rival-act.js'
import { trioKick, trioStart } from '../showdown-trio.js'
import { cream, mint, red } from '../ink.js'

function fight(job, seats = 1, level = 6, difficulty = 0, paired = false, x = 158) {
  const g = start(563452, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true, {
    difficulty,
    totalLegs: 24,
    firstStops: true,
  })
  g.level = level - 1
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = g.time = 2
  g.drops = []
  for (const p of g.players) {
    p.x = p.id ? 512 - x : x
    p.hp = p.max
  }
  for (let t = 0; t < 60; t++) observeRun(g)
  const bosses = g.foes.filter((b) => b.boss)
  for (const [i, b] of bosses.entries()) b.hp = paired || !i ? Math.ceil(b.max * 0.45) : 0
  exchange(g, api, assert.fail, rivalAct)
  assert.ok(g.show.act)
  return g
}
function order(g, i = 0) {
  return pilotOrder(g.show, g.players[i], rivalCue(g))
}
function until(g, stop) {
  for (let f = 0; f < 450; f++) {
    if (stop()) return
    step(g, g.players.map(blank))
  }
  assert.fail('timed out')
}
test('One pilot returns a shared bomb. Simultaneous kicks only spend one spring', () => {
  const g = fight('baron', 2, 6, 0, false, 256),
    t = g.show.trio
  assert.equal(t.bombs.length, 1)
  until(g, () => order(g) === 'KICK')
  const hp = g.players.map((p) => p.hp)
  step(
    g,
    g.players.map(() => ({ ...blank(), kick: true })),
  )
  assert.equal(t.won, true)
  assert.equal(t.points, 1)
  assert.equal(
    g.players.reduce((v, p) => v + p.springs, 0),
    3,
  )
  assert.ok(t.bombs[0].back)
  until(g, () => t.bombs[0].spent)
  assert.deepEqual(
    g.players.map((p) => p.hp),
    hp,
  )
})
test("The Baron's fuse stays put, misses a sidestep and only detonates once", () => {
  for (const evade of [false, true]) {
    const g = fight('baron'),
      p = g.players[0],
      b = g.show.trio.bombs[0]
    const x = b.x,
      y = b.y,
      hp = p.hp
    for (let f = 0; f < 200 && !b.spent; f++) {
      assert.equal(b.x, x)
      assert.equal(b.y, y)
      p.inv = 0
      step(g, [{ ...blank(), move: evade && f > 21 ? 1 : 0 }])
    }
    assert.equal(b.spent, true)
    assert.equal(p.hp, hp - (evade ? 0 : 1))
  }
})
test('Spiked charges cannot be kicked. Late escort shells give a pilot at either wall time to jump', () => {
  const g = fight('baron', 2, 18, 2, false, 8),
    s = g.show
  s.index = 2
  trioStart(g, s, g.foes[0], api)
  const t = s.trio
  assert.equal(t.fragments.length, 2)
  for (const f of t.fragments)
    for (const p of g.players) assert.ok(f.start + Math.abs(f.from - p.x) / f.speed >= 0.84)
  until(g, () => t.spike)
  assert.equal(t.fragments.length, 4)
  assert.ok(t.fragments.every((f) => f.start === t.fuse))
  for (const p of g.players) {
    p.springs = 2
    assert.equal(trioKick(g, s, p), false)
  }
})
test('A timed jump launches the rider back up and buckles the charging wheel. Standing still takes the hit', () => {
  for (const jump of [false, true]) {
    const g = fight('twins'),
      p = g.players[0],
      t = g.show.trio,
      hp = p.hp
    until(g, () => order(g) === 'JUMP')
    for (let i = 0; i < 9; i++) step(g, [blank()])
    for (let i = 0; i < 100 && !t.crash && p.hp === hp; i++)
      step(g, [{ ...blank(), jump: jump && !i, hold: jump }])
    assert.equal(!!t.crash, jump)
    assert.equal(p.hp, hp - (jump ? 0 : 1))
    if (jump) assert.ok(p.vy < 0 && t.points === 1)
  }
})
test('Surviving wheel charges alone. Two active wheels alternate cleanly', () => {
  for (const paired of [false, true]) {
    const g = fight('twins', 1, 6, 0, paired)
    const t = g.show.trio,
      uid = t.uid
    until(g, () => t.turn === 1)
    assert.equal(uid !== t.uid, paired)
  }
})
test('Landing changes the local jump arrow without resetting the Twins warning or rail', () => {
  const g = fight('twins', 2)
  until(g, () => order(g) === 'JUMP')
  const t = g.show.trio
  function landing(action, tone) {
    g.players[0].ground = false
    const before = rivalCue(g)
    assert.notEqual(before.calls[0], 'JUMP')
    g.players[0].ground = true
    const after = rivalCue(g)
    assert.equal(after.calls[0], 'JUMP')
    for (const cue of [before, after]) {
      assert.equal(cue.action, action)
      assert.equal(cue.tone, tone)
    }
    assert.equal(before.progress, after.progress)
  }
  landing('STOMP THE SAW', cream)
  t.aux = { blades: [{ x: 472, y: 42 }], start: 1 }
  landing('DODGE THE CUTTERS', cream)
  t.rim = { rays: [{}], at: g.show.age - t.start + 0.45, heavy: true }
  landing('DODGE THE SHARDS', red)
})
test('Marshal teaches the tap before the glint and signals the exact frame in mint', () => {
  const g = fight('marshal', 2)
  const t = g.show.trio
  for (let f = 0; f < 150 && !t.online; f++) {
    const cue = rivalCue(g)
    assert.equal(cue.action, 'TAP FIRE ON MINT')
    assert.equal(cue.tone, cream)
    step(g, [blank(), { ...blank(), fire: true }])
  }
  assert.ok(t.online)
  const live = rivalCue(g)
  assert.equal(live.action, 'TAP FIRE ON MINT')
  assert.equal(live.tone, mint)
  assert.deepEqual(live.calls, ['TAP FIRE', 'RELEASE'])
  step(g, [{ ...blank(), fire: true }, blank()])
  assert.deepEqual(rivalCue(g).calls, ['CLEAR', 'TAP FIRE'])
  step(g, [blank(), { ...blank(), fire: true }])
  assert.equal(rivalCue(g).action, 'DISARMED')
})
test('Marshal glint requires a fresh tap, even when reloading. Only that line is cut', () => {
  const g = fight('marshal', 2),
    t = g.show.trio,
    hp = g.players.map((p) => p.hp)
  const aimed = t.lines.map((l) => l.theta)
  for (const p of g.players) p.ready = 10
  for (let f = 0; f < 150 && !t.online; f++) step(g, [blank(), { ...blank(), fire: true }])
  assert.deepEqual(
    t.lines.map((l) => l.theta),
    aimed,
  )
  assert.equal(order(g), 'TAP FIRE')
  assert.equal(order(g, 1), 'RELEASE')
  for (let f = 0; f < 60 && !t.fired; f++)
    step(g, [
      { ...blank(), fire: true },
      { ...blank(), fire: true },
    ])
  assert.deepEqual(
    t.lines.map((l) => l.cut),
    [true, false],
  )
  assert.deepEqual(
    g.players.map((p) => p.hp),
    [hp[0], hp[1] - 1],
  )
})
test('A red draw is a dodge, with a separate mint signal and new sights afterward', () => {
  const g = fight('marshal', 2, 18, 3)
  const s = g.show
  s.index = 2
  trioStart(g, s, g.foes[0], api)
  const t = s.trio
  assert.equal(rivalCue(g).action, 'DODGE THE RED SHOT')
  const lines = t.lines
  until(g, () => t.fanned)
  assert.equal(t.online, false)
  assert.equal(t.lines, lines)
  until(g, () => t.online)
  assert.notEqual(t.lines, lines)
  step(
    g,
    g.players.map(() => ({ ...blank(), fire: true })),
  )
  assert.ok(t.won && t.points === 1)
})
test('Solo and co-op encounters support full movement and stay within the HUD budget', () => {
  const c = {
    fillRect(x, y, w, h) {
      assert.ok(Number.isFinite(x + y + w + h))
    },
  }
  for (const job of ['baron', 'marshal', 'twins'])
    for (const seats of [1, 2]) {
      const g = fight(job, seats, seats === 2 ? 18 : 6, seats === 2 ? 2 : 0)
      const s = g.show
      let f = 0
      for (const p of g.players) p.hp = p.max = 100
      while (g.show) {
        assert.ok(++f < 65 * 60)
        const cue = rivalCue(g)
        assert.ok(cue.progress >= 0 && cue.progress <= 1 && cue.action.length <= 19)
        assert.equal(s.gate, undefined)
        if (f % 15 === 0) showField(c, g)
        step(
          g,
          g.players.map((p, i) => ({
            ...blank(),
            move: Math.sign(Math.sin(f / 60 + i)),
            jump: f % 129 === 0,
            hold: f % 129 < 42,
          })),
        )
        g.sounds.length = 0
      }
      assert.equal(g.showDone, true)
    }
})
