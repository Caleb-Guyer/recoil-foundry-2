import { scheduledBoss, ticketStock, total } from './catalog.js'
import { nextSmith } from './gun-paths.js'
import { carried, mutationRank, mutations } from './mutations.js'
import { takeSpecimen } from './specimens.js'
import { sidingOffer } from './sidings.js'
import { decide } from './signals.js'
import { claim } from './run.js'
import { quickTicket } from './quick-ticket.js'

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
  if (busy || (!g.loop && g.level <= 3)) {
    if (id === 'duel') return choices.findIndex(c => c.key === 'hide')
    if (['shop', 'debt', 'switch', 'weather'].includes(id)) return 2
  }
  if (['stow', 'cannon', 'time', 'mail'].includes(id)) {
    // The seed breaks ties without touching the stream used to deal routes.
    const i = (g.seed + g.level) & 1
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
    // A first weapon evolution already asks each pilot to choose. Keep
    // their gun, firing cadence and dash intact when a sample coincides.
    if (slot < 0 && (smith || carried(p).length || ['current', 'night', 'outlaw'].includes(g.signal?.id)))
      slot = options.findIndex(id => id === 'scrap' || id === 'heart')
    if (slot >= 0 && takeSpecimen(g, slot)) {
      stop.bonus = mutations[options[slot]][0] + ' ' + mutationRank(p, options[slot])
    } else pending.push(g.splices.shift())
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
    const index = g.prize.findIndex(id => !g.m[id] && id !== 'tr_fate' && id !== 'tr_rails')
    if (index >= 0) {
      stop.bonus = ticketStock[g.prize[index]][0]
      claim(g, index)
    }
  }
  const first = g.level === 1 && total(g) === 24 && !g.loop
  const beforeBoss = scheduledBoss(g, g.level + 1) && g.lastShop !== g.level - 1
  stop.shop = !reward && !g.signal && (first || !!beforeBoss)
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
  return quickTicket(g)
}

export function announceTicket(g, id, bonus) {
  // Share the existing low-priority slot. A discovery, unlock or
  // freight evolution takes precedence over routine upgrades.
  if (g.toastT > 0) return
  const name = ticketStock[id][0]
  g.toast = bonus ? name + '  /  ' + bonus : 'Fitted  /  ' + name
  g.toastT = 1.9
}
