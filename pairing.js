import { fusions, mods, toward } from './catalog.js'
import { learning } from './onboarding.js'

// These effects already work together in combat. Only recipes in fusions
// actually unlock a new rule, so don't count the other pairs as fusions.
export const pairs = [
  ...fusions,
  ['skip', 'shock', null, 'Both jumps fire sparks.'],
  ['pierce', 'impact', null, 'Blast each enemy you pierce.'],
  ['pierce', 'flak', null, 'Each hit sprays three shards.'],
  ['skate', 'orbit', null, 'Ram through crowds with saws.'],
  ['burst', 'smart', null, 'The whole fan homes in.'],
  ['mine', 'hot', null, 'Blast both ends of a kick.'],
  ['swarm', 'steal', null, 'Spark kills count toward healing.'],
  ['big', 'chain', null, 'Bigger hits power stronger zaps.'],
  ['mirror', 'bounce', null, 'Rear shots bounce forward.'],
  ['big', 'impact', null, 'Blasts deal 40% more damage.'],
  ['burst', 'echo', null, 'Your whole fan fires again.'],
  ['mine', 'stun', null, 'Kick fresh foes to plant mines.'],
  ['flak', 'big', null, 'Shards deal 40% more damage.'],
  ['mirror', 'return', null, 'Rear shots come back through foes.'],
  ['skate', 'charge', null, 'Sprint and jump to fire 3x faster.'],
  ['swarm', 'cash', null, 'Spark kills pay double too.'],
]

function partner(g, id, [a, b]) {
  if (id === a && g.m[b]) return b
  if (id === b && g.m[a]) return a
}

// Recompute from the fitted parts. A purchase, a redraw or loading a
// checkpoint must never leave a stamp on a spent or unrelated ticket.
export function pairHint(g, id) {
  if (!learning(g) || g.m[id]) return
  for (const pair of pairs) {
    const owned = partner(g, id, pair)
    if (owned) return { owned, id, payoff: pair[3] }
  }
}

export function guideOpeningDeal(g) {
  if (!g.firstStops || !learning(g) || g.choices.some(c => pairHint(g, c.id))) return
  const pin = toward(g, g.pin)
  const slot = g.choices.find(c => !mods[c.id][3] && c.id !== pin && !g.m[c.id])
  if (!slot) return

  // Preserve the original destinations, pin, special equipment and RNG.
  // After the opening, follow what the crew actually picked. Don't keep
  // replacing a ticket with a partner for a starter they opted to pass.
  const options = []
  for (const [a, b, fusion] of pairs) {
    const [owned, other] = g.m[a] ? [a, b] : [b, a]
    if (!g.m[owned] || g.m[other] || (g.level > 1 && owned === g.starter)) continue
    if (toward(g, other) !== other || g.choices.some(c => c.id === other)) continue
    if (fusion) {
      slot.id = other
      return
    }
    options.push(other)
  }
  if (options.length) slot.id = options[((g.seed ^ (g.seed >>> 10)) >>> 0) % options.length]
}
