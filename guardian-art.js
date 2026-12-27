import { slideProgress } from './guardian-habits.js'
import { canRing, windingRing, threadEdge } from './guardian-specials.js'
import { direction, opening as assignedOpening } from './guardian-steps.js'
import { insertCut } from './scanline.js'
import { bullseye, kickStamp, seat } from './combat-ui.js'
// Secret siding machinery. Each figure articulates around its own hit centre.
import { rect as r, line as l, disk, ring, R, clamp, dark, gold, cream, red, mint } from './ink.js'

const { sin, cos, PI, min, max, ceil } = Math
const sides = [-1, 1]
const railCap = Array.from({ length: 13 }, (_, i) => [sin(i * PI / 12), cos(i * PI / 12)])
const steel = '#4b5180',
  slate = '#282443',
  ice = '#b4edf6',
  white = '#fffdea'
const bronze = '#c57031',
  brass = '#ffcd54',
  lemon = '#ffeb8f',
  rust = '#833a34'
const ocean = '#306592',
  jade = '#34b3a4',
  pearl = '#9affe3',
  rose = '#ff7092'
const grape = '#633182',
  plum = '#9e54d9',
  lilac = '#dab1ff',
  wine = '#76214d',
  flame = '#ff7732'

// Scan convert each piece on the 512x288 grid, including the moving parts.
function plate(c, col, ...p) {
  let low = 300,
    high = -100
  for (let j = 1; j < p.length; j += 2) {
    low = min(low, p[j])
    high = max(high, p[j])
  }
  const edge = []
  c.fillStyle = col
  for (let y = ceil(low); y < high; y++) {
    let count = 0
    for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) {
      const a = p[i + 1],
        b = p[k + 1]
      if (a > y !== b > y) insertCut(edge, count++, R(p[i] + ((p[k] - p[i]) * (y - a)) / (b - a)))
    }
    for (let i = 0; i + 1 < count; i += 2) c.fillRect(edge[i], y, edge[i + 1] - edge[i] + 1, 1)
  }
}
function star(c, x, y, n, col = lemon) {
  r(c, x - n, y, n * 2 + 1, 1, col)
  r(c, x, y - n, 1, n * 2 + 1, col)
  r(c, x - 1, y - 1, 3, 3, white)
}
function cut(c, x, y, w, h, col) {
  plate(c, col, x, y - h, x + w, y, x, y + h + 1, x - w, y)
}
function pin(c, x, y, col) {
  disk(c, x, y, 3, dark)
  disk(c, x, y, 2, col)
  r(c, x - 1, y - 1, 2, 1, white)
  r(c, x, y, 1, 2, slate)
}
// The upper wing rocks through a short arc on a shoulder rivet.
// Lower vanes open in the opposite direction to expose the eye spots.
function wing(c, t, s, f) {
  const peak = -24 - R(5 * f + 5 * s),
    end = 39 + R(3 * f),
    spot = peak + 13
  const tint = s > 0.68 ? rose : mint
  plate(c, dark, 6, -7, 21, 0, 34, 6, 35, 17, 31, 21, 26, 19, 26, 24, 22, 28, 14, 20, 8, 7)
  plate(c, ocean, 11, 0, 31, 6, 33, 16, 30, 18, 24, 16, 23, 24, 17, 20)
  plate(c, jade, 12, 2, 31, 9, 30, 16, 25, 13, 21, 19, 17, 16)
  l(c, 15, 5, 25, 15, dark, 2)
  l(c, 18, 11, 22, 18, ice)
  r(c, 27, 11, 3, 3, pearl)
  r(c, 21, 18, 2, 3, tint)
  const base = 8 + R(3 * f)
  plate(
    c,
    dark,
    6,
    -8,
    15,
    peak + 13,
    28,
    peak + 4,
    end - 1,
    peak - 3,
    end + 3,
    peak - 2,
    end + 2,
    peak + 10,
    end - 2,
    peak + 16,
    end - 1,
    peak + 20,
    33,
    base - 2,
    27,
    base - 1,
    22,
    base + 2,
    15,
    base,
    8,
    3,
  )
  plate(
    c,
    ocean,
    9,
    -6,
    17,
    peak + 13,
    29,
    peak + 5,
    end + 1,
    peak,
    end,
    peak + 10,
    36,
    peak + 17,
    37,
    peak + 19,
    32,
    base - 4,
    27,
    base - 3,
    23,
    base,
    17,
    base - 2,
  )
  plate(
    c,
    jade,
    11,
    -5,
    19,
    peak + 13,
    30,
    peak + 6,
    end,
    peak + 2,
    34,
    peak + 14,
    26,
    base - 5,
    21,
    base - 2,
  )
  plate(c, pearl, 13, -7, 20, peak + 11, 34, peak + 3, 25, peak + 11)
  plate(c, ice, 34, peak + 6, end, peak + 2, end - 1, peak + 10, end - 4, peak + 13)
  l(c, 12, 0, 28, spot, dark, 2)
  l(c, 15, 1, 24, spot + 3, pearl)
  l(c, 31, spot + 4, 28, base - 2, dark, 2)
  l(c, 32, spot + 7, 32, base - 4, ice)
  disk(c, 27, spot, 8, dark)
  disk(c, 27, spot, 6, tint)
  cut(c, 27, spot, 5, 6, slate)
  cut(c, 27, spot, 3, 4, rose)
  cut(c, 27, spot, 1, 3, dark)
  r(c, 24, spot - 4, 2, 2, white)
  for (let j = 0; j < 3; j++) r(c, 18 + 3 * j, base - 4 + (j === 1 ? 1 : 0), 2, 2, tint)
  // Fine feeler with a gilt bobbin on the end.
  const sway = R(3 * sin(t * 8))
  l(c, 3, -10, 11 + sway, -23, dark, 3)
  l(c, 11 + sway, -23, 16 + sway, -25, dark, 3)
  l(c, 4, -10, 12 + sway, -22, brass)
  l(c, 12 + sway, -22, 17 + sway, -24, cream)
  pin(c, 17 + sway, -24, gold)
}
function moth(c, e, t, h) {
  const f = sin(t * (e.phase ? 15 : 10)),
    s = h.live ? 1 : h.wind || 0
  const hit = e.flash > 0,
    light = hit ? white : pearl,
    edge = e.phase ? rose : jade
  for (const side of sides) {
    c.save()
    c.scale(side, 1)
    wing(c, t, e.phase ? 1 : s, f)
    c.restore()
  }
  // Segmented abdomen, spool hub, and a scissor on either side.
  cut(c, 0, 12, 11, 16, dark)
  for (let j = 0; j < 4; j++) {
    const w = 8 - j * 2,
      y = 11 + j * 4
    r(c, -w, y, w * 2, 3, j % 2 ? ocean : edge)
    r(c, -w + 1, y, 2, 2, cream)
  }
  for (const side of sides) {
    const reach = R(5 + 10 * s + (h.live ? 0 : sin(t * 8) * 1.6))
    c.save()
    c.scale(side, 1)
    l(c, 11, 4, 19, 10, dark, 6)
    l(c, 12, 5, 20, 11, steel, 3)
    disk(c, 16, 10, 6, dark)
    disk(c, 16, 10, 4, rose)
    disk(c, 16, 10, 2, dark)
    plate(c, dark, 16, 11, 21, 9, 18, 16, reach + 8, 25, reach + 1, 23, 13, 16)
    plate(c, ice, 18, 12, 17, 16, reach + 6, 23, reach + 2, 21, 15, 16)
    l(c, 16, 16, reach + 5, 22, white)
    pin(c, 16, 13, gold)
    c.restore()
  }
  // A silk ruff frames the narrow eye slit.
  plate(
    c,
    dark,
    -15,
    -4,
    -9,
    -13,
    -4,
    -13,
    0,
    -18,
    4,
    -13,
    11,
    -13,
    16,
    -6,
    14,
    2,
    18,
    7,
    11,
    7,
    12,
    13,
    6,
    11,
    0,
    17,
    -5,
    12,
    -11,
    14,
    -11,
    8,
    -17,
    7,
    -14,
    2,
  )
  plate(
    c,
    light,
    -13,
    -4,
    -9,
    -11,
    -3,
    -11,
    0,
    -15,
    4,
    -11,
    10,
    -11,
    14,
    -5,
    12,
    1,
    15,
    5,
    9,
    5,
    10,
    11,
    5,
    9,
    0,
    14,
    -4,
    9,
    -9,
    11,
    -9,
    6,
    -14,
    5,
    -11,
    1,
  )
  plate(c, jade, -10, 1, -7, 7, -4, 5, 0, 11, 4, 6, 8, 8, 10, 0)
  plate(c, dark, -12, -6, -7, -10, 7, -10, 12, -6, 11, 1, 5, 4, 0, 3, -5, 5, -11, 2)
  plate(c, slate, -10, -6, -5, -9, 7, -8, 10, -5, 8, -3, 0, -1)
  for (const d of sides) {
    const x = d * 6 + e.face
    disk(c, x, -2, 4, dark)
    disk(c, x, -2, 3, h.live ? white : e.phase ? rose : gold)
    r(c, x + e.face - 1, -4, 2, 5, dark)
    r(c, x - 2, -4, 2, 1, white)
  }
  cut(c, 0, 4, 3, 4, dark)
  cut(c, 0, 4, 1, 2, brass)
  l(c, -3, -10, 0, -12, white)
  l(c, 0, -12, 5, -9, ice)
}

