// A signal has its own position. The pilot at zero HP is still the
// owner of any returning shots and stays out of the living crew.
const { hypot, min, max } = Math
const clamp = (v, lo, hi) => max(lo, min(hi, v))

export function spotterSeat(g) {
  if (!g.rescues || g.finish || g.players.length !== 2) return -1
  const [a, b] = g.players
  return !a.hp && b.hp === 1 ? 0 : !b.hp && a.hp === 1 ? 1 : -1
}

// The survivor opts in shot by shot. Use the sight they saw at the
// start of the tick. The spotter never presses the survivor's trigger.
export function canShareAim(g) {
  const s = g.spotter
  if (!s?.signal || s.route || g.finale?.phase === 3 || spotterSeat(g) !== s.id) return false
  const p = g.players[1 - s.id]
  return hypot(s.x - p.x, s.y - p.y) >= 12
}

function cancelQueued(s, p) {
  if (!s.queued) return
  p.fireBuf = 0
  s.queued = false
}

export function sharedInput(g, inputs) {
  const s = g.spotter
  if (!s) return inputs
  s.linked = false
  // Hit-stop runs the survivor's input buffer but skips steerSpotter.
  // Save a deliberate tap for the first moving frame. A queued route
  // must also veto a shared shot while the world is frozen.
  const caller = inputs[s.id]
  if (g.freeze > 0) {
    if (caller?.kick) s.callQueued = true
    if (!caller?.fire) s.inherited = false
    else if (!s.inherited && !s.firing) s.aimQueued = true
  } else if (s.callQueued || s.aimQueued) {
    inputs = inputs.slice()
    inputs[s.id] = { ...caller, kick: s.callQueued || caller?.kick, fire: s.aimQueued || caller?.fire }
    s.callQueued = s.aimQueued = false
  }
  const p = g.players[1 - s.id]
  const u = inputs[p.id]
  // A survivor usually has the trigger down already. An intentional
  // second press can change aim without releasing it or firing again.
  // Starting both together, or pressing ordinary Fire again, stays local.
  const route = s.callQueued || inputs[s.id]?.kick || s.route
  const ready = !route && canShareAim(g) && !u?.kick && !u?.down && !p.kickBuf
  if (!ready || !u?.link || !u.fire || !s.ownHeld) s.takeAim = false
  else if (!s.linkHeld) s.takeAim = true
  s.linkHeld = !!u?.link
  s.ownHeld = !!u?.fire
  // Only a tap begun on the linked trigger can leave a shared shot
  // waiting on cooldown. Don't fire it after the mark is withdrawn.
  if (!p.fireBuf) s.queued = false
  if (route || !s.signal || g.finale?.phase === 3 ||
      spotterSeat(g) !== s.id || u?.kick || u?.down) cancelQueued(s, p)
  if (u?.fire && !s.takeAim && s.queued) {
    s.queued = false
    p.queuedAngle = u.angle
    p.queuedDown = u.down
  }
  if (!ready || !u?.link || (u.fire && !s.takeAim)) return inputs
  s.linked = true
  if (!p.fireHeld) s.queued = true
  // Enter through the ordinary manual trigger before the input buffer,
  // so a joint shot has the same costs, taps, recoil and perks as any other.
  const result = inputs.slice()
  result[p.id] = { ...u, fire: true, angle: Math.atan2(s.y - p.y, s.x - p.x) }
  return result
}

