// Frozen Playtest 17 response to shields and orange shots. Keep the old
// deck tactic on Express and strike three to measure transfer to 18.
// Identical warning delay, decision cadence and button behavior to human.mjs.
// With both cues disabled this calls the unmodified dodge routine alone.
import { piercing, wire } from '../showdown.js'
import { react as dodge } from './dodge.mjs'
const memory = new WeakMap()

function hold(command) {
  return { ...command, jump: false, drop: false, kick: false, special: false }
}

export function react(g, p, frame, u, pace = 1, readShield = true, readOrange = true) {
  const s = g.show
  if (!p.hp || !s?.bands) {
    memory.delete(p)
    return u
  }
  let m = memory.get(p)
  if (!m || m.index !== s.index) {
    const offset = (frame * 5 + p.id * 3) % 8
    const delay = ((15 + offset) * pace) / 60
    m = { index: s.index, delay, next: delay, command: m?.command }
    memory.set(p, m)
  }
  // Each orange re-aim has a fresh warning. Wait the full delay before
  // using it, then apply the response on the next ordinary decision.
  if (piercing(s) && m.lock !== s.locks) {
    m.lock = s.locks
    m.warned = s.age
  }
  if (s.age + 1e-7 < m.next) return m.command ? hold(m.command) : u
  const shield = readShield && ((!s.intro && !s.hot) || s.cover & (1 << p.id))
  const orange = readOrange && m.warned != null && s.age >= m.warned + m.delay
  const cmd = dodge(g, p, frame, u)
  const roof = readShield && s.press?.cut && !s.press.done ? s.press.cut : 0
  if (shield || orange || roof) respond(g, p, s, cmd, orange, roof)
  m.next = s.age + ((8 + ((frame + p.id) % 3)) * pace) / 60
  m.command = cmd
  return cmd
}

function respond(g, p, s, cmd, orange, roof) {
  const time = s.lead - s.age
  // Keep a little room to brake. A hard reversal near a gap can take
  // the pilot all the way through it before the next input correction.
  if (s.axis === 'x' && !s.split) {
    const stop = p.x + p.vx * (p.ground ? 0.05 : 0.17)
    const center = s.holes
      .map(([l, r]) => (l + r) / 2)
      .sort((a, b) => Math.abs(a - stop) - Math.abs(b - stop))[0]
    const dx = center - stop
    cmd.move = Math.abs(dx) > 13 ? Math.sign(dx) : !p.ground && Math.abs(p.vx) > 55 ? -Math.sign(p.vx) : 0
  }
  // Only the later Main Line call explicitly warns that the orange
  // return punches through cover. Move off an aimed file if there is
  // time to return to the gap. Wait until the roof is safely past.
  const dodgeReturn = orange && !s.intro && !s.express && s.index >= 3 && !roof
  if (orange && (s.axis === 'y' || (dodgeReturn && time > 1.5)) && time > 0.72 && p.ground) {
    const nearest = s.guns
      .filter((q) => q.axis === 'x')
      .map((q) => q.at + 96 * (q.slope || 0))
      .sort((x, y) => Math.abs(p.x - x) - Math.abs(p.x - y))[0]
    const dx = p.x - nearest
    if (Math.abs(dx) < 26) cmd.move = p.x < 52 ? 1 : p.x > 460 ? -1 : Math.sign(dx) || 1
    else cmd.move = 0
  }
  if (time < 0.72) return
  // Read the mint line and the ends of the striped teeth. Use the
  // low orange marks at stops that soften a hit only at deck height.
  const deck = orange && !s.intro && (s.express || s.index === 2)
  const line = Math.max(wire(s), roof, deck ? 213 : 0)
  cmd.jump = cmd.hold = cmd.kick = false
  cmd.drop = !!p.stand || p.y < 35
  cmd.fire = !p.ground && p.y >= 35 && p.y < line && p.vy < 100
  cmd.angle = -Math.PI / 2
  if (!dodgeReturn) return
  // Hop a marked low row. Parry only on an ordinary correction tick
  // when the spring is free and no assisted kick target is lit.
  const low = s.guns.some((q) => q.axis === 'y' && q.at > 210)
  cmd.hold = low && !s.rush
  cmd.jump = cmd.hold && p.ground && p.y > 200 && s.fireAt - s.age < 0.28
  if (cmd.hold) cmd.fire = false
  if (p.springs && !p.dashCD && !p.target && !p.kickHeld) {
    cmd.kick = g.enemy.some((b) =>
      b.piercing && !b.remove && Math.hypot(p.x - b.x, p.y - b.y) < 23 &&
      (p.x - b.x) * b.vx + (p.y - b.y) * b.vy > 0)
    if (cmd.kick) cmd.angle = Math.PI / 2
  }
}