// A clapper on a long iron shank. When the bell rings the shell lifts
// and the clapper swings wide, exposing the hot teeth under the rim.
function bell(c, e, t, h) {
  const s = h.live ? 1 : h.wind || 0
  const hot = e.phase ? flame : brass,
    lit = e.flash > 0 ? white : gold
  const sway = R(sin(t * 9) * (3 + s * 9))
  const rise = R(-5 * s)
  l(c, -2, 6, sway - 2, 25, dark, 6)
  l(c, 0, 7, sway, 25, steel, 2)
  disk(c, sway, 25, 7, dark)
  disk(c, sway, 25, 5, hot)
  disk(c, sway + 1, 26, 4, bronze)
  r(c, sway - 3, 22, 3, 3, lemon)
  for (const side of sides) {
    c.save()
    c.scale(side, 1)
    const x = R(30 + 5 * s),
      y = R(1 + 8 * sin(t * 5 + side))
    // Floating striker hammers kick back on every toll.
    l(c, 12, -12, x - 4, y - 9, dark, 5)
    l(c, 15, -11, x - 3, y - 8, bronze, 3)
    l(c, x - 4, y - 8, x - 1, y + 3, dark, 5)
    l(c, x - 3, y - 6, x, y + 4, steel, 2)
    pin(c, x - 2, y - 7, hot)
    r(c, x - 7, y, 14, 11, dark)
    r(c, x - 5, y + 1, 10, 8, rust)
    r(c, x - 4, y + 1, 9, 4, bronze)
    r(c, x - 4, y + 1, 6, 1, brass)
    for (let i = -7; i <= 4; i += 11) {
      r(c, x + i - 1, y - 2, 5, 15, dark)
      r(c, x + i, y, 3, 11, hot)
      r(c, x + i, y, 2, 4, cream)
    }
    c.restore()
  }
  c.save()
  c.translate(0, rise)
  disk(c, 0, -22, 9, dark)
  disk(c, 0, -22, 7, bronze)
  disk(c, 0, -22, 4, dark)
  l(c, -5, -26, -2, -28, cream)
  // Mail slots and the flared skirt sit under a brass dome.
  plate(
    c,
    dark,
    -27,
    19,
    -26,
    10,
    -21,
    5,
    -19,
    -8,
    -17,
    -14,
    -13,
    -17,
    -7,
    -19,
    -6,
    -23,
    6,
    -23,
    7,
    -19,
    14,
    -17,
    18,
    -13,
    20,
    -7,
    22,
    6,
    27,
    11,
    28,
    20,
    15,
    22,
    -14,
    22,
  )
  plate(
    c,
    rust,
    -24,
    15,
    -19,
    5,
    -17,
    -9,
    -13,
    -15,
    -6,
    -18,
    7,
    -18,
    15,
    -14,
    18,
    -8,
    19,
    5,
    25,
    14,
  )
  plate(c, bronze, -22, 11, -18, 3, -16, -9, -10, -15, -6, -16, 7, -16, 12, -12, 13, 2, 15, 11)
  plate(c, lit, -16, -4, -14, -11, -9, -15, -4, -15, -8, -7, -9, 7, -17, 10)
  l(c, -14, -6, -12, -11, white, 2)
  l(c, -11, -12, -8, -14, lemon)
  l(c, 10, -14, 15, -9, brass)
  l(c, 16, -8, 17, 1, hot)
  r(c, -7, -21, 15, 4, bronze)
  r(c, -6, -21, 6, 3, lit)
  r(c, -5, -21, 3, 2, white)
  for (const d of sides) {
    pin(c, d * 17, -2, hot)
    if (e.phase) {
      l(c, d * 11, -14, d * 7, -10, rust, 3)
      l(c, d * 11, -14, d * 7, -10, flame)
      l(c, d * 7, -10, d * 11, -6, lemon)
      l(c, d * 14, 5, d * 9, 11, flame, 2)
    }
  }
  // Floodlight aperture, stenciled frown and grill.
  plate(c, dark, -16, -7, -10, -10, 10, -10, 16, -7, 14, 2, 8, 6, -7, 6, -14, 2)
  plate(c, wine, -13, -6, -7, -8, 8, -8, 13, -5, 11, 0, 5, 2, -6, 3, -12, 0)
  const look = e.face * 3
  disk(c, look, -2, 9, dark)
  disk(c, look, -2, 7, hot)
  disk(c, look, -2, 6, red)
  disk(c, look, -2, 5, cream)
  disk(c, look + e.face, -2, 3, dark)
  r(c, look + 1, -5, 2, 2, white)
  if (s > 0.25) ring(c, look, -2, 6, h.live ? white : flame)
  for (let j = 0; j < 7; j++) {
    const x = -13 + j * 4,
      y = 8 + (j === 0 || j === 6 ? -1 : 0)
    r(c, x, y, 3, 4, dark)
    r(c, x, y + 1, 2, 2, hot)
  }
  r(c, -25, 12, 51, 8, dark)
  r(c, -25, 13, 51, 5, bronze)
  r(c, -23, 13, 47, 2, lit)
  r(c, -17, 13, 14, 2, lemon)
  r(c, -14, 13, 7, 1, white)
  for (let k = -2; k <= 2; k++) {
    const x = k * 9,
      y = 19
    cut(c, x, 16, 2, 2, rust)
    cut(c, x - 1, 15, 1, 1, cream)
    if (k === 0) continue
    const lower = e.phase ? 26 : 24
    plate(c, dark, x - 4, y, x + 4, y, x, lower + 2)
    plate(c, hot, x - 2, y, x + 2, y, x, lower)
  }
  c.restore()
}

