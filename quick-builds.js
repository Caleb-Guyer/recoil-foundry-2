import { fusions, mods, total, toward } from './catalog.js'
import { code, freightPairs, waybills, nextEvolution } from './freight.js'
import { pathFor } from './gun-paths.js'
import { mutationRank } from './mutations.js'
import { combinationsFor, openingParts } from './quick-combos.js'
import { expressPart } from './quick-express.js'
import { pairs } from './pairing.js'
import { safePart, safeGoal } from './quick-ticket.js'

// Separate rolls for each kind of reward. Never advance the route, deal
// or combat streams, even on Continue or when a pilot passes a specimen.
export const roll = (g, salt) => code(g.seed, 101 * g.level + salt)
const pick = (g, salt, pool) => pool.length ? pool[roll(g, salt) % pool.length] : undefined
const stock = Object.keys(mods)
const branches = Object.entries(mods).filter(([, part]) => part[4])
const relics = branches.filter(([, part]) => part[2] === 'relic').map(([id]) => id)
const links = [...pairs, ...branches.map(([id, part]) => [part[4], id])]
export const wildPart = g => pick(g, 4, stock.filter(id => safePart(g, id)))

function follow(g, owned) {
  if (!owned || !g.m[owned]) return
  const options = []
  for (const [a, b, fusion] of links) {
    const other = a === owned ? b : b === owned ? a : null
    if (!other || !safePart(g, other)) continue
    if (fusion) return other
    options.push(other)
  }
  return pick(g, 1, options)
}

// Alternate pilot upgrades with shared relic chains. The seed keeps
// the goal stable while prerequisites arrive, even across a reload.
function project(g, seed) {
  const express = total(g) === 10
  const block = Math.floor((g.level - 1) / (express ? 5 : 6))
  const random = code(seed, 3001 + block)
  if ((block + code(seed, 3000)) % 2) {
    const seat = (Math.floor(block / 2) + code(seed, 3006)) % g.players.length
    const p = g.players[seat]
    const family = random % 3 ? p.gun : p.core
    const options = branches.filter(([id, part]) => part[3] === family && safeGoal(g, id))
    if (options.length) return toward(g, options[code(random, 1) % options.length][0])
  }
  const options = relics.filter(id => safeGoal(g, id))
  if (options.length) return toward(g, options[random % options.length])
}

// These effects need a pack, a kill or a wreck. Finish them while
// there are still crowds. Near the engine, spend a spare ticket on a
// follow-up to something fitted instead of starting another crowd build.
const crowdParts = new Set(['pierce', 'flak', 'big', 'impact', 'twin', 'thorns', 'pool', 'hot', 'swarm', 'cash'])

function finishPart(g, crowd) {
  // One chance per link, so a part serving two existing upgrades gets
  // twice the weight of a part that serves one.
  const options = []
  for (const [a, b] of crowd ? fusions : links) {
    const next = g.m[a] ? b : g.m[b] ? a : null
    if (next && crowdParts.has(next) === crowd && safePart(g, next)) options.push(next)
  }
  return pick(g, 20, options)
}

