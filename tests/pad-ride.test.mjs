import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { complete } from '../run.js'
import { barrelAngle } from '../actors.js'

// Exercise the real frame, input and session code with in-memory devices
// and storage. Do not open a window or schedule browser callbacks.
async function crew(t, count = 2, duo = true) {
  const events = {}
  const listen = (name, handler) => { events[name] = handler }
  const surface = { getContext: () => ({}), addEventListener: listen }
  const storage = new Map()
  const devices = [0, 1].slice(0, count).map(index => ({
    id: 'Twin', index, mapping: 'standard', connected: true, buttons: [], axes: [],
  }))
  for (const [name, value] of Object.entries({
    window: { addEventListener: listen },
    document: { getElementById: () => surface, addEventListener: listen },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    navigator: { getGamepads: () => devices },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (old) Object.defineProperty(globalThis, name, old)
      else delete globalThis[name]
    })
  }
  const stubs = new Map([
    ['ui', 'export function render(){}'],
    ['warmup', 'export function primeCombat(){}'],
    ['scenery', 'export function sceneryPlanner(){return ()=>{}}'],
    ['menu-motion', `export function menuMotion(){
      return { target(){}, interact(){}, sync(){}, present(){}, boarding(){} }
    }`],
  ].map(([name, source]) => [new URL('../' + name + '.js', import.meta.url).href, source]))
  const entry = new URL('../main.js', import.meta.url)
  entry.searchParams.set('case', t.name)
  const hooks = registerHooks({
    load(url, context, next) {
      if (stubs.has(url)) return { format: 'module', source: stubs.get(url), shortCircuit: true }
      const result = next(url, context)
      if (url === entry.href) {
        result.source = String(result.source).replace(
          /^runFrames\(surface,.*$/m, 'export { a, frame, onDisplayGap }',
        )
      }
      return result
    },
  })
  t.after(() => hooks.deregister())
  const { a, frame, onDisplayGap } = await import(entry)
  let time = 0
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) frame(time += 1000 / 60)
  }
  const [p1, p2] = devices
  function press(pad, index) {
    pad.buttons[index] = { pressed: true, value: 1 }
    step()
    pad.buttons[index] = 0
    step()
  }
  press(p1, 0)
  step(40)
  if (duo) press(p1, 13)
  press(p1, 0)
  assert.equal(a.screen, 'difficulty')
  return { a, events, step, onDisplayGap, press, p1, p2 }
}

function bareService({ a, press, p1 }) {
  press(p1, 0)
  const g = a.g
  g.m = {}
  const stand = { x: 80, y: 162, w: 300 }
  g.tiles = [stand]
  for (const k of ['foes', 'drops', 'gates', 'track', 'gaps', 'traps']) g[k] = []
  for (const p of g.players)
    Object.assign(p, { stand, x: 160 + p.id * 80, y: 152, gun: 'rivet', ground: true })
  return g.players
}

function chord(events, ...keys) {
  for (const code of keys) events.keydown({ code, preventDefault() {} })
  for (const code of keys) events.keyup({ code })
}

test('auto-aim off keeps a Down tap and flash through hitstop without dropping either pilot', async t => {
  const ride = await crew(t)
  const pilots = bareService(ride)
  const { a, events, step } = ride
  a.opts.assist = false
  for (const code of ['KeyF', 'KeyK']) events.keydown({ code })
  step(5)
  a.g.freeze = 2 / 60
  chord(events, 'KeyS', 'ArrowDown')
  step(2)
  for (const p of pilots) assert.ok(p.downNext)
  step(10)
  for (const p of pilots) {
    assert.equal(p.shots, 2)
    assert.equal(p.angle, Math.PI / 2)
    assert.equal(p.drop, 0)
    assert.ok(p.vy < -110)
  }
  step(3)
  for (const p of pilots) {
    assert.equal(p.angle, 0)
    assert.equal(barrelAngle(p), Math.PI / 2)
  }
})

test('Both bare Service pilots can tap Down + Fire + Jump entirely between frames on a ledge', async t => {
  const ride = await crew(t)
  const pilots = bareService(ride)
  chord(ride.events, 'KeyS', 'KeyF', 'KeyW')
  chord(ride.events, 'KeyK', 'ArrowDown', 'ArrowUp')
  ride.step()
  for (const p of pilots) {
    assert.equal(p.drop, 0)
    assert.equal(p.angle, Math.PI / 2)
    assert.equal(p.jumps, 1)
    assert.ok(p.vy < -380)
  }
  ride.step(20)
  for (const p of pilots) assert.equal(p.shots, 1)
})

test('An earlier held direction survives releasing it after Fire, a separate drop stays a drop', async t => {
  const ride = await crew(t)
  const [p, q] = bareService(ride)
  const { events, step } = ride
  p.stand = null
  p.y = 234
  events.keydown({ code: 'KeyS' })
  step()
  chord(events, 'KeyF')
  events.keyup({ code: 'KeyS' })
  chord(events, 'ArrowDown')
  chord(events, 'KeyK')
  step()
  assert.equal(p.angle, Math.PI / 2)
  assert.ok(p.vy < -110)
  assert.equal(q.angle, 0)
  assert.ok(q.drop > 0)
})

