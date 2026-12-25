// Reads the committed paint, not the stream that chose it. No position,
// cooldown or combat data is written by this pilot.
import { leaveRing } from './fuse-pilot.mjs'
import { blank } from '../catalog.js'

const { abs, hypot, sign } = Math
const dist = (p, q) => hypot(p.x - q.x, p.y - q.y)
const steer = (p, x) => {
  const delta = x - p.x - p.vx * (p.ground ? 0.07 : 0.16)
  return abs(delta) < 9 ? 0 : sign(delta)
}
function cover(p, targets) {
  let x = 256,
    best = Infinity
  for (let i = 12; i <= 500; i += 8) {
    if (targets.some((q) => abs(q.to - i) < q.r + 28)) continue
    const score = abs(i - p.x) + abs(i - 256) * 0.045
    if (score < best) {
      x = i
      best = score
    }
  }
  return x
}

export function loopPilot(g, p, frame, u = blank()) {
  return leaveRing(g, p, reply(g, p, frame, u))
}
function reply(g, p, frame, u) {
  const s = g.loopBoss
  if (!s || s.finished || !p.hp) return u
  const b = blank(),
    t = s.t
  const targets = s.targets.filter((q) => !q.finished && q.sent == null)
  const canKick = p.springs > 0 && !p.dashCD && !p.kickHeld
  const e = g.foes.find((q) => q.uid === s.uid)
  if (!e) return b
  const charge = e.stored < e.hp
  if (!s.locked || !targets.length) {
    b.fire = charge
    b.move = steer(p, p.id ? 348 : 164)
    return b
  }
  if (s.kind === 'kestrel') {
    const live = targets.filter((q) => t >= q.start - 0.13)
    const threat = live.find((q) => dist(q, p) < 56)
    if (threat && canKick && frame % 2 === 0) {
      b.kick = true
      return b
    }
    const claw = targets.find((q) => q.type === 'claw' && q.owner === p.id)
    if (claw && t < claw.start + 0.72) {
      const x = claw.to < 256 ? claw.to + 86 : claw.to - 86
      b.move = steer(p, x)
    } else if (!canKick) {
      if (p.ground && live.some((q) => abs(q.x - p.x) < 146 && q.y > 169)) b.jump = true
      b.hold = true
    }
    b.fire = charge && (t < s.launch - 0.55 || t > s.end - 0.43)
    return b
  }

  const q = targets.find((k) => k.owner === p.id) || targets[0]
  if (t >= s.cool) {
    b.move = steer(p, q.to)
    b.kick = canKick && dist(p, q) < 51
    return b
  }
  if (s.move === 'tide') {
    b.move = steer(p, q.to)
    b.jump = p.ground && t >= s.land - 0.19
    b.hold = true
  } else {
    const retreat = cover(p, targets)
    b.move = steer(p, t < s.cool - 0.1 ? retreat : q.to)
    if (s.move === 'wheel') {
      b.jump = p.ground && targets.some((f) => abs(f.x - p.x) < 115 && t >= s.launch && t < s.land)
      b.hold = true
    }
  }
  return b
}
