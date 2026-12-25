// Stress mixed experience on the same captured starts. Swap seats with
// SWAP=1 to cover both loadouts without changing any of the decisions.
import { react as crew } from './crew.mjs'
import { react as delayed } from './human.mjs'
const seat = process.env.SWAP === '1' ? 1 : 0
export function react(g, p, f, u) {
  return p.id === seat ? crew(g, p, f, u) : delayed(g, p, f, u)
}
