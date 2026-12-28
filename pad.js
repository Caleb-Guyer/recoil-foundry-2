// Button edges belong to the physical controller, even if it changes
// player slots when a second pad joins.
function idlePad() {
  return {
    move: 0,
    hold: false,
    jump: false,
    drop: false,
    fire: false,
    kick: false,
    angle: null,
    down: false,
  }
}

function readPad(pad, previous, press, shop) {
  const axis = (i) => Math.max(-1, Math.min(1, Number(pad.axes?.[i]) || 0))
  const button = (i, threshold = 0.5) => {
    const b = pad.buttons?.[i]
    return !!b?.pressed || Number(b?.value ?? b) >= threshold
  }
  const x = axis(0),
    y = axis(1),
    rx = axis(2),
    ry = axis(3)
  const left = button(14),
    right = button(15)
  // Separate engagement and release thresholds avoid repeat taps near an edge.
  const held = {
    id: pad.id,
    left: left || -x >= (previous.left ? 0.34 : 0.56),
    right: right || x >= (previous.right ? 0.34 : 0.56),
    up: button(12) || -y >= (previous.up ? 0.34 : 0.56),
    down: button(13) || y >= (previous.down ? 0.34 : 0.56),
    aim: Math.hypot(rx, ry) >= (previous.aim ? 0.23 : 0.34),
    a: button(0),
    b: button(1),
    x: button(2),
    y: button(3),
    rb: button(5),
    lb: button(4),
    rt: button(7, previous.rt ? 0.14 : 0.25),
    start: button(9),
  }
  const tap = (key) => held[key] && !previous[key]
  // Only a fresh direction on the pad holding LT can change a fitting.
  const cycle = shop && button(6, 0.25)
  if (tap('left')) press.add(cycle ? 'previousPart' : 'ArrowLeft')
  if (tap('right')) press.add(cycle ? 'nextPart' : 'ArrowRight')
  if (tap('up')) press.add('ArrowUp')
  if (tap('down')) press.add('ArrowDown')
  if (tap('a')) press.add('Enter')
  if (tap('b') || tap('start')) press.add('Escape')
  if (tap('lb')) press.add('KeyR')
  if (tap('rb')) press.add('KeyB')
  if (tap('y')) press.add('KeyQ')
  if (tap('x')) press.add('KeyX')

  const analog = Math.abs(x) <= 0.18 ? 0 : Math.sign(x) * Math.min(1, (Math.abs(x) - 0.18) / 0.77)
  const input = {
    move: left || right ? Number(right) - Number(left) : analog,
    hold: held.a,
    jump: tap('a'),
    drop: tap('down'),
    down: held.down,
    fire: held.rt || held.aim || held.x,
    special: tap('y'),
    kick: tap('rb') || tap('b'),
    angle: held.aim ? Math.atan2(ry, rx) : null,
  }
  return { input, held, start: tap('start') }
}

// While the display is stuck, remember one tap of each combat action.
// Continuous inputs always come from the live sample on the next tick.
function captureEdges(state, previous) {
  const q = previous.pending ?? {}
  const u = state.input
  q.jump ||= u.jump
  q.drop ||= u.drop
  q.kick ||= u.kick
  q.special ||= u.special
  q.start ||= state.start
  // A trigger held before the stall and then released must stop firing.
  // For a new shot, retain its last aim if the stick returns to neutral.
  if (u.fire && (q.fire || !(previous.rt || previous.x || previous.aim))) {
    q.fire = true
    q.angle = u.angle
  }
  state.held.pending = q
}

function consumeEdges(state, q) {
  const u = state.input
  u.jump ||= q.jump
  u.drop ||= q.drop
  u.kick ||= q.kick
  u.special ||= q.special
  state.start ||= q.start
  if (!u.fire && q.fire) {
    u.fire = true
    u.angle = q.angle
  }
}

export class Pads {
  constructor() {
    this.previous = new Map()
    // In gameplay Start pauses and B kicks. Both give Escape in menus.
    this.start = false
  }

  capture() {
    this.poll(false, true)
  }

  clearPending() {
    this.start = false
    for (const held of this.previous.values()) held.pending = undefined
  }

  sample(two, opening = false, shop = false) {
    return this.poll(two, false, opening, shop)
  }

  poll(two, capture, opening = false, shop = false) {
    this.start = false
    const players = [idlePad(), idlePad()]
    const press = new Set(),
      next = new Map()
    let pads
    try {
      pads = globalThis.navigator?.getGamepads?.()
    } catch {
      // An embedded page can be denied Gamepad API access.
      this.clearPending()
      return { players, press: [] }
    }
    let count = 0
    for (let i = 0; i < (pads?.length || 0) && count < 2; i++) {
      const pad = pads[i]
      if (!pad || pad.connected === false || pad.mapping !== 'standard') continue
      const key = pad.index ?? i
      const old = this.previous.get(key)
      const previous = old && old.id === pad.id ? old : {}
      const state = readPad(pad, previous, press, shop)
      // The title accepts every physical button, including triggers.
      // Never start from analog stick drift. Retain the ordinary edges
      // so a held button cannot immediately confirm a menu option.
      if (opening) {
        let buttons = 0
        for (let j = 0; j < (pad.buttons?.length || 0); j++) {
          const b = pad.buttons[j]
          if (b?.pressed || b?.value >= 0.5) buttons |= 1 << j
        }
        if (buttons & ~previous.buttons) press.add('Enter')
        state.held.buttons = buttons
      }
      if (capture) captureEdges(state, previous)
      else if (previous.pending) consumeEdges(state, previous.pending)
      next.set(key, state.held)
      players[count++] = state.input
      if (!capture) this.start ||= state.start
    }
    this.previous = next
    if (two && count === 1) players.reverse()
    return { players, press: opening ? (press.has('Enter') ? ['Enter'] : []) : [...press] }
  }
}
