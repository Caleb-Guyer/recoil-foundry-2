import { allowed, liveries, rewardFor } from './cosmetics.js'
import { colors, hats, marks, skies, trinkets, cleanLook, outfit, finishes, channels, sets } from './looks.js'

export const parts = {
  Helmet: ['hat', hats], Armor: ['shell', colors], Visor: ['visor', colors],
  Scarf: ['scarf', colors], Patch: ['mark', marks], Accessory: ['trinket', trinkets],
}
// The slot selector and Save are full-width stops above and below
// the equipped pieces. Pointer and D-pad share the same tile order.
export const shopColumns = 3
export const shopTiles = [
  'Helmet', 'Armor', 'Visor',
  'Scarf', 'Patch', 'Accessory',
  'Gun skin', 'Muzzle', 'Kick trail',
  'Design', 'Title pilot', 'Scenery',
]
export const skinRows = ['Outfit', ...shopTiles, 'Save']

export function moveShop(fit, cursor, dx, dy) {
  const end = skinRows.length - 1
  const col = fit.column ?? 0
  if (!cursor) return dy > 0 ? 1 + col : end
  if (cursor === end) return dy < 0 ? end - shopColumns + col : 0
  fit.column = (cursor - 1) % shopColumns
  if (dx) {
    const row = cursor - fit.column
    fit.column = (fit.column + dx + shopColumns) % shopColumns
    return row + fit.column
  }
  return Math.max(0, Math.min(end, cursor + dy * shopColumns))
}

const designs = [
  ['Factory', 0, 0, 0, 0, 0],
  ['Redline', 1, 3, 5, 1, 1],
  ['Night cat', 2, 2, 10, 12, 4],
  ['Gold rush', 3, 5, 7, 3, 2],
  ['Voltage', 4, 9, 6, 8, 1],
  ['Frostbite', 1, 1, 8, 9, 5],
  ['Bubblegum', 2, 12, 7, 11, 2],
  ['Outlaw', 3, 4, 5, 2, 3],
  ['Venom', 4, 7, 6, 10, 3],
  ['Stardust', 0, 10, 12, 5, 5],
].map(([name, hat, shell, visor, scarf, mark]) => ({
  name, look: { hat, shell, visor, scarf, mark },
})).concat(liveries)

function match(raw) {
  return designs.findIndex(({ look }) => Object.keys(look).every(k => raw[k] === look[k]))
}
export const designName = raw => designs[match(raw)]?.name || 'Custom'

// Every category uses the same ordered list for the grid, keyboard
// shortcuts and previews. Tile numbers match the stored indices.
const fields = { ...parts, Scenery: ['sky', skies] }
for (const [label, field] of Object.entries(channels)) fields[label] = [field, finishes]

const grids = {
  Design: designs.map(({ name, look }, value) => ({
    name, value, reward: rewardFor('hat', look.hat), look,
  })),
}
for (const [label, [field, values]] of Object.entries(fields))
  grids[label] = values.map((v, value) => ({
    name: v.name || v, value, reward: rewardFor(field, value), field,
  }))

export const skinItems = label => grids[label]
export const gridColumns = label => {
  const count = grids[label].length
  return count > 20 ? 6 : count > 16 ? 5 : count > 6 ? 4 : 3
}
export const testGun = label => label === 'Design' || !!channels[label]
export const unlocked = (fit, item) => !item.reward || fit.owned.has(item.reward.key)

export function fittedIndex(fit, label) {
  const { rack, pilot } = fit
  if (label === 'Outfit') return rack.slots[pilot]
  if (label === 'Title pilot') return rack.cover
  if (label === 'Scenery') return rack.sky
  const raw = outfit(rack, pilot)
  return label === 'Design' ? match(raw) : raw[fields[label][0]]
}

// Browsing never changes the draft. Only a full Mythic design pairs
// its scene and effects with the outfit. A helmet keeps all your dyes.
export function skinPreview(fit, label, item) {
  const { rack, pilot } = fit
  const look = { ...outfit(rack, pilot) }
  let sky = rack.sky
  if (label === 'Design') {
    Object.assign(look, item.look)
    const set = sets.find(v => v.hat === look.hat)
    if (set) {
      for (const field of Object.values(channels)) look[field] = 0
      sky = set.sky
    }
  } else if (label === 'Scenery') sky = item.value
  else look[item.field] = item.value
  return { look, sky }
}

export function equipSkin(fit, label, item) {
  if (!item || !unlocked(fit, item)) return false
  const { look, sky } = skinPreview(fit, label, item)
  if (label === 'Scenery' || fit.pilot === fit.rack.cover) fit.rack.sky = sky
  Object.assign(outfit(fit.rack, fit.pilot), look)
  return true
}

// Keep up/down in the same column, even when the last row is partial.
export function moveTile(label, i, dx, dy) {
  const n = grids[label].length
  if (dx) return (i + n + dx) % n
  const cols = gridColumns(label), col = i % cols
  const rows = Math.ceil((n - col) / cols)
  return col + ((Math.floor(i / cols) + rows + dy) % rows) * cols
}

// Shuffle only the active outfit. Draw different enamels for each part and
// keep the run seed, loot rolls and the other five saved outfits untouched.
function shuffle(owned) {
  const pool = colors.slice(1).map((_, i) => i + 1)
  const roll = n => Math.floor(Math.random() * n)
  const dye = () => pool.splice(roll(pool.length), 1)[0]
  function pick(values, field) {
    const ids = values.map((_, i) => i).filter(i => allowed(owned, field, i))
    return ids[roll(ids.length)]
  }
  return {
    hat: pick(hats, 'hat'), shell: dye(), visor: dye(), scarf: dye(), mark: roll(marks.length),
    trinket: pick(trinkets, 'trinket'),
  }
}

export function editSkin(fit, row, key, dir) {
  const { pilot, rack } = fit
  const raw = outfit(rack, pilot)
  if (key === 'KeyQ') fit.pilot = 1 - pilot
  else if (key === 'KeyB') fit.preview = true
  else if (key === 'KeyX') Object.assign(raw, shuffle(fit.owned))
  else if (key === 'KeyR') Object.assign(raw, cleanLook())
  else if (key === 'pilot1' || key === 'pilot2') fit.pilot = Number(key === 'pilot2')
  else {
    const tap = /^pick:(\d+)$/.exec(key)
    const grid = skinItems(row)
    if (!dir && !tap) return false
    if (!grid && row !== 'Outfit' && row !== 'Title pilot') return false
    const n = grid?.length ?? (row === 'Outfit' ? rack.suits[pilot].length : 2)
    let i = fittedIndex(fit, row)
    if (tap) {
      i = +tap[1]
      if (i >= n) return false
    } else {
      if (i < 0 && dir < 0) i = 0
      do i = (i + dir + n) % n
      while (grid && !unlocked(fit, grid[i]))
    }
    if (row === 'Outfit') rack.slots[pilot] = i
    else if (row === 'Title pilot') fit.pilot = rack.cover = i
    else return equipSkin(fit, row, grid[i])
  }
  return true
}
