// Read the marked rows and come down if the boss covers the ceiling.
// Both component planners have the same ten-frame reaction delay.
import { react as fly } from './flight.mjs'
import { react as run } from './crew.mjs'
export function react(g, p, f, u) {
  const s = g.show
  const high = s?.guns.some((q) => q.axis === 'y' && q.at < 80)
  return high ? run(g, p, f, u) : fly(g, p, f, u)
}
