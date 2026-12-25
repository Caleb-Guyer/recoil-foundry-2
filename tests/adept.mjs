// Follow the marked gun lines inside a covered opening. This pilot reads
// the same warnings as press.mjs and changes only controller inputs. No
// simulation, enemy history, build inspection or lookahead is involved.
import { react as previous } from './press.mjs'
const { abs, min, max, sign } = Math

// Brake earlier in the air, using the same rule as the press pilot.
const stop = (p) => p.x + p.vx * (p.ground ? 0.045 : min(0.3, abs(p.vx) / 1250))
const steer = (p, x) => {
  const delta = x - stop(p)
  return abs(delta) > 2 ? sign(delta) : abs(p.vx) > 22 ? -sign(p.vx) : 0
}

function shelter(s, p, fly) {
  const at = stop(p)
  const [left, right] = s.holes
    .slice()
    .sort((a, b) => abs(a[0] + a[1] - 2 * at) - abs(b[0] + b[1] - 2 * at))[0]
  const center = (left + right) / 2
  // First line up the nearest gap. Once the aim is visible, choose
  // a side clear of the slanted files. Recenter for the final flash.
  if (s.lead - s.age <= 0.72 || !(s.age > s.fireAt - 0.55) || !s.guns.length) return center
  const y = fly ? 35 : p.y + p.vy * 0.15
  const files = s.guns.filter((q) => q.axis === 'x').map((q) => q.at + (y - 138) * (q.slope || 0))
  let target = center,
    score = Infinity
  for (let x = left + 6; x <= right - 6; x += 5) {
    const room = min(...files.map((q) => abs(x - q)))
    const cost = abs(x - at) * 0.35 + abs(x - center) * 0.2 + 3 * max(0, 22 - room)
    if (cost < score) {
      target = x
      score = cost
    }
  }
  return target
}

export function react(g, p, f, u) {
  const cmd = previous(g, p, f, u)
  const s = g.show
  if (!p.hp || !s || s.age < 10 / 60) return cmd
  // If both sweeps are low, stay high through the return.
  const waves = s.rush?.waves
  const fly = waves && waves.every((w) => w.low)
  if (fly) {
    cmd.jump = p.ground
    cmd.hold = true
    cmd.fire = !p.ground && p.y + p.vy * 0.15 > 36
    cmd.drop = cmd.down = false
    cmd.angle = Math.PI / 2
  }
  // Don’t spend a spring on a dash that could pull us out of shelter.
  const cover = s.cover & (1 << p.id)
  const inside = s.axis === 'y' || s.holes.some(([l, r]) => p.x >= l && p.x <= r)
  if (cover && inside && (fly || !waves)) cmd.kick = false
  if (s.axis === 'x' && !s.split && (cover || s.lead - s.age < 0.72)) {
    cmd.move = steer(p, shelter(s, p, fly))
  }
  return cmd
}
