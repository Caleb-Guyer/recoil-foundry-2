import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, home } from '../catalog.js'
import { intel, observeRun } from '../instinct.js'
import { outside, stepOutside, drawOutside, outsideDamage } from '../outsiders.js'
const ctx = {
  save() {},
  restore() {},
  translate() {},
  scale() {},
  beginPath() {},
  rotate() {},
  clip() {},
  rect() {},
  fillRect(x, y, w, h) {
    assert.ok(Number.isFinite(x + y + w + h))
  },
}
function fight(job, habit, seed = 103) {
  const g = start(seed, ['rivet'], fresh(), false, false)
  const [p] = g.players
  g.level = 17
  for (let i = 0; i < 108; i++) {
    p.x = habit === 'run' ? 25 + 3 * i : 106
    p.vx = habit === 'run' ? 180 : 0
    p.y = habit === 'fly' ? 92 : 234
    if (habit === 'kick' && i % 44 === 0) p.kicks++
    observeRun(g)
  }
  stage(g, { job, scene: home[job], mod: 'normal' })
  const [e] = g.foes
  const hurt = [],
    warn = [],
    shots = []
  const api = {
    hurt: (_, who) => hurt.push(who.id),
    warn: (_, x, y, u, v) => warn.push({ x, y, u, v }),
    shot: (_, x, y, angle) => shots.push({ x, y, angle }),
  }
  const tick = () => {
    observeRun(g)
    stepOutside(g, e, p, 1 / 60, api)
  }
  const until = (mode) => {
    for (let f = 0; f < 1080 && e.mode !== mode; f++) tick()
    assert.equal(e.mode, mode)
  }
  const rng = g.rng
  tick()
  assert.equal(g.rng, rng)
  assert.ok(e.tactic)
  assert.equal(hurt.length, 0)
  drawOutside(ctx, g, e, 0)
  return { g, e, p, hurt, warn, shots, tick, until }
}
function get(job, habit, match) {
  for (let i = 0; i < 64; i++) {
    const f = fight(job, habit, i + 1)
    if (match(f)) return f
  }
  assert.fail('No ' + habit + ' response from ' + job)
}
for (const job of Object.keys(outside))
  test(
    job +
      ' reads the previous leg before committing an opener, without changing health or draft rolls',
    () => {
      const alternate = job === 'queen' || job === 'oracle' ? 'run' : 'fly'
      const { e, g, p } = get(
        job,
        'camp',
        (f) => f.e.mode !== fight(job, alternate, f.g.seed).e.mode,
      )
      const other = fight(job, alternate, g.seed)
      const copy = fight(job, 'camp', g.seed)
      assert.equal(intel(g, p).dx, 0)
      assert.equal(other.g.players[0].x, p.x)
      assert.equal(other.g.players[0].y, p.y)
      assert.equal(other.e.hp, e.hp)
      assert.deepEqual(copy.e, e)
      assert.notEqual(other.e.tactic, e.tactic)
    },
  )
