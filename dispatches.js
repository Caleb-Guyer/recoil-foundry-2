import { pick, total } from './catalog.js'
import { oddities, secrets } from './oddities.js'
import { worldEvents } from './world-events.js'
import { contraband } from './contraband.js'

// These use empty signal slots. Never displace a call (including the
// ghost train), repeat a find or advance the route and gun RNGs.
export const specialCalls = {
  cache: ['Lost cargo', 'Choose one for the crew', 3],
  outlaw: ['Contraband', 'Loop exclusive   /   Crew gear', 9],
  current: ['Change the line', 'Affects every remaining leg', 12],
  discovery: ['Secret combination', '', 10],
}
const group = (id) => id === 'outlaw' ? 'contraband' : id === 'cache' ? 'oddities' : 'worldEvents'
const stock = (id) => id === 'outlaw' ? contraband : id === 'cache' ? oddities : worldEvents
// Deal each drawback once. Its assignment follows the original seed
// through every loop. The mint always needs scrap to fire its shells.
const tradeoffs = ['guillotine', 'zenith', 'thorn', 'tar']
function priceFor(g, key) {
  if (!tradeoffs.includes(key)) return key
  let n = (g.origin?.seed ?? g.seed) >>> 0
  const pool = tradeoffs.slice()
  for (const id of tradeoffs) {
    const index = n % pool.length
    n = Math.floor(n / pool.length)
    const [cost] = pool.splice(index, 1)
    if (key === id) return cost
  }
}
function choice(g, id, key) {
  const item = stock(id)[key]
  if (item.kind !== 'corrupted') return { key, ...item }
  const cost = priceFor(g, key)
  return { key, ...item, cost, detail: oddities[cost].detail }
}
function schedule(g) {
  if (g.practice || g.stops?.[g.level]) return
  const free = (...days) => days.find((n) => !g.stops?.[n])
  if (g.loop && (g.level === 1 || g.job === 'kestrel' || g.job === 'kiln')) return 'outlaw'
  if (total(g) === 10) {
    if (g.level === (g.loop ? 9 : 4)) return 'current'
    if ([3, 6].includes(g.level)) return 'cache'
    return
  }
  if ([9, 15].includes(g.level)) return 'current'
  const early = g.firstStops ? free(3, 4, 5) : free(2, 3)
  if ([early, free(7, 8), free(13, 14), 19].includes(g.level)) return 'cache'
}
export function dispatchOffer(g) {
  const id = schedule(g)
  if (!id) return null
  const table = stock(id)
  const bag = Object.keys(table).filter((k) => !g[group(id)]?.includes(k))
  if (!bag.length) return null
  const stream = { rng: (g.seed ^ Math.imul(g.level, 0x9e3779b1)) >>> 0 }
  const choices = []
  const other = id === 'outlaw' ? 'outlaw' : 'event'
  for (const kind of id === 'cache' ? ['legendary', 'corrupted'] : [other, other]) {
    if (!bag.length) {
      choices.push({
        key: 'salvage',
        kind: 'scrap',
        name: 'Break it down',
        line: 'Take 24 scrap instead.',
        detail: 'Spend it on parts or redraws.',
      })
      break
    }
    const wanted = bag.filter((k) => table[k].kind === kind)
    const pool = wanted.length ? wanted : bag
    const fresh = pool.filter((k) => !g.seenOffers?.includes(k))
    const candidates = fresh.length ? fresh : pool
    // Once the build has taken shape, let an existing ingredient
    // occasionally pull its unknown partner onto the platform.
    const match =
      id === 'cache' && g.level >= 6 && choices.length === (g.seed + g.level) % 2
        ? candidates.filter((k) => {
            const recipe = secrets.find((s) => s.id === k)
            const trial = { ...g, oddities: [k] }
            return g.players.some((p) => recipe?.active(trial, p))
          })
        : []
    const key = pick(stream, match.length ? match : candidates)
    choices.push(choice(g, id, key))
    bag.splice(bag.indexOf(key), 1)
  }
  return { id, choices }
}
export function validDispatch(g, s) {
  if (s.id === 'outlaw' && !g.loop) return false
  if (!['cache', 'current','outlaw'].includes(s.id) || s.choices?.length !== 2 || !Array.isArray(s.choices))
    return false
  return s.choices.every(
    (c, i) =>
      c &&
      ((c.key === 'salvage' && i === 1) ||
        (Object.hasOwn(stock(s.id), c.key) && !g[group(s.id)]?.includes(c.key))),
  )
}
export function acceptDispatch(g, s, i) {
  if (!validDispatch(g, s)) return false
  g.signal = null
  g.seenOffers = [...new Set([...(g.seenOffers || []), ...s.choices.map((c) => c.key)])]
  if (i === 2) return true
  const key = s.choices[i].key
  if (key === 'salvage') {
    g.scrap += 24
    return true
  }
  const accepted = choice(g, s.id, key)
  if (accepted.cost) (g.faults ??= []).push(accepted.cost)
  ;(g[group(s.id)] ??= []).push(key)
  ;(g.journal ??= []).push({
    id: s.id,
    level: g.level,
    loop: g.loop || 0,
    ...accepted,
  })
  return true
}
export function discover(g) {
  if (!g.oddities?.length || g.practice) return
  for (const s of secrets) {
    if (!g.oddities.includes(s.id)) continue
    const pilots = g.players.filter((p) => s.active(g, p))
    if (!pilots.length) continue
    const who = pilots.length === 1 && g.players.length === 2 ? 'P' + (pilots[0].id + 1) : 'Crew'
    const old = g.journal.find((j) => j.id === 'discovery' && j.key === s.id)
    if (old) {
      old.who = who
      continue
    }
    g.journal.push({
      id: 'discovery',
      key: s.id,
      name: s.name,
      level: g.level,
      loop: g.loop || 0,
      who,
      line: oddities[s.id].name + ' + ' + s.partner,
      detail: s.detail,
    })
    ;(g.newLinks ??= []).push(s.name)
  }
}
export function announceLinks(g) {
  if (!g.oddities?.length || g.practice) return
  // Cargo can also be picked up on the track. Recheck at most four
  // times per second, and let the previous notice finish first.
  if (Math.floor(g.clock * 60 + 0.5) % 15 === 0) discover(g)
  if (g.newLinks?.length && !(g.toastT > 0) && !g.finish && !g.guardian && !g.show && !g.finale) {
    g.toast = 'Secret / ' + g.newLinks.shift()
    g.toastT = 2.4
  }
}