export function steerSpotter(g, inputs, dt) {
  const id = spotterSeat(g)
  if (id < 0) {
    g.spotter = null
    return
  }
  const p = g.players[id]
  const u = inputs[id] || {}
  const dx = u.spotDX ?? (u.move || 0)
  const dy = u.spotDY ?? (Number(!!(u.down || u.drop)) - Number(!!(u.hold || u.jump)))
  if (g.spotter?.id !== id)
    g.spotter = { id, x: p.x, y: p.y, signal: 0, flash: 0, cooldown: 0, armed: true,
      inherited: !!p.fireHeld, dx, dy, mouseX: u.spotX, mouseY: u.spotY, age: 0,
      ownHeld: !!inputs[1 - id]?.fire, linkHeld: !!inputs[1 - id]?.link }
  const s = g.spotter
  s.age = (s.age || 0) + dt
  const step = 235 * dt / max(1, hypot(dx, dy))
  // Mouse coordinates are screen relative. Apply the updated camera
  // here so scrolling alone never counts as moving the pointer.
  s.x = clamp(u.spotX == null ? s.x + dx * step : u.spotX + g.cam, g.cam + 12, g.cam + 500)
  s.y = clamp(u.spotY == null ? s.y + dy * step : u.spotY - g.lift, 32 - g.lift, 234 - g.lift)
  s.flash = max(0, s.flash - dt)
  s.cooldown = max(0, s.cooldown - dt)
  // A held trigger at knockout isn't a call. Let go or deliberately
  // steer before lighting the sight, including on a shared keyboard.
  if (!u.fire || u.kick || ((dx || dy) && hypot(dx - s.dx, dy - s.dy) > 0.28) ||
      (u.spotX != null && (s.mouseX == null || hypot(u.spotX - s.mouseX, u.spotY - s.mouseY) > 4)))
    s.inherited = false
  if (!dx && !dy) s.dx = s.dy = 0
  // Continue an intentional call while steering. Holding Kick through
  // a knockout must never start one, nor repeat the directional sound.
  const calling = u.kick || (u.callHeld && s.kicking)
  // A deliberate route tap has one quiet, directional click. Reuse
  // the short menu switch sound, never the boss warning channel.
  s.click = max(0, (s.click || 0) - dt)
  if (u.kick && !s.kicking && !s.click) {
    s.click = 0.65
    const side = clamp((s.x - g.players[1 - id].x) / 105, -1, 1)
    g.sounds.push(['select', side, 1])
  }
  s.kicking = !!calling
  // Kick calls a route. During the escape either button does this.
  // A kick over a held trigger stays a route until a fresh Fire press.
  if (calling || (!s.inherited && u.fire)) {
    const wasRoute = s.route
    if (calling || !s.firing) s.route = !!calling || g.finale?.phase === 3
    if (!s.signal || s.route !== wasRoute) s.markAt = s.age
    s.signal = 0.55
  } else s.signal = max(0, s.signal - dt)
  s.firing = !!u.fire && !s.inherited
  if (s.route || !s.signal) s.linked = false
  if (s.lastX != null) s.armed = !!((s.armed || dx || dy || u.spotX != null) &&
      hypot(s.x - s.lastX, s.y - s.lastY) >= 32)
}

// Credit the caller, never invoke teamPlay (which tops up both cores).
// Staying parked with the trigger held cannot keep collecting the same call.
function confirm(g, s, kind) {
  if (s.cooldown || !s.signal || !s.armed) return
  s.armed = false
  s.lastX = s.x
  s.lastY = s.y
  s.lastCall = kind
  s.flash = 0.24
  s.cooldown = 0.65
  g.spotPlays = (g.spotPlays || 0) + 1
  const caller = g.players[s.id]
  if (caller) caller.callsMade = (caller.callsMade || 0) + 1
  if (kind === 'door' || kind === 'dawn') g.exitCalls = (g.exitCalls || 0) + 1
  if (currentCalls(g) <= 5) g.teamFinishes = (g.teamFinishes || 0) + 1
}

// Observe ordinary weapon hits only after the target accepted the damage.
export function spotHit(g, e, shooter) {
  const s = g.spotter
  if (s && shooter?.hp === 1 && s.id !== shooter.id && !g.finish &&
      hypot(e.x - s.x, e.y - s.y) < (e.r || 0) + 16)
    confirm(g, s, 'target')
}

// Resolve these from the escape's own hit test, once per shutter or pulse.
// A fresh opening is a new call even if it repeats the previous position.
export function spotExit(g, kind) {
  const s = g.spotter
  if (!s || spotterSeat(g) !== s.id) return
  s.armed = true
  s.cooldown = 0
  confirm(g, s, kind)
}

export function checkSpot(g) {
  const s = g.spotter
  if (!s) return
  if (spotterSeat(g) !== s.id) {
    cancelQueued(s, g.players[1 - s.id])
    g.spotter = null
    return
  }
  if (g.finale?.phase === 3) {
    cancelQueued(s, g.players[1 - s.id])
    s.linked = false
    if (!s.route) s.markAt = s.age
    s.route = true
  }
  const pilot = g.players[1 - s.id]
  if (g.finale?.phase !== 3 && hypot(s.x - pilot.x, s.y - pilot.y) < 36) {
    confirm(g, s, 'route')
  }
}

export function currentCalls(g) {
  return g.finale?.phase === 3 ? g.exitCalls || 0 : (g.spotPlays || 0) - (g.exitCalls || 0)
}

// A heart left on board is worth 25 points. A crew that clears a leg
// shorthanded can salvage at most 20. Reserve half for the escape.
export function spotScore(g) {
  if (!g.spotPlays || g.players.length !== 2 || !g.players.some(p => !p.hp) ||
      !g.players.some(p => p.hp > 0)) return 0
  const exit = g.exitCalls || 0
  const fight = min(5, g.spotPlays - exit)
  return g.job === 'boss' || g.job === 'ghost' ? 2 * (fight + min(5, exit)) : 4 * fight
}
