// The second loop adds burning footprints to the last half of a fight.
// A dash avoids contact. A shield can absorb a hit but leaves the print.
// The ring stays on the ground even if the next pass begins.
import { ring, rect, red, cream, gold } from './ink.js'
const { hypot, sin, cos, round, PI } = Math
const radius = 56
export function markBacklash(g, s, p, a) {
  if (!(g.loop > 1) || p.dash || !p.hp || s.seals > 3 || s.finished) return
  const turn = s.turn ?? s.round
  const marked = (s.markedTurn ??= [])
  if (marked[p.id] === turn) return
  const marks = (s.prints ??= [])
  if (marks.some((h) => h.pilot === p.id || hypot(h.x - p.x, h.y - p.y) < 100)) return
  marked[p.id] = turn
  marks.push({ x: p.x, y: p.y, pilot: p.id, at: g.clock, due: g.clock + 1.25 })
  a.sound(g, 'warning', p.x)
}
export function resolveBacklash(g, a) {
  const s = g.loopBoss || g.conductor
  if (!s?.prints?.length || s.finished || g.finish) return
  for (const h of s.prints) {
    if (h.due > g.clock || h.done) continue
    h.done = true
    a.burst(g, h.x, h.y, red, 12)
    a.ring(g, h.x, h.y, radius, gold)
    a.sound(g, 'blast', h.x)
    for (const p of g.players)
      if (p.hp && hypot(p.x - h.x, p.y - h.y) < radius)
        a.hurt(g, p, h.x, g.difficulty === 0 ? 1 : 2)
  }
  if (s.prints.some((h) => h.done)) s.prints = s.prints.filter((h) => !h.done)
}
export function drawBacklash(c, g) {
  const s = g.loopBoss || g.conductor
  if (!s?.prints?.length || s.finished) return
  for (const h of s.prints) {
    const u = Math.max(0, (h.due - g.clock) / (h.due - h.at))
    const glow = u < 0.25 ? cream : gold
    ring(c, h.x, h.y, radius, '#21142e', 4)
    ring(c, h.x, h.y, radius, red, 2)
    ring(c, h.x, h.y, round(u * radius), glow)
    for (let i = 0; i < 10; i++) {
      const t = (i * PI) / 5 + u
      const x = h.x + (radius - 5) * cos(t),
        y = h.y + (radius - 5) * sin(t)
      rect(c, x - 3, y - 3, 6, 6, '#21142e')
      rect(c, x - 2, y - 2, 4, 4, glow)
    }
    rect(c, h.x - 4, h.y - 11, 8, 22, '#21142e')
    rect(c, h.x - 2, h.y - 9, 4, 11, red)
    rect(c, h.x - 2, h.y + 5, 4, 4, glow)
  }
}
export function backlashCue(g, cue) {
  const s = g.loopBoss || g.conductor
  if (
    !s?.prints?.length ||
    s.finished ||
    !g.players.some((p) => p.hp && s.prints.some((h) => hypot(p.x - h.x, p.y - h.y) < radius + 4))
  )
    return cue
  return cue === 'KICK NOW' ? 'KICK NOW   /   LEAVE THE RING' : 'LEAVE THE BURNING RING'
}