function partFor(g, original, plans) {
  const pin = toward(g, g.pin)
  if (pin && safePart(g, pin) && g.choices.some(c => c.id === pin)) return pin
  const express = total(g) === 10
  const shortRide = express && !g.loop

  // The first path entry is the opening leg, so shop N equips entry N.
  // On Express, reserve a second follow-up only for a paid or free extra.
  const shop = g.lastShop
  if (shop && g.level - shop <= 2) {
    const { part, extra } = g.path[shop] || {}
    const afterShop = g.level === shop + 1
    if (afterShop || !shortRide || extra) {
      const related = afterShop ? follow(g, extra) || follow(g, part) : follow(g, part) || follow(g, extra)
      if (related) return related
    }
  }
  const halfway = total(g) / 2
  const plan = g.level > halfway ? plans[1] : plans[0]
  if (shortRide) {
    const next = expressPart(g, plans)
    if (next) return next
  }
  // A shop choice still leads. Bring the opening pair into play early
  // even if the first few rewards went to prerequisites or events.
  if ((g.level <= 5 || express) && !fusions.some(([a, b]) => g.m[a] && g.m[b])) {
    const [action, lead, partner] = openingParts(plans[0])
    if (g.level <= 2 && safePart(g, action)) return action
    if (g.m[lead] && safePart(g, partner)) return partner
    const missing = []
    for (const [a, b] of fusions) {
      if (g.m[a] && safePart(g, b)) missing.push(b)
      if (g.m[b] && safePart(g, a)) missing.push(a)
    }
    if (missing.length && g.level >= 4) return pick(g, 5, missing)
    if (safePart(g, lead)) return lead
    if (safePart(g, partner)) return partner
  }
  const remaining = total(g) - g.level
  const beforeLastRival = !express && remaining === 7
  if (beforeLastRival || remaining <= (express ? 1 : 3)) {
    const next = finishPart(g, beforeLastRival)
    if (next) return next
  }
  // Let the early rewards work together while leaving space between
  // the two sets for weapon branches and unexpected finds.
  const age = (g.level - 1) % halfway
  if (age < (express ? 4 : 5)) {
    for (const id of plan.parts) {
      const next = toward(g, id)
      if (next && safePart(g, next)) return next
    }
  }
  const style = code(plans[1].key, 101 * g.level + 3) % 20
  if (style < 10) {
    const next = project(g, plans[1].key)
    if (next && safePart(g, next)) return next
  } else if (style < 13) {
    const next = follow(g, g.path.at(-1)?.part)
    if (next) return next
  }
  if (style < 16) return original
  // Off-theme rolls draw from the whole legal stock, so even two pilots
  // who always buy the same opening upgrade get different branches.
  return wildPart(g) || original
}

function freightFor(g, bills, i, plans) {
  const original = bills[i]
  if (!original || original === 'scrap') return original
  const bag = g.cargo || {}
  const needs = [], extras = [], weapons = []
  for (const p of g.players) {
    const path = pathFor(p)
    if (!path) continue
    weapons.push(path.cargo)
    if (bag[path.cargo]) continue
    const pool = mutationRank(p, path.gene) ? extras : needs
    pool.push(path.cargo)
  }
  // Once a seat is supported, the other seat goes first. Shared cargo
  // can satisfy both at once. Keep some ordinary manifest rolls intact.
  if (nextEvolution(g, original) >= 0) return original
  const [first, second] = plans
  const stamps = (bag[first.a] || 0) + (bag[first.b] || 0)
  if (needs.length && (stamps || (total(g) === 10 && !g.loop) || roll(g, 6) % 2)) return pick(g, 7, needs)
  const growth = bills.find(id => nextEvolution(g, id) >= 0)
  if (growth) return growth
  // A link takes one of each item. Four total stamps evolve it.
  const lighter = (a, b) => (bag[a] || 0) <= (bag[b] || 0) ? a : b
  if (stamps < 4 || !bag[first.a] || !bag[first.b]) return lighter(first.a, first.b)
  if (g.level > total(g) / 2 && (!bag[second.a] || !bag[second.b])) return lighter(second.a, second.b)
  const style = roll(g, 8) % 10
  if (style < 2) return original
  if (style === 2 && extras.length) return pick(g, 10, extras)
  if (style < 5 && bills[2] !== 'scrap') return bills[2]
  // Grow the unexpected finds too. Always stacking the weapon's own
  // family makes every ride with the same evolution play too similarly.
  const linked = [], wild = []
  for (const [a, b] of freightPairs) {
    const count = (bag[a] || 0) + (bag[b] || 0)
    if (!count || (bag[a] && bag[b] && count >= 4)) continue
    const next = lighter(a, b)
    linked.push(next)
    if (!weapons.includes(a) && !weapons.includes(b)) wild.push(next)
  }
  return pick(g, 11, wild.length ? wild : linked) || original
}

// Only the unshown automatic ticket gets a tailored load. The chosen
// destination, weather, raid, number of rewards and paid rolls stay put.
export function quickLoad(g, i) {
  const plans = combinationsFor(g)
  return { id: partFor(g, g.choices[i].id, plans), cargo: freightFor(g, waybills(g), i, plans) }
}
