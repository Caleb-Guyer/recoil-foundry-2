import { fusions, mods, ticketStock, toward } from './catalog.js'
import { waybills, linkFor, nextEvolution } from './freight.js'
import { pairHint } from './pairing.js'

// Leave changes to how the pilot moves, aims, kicks or spends scrap
// to the player, even when working toward a pin.
const manual = new Set([
  'cloud', 'skate', 'skip', 'dive', 'hook', 'stun', 'charge', 'clock',
  'smart', 'return', 'wp_choke', 'wp_grind', 'wp_coil', 'wp_fuse',
  'rl_glide', 'rl_wall', 'rl_spring', 'rl_talons', 'rl_sight', 'rl_purse',
  'cr_boost', 'cr_skip',
])

export function safePart(g, id) {
  if (!Object.hasOwn(ticketStock, id) || g.m[id] || manual.has(id)) return false
  return ticketStock[id][2] === 'supply' || toward(g, id) === id
}

// A project must be reachable all the way to its last upgrade. A manual
// prerequisite is fine once the player has chosen it for themselves.
export function safeGoal(g, id) {
  if (!Object.hasOwn(mods, id)) return false
  for (let k = id; k && !g.m[k]; k = mods[k][4])
    if (manual.has(k)) return false
  return true
}

function benefit(g, id, cargo, pin) {
  if (id === pin) return 100
  const [, , type, family, parent] = ticketStock[id]
  let value = 0
  if (type === 'supply') {
    if (id === 'patchKit') value = g.players.some(p => p.hp < p.max) ? 3 : -2
    else value = id === 'strongbox' ? 0 : -1
  } else if (
    pairHint(g, id) ||
    fusions.some(([a, b]) => (a === id && g.m[b]) || (b === id && g.m[a]))
  ) {
    value = 12
  } else if (parent) value = 7
  else if (family && type !== 'relic') value = 4
  else if (family && Object.keys(g.m).some(k => mods[k]?.[3] === family)) value = 3
  else value = 2

  if (nextEvolution(g, cargo) >= 0) value += 6
  else if (linkFor(g, cargo) && !g.cargo[cargo]) value += 4
  else if (g.cargo?.[cargo]) value++
  return value
}

// Rank the original tickets. Never exchange a destination or use the
// game's random stream to break ties. Deals already shuffle part IDs.
// Among safe parts, avoiding a raid beats weather, then compare gear.
export function quickTicket(g) {
  const cargo = waybills(g)
  const pin = toward(g, g.pin)
  let pick = -1, risk = Infinity, best = -Infinity
  for (const [i, card] of g.choices.entries()) {
    if (!safePart(g, card.id)) continue
    const hazard = ['fast', 'storm', 'hard', 'frost'].includes(card.mod)
    const danger = (card.raid ? 2 : 0) + Number(hazard)
    const value = benefit(g, card.id, cargo[i], pin)
    if (danger < risk || (danger === risk && value > best)) {
      pick = i
      risk = danger
      best = value
    }
  }
  return pick
}