// King Midas carries the two faces of a coin in enormous stamped gloves.
function gauntlet(c, x, y, raised, lit) {
  r(c, x - 5, y - 10, 13, 23, dark)
  r(c, x - 5, y - 8, 11, 19, rust)
  r(c, x - 7, y - 6, 17, 15, dark)
  for (let j = -1; j <= 1; j++) {
    const Y = y + 5 * j - 2
    r(c, x + 4, Y, 7, 6, dark)
    r(c, x + 6, Y + 1, 4, 4, bronze)
    r(c, x + 7, Y + 1, 3, 2, brass)
  }
  r(c, x - 4, y + 7, 12, 7, dark)
  r(c, x - 2, y + 9, 8, 3, plum)
  disk(c, x, y, 9, dark)
  disk(c, x, y, 7, bronze)
  disk(c, x - 1, y - 1, 6, lit)
  disk(c, x, y, 5, rust)
  disk(c, x, y, 4, raised ? lemon : gold)
  cut(c, x, y, 2, 4, bronze)
  l(c, x - 6, y - 3, x - 3, y - 6, white)
  r(c, x - 9, y + 1, 5, 7, dark)
  r(c, x - 8, y + 2, 3, 4, lit)
}
function king(c, e, t, h) {
  const s = h.live ? 1 : h.wind || 0
  const lit = e.flash > 0 ? white : brass
  const amethyst = e.phase ? rose : plum
  for (const side of sides) {
    c.save()
    c.scale(side, 1)
    const flutter = 3 * sin(t * 7 + side)
    plate(c, dark, 7, 1, 20, -4, 23, 7, 23 + flutter, 24, 14 + flutter, 21, 9, 30, 4, 25)
    plate(c, wine, 8, 3, 18, -1, 21 + flutter, 21, 15 + flutter, 17, 10, 26, 5, 23)
    plate(c, rose, 18, 3, 19 + flutter, 15, 15, 12)
    l(c, 11, 23, 15 + flutter, 17, gold, 2)
    l(c, 15 + flutter, 17, 20 + flutter, 20, gold, 2)
    c.restore()
  }
  plate(c, dark, -24, -4, -14, -18, 14, -18, 24, -4, 21, 6, 0, 30, -22, 6)
  plate(c, grape, -22, -4, -13, -16, 13, -16, 22, -4, 19, 5, 0, 27, -20, 5)
  plate(c, amethyst, -20, -5, -13, -15, 12, -13, 20, -5, 5, 5, -8, 14, -20, 3)
  plate(c, lilac, -21, -5, -13, -15, -11, -6)
  plate(c, grape, -21, -4, -12, -5, -5, 20)
  plate(c, amethyst, 11, -5, 21, -5, 16, 7, 4, 20)
  plate(c, lilac, 12, -4, 20, -4, 12, 1)
  l(c, -20, -6, -14, -13, white)
  l(c, 15, -12, 20, -5, lilac, 2)
  // Golden points with a single prismatic jewel.
  plate(c, dark, -16, -10, -20, -26, -8, -22, -8, -19, 0, -32, 8, -19, 18, -26, 16, -10)
  plate(c, bronze, -14, -12, -17, -23, -8, -16, 0, -29, 8, -16, 16, -22, 14, -12)
  plate(c, lit, -13, -13, -16, -21, -9, -15, 0, -28, 6, -15, 14, -19, 12, -13)
  cut(c, 0, -20, 5, 7, rust)
  cut(c, 0, -20, 3, 5, e.phase ? mint : rose)
  r(c, -1, -24, 2, 4, cream)
  r(c, -16, -14, 33, 5, dark)
  r(c, -15, -13, 31, 3, lit)
  r(c, -14, -13, 10, 1, white)
  r(c, 8, -12, 6, 2, bronze)
  for (let j = -1; j <= 1; j++) r(c, j * 9 - 1, -12, 3, 2, rust)
  // Faceted mask and braided white whiskers.
  plate(c, dark, -14, -8, 0, -5, 14, -8, 11, 3, 1, 8, -11, 3)
  for (const d of sides) {
    c.save()
    c.scale(d, 1)
    plate(c, cream, 2, -2, 12, -5, 10, 0, 3, 2)
    r(c, 6 + d * e.face, -3, 2, 4, dark)
    plate(c, dark, 0, 1, 7, 3, 13, 7, 18, 4, 15, 11, 5, 14, -1, 8)
    plate(c, ice, 2, 4, 9, 6, 13, 10, 15, 7, 13, 11, 6, 12, 1, 9)
    plate(c, cream, 1, 3, 6, 4, 13, 8, 17, 6, 14, 10, 10, 10, 1, 7)
    l(c, 5, 11, 2, 19, lilac, 2)
    c.restore()
  }
  cut(c, 0, 5, 4, 5, rust)
  cut(c, 0, 4, 3, 4, gold)
  r(c, -2, 3, 2, 3, cream)
  l(c, 0, 16, 0, 23, amethyst)
  for (const side of sides) {
    c.save()
    c.scale(side, 1)
    // Reach down for loose gold. Snap both fists back when it's stolen.
    const prize = h.phrase?.signature === 'mint' ? h.phrase : null
    const reaching = prize && !h.live && (prize.x - e.x) * side >= 0
    const reach = reaching ? 6 + 9 * s : 0
    const recoil = prize?.returned ? 12 * sin(h.progress * PI) : 0
    const x = R(27 + 3 * s + 2 * sin(t * 4 + side) + reach * 0.45 - recoil * 0.35)
    const y = R(4 + 4 * sin(t * 5 + side) - 13 * s + 6 * (h.live ? 1 : 0) + 2 * reach - recoil)
    gauntlet(c, x, y, h.live, lit)
    if ((t + side * 0.22 + 1) % 2 < 0.28 || e.phase) star(c, x + 5, y - 8, 3)
    c.restore()
  }
}

