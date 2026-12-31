// Button edges belong to a physical controller. Browser indices can have
// holes and can be reused after a controller disconnects.
function idlePad() {
  return {
    move: 0,
    up: false,
    hold: false,
    jump: false,
    drop: false,
    fire: false,
    link: false,
    kickHeld: false,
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
    up: held.up,
    hold: held.a,
    jump: tap('a'),
    drop: tap('down'),
    down: held.down,
    fire: held.rt || held.aim || held.x,
    link: held.lb,
    special: tap('y'),
    kick: tap('rb') || tap('b'),
    kickHeld: held.rb || held.b,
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
  q.link ||= u.link && !previous.lb
  q.special ||= u.special
  q.start ||= state.start
  // Only a fresh chord can carry a downshot. An old hold that ended in
  // the stall stays released, and a new trigger replaces the last aim.
  const trigger = u.fire && !(previous.rt || previous.x || previous.aim)
  if (trigger || (u.fire && u.drop)) q.downShot = u.down && u.angle == null
  // A trigger held before the stall and then released must stop firing.
  // For a new shot, retain its last aim if the stick returns to neutral.
  if (u.fire && (q.fire || trigger)) {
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
  u.link ||= q.link
  u.special ||= q.special
  state.start ||= q.start
  if (!u.fire && q.fire) {
    u.fire = true
    u.angle = q.angle
  }
  if (u.fire && u.angle == null && q.downShot) u.down = true
}

const muted = { add() {} }

function neutral(held) {
  return !(held.left || held.right || held.up || held.down || held.aim ||
    held.a || held.b || held.x || held.y || held.rb || held.lb || held.rt || held.start)
}

export class Pads {
  constructor() {
    this.previous = new Map()
    this.seats = []
    this.two = false
    this.lost = 0
    // In gameplay Start pauses and B kicks. Both give Escape in menus.
    this.start = false
  }

  capture(two = this.two) {
    this.poll(two, true)
  }

  clearPending() {
    this.start = false
    for (const held of this.previous.values()) held.pending = undefined
  }

  sample(two, opening = false, shop = false, riding = true, owner) {
    return this.poll(two, false, opening, shop, riding, owner)
  }

  // Also called by the browser event. A fast unplug/replug can reuse the
  // same index and model between two polls, including during a stalled frame.
  disconnect({ index, id }) {
    const i = this.seats.findIndex(s => s?.online && s.index === index && s.id === id)
    if (i < 0) return
    this.seats[i].online = false
    this.previous.delete(index)
    if (i === 0 || this.two) {
      this.lost |= 1 << i
      this.clearPending()
    }
  }

  // Decide seats when boarding. From then on, reserve a missing seat even
  // if the survivor is now the only pad or a replacement has a lower index.
  bind(devices, two, riding, next) {
    if (!riding || this.two !== two) {
      this.seats = []
      this.lost = 0
    }
    this.two = two
    const seats = this.seats
    for (const s of seats) {
      if (!s?.online) continue
      const pad = devices.get(s.index)
      if (!pad || pad.id !== s.id) this.disconnect(s)
    }
    let available
    for (const entry of devices) {
      const [index, pad] = entry
      if (seats[0]?.online && seats[0].index === index) continue
      if (seats[1]?.online && seats[1].index === index) continue
      const old = this.previous.get(index)
      // Do not silently enlist an already-connected third controller.
      if (riding && old?.ignored && old.id === pad.id) {
        next.set(index, old)
        continue
      }
      available ??= []
      available.push(entry)
    }
    if (available) this.join(available, two && devices.size === 1, next)
  }

  // Resolve reservations together. A new device on the old P1 index
  // must not steal P1 from a returning pad on a new index.
  join(available, singleCoop, next) {
    const seats = this.seats
    const assign = (i, j) => {
      const [index, pad] = available.splice(j, 1)[0]
      seats[i] = { index, id: pad.id, online: true, blocked: !!seats[i] }
    }
    for (const exact of [true, false]) {
      for (const [i, seat] of seats.entries()) {
        if (!seat || seat.online) continue
        const j = available.findIndex(([index, pad]) => pad.id === seat.id && (!exact || index === seat.index))
        if (j >= 0) assign(i, j)
      }
    }
    while (available.length) {
      const [index, pad] = available[0]
      let i = seats.findIndex(s => s && !s.online && s.index === index)
      if (i < 0) i = seats.findIndex(s => s && !s.online)
      if (i < 0 && seats[0] && seats[1]) {
        next.set(index, { ignored: true, id: pad.id })
        available.shift()
        continue
      }
      if (i < 0) i = seats[0] || singleCoop ? 1 : 0
      assign(i, 0)
    }
  }

  poll(two, capture, opening = false, shop = false, riding = true, owner) {
    this.start = false
    const players = [idlePad(), idlePad()]
    const press = new Set(),
      next = new Map()
    let pads
    try {
      pads = globalThis.navigator?.getGamepads?.()
    } catch {
      // An embedded page can be denied Gamepad API access.
      pads = []
    }
    const devices = new Map()
    for (let i = 0; i < (pads?.length || 0); i++) {
      const pad = pads[i]
      if (!pad || pad.connected === false || pad.mapping !== 'standard') continue
      devices.set(pad.index ?? i, pad)
    }
    this.bind(devices, two, riding, next)
    // Share a single pad. Once two have seats, a missing pilot keeps
    // their turn even while the other pad is the only one online.
    const personal = owner != null && two && this.seats[0] && this.seats[1]
    for (let i = 0; i < this.seats.length; i++) {
      const seat = this.seats[i]
      if (!seat?.online) continue
      const key = seat.index, pad = devices.get(key)
      const old = this.previous.get(key)
      const previous = old && old.id === pad.id ? old : {}
      // Still sample both pads so a held A can't carry into the next turn.
      const silent = seat.blocked || (personal && i !== owner)
      const state = readPad(pad, previous, silent ? muted : press, shop)
      next.set(key, state.held)
      if (seat.blocked) {
        // Waking a pad often requires pressing A or Start. Require a
        // release before it can resume, accept a reward or fire a shot.
        seat.blocked = !neutral(state.held)
        continue
      }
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
      if (capture && !this.lost) captureEdges(state, previous)
      else if (previous.pending) consumeEdges(state, previous.pending)
      players[i] = state.input
      if (!capture) this.start ||= state.start
    }
    this.previous = next
    const disconnected = this.lost
    if (disconnected) {
      if (!capture) this.lost = 0
      this.start = false
      press.clear()
    }
    return { players, disconnected, press: opening ? (press.has('Enter') ? ['Enter'] : []) : [...press] }
  }
}
