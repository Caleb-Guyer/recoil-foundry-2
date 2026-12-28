import test from 'node:test'
import assert from 'node:assert/strict'
import { Pads } from '../pad.js'

const controller = (index, id = 'Standard') => ({
  index,
  id,
  mapping: 'standard',
  connected: true,
  buttons: [],
  axes: [0, 0, 0, 0],
})

function setup(t, ...connected) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const api = { getGamepads: () => connected }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: api })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else delete globalThis.navigator
  })
  const pads = new Pads()
  pads.sample(false)
  return { pads, connected, api }
}

test('the start screen accepts buttons on either pad without stick drift or a held confirmation', (t) => {
  const first = controller(0),
    second = controller(1)
  const { pads } = setup(t, first, second)
  first.axes[1] = 0.72
  assert.deepEqual(pads.sample(false, true).press, [])
  for (const i of [0, 1, 3, 6, 7, 8, 9, 11, 14]) {
    second.buttons[i] = { pressed: true, value: 1 }
    assert.deepEqual(pads.sample(false, true).press, ['Enter'])
    assert.deepEqual(pads.sample(false, true).press, [])
    assert.deepEqual(pads.sample(false).press, [])
    second.buttons[i] = { pressed: false, value: 0 }
    pads.sample(false, true)
  }
})

test('LT cycles shop choices only on a fresh horizontal tap from the same controller', (t) => {
  const p = controller(0), q = controller(1)
  const { pads } = setup(t, p, q)
  const shop = () => pads.sample(true, false, true).press
  p.buttons[6] = { value: 0.8 }
  assert.deepEqual(shop(), [])
  q.buttons[14] = 1
  assert.deepEqual(shop(), ['ArrowLeft'])
  p.buttons[15] = 1
  assert.deepEqual(shop(), ['nextPart'])
  assert.deepEqual(shop(), [])
  p.buttons[6] = 0
  assert.deepEqual(shop(), [])
  p.buttons[6] = p.buttons[12] = 1
  assert.deepEqual(shop(), ['ArrowUp'])
  p.buttons[15] = 0
  p.axes[0] = -1
  assert.deepEqual(shop(), ['previousPart'])
  p.axes[0] = 1
  const { press, players } = pads.sample(true)
  assert.deepEqual(press, ['ArrowRight'])
  assert.equal(players[0].move, 1)
  assert.equal(players[0].fire, false)
})

test('a stalled frame remembers one combat tap per action without replaying a burst', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  for (let i = 0; i < 30; i++) {
    p.axes[0] = i === 0 ? 1 : 0
    p.buttons = i % 2 ? [] : { 0: 1, 1: 1, 3: 1, 7: { value: 0.7 }, 13: 1 }
    pads.capture()
    assert.equal(pads.start, false)
  }
  const { players, press } = pads.sample(false)
  assert.deepEqual(press, [])
  assert.deepEqual(players[0], {
    move: 0,
    hold: false,
    jump: true,
    drop: true,
    down: false,
    fire: true,
    kick: true,
    special: true,
    angle: null,
  })
  for (let i = 0; i < 5; i++) {
    const u = pads.sample(false).players[0]
    assert.ok(!u.jump && !u.drop && !u.fire && !u.kick && !u.special)
  }
})

test('capture retains a released shot’s last angle but live aim and held fire take priority', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  p.axes = [0, 0, 1, 0]
  pads.capture()
  p.axes = [0, 0, 0, -1]
  pads.capture()
  p.axes = [0, 0, 0, 0]
  pads.capture()
  const shot = pads.sample(false).players[0]
  assert.equal(shot.fire, true)
  assert.equal(shot.angle, -Math.PI / 2)
  assert.equal(pads.sample(false).players[0].fire, false)

  p.axes = [0, 0, -1, 0]
  pads.capture()
  p.axes = [1, 0, 1, 0]
  const aimed = pads.sample(false).players[0]
  assert.equal(aimed.angle, 0)
  assert.equal(aimed.move, 1)
  assert.equal(aimed.fire, true)
  p.axes = [0, 0, 0, 0]
  p.buttons[7] = { value: 0.8 }
  pads.capture()
  const trigger = pads.sample(false).players[0]
  assert.equal(trigger.fire, true)
  assert.equal(trigger.angle, null)
  assert.equal(pads.sample(false).players[0].fire, true)
})

test('preexisting holds do not become new taps or a phantom shot on release', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  p.buttons = { 0: 1, 2: 1, 3: 1, 5: 1, 9: 1 }
  pads.sample(false)
  pads.capture()
  pads.capture()
  p.buttons = []
  const u = pads.sample(false).players[0]
  assert.ok(!u.hold && !u.jump && !u.special && !u.kick && !u.fire)
  assert.equal(pads.start, false)
})

test('Start reaches the next gameplay tick once without creating a menu command', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  p.buttons[9] = 1
  pads.capture()
  assert.equal(pads.start, false)
  p.buttons[9] = 0
  pads.capture()
  assert.deepEqual(pads.sample(false).press, [])
  assert.equal(pads.start, true)
  assert.deepEqual(pads.sample(false).press, [])
  assert.equal(pads.start, false)
})

test('edges follow physical pads as co-op seats change, including identical models', (t) => {
  const p = controller(0)
  const { pads, connected } = setup(t, p)
  p.buttons[5] = 1
  pads.capture()
  p.buttons[5] = 0
  const q = controller(1)
  q.buttons[3] = 1
  connected.push(q)
  pads.capture()
  q.buttons[3] = 0
  const pair = pads.sample(true).players
  assert.ok(pair[0].kick && !pair[0].special)
  assert.ok(pair[1].special && !pair[1].kick)

  p.buttons[0] = 1
  pads.capture()
  p.buttons[0] = 0
  q.connected = false
  const soloPad = pads.sample(true).players
  assert.ok(!soloPad[0].jump && soloPad[1].jump)
})

test('clearing pending input drops old taps without treating held buttons as new presses', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  p.buttons = { 0: 1, 5: 1, 9: 1 }
  pads.capture()
  pads.clearPending()
  const { players, press } = pads.sample(false)
  assert.deepEqual(press, [])
  assert.ok(players[0].hold && !players[0].jump && !players[0].kick)
  assert.equal(pads.start, false)
  p.buttons = []
  pads.sample(false)
  p.buttons[0] = 1
  assert.deepEqual(pads.sample(false).press, ['Enter'])
})

test('disconnect, device replacement and denied Gamepad access all discard pending taps', (t) => {
  const { pads, connected, api } = setup(t, controller(0))
  const poll = api.getGamepads
  for (const mode of ['disconnect', 'replacement', 'denied']) {
    const p = connected[0]
    p.buttons = { 2: 1, 3: 1, 9: 1 }
    pads.capture()
    p.buttons = []
    if (mode === 'disconnect') {
      p.connected = false
      pads.capture()
      p.connected = true
    } else if (mode === 'replacement') {
      connected[0] = controller(p.index, 'Different')
    } else {
      api.getGamepads = () => {
        throw new Error('Blocked')
      }
      pads.capture()
      api.getGamepads = poll
    }
    const u = pads.sample(false).players[0]
    assert.ok(!u.fire && !u.special && !pads.start)
  }
})