export function drawGuardian(c, g, e, t) {
  const h = g.guardian
  if (!h) return
  c.save()
  c.translate(R(e.x), R(e.y))
  if (e.hp <= 0) c.globalAlpha *= clamp(g.finish, 0, 0.65)
  if (e.guardian === 'loom') moth(c, e, t, h)
  if (e.guardian === 'bells') bell(c, e, t, h)
  if (e.guardian === 'mint') king(c, e, t, h)
  const winding = e.mode === 'wind' && !h.phrase && !h.braced && !e.kickHeat && h.wind > 0.28
  if (e.hp > 0 && (winding || h.counter)) {
    // Retract the two brass shutters to expose the catch below the face.
    const eligible = p => h.counter && p?.hp && p.target === e.uid &&
      p.springs && p.dashCD < 0.075 && !p.kickHeld
    const duo = g.players?.length === 2
    let ready = false
    const open = clamp(min(h.wind - 0.28, 1 - h.wind) / 0.21, 0, 1)
    for (const side of sides) {
      const x = side * R(h.counter ? 11 + 7 * open : 4 + 14 * open)
      // Reuse the two shutters for the two seats. A teammate across the
      // car or out of springs shouldn't see their own side light up.
      const p = g.players?.[duo && side > 0 ? 1 : 0]
      const lit = eligible(p)
      ready ||= lit
      r(c, x - 3, 8, 7, 16, dark)
      r(c, x - 2, 10, 5, 12, brass)
      r(c, x - 2 - side, 11, 4, 10, lit ? (duo ? seat(p) : mint) : rust)
      r(c, x - 2 - side, 12, 4, 2, white)
    }
    if (h.counter) kickStamp(c, 0, 16, t, ready)
  } else if (e.hp > 0 && h.live && h.zones?.some((z) => z.type === 'rail')) {
    ring(c, -1, -1, 23, dark, 4)
    ring(c, 0, 0, 23, red, 2)
  } else if (e.hp > 0 && h.banked > 0) {
    for (let i = 0; i < 5; i++) {
      const u = t * 2 + i * PI * 0.4
      l(c, 28 * cos(u), 28 * sin(u), 28 * cos(u + 0.3), 28 * sin(u + 0.3), dark, 3)
      l(c, 28 * cos(u) + 1, 28 * sin(u) + 1, 28 * cos(u + 0.3) + 1, 28 * sin(u + 0.3) + 1, brass)
    }
  }
  c.restore()
}
// A winding thread and a wide dash use different marks. During a
// dash only the moving hub hits. A live thread cuts across its full length.
function thread(c, z, h, t) {
  const rail = z.type === 'rail'
  const half = rail ? z.r : 11
  const length = Math.hypot(z.X - z.x, z.Y - z.y) || 1
  const u = (z.X - z.x) / length,
    v = (z.Y - z.y) / length
  const w = -v * half,
    d = u * half
  const live = h.live && !rail
  const offset = h.live && rail ? length * h.progress : 0
  const hot = live ? cream : h.wind > 0.72 ? flame : gold
  const travel = length * (1 - h.wind) * 0.48
  if (!h.live || !rail)
    plate(
      c,
      live ? '#ff3d3e75' : '#ff524339',
      z.x - w,
      z.y - d,
      z.x + w,
      z.y + d,
      z.X + w,
      z.Y + d,
      z.X - w,
      z.Y - d,
    )
  for (const sign of sides) {
    const x = z.x + w * sign,
      y = z.y + d * sign
    for (let i = offset; i < length; i += 15) {
      const n = min(i + 8, length)
      // The shuttles pull the seam taut behind them. Let the existing
      // edge dashes carry that motion past crossing wires and the moth.
      const taut = !rail && (live || Math.abs((i + n - length) / 2) >= travel)
      const width = taut ? 2 : 1
      l(c, x + u * i - 1, y + v * i - 1, x + u * n - 1, y + v * n - 1, dark, width + 2)
      l(c, x + u * i, y + v * i, x + u * n, y + v * n, taut && !live ? red : hot, width)
    }
  }
  if (rail) {
    // The hub can hit one radius beyond the center of its last stop.
    // Carry the edges around that cap, even when the slam ends above
    // the deck and a pilot's feet are below the rectangular track.
    const end = []
    for (const [rise, across] of railCap) {
      const forward = half * rise
      end.push(z.X + w * across + u * forward, z.Y + d * across + v * forward)
    }
    if (!h.live) plate(c, '#ff524339', ...end)
    for (let j = 2; j < end.length; j += 2)
      l(c, end[j - 2] - 1, end[j - 1] - 1, end[j] - 1, end[j + 1] - 1, dark, 4)
    for (let j = 2; j < end.length; j += 2)
      l(c, end[j - 2], end[j - 1], end[j], end[j + 1], h.live ? cream : hot, 2)
    for (let j = offset + ((t * 63) % 41); j < length; j += 41) {
      const x = z.x + j * u,
        y = z.y + j * v
      for (const sign of sides) {
        const X = x - 6 * u + 0.29 * w * sign,
          Y = y - 6 * v + 0.29 * d * sign
        l(c, x - 1, y - 1, X - 1, Y - 1, dark, 4)
        l(c, x, y, X, Y, hot, 2)
      }
    }
    return
  }
  l(c, z.x - 1, z.y - 1, z.X - 1, z.Y - 1, dark, 4)
  l(c, z.x, z.y, z.X, z.Y, live ? red : rose, 2)
  if (live) l(c, z.x, z.y, z.X, z.Y, white)
  // On an isolated low snip the stitches lift just before the shuttles
  // meet. Do not suggest jumping through an upper or crossing thread.
  const low = !live && !v && z.y >= 210 && h.zones.length === 1
  const lift = low ? clamp(1 - (1 - h.wind) * (h.delay || 1.65) / 0.58, 0, 1) : 0
  for (let j = 6; j < length - 5; j += 19) {
    const x = z.x + u * j,
      y = z.y + v * j
    if (lift && (j - 6) % 57 === 19) {
      const tip = y - 8 - R(9 * lift)
      for (const side of sides) l(c, x - 1, tip - 1, x + 5 * side - 1, tip + 4, dark, 4)
      for (const side of sides) l(c, x, tip, x + 5 * side, tip + 5, mint, 2)
      continue
    }
    l(c, x - 3 * v, y + 3 * u, x + 3 * v, y - 3 * u, dark, 2)
    l(c, x - 2 * v, y + 2 * u, x + 2 * v, y - 2 * u, cream)
  }
  // Two shuttles spool out to meet at the strike frame.
  if (!live)
    for (const side of sides) {
      const j = length / 2 + side * travel
      const x = z.x + u * j,
        y = z.y + v * j
      cut(c, x, y, 7, 7, dark)
      cut(c, x, y, 5, 5, hot)
      cut(c, x, y, 2, 2, dark)
    }
}

