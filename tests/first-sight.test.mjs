import assert from 'node:assert/strict'
import test from 'node:test'
import { act, model, tick } from '../session.js'
import { addFoe, stage } from '../run.js'
import { blank } from '../catalog.js'
import { damage } from '../sim.js'
import { atDeparture, controls, kickOwner, needsLift, objective, technique } from '../onboarding.js'

let saves
test.beforeEach(t => {
  saves = new Map()
  t.mock.method(Math, 'random', () => 0.329492)
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => saves.get(k) ?? null, setItem: (k, v) => saves.set(k, v),
  } })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
})

function ride(crew = 1, manual = false) {
  saves.clear()
  const a = model()
  act(a, 'Enter', crew - 1)
  act(a, manual ? 'KeyX' : 'Enter', 0)
  if (manual) for (let i = 0; i < 2 * crew; i++) act(a, 'Enter')
  assert.equal(a.screen, 'play')
  return a
}

for (const crew of [1, 2]) {
  test(crew + 'P can read the controls without spending a tick, losing HP or advancing the seed', () => {
    for (const manual of [true, false]) {
      const a = ride(crew, manual)
      const g = a.g
      const before = structuredClone(g)
      for (let i = 0; i < 3600; i++)
        tick(a, g.players.map(() => ({ ...blank(), hold: true, angle: 0.7 })))
      assert.ok(g.boardingTime > 59)
      assert.deepEqual({ ...g, boardingTime: 0 }, before)
      const b = model()
      act(b, 'Enter', 0)
      for (let i = 0; i < 30; i++) tick(b)
      assert.equal(b.g.clock, 0)
      const input = g.players.map(p => ({ ...blank(), fire: p.id === crew - 1 }))
      tick(b, input)
      assert.equal(b.g.players.at(-1).shots, 1)
      const clock = b.g.clock
      assert.ok(clock > 0)
      for (let i = 0; i < 120; i++) tick(b)
      assert.ok(b.g.clock > clock + 1.9)
    }
  })
  test(crew + 'P firing from the platform gets a forward direction once the first lock opens', () => {
    const a = ride(crew)
    const g = a.g
    for (let i = 0; i < 480 && !g.done; i++)
      tick(a, g.players.map(() => ({ ...blank(), fire: true })))
    assert.equal(g.done, 1)
    assert.equal(objective(g), 'Keep moving right  >')
    for (const p of g.players) {
      assert.equal(technique(g, p), 'forward')
      assert.equal(controls(g, p, false)[0][0], p.id ? '>' : 'D')
      assert.equal(controls(g, p, true)[0][0], 'Stick')
    }
    for (let i = 0; i < 280 && objective(g).includes('right'); i++)
      tick(a, g.players.map(() => ({ ...blank(), move: 1 })))
    assert.equal(objective(g), 'Shoot the red locks')
  })
}

test('any deliberate action starts on its first frame, never waiting on a second pilot', () => {
  for (const command of [{ move: 1 }, { fire: true }, { jump: true }, { kick: true }, { special: true }]) {
    const a = ride(2)
    tick(a, [blank(), { ...blank(), ...command }])
    assert.ok(a.g.clock > 0)
    assert.ok(!atDeparture(a.g, []))
  }
  const { g } = ride()
  for (const flags of [{ level: 2 }, { difficulty: 1 }, { practice: true }, { finish: 1 }])
    assert.ok(!atDeparture({ ...g, ...flags }, []))
})

test('shared wreck belongs to the nearest eligible pilot and changes hands when they cannot kick', () => {
  const { g } = ride(2)
  const e = g.foes[0]
  const [p, q] = g.players
  for (const who of g.players) Object.assign(who, { target: e.uid, shots: 1 })
  e.hp = 0
  e.hot = 1
  assert.equal(kickOwner(g, e), q)
  q.springs = 0
  assert.equal(kickOwner(g, e), p)
  Object.assign(q, { springs: 1, x: 72 })
  p.x = 137
  assert.equal(kickOwner(g, e), p)
  assert.equal(controls(g, p, false, 'kick')[0][0], 'E')
  assert.equal(controls(g, q, false, 'kick')[0][0], 'L')
  assert.equal(controls(g, q, true, 'kick')[0][0], 'B')
})

test('the vault teaches the actual shot, approach and tap even with a nearby wreck', () => {
  const a = ride()
  const g = a.g
  stage(g, { job: 'vault', scene: 0, mod: 'normal' })
  const p = g.players[0]
  const lock = g.gates[0].target
  g.foes = [lock]
  assert.equal(objective(g), 'Shoot the red locks')
  assert.equal(technique(g, p), 'mark')
  damage(g, lock, 500, p)
  assert.equal(objective(g), 'Kick the locks')
  assert.equal(technique(g, p), 'move')
  p.x = lock.x - 52
  const wreck = addFoe(g, 'hound', p.x + 17, 230)
  damage(g, wreck, 500, p)
  while (g.freeze > 0) tick(a)
  tick(a, [blank()])
  assert.equal(p.target, lock.uid)
  assert.equal(technique(g, p, lock), 'vault')
  assert.equal(kickOwner(g, lock), p)
  tick(a, [{ ...blank(), kick: true }])
  assert.equal(g.gates[0].open, true)
  assert.equal(p.springs, 1)
})

test('later aerial jobs can teach recoil independently without paying the early bonus again', () => {
  const a = ride(2)
  const g = a.g
  g.level = 3
  stage(g, { job: 'convoy', mod: 'normal', scene: 0 })
  const [p, q] = g.players
  assert.ok(needsLift(g, p) && needsLift(g, q))
  const scrap = g.scrap
  for (let i = 0; i < 15; i++)
    tick(a, [{ ...blank(), jump: !i, hold: true, down: true, fire: true }, blank()])
  assert.ok(p.recoilLift && !needsLift(g, p))
  assert.ok(needsLift(g, q))
  assert.equal(g.scrap, scrap)
  g.done = g.total
  assert.ok(!needsLift(g, q))
})

test('an extra leaves the next free ticket selected, including after a Continue', () => {
  const a = ride()
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'draft')
  a.age = 1
  a.g.scrap = 30
  act(a, 'KeyX', 0)
  assert.equal(a.g.scrap, 0)
  assert.equal(a.cursor, 1)
  act(a, 'ArrowLeft')
  assert.equal(a.cursor, 2)
  act(a, 'ArrowRight')
  assert.equal(a.cursor, 1)
  const b = model()
  act(b, 'Enter', 0)
  assert.equal(b.screen, 'draft')
  assert.equal(b.cursor, 1)
  b.age = 1
  act(b, 'click', 0)
  assert.equal(b.cursor, 1)
  const free = b.g.choices[1].id
  act(b, 'Enter')
  assert.ok(b.g.m[free])
  assert.equal(b.screen, 'play')
})
