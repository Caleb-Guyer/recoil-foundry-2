import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { addFoe, stage, start } from '../run.js'
import { damage, step, validMark } from '../sim.js'
import { technique } from '../onboarding.js'

function ride(crew = 1, firstStops = true, seed = 396542) {
  return start(seed, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true,
    { difficulty: 0, firstStops })
}
function action(g, p) {
  return technique(g, p, g.foes.find(e => e.uid === p.target && validMark(g, e)))
}
function flat(g) {
  for (const k of ['foes', 'tiles', 'drops', 'traps', 'gates', 'track', 'gaps']) g[k] = []
  return g.players[0]
}
const advance = (g, frames, u) => {
  for (let i = 0; i < frames; i++) step(g, [{ ...blank(), ...u }])
}
test('the hound offers a real kick before jumping or clearing a gate and the wreck flies', () => {
  for (const count of [1, 2]) {
    const g = ride(count)
    for (let t = 0; t < 36; t++) step(g, g.players.map(() => ({ ...blank(), fire: true })))
    // Both target the same wreck. The forward pilot is closer at spawn.
    const p = g.players[count - 1]
    assert.equal(g.done, 0)
    assert.equal(p.jumps, 0)
    assert.equal(action(g, p), 'kick')
    assert.equal(g.players.filter(q => action(g, q) === 'kick').length, 1)
    const e = g.foes.find(f => f.uid === p.target)
    assert.equal(e.kind, 'hound')
    const before = g.scrap
    for (let t = 0; t < 8 && !p.kicks; t++)
      step(g, g.players.map(q => ({ ...blank(), kick: q === p })))
    assert.equal(p.kicks, 1)
    assert.ok(g.wrecks.some(w => w.p === p && w.hits.includes(e.uid)))
    assert.equal(g.scrap, before + 3)
    assert.equal(action(g, p), 'lift')
    assert.equal(p.springs, 1)
  }
})

test('a dash, a spent spring and an expired wreck do not teach a kick', () => {
  const g = ride()
  const p = flat(g)
  advance(g, 1, { kick: true, angle: 0 })
  assert.equal(p.kicks, 0)
  assert.equal(g.scrap, 0)
  p.shots = 1
  const e = addFoe(g, 'hound', p.x + 50, p.y)
  damage(g, e, 1000, p)
  p.target = e.uid
  assert.notEqual(action(g, p), 'kick')
  p.dashCD = 0
  p.springs = 0
  assert.notEqual(action(g, p), 'kick')
  p.springs = 1
  assert.equal(action(g, p), 'kick')
  e.hot = 0.1
  assert.notEqual(action(g, p), 'kick')
  e.hot = 0
  assert.notEqual(action(g, p), 'kick')
})

test('both starting weapons can follow the arc up to the real bag in a live fight', () => {
  for (const [crew, seat] of [[1, 0], [2, 0], [2, 1]]) for (const delay of [0, 8, 16]) {
    const g = ride(crew)
    const p = g.players[seat]
    const loot = g.drops.filter(d => d.x < 448)
    assert.equal(loot.length, 4)
    let t = -1
    let cue = false
    for (let i = 0; i < 240 && t < 100; i++) {
      if (action(g, p) === 'lift') cue = true
      if (p.x >= 220 && t < 0) t = 0
      const u = g.players.map(() => ({ ...blank(), move: 1, fire: true }))
      if (t >= 0) {
        Object.assign(u[seat], { jump: !t, hold: t < 14, drop: t === delay,
          down: t >= delay && t < delay + 45 })
        t++
      }
      step(g, u)
    }
    assert.ok(cue && p.recoilLift)
    assert.ok(loot.every(d => !g.drops.includes(d)))
    assert.notEqual(action(g, p), 'lift')
    for (const other of g.players.filter(q => p !== q)) assert.ok(!other.recoilLift)
  }
})

test('deliberate recoil requires a fired shot and ascent, then pays once across stops', () => {
  for (const aim of [{ down: true }, { angle: Math.PI / 2 }]) {
    const g = ride()
    const p = flat(g)
    advance(g, 1, { ...aim, fire: true, jump: true, hold: true })
    assert.ok(!p.recoilLift)
    advance(g, 15, { hold: true })
    assert.ok(p.recoilLift)
    assert.equal(g.scrap, 3)
    stage(g, { job: 'locks', scene: 0, mod: 'normal' })
    flat(g)
    advance(g, 1, { ...aim, fire: true, jump: true, hold: true })
    advance(g, 15, { hold: true })
    assert.equal(g.scrap, 3)
  }
  const ordinary = ride(1, false)
  flat(ordinary)
  advance(ordinary, 1, { down: true, fire: true, jump: true, hold: true })
  advance(ordinary, 15, { hold: true })
  assert.equal(ordinary.scrap, 0)
})

test('automatic aim, jump alone, ground fire and cooldown are not proof of recoil flight', () => {
  for (const kind of ['auto', 'jump', 'ground', 'cooldown']) {
    const g = ride()
    const p = flat(g)
    if (kind === 'auto') {
      p.y = 115
      p.ground = false
      addFoe(g, 'lock', p.x, 225)
    }
    if (kind === 'cooldown') p.ready = 1
    advance(g, 1, { jump: kind !== 'ground', down: kind !== 'auto', hold: true, fire: kind !== 'jump' })
    advance(g, 15, { hold: true })
    assert.ok(!p.recoilLift && !p.liftTrial, kind)
    assert.equal(g.scrap, 0)
  }
})

test('no opening side job penalizes the moves being taught', () => {
  for (let i = 0; i < 40; i++) {
    const g = ride(1 + i % 2, true, 2582 + i * 297)
    for (let n = 1; n <= 3; n++) {
      if (n > 1) stage(g, { job: 'locks', scene: 0, mod: 'normal' })
      assert.notEqual(g.contract, 'boots')
    }
  }
})
