import { leaveRing } from './fuse-pilot.mjs'
import { blank } from '../catalog.js'

// Pursue the visible ticket. Jump for the high line. Step away from
// the column stamped under us. Drones carry on during a red signal.
export function conductorPilot(g, p, frame) {
  const b = blank(),
    s = g.conductor
  if (!p.hp || !s || s.finished) return b
  const e = g.foes.find((e) => e.uid === s.uid)
  if (!e) return b
  const t = s.t
  b.fire = !s.lit && e.stored < e.hp
  const live = s.tickets.filter((q) => !q.sent && !q.done)
  const q = live.find((q) => q.owner === p.id) || live[0]
  const reach = (q) => Math.hypot(p.x - q.x, p.y - q.y)
  let x = p.id ? 304 : 208
  if (s.marked && t < 1.59) {
    let best = Infinity
    for (let i = 42; i < 480; i += 10) {
      if (s.ink.some((h) => !h.spent && Math.abs(h.x - i) < 54)) continue
      const score = Math.abs(i - p.x) + Math.abs(i - (p.id ? 326 : 186)) * 0.52
      if (score < best) {
        x = i
        best = score
      }
    }
  } else if (q) {
    x = q.side > 0 ? 256 : 296
    if (t > q.start + 1.2) x = q.x
    if (q.high && t > q.start + 0.49) {
      b.jump = p.ground
      b.hold = !g.world?.updraft || p.vy < -80
    }
    if (live.some((d) => d.live && reach(d) < 54) && p.springs > 0 && p.dashCD <= 0 && !p.kickHeld)
      b.kick = true
  }
  const train = s.trains.find((tr) => !tr.done && (p.x - tr.x) * tr.dir > -38)
  if (train && train.y > 200) {
    const until = Math.max(0, train.launch - t) + ((p.x - train.x) * train.dir) / train.speed
    if (until > 0 && until < 0.32) {
      b.jump = p.ground
      b.hold = true
    }
    if (until <= 0 && until > -0.14) b.hold = true
  }
  const steer = x - p.x - p.vx * (p.ground ? 0.07 : 0.14)
  b.move = Math.abs(steer) < 9 ? 0 : Math.sign(steer)
  return leaveRing(g, p, b)
}