test('Solo keeps a quick diagonal shot for one tick and lets a new live direction win', async t => {
  const ride = await crew(t, 1, false)
  const [p] = bareService(ride)
  const { events, step } = ride
  chord(events, 'ArrowLeft', 'KeyF', 'ArrowUp')
  step()
  assert.equal(p.angle, -3 * Math.PI / 4)
  assert.equal(p.shots, 1)
  step()
  assert.equal(p.angle, 0)
  step(13)
  chord(events, 'KeyF', 'ArrowLeft')
  events.keydown({ code: 'ArrowRight', preventDefault() {} })
  step()
  assert.equal(p.angle, 0)
  assert.equal(p.shots, 2)
})

test('A missed frame preserves one controller downshot from either seat and no extra trigger', async t => {
  const ride = await crew(t)
  const pilots = bareService(ride)
  ride.p1.buttons = { 0: 1, 7: 1, 13: 1 }
  ride.p2.buttons = { 0: 1, 2: 1 }
  ride.p2.axes = [0, 1]
  ride.onDisplayGap()
  ride.p1.buttons = ride.p2.buttons = []
  ride.p2.axes = []
  ride.onDisplayGap()
  ride.step()
  for (const p of pilots) assert.ok(!p.drop && p.vy < -380 && p.jumps === 1)
  ride.step(20)
  for (const p of pilots) assert.equal(p.shots, 1)
})

test('a disconnect pauses before the next combat step or reward, even across a stall', async (t) => {
  const { a, events, step, onDisplayGap, press, p1, p2 } = await crew(t)
  press(p2, 0)
  assert.equal(a.screen, 'play')
  assert.equal(a.two, true)
  assert.deepEqual(a.pilotPads, [true, true])
  p1.axes[0] = 1
  for (let i = 0; i < 10; i++) step()
  const clock = a.g.clock
  assert.ok(clock > 0)
  const shots = a.g.players[0].shots
  events.keydown({ code: 'KeyF' })
  p1.buttons[9] = 1
  onDisplayGap()
  p1.buttons = []
  p2.connected = false
  onDisplayGap()
  p2.connected = true
  p2.buttons[0] = 1
  step()
  assert.equal(a.padLost, 2)
  assert.equal(a.screen, 'pause')
  p1.axes[0] = 0
  for (let i = 0; i < 5; i++) step()
  assert.equal(a.g.clock, clock)
  p2.buttons = []
  step()
  press(p2, 9)
  assert.equal(a.screen, 'play')
  assert.equal(a.padLost, 0)
  assert.ok(a.g.clock > clock)
  assert.equal(a.g.players[0].shots, shots)

  complete(a.g)
  step()
  assert.equal(a.screen, 'draft')
  for (let i = 0; i < 12; i++) step()
  const choices = a.g.choices, cursor = a.cursor
  events.gamepaddisconnected({ gamepad: p1 })
  p1.connected = false
  press(p2, 0)
  assert.equal(a.screen, 'pause')
  assert.equal(a.padLost, 1)
  press(p2, 0)
  assert.equal(a.screen, 'draft')
  assert.equal(a.padLost, 0)
  assert.equal(a.cursor, cursor)
  assert.equal(a.g.choices, choices)
  for (let i = 0; i < 12; i++) step()
  press(p2, 0)
  assert.equal(a.screen, 'play')
  assert.equal(a.g.level, 2)

  // When focus returns during a cable swap, Start was already down.
  // Neither unpausing nor the first shot can be triggered by that hold.
  events.blur()
  assert.equal(a.screen, 'pause')
  p2.connected = false
  events.focus()
  assert.equal(a.padLost, 2)
  p2.connected = true
  p2.buttons[9] = 1
  p2.buttons[7] = 1
  step()
  step()
  assert.equal(a.screen, 'pause')
  const partnerShots = a.g.players[1].shots
  events.keydown({ code: 'Escape' })
  assert.equal(a.screen, 'play')
  assert.equal(a.padLost, 0)
  step()
  assert.equal(a.g.players[1].shots, partnerShots)
  p2.buttons = []
  step()
  press(p2, 7)
  assert.ok(a.g.players[1].shots > partnerShots)
})

test('each pad owns its gun, both Double shift cores and the starting mutation', async t => {
  const { a, press, p1, p2 } = await crew(t)
  a.prof.xp = 750
  press(p2, 0)
  assert.equal(a.screen, 'arm')
  press(p2, 13)
  press(p2, 0)
  assert.equal(a.cursor, 0)
  assert.deepEqual(a.guns, [])
  press(p1, 0)
  press(p1, 0)
  assert.deepEqual(a.guns, ['rivet'])
  press(p2, 0)
  assert.equal(a.screen, 'core')
  press(p1, 14)
  assert.equal(a.rule, 3)
  press(p1, 0)
  press(p2, 0)
  assert.deepEqual(a.seconds, [])
  press(p1, 0)
  press(p1, 3)
  assert.equal(a.screen, 'core')
  press(p2, 3)
  assert.equal(a.screen, 'mutant')
  assert.equal(a.mutantPilot, 1)
  press(p1, 0)
  assert.equal(a.screen, 'mutant')
  press(p2, 0)
  press(p2, 0)
  press(p1, 0)
  assert.equal(a.screen, 'core')
  press(p2, 0)
  assert.equal(a.screen, 'play')
  for (const p of a.g.players) assert.notEqual(p.core, p.second)
})

