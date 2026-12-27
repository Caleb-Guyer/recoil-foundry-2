import { bosses } from './catalog.js'
import { rect, text, line, disk, clamp, cream, dark, gold, mint, red, R, canvas, canStamp } from './ink.js'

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

// A raised sleeper travels just ahead of a low strike. It reaches
// each stretch of deck in turn, even with pilots at opposite ends.
export function risingRail(c, crest, y) {
  for (const i of [-1, 0, 1]) {
    const x = R(crest) + 17 * i, top = i ? y : y - 9
    if (x < 7 || x > 505) continue
    for (const d of [-1, 1]) line(c, x - 2, top - 2, x + 5 * d - 2, top + 3, dark, 5)
    for (const d of [-1, 1]) line(c, x - 1, top - 1, x + 5 * d - 1, top + 4, i ? gold : cream, 3)
  }
}

// The same concentric inlay marks the coin and the shootable thread knot.
export function bullseye(c, x, y, armed) {
  disk(c, x, y, 8, dark)
  disk(c, x, y, 6, cream)
  disk(c, x, y, 4, dark)
  if (armed) disk(c, x, y, 2, red)
  else rect(c, x - 5, y - 1, 11, 3, dark)
}

export function pistol(c, x, y, color) {
  rect(c, x - 6, y - 4, 13, 4, color)
  rect(c, x - 5, y - 1, 5, 4, color)
  rect(c, x - 6, y + 2, 4, 3, color)
  rect(c, x, y, 3, 1, color)
  rect(c, x + 2, y + 1, 1, 2, color)
  rect(c, x - 1, y + 2, 3, 1, color)
  rect(c, x + 4, y - 5, 2, 1, color)
}

// Emboss the same spring boot into loose wrecks and returnable hardware.
// The heel draws back, then the toe snaps out when a kick can connect.
export function kickStamp(c, x, y, time, ready, scale = 1, idle = gold) {
  const beat = (time * 1.8) % 1
  const snap = ready && beat >= 0.28 && beat < 0.68
  const color = ready ? mint : idle
  x = R(x) + (snap ? 1 : -1)
  y = R(y)
  function block(dx, dy, w, h, ink) {
    rect(c, x + scale * dx, y + scale * dy, w * scale, h * scale, ink)
  }
  // Cuff, high heel, stepped toe and a divided rubber sole.
  block(-6, -6, 9, 10, dark)
  block(-5, -2, 11, 8, dark)
  block(-6, 0, 14, 5, dark)
  block(-5, -5, 7, 2, color)
  block(-4, -2, 5, 5, color)
  block(-2, -1, 6, 4, color)
  block(0, 0, 6, 3, color)
  block(5, 1, 2, 2, color)
  block(-1, -2, 3, 1, cream)
  block(1, 0, 2, 1, dark)
  block(-5, 4, 4, 1, cream)
  block(1, 4, 6, 1, cream)
  if (snap) {
    block(-10, -1, 4, 1, cream)
    block(-8, 2, 2, 1, mint)
  }
}

// Wrecks and boss props share the same four corners at kick range.
export function kickTint(players, first, second) {
  if (!first && !second) return null
  if (players.length === 1 || (first && second)) return mint
  return seat(players[first ? 0 : 1])
}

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
