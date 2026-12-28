import { canvas, rect as r, line, disk, ring, cream, mint, gold, dark, text } from './ink.js'
import { drawHero, drawWeapon, pilotHelmet } from './actors.js'
import { signatureFlash, signatureWake } from './signature-fx.js'
import { channels, colors, finishId, resolveLook } from './looks.js'
import { ornaments } from './pilot-regalia.js'
import { costume, patch } from './portrait-art.js'

// Keep the original stamped silhouettes and the pivot of the running pilot.
const enamel = {
  '#': dark, n: '#435074', b: '#6c88a0', s: '#acc7cc', w: '#fff8db',
  r: '#af4850', f: '#f13638', o: '#f47441', y: gold, a: '#fff1bc',
  h: '#2c94ed', t: '#69dfff', m: mint, M: '#caffea', v: '#9762cf', V: '#e1b8f6',
}
function accessory(c, i) {
  if (!i) {
    ring(c, 15, 11, 6, '#9da1bd', 2)
    line(c, 10, 15, 19, 6, '#9da1bd', 2)
    return
  }
  const rows = ornaments[i][1].trim().split(/\s+/)
  for (const [y, row] of rows.entries())
    for (let x = 0; x < row.length; x++)
      if (row[x] !== '.') r(c, x + 8, y + 5, 1, 1, enamel[row[x]])
}

function emblem(c, i, pilot, cloth) {
  const color = cloth?.[4] || (pilot ? gold : mint)
  r(c, 6, 4, 18, 15, '#606080')
  r(c, 8, 2, 14, 19, '#606080')
  r(c, 7, 5, 16, 13, dark)
  r(c, 9, 3, 12, 17, dark)
  r(c, 8, 2, 14, 1, '#babbd4')
  if (!i) {
    for (let x = 9; x <= 17; x += 4) line(c, x, 13, x + 3, 8, color, 2)
    return
  }
  // Use the portrait's enamel motif at half scale on a neutral mount.
  c.scale(0.5, 0.5)
  c.translate(-242, -245)
  patch(c, () => {}, {
    ...costume({ id: pilot }), mark: i, scarf: cloth || [dark, dark, dark, color, color, cream],
  })
}

// A miniature section of the canyon for each title sky. Building the actual
// title plates for every locked option here would stall the first grid draw.
const skies = [
  ['#9b446c', '#f57157', '#ffbf56', '#5d2851'],
  ['#181c49', '#454288', '#759ddb', '#26234e'],
  ['#2d2157', '#36509d', '#33b8a1', '#191835'],
  ['#2582cd', '#4cbde4', '#b7effa', '#9e453d'],
  ['#6558ac', '#a68ddf', '#ffc7c5', '#60439b'],
  ['#541d3b', '#e74730', '#ffb23c', '#3a193e'],
  ['#252268', '#7051cb', '#d37fd6', '#271754'],
  ['#343384', '#6762b9', '#ff799d', '#181239'],
  ['#201631', '#7d2040', '#fc6041', '#200e29'],
  ['#101238', '#3d2070', '#c35199', '#211c49'],
  ['#661536', '#ee3c38', '#ff8934', '#380d38'],
  ['#277b9e', '#8dd5cf', '#ffdc88', '#3b5993'],
  ['#432074', '#9550ad', '#ffa6af', '#201a55'],
]
function landscape(c, i) {
  const [top, mid, light, rock] = skies[i]
  r(c, 2, 3, 26, 15, top)
  r(c, 2, 7, 26, 11, mid)
  r(c, 2, 12, 26, 6, light)
  if ([1, 2, 6, 8, 9, 11, 12].includes(i)) {
    for (const [x, y] of [[4, 7], [7, 4], [10, 9], [23, 5], [26, 9]]) r(c, x, y, 1, 1, cream)
  }
  if (i === 2) {
    for (let x = 2; x < 28; x++) {
      const y = 7 + 2 * Math.sin(x / 3)
      r(c, x, y, 1, 3, '#24bca0')
      r(c, x, y + 3, 1, 1, '#9effd5')
    }
  } else if (i === 4) {
    disk(c, 13, 8, 4, '#d4375d')
    r(c, 12, 5, 2, 7, gold)
    r(c, 12, 13, 3, 2, rock)
    r(c, 18, 10, 8, 2, cream)
  } else if (i === 5) {
    r(c, 15, 3, 1, 6, rock)
    disk(c, 15, 10, 4, gold)
    r(c, 12, 9, 2, 3, cream)
    r(c, 10, 12, 11, 2, rock)
    r(c, 14, 14, 3, 1, rock)
  } else if (i === 7) {
    for (let x = 4; x < 28; x += 4) {
      r(c, x, 8 + x % 5, 3, 7, rock)
      line(c, x + 1, 4 + x % 4, x - 1, 7 + x % 4, '#a7d7ea')
    }
  } else if (i === 9) {
    disk(c, 15, 10, 5, '#fc8adb')
    disk(c, 15, 10, 4, '#100e29')
    line(c, 5, 13, 24, 6, '#baf8ff')
  } else if (i === 10) {
    for (let x = 6; x < 25; x++)
      r(c, x, 9 + Math.abs(x - 15) * 0.7, 1, 8 - Math.abs(x - 15) * 0.7, rock)
    line(c, 13, 12, 15, 8, gold, 2)
    r(c, 15, 5, 2, 3, cream)
  } else {
    disk(c, 16, 9, 4, i === 6 ? gold : cream)
    if (i === 1) r(c, 13, 7, 2, 2, '#a7d7ea')
    if (i === 6) {
      r(c, 14, 6, 5, 1, cream)
      line(c, 15, 7, 16, 11, '#f99632', 2)
      r(c, 16, 7, 1, 4, cream)
    }
    if (i === 8) disk(c, 16, 9, 3, rock)
    if (i === 11) {
      for (const x of [8, 21]) r(c, x, 7, 2, 8, cream)
      ring(c, 16, 9, 5, gold)
    }
    if (i === 12) {
      r(c, 8, 6, 16, 2, rock)
      r(c, 9, 9, 14, 1, rock)
      for (const x of [11, 19]) r(c, x, 8, 2, 8, rock)
    }
  }
  for (const [x, y, w] of [[2, 11, 4], [6, 13, 4], [10, 15, 3], [23, 12, 5], [18, 14, 5], [2, 16, 26]])
    r(c, x, y, w, 18 - y, rock)
}

