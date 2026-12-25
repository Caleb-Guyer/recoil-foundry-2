import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { start, stage, complete, choose, claim, addFoe } from '../run.js'
import { decide } from '../signals.js'
import { api, move, step, damage } from '../sim.js'
import { circuitEdges } from '../heart.js'
import { setupApproach, stepApproach, drawApproach } from '../final-approach.js'

function departure({ totalLegs = 24, crew = 1, night = false, difficulty = 1,
  job = 'siege', coils = false, raid = null } = {}) {
  const g = start(4595, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs, difficulty })
  g.level = totalLegs === 10 ? 8 : coils ? 22 : 21
  g.line.ghost = night
  stage(g, { job, scene: 0, mod: 'normal', raid })
  return g
}

test('Midnight Junction changes the last ordinary stops on both routes, then yields to the engine', () => {
  for (const totalLegs of [10, 24]) for (const crew of [1, 2]) for (const night of [false, true]) {
    const g = start(7315, Array(crew).fill('rivet'), fresh(), false, false, { totalLegs })
    const seen = []
    for (let i = 1; i < totalLegs; i++) {
      complete(g)
      if (g.signal) decide(g, g.signal.id === 'night' ? Number(!night) : 2)
      if (g.prize) claim(g, 0)
      choose(g, g.choices.findIndex(c => !g.m[c.id]))
      assert.equal(g.level, i + 1)
      if (g.approach) seen.push([g.level, g.approach.kind])
      if (g.approach?.kind === 'coils') assert.equal(g.approach.night, night)
    }
    const first = night ? 'prism' : 'brakes'
    assert.deepEqual(seen, totalLegs === 10 ? [[9, first]] : [[22, first], [23, 'coils']])
    assert.equal(g.job, night ? 'ghost' : 'boss')
  }
})

test('A running jump catches the first brake and a partner can recoil to the second', () => {
  for (const totalLegs of [10, 24]) for (const crew of [1, 2]) {
    const g = departure({ totalLegs, crew })
    const { grips } = g.approach
    assert.equal(grips.length, crew)
    for (let i = 0; i < 110 && g.approach; i++) {
      step(g, g.players.map(p => ({
        ...blank(), move: 1, jump: i === (p.id ? 27 : 0), hold: true,
        down: !!p.id, fire: !!p.id && i >= 39 && i < 48,
      })))
      if (g.approach) assert.equal(g.scrap, 0)
    }
    assert.ok(grips.every(b => b.set))
    assert.equal(g.approach, undefined)
    assert.equal(g.scrap, 6)
    assert.equal(g.hitsTaken, 0)
  }
})

test('Either grip works for the survivor and clears only nearby fire', () => {
  for (const id of [0, 1]) {
    const g = departure({ crew: 2 })
    const b = g.approach.grips[id]
    g.players[1].hp = 0
    Object.assign(g.players[0], b)
    const far = { x: b.x + 60, y: b.y }
    g.enemy = [{ ...b }, far]
    stepApproach(g, api)
    assert.deepEqual(g.enemy, [far])
    assert.equal(g.approach, undefined)
    assert.equal(g.scrap, 6)
    assert.ok(!g.fx.some(f => f.type === 'msg'))
  }
})

test('Stock movement reaches separate diamonds at the Lantern bell, clear of holes and low hazards', () => {
  for (const [difficulty, strike] of [84, 75, 65, 65].entries())
    for (const crew of [1, 2]) for (const job of ['bridge', 'locks', 'pulse', 'siege']) {
      const g = departure({ night: true, job, crew, difficulty })
      const s = g.approach
      assert.equal(s.strike, strike)
      assert.equal(s.air, job !== 'siege')
      assert.equal(s.gems.length, crew)
      if (crew === 2) assert.ok(s.gems[1].x - s.gems[0].x > 2 * s.gems[0].w)
      // Keep the layout and real acceleration, isolate movement from enemy knockback.
      const go = g.players.map(p => strike - Math.round((s.gems[p.id].x - p.x) / 3) - 3)
      assert.ok(go.every(t => t >= 8))
      for (let f = 1; f <= strike; f++) {
        for (const p of g.players) {
          if (s.air && f === strike - 34) p.jumpBuf = 0.1
          move(g, p, { ...blank(), move: Number(f >= go[p.id]), hold: true })
        }
        assert.equal(g.scrap, 0)
        stepApproach(g, api)
      }
      assert.equal(g.approach, undefined)
      assert.equal(g.scrap, 6)
      assert.equal(g.hitsTaken, 0)
    }
})

