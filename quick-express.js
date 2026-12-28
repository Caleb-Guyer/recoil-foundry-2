import { fusions, total } from './catalog.js'
import { code } from './freight.js'
import { safePart } from './quick-ticket.js'

// The first ingredient is something you can use right away. The second
// completes the recipe. Vary the way you trigger it after the smith.
const starts = {
  bounce: 'bank', burst: 'volley', impact: 'hit', ember: 'hit', flak: 'line',
  jet: 'air', shock: 'air', orbit: 'close', pool: 'kick', twin: 'kick', swarm: 'kill',
}
const recipes = Object.keys(starts).map(id => {
  const [a, b] = fusions.find(([x, y]) => x === id || y === id)
  return [id, id === a ? b : a]
})
const shots = ['split', 'burst', 'mirror', 'echo', 'bounce', 'swarm']
const moves = ['jet', 'shock', 'mine', 'twin', 'orbit', 'pool']
const actions = [...shots, ...moves]
const crowd = ['pool', 'twin', 'impact', 'flak', 'swarm']
const pick = (key, salt, pool) => pool[code(key, salt) % pool.length]
const ready = g => recipes.filter(([a, b]) => g.m[a] && g.m[b])

// Snapshot the previous three openings, never the full ride. New history
// affects only new departures, not Continue, Retry boss or Same seed.
export function prepareExpress(g, previous) {
  if (total(g) !== 10) return
  const past = previous ?? g.profile.recentExpress?.[g.players.length]
  g.expressPast = Array.isArray(past) ? past.slice(0, 3).filter(r => Array.isArray(r?.pairs)) : []
}

export function rememberExpress(g, profile, id) {
  if (total(g) !== 10 || g.loop) return
  g.expressStart ??= id
  if (!profile.recentExpress || typeof profile.recentExpress !== 'object') profile.recentExpress = {}
  const log = profile.recentExpress
  const row = { start: g.expressStart, pairs: ready(g).map(([a]) => a) }
  log[g.players.length] = [row, ...(g.expressPast || []).slice(0, 2)]
}

function freshRecipes(g, active, past) {
  const nativePierce = g.players.some(p => ['rail', 'saw', 'maul'].includes(p.gun))
  const twoWay = g.players.some(p => p.gun === 'twin')
  const lead = active[0]?.[0]
  let pool = recipes.filter(([id]) => {
    if ((nativePierce && id === 'flak') || (twoWay && id === 'burst')) return false
    if (!lead) return true
    // Two crowd effects can both sit idle against a lone boss.
    return starts[id] !== starts[lead] && !(crowd.includes(id) && crowd.includes(lead))
  })
  // If three busy rides used the entire pool, let the oldest choices
  // back in first. Never reroll the deal or touch the combat RNG.
  for (const row of past) {
    const fresh = pool.filter(([id]) => !row.pairs.includes(id))
    if (!fresh.length) break
    pool = fresh
  }
  return pool
}

export function expressPart(g, plans) {
  const past = g.expressPast || []
  const first = plans[0].key
  const available = id => safePart(g, id) && !(id === 'mirror' && g.players.some(p => p.gun === 'twin'))
  const active = ready(g)
  if (active.length >= 2) {
    // Fill a gap in the way the crew fights. Don't wait for a second
    // freight pair, since short rides can pay just four stamps.
    if (!moves.some(id => g.m[id])) return pick(first, 514, moves.filter(available))
    if (!shots.some(id => g.m[id]) && code(first, 515) % 2)
      return pick(first, 518, shots.filter(available))
    if (g.level <= 8 && code(first, 517) % 3) {
      const links = []
      if (g.oddities?.includes('turntable') && available('bounce')) links.push('bounce')
      if (g.oddities?.includes('anvil') && available('stomp')) links.push('stomp')
      if (links.length) return pick(first, 516, links)
    }
    return
  }
  if (active.length && g.level < 3) return
  const second = active.length === 1
  const key = second ? plans[1].key : first
  // Each choice is stable while waiting for its partner. A direct shop
  // pick or a pin can finish a different pair and take over that role.
  const options = freshRecipes(g, active, past)
  const [a, b] = pick(key, second ? 512 : 511, options)
  // Do not spend the opening move on the two parts already coming.
  if (g.level === 1) {
    const open = actions.filter(id => id !== a && id !== b && available(id) &&
      !(crowd.includes(a) && crowd.includes(id)) &&
      !past.some(r => r.start === id))
    if (open.length) return pick(first, 510, open)
  }
  if (g.m[a] && safePart(g, b)) return b
  if (g.m[b] && safePart(g, a)) return a
  // On the last available ticket before a rival, complete something in
  // hand instead of starting a pair that won't be ready for the fight.
  if (g.level === 3 || g.level === 6 || g.level === 9) {
    const mates = options.flatMap(([x, y]) => g.m[x] ? [y] : g.m[y] ? [x] : [])
      .filter(id => safePart(g, id))
    if (mates.length) return pick(key, 513, mates)
  }
  if (safePart(g, a)) return a
}
