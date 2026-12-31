import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh, guns, home, loopBosses } from '../catalog.js'
import { stage, start } from '../run.js'
import { step } from '../sim.js'
import { startReplay } from './tour-kit.js'

function crew(id = 0, gun = 'rivet', job = 'boss') {
  const loadout = ['rivet', 'rivet']
  loadout[1 - id] = gun
  const g = start(396542, loadout, fresh(), false, false, { difficulty: 1 })
  g.level = g.totalLegs - 1
  stage(g, { job, scene: 6, mod: 'normal' })
  g.rescues = 1
  const caller = g.players[id], pilot = g.players[1 - id]
  Object.assign(caller, { x: 150, hp: 0, downAt: g.clock })
  Object.assign(pilot, { x: 275, hp: 1, inv: 5 })
  const tick = (call, trigger = {}) =>
    step(g, g.players.map(p => ({ ...blank(), ...(p === caller ? call : trigger) })))
  const bearing = () => Math.atan2(g.spotter.y - pilot.y, g.spotter.x - pilot.x)
  return { g, caller, pilot, tick, bearing, boss: g.foes.find(e => e.kind === job) }
}

const mark = { fire: true, spotX: 77, spotY: 121 }
const link = { link: true }

test('Only the survivor can opt in, using the last visible sight over a passive aim', () => {
  for (const id of [0, 1]) {
    const { g, caller, pilot, tick, bearing } = crew(id)
    tick(mark, link)
    assert.equal(pilot.shots, 0)
    tick(mark, { angle: 0 })
    assert.equal(pilot.shots, 0)
    const angle = bearing()
    tick({ ...mark, spotX: 450 }, { ...link, angle: 0 })
    assert.equal(g.spotter.linked, true)
    assert.notEqual(bearing(), angle)
    assert.equal(pilot.angle, angle)
    assert.deepEqual([pilot.shots, caller.shots, caller.hp], [1, 0, 0])
    assert.ok(g.shots.length && g.shots.every(b => b.p === pilot))
    tick(mark)
    assert.ok(!g.spotter.linked)
    assert.equal(pilot.fireHeld, false)
  }
})

test('Idle, expired, kick-only and point-blank calls cannot fire the gun', () => {
  for (const kind of ['idle', 'expired', 'kick', 'near']) {
    const { g, pilot, tick } = crew()
    const call = { ...mark }
    if (kind === 'idle' || kind === 'kick') call.fire = false
    if (kind === 'kick') call.kick = true
    if (kind === 'near') Object.assign(call, { spotX: pilot.x + 8, spotY: pilot.y })
    tick(call)
    if (kind === 'expired') {
      for (let i = 0; i < 40; i++) tick({})
      assert.equal(g.spotter.signal, 0)
    }
    if (kind === 'kick') assert.ok(g.spotter.signal > 0)
    tick({}, link)
    assert.ok(!g.spotter.linked, kind)
    assert.deepEqual([pilot.shots, pilot.fireHeld, pilot.fireBuf], [0, false, 0], kind)
  }
})

test('Calling a route overrides even a held Fire mark until the next press', () => {
  const { g, pilot, tick } = crew()
  tick(mark)
  tick({ ...mark, kick: true }, link)
  tick(mark, link)
  assert.ok(!g.spotter.linked)
  assert.equal(pilot.shots, 0)
  tick({}, link)
  tick(mark, link)
  assert.equal(pilot.shots, 0)
  tick(mark, link)
  assert.equal(g.spotter.linked, true)
  assert.equal(pilot.shots, 1)
})

test('The last-heart gate and both final escapes disable shared fire immediately', () => {
  const healed = crew()
  healed.tick(mark)
  healed.pilot.hp = 2
  healed.tick(mark, link)
  assert.ok(!healed.g.spotter)
  assert.equal(healed.pilot.shots, 0)
  for (const job of ['boss', 'ghost']) {
    const { g, boss, pilot, tick } = crew(1, 'rivet', job)
    boss.hp = 0
    tick(mark)
    assert.equal(g.finale.phase, 3)
    tick(mark, link)
    assert.ok(g.spotter.signal > 0 && !g.spotter.linked)
    assert.equal(pilot.shots, 0)
  }
})

