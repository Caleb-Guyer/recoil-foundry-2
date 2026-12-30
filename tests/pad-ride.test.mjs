import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { complete } from '../run.js'

// Exercise the real frame, input and session code with in-memory devices
// and storage. Do not open a window or schedule browser callbacks.
test('a disconnect pauses before the next combat step or reward, even across a stall', async (t) => {
  const events = {}
  const listen = (name, handler) => { events[name] = handler }
  const surface = { getContext: () => ({}), addEventListener: listen }
  const storage = new Map()
  const devices = [0, 1].map(index => ({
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
  const hooks = registerHooks({
    load(url, context, next) {
      if (stubs.has(url)) return { format: 'module', source: stubs.get(url), shortCircuit: true }
      const result = next(url, context)
      if (url === new URL('../main.js', import.meta.url).href) {
        result.source = String(result.source).replace(
          /^runFrames\(surface,.*$/m, 'export { a, frame, onDisplayGap }',
        )
      }
      return result
    },
  })
  t.after(() => hooks.deregister())
  const { a, frame, onDisplayGap } = await import('../main.js')
  let time = 0
  const step = () => frame(time += 1000 / 60)
  const [p1, p2] = devices
  function press(pad, index) {
    pad.buttons[index] = { pressed: true, value: 1 }
    step()
    pad.buttons[index] = 0
    step()
  }
  press(p1, 0)
  for (let i = 0; i < 40; i++) step()
  press(p1, 13)
  press(p1, 0)
  press(p2, 0)
  assert.equal(a.screen, 'play')
  assert.equal(a.two, true)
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
