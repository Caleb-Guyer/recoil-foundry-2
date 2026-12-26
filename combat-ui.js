import { bosses } from './catalog.js'
import { rect, text, line, clamp, cream, dark, gold, mint, red, R, canvas, canStamp } from './ink.js'

export const ink = '#121327',
  panel = '#1d2039',
  rule = '#363953',
  fog = '#adb0c7'
// At the fixed ceiling a helmet extends 15px above y=32. Keep the
// 27px HUD clear and leave three rows of rail under a grounded partner.
// The aiming transform shares this offset with the renderer.
export function fieldOffset(g) {
  if (g.arena || bosses.includes(g.job) || g.players?.length > 1) return 10
  if (g.ceiling < 0 && g.players?.[0]) return Math.max(0, 42 - R(g.players[0].y) - R(g.lift))
  return 0
}
export const seat = (p) => (p.id ? '#ff9c3c' : '#53e3fc')

// Wrecks and boss props share the same four corners at kick range.
export function kickCorners(c, x, y, size, color = mint) {
  for (const d of [-1, 1])
    for (const j of [-1, 1]) {
      const dx = x + size * d, dy = y + size * j
      line(c, dx, dy, dx - d * 5, dy, dark, 3)
      line(c, dx, dy, dx, dy - j * 5, dark, 3)
      line(c, dx + 1, dy + 1, dx + 1 - d * 5, dy + 1, color)
      line(c, dx + 1, dy + 1, dx + 1, dy + 1 - j * 5, color)
    }
}

// The two-pixel fuse sits on the upper edge of the bottom HUD. Use
// the same scale for the fill and every counter or release marker.
const fuseLeft = 109
export const fuseRight = 503
export const fuseX = (progress, left = fuseLeft) => left + R((fuseRight - left) * clamp(progress, 0, 1))
export function attackTimer(c, progress, tint = gold, left = fuseLeft) {
  if (progress == null) return
  const width = fuseRight - left
  const end = fuseX(progress, left)
  rect(c, left - 1, 259, width + 2, 4, ink)
  rect(c, left, 260, width, 2, rule)
  rect(c, left, 260, end - left, 2, tint)
  if (end > left && end < fuseRight) rect(c, end - 1, 259, 2, 4, cream)
}

// The stripes begin at the first point of stored damage, so even a
// moving charge boundary can use the left slice of the same strip.
const meterSpan = 398
let chargeStrip
function stripes(c, x, y, width) {
  rect(c, x, y, width, 7, '#a45833')
  for (let k = 0; k < 7; k++)
    for (let j = -k; j < width; j += 8) {
      const left = Math.max(0, j)
      rect(c, x + left, y + k, Math.min(j + 4, width) - left, 1, gold)
    }
}

// One shared health scale for rivals, twin engines and the finales.
// Gold hatching is damage already stored. Never paint past the live HP.
export function bossMeter(
  c,
  name,
  bosses,
  { accent = gold, locked, escape, cuts = [], heart } = {},
) {
  text(c, name, 9, 264, accent)
  for (const [i, e] of bosses.entries()) {
    const span = meterSpan / bosses.length
    const x = 109 + R(i * span)
    const w = R((i + 1) * span) - R(i * span) - 4
    const alive = clamp(e.hp / e.max, 0, 1)
    const filled = R(w * alive)
    if (escape != null) {
      rect(c, x, 264, w, 7, rule)
      rect(c, x, 264, w * (1 - escape), 7, mint)
      for (let j = 1; j < 7; j++) rect(c, x + (w * j) / 7, 264, 2, 7, ink)
      continue
    }
    rect(c, x, 264, w, 7, '#44283f')
    rect(c, x, 264, filled, 7, locked ? '#5198ca' : red)
    rect(c, x, 264, filled, 2, accent)
    const saved = e.charge || e.stored || 0
    if (saved > 0) {
      const start = R(w * clamp((e.hp - saved) / e.max, 0, alive))
      const width = filled - start
      if (width > 0 && c.globalAlpha === 1 && canStamp(c)) {
        chargeStrip ??= canvas(meterSpan - 4, 7, (b) => stripes(b, 0, 0, meterSpan - 4))
        c.drawImage(chargeStrip, 0, 0, width, 7, x + start, 264, width, 7)
      } else if (width > 0) stripes(c, x + start, 264, width)
    }
    if (heart) rect(c, x + w * 0.14, 263, 2, 9, mint)
    for (const cut of cuts) {
      rect(c, x + w * cut - 1, 263, 3, 9, ink)
      rect(c, x + w * cut, 263, 1, 4, cream)
    }
  }
}