test('Leaving early or crowding a diamond costs no health. Assisted crews can share', () => {
  for (const difficulty of [0, 1, 2]) for (const leave of [true, false]) {
    const g = departure({ crew: 2, night: true, difficulty })
    const s = g.approach
    for (const p of g.players) p.x = s.gems[0].x
    for (let i = 1; i < s.strike; i++) stepApproach(g, api)
    assert.equal(s.clash, difficulty === 0 ? -1 : 0)
    if (leave) for (const p of g.players) p.x = 450
    stepApproach(g, api)
    assert.equal(g.scrap, !leave && difficulty === 0 ? 6 : 0)
    assert.equal(g.hitsTaken, 0)
    assert.ok(g.players.every(p => p.hp === p.max))
    assert.equal(g.approach, undefined)
  }
})

test('A deck shot that lands during a jump discharges the high coil', () => {
  const g = departure({ coils: true })
  g.foes = []
  const e = addFoe(g, 'gunner', 474, 234)
  const hp = e.hp
  step(g, [{ ...blank(), fire: true, angle: 0, jump: true, hold: true }])
  assert.ok(g.players[0].y > 185)
  for (let i = 0; i < 45 && e.hp === hp; i++) step(g, [{ ...blank(), hold: true }])
  assert.ok(e.hp < hp)
  assert.ok(g.players[0].y <= 161)
  assert.deepEqual(g.approach.open, [false, true])
  assert.equal(g.scrap, 3)
})

test('Only direct hits from distinct engine bands pay, with ordinary damage everywhere', () => {
  for (const night of [false, true]) for (const difficulty of [0, 1, 2, 3]) {
    const g = departure({ coils: true, crew: 2, night, difficulty })
    const [p, q] = g.players
    const axis = night ? 'x' : 'y'
    const [low, high] = circuitEdges(night, difficulty)
    const e = addFoe(g, 'gunner', 364, 234)
    const hp = e.hp
    p[axis] = low + 1
    damage(g, e, 1, p, 'shot')
    p[axis] = low
    damage(g, e, 1, p, 'blast')
    assert.equal(g.scrap, 0)
    damage(g, e, 1, p, 'shot')
    damage(g, e, 1, p, 'shot')
    assert.equal(g.scrap, 3)
    q[axis] = high
    damage(g, e, 1, q, 'shot')
    assert.equal(g.scrap, 6)
    assert.equal(g.approach, undefined)
    assert.equal(e.hp, hp - 5)
    assert.ok(!g.fx.some(f => f.type === 'msg'))
  }
})

test('Overtime reprisal tickets keep the opening, then clear it for the actual raid', () => {
  for (const [night, coils] of [[false, false], [true, false], [false, true], [true, true]]) {
    const g = departure({ crew: 2, night, coils, raid: 'marshal', difficulty: 3 })
    assert.equal(g.approach.kind, coils ? 'coils' : night ? 'prism' : 'brakes')
    if (coils) {
      const target = addFoe(g, 'gunner', 340, 234)
      damage(g, target, 1, g.players[0], 'shot')
      assert.equal(g.scrap, 3)
    }
    for (let i = 0; i < 160 && !g.raidEvent; i++) step(g, [blank(), blank()])
    assert.equal(g.raidEvent?.kind, 'marshal')
    drawApproach({}, g, 0, false)
    step(g, [blank(), blank()])
    assert.equal(g.approach, undefined)
    assert.equal(g.raidCount, 1)
  }
})

test('The cues draw without mutating play, and both coil icons clear existing pickups', () => {
  for (const night of [false, true]) for (const coils of [false, true]) {
    const g = departure({ crew: 2, night, coils, difficulty: 0 })
    if (coils) {
      const [a, b] = g.approach.coils
      assert.ok(api.dist(a, b) > 24)
      for (const item of [...g.drops, g.specimen].filter(Boolean))
        assert.ok(api.dist(a, item) >= 22 && api.dist(b, item) >= 22)
    }
    const before = structuredClone(g.approach)
    const rng = g.rng
    let spans = 0
    const ctx = { fillRect(...args) {
      assert.ok(args.every(Number.isFinite))
      spans++
    } }
    for (const calm of [false, true]) drawApproach(ctx, g, 0.4, calm)
    assert.ok(spans)
    assert.deepEqual(g.approach, before)
    assert.equal(g.rng, rng)
  }
})

test('Busy stops stay clear and riding past quietly retires the opening', () => {
  for (const patch of [{ practice: true }, { siding: {} }, { guardian: {} }, { incident: { t: 1 } },
    { cam: 496 }, { clock: 4.6 }]) {
    const g = departure({ coils: true })
    Object.assign(g, patch)
    drawApproach({}, g, 0, false)
    damage(g, addFoe(g, 'gunner', 390, 234), 1, g.players[0], 'shot')
    stepApproach(g, api)
    assert.equal(g.approach, undefined)
    assert.equal(g.scrap, 0)
    const before = g.rng
    setupApproach(g)
    assert.equal(g.approach, undefined)
    assert.equal(g.rng, before)
  }
})
