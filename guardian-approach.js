import { guardianField } from './guardian-art.js'
import { advanceZones, guardianCue, touches } from './guardians.js'
import { gold, mint, red } from './ink.js'

// One isolated move, with the keeper's actual tells and collision rules.
// Let the room end normally even if a very fast crew beats the warning.
function begin(g, a) {
  const s = g.siding
  const bell = s.id === 'bells'
  if (bell) {
    // Replace the opening pulse before the boarding crew starts firing.
    // If already busy, try again only at the start of a later pulse.
    if (g.clock >= g.total || (g.clock > a.dt && g.clock % 3 >= a.dt)) return
  } else if (g.clock < 0.48) return
  const patrol = g.pressure
  if (
    g.raidEvent ||
    patrol?.event ||
    patrol?.fuse ||
    g.enemy.length > 7 ||
    g.fx.some((f) => f.type === 'warn')
  ) return
  const crew = g.players.filter((p) => p.hp > 0)
  if (!crew.length) return
  const p = crew.find((q) => q.id === s.last?.owner) || crew[0]
  const cue = guardianCue(s.id, p, g.difficulty === 0)
  const [zone] = cue.zones
  s.approach = {
    ...cue,
    wave: bell ? Math.floor(g.clock / 3) : null,
    age: 0,
    wind: 0,
    live: false,
    progress: 0,
    pilots: crew.map((q) => ({
      id: q.id,
      x: q.x,
      y: q.y,
      targeted: bell || touches(null, q, zone),
    })),
  }
  // On Overtime the gap between raids can be shorter than the ring.
  // Reserve just this beat and leave the raid on the ticket.
  const until = g.clock + (bell ? 3 : 2.08)
  if (g.raid) g.raidAt = Math.max(g.raidAt, until)
  if (patrol) {
    patrol.at = Math.max(patrol.at, until)
    patrol.cool = Math.max(patrol.cool || 0, until)
  }
  a.sound(g, 'warning', bell ? zone.x : p.x)
}

export function tickApproach(g, a) {
  const s = g.siding
  if (!s || g.guardian || g.finish || g.done >= g.total) return
  const h = s.approach
  if (!h) return begin(g, a)
  if (h.over) return
  const z = h.zones[0]
  const bell = z.type === 'ring'
  h.age += a.dt
  if (!h.live) {
    h.wind = Math.min(1, h.age / 1.65)
    if (h.wind === 1) {
      h.live = true
      h.age = 0
      a.sound(g, bell ? 'whistle' : 'slam', z.x)
    }
    return
  }

  advanceZones(h)
  // A radius of 350 clears the farthest corner before the next pulse.
  h.over = bell ? z.r >= 350 : h.progress >= 1
  for (const slot of h.pilots) {
    const p = g.players[slot.id]
    if (slot.missed || !p.hp) continue
    if (p.dash <= 0 && touches(null, p, z)) {
      slot.missed = true
      if (p.inv) continue
      a.burst(g, p.x, p.y, red, 4)
      a.sound(g, 'cutout', p.x)
    } else if (slot.targeted) {
      // A jump or dash can end right back where it began.
      if (p.dash > 0 || a.dist(slot, p) >= 10) slot.moved = true
      if (h.over && slot.moved) {
        // One pickup, even with gear that shoots on each coin.
        g.drops.push({ kind: 'coin', x: p.x, y: p.y, t: 0 })
        a.ring(g, p.x, p.y, 18, p.id ? gold : mint)
      }
    }
  }
}

export function drawApproach(c, g, t) {
  const h = g.siding?.approach
  if (h && !h.over && !g.guardian && !g.finish) guardianField(c, { guardian: h }, t)
}
