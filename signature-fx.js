import { canStamp, cream, mint, gold, line, roundSprite, rect as r, R } from './ink.js'
import { seat } from './combat-ui.js'
import { spriteSheet, stamp } from './sprite-sheet.js'

// A flash takes the place of the normal five rays. Leave the center and
// socket in pilot colors, even when both players have the same equipment.
// Tight bursts live inside the original 17px reach and last the same 76ms.
const flares = [
  // Paradox. A gravity lens around a thin beam.
  ['#9e71ff', '#90faff', [
    '.....aaa',
    '....a..ab',
    '...a....b',
    'cc.bb...bb',
    'ccwwwwwwwwwwbbbb',
    'cc.bb...bb',
    '...b....a',
    '...ba..a',
    '.....aaa',
  ]],
  // Wyrmfire. A split upper tongue of flame.
  ['#ff823d', '#ffe465', [
    '...a',
    '...ba...aaa',
    '..abbaabb',
    'ccbbbbbbbaaa',
    'ccwwwwwwbbbbbaa',
    'ccbwbbbaa',
    '..abbaaaba',
    '....aa...ba',
    '..........a',
  ]],
  // Seraph. Two feathers fold away from the shaft of light.
  ['#ffc753', '#fff8b5', [
    '.a',
    '.bba',
    '..bbba..a',
    'cc.aab..b',
    'ccwwwwwwwwwwbba',
    'cc.aab..b',
    '..bbba..a',
    '.bba',
    '.a',
  ]],
  // Ninefold. Three curling wisps meet at the barrel.
  ['#fa82cb', '#79ffe1', [
    '....aa...a',
    '...a..aaa',
    '..ab',
    'ccb...bbbb',
    'ccwwwwb...bbbb',
    'ccb',
    '..ab',
    '...aaa...aa',
    '......aaa',
  ]],
]
const plates = spriteSheet(16, 9, 8, 2)
export const mythic = hat => Number.isInteger(hat) && hat >= 13 && hat <= 16
export const accent = hat => flares[hat - 13]?.[1]

function paint(c, hat, id) {
  const [a, b, rows] = flares[hat - 13]
  const colors = { a, b, c: seat({ id }), w: cream }
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j]
    for (let i = 0; i < row.length;) {
      const ch = row[i]
      let end = i + 1
      while (row[end] === ch) end++
      if (ch !== '.') r(c, i, j, end - i, 1, colors[ch])
      i = end
    }
  }
}

export function standardFlash(c, x, y, angle, age, tint) {
  x = R(x)
  y = R(y)
  const scale = 1 - 0.77 * age
  for (const i of [-2, -1, 0, 1, 2]) {
    const length = (i ? (Math.abs(i) === 2 ? 6 : 9) : 17) * scale
    const a = angle + i * 0.36
    line(c, x, y, x + Math.cos(a) * length, y + Math.sin(a) * length, i ? tint : cream, 2)
  }
  roundSprite(c, x, y, R(4 * scale), cream)
}

export function signatureFlash(c, hat, id, x, y, angle, age, load = 0) {
  if (!hat) return standardFlash(c, x, y, angle, age, seat({ id }))
  c.save()
  c.translate(R(x), R(y))
  c.rotate(angle)
  const phase = 1 - age * 0.75
  c.scale(phase * (1 - load * 0.36), phase * (1 - load * 0.49))
  c.globalAlpha *= 1 - 0.32 * load
  c.translate(0, -4)
  if (canStamp(c)) {
    const key = (hat - 13) * 2 + id
    const slot = plates.get(key) || plates.make(key, 16, 9, b => paint(b, hat, id))
    stamp(c, slot, 0, 0)
  } else paint(c, hat, id)
  c.restore()
}

// Reuse the dash's one or two stripes. The oldest pixels dissolve from
// the center. Avoid any free-standing glints that could read as bullets.
export function signatureWake(c, hat, id, x, y, age, load = 0) {
  if (!hat) {
    if (!id) return roundSprite(c, x, y, 5, mint)
    r(c, x - 4, y - 6, 9, 4, gold)
    r(c, x - 4, y + 2, 9, 4, gold)
    return
  }
  const tint = seat({ id })
  const [rim, core] = flares[hat - 13]
  const size = R(4 - 2 * age - load)
  x = R(x)
  y = R(y)
  for (let k = 0; k <= id; k++) {
    const h = y + (id ? (k ? 4 : -4) : 0)
    r(c, x - size, h - 1, size * 2 + 1, 3, tint)
    if (hat === 13) {
      r(c, x - size + 1, h, size * 2 - 1, 1, rim)
      r(c, x, h - 1, 1, 3, core)
    } else if (hat === 14) {
      r(c, x - size, h - 1, size, 2, rim)
      r(c, x - 1, h, size, 1, core)
    } else if (hat === 15) {
      r(c, x - size + 1, h - 1, size, 1, core)
      r(c, x, h + 1, size, 1, rim)
    } else {
      r(c, x - size, h + 1, size * 2, 1, rim)
      r(c, x, h - 1, size, 1, core)
    }
  }
}