function paint(c, label, i, pilot, raw, gun) {
  if (label === 'Design' || label === 'Helmet') return pilotHelmet(c, pilot, 15, 11, raw)
  if (label === 'Accessory') return accessory(c, i)
  if (label === 'Patch') return emblem(c, i, pilot)
  if (label === 'Scenery') return landscape(c, i)
  if (channels[label]) {
    if (i === 0) {
      for (const x of [11, 18]) ring(c, x, 11, 5, x === 11 ? cream : pilot ? gold : mint, 2)
      return
    }
    const hat = finishId(raw, channels[label])
    if (label === 'Muzzle') return signatureFlash(c, hat, pilot, 8, 11, 0, 0)
    if (label === 'Kick trail') {
      for (let j = 9; j >= 0; j--) {
        c.globalAlpha = 1 - j / 11
        signatureWake(c, hat, pilot, 23 - j * 2, 11, j / 10)
      }
      return
    }
    c.translate(gun === 'twin' ? 15 : 5, 11)
    if (gun === 'twin') c.scale(0.7, 0.7)
    return drawWeapon(c, gun, 0, 0, false, hat)
  }
  const dye = colors[i].ramp
  if (!dye) {
    r(c, 7, 5, 8, 12, pilot ? gold : mint)
    r(c, 15, 5, 8, 12, cream)
    line(c, 8, 16, 21, 4, dark, 2)
  } else {
    r(c, 6, 4, 18, 14, dye[1])
    r(c, 7, 4, 16, 12, dye[3])
    r(c, 7, 4, 16, 3, dye[4])
    r(c, 9, 5, 4, 1, dye[5])
    r(c, 7, 14, 16, 2, dye[2])
  }
}

// Keep a single stamp per option. Changing suits replaces the old dye
// instead of accumulating every combination in the sprite cache.
const icons = new Map()
export function skinIcon(c, label, i, x, y, pilot, raw, gun) {
  const slot = label + i
  const key = label === 'Design' || label === 'Helmet'
    ? [pilot, raw.hat, raw.shell, raw.visor, raw.scarf].join('/')
    : label === 'Gun skin' && i ? gun : pilot
  let stamp = icons.get(slot)
  if (!stamp || stamp.key !== key) {
    const image = canvas(30, 22, b => paint(b, label, i, pilot, raw, gun))
    stamp = { image, key }
    icons.set(slot, stamp)
  }
  // Scale the small stamps by whole pixels in the roomier grids.
  const scale = label === 'Accessory' || label === 'Patch' ||
    label === 'Armor' || label === 'Visor' || label === 'Scarf' ? 2 : 1
  c.drawImage(stamp.image, Math.round(x) - 15 * scale, Math.round(y) - 11 * scale,
    30 * scale, 22 * scale)
}

