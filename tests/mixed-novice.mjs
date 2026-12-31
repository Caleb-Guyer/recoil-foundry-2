// A first-timer on a shared screen. Sample coarse visible positions at
// human intervals. No boss scripts, aim vectors, forecasts or order helpers.
// Pass a fresh memory object per leg. Never write to the simulation.
import { blank } from '../catalog.js'

export function novice(g, p, f, state) {
  const leg = g.level + (g.loop ? 24 : 0)
  if (state.next == null) {
    state.next = leg === 1 ? 46 : 14
    state.reads = 0
    state.held = blank()
    state.lastKick = 0
    state.lastJump = 0
    state.lastCore = 0
  }
  if (f < state.next) {
    const u = { ...state.held, kick: false, jump: false, special: false, drop: false }
    if (f >= state.stop) u.move = 0
    return u
  }
  const read = ++state.reads
  // Initially 500–700 ms, eventually 400–600 ms. No RNG consumption.
  state.next = f + 30 - Math.min(6, Math.floor(leg / 4)) + ((leg * 5 + read * 7) % 13)
  const u = (state.held = blank())
  state.stop = state.next
  const mate = g.players[1 - p.id]
  const dx = mate.x - p.x
  if (!p.hp) {
    if (mate.hp) u.move = Math.sign(dx)
    return u
  }
  const visible = (o) => o && o.x > g.cam && o.x < g.cam + 512 && o.y + g.lift > 22 && o.y + g.lift < 256
  const closeIn = (distance, margin) => {
    if (Math.abs(distance) <= margin) return
    u.move = Math.sign(distance)
    // Rough tap for a short distance. Ignores momentum, ice and recoil.
    state.stop = f + Math.max(7, Math.round(Math.abs(distance) / 3))
  }
  if (mate.hp) state.downSince = null
  else state.downSince ??= f
  if (!mate.hp && f - state.downSince < 240 && (!g.rescues || p.hp > 1)) {
    closeIn(dx, 19)
    u.drop = p.ground && p.y < mate.y - 32
    u.jump =
      p.ground && g.gaps.some((h) => h.x < Math.max(mate.x, p.x) && h.x + h.w > Math.min(mate.x, p.x))
    u.hold = u.jump
    return u
  }
  const stuck = Math.abs(p.x - state.x) < 12 && state.walking
  const prize = g.drops.find((d) => (d.kind === 'key' || d.kind === 'ore') && visible(d))
  const target = prize || (visible(g.post) && g.post)
  const arena = g.arena || g.foes.some((e) => e.boss && visible(e))
  const ledge = g.gaps.some((h) => h.x >= p.x && h.x - p.x < 98 && h.x < g.cam + 512)
  u.fire = true
  if (target) {
    closeIn(target.x - p.x, 20)
    u.jump = p.ground && target.y < p.y - 26
    u.drop = leg >= 4 && p.ground && target.y > p.y + 36
    if (u.drop) u.fire = false
  } else if (arena) {
    // Copy a partner's broad movements, often a beat too late.
    if (mate.hp && Math.abs(dx) > 58) closeIn(dx, 40)
    else if (p.x - g.cam < 85 || p.x - g.cam > 427) u.move = p.x - g.cam < 85 ? 1 : -1
    else if (read % 4 === 0) u.move = read % 8 ? 1 : -1
    u.jump = p.ground && (mate.y < p.y - 55 || read % 4 === 1)
    if (leg >= 5 && p.y < 90 && mate.y > p.y + 70) {
      u.fire = false
      u.drop = true
    }
  } else {
    u.move = 1
    u.jump = p.ground && (ledge || stuck || (mate.y < p.y - 55 && dx > 0))
    if (stuck && f > 120 && read % 3 !== 0) u.fire = false
  }
  if (u.jump && f - state.lastJump < 45) u.jump = false
  if (u.jump) state.lastJump = f
  u.hold = u.jump
  // Try the kick on a nearby marked target, or when stuck. Occasionally
  // try the core after the first few cars, regardless of cooldown.
  if (f - state.lastKick > (leg < 5 ? 160 : 103) && (stuck || p.target || (arena && read % 5 === 0))) {
    u.kick = true
    state.lastKick = f
  }
  if (leg >= 3 && f - state.lastCore > (state.lastCore ? 490 : 164)) {
    u.special = true
    state.lastCore = f
  }
  state.x = p.x
  state.walking = !!u.move
  return u
}
