import { allJobs, canHunt, loopBosses } from './catalog.js'
import { guardianNames } from './guardians.js'
import { clearCount, loopRank } from './difficulty.js'
import { hats, trinkets, skies, outfit, sets, channels } from './looks.js'

// Keys are stable across sorting, career imports and the two pilot seats.
const names = { hat: hats, trinket: trinkets, sky: skies }
const guardians = { ripper: 'loom', ringer: 'bells', midas: 'mint' }
const destinations = { loom: 'Sky Loom', bells: 'Bell Foundry', mint: 'Star Mint' }
function beat(p, id) {
  if (p.defeated?.[id] > 0 || (p.parts && canHunt(p, id))) return true
  // Early records kept the night counter but no individual finale log.
  return id === 'ghost' && p.nightWins > 0
}
function reward(part, value, goal, progress, target = 1) {
  return { part, value, key: part + value, name: names[part][value], goal, progress, target }
}
function boss(part, value, id) {
  const route = guardians[id]
  const name = guardianNames[route] || allJobs[id][0]
  const source = route ? destinations[route] + ' boss' : loopBosses.includes(id) ? 'Loop boss' : 'Boss'
  return { ...reward(part, value, 'Beat ' + name, p => +beat(p, id)), boss: id, source }
}
function route(value, id) {
  const key = guardians[id]
  return {
    ...reward('sky', value, 'Enter ' + destinations[key], p => +(p.sidings?.[key] === true || beat(p, id))),
    source: 'Winged key / Secret ticket',
  }
}
export const collections = [
  {
    name: 'Skins',
    items: [
      boss('hat', 5, 'marshal'),
      boss('hat', 6, 'kraken'),
      boss('hat', 7, 'queen'),
      boss('hat', 8, 'boss'),
      boss('hat', 9, 'ghost'),
      boss('hat', 10, 'conductor'),
      boss('hat', 11, 'midas'),
      reward('hat', 12, 'Chain 6 kills', p => p.chain || 0, 6),
    ],
  },
  {
    name: 'Gear',
    items: [
      boss('trinket', 1, 'baron'),
      boss('trinket', 2, 'twins'),
      boss('trinket', 3, 'oracle'),
      boss('trinket', 4, 'digger'),
      boss('trinket', 5, 'kestrel'),
      boss('trinket', 6, 'kiln'),
      boss('trinket', 7, 'ripper'),
      boss('trinket', 8, 'ringer'),
      reward('trinket', 9, 'Clear a boss leg without a hit', p => p.perfectBoss || 0),
      reward('trinket', 10, 'Clear Express in 5 min or less',
        p => +(p.expressTime > 0 && p.expressTime <= 300)),
    ],
  },
  {
    name: 'Scenes',
    items: [
      route(4, 'ripper'),
      route(5, 'ringer'),
      route(6, 'midas'),
      reward('sky', 7, 'Complete 5 side jobs', p => p.contracts || 0, 5),
      reward('sky', 8, 'Finish a run on Hard', clearCount, 3),
    ],
  },
  {
    name: 'Mythic', weapons: true,
    items: [
      reward('hat', 13, 'Start a loop after a win', p => +(loopRank(p) >= 1)),
      reward('hat', 14, 'Finish a full loop', p => +(loopRank(p) >= 2)),
      reward('hat', 15, 'Beat Overtime', p => +(clearCount(p) === 4)),
      reward('hat', 16, 'Finish a loop on Overtime', p => +(loopRank(p) === 3 && clearCount(p) === 4)),
    ],
  },
]
export const rewards = collections.flatMap(group => group.items)
export const mythicTab = collections.findIndex(group => group.weapons)
export const canMix = owned => collections[mythicTab].items.some(item => owned.has(item.key))
const dials = Object.values(channels)
export const earned = p => new Set(rewards.filter(v => v.progress(p) >= v.target).map(v => v.key))

export function allowed(owned, field, value) {
  const set = field === 'sky' ? sets.find(v => v.sky === value)
    : dials.includes(field) ? sets[value - 2] : null
  if (set) return !!owned?.has('hat' + set.hat)
  return !rewards.some(v => v.part === field && v.value === value) || !!owned?.has(field + value)
}

// Old racks and imported career data can contain unfamiliar or unearned
// indices. Keep the player's dyes, unlocked slots and other pilot intact.
export function enforce(rack, owned) {
  if (!allowed(owned, 'sky', rack.sky)) rack.sky = 0
  for (const suits of rack.suits)
    for (const suit of suits)
      for (const part of ['hat', 'trinket', ...dials])
        if (!allowed(owned, part, suit[part])) suit[part] = 0
  return rack
}

// A boss skin includes a full paint scheme. The player can then repaint
// any channel, change their emblem or combine it with a separate accessory.
export const liveries = [
  [5, 4, 5, 3, 2], [6, 7, 8, 5, 0], [7, 5, 12, 2, 5], [8, 2, 4, 3, 1],
  [9, 10, 7, 8, 3], [10, 9, 5, 1, 0], [11, 5, 11, 10, 2], [12, 1, 12, 7, 4],
  [13, 2, 8, 10, 2], [14, 3, 5, 4, 1], [15, 1, 5, 8, 5], [16, 10, 7, 12, 4],
].map(([hat, shell, visor, scarf, mark]) => ({
  name: hats[hat], look: { hat, shell, visor, scarf, mark },
}))

export function previewReward(fit, item) {
  const id = fit.pilot
  const raw = outfit(fit.rack, id)
  const look = item.part === 'hat' ? { ...raw, ...liveries.find(v => v.look.hat === item.value).look }
    : item.part === 'trinket' ? { ...raw, trinket: item.value } : raw
  const set = item.part === 'hat' && sets.find(v => v.hat === item.value)
  if (set) {
    for (const key of dials) look[key] = 0
    return { id, look, sky: set.sky }
  }
  return { id, look, sky: item.part === 'sky' ? item.value : fit.rack.sky }
}

export function applyReward(fit, item) {
  if (!fit.owned.has(item.key)) return false
  const { id, look, sky } = previewReward(fit, item)
  if (item.part === 'sky' || id === fit.rack.cover) fit.rack.sky = sky
  if (item.part !== 'sky') Object.assign(outfit(fit.rack, id), look)
  return true
}

// Derive ownership from career evidence. Only the unread markers belong
// to the local shop. A career merge can earn items but cannot equip them.
export function updateRewards(a) {
  const owned = earned(a.prof)
  const gained = rewards.filter(v => owned.has(v.key) && !a.owned?.has(v.key))
  a.owned = owned
  if (!gained.length) return
  a.newRewards = [...gained.map(v => v.key), ...(a.newRewards || [])]
  if (!a.g || a.g.practice) return
  const g = a.g
  const more = a.receipt?.seed === g.seed && a.receipt.level === g.level ? a.receipt.count : 0
  a.receipt = { seed: g.seed, level: g.level, name: gained[0].name, count: more + gained.length }
}

export function receipt(a, wholeRide = false) {
  const v = a.receipt
  if (!v || a.g?.practice || v.seed !== a.g?.seed || (!wholeRide && v.level !== a.g?.level)) return ''
  return v.name + (v.count > 1 ? ' +' + (v.count - 1) : '') + ' unlocked'
}