// The category buttons show the fitted parts at a larger scale. Keep the
// enamel ramps separate so repainting a lens never repaints its housing.
const cuirass = [
  '...###...###...',
  '..#54#####45#..',
  '.#54334554345#.',
  '#54323aaa32445#',
  '#4322233322234#',
  '#32#4333334#23#',
  '#21#3422243#12#',
  '.###23aaa32###.',
  '...#1223221#...',
  '....#12221#....',
  '.....#####.....',
]
const lens = [
  '...###########...',
  '.##swwwwwwwwss##.',
  '#s#############s#',
  '#b#35444333343#b#',
  '#b#24333333332#b#',
  '.##12222222221##.',
  '...###########...',
]
const goggles = [
  '..#####...#####..',
  '.#swwss###swwss#.',
  '#s#####sbs#####s#',
  '#b#5443###5443#b#',
  '#b#4332#.#4332#b#',
  '.#b####...####b#.',
  '..####.....####..',
]
const collar = [
  '...####..............',
  '..#5444##...#######..',
  '.#433333####5433334#.',
  '#31###233##43#####34#',
  '.##...##34#33333443#.',
  '......#243####3332#..',
  '....##33#22211####...',
  '...#431########......',
  '..#31##..............',
  '..###................',
]
const boot = [
  '.#####...',
  '#45332#..',
  '#32221#..',
  '#a###3##.',
  '#3543334#',
  '#2233332#',
  '#1111111#',
  '#########',
]
function part(c, art, dye, shell, accent) {
  const paint = { ...dye, '#': '#0c0d20', s: shell[2], b: shell[1], w: shell[4], a: accent }
  for (const [j, row] of art.entries())
    for (let i = 0; i < row.length; i++)
      if (row[i] !== '.') r(c, 27 - row.length + i * 2, 14 - art.length + j * 2, 2, 2, paint[row[i]])
}

function fitted(c, label, pilot, raw, sky, gun, look) {
  const color = pilot ? gold : mint
  const { shell, visor, scarf } = costume(look)
  switch (label) {
    case 'Design':
      c.translate(27, 15)
      drawHero(c, { id: pilot, look: raw, x: 27, y: 15, vx: 0, ground: true, gun }, 0.2, true)
      break
    case 'Helmet':
      pilotHelmet(c, pilot, 27, 14, raw)
      break
    case 'Title pilot':
      pilotHelmet(c, pilot, 17, 14, raw)
      r(c, 31, 8, 17, 12, color)
      text(c, pilot ? 'P2' : 'P1', 40, 11, dark, 1, 'center')
      break
    case 'Armor':
      part(c, cuirass, shell, shell, visor?.[4] || mint)
      break
    case 'Visor':
      part(c, pilot ? goggles : lens, visor || colors[7].ramp, shell)
      break
    case 'Scarf':
      part(c, collar, scarf || colors[3].ramp, shell)
      break
    case 'Patch':
      c.translate(12, 3)
      emblem(c, raw.mark, pilot, scarf || colors[3].ramp)
      break
    case 'Accessory':
      if (!raw.trinket) {
        ring(c, 26, 13, 9, '#9da1bd', 3)
        line(c, 19, 19, 32, 6, '#9da1bd', 3)
        break
      }
      c.translate(-3, -9)
      c.scale(2, 2)
      accessory(c, raw.trinket)
      break
    case 'Scenery':
      // Frame the skyline with a narrow strip of sky and a rock shelf.
      c.drawImage(canvas(30, 22, b => landscape(b, sky)), 2, 4, 26, 13, 1, 1, 52, 26)
      break
    case 'Gun skin': {
      const zoom = gun === 'twin' ? 1 : gun === 'maul' ? 1.5 : 2
      c.translate(gun === 'twin' ? 28 : 27 - Math.round(zoom * 9), 14)
      c.scale(zoom, zoom)
      drawWeapon(c, gun, 0, 0, false, look.weapon)
      break
    }
    case 'Muzzle':
      c.scale(2, 2)
      signatureFlash(c, finishId(raw, 'flash'), pilot, 6, 7, 0, 0)
      break
    case 'Kick trail':
      c.save()
      c.scale(2, 2)
      for (let j = 10; j >= 0; j--) {
        c.globalAlpha = 1 - j / 11
        signatureWake(c, finishId(raw, 'trail'), pilot, 16 - j, 7, j / 11)
      }
      c.restore()
      c.translate(14, 0)
      part(c, boot, shell, shell, color)
  }
}

const equipped = new Map()
export function equippedIcon(c, label, x, y, pilot, raw, sky, gun) {
  const look = resolveLook(pilot, raw, sky)
  let key = look.key
  if (label === 'Scenery') key = sky
  else if (label === 'Muzzle' || label === 'Kick trail') key += '/' + finishId(raw, channels[label])
  else if (label === 'Design' || label === 'Gun skin') key += '/' + gun
  let stamp = equipped.get(label)
  if (!stamp || stamp.key !== key) {
    const image = canvas(54, 28, b => fitted(b, label, pilot, raw, sky, gun, look))
    stamp = { image, key }
    equipped.set(label, stamp)
  }
  c.drawImage(stamp.image, Math.round(x) - 27, Math.round(y) - 14)
}