test('Start can back out of a disconnected partner’s gear picker without accepting for them', async t => {
  const { a, step, press, p1, p2 } = await crew(t)
  press(p1, 2)
  press(p1, 0)
  assert.deepEqual(a.guns, ['rivet'])
  press(p1, 9)
  assert.deepEqual(a.guns, ['rivet'], 'the owner is still connected')
  p2.connected = false
  step()
  press(p1, 0)
  press(p1, 1)
  assert.deepEqual(a.guns, ['rivet'])
  press(p1, 9)
  assert.deepEqual(a.guns, [])
  press(p1, 1)
  assert.equal(a.screen, 'difficulty')
  assert.ok(!a.g)
})

test('P2 can escape a missing P1’s starting mutation and core, keeping both choices unconfirmed', async t => {
  const { a, step, press, p1, p2 } = await crew(t)
  press(p1, 2)
  press(p1, 0)
  press(p2, 0)
  press(p1, 3)
  assert.equal(a.screen, 'mutant')
  press(p2, 9)
  assert.equal(a.screen, 'mutant')
  p1.connected = false
  step()
  press(p2, 0)
  assert.equal(a.screen, 'mutant')
  press(p2, 9)
  assert.equal(a.screen, 'core')
  assert.deepEqual(a.mutations, [])
  press(p2, 0)
  press(p2, 9)
  assert.equal(a.screen, 'arm')
  assert.deepEqual(a.cores, [])
  assert.ok(!a.g)
})

test('only the current pilot can move, spend or skip at a specimen or weapon picker', async t => {
  const { a, step, press, p1, p2 } = await crew(t)
  a.opts.fullStops = true
  press(p1, 0)
  a.g.level = 3
  a.g.sampleTaken = true
  a.g.finish = 0.001
  step(13)
  assert.equal(a.screen, 'splice')
  press(p2, 2)
  assert.equal(a.g.splices[0].pilot, 0)
  p2.buttons[0] = 1
  press(p1, 2)
  step(15)
  assert.equal(a.g.splices[0].pilot, 1)
  p2.buttons[0] = 0
  press(p1, 2)
  assert.equal(a.screen, 'splice')
  press(p2, 2)
  step(12)
  assert.equal(a.screen, 'evolve')
  press(p2, 0)
  assert.equal(a.g.players[0].evolution, undefined)
  press(p1, 0)
  step(12)
  assert.equal(a.g.players[0].evolution, 'quickdraw')
  // P1 confirmation used to override simultaneous P2 navigation.
  p1.buttons[0] = 1
  press(p2, 15)
  assert.equal(a.screen, 'evolve')
  assert.equal(a.cursor, 1)
  assert.ok(!a.check.players[1].evolution)
  p1.buttons[0] = 0
  press(p2, 14)
  p1.buttons[15] = 1
  press(p2, 0)
  assert.equal(a.g.players[1].evolution, 'supernova')
  assert.equal(a.check.players[1].evolution, 'supernova')
})

test('evolution ownership survives pause, Continue and a missing or waking pad', async t => {
  const { a, step, press, p1, p2 } = await crew(t)
  press(p1, 0)
  a.g.level = 3
  a.g.finish = 0.001
  step(13)
  press(p1, 0)
  step(12)
  p2.buttons[0] = 1
  press(p1, 9)
  assert.equal(a.screen, 'pause')
  assert.ok(!a.g.players[1].evolution)
  p2.buttons[0] = 0
  for (let i = 0; i < 3; i++) press(p1, 13)
  press(p1, 0)
  assert.equal(a.screen, 'title')
  press(p1, 0)
  step(12)
  assert.equal(a.screen, 'evolve')
  p2.connected = false
  step()
  assert.equal(a.screen, 'pause')
  press(p1, 9)
  step(12)
  press(p1, 0)
  assert.equal(a.screen, 'evolve')
  p2.connected = true
  p2.buttons[0] = 1
  step(15)
  assert.equal(a.screen, 'evolve')
  p2.buttons[0] = 0
  step()
  press(p2, 0)
  assert.equal(a.check.players[1].evolution, 'supernova')
})

test('a crew with a single pad can still share it or use the keyboard', async t => {
  const { a, step, press, p1: only, events } = await crew(t, 1)
  press(only, 2)
  press(only, 0)
  press(only, 0)
  assert.equal(a.screen, 'core')
  events.keydown({ code: 'Enter' })
  press(only, 0)
  assert.equal(a.screen, 'play')
  assert.deepEqual(a.pilotPads, [false, true])
  a.g.level = 3
  a.g.finish = 0.001
  step(13)
  press(only, 0)
  step(12)
  events.keydown({ code: 'Enter' })
  assert.deepEqual(a.g.players.map(p => p.evolution), ['quickdraw', 'supernova'])
})
