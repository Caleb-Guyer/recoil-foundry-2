// Six steps per enamel, from the deepest crease to the reflected light.
// Zero keeps the original art for that part, including the pilot's own colors.
export const colors = [
  ['Original', null],
  ['Ivory', '282844 535876 8495aa bfd5d6 fff3db ffffff'],
  ['Coal', '17152c 242039 34314c 50506e 767f99 cdd8e1'],
  ['Cherry', '421731 811939 b92139 f64348 ff825b ffd499'],
  ['Copper', '4d1e31 8b3229 c84e24 ff7929 ffac46 fff0a1'],
  ['Honey', '532035 994125 e18124 ffb82f ffdf60 fff8b5'],
  ['Lime', '203443 316043 629638 a4d646 d9fb74 f8ffc3'],
  ['Jade', '153445 11605b 159780 31daba 7dffdb d8ffec'],
  ['Glacier', '162d53 175283 218dbc 44c8f2 90f4ff e5ffff'],
  ['Cobalt', '191d51 283e90 2955c2 427dfd 74bfff c9f3ff'],
  ['Iris', '2f204d 4d3086 7142c0 9666f4 c99bff f4dbff'],
  ['Orchid', '481c52 802c87 b445ba e16ae8 ff9ced ffdff9'],
  ['Rose', '491e3e 85204d c93966 f96891 ffa2b0 ffe3d6'],
].map(([name, hex]) => ({ name, ramp: hex && hex.split(' ').map(v => '#' + v) }))

export const hats = [
  'Classic', 'Slipstream', 'Alley cat', 'Goggles', 'Mohawk',
  'Dust devil', 'Abyss', 'Hornet', 'Ironclad', 'Wisp', 'Last call', 'Regent', 'Jackrabbit',
  'Paradox', 'Wyrmfire', 'Seraph', 'Ninefold',
]
export const marks = ['Stripes', 'Bolt', 'Star', 'Skull', 'Heart', 'Wings']
export const skies = [
  'Sundown', 'Moonrise', 'Aurora', 'High noon',
  'Sky Loom', 'Bell forge', 'Star Mint', 'Downpour', 'Eclipse',
  'Starfall', 'Dragonfall', 'High choir', 'Fox Shrine',
]
// All four pieces use the helmet's single unlock. Store a separate dial for
// each slot. Zero follows the outfit, including on pre-mixer wardrobes.
export const sets = [
  { hat: 13, sky: 9 }, { hat: 14, sky: 10 }, { hat: 15, sky: 11 }, { hat: 16, sky: 12 },
]
export const finishes = ['Match suit', 'Original', ...sets.map(v => hats[v.hat])]
export const channels = { 'Gun skin': 'weapon', 'Muzzle': 'flash', 'Kick trail': 'trail' }
export function finishId(raw, field) {
  const n = raw?.[field]
  if (!n) return raw?.hat >= 13 && raw.hat <= 16 && Number.isInteger(raw.hat) ? raw.hat : 0
  return sets[n - 2]?.hat || 0
}
export const trinkets = [
  'None', 'Red wing', 'Buzz saw', 'Orrery', 'Rock bit', 'Quill', 'Firebox',
  'Moth wing', 'Toll bell', 'Halo', 'Chequer',
]
const fields = {
  hat: hats, shell: colors, visor: colors, scarf: colors, mark: marks, trinket: trinkets,
  weapon: finishes, flash: finishes, trail: finishes,
}
const index = (i, length) => (Number.isInteger(i) && i >= 0 && i < length ? i : 0)
const part = (raw, key) => index(raw?.[key], fields[key].length)

export function cleanLook(raw) {
  return Object.fromEntries(Object.keys(fields).map(key => [key, part(raw, key)]))
}

// The worker receives new objects every frame. Keep only the last
// selection per seat and lighting setting, and compare the actual paint indices.
const recent = []
export function resolveLook(id, raw, sky = 0) {
  id = id === 1 ? 1 : 0
  sky = index(sky, skies.length)
  const hat = part(raw, 'hat'), mark = part(raw, 'mark')
  const trinket = part(raw, 'trinket')
  const weapon = finishId(raw, 'weapon')
  const shell = colors[part(raw, 'shell')].ramp
  const visor = colors[part(raw, 'visor')].ramp
  const scarf = colors[part(raw, 'scarf')].ramp
  const slot = sky * 2 + id
  const last = recent[slot]
  if (last && last.hat === hat && last.weapon === weapon && last.mark === mark && last.shell === shell &&
      last.visor === visor && last.scarf === scarf && last.trinket === trinket) return last
  const key = [id, hat, part(raw, 'shell'), part(raw, 'visor'), part(raw, 'scarf'), mark, trinket, weapon].join('/')
  const featured = !!(id || hat || mark || shell || visor || scarf || trinket || weapon)
  return (recent[slot] = { id, key, hat, mark, shell, visor, scarf, sky, featured, trinket, weapon })
}

export function wardrobe(raw) {
  const pair = [0, 1]
  return {
    cover: index(raw?.cover, 2),
    sky: index(raw?.sky, skies.length),
    slots: pair.map(i => index(raw?.slots?.[i], 3)),
    suits: pair.map(i => [0, 1, 2].map(j => cleanLook(raw?.suits?.[i]?.[j]))),
  }
}

export const outfit = (rack, id) => rack.suits[id][rack.slots[id]]
export const equipped = (rack) => [outfit(rack, 0), outfit(rack, 1)]

export function dress(g, looks) {
  for (const p of g.players) {
    const raw = looks?.[p.id]
    if (raw && Object.values(raw).some(Boolean)) p.look = raw
    else delete p.look
  }
}
