// A signal has its own position. The pilot at zero HP is still the
// owner of any returning shots and stays out of the living crew.
const { hypot, min, max } = Math
const clamp = (v, lo, hi) => max(lo, min(hi, v))

export function spotterSeat(g) {
  if (!g.rescues || g.finish || g.players.length !== 2) return -1
  const [a, b] = g.players
  return !a.hp && b.hp === 1 ? 0 : !b.hp && a.hp === 1 ? 1 : -1
}

export function steerSpotter(g, inputs, dt) {
  const id = spotterSeat(g)
  if (id < 0) {
    g.spotter = null
    return
  }
  const p = g.players[id]
  const u = inputs[id] || {}
  const dx = u.move || 0
  const dy = Number(!!(u.down || u.drop)) - Number(!!(u.hold || u.jump))
  if (g.spotter?.id !== id)
    g.spotter = { id, x: p.x, y: p.y, signal: 0, flash: 0, cooldown: 0, armed: true,
      inherited: !!p.fireHeld, dx, dy, mouseX: u.spotX, mouseY: u.spotY }
  const s = g.spotter
  const step = 235 * dt / max(1, hypot(dx, dy))
  // Mouse coordinates are screen relative. Apply the updated camera
  // here so scrolling alone never counts as moving the pointer.
  s.x = clamp(u.spotX == null ? s.x + dx * step : u.spotX + g.cam, g.cam + 12, g.cam + 500)
  s.y = clamp(u.spotY == null ? s.y + dy * step : u.spotY - g.lift, 32 - g.lift, 234 - g.lift)
  s.flash = max(0, s.flash - dt)
  s.cooldown = max(0, s.cooldown - dt)
  // A held trigger at knockout isn't a call. Let go or deliberately
  // steer before lighting the sight, including on a shared keyboard.
  if (!u.fire || u.kick || (dx && dx !== s.dx) || (dy && dy !== s.dy) ||
      (u.spotX != null && (s.mouseX == null || hypot(u.spotX - s.mouseX, u.spotY - s.mouseY) > 4)))
    s.inherited = false
  s.dx = dx
  s.dy = dy
  s.signal = !s.inherited && (u.fire || u.kick) ? 0.55 : max(0, s.signal - dt)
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
    g.spotter = null
    return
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
