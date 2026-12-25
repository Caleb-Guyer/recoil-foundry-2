// Trained solo pilot. The base controller still plays jobs and main attacks.
// These helpers use the painted geometry and the current warning bar only.
import { createPilot } from './secret-pilot.mjs'
import { blank } from '../catalog.js'
import { hasMutation } from '../mutations.js'
const { abs, sign, min, max, hypot, PI } = Math
const clamp = (v, low, high) => min(high, max(low, v))

function steer(p, x) {
  const v = p.vx
  const stop = p.x + v * (p.ground ? 0.054 : min(0.39, 0.028 + abs(v) / 1320))
  return abs(x - stop) > 3 ? sign(x - stop) : !p.ground && abs(v) > 26 ? -sign(v) : 0
}
function aim(g, p, h, s) {
  const cmd = blank()
  const gate = h.live ? h.progress * h.duration : (h.wind - 1) * h.delay
  // A white pause mark puts the launch AFTER the gate closes. Take
  // the jump on the first note, then run on the release chime.
  const rest = h.phrase?.rest || 0
  const t = gate - rest
  const d = sign(s.slide)
  const high = s.bottom < 220
  const low = s.top > 100
  // Judge the bolt against the center of the seam *at deck height*.
  // Commit to passing behind a far mark and leading a close mark.
  const x = s.start + s.slope * 74
  const mark = (s.boltX - x) * d
  const trail = rest || mark > 72
  const z = d * (p.x - x),
    v = p.vx * d

  if (high) {
    cmd.jump = p.ground && p.y > s.bottom - 10 && gate >= -0.28
    cmd.hold = cmd.jump || !p.ground
    if (!p.ground && t > -0.35 && p.vy > -20 && t < 0.55 && p.y + p.vy * 0.18 > s.bottom - 5) {
      if (g.m.skip && !p.airJump) cmd.jump = true
      else if (p.y > s.bottom - 5 && p.springs && !p.dashCD && !hasMutation(p, 'echo')) {
        cmd.kick = true
        cmd.angle = -PI / 2
      } else {
        cmd.fire = cmd.down = true
        cmd.angle = PI / 2
      }
    }
  } else if (t < -0.5 || low || s.slope) {
    cmd.drop = !!p.stand || (!p.ground && (p.y < 35 || g.m.dive))
    if (!cmd.drop && !p.ground && p.y < 190 && p.vy < 135 && t < -0.3) {
      cmd.fire = true
      cmd.angle = -PI / 2
    }
  }
  // Bring the pilot into a running start, then follow the moving front
  // edge before it reaches the marked bolt. Aim further back for skates.
  const speed = g.m.skate ? 246 : 185
  const head = rest ? 1 : trail ? (s.returning ? 0 : -10) : min(s.half - 9, 22)
  const startOffset = head - speed * (high ? 0.24 : 0.255)
  if (!d) {
    cmd.move = steer(p, x)
    return cmd
  }
  if (rest && t < -(high ? 0.27 : 0.14)) {
    cmd.move = steer(p, x - d * (high ? 16 : 10))
  } else if (rest && t < 0) {
    cmd.move = d
  } else if (t < -0.48) {
    cmd.move = steer(p, x + d * startOffset)
  } else if (t < 0) {
    // Estimate how far one continuous sprint can go before impact.
    // Use the ground acceleration until the planned jump, then air control.
    const run = (v0, time, a) => {
      const accel = clamp((speed - v0) / a, 0, time)
      return accel * (v0 + (accel * a) / 2) + (time - accel) * speed
    }
    const ground = p.ground ? max(0, -t - (high ? 0.26 : 0)) : 0
    const air = -t - ground
    const runout = run(v, ground, 1480) + run(min(speed, v + ground * 1480), air, 577)
    const gain = z + runout - head
    cmd.move = d * (gain < 5 ? 1 : gain > 15 ? (p.ground && v > 70 ? 0 : -1) : v > 100 ? 0 : 1)
  } else {
    const offset = (p.x - s.x - s.slope * (p.y - 160)) * d
    const turned = s.returning && t >= (h.duration - rest) * 0.5
    // Begin braking early enough to reverse without a kick.
    const toTurn = s.returning ? (h.duration - rest) * 0.5 - t : 10
    const back = toTurn < (p.ground ? (trail ? 0.13 : 0.145) : 0.25)
    const drift = v * (p.ground ? 0.05 : 0.13)
    const wants = back ? -1 : 1
    const lead = 10
    cmd.move = d * wants
    if (!back || turned) {
      if ((offset + drift) * wants > lead + 14 && v * wants > 205)
        cmd.move = p.ground ? 0 : -d * wants
    }
  }
  // A parry should maintain horizontal speed through the lane. Mirror
  // Twin teleports on a kick, so rely on steering with that mutation.
  if (!cmd.jump && p.springs && !p.dashCD && !p.kickHeld && !hasMutation(p, 'echo')) {
    for (const b of g.enemy) {
      if (b.remove || b.vy < 100) continue
      const dx = b.x - p.x,
        dy = p.y - b.y
      if (dy > 0 && hypot(dx, dy) < (g.m.bat ? 55 : 23)) {
        cmd.kick = true
        cmd.fire = false
        const angle = Math.acos(d * 0.45)
        cmd.angle = high ? -angle : angle
        break
      }
    }
  }
  return cmd
}

// Match the fast profile: ten frames to react and a three-frame
// steering interval. An edge action never repeats while holding a command.
export function createReader() {
  const usual = createPilot('fast')
  const seats = [{}, {}]
  return (g, frame) => {
    const h = g.guardian
    if (!h?.phrase || h.phrase.signature) {
      const input = usual(g, frame)
      input.forEach((u, i) => {
        seats[i].cmd = u
        seats[i].warning = null
      })
      return input
    }
    return g.players.map((p, i) => {
      const s = seats[i]
      if (!p.hp || g.finish) return blank()
      if (s.warning !== h.phrase) {
        s.warning = h.phrase
        s.next = frame + 10
      }
      if (frame < s.next)
        return { ...(s.cmd || blank()), jump: false, kick: false, drop: false, special: false }
      const slot = h.phrase.slots.find((q) => q.pilot === p.id) || h.phrase.slots[0]
      s.cmd = aim(g, p, h, slot)
      s.next = frame + 3
      return s.cmd
    })
  }
}