function arc(c, z, radius, hot, width, dash = false) {
  if (radius < 1) return
  const start = z.gap + z.arc,
    turn = 2 * (PI - z.arc)
  const n = ceil((turn * radius) / 8)
  let x = z.x + cos(start) * radius,
    y = z.y + sin(start) * radius
  for (let i = 1; i <= n; i++) {
    const a = start + (turn * i) / n
    const X = z.x + cos(a) * radius,
      Y = z.y + sin(a) * radius
    if ((!dash || i % 2) && x >= -12 && x <= 524 && y >= 17 && y <= 261) {
      l(c, x - width, y - width, X - width, Y - width, dark, width * 2 + 1)
      l(c, x, y, X, Y, hot, width)
    }
    x = X
    y = Y
  }
}
function toll(c, z, h) {
  // The gap is measured from the same centre and angles as the
  // collision test. Project it far enough to guide a pilot at the rail.
  const r = h.live ? z.r : 43 + h.wind * 19
  for (const side of sides) {
    const a = z.gap + z.arc * side
    const u = cos(a),
      v = sin(a)
    for (let j = max(29, r - 10); j < 550; j += 18) {
      const x = z.x + u * j,
        y = z.y + v * j
      if (x < 0 || x > 512 || y < 29 || y > 245) break
      l(c, x - 1, y - 1, x + u * 9 - 1, y + v * 9 - 1, dark, 4)
      l(c, x, y, x + u * 9, y + v * 9, mint, 2)
    }
  }
  const hot = h.live ? red : h.wind > 0.74 ? flame : gold
  for (const sign of sides) arc(c, z, r + sign * 10, hot, 1, !h.live)
  arc(c, z, r, h.live ? cream : hot, h.live ? 3 : 2)
  for (const side of sides) {
    const a = z.gap + z.arc * side
    const x = z.x + r * cos(a),
      y = z.y + r * sin(a)
    disk(c, x, y, 5, dark)
    star(c, x, y, 4, mint)
  }
}
// The press stamps these iron dies into the car. Keep the round gold
// silhouette for the piece of loose scrap the pilots can actually take.
function stampDie(c, x, y, rad) {
  const edge = R(rad * 0.65)
  for (let j = -rad; j <= rad; j++) {
    const w = rad - max(0, Math.abs(j) - edge)
    r(c, x - w, y + j, 2 * w + 1, 1, dark)
    if (Math.abs(j) <= rad - 2) r(c, x - w + 2, y + j, 2 * w - 3, 1, j < -edge ? rose : rust)
  }
  for (const side of sides) {
    r(c, x - edge, y + side * edge - 1, edge * 2 + 1, 3, red)
    for (const d of sides) r(c, x + d * edge - 1, y + side * edge - 1, 3, 3, steel)
  }
  disk(c, x, y, edge, dark)
  for (const d of sides) {
    const a = edge - 3
    l(c, x - a - 1, y + d * a - 1, x + a - 1, y - d * a - 1, red, 3)
    l(c, x - a, y + d * a, x + a, y - d * a, cream)
  }
}
function mine(c, z, h) {
  const radius = R(z.r)
  disk(c, z.x, z.y, radius, h.live ? '#ff352d83' : '#fd364936')
  if (h.live) {
    ring(c, z.x, z.y, radius, dark, 3)
    ring(c, z.x + 1, z.y + 1, radius, cream)
    for (let j = 0; j < 10; j++) {
      const a = (j * PI) / 5,
        d = (0.76 + 0.22 * h.progress) * radius
      l(c, z.x + 15 * cos(a), z.y + 15 * sin(a), z.x + d * cos(a), z.y + d * sin(a), flame, 2)
    }
    star(c, z.x, z.y, 15, lemon)
  } else {
    const n = 24
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * PI) / n - PI / 2
      const x = z.x + radius * cos(a),
        y = z.y + radius * sin(a)
      const X = z.x + radius * cos(a + 0.17),
        Y = z.y + radius * sin(a + 0.17)
      l(c, x - 1, y - 1, X - 1, Y - 1, dark, 4)
      l(c, x, y, X, Y, i / n <= h.wind ? red : gold, 2)
    }
    stampDie(c, z.x, z.y, 10 + R(4 * h.wind))
  }
}
function rain(c, z, h, t) {
  if (!h.live) r(c, z.x - z.r, 31, z.r * 2, 213, '#fd3a463a')
  // The king can cover a descending die. Keep the two edges visible
  // below it, and erase every section the die has already cleared.
  for (const d of sides) {
    const x = z.x + d * z.r
    for (let y = 33; y < 241; y += 16) {
      if (h.live && y <= z.y + z.r) continue
      r(c, x - 1, y, 3, 10, dark)
      r(c, x, y + 1, 1, 8, h.live ? red : h.wind > 0.68 ? flame : gold)
    }
    if (!h.live)
      for (let y = 54 + ((t * 47) % 48); y < 242; y += 48) {
        l(c, z.x - 1, y - 1, z.x + d * 5 - 1, y - 6, dark, 4)
        l(c, z.x, y, z.x + d * 5, y - 5, cream, 2)
      }
  }
  if (h.live)
    for (const d of [-4, 0, 4]) r(c, z.x + d - 1, z.y - 24, 3, 21, d ? red : lemon)
  // Draw the die back into the press to meet its true release
  // height instead of snapping up on the first live tick.
  const cock = clamp((h.wind - 0.78) / 0.22, 0, 1)
  stampDie(c, z.x, h.live ? z.y : 38 + (z.y - 38) * cock, z.r)
}
// During the answer to a boss move, leave the openings completely clear.
// The world-space marks do not follow the pilots as they move.
const center = (s, y) => s.x + (y - 160) * s.slope
function curtain(c, slots) {
  c.beginPath()
  c.rect(0, 30, 512, 215)
  for (const s of slots) {
    const a = center(s, s.top)
    const b = center(s, s.bottom)
    c.moveTo(a - s.half, s.top)
    c.lineTo(a + s.half, s.top)
    c.lineTo(b + s.half, s.bottom)
    c.lineTo(b - s.half, s.bottom)
    c.closePath()
  }
  c.clip('evenodd')
}

// The paired shuttles race along the warp and meet at the snap.
function weaveField(c, h, beat) {
  const slope = h.phrase.slots[0].slope
  for (let u = -60; u < 590; u += 49) {
    const x = (y) => u + (y - 160) * slope
    const gap = h.live ? h.progress * 13 : (1 - beat) * 105
    for (const side of sides) {
      const y = 137 + side * gap,
        end = 137 + side * 108
      l(c, x(end) - 1, end, x(y) - 1, y, h.live ? wine : '#6c1a4980', 3)
      l(c, x(end), end, x(y), y, h.live ? cream : rose)
      cut(c, x(y), y, 5, 8, dark)
      cut(c, x(y), y, 3, 6, h.live ? white : rose)
      cut(c, x(y), y, 1, 2, wine)
      if (h.live) l(c, x(y), y, x(end) + 48, end, '#ffadacba')
    }
    if (h.live) star(c, x(137), 137, 5, white)
  }
}

// Sound travels in from the ceiling and the deck. Each ripple resolves
// into an unbroken band when the bell lands.
function bellField(c, h, beat) {
  for (const side of sides) {
    const d = h.live ? h.progress * 16 : (1 - beat) * 87
    for (let i = 0; i < 5; i++) {
      const y = 137 + side * (d + 25 * i)
      if (y < 27 || y > 248) break
      const tint = h.live ? (i === 0 ? white : lemon) : i === 0 ? flame : '#ff876a9f'
      r(c, 0, y - 1, 512, 4, '#63203299')
      r(c, 0, y, 512, 2, tint)
      for (let x = 0; x < 512; x += 32) {
        const amp = 2 + R(5 * (1 + sin(x / 12 + beat * 8)) * 0.5)
        for (const k of [-1, 0, 1]) {
          const height = amp - (k ? 2 : 0)
          r(c, x + k * 4, y - height, 2, 2 * height + 2, tint)
        }
      }
    }
  }
}

function mintField(c, h, beat) {
  const y = 30 + R(h.live ? 188 + 10 * sin(h.progress * PI) : 14 * beat)
  for (let x = 0; x < 512; x += 64) {
    if (h.live) {
      r(c, x + 4, 30, 56, y - 30, '#8b283996')
      for (const a of [10, 49]) r(c, x + a, 30, 5, y - 30, '#ff845b9a')
    }
    r(c, x + 1, y, 62, 11, dark)
    r(c, x + 3, y, 58, 8, rust)
    r(c, x + 3, y + 7, 58, 2, flame)
    for (let i = 0; i < 5; i++) l(c, x + 7 + 11 * i, y + 1, x + 4 + 11 * i, y + 5, brass, 2)
    stampDie(c, x + 32, y + 7, 9)
    if (h.live) {
      r(c, x + 3, y + 10, 58, 2, white)
      star(c, x + 10, y + 12, 4, cream)
    } else {
      const v = y + 25 + R(beat * 31)
      for (let j = v; j < 244; j += 32) {
        l(c, x + 27, j, x + 32, j + 4, '#ff9254ce', 2)
        l(c, x + 32, j + 4, x + 37, j, '#ff9254ce', 2)
      }
    }
  }
}