test('Bell Diver warns the second bank early, leaves a gap, and permits an immediate valve interruption', () => {
  const { g, e, p, tick, until, hurt } = get(
    'kraken',
    'run',
    ({ e }) => e.mode === 'bubbles' && e.secondWave.length,
  )
  const lanes = e.lanes.slice()
  for (let i = 1; i < lanes.length; i++) assert.ok(lanes[i] - lanes[i - 1] >= 74)
  p.x = e.secondWave[0]
  until('harpoons')
  for (let i = 0; i < 19; i++) tick()
  drawOutside(ctx, g, e, 0)
  assert.deepEqual(hurt, [])
  assert.deepEqual(e.lanes, lanes)
  for (let i = 0; i < 8; i++) tick()
  assert.ok(hurt.length)
  const v = get('kraken', 'camp', ({ e }) => e.mode === 'valve')
  assert.ok(v.e.mark > 0)
  assert.equal(outsideDamage(v.g, v.e, 100, v.p, 'kick'), 300)
  assert.equal(v.e.mode, 'vent')
  v.until('bubbles')
})
test('Vesper moves her opening hive with the firing lane and never retargets a stinger', () => {
  const low = get('queen', 'camp', ({ e }) => e.mode === 'sow')
  const high = fight('queen', 'fly', low.g.seed)
  assert.ok(high.e.hives[0].y + 60 < low.e.hives[0].y)
  const { p, e, tick, warn, shots } = get('queen', 'run', ({ e }) => e.mode === 'stinger')
  const { x, y, u, v } = warn[0]
  p.x = 487
  while (!shots.length) tick()
  assert.equal(shots[0].x, x)
  assert.equal(shots[0].y, y)
  assert.ok(Math.abs(Math.atan2(v - y, u - x) - shots[0].angle) < 1e-6)
  assert.deepEqual(new Set(['stinger', ...e.flight]), new Set(['sow', 'comb', 'stinger']))
})
test('Star Reader paints a new line out of a campsite and locks it through the entire warning', () => {
  const { g, e, p, until, hurt } = fight('oracle', 'camp')
  until('seal')
  const chart = e.charts[0]
  assert.ok(chart.cut)
  assert.equal(Math.abs(chart.route[0][0] - chart.route.at(-1)[0]), 88)
  const locked = structuredClone(chart.route)
  p.x = 477
  hurt.length = 0
  drawOutside(ctx, g, e, 0.5)
  until('retrace')
  until('dial')
  assert.deepEqual(locked, chart.route)
  assert.deepEqual(hurt, [])
})
test('Motherlode can erupt ahead of a runner and invert the crystals against pilots who keep flying', () => {
  const runner = get('digger', 'run', ({ e }) => e.mode === 'tunnel')
  assert.ok(runner.e.dest > runner.p.x)
  const locked = runner.e.dest
  runner.p.x = 475
  runner.until('erupt')
  assert.equal(runner.e.x, locked)
  const { g, p, e, until, tick, hurt } = get('digger', 'fly', (f) => {
    if (f.e.mode !== 'tunnel') return false
    f.p.y = 77
    f.until('fissure')
    return f.e.caveIn
  })
  drawOutside(ctx, g, e, 0.25)
  p.x = e.lanes[0]
  p.y = 234
  hurt.length = 0
  until('shards')
  for (let i = 0; i < 19; i++) tick()
  assert.deepEqual(hurt, [])
  drawOutside(ctx, g, e, 0.5)
  p.y = 77
  tick()
  assert.equal(hurt.length, 1)
  until('rev')
})

test('the silk line stays still and two rounds through its hive cut it before activation', () => {
  for (const response of ['stay', 'step', 'shoot']) {
    const { g, e, p, hurt, tick } = get('queen', 'camp', ({ e }) => e.hives.some((h) => h.silk))
    const h = e.hives.find((h) => h.silk)
    const { u, v, len, span } = h.silk
    assert.ok(span >= 1)
    const s = len * 0.55
    p.x = h.x + u * s
    p.y = h.y + v * s
    for (let i = 0; i < 49; i++) tick()
    assert.equal(hurt.length, 0)
    if (response === 'step') {
      p.y -= u * 32
      p.x += v * 32
    }
    if (response === 'shoot') {
      g.shots = [
        { x: h.x, y: h.y, r: 2, p },
        { x: h.x, y: h.y, r: 2, p },
      ]
      const hp = e.hp
      // The fixture uses the regular pod hit resolver with a damage spy.
      observeRun(g)
      stepOutside(g, e, p, 1 / 60, {
        damage: (g, b, n) => (b.hp -= n),
        hurt: () => assert.fail('hit on break'),
      })
      assert.ok(e.hp < hp && !e.hives.includes(h))
      g.shots = []
    }
    for (let i = 0; i < 15; i++) tick()
    drawOutside(ctx, g, e, 0)
    if (response !== 'shoot') assert.deepEqual([h.silk.u, h.silk.v, h.silk.len], [u, v, len])
    assert.equal(hurt.length > 0, response === 'stay')
  }
})
test('rushing a stinger opener moves one nest forward and the crossing pays for it', () => {
  const { e, tick, until } = get('queen', 'run', ({ e }) => e.mode === 'stinger')
  e.hp = 0.6 * e.max
  tick()
  assert.ok(e.forwardNest && e.nestOwed)
  assert.ok(e.hives.some((h) => h.silk))
  until('sow')
  assert.equal(e.nestOwed, false)
  assert.equal(e.opener, false)
  assert.equal(e.hiveID, 1)
})
