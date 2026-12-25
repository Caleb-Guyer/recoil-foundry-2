import { react as actPilot } from './act-pilot.mjs'
// Follow the press pilot, then commit to a sheltered opening. Reserve
// the last part of each warning for the flash and a clean trigger edge.
// Only controller inputs change. No simulation or future attacks are read.
import { react as watch } from './press.mjs'
const { abs, min, max, sign, PI } = Math

function center(s, p) {
  // Brake earlier in flight. Both pilots can fit in one opening unless
  // the boss calls for a split, which the regular pilot handles.
  const at = p.x + p.vx * (p.ground ? 0.045 : min(0.3, abs(p.vx) / 1250))
  const [left, right] = s.holes
    .slice()
    .sort((a, b) => abs(a[0] + a[1] - 2 * at) - abs(b[0] + b[1] - 2 * at))[0]
  const delta = (left + right) / 2 - at
  return abs(delta) > 2 ? sign(delta) : abs(p.vx) > 22 ? -sign(p.vx) : 0
}

const clear = (s, p) => !s.bands.some((b) => p[s.axis] > b.lo && p[s.axis] < b.hi)

export function react(g, p, f, u) {
  if (g.show?.act) return actPilot(g,p,f,u)
  const cmd = watch(g, p, f, u)
  const s = g.show
  if (!p.hp || !s || s.age < 10 / 60) return cmd
  const time = s.lead - s.age
  const bit = 1 << p.id
  if (s.axis === 'x' && !s.split && (s.cover & bit || time < 0.72)) cmd.move = center(s, p)

  // Read the small confirmation mark. If the trigger was held going
  // into the chime, release it and tap again from inside the brackets.
  const row = (s.axis === 'y' ? s : s.cross)?.bands[0]
  const high = row?.lo < 40
  const angle = high ? -PI / 2 : PI / 2
  if (
    s.chimed &&
    time < 0.18 &&
    !(s.flags & bit) &&
    clear(s, p) &&
    (!s.cross || clear(s.cross, p))
  ) {
    cmd.fire = !p.fireHeld
    cmd.angle = angle
  }
  // A late kick can dash out of the gap. Aim vertically so recoil
  // carries the pilot away from the marked horizontal band.
  if (time < 0.65) {
    cmd.kick = false
    if (cmd.fire) cmd.angle = angle
  }
  if (
    time < 1.2 &&
    high &&
    (!s.rush || s.rush.waves.every((w) => w.cancelled || (p.x - w.x) * w.from < -w.r))
  ) {
    // Wait for the return wave to pass before dropping from a platform.
    cmd.hold = cmd.jump = false
    cmd.drop = !!p.stand || p.y < 35
    if (p.y >= 35 && p.y < 190 && p.vy < 230) {
      cmd.fire = true
      cmd.angle = -PI / 2
    }
    if (p.y < 35) cmd.fire = false
  }
  if (time < 0.66 && row && !high) {
    // Time the peak of the jump for the flash. Fire down if the pilot
    // is already falling back into the low band.
    cmd.hold = true
    if (p.ground && p.y > 178 && time < (g.m.cloud || g.mod === 'light' ? 0.6 : 0.48))
      cmd.jump = true
    if (!p.ground && p.y + max(0, p.vy) * 0.33 > 160 && p.vy > -40 && time > 0.18) {
      cmd.fire = true
      cmd.angle = PI / 2
    }
  }
  return cmd
}
