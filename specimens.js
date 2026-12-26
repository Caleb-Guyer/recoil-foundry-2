import { mutationIds, mutationRank, starters } from './mutations.js'
import { loadCargo, nextEvolution } from './freight.js'
import { evolutions } from './evolutions.js'
import { allBosses as bosses, total } from './catalog.js'
import { dark, cream, disk, ring, rect, line, text, R, clamp } from './ink.js'

// Local scrambling keeps a find, a skip and two pilots' choices independent
// of the streams that determine jobs, weapons and boss patterns.
function shuffle(seed, list) {
  let z = seed
  const next = () => {
    z = Math.imul(z ^ (z >>> 16), 0x7feb352d)
    z = Math.imul(z ^ (z >>> 15), 0x846ca68b)
    return (z ^ (z >>> 16)) >>> 0
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = next() % (i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
export function setupSpecimen(g) {
  g.specimen = null
  g.sampleTaken = false
  g.splices = []
  g.chest = null
  if (
    g.practice ||
    g.siding ||
    g.job === 'escape' ||
    bosses.includes(g.job) ||
    g.level >= total(g) ||
    (g.lastSample || -1) + 2 > g.level
  )
    return
  if (!g.players.some((p) => mutationIds.some((id) => mutationRank(p, id) < 3))) return
  const seed = (g.seed ^ Math.imul(g.level, 0xfbc7b)) >>> 0
  const car = g.arena || g.level === 1 ? 0 : seed % Math.max(1, Math.floor(g.width / 448) - 1)
  const spots = []
  for (const x of [210, 260, 310, 355])
    for (const y of [170, 184, 158, 142]) spots.push({ x: car * 448 + x, y })
  // Keep the first specimen within a normal jump of the deck. Avoid
  // stacking later ones on a winged key, objective or hard-to-see ledge.
  const keep = [g.freight, g.nextLocker, g.post, g.switchKey, ...g.drops].filter(Boolean)
  let best = -1
  for (const o of shuffle(seed, spots)) {
    let score = 80
    for (const t of g.tiles)
      score = Math.min(score, Math.hypot(o.x - clamp(o.x, t.x, t.x + t.w), o.y - t.y))
    for (const b of keep)
      score = Math.min(score, Math.hypot(o.x - b.x, o.y - b.y) - (b.loot ? 74 : 4))
    if (g.level === 1 && o.y < 158) score -= 20
    if (score > best) {
      best = score
      g.specimen = o
    }
  }
}
export function tickSpecimen(g, a) {
  const o = g.specimen
  if (!o || o.x > g.cam + 510 || o.x < g.cam - 12 || o.x > g.right) return
  if (!g.players.some((p) => p.hp > 0 && a.dist(p, o) < 25)) return
  g.sampleTaken = true
  g.lastSample = g.level
  g.specimen = null
  a.ring(g, o.x, o.y, 36, '#ff8dcb')
  a.burst(g, o.x, o.y, '#ff8dcb', 10)
  a.sound(g, 'pickup', o.x)
  a.pop(g, o.x, o.y - 28, 'MUTATION', '#ffaad8')
  g.toast = 'Mutation found / Choose after this leg'
  g.toastT = 2.35
}

export function specimenOffers(g, p) {
  const seed = g.seed ^ Math.imul(g.level, 0x45d9f3b) ^ Math.imul(p.id + 1, 0x421ac5)
  const pool = shuffle(
    seed,
    mutationIds.filter((id) => mutationRank(p, id) < 3),
  )
  const owned = pool.find((id) => mutationRank(p, id) > 0)
  const fresh = pool.find((id) => !mutationRank(p, id))
  return [...new Set([fresh, owned, ...pool].filter(Boolean))].slice(0, 3)
}

export function openSpecimens(g) {
  if (!g.sampleTaken || g.practice) return
  g.splices = g.players
    .map((p) => ({ pilot: p.id, options: specimenOffers(g, p) }))
    .filter((o) => o.options.length)
  g.sampleTaken = false
}
export function takeSpecimen(g, i) {
  const q = g.splices?.[0]
  if (!q || g.mode !== 'draft') return false
  if (i === -1) g.scrap += 6
  else {
    const p = g.players[q.pilot]
    const id = q.options[i]
    if (!mutationIds.includes(id)) return false
    const tier = mutationRank(p, id)
    if (tier >= 3) return false
    ;(p.genes ??= {})[id] = tier + 1
    if (!tier) {
      const cargo = starters[id]
      const growth = evolutions[nextEvolution(g, cargo)]
      loadCargo(g, cargo)
      if (growth) g.awards.push('Evolved / ' + growth[0])
    }
  }
  g.splices.shift()
  return true
}

const pink = '#ff8dc6',
  berry = '#bb327e'
export function drawSpecimen(c, g, t, prompts) {
  const o = g.specimen
  if (!o || o.x < g.cam - 18 || o.x > g.cam + 530) return
  const x = o.x,
    y = o.y + R(2 * Math.sin(3 * t))
  disk(c, x, y, 18, '#451a4a70')
  ring(c, x, y, 16, dark, 2)
  ring(c, x, y, 16, pink)
  for (let i = 0; i < 4; i++) {
    const theta = t * 1.7 + (i * Math.PI) / 2
    const u = x + Math.cos(theta) * 16,
      v = y + Math.sin(theta) * 16
    rect(c, u - 2, v - 2, 5, 5, dark)
    rect(c, u - 1, v - 1, 3, 3, cream)
  }
  // A cork, round glass base and short rungs keep the specimen distinct
  // from a timer even when the two strands line up.
  disk(c, x, y + 4, 9, dark)
  rect(c, x - 8, y - 6, 17, 12, dark)
  rect(c, x - 6, y - 12, 13, 8, dark)
  rect(c, x - 4, y - 10, 9, 5, '#ffbb50')
  rect(c, x - 4, y - 8, 9, 2, '#bb4e3c')
  disk(c, x, y + 4, 7, berry)
  rect(c, x - 6, y - 4, 13, 10, '#622459')
  rect(c, x - 6, y - 5, 13, 2, pink)
  rect(c, x - 6, y - 5, 7, 1, cream)
  rect(c, x - 6, y - 2, 1, 6, '#ffb8df')
  for (let j = -3; j <= 8; j++) {
    const dx = R(3.5 * Math.cos(t * 2 + 0.68 * j))
    const w = Math.abs(dx)
    if (j % 3 === 0) rect(c, x - w, y + j, 2 * w + 1, 1, '#db63ae')
    rect(c, x - dx, y + j, 2, 1, pink)
    rect(c, x + dx - 1, y + j, 2, 1, cream)
  }
  if (
    o.x - g.cam > 37 &&
    o.x - g.cam < 476 &&
    g.players.some((p) => p.hp > 0 && Math.abs(o.x - p.x) < 177)
  ) {
    const draw = () => {
      rect(c, x - 24, y - 34, 49, 11, dark)
      text(c, 'Mutate', x, y - 32, pink, 1, 'center')
      for (const d of [-1, 1]) line(c, x + d * 4, y - 24, x, y - 20, pink, 2)
    }
    if (prompts) prompts.push({ word: 'MUTATE', x, y: y - 32, draw })
    else draw()
  }
}
