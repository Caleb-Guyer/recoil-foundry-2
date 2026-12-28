import { fusions, scheduledBoss, ticketStock, total } from './catalog.js'
import { nextSmith, pathFor } from './gun-paths.js'
import { carried, mutationRank, mutations } from './mutations.js'
import { takeSpecimen } from './specimens.js'
import { sidingOffer } from './sidings.js'
import { decide } from './signals.js'
import { claim } from './run.js'
import { quickTicket, safePart } from './quick-ticket.js'
import { roll, wildPart } from './quick-builds.js'

// Keep trades, hazards and boss changes opt-in. If another decision
// already owns this stop, decline optional side deals via the normal Pass.
function gift(g, busy) {
  const { id, choices } = g.signal
  if (id === 'cache') {
    // Leave later finds open for a corrupted build. Re-read the card
    // kind, since the legendary pool can be exhausted on a return trip.
    if (!busy && g.level > total(g) / 2 && g.level < total(g) - 5) return -1
    const safe = choices.findIndex(c => c.kind === 'legendary' && !c.cost)
    return safe < 0 && busy ? 2 : safe
  }
  if (id === 'hunt') return choices.findIndex(c => c.key === 'decoy')
  if (id === 'cross') return choices.findIndex(c => c.key === 'thief')
  const main = total(g) === 24
  const firstShop = main && !g.lastShop && scheduledBoss(g, g.level + 1)
  const recent = main ? g.lastDecision : g.lastShop
  if (busy || firstShop || (!g.loop && g.level <= 3) || g.level === recent + 1) {
    if (id === 'duel') return choices.findIndex(c => c.key === 'hide')
    if (['shop', 'debt', 'switch', 'weather', 'mail'].includes(id)) return 2
  }
  // Mail jobs can award a trigger or recoil change on delivery. Only
  // start those when the crew picks the job themselves.
  if (['stow', 'cannon', 'time'].includes(id)) {
    // The seed breaks ties without touching the stream used to deal routes.
    const i = roll(g, 12) % 2
    return choices[i].key === 'spare' ? 1 - i : i
  }
  return -1
}

// Run once per clear. Save the plan with pending decisions so Continue
// never rolls the event again or applies a mutation rank twice.
export function planStop(g) {
  const stop = g.quickStop = {}
  const pending = []
  const smith = nextSmith(g)
  while (g.splices?.length) {
    const { pilot, options } = g.splices[0]
    const p = g.players[pilot]
    let slot = options.findIndex(id => mutationRank(p, id) > 0)
    const gene = pathFor(p)?.gene
    const owned = carried(p)
    // One automatic passive per pilot. Always let them decide whether
    // to combine the two or take a different power once ranks fill up.
    // Express can end after three samples. Sometimes form a mix there
    // instead of using every sample on the original mutation.
    const mixEarly = total(g) === 10 && owned.length === 1 && gene && roll(g, 16 + pilot) % 2
    if ((slot < 0 || mixEarly) && !owned.includes('scrap') && !owned.includes('heart') &&
        (smith || owned.length || ['current', 'night', 'outlaw'].includes(g.signal?.id))) {
      const passive = options.filter(id => id === 'scrap' || id === 'heart')
      if (passive.length) slot = options.indexOf(passive.includes(gene) ? gene : passive[0])
    }
    if (slot >= 0 && takeSpecimen(g, slot)) {
      stop.bonus = mutations[options[slot]][0] + ' ' + mutationRank(p, options[slot])
    } else {
      // Keep the other two rolls. A path's movement or trigger change
      // is an option on a fresh specimen, never a silent new control.
      if (gene && !mutationRank(p, gene) && !options.includes(gene))
        options[roll(g, 13 + pilot) % options.length] = gene
      pending.push(g.splices.shift())
    }
  }
  g.splices = pending
  const reward = !!(g.chest || g.prize || pending.length || smith)
  if (g.signal) {
    const i = gift(g, reward)
    const card = g.signal.choices[i]
    if (i >= 0 && decide(g, i) && card) stop.bonus = card.name
  }
  // A major reward replaces the ordinary shop. Give the crew an
  // early build choice and a chance to spend scrap before boss fights.
  // Express offers a world rule as the first boss falls. Let the
  // trophy drop with the boss instead of opening two reward screens.
  if (g.prize && g.signal?.id === 'current') {
    const safe = g.prize.filter(id => !g.m[id] && id !== 'tr_fate' && id !== 'tr_rails')
    const index = safe.length ? g.prize.indexOf(safe[roll(g, 15) % safe.length]) : -1
    if (index >= 0) {
      stop.bonus = ticketStock[g.prize[index]][0]
      claim(g, index)
    }
  }
  const first = g.level === 1 && total(g) === 24 && !g.loop
  const beforeBoss = scheduledBoss(g, g.level + 1) && (!g.lastShop || g.level - g.lastShop > 6)
  stop.shop = !reward && !g.signal && (first || !!beforeBoss)
  // A signal can replace the whole hand. Reserve a fallback for that
  // case and for deals where every card would change the controls.
  if (g.signal || !g.choices.some(card => safePart(g, card.id))) stop.reserve = true
}

// A call can redeal tickets, a new mutation changes freight, and a
// free extra must be redeemed before leaving. Resolve these last.
export function boardingTicket(g) {
  const plan = g.quickStop
  if (!plan) return -1
  const offer = sidingOffer(g)
  if (offer && g.offeredPass !== offer.siding) {
    g.offeredPass = offer.siding
    return -1
  }
  if (plan.shop || g.line?.free || g.boardSiding) return -1
  const ticket = quickTicket(g)
  if (ticket >= 0 || !plan.reserve) return ticket
  // The hand has never been displayed. Keep destinations and risk
  // ranking intact and only replace the part on the automatic ticket.
  const id = wildPart(g)
  if (!id) return -1
  const choices = g.choices.map(card => ({ ...card, id }))
  const slot = quickTicket({ ...g, choices })
  if (slot >= 0) g.choices[slot] = choices[slot]
  return slot
}

export function announceTicket(g, id, bonus) {
  // Share the existing low-priority slot. A discovery, unlock or
  // freight evolution takes precedence over routine upgrades.
  if (g.toastT > 0) return
  const name = ticketStock[id][0]
  const fusion = fusions.find(([a, b]) => (a === id || b === id) && g.m[a] && g.m[b])
  const payoff = fusion?.[2] || bonus
  g.toast = payoff ? name + '  /  ' + payoff : 'Fitted  /  ' + name
  g.toastT = 1.9
}
