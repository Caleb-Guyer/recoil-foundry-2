import { guns, mods, fusions, pups, allJobs, allBosses } from './catalog.js'
import { cores } from './cores.js'
import { pathFor } from './gun-paths.js'
import { carried, mutationRank, mutations, links } from './mutations.js'
import { freightItems, freightPairs } from './freight.js'
import { evolutions, evolved } from './evolutions.js'
import { heirlooms } from './heirlooms.js'
import { oddities } from './oddities.js'
import { contraband } from './contraband.js'
import { worldEvents } from './world-events.js'
import { rect as r, text, mint, cream } from './ink.js'
import { type, action, turnButton, keycap, rule, panel, fog, sun } from './panels.js'

const seat = p => 'P' + (p.id + 1)
const tint = p => p.id ? sun : '#53e3fc'
const stop = g => (g.loop ? 'Loop ' + g.loop + ' / ' : '') + 'Leg ' + g.level
const hits = {
  kick: 'Kick', stomp: 'Stomp', wreck: 'Wreck', blast: 'Blast',
  zap: 'Arc', burn: 'Fire', thunder: 'Storm', counter: 'Counter', spark: 'Spark',
  freight: 'Train', fork: 'Tuning fork', mutation: 'Mutation', return: 'Return',
  detonate: 'Detonation', punch: 'Punch', slash: 'Slash', bite: 'Bite', cargo: 'Cargo',
  blade: 'Saw blade', arc: 'Rail arc', hammer: 'Piston', timber: 'Timber', unstable: 'Unstable',
  weapon: 'Gun effect', ram: 'Ram', vent: 'Vent', splice: 'Splice', scrapsaw: 'Scrap saw',
  quickdraw: 'Quickdraw', aftershock: 'Aftershock', dragon: 'Fire breath', quake: 'Quake',
  thorn: 'Thorns', spur: 'Spur', snip: 'Shears', chorus: 'Chorus', loopBreak: 'Break',
  loom: 'Arc loom', moth: 'Moth', frost: 'Frost', replay: 'Reprise', bond: 'Blood bond',
  guard: 'Guard', cinder: 'Cinder', clapper: 'Clapper', fist: 'Gold fist', cable: 'Cable',
}

// Only count two different finishers on consecutive kills in an actual chain.
// The one-second window slides with combat time and never crosses a stop.
// Save short source names, never a reference to an enemy or a pilot.
export function noteCombo(g, p, src) {
  // Optional statistics must never stop an older or damaged save from playing.
  if (!Array.isArray(g.rideStats?.window) || !g.rideStats.pairs || typeof g.rideStats.pairs !== 'object')
    g.rideStats = { window: [], pairs: {}, burst: 0 }
  const s = g.rideStats
  const at = stop(g)
  const name = src === 'shot' ? guns[p.gun]?.[0] : hits[src] || cores[src]?.[0]
  const move = name && (g.players.length > 1 ? seat(p) + ' ' : '') + name
  if (s.at !== at) {
    s.at = at
    s.window.length = 0
    s.prev = null
  }
  if (g.chain === g.best) s.bestAt = at
  if (g.chain > 1 && move && s.prev && move !== s.prev) {
    const pair = s.prev + ' > ' + move
    const n = s.pairs[pair] = (s.pairs[pair] || 0) + 1
    if (!s.top || n > s.pairs[s.top]) s.top = pair
  }
  s.prev = move
  while (s.window.length && g.time - s.window[0] >= 1) s.window.shift()
  s.window.push(g.time)
  if (s.window.length > s.burst) {
    s.burst = s.window.length
    s.burstAt = at
  }
}

const causes = {
  gold: 'Enemy shot', return: 'Return shot', wave: 'Shockwave', press: 'Press',
  link: 'Link', beam: 'Beam', posts: 'Pillars', charge: 'Charge',
  saw: 'Track saw', arc: 'Rail arc', lift: 'Hammer lift',
}
export function noteKnockout(g, p, source) {
  const boss = g.guardian?.name || (allBosses.includes(g.job) && allJobs[g.job][0])
  const cause = causes[source] || source || (g.finale?.phase === 3 ? 'Escape' : '')
  p.lastKO = { at: stop(g), cause: [boss, cause].filter(Boolean).join(' / ') || 'Hazard' }
}

// Lay out the fitted build on demand. A long loop can fill more pages than
// an Express ride, and no later find should push an earlier one off the list.
export function ridePages(g) {
  const pages = [{ title: 'Highlights' }]
  function section(title, rows, color = mint) {
    for (let i = 0; i < rows.length; i += 10)
      pages.push({ title, color, rows: rows.slice(i, i + 10) })
  }
  const recipes = []
  for (const p of g.players) {
    const path = pathFor(p)
    const list = [[guns[p.gun][0], 'Gun']]
    if (path) list.push([path.name, 'Evolution'])
    for (const id of [p.core, p.second]) if (cores[id]) list.push([cores[id][0], 'Core'])
    for (const id of carried(p)) list.push([mutations[id][0], 'Gene x' + mutationRank(p, id)])
    section(seat(p) + ' build', list, tint(p))
    for (const [a, b, name] of links)
      if (mutationRank(p, a) && mutationRank(p, b)) recipes.push([name, seat(p) + ' mix'])
  }
  for (const [a, b, name] of fusions)
    if (g.m[a] && g.m[b]) recipes.push([name, 'Fusion'])
  freightPairs.forEach(([a, b, name], i) => {
    if (!g.cargo?.[a] || !g.cargo[b]) return
    recipes.push([name, 'Link'])
    if (evolved(g, i)) recipes.push([evolutions[i][0], 'Evolved'])
  })
  section('Combinations', recipes)
  const gear = []
  if (g.pup && pups[g.pup]) gear.push([pups[g.pup], 'Companion'])
  for (const id of g.heirlooms || []) if (heirlooms[id]) gear.push([heirlooms[id][0], 'Heirloom'])
  for (const id of g.oddities || []) if (oddities[id]) gear.push([oddities[id].name, 'Oddity'])
  for (const id of g.contraband || []) if (contraband[id]) gear.push([contraband[id].name, 'Contraband'])
  for (const id of g.worldEvents || []) if (worldEvents[id]) gear.push([worldEvents[id].name, 'Event'])
  for (const [id, n] of Object.entries(g.cargo || {}))
    if (n && freightItems[id]) gear.push([freightItems[id][0], 'x' + n])
  for (const [id, fitted] of Object.entries(g.m))
    if (fitted && mods[id]) gear.push([mods[id][0], mods[id][2]])
  section(g.players.length > 1 ? 'Shared gear' : 'Gear', gear)
  return pages
}

