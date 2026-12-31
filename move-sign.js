import { rect as r, line, disk, cream, red, gold, R } from './ink.js'
import { seat, pistol } from './combat-ui.js'

// A silent example in the former five-pip slot. Always use the current
// crew's colors. Both actions use the shapes seen on the playfield.
export function spotExample(c, x, y, caller, mate, route, phase) {
  const color = seat(caller), other = seat(mate)
  const target = x + 41
  if (route) {
    const u = Math.min(1, Math.max(0, (phase - 0.18) / 0.55))
    const pos = x + 8 + R(33 * u * (2 - u))
    for (const i of [-1, 1]) for (let j = -3; j <= 3; j++)
      r(c, target + i * (6 + Math.abs(j)) - 1, y + j, 2, 1, u === 1 ? cream : color)
    rider(c, pos, y, other, pos < target - 12)
    return
  }
  const hit = phase >= 0.7 && phase < 0.87
  pistol(c, x + (phase > 0.36 && phase < 0.48 ? 6 : 8), y, other)
  if (phase >= 0.36 && phase < 0.7) {
    const tip = x + 19 + R((phase - 0.36) * 66)
    r(c, tip - 5, y - 2, 5, 2, other)
    r(c, tip, y - 2, 2, 2, cream)
  }
  const d = hit ? 3 : 5
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const col = hit ? cream : color
    r(c, target + i * d - (i > 0 ? 2 : 0), y + j * d, 3, 1, col)
    r(c, target + i * d, y + j * d - (j > 0 ? 2 : 0), 1, 3, col)
  }
  r(c, target - 1, y - 1, 3, 3, hit ? cream : color)
}

// Tiny moving examples in the control strip, clear of the action. Use
// whole pixels and the same visor and scarf colors as the pilot above.
function rider(c, x, y, col, scarf = true) {
  if (scarf) {
    r(c, x - 6, y, 6, 2, red)
    r(c, x - 8, y + 1, 3, 1, gold)
  }
  r(c, x - 3, y - 4, 7, 6, col)
  r(c, x - 2, y - 5, 5, 1, col)
  r(c, x, y - 3, 4, 3, '#181a36')
  r(c, x + 1, y - 3, 4, 1, cream)
  r(c, x - 2, y + 2, 2, 2, col)
  r(c, x + 1, y + 2, 2, 2, col)
}

export function moveSign(c, action, x, col, clock, calm) {
  const u = calm ? 0.54 : (clock % 1.5) / 1.5
  if (action === 'lift') {
    // Jump, shoot towards the deck, follow the recoil up.
    const rise = u < 0.27 ? u * 15 : u < 0.63 ? 4 + 7 * (1 - ((0.63 - u) / 0.36) ** 2)
      : 11 * (1 - ((u - 0.63) / 0.37) ** 2)
    const y = 280 - R(rise)
    r(c, x + 2, 285, 30, 1, '#616480')
    rider(c, x + 14, y, col)
    r(c, x + 17, y + 1, 3, 4, cream)
    if (u >= 0.27 && u < 0.71) {
      r(c, x + 16, y + 5, 5, 2, red)
      r(c, x + 17, y + 5, 3, 4, gold)
      r(c, x + 18, y + 5, 1, 3, cream)
      r(c, x + 18, y + 10, 1, 284 - y - 10, gold)
      r(c, x + 11, 284, 3, 1, red)
      r(c, x + 22, 284, 3, 1, red)
    }
    const tip = Math.max(265, y - 5)
    line(c, x + 26, tip, x + 26, 281, col)
    line(c, x + 23, tip + 3, x + 26, tip, col)
    line(c, x + 29, tip + 3, x + 26, tip, col)
    return
  }
  const travel = R(12 * Math.min(1, Math.max(0, (u - 0.21) / 0.19)))
  const hit = u >= 0.4
  const tx = x + 29 + (hit ? R(12 * Math.min(1, (u - 0.4) / 0.37)) : 0)
  if (!hit) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const corner = tx + a * 7, y = 275 + b * 7
      line(c, corner, y, corner - a * 3, y, col)
      line(c, corner, y, corner, y - b * 3, col)
    }
  } else {
    r(c, tx - 10, 274, 7, 1, cream)
    r(c, tx - 8, 277, 5, 1, col)
  }
  disk(c, tx, 275, 4, col)
  disk(c, tx, 275, 2, '#754044')
  r(c, tx - 1, 273, 2, 1, cream)
  rider(c, x + 8 + travel, 275, col)
  if (hit) r(c, x + 22, 277, 6, 2, cream)
}