// Each opening carries the pilot's number as well as the cab color.
function numeral(c, x, y, id, winged) {
  const tone = id ? gold : mint
  if (winged)
    for (const k of sides) {
      const x0 = x + 11 * k
      for (let j = 0; j < 3; j++) {
        const u = x0 + k * 5
        l(c, x0, y + 4 * j - 5, u + k * (5 - j * 2), y + 4 * j - 5, dark, 4)
        l(c, x0, y + 4 * j - 4, u + k * (5 - j * 2), y + 4 * j - 4, tone, 2)
      }
    }
  disk(c, x, y, 12, dark)
  disk(c, x, y, 10, tone)
  disk(c, x, y, 8, dark)
  if (id) {
    r(c, x - 4, y - 5, 9, 2, tone)
    r(c, x + 3, y - 4, 2, 4, tone)
    r(c, x - 4, y - 1, 9, 2, tone)
    r(c, x - 4, y, 2, 5, tone)
    r(c, x - 4, y + 4, 9, 2, tone)
  } else {
    r(c, x - 1, y - 5, 3, 10, tone)
    r(c, x - 3, y - 4, 2, 2, tone)
    r(c, x - 4, y + 4, 9, 2, tone)
  }
}
// A straight arrow follows a traveling space. An elbow under the arrow
// announces a return trip before the space even starts moving.
function travelSign(c, x, y, dir, turn, tone) {
  const line = (u, v, U, V, col, width) =>
    l(
      c,
      x + dir * u - Math.floor(width / 2),
      y + v - Math.floor(width / 2),
      x + dir * U - Math.floor(width / 2),
      y + V - Math.floor(width / 2),
      col,
      width,
    )
  const top = turn ? -5 : 0
  for (const [col, w] of [
    [dark, 6],
    [tone, 3],
  ]) {
    line(10, top, 30, top, col, w)
    line(25, top - 5, 30, top, col, w)
    line(25, top + 5, 30, top, col, w)
  }
  if (turn)
    for (const [col, w] of [
      [dark, 5],
      [white, 2],
    ]) {
      line(29, 4, 29, 7, col, w)
      line(29, 7, 15, 7, col, w)
      line(19, 3, 15, 7, col, w)
      line(19, 11, 15, 7, col, w)
    }
}

function terminal(c, s, id, tone, boss, h) {
  const low = s.top > 30,
    high = s.bottom < 244
  const back = s.returning && h.live && slideProgress(h) >= 0.5
  const dir = Math.sign(s.slide || 0) * (back ? -1 : 1)
  const margin = id === null ? 44 : dir ? 34 : 23
  let x,
    y,
    best = -Infinity
  // Check the entire horizontal run. This keeps the marker at one height
  // even when a slanted door sweeps past the boss and touches the screen edge.
  for (const v of [s.top + 20, s.top + 48, s.top + 82, 160, s.bottom - 32, s.bottom - 16]) {
    if (v < s.top + 13 || v > s.bottom - 13) continue
    const startX = (s.start ?? s.x) + (v - 160) * s.slope
    const endX = startX + (s.slide || 0)
    const room = min(startX, endX, 511 - startX, 511 - endX)
    if (room < margin - 5) continue
    const visible =
      !boss ||
      min(startX, endX) > boss.x + 66 ||
      max(startX, endX) < boss.x - 66 ||
      Math.abs(v - boss.y) > 48
    const clear = !h.phrase.slots.some(
      (slot) => Math.abs(slot.boltX - startX) < (v >= 76 ? 33 : 46),
    )
    const score = min(margin, room) + (visible ? 60 : 0) + (clear ? 32 : 0)
    if (score > best) {
      x = clamp(R(center(s, v)), margin, 511 - margin)
      y = v
      best = score
    }
  }
  if (!Number.isFinite(x)) return
  if (dir) {
    // The end of the rail stays put, even while its number moves.
    if (!h.duo && !back) {
      const end = R(center(s, y) + s.start + s.slide - s.x)
      for (let j = x + dir * 32; dir * (end - j) > 6; j += dir * 9) {
        r(c, j - 2, y - 1, 6, 3, dark)
        r(c, j - 1, y, 4, 1, tone)
      }
      if ((end - x) * dir > 37) {
        r(c, end - 2, y - 6, 5, 13, dark)
        r(c, end - 1, y - 4, 3, 9, tone)
      }
    }
    if (!s.returning) x -= dir * 8
    travelSign(c, x + (id === null ? 12 * dir : 0), y, dir, s.returning && !back, tone)
  }
  if (id === null) {
    numeral(c, x - 12, y, 0, false)
    numeral(c, x + 12, y, 1, false)
  } else numeral(c, x, y, id, !dir)
  if (h.phrase.rest && (!h.live || !slideProgress(h))) {
    // White pause bars turn gold as the detent counts down.
    const fill = h.live ? Math.min(1, h.age / h.phrase.rest) : 0
    const v = y < 72 ? y + 20 : y - 20
    r(c, x - 11, v - 8, 23, 16, dark)
    for (const k of [-5, 2]) r(c, x + k, v - 5, 4, 9, white)
    r(c, x - 9, v + 5, 19, 2, steel)
    r(c, x - 9, v + 5, R(fill * 19), 2, gold)
  }
  if (low || high) {
    const dir = low ? 1 : -1
    const v = low ? s.top - 9 : s.bottom + 9
    const u = clamp(R(center(s, v)), 12, 499)
    for (const side of sides) {
      l(c, u - 2, v + dir * 3 - 2, u + side * 8 - 2, v - dir * 3 - 2, dark, 6)
      l(c, u - 1, v + dir * 3 - 1, u + side * 8 - 1, v - dir * 3 - 1, tone, 3)
    }
  }
}

