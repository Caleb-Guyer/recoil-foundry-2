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

test('Spotter steering reads either pad without queuing a jump for the survivor', t => {
  const first = controller(0), second = controller(1)
  const { pads } = setup(t, first, second)
  pads.sample(true)
  first.axes[1] = -1
  second.buttons[12] = 1
  for (const u of pads.sample(true).players)
    assert.ok(u.up && !u.hold && !u.jump && !u.drop)
  pads.capture(true)
  first.axes[1] = 0
  second.buttons[12] = 0
  for (const u of pads.sample(true).players)
    assert.ok(!u.up && !u.hold && !u.jump && !u.drop)
})

test('LB can take a shared shot on either pad. A missed tap is delivered once', t => {
  const first = controller(0), second = controller(1)
  const { pads } = setup(t, first, second)
  pads.sample(true)
  second.buttons[4] = 1
  pads.capture(true)
  second.buttons[4] = 0
  pads.capture(true)
  const inputs = () => pads.sample(true).players.map(p => [p.link, p.fire])
  assert.deepEqual(inputs(), [[false, false], [true, false]])
  assert.deepEqual(inputs(), [[false, false], [false, false]])
  first.buttons[4] = 1
  assert.deepEqual(inputs(), [[true, false], [false, false]])
  pads.capture(true)
  first.buttons[4] = 0
  assert.deepEqual(inputs(), [[false, false], [false, false]])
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
    up: false,
    hold: false,
    jump: true,
    drop: true,
    down: true,
    fire: true,
    link: false,
    kickHeld: false,
    kick: true,
    special: true,
    angle: null,
  })
  for (let i = 0; i < 5; i++) {
    const u = pads.sample(false).players[0]
    assert.ok(!u.jump && !u.drop && !u.down && !u.fire && !u.kick && !u.special)
  }
})

