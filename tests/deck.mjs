// Try sitting in the last shelter for the entire attack after a joint
// chime. Duck onto the deck and keep the spring for the wall or final dodge.
import { react as low } from './low.mjs'
export function react(g, p, f, u) {
  const cmd = low(g, p, f, u)
  const s = g.show
  if (!p.hp || !s?.hot || s.age < 10 / 60 || s.lead - s.age < 0.74 || s.intro) return cmd
  const express = g.totalLegs === 10 && !g.challenge
  if (s.index < s.count - (s.last ? 3 : express ? 1 : 2) || !s.cover) return cmd
  return {
    ...cmd,
    jump: false,
    hold: false,
    kick: false,
    drop: !!p.stand || p.y < 35,
    fire: !p.ground && p.y > 35 && p.y < 179 && p.vy < 145,
    angle: -Math.PI / 2,
  }
}