function opening(c, s, id, h, boss, occupied) {
  const col = id === null ? cream : id ? gold : mint
  const a = center(s, s.top),
    b = center(s, s.bottom)
  for (const k of sides) {
    const x = a + s.half * k,
      v = b + s.half * k
    l(c, x - 2, s.top, v - 2, s.bottom, dark, 5)
    l(c, x - 1, s.top, v - 1, s.bottom, col, 3)
    if (h.live) l(c, x, s.top, v, s.bottom, white)
    for (const y of [s.top, s.bottom]) {
      const x0 = center(s, y) + s.half * k
      const x1 = x0 - k * 13
      l(c, x0 - 2, y - 2, x1 - 2, y - 2, dark, 5)
      l(c, x0 - 1, y - 1, x1 - 1, y - 1, col, 3)
    }
  }
  if (s.top > 30 || s.bottom < 244) {
    const y = s.top > 30 ? s.top : s.bottom
    r(c, center(s, y) - s.half, y - 2, s.half * 2, 5, dark)
    r(c, center(s, y) - s.half, y - 1, s.half * 2, 3, col)
    if (h.live) r(c, center(s, y) - s.half, y, s.half * 2, 1, white)
  }
  // Light the existing bracket tips. A dark notch keeps the change
  // visible even on the cream rails of a shared opening.
  if (occupied)
    for (const y of [s.top, s.bottom])
      for (const k of sides) {
        const x = center(s, y) + (s.half - 10) * k
        r(c, x + k * 4, y - 1, 1, 3, dark)
        r(c, x - 3, y - 1, 7, 3, white)
      }
  terminal(c, s, id, col, boss, h)
}
function boltWarning(c, h, s) {
  if (h.live || !(h.age < s.boltTime) || !Number.isFinite(s.boltX)) return
  const x = R(s.boltX)
  const tint = h.age + 0.12 >= s.boltTime ? cream : gold
  for (let y = 68; y < 241; y += 16) {
    r(c, x - 1, y - 1, 4, 8, '#17132cd9')
    r(c, x, y, 2, 6, tint)
  }
  if (s.boltY) {
    // The crosshair sits on the remembered line, never the actual pilot.
    const y = s.boltY
    for (const k of sides)
      for (const j of sides) {
        const u = x + k * 10,
          v = y + j * 9
        l(c, u - 2, v - 2, u - 2 - k * 5, v - 2, dark, 5)
        l(c, u - 2, v - 2, u - 2, v - 2 - j * 4, dark, 5)
        l(c, u - 1, v - 1, u - 1 - k * 5, v - 1, tint, 3)
        l(c, u - 1, v - 1, u - 1, v - 1 - j * 4, tint, 3)
      }
    disk(c, x, y, 5, dark)
    disk(c, x, y, 3, red)
    r(c, x - 1, y - 1, 3, 3, white)
  }
  const count = s.bolts > 1 ? 2 : 1
  for (let j = 0; j < count; j++) {
    const y = 56 + 7 * j
    for (const side of sides) {
      l(c, x - 2, y - 1, x - 2 + side * 7, y - 8, dark, 5)
      l(c, x - 1, y, x - 1 + side * 7, y - 7, tint, 3)
    }
  }
  disk(c, x, 41, 9, dark)
  disk(c, x, 41, 7, tint)
  disk(c, x, 41, 5, '#df1035')
  r(c, x - 1, 37, 3, 5, cream)
  r(c, x - 1, 43, 3, 2, cream)
}
function phraseField(c, g, h) {
  const { slots } = h.phrase
  c.save()
  curtain(c, slots)
  r(c, 0, 30, 512, 215, h.live ? '#ce21388a' : '#920c334f')
  const beat = h.live ? 1 : h.wind
  if (g.siding.id === 'loom') weaveField(c, h, beat)
  if (g.siding.id === 'bells') bellField(c, h, beat)
  if (g.siding.id === 'mint') mintField(c, h, beat)
  if (h.phrase.heavy) {
    for (const y of [33, 237]) {
      r(c, 0, y, 512, 6, dark)
      for (let x = 0; x < 520; x += 13) l(c, x, y + 1, x - 3, y + 2, h.live ? white : red, 3)
    }
  }
  c.restore()
  const alive = g.players.filter((p) => p.hp > 0)
  const boss = g.foes?.find((e) => e.guardian)
  for (const s of slots) boltWarning(c, h, s)
  for (const s of slots) {
    // A revived partner can use the single opening that was shown before the rescue.
    const id = alive.length === 1 ? alive[0].id : h.phrase.shared ? null : s.pilot
    const occupied = alive.some((p) => assignedOpening(g, p) === s && direction(s, p) === 'CLEAR')
    opening(c, s, id, h, boss, occupied)
  }
}
function silk(c, q, h, t) {
  if (q.pin == null) weave(c, q, h)
  else {
    for (let x = 0; x < 512; x += 4) {
      const edge = threadEdge(q, x)
      const top = q.low ? edge : 30
      const bottom = q.low ? 244 : edge
      r(c, x, top, 4, bottom - top, h.live ? '#ea3554a6' : '#d734603c')
      r(c, x, edge - 2, 4, 5, dark)
      r(c, x, edge - 1, 4, 3, h.live ? cream : h.wind > 0.69 ? flame : rose)
      if (x % 16 === 0)
        for (let j = top + 9; j < bottom; j += 14) {
          l(c, x, j, x + 5, j - 4, rose)
          l(c, x + 5, j - 4, x + 10, j, rose)
        }
    }
  }
  if (h.live) return
  knot(c, q, h, t)
}

function weave(c, q, h) {
  const { edge, low } = q
  const top = low ? edge : 30
  const bottom = low ? 244 : edge
  const color = h.live ? cream : h.wind > 0.69 ? flame : rose
  r(c, 0, top, 512, bottom - top, h.live ? '#ea3554a6' : '#d734603c')
  for (let a = top + 6; a < bottom; a += 13) {
    const u = h.live ? 0 : R(6 * (1 - h.wind))
    for (let j = -12; j < 512; j += 32) {
      const bend = (j % 64 === 20 ? 1 : -1) * u
      l(c, j, a, j + 16, a + bend, h.live ? red : wine)
      l(c, j + 16, a + bend, j + 32, a, color)
    }
  }
  // Keep the boundary above the moving stitches, just like a pinned edge.
  r(c, 0, edge - 2, 512, 5, dark)
  r(c, 0, edge - 1, 512, 3, color)
}
function knot(c, q, h, t) {
  const { x, y } = q
  // The winch on the lethal side and the loose line both lead to
  // the knot. The light outer rim is the real projectile contact radius.
  if (q.swing)
    for (let j = -Math.abs(q.swing); j <= Math.abs(q.swing); j += 6)
      r(c, x - 1, q.start + j, 3, 3, lilac)
  for (const d of sides) {
    const j = x + d * (16 + 52 * (1 - h.wind))
    const edge = threadEdge(q, j)
    l(c, j - 1, edge - 1, x - 1, y - 1, dark, 3)
    l(c, j, edge, x, y, lilac)
    pin(c, j, edge, rose)
  }
  disk(c, x, y, q.r + 1, dark)
  disk(c, x, y, q.r, grape)
  ring(c, x, y, q.r, mint)
  for (const d of sides) {
    cut(c, x + d * 6, y, 6, 8, dark)
    cut(c, x + d * 6, y, 5, 6, lilac)
    cut(c, x + d * 6, y, 2, 3, wine)
    l(c, x - d * 7, y - 5, x + d * 6, y + 5, rose, 2)
  }
  bullseye(c, x, y, true)
  const gap = 13 + R(2 * sin(t * 9))
  for (const side of sides) {
    r(c, x + side * gap - 2, y - 1, 5, 3, mint)
    r(c, x - 1, y + side * gap - 2, 3, 5, mint)
  }
}

function peal(c, q, h, crew, secondary = false) {
  const { dir, edge, low } = q
  const top = low ? edge : 30
  const bottom = low ? 244 : edge
  const y = R((top + bottom) / 2)
  const canKick = crew.some(p => p.hp && !p.kickHeld && p.springs && !p.dashCD && canRing(q, p))
  const wait = h.live ? 0 : h.delay - h.age
  const windup = !canKick && crew.some(p => p.hp && !p.kickHeld && p.springs &&
    p.dashCD <= 0.19 && windingRing(q, p, wait))
  const color = canKick ? mint : windup || h.live ? cream : gold
  if (!h.live && !secondary) {
    r(c, 0, top, 512, bottom - top, '#ea442b2c')
    // Sound waves point the way the bell will travel. The arrows are
    // stationary in world space, with charge flowing from the launch side.
    for (let i = 0; i < 512; i += 24) {
      const from = q.twin && i > 256 ? -dir : dir
      const x = dir > 0 ? i : 512 - i
      const tint = (q.twin ? min(i, 512-i) / 256 : i / 512) < h.wind ? flame : gold
      r(c, x - 7, edge - 1, 14, 3, dark)
      r(c, x - 6, edge, 12, 1, tint)
      for (const d of sides) l(c, x, y, x - from * 6, y + 6 * d, tint, 2)
    }
  }
  const x = h.live ? R(q.x) : dir > 0 ? 15 : 497
  if (q.twin) peal(c, q.twin, h, crew, true)
  if (h.live) {
    r(c, x - q.r, top, q.r * 2, bottom - top, '#fe615898')
    for (const d of sides) {
      r(c, x - 1 + d * q.r, top, 3, bottom - top, dark)
      r(c, x + d * q.r, top, 1, bottom - top, color)
    }
  }
  // The shell opens and the pale heel lifts before the mint snap.
  // Keep the boot on the launch lip while the leading edge enters.
  const lip = dir > 0 ? max(15, x) : min(497, x)
  const lift = windup ? 5 : 0
  for (const i of [0, 2]) {
    const cx = lip + (1 - i) * (13 + lift) * dir
    for (const d of sides) {
      l(c, cx - 2, y - 1, cx - dir * 6 - 2, y + 11 * d - 1, dark, 5)
      l(c, cx - 1, y, cx - dir * 6 - 1, y + 11 * d, i ? gold : color, 3)
    }
  }
  kickStamp(c, lip - lift * dir, y - lift, h.age, canKick, 1, windup ? cream : gold)
}

