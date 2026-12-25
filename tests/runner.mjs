// A pair that stays on the deck for every covered Max approach. Keep
// the ordinary gap assignment, but time parries, jumps and the last
// trigger edge independently for each pilot. No forward simulation.
import { react as deck } from './deck.mjs'
const { max, PI } = Math

function finish(s, p, cmd, time, light) {
  const row = (s.axis === 'y' ? s : s.cross)?.bands[0]
  const up = row?.lo > 40
  const clear =
    (!row || p.y <= row.lo || p.y >= row.hi) &&
    (s.axis === 'y' || s.holes.some(([l, r]) => p.x >= l && p.x <= r))
  // Do not take off early if the return wave hasn't passed.
  if (s.rush?.waves.some((w) => !w.cancelled && (p.x - w.x) * w.from > -w.r)) return cmd
  cmd.angle = up ? PI / 2 : -PI / 2
  cmd.fire = false
  cmd.kick = false
  cmd.hold = up
  cmd.jump = up && p.ground && p.y > 177 && time < (light ? 0.61 : 0.45)
  cmd.drop = !up && (!!p.stand || p.y < 35)
  if (!p.ground && up && p.vy > -30 && p.y + max(0, p.vy) * 0.2 > 169) cmd.fire = true
  if (!p.ground && !up && p.y >= 35 && p.y < 187 && p.vy < 150) cmd.fire = true
  // Release a held trigger to secure the tap, even on a spoiled counter.
  if (time < 0.18 && clear && !(s.flags & (1 << p.id))) cmd.fire = !p.fireHeld
  return cmd
}

function sweep(waves, p, cmd) {
  for (const w of waves) {
    const speed = (512 + 2 * w.r) / w.span
    const eta = ((p.x - w.x) * w.from - w.r) / speed
    if (w.cancelled || eta < (-2 * w.r) / speed) continue
    const path = w.low ? p.y > 182 : p.y < 187
    if (w.parry && p.springs && p.dashCD < 0.05) {
      if (eta < 0.14 && path) cmd.kick = true
    } else if (w.low && eta < 0.42) {
      cmd.hold = true
      cmd.jump = p.ground
      cmd.drop = false
      cmd.fire = !p.ground && p.vy > -50 && p.y > 150
      cmd.angle = PI / 2
    }
    break
  }
}

function deflect(g, p, waves) {
  // Avoid a marked kick that would pull us out of cover. Save a spring
  // when a gold wave is closing in. Deflect a loose round into the floor
  // so the dash ends on the deck instead of carrying us into another file.
  if (!p.ground || !p.springs || p.dashCD || p.kickHeld || p.inv || p.target) return false
  if (
    waves.some((w) => {
      const d = (p.x - w.x) * w.from
      return w.parry && !w.cancelled && d > -w.r && d < 350
    })
  )
    return false
  return g.enemy.some((q) => {
    const dx = q.x - p.x,
      dy = q.y - p.y
    return !q.remove && dx * q.vx + dy * q.vy < 0 && dx * dx + dy * dy < 22.6 * 22.6
  })
}

export function react(g, p, f, u) {
  const cmd = deck(g, p, f, u)
  const s = g.show
  if (!p.hp || !s?.hot || s.age < 10 / 60 || !(s.cover & (1 << p.id))) return cmd
  const time = s.lead - s.age
  if (time < 0.72) return s.split ? cmd : finish(s, p, cmd, time, g.m.cloud || g.mod === 'light')
  cmd.jump = cmd.hold = cmd.kick = false
  cmd.drop = !!p.stand || p.y < 35
  cmd.fire = !p.ground && p.y >= 35 && p.y < 195 && p.vy < 170
  cmd.angle = -PI / 2
  const waves = s.rush?.waves || []
  sweep(waves, p, cmd)
  if (deflect(g, p, waves)) {
    cmd.kick = true
    cmd.angle = PI / 2
  }
  return cmd
}
