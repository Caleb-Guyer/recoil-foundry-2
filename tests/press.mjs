// A new pair that reads the early column strike. React after the same
// ten-frame delay, move to a nearby gap, and give control back to the
// regular gun and wave dodger after the jaws close. No simulated inputs,
// future shot positions or game-state edits are used to plan a route.
import { react as switcher } from './hybrid.mjs'
import { react as runner } from './crew.mjs'
const { abs, min, sign } = Math
function duckPress(g, p, u) {
  const s = g.show
  if (!p.hp || !s?.press || s.press.done || s.age < 10 / 60) return u
  const left = s.press.at - s.age
  // Keep dodging the first wave until the closing columns need attention.
  if (left > 0.7 && s.rush) return u
  const stop = p.x + p.vx * (p.ground ? 0.045 : min(0.32, abs(p.vx) / 1150))
  const gap = s.holes.map(([l, r]) => (l + r) / 2).sort((a, b) => abs(a - stop) - abs(b - stop))[0]
  const dx = gap - stop
  return { ...u, move: abs(dx) > 3 ? sign(dx) : abs(p.vx) > 35 ? -sign(p.vx) : 0 }
}
export function react(g, p, f, u) {
  return duckPress(g, p, switcher(g, p, f, u))
}
export function grounded(g, p, f, u) {
  return duckPress(g, p, runner(g, p, f, u))
}