// The perimeter is fixed at the detonation point, even while the prize
// rolls along the deck. Only the prize and its contact radius travel.
function bullion(c, q, h, t, crew) {
  if (h.live) return mine(c, q, h)
  const { x, y } = q
  const cx = q.landing ?? (q.roll ? q.start + q.roll : x), cy = q.lift ? 223 : y
  const urgent = h.wind >= 0.5
  if (h.wind > 0.76) disk(c, cx, cy, q.r, '#ff423033')
  // Burn from the deck up to the crown of the blast on both sides.
  for (const d of sides) {
    for (let i = 0; i < 20; i++) {
      const a = i * PI / 20
      const X = cx + d * sin(a) * q.r, Y = cy + cos(a) * q.r
      if (Y > 252 || Y < 20) continue
      const U = cx + d * sin(a + 0.12) * q.r, V = cy + cos(a + 0.12) * q.r
      // A cold dotted fuse brackets the prize. The approaching sparks
      // turn red with at least half the warning time still available.
      const lit = (i - 8) / 12 < h.wind
      if (lit) {
        l(c, X - 1, Y - 1, U - 1, V - 1, dark, 4)
        l(c, X, Y, U, V, urgent ? red : lilac, 2)
        if ((i - 7) / 12 >= h.wind) star(c, U, V, 4, cream)
      } else {
        r(c, X - 2, Y - 2, 5, 5, dark)
        r(c, X - 1, Y - 1, 3, 3, lilac)
      }
    }
  }
  if (q.roll) {
    for (let u = h.wind + 0.1; u < 1; u += 0.1) {
      const dx = q.start + q.roll * u, dy = 223 - (q.lift || 0) * sin(PI * u)
      if (Math.hypot(x - dx, y - dy) > q.grab) disk(c, dx, dy, 2, mint)
    }
    r(c, cx - 7, cy + 17, 15, 2, gold)
  }

  // A larger version of the gleaming ore from the approach. Flecks
  // peel off towards a nearby pilot like the ordinary magnetic scrap.
  for (const p of crew) {
    if (!p.hp) continue
    const dx = p.x - x, dy = p.y - y
    const dist = Math.hypot(dx, dy)
    if (dist < q.grab || dist > 136) continue
    const u = (t * 2.4 + p.id * 0.5) % 1
    const pull = (q.grab - 4) / dist
    const f = pull + (1 - pull) * u * u
    const xx = x + dx * f, yy = y + dy * f - 9 * sin(PI * u)
    disk(c, xx, yy, 3, dark)
    disk(c, xx, yy, 2, gold)
    r(c, xx - 1, yy - 1, 2, 1, cream)
  }
  if (!q.roll) {
    // Three uneven stacks of minted coins fit inside the pickup circle.
    // Keep the outline unlike the round kick plates on the machines.
    for (const col of [0, -1, 1]) {
      const count = col === 0 ? 5 : col < 0 ? 2 : 3
      const X = x + col * 11
      const bottom = y + (col ? 13 : 7)
      for (let i = 0; i < count; i++) {
        const Y = bottom - 5 * i
        const left = X - 8 + ((i * 3 + col + 6) % 5) - 2
        r(c, left - 2, Y - 4, 21, 7, dark)
        r(c, left - 1, Y - 3, 19, 5, bronze)
        r(c, left, Y - 3, 17, 3, gold)
        r(c, left + 3, Y - 3, 4, 3, lemon)
        r(c, left + 13, Y - 3, 2, 3, rust)
        if (i === count - 1) {
          r(c, left + 1, Y - 6, 15, 4, dark)
          r(c, left, Y - 4, 17, 2, brass)
          r(c, left + 2, Y - 5, 13, 2, lemon)
        }
      }
    }
    star(c, x + 6, y - 16, 4 + R(2 * sin(t * 12)), white)
    star(c, x - 16, y + 4, 3 + R(sin(t * 12)), cream)
  } else {
    // A rolling or airborne coin travels alone, with the same glint as ore.
    const half = 6 + R(7 * Math.abs(sin(t * 7)))
    for (const outline of [true, false]) for (let j = -14; j <= 14; j++) {
      const w = R(half * Math.sqrt(1 - (j * j) / 196))
      if (outline) {
        r(c, x - w - 2, y + j - 1, w * 2 + 5, 3, dark)
        continue
      }
      r(c, x - w, y + j, w * 2 + 1, 1, j < -9 ? cream : j > 9 ? bronze : gold)
      if (Math.abs(j) < 10) r(c, x - w + 3, y + j, 2 * w - 5, 1, rust)
      if (Math.abs(j) < 8) r(c, x - w + 5, y + j, 2 * w - 9, 1, brass)
    }
    star(c, x + half - 3, y - 9, 4, white)
  }
}

function signatureField(c, g, h, t) {
  const q = h.phrase
  if (q.returned) {
    const col = q.signature === 'mint' ? gold : mint
    const u = max(0, h.progress - 0.18)
    const x = q.source.x + (q.x - q.source.x) * u / max(0.01, h.progress)
    const y = q.source.y + (q.y - q.source.y) * u / max(0.01, h.progress)
    l(c, x - 1, y - 1, q.x - 1, q.y - 1, dark, 4)
    l(c, x, y, q.x, q.y, col, 2)
    disk(c, q.x, q.y, 8, dark)
    disk(c, q.x, q.y, 6, col)
    star(c, q.x, q.y, 4, white)
  } else if (q.signature === 'loom') silk(c, q, h, t)
  else if (q.signature === 'bells') peal(c, q, h, g.players)
  else bullion(c, q, h, t, g.players)
}

export function guardianField(c, g, t) {
  const h = g.guardian
  if ((!h?.zones?.length && !h?.phrase) || g.finish) return
  c.save()
  c.beginPath()
  c.rect(0, 30, 512, 215)
  c.clip()
  if (h.phrase?.signature) signatureField(c, g, h, t)
  else if (h.phrase) phraseField(c, g, h)
  else
    for (const z of h.zones) {
      if (z.type === 'wire' || z.type === 'rail') thread(c, z, h, t)
      if (z.type === 'ring') toll(c, z, h)
      if (z.type === 'mine') mine(c, z, h)
      if (z.type === 'rain') rain(c, z, h, t)
    }
  c.restore()
}
