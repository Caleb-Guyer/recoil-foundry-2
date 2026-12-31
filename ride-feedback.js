import { feedbackURL } from './beta.js'
import { qrRows } from './feedback-qr.js'

// Never derive a code from a seed or save it with a run. Visiting the
// journal preserves the ticket. A loop reuses g but gets its own ticket.
const tickets = new WeakMap()
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const pairPage = 'https://caleb-guyer.github.io/recoil-foundry-2/beta/pair.html#'

export function pairResults(a) {
  return !!feedbackURL && a.screen === 'over' && a.g?.players.length === 2
}

export function rideTicket(g) {
  const old = tickets.get(g)
  if (old && old.loop === g.loop) return old
  const bytes = new Uint8Array(6)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 256)
  const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join('')
  const url = pairPage + code
  let symbol
  const ticket = { code, url, loop: g.loop, get rows() { return symbol ??= qrRows(url) } }
  tickets.set(g, ticket)
  return ticket
}

export function feedbackDestination(a, key) {
  if (!feedbackURL) return
  if (!pairResults(a)) return key === 'feedback' ? feedbackURL : undefined
  const { url, code } = rideTicket(a.g)
  if (key === 'feedback') return url
  if (!a.showPair) return
  if (key === 'pairLink') return url
  if (key === 'P1' || key === 'P2')
    return feedbackURL + '?usp=pp_url&entry.111719331=Local+co-op&entry.1282609257=' +
      key + '&entry.386303098=' + code
}
