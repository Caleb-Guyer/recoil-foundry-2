// Footage driver only. These pilots know the arena state.
import { conductorPilot } from './conductor-pilot.mjs'
import { loopPilot } from './loop-pilot.mjs'

export function pilot(job, seats) {
  const play = job === 'conductor' ? station : loopPilot
  return (g, t, id) => play(g, g.players[id], t)
}

function station(g, p, frame) {
  const u = conductorPilot(g, p, frame), s = g.conductor
  if (!p.hp || !s || s.finished) return u
  // Move the intercept if our last ticket has marked the deck.
  const repeat = s.ink.filter(q => !q.spent && q.repeat)
  if (repeat.length && s.t > 1.59) {
    let best = Infinity
    for (let x = 64; x <= 448; x += 8) {
      if (repeat.some(q => Math.abs(q.x - x) < q.w + 36)) continue
      const cost = Math.abs(p.x - x) + 0.45 * Math.abs(x - (p.id ? 340 : 172))
      if (cost < best) {
        best = cost
        const delta = x - p.x - p.vx * (p.ground ? 0.07 : 0.14)
        u.move = Math.abs(delta) < 8 ? 0 : Math.sign(delta)
      }
    }
  }
  const ticket = s.tickets.find(q => q.owner === p.id && q.live && q.high)
  if (ticket) {
    const time = (p.x - ticket.x) * ticket.side / 221
    if (time > -0.18 && time < 0.58) {
      u.jump = p.ground
      u.hold = true
      u.fire = false
      if (!repeat.length) u.move = 0
    } else if (!s.sweep) u.jump = false
  }
  // Clear the cowcatcher, which projects in front of the locomotive.
  for (const tr of s.trains) if (!tr.done && tr.y > 200) {
    const until = Math.max(0, tr.launch - s.t) + (p.x - tr.x) * tr.dir / tr.speed
    if (until > -0.15 && until < 0.5) {
      u.jump = p.ground
      u.hold = true
      u.fire = false
      u.move = 0
    }
  }
  return u
}
