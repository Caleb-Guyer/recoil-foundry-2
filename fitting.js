import { allowed, liveries } from './cosmetics.js'
import { colors, hats, marks, skies, trinkets, cleanLook, outfit, finishes, channels } from './looks.js'

export const parts = {
  Helmet: ['hat', hats], Armor: ['shell', colors], Visor: ['visor', colors],
  Scarf: ['scarf', colors], Patch: ['mark', marks], Accessory: ['trinket', trinkets],
}
export const skinRows = ['Outfit', 'Design', ...Object.keys(parts), 'Title pilot', 'Scenery', 'Gun + FX', 'Rewards']
export const finishRows = Object.keys(channels)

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
  const step = (i, n) => (i + dir + n) % n
  if (key === 'KeyQ') fit.pilot = 1 - pilot
  else if (key === 'KeyB') fit.preview = true
  else if (key === 'KeyX') Object.assign(raw, shuffle(fit.owned))
  else if (key === 'KeyR') Object.assign(raw, cleanLook())
  else if (key === 'pilot1' || key === 'pilot2') fit.pilot = Number(key === 'pilot2')
  else {
    // Direct taps on a swatch or tab share the same bounds as keyboard steps.
    const tap = /^pick:(\d+)$/.exec(key)
    if (!dir && !tap) return false
    const choose = (i, n, field) => {
      const available = j => field === 'design' ? allowed(fit.owned, 'hat', designs[j].look.hat)
        : !field || allowed(fit.owned, field, j)
      if (tap) return +tap[1] < n && available(+tap[1]) ? +tap[1] : i
      let j = i
      do j = step(j, n)
      while (!available(j))
      return j
    }
    if (row === 'Outfit') rack.slots[pilot] = choose(rack.slots[pilot], rack.suits[pilot].length)
    else if (row === 'Title pilot') fit.pilot = rack.cover = choose(rack.cover, 2)
    else if (row === 'Scenery') rack.sky = choose(rack.sky, skies.length, 'sky')
    else if (row === 'Design') {
      const i = match(raw)
      const start = i < 0 && dir < 0 ? 0 : i
      Object.assign(raw, designs[choose(start, designs.length, 'design')]?.look)
    } else if (channels[row]) {
      const field = channels[row]
      raw[field] = choose(raw[field], finishes.length, field)
    } else if (parts[row]) {
      const [field, values] = parts[row]
      raw[field] = choose(raw[field], values.length, field)
    } else return false
  }
  return true
}