// Results are static. Keep this menu-only inventory outside save data and
// rebuild it when reopening the panel, including after another loop.
const inventory = new WeakMap()
function pagesFor(a) {
  if (!a.ridePage || !inventory.has(a)) inventory.set(a, ridePages(a.g))
  return inventory.get(a)
}

export function browseBreakdown(a, key) {
  if (a.age <= 0.3) return false
  const dir = key === 'ArrowLeft' || key === 'KeyA' ? -1 : key === 'ArrowRight' || key === 'KeyD' ? 1 : 0
  if (!dir && key !== 'KeyB') return false
  const page = a.showPair ? 0 : a.ridePage || 0
  const n = pagesFor(a).length + 1
  if (!dir) a.ridePage = page ? 0 : 1
  else a.ridePage = (page + dir + n) % n
  a.showPair = false
  a.bounds = []
  return true
}

export function detailsButton(c, a) {
  if (a.ridePage && !a.showPair) {
    turnButton(c, a, 'ArrowLeft', -1, 129, 257, 23, 23)
    action(c, a, 'KeyB', 'Score', 155, 257, 48, 23)
    turnButton(c, a, 'ArrowRight', 1, 206, 257, 23, 23)
  } else {
    action(c, a, 'KeyB', '    Details >', 129, 257, 100, 23, 'quiet')
    keycap(c, a.padHints ? 'RB' : 'B', 135, 261, a.hoverKey === 'KeyB' ? cream : mint)
  }
}

function highlights(c, g) {
  const s = g.rideStats
  const duo = g.players.length > 1
  const row = (title, value, y, col = cream) => {
    text(c, title, 20, y, fog)
    text(c, value, 229, y, col, 1, 'right')
  }
  row('Best chain', (s?.bestAt ? s.bestAt + '  ' : '') + 'x' + g.best, 74)
  row('Kills in 1s', s?.burst ? s.burstAt + '  ' + s.burst : '-', 90)
  if (s?.top && s.pairs?.[s.top]) {
    row('Top kill combo', 'x' + s.pairs[s.top], 106)
    text(c, s.top, 20, 121, mint)
  } else {
    row(duo ? 'Kicks' : 'Side jobs', duo ? g.kicks : g.sideCount || 0, 106)
    row('Hearts lost', g.damageTaken || 0, 122)
  }
  r(c, 20, 137, 209, 1, rule)
  const stats = [['Kills', 'kills'], ['Setups', 'setups'], ['Saves', 'savesMade'], ['Calls', 'callsMade']]
  if (!duo) {
    const p = g.players[0]
    const gun = guns[p.gun][0]
    type(c, pathFor(p)?.name || gun, 20, 149, tint(p))
    row('Kills', p.kills, 172)
    row('Kicks', p.kicks, 188)
    r(c, 20, 205, 209, 1, rule)
    if (p.lastKO) {
      row('Down', p.lastKO.at, 216, fog)
      text(c, p.lastKO.cause, 20, 232, cream)
    } else text(c, p.hp ? 'Still standing' : 'Down', 20, 216, fog)
    return
  }
  stats.forEach(([label], i) => text(c, label, 57 + i * 46, 147, fog))
  for (const p of g.players) {
    const y = 163 + 43 * p.id
    text(c, seat(p), 20, y, tint(p))
    stats.forEach(([, id], i) => text(c, p[id] || 0, 57 + i * 46, y, cream))
    if (p.lastKO) {
      row(p.hp ? 'Last KO' : 'Down', p.lastKO.at, y + 13, fog)
      text(c, p.lastKO.cause, 20, y + 25, cream)
    } else text(c, p.hp ? 'Still standing' : 'Down', 20, y + 15, fog)
  }
}

export function drawBreakdown(c, a) {
  const pages = pagesFor(a)
  const page = pages[a.ridePage - 1]
  type(c, page.title, 20, 49, page.color || cream)
  text(c, a.ridePage + '/' + pages.length, 229, 51, fog, 1, 'right')
  r(c, 20, 66, 209, 1, rule)
  if (!page.rows) return highlights(c, a.g)
  page.rows.forEach(([name, kind], i) => {
    const y = 76 + 17 * i
    if (!(i % 2)) r(c, 20, y - 4, 209, 15, panel)
    text(c, name, 25, y, cream)
    text(c, kind, 224, y, fog, 1, 'right')
  })
}