test('The survivor retains priority for their own fire, kick and down inputs', () => {
  for (const action of [{ fire: true, angle: 0.4 }, { kick: true, angle: 0 }, { down: true }]) {
    const shared = crew(), manual = crew()
    shared.tick(mark)
    manual.tick(mark)
    shared.tick(mark, { ...action, ...link })
    manual.tick(mark, action)
    assert.ok(!shared.g.spotter.linked)
    assert.deepEqual(shared.pilot, manual.pilot)
    assert.deepEqual(shared.g.shots, manual.g.shots)
  }
})

test('Switching between held triggers never adds a press during cooldown', () => {
  const { pilot, tick, g } = crew()
  const fire = { fire: true, angle: 0.1 }
  tick(mark, fire)
  assert.equal(pilot.shots, 1)
  for (const trigger of [link, fire, link]) {
    tick(mark, trigger)
    assert.equal(!!g.spotter.linked, trigger === link)
    assert.equal(pilot.fireHeld, true)
    assert.equal(pilot.fireBuf, 0)
    assert.equal(pilot.queuedAngle, fire.angle)
    assert.equal(pilot.shots, 1)
  }
})

test('A route call or healing withdraws only a pending shared shot', () => {
  for (const change of ['route', 'heal']) for (const own of [true, false]) {
    const { pilot, tick } = crew()
    tick(mark)
    pilot.ready = 0.05
    tick(mark, own ? { fire: true, angle: 0.25 } : link)
    assert.ok(pilot.fireBuf && !pilot.shots)
    if (change === 'heal') pilot.hp = 2
    tick(change === 'route' ? { kick: true } : {})
    for (let i = 0; i < 10; i++) tick({})
    assert.equal(pilot.shots, own ? 1 : 0)
  }
})

test('All eight guns match direct fire against Old Ironsides from either seat', () => {
  for (const gun of Object.keys(guns)) for (const id of [0, 1]) {
    const shared = crew(id, gun), manual = crew(id, gun)
    const { g, pilot, boss } = shared
    const label = gun + ', spotter ' + id
    for (let frame = 0; frame <= 120; frame++) {
      const call = { fire: true, spotX: boss.x - g.cam, spotY: boss.y + g.lift }
      const trigger = frame ? { fire: true, angle: manual.bearing() } : {}
      manual.tick(call, trigger)
      shared.tick(call, frame ? link : {})
      assert.equal(pilot.shots, manual.pilot.shots, label)
      assert.equal(pilot.ready, manual.pilot.ready, label)
      assert.equal(boss.hp, manual.boss.hp, label)
    }
    assert.ok(pilot.shots > 1 && boss.hp < boss.max, label)
    // Includes recoil, ammunition, charges, random draws and enemy behavior.
    const combat = ({ spotter, ...state }) => state
    assert.deepEqual(combat(g), combat(manual.g), label)
  }
})

test('Shared shots with stacked loop gear respect charge banks and counter locks', () => {
  for (const job of loopBosses) for (const id of [0, 1]) {
    const g = startReplay(3615627, ['rail', 'twin'], { difficulty: 2, totalLegs: 24 }, true)
    g.loop = 1
    g.level = job === 'conductor' ? 23 : 17
    g.pursuers = []
    stage(g, { job, scene: home[job], mod: 'normal' })
    g.rescues = 1
    g.players[id].hp = 0
    const pilot = g.players[1 - id]
    pilot.hp = 1
    const manual = structuredClone(g)
    let shared = 0
    for (let f = 0; f < 240 && g.mode === 'play' && pilot.hp === 1; f++) {
      const e = g.foes[0], s = g.spotter
      const call = { ...blank(), fire: true, spotX: e.x - g.cam, spotY: e.y + g.lift }
      const use = s?.signal && Math.hypot(s.x - pilot.x, s.y - pilot.y) >= 12
      const direct = use ? { ...blank(), fire: true, angle: Math.atan2(s.y - pilot.y, s.x - pilot.x) } : blank()
      const before = pilot.shots
      step(manual, manual.players.map(p => p.id === id ? call : direct))
      step(g, g.players.map(p => p.id === id ? call : { ...blank(), link: !!use }))
      if (use && pilot.shots > before) shared++
    }
    assert.ok(shared, job)
    const combat = ({ spotter, ...state }) => state
    assert.deepEqual(combat(g), combat(manual), job)
  }
})
