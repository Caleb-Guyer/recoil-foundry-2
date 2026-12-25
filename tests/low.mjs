// Hold the marked gap and keep ordinary jumps below the ceiling battery.
// Only visible guns, live bullets, the HUD, marks and pilot pose are used.
import { react as chime } from './chime.mjs'
const { abs, PI } = Math

export function react(g, p, f, u) {
  const cmd = chime(g, p, f, u)
  const s = g.show
  // Allow ten frames to notice a warning and leave time for the chime.
  if (!p.hp || !s?.hot || s.age < 10 / 60 || s.lead - s.age < 0.72) return cmd
  const waves = s.rush?.waves
  const cover = s.cover & (1 << p.id)
  const inside = s.axis === 'y' || s.holes.some(([l, r]) => p.x >= l && p.x <= r)
  if (!waves && cover) {
    // Don't chase a parry that could pull the pilot out of the gap.
    if (inside) cmd.kick = false
    cmd.fire = false
    cmd.hold = true
    cmd.drop = p.y < 35
    const volley = s.guns.some((q) => q.axis === 'y' && q.at >= 210)
    const threat = g.enemy.some(
      (b) => b.y > 200 && abs(b.vy) < 100 && (p.x - b.x) / b.vx > 0 && (p.x - b.x) / b.vx < 0.37,
    )
    cmd.jump = p.ground && p.y > 210 && (threat || (volley && s.fireAt - s.age < 0.3))
    // Fire upward to descend from an exposed high position. Only boost
    // a falling jump if a round is about to skim across the floor.
    if (p.y >= 35 && p.y < 110 && p.vy < 75) {
      cmd.fire = true
      cmd.angle = -PI / 2
    }
    if (!p.ground && p.vy > 50 && p.y > 132 && p.y < 180 && threat) {
      cmd.fire = true
      cmd.angle = PI / 2
    }
  }
  if (waves && cover && inside && p.y < 130 && p.vy < -10) {
    cmd.hold = false
    cmd.fire = false
  }
  return cmd
}