test('only a fresh controller Down and Fire chord can supply aim across a gap', t => {
  const p = controller(0)
  const { pads } = setup(t, p)
  const sample = () => pads.sample(false).players[0]
  p.buttons = { 7: 1, 13: 1 }
  sample()
  pads.capture()
  p.buttons = { 7: 1 }
  assert.equal(sample().down, false, 'releasing an old hold stops downward aim')
  p.buttons[13] = 1
  pads.capture()
  p.buttons[13] = 0
  assert.equal(sample().down, true, 'new down tap during continuous fire')
  assert.equal(sample().down, false)
  p.buttons[13] = 1
  pads.capture()
  p.axes[2] = -1
  p.buttons = []
  const live = sample()
  assert.ok(live.fire && !live.down && live.angle === Math.PI)
  p.axes = []
  sample()
  p.buttons = { 13: 1, 7: 1 }
  pads.capture()
  p.buttons = []
  pads.capture()
  p.buttons[7] = 1
  pads.capture()
  p.buttons = []
  const latest = sample()
  assert.ok(latest.fire && !latest.down && latest.angle == null)
  p.buttons[13] = 1
  pads.capture()
  p.buttons = []
  const drop = sample()
  assert.ok(drop.drop && !drop.fire && !drop.down)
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

test('captured taps stay with identical pads and never transfer across a disconnect', (t) => {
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
  const loss = pads.sample(true)
  assert.equal(loss.disconnected, 2)
  assert.ok(loss.players.every(u => !u.jump))
  p.buttons[0] = 1
  const fresh = pads.sample(true)
  assert.equal(fresh.disconnected, 0)
  assert.ok(fresh.players[0].jump && !fresh.players[1].jump)
})

for (const missing of [0, 1]) {
  test('losing P' + (missing + 1) + ' never moves the surviving co-op pilot', (t) => {
    const { pads, connected } = setup(t, controller(1), controller(4))
    connected[0].axes[0] = -1
    connected[1].axes[0] = 1
    const moves = () => pads.sample(true).players.map(u => u.move)
    assert.deepEqual(moves(), [-1, 1])

    const survivor = connected[1 - missing]
    connected[missing] = null
    survivor.buttons = { 0: 1, 9: 1 }
    const loss = pads.sample(true)
    assert.equal(loss.disconnected, missing + 1)
    assert.deepEqual(loss.press, [])
    assert.equal(pads.start, false)
    assert.equal(loss.players[missing].move, 0)
    assert.equal(loss.players[1 - missing].move, survivor.axes[0])
    assert.equal(pads.sample(true).disconnected, 0)
    survivor.buttons = []

    // Reconnect in a different browser slot, ahead of the surviving pad.
    const replacement = controller(0, 'Replacement')
    connected.splice(0, 2, replacement, null, survivor)
    replacement.buttons = { 0: 1, 9: 1, 5: 1, 7: 1 }
    replacement.axes[2] = 1
    for (let i = 0; i < 3; i++) {
      const state = pads.sample(true)
      assert.equal(state.disconnected, 0)
      assert.deepEqual(state.press, [])
      assert.equal(pads.start, false)
      assert.ok(!state.players[missing].jump && !state.players[missing].fire)
    }
    replacement.buttons = []
    replacement.axes[2] = 0
    pads.sample(true)
    replacement.axes[0] = missing ? 1 : -1
    replacement.buttons[9] = 1
    assert.deepEqual(moves(), [-1, 1])
    assert.equal(pads.start, true)
    assert.deepEqual(moves(), [-1, 1])
    assert.equal(pads.start, false)
  })
}

test('a single co-op controller keeps P2 on late join, a new ride resets the layout', (t) => {
  const p = controller(2)
  const { pads, connected } = setup(t, null, p)
  p.axes[0] = 1
  const moves = (riding = true) => pads.sample(true, false, false, riding).players.map(u => u.move)
  assert.deepEqual(moves(), [0, 1])
  const q = controller(3)
  q.axes[0] = -1
  connected.push(q)
  assert.deepEqual(moves(), [-1, 1])
  p.connected = false
  assert.equal(pads.sample(true).disconnected, 2)
  assert.deepEqual(moves(), [-1, 0])
  assert.deepEqual(moves(false), [0, -1])
  assert.deepEqual(moves(), [0, -1])
  assert.deepEqual(pads.sample(false).players.map(u => u.move), [-1, 0])
})

test('two lost pads pause once, reversing reconnect order preserves model reservations', (t) => {
  const p = controller(1, 'Blue'), q = controller(3, 'Green')
  const { pads, connected } = setup(t, p, q)
  pads.sample(true)
  p.buttons[9] = 1
  pads.capture()
  connected.length = 0
  pads.capture()
  pads.capture()
  q.index = 1
  connected.push(q)
  pads.capture()
  const state = pads.sample(true)
  assert.equal(state.disconnected, 3)
  assert.deepEqual(state.press, [])
  assert.equal(pads.start, false)
  p.index = 3
  p.buttons = []
  connected.push(p)
  pads.sample(true)
  p.buttons[5] = 1
  q.buttons[3] = 1
  const pair = pads.sample(true)
  assert.equal(pair.disconnected, 0)
  assert.ok(pair.players[0].kick && !pair.players[0].special)
  assert.ok(pair.players[1].special && !pair.players[1].kick)
})

test('a fast same-model reconnect between polls cannot confirm a menu with Start or A', (t) => {
  const p = controller(0)
  const { pads } = setup(t, p)
  p.buttons = { 0: 1, 9: 1 }
  pads.disconnect(p)
  assert.equal(pads.sample(false).disconnected, 1)
  assert.deepEqual(pads.sample(false).press, [])
  p.buttons[9] = 0
  assert.deepEqual(pads.sample(false).press, [])
  p.buttons = []
  pads.sample(false)
  p.buttons[0] = 1
  assert.deepEqual(pads.sample(false).press, ['Enter'])
})

test('a replacement cannot steal a known pilot when two pads change indices at once', (t) => {
  const p = controller(0, 'Blue')
  const { pads, connected } = setup(t, p, controller(1, 'Green'))
  pads.sample(true)
  p.index = 1
  connected.splice(0, 2, controller(0, 'Orange'), p)
  assert.equal(pads.sample(true).disconnected, 3)
  p.axes[0] = 1
  connected[0].axes[0] = -1
  assert.deepEqual(pads.sample(true).players.map(u => u.move), [1, -1])
})

test('unused pads never pause solo or take over a missing co-op seat', (t) => {
  const p = controller(0), q = controller(1), extra = controller(2)
  const { pads } = setup(t, p, q, extra)
  q.connected = false
  assert.equal(pads.sample(false).disconnected, 0)
  q.connected = true
  pads.sample(true)
  extra.axes[0] = 1
  extra.buttons[0] = 1
  q.connected = false
  assert.equal(pads.sample(true).disconnected, 2)
  const state = pads.sample(true)
  assert.deepEqual(state.press, [])
  assert.equal(state.players[1].move, 0)
})

test('loss of API access pauses active pilots once but never traps keyboard-only play', (t) => {
  const { pads, api } = setup(t, controller(0))
  const getGamepads = api.getGamepads
  api.getGamepads = () => { throw Error('Gamepad policy') }
  assert.equal(pads.sample(false).disconnected, 1)
  assert.equal(pads.sample(false).disconnected, 0)
  assert.equal(new Pads().sample(true).disconnected, 0)
  api.getGamepads = getGamepads
  assert.equal(pads.sample(false).disconnected, 0)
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
