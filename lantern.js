import { hitPalette } from './hit-art.js'
import { insertCut } from './scanline.js'

// The Last Lantern. The head, jaw, pistons and fire are articulated around
// the iron heart. A hand-placed pixel grid keeps the curved smoke edges crisp.
const { round: R, sin, cos, sqrt, max, min, abs, PI } = Math
const W = 212,
  H = 152,
  left = 65,
  top = 77,
  tau = PI * 2
const palette = [
  '000000',
  '130f29',
  '231c3e',
  '35335a',
  '315b78',
  '438997',
  '85dbbf',
  'c9ffe6',
  '642943',
  'b64b3b',
  'ef783e',
  'ffb44c',
  'ffe37c',
  'fff8d8',
  '3d2159',
  '634481',
  '9473ba',
  '72bfce',
  'aefff0',
  'ffffff',
].map((hex, i) =>
  i ? parseInt('ff' + hex.slice(4) + hex.slice(2, 4) + hex.slice(0, 2), 16) >>> 0 : 0,
)
const [
  ,
  ink,
  night,
  iron,
  jade,
  glaze,
  mint,
  frost,
  rust,
  copper,
  orange,
  brass,
  gold,
  ivory,
  plum,
  haze,
  lilac,
  ice,
  aqua,
  white,
] = palette.map((_, i) => i)
const impact = hitPalette(palette, [plum, haze, lilac])
const pixels = new Uint8Array(W * H)
let board, brush, frame, rgba
function blit(c, hit) {
  if (!board) {
    board =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(W, H)
        : typeof document !== 'undefined'
          ? document.createElement('canvas')
          : new c.canvas.constructor(W, H)
    board.width = W
    board.height = H
    brush = board.getContext('2d')
    frame = brush.createImageData(W, H)
    rgba = new Uint32Array(frame.data.buffer)
  }
  const colors = impact(hit)
  for (let i = 0; i < pixels.length; i++) rgba[i] = colors[pixels[i]]
  brush.putImageData(frame, 0, 0)
  c.drawImage(board, -left, -top)
}
function box(x, y, w, h, col) {
  x = R(x) + left
  y = R(y) + top
  const a = max(0, x),
    b = min(W, x + R(w)),
    end = min(y + R(h), H)
  if (a >= b) return
  for (let j = max(0, y); j < end; j++) pixels.fill(col, j * W + a, j * W + b)
}
function dot(x, y, col) {
  x = R(x) + left
  y = R(y) + top
  if (x >= 0 && x < W && y >= 0 && y < H) pixels[y * W + x] = col
}
function line(x, y, u, v, col, w = 1) {
  const n = max(1, R(max(abs(u - x), abs(v - y))))
  for (let j = 0; j <= n; j++) {
    const a = x + ((u - x) * j) / n,
      b = y + ((v - y) * j) / n
    if (w === 1) dot(a, b, col)
    else box(a - w * 0.5, b - w * 0.5, w, w, col)
  }
}
function disk(x, y, n, col) {
  n = R(n)
  for (let j = -n; j <= n; j++) {
    const w = R(sqrt(n * n - j * j))
    box(x - w, y + j, w * 2 + 1, 1, col)
  }
}
function shape(col, ...points) {
  const hits = []
  let low = H,
    high = -H
  for (let j = 1; j < points.length; j += 2) {
    low = min(low, points[j])
    high = max(high, points[j])
  }
  for (let v = low; v < high; v++) {
    let count = 0
    for (let j = 0, k = points.length - 2; j < points.length; k = j, j += 2) {
      const x = points[j],
        y = points[j + 1],
        u = points[k],
        s = points[k + 1]
      if (y > v !== s > v) insertCut(hits, count++, R(x + ((u - x) * (v - y)) / (s - y)))
    }
    for (let i = 0; i + 1 < count; i += 2) box(hits[i], v, hits[i + 1] - hits[i] + 1, 1, col)
  }
}
function star(x, y, n, col) {
  box(x - n, y, 2 * n + 1, 1, col)
  box(x, y - n, 1, 2 * n + 1, col)
  if (n > 4) box(x - 1, y - 1, 3, 3, col)
}
function plume(x, y, len, lift, w, t, back, body, shine, crest) {
  for (let j = 0; j < len; j++) {
    const z = j / len,
      a = sin(z * 10 - t),
      b = sin(z * 19 - 2 * t)
    const h = y + lift * z * (2 - z) + a * (2 + z * 6) + 2 * z * b
    const size = (w + w * 0.17 * a + w * 0.08 * b) * (1 - z) ** 0.72
    box(x + j, h - size, 1, 1 + size * 2, back)
    box(x + j, h - size * 0.82, 1, size * 1.48, body)
    box(x + j, h - size * 0.71, 1, size * 0.45, shine)
    if (j < len * 0.61 || b > 0.13) box(x + j, h - size * 0.77, 1, max(1, size * 0.14), crest)
    if (z < 0.76) box(x + j, h + size * 0.37, 1, max(1, size * 0.17), shine)
    if (z > 0.45 && a > 0) dot(x + j, h - size - 2, shine)
  }
}
function smoke(t, phase, charge, dash) {
  const v = t * (dash ? 11 : 4),
    tail = dash ? 21 : 0
  const shade = phase === 2 ? copper : haze,
    light = phase === 2 ? brass : lilac
  // The stack vents and the exhaust curl in opposite directions.
  plume(5, -32, 75 + tail, -22, 9, v, plum, shade, light, phase === 2 ? ivory : frost)
  plume(10, -27, 55 + tail, -13, 5, v + 2.7, night, jade, glaze, mint)
  plume(22, 8, 92 + tail, 7, 18, v + 0.2, plum, shade, light, phase === 2 ? ivory : frost)
  plume(19, 5, 77 + tail, -27, 11, v + 0.7, night, jade, glaze, mint)
  plume(3, 25, 76 + tail, 13, 8, v + 3.8, night, jade, glaze, mint)
  // Loose curls separate from the wake and shrink toward the back.
  for (let i = 0; i < 5; i++) {
    const u = (i * 0.21 + v * 0.055) % 1
    const x = 36 + u * 74,
      y = (i % 3 === 1 ? -1 : 1) * (u * 20 + 11) + sin(i * 11 - u * 6) * 4
    const n = R((1 - u) * 5) + 1
    disk(x, y, n + 1, i % 2 ? night : plum)
    disk(x, y, n, i % 2 ? jade : shade)
    for (let j = 0; j < 16; j++) {
      const a = j * 0.32 - u * 9
      dot(x + cos(a) * n * (j / 16), y + sin(a) * n * (j / 16), i % 2 ? mint : light)
    }
  }
  for (let i = 0; i < 22; i++) {
    const z = (i * 19 + v * 16) % 81
    const x = 32 + z,
      y = ((i * 71) % 97) - 47 + sin(v * 0.5 + i) * 4
    if (i % 5) box(x, y, z < 45 ? 3 : 1, 1, i % 2 ? mint : light)
    else star(x, y, 1 + R((1 + sin(v + i)) * 0.5), charge ? gold : frost)
  }
}
function wheel(x, y, n, t) {
  disk(x, y, n + 1, ink)
  disk(x, y, n, jade)
  disk(x, y, n - 1, ink)
  disk(x, y, n - 3, iron)
  for (let k = 0; k < 6; k++) {
    const a = t * 3.5 + (k * tau) / 6
    line(x, y, x + cos(a) * (n - 2), y + sin(a) * (n - 2), glaze, 2)
  }
  disk(x, y, n - 6, ink)
}
function runningGear(t) {
  box(-21, 13, 62, 11, ink)
  box(-18, 15, 56, 4, copper)
  for (const x of [-11, 8, 27]) wheel(x, 24, 9, t)
  const dx = R(cos(t * 3.5) * 3),
    dy = R(sin(t * 3.5) * 3)
  box(-14 + dx, 22 + dy, 45, 5, ink)
  box(-12 + dx, 23 + dy, 41, 2, copper)
  box(-12 + dx, 23 + dy, 41, 1, brass)
  for (const x of [-11, 8, 27]) {
    disk(x + dx, 24 + dy, 3, ink)
    disk(x + dx, 24 + dy, 2, orange)
    dot(x + dx, 23 + dy, gold)
  }
}
function shell(t, phase) {
  // Chimney, rain guard and bronze pressure bands.
  shape(ink, -8, -39, 18, -39, 12, -29, 12, -13, -2, -13, -2, -29)
  shape(jade, -5, -37, 15, -37, 10, -30, 10, -14, 0, -14, 0, -30)
  shape(iron, 4, -36, 14, -36, 9, -30, 9, -17, 4, -17)
  box(1, -34, 2, 13, mint)
  for (const y of [-40, -36, -28]) {
    const w = y === -28 ? 16 : 28
    box(6 - w / 2, y, w, 4, ink)
    box(8 - w / 2, y + 1, w - 4, 2, copper)
    box(8 - w / 2, y + 1, w - 5, 1, brass)
  }
  box(-7, -39, 23, 1, phase === 2 ? ivory : mint)
  // The trailing cab has a sloped feudal roof and latticed fire windows.
  box(18, -24, 23, 40, ink)
  box(22, -22, 17, 19, iron)
  box(25, -21, 12, 13, ink)
  for (let i = 0; i < 3; i++) {
    const u = 26 + i * 4
    box(u, -20, 3, 10, copper)
    box(u, -20, 3, 8, brass)
    box(u, -20, 2, 5, gold)
    box(u, -20, 1, 3, ivory)
  }
  box(23, -17, 15, 1, ink)
  box(23, -13, 15, 1, ink)
  shape(ink, 13, -20, 19, -31, 30, -31, 36, -28, 47, -30, 43, -23, 36, -21)
  shape(jade, 16, -23, 20, -29, 29, -29, 36, -26, 44, -27, 40, -24, 31, -23)
  line(19, -28, 29, -28, mint)
  line(30, -28, 35, -26, mint)
  line(36, -26, 43, -27, mint)
  box(37, -8, 6, 22, copper)
  box(39, -7, 2, 19, brass)
  for (let j = 0; j < 4; j++) box(32, -5 + j * 5, 11, 2, ink)
  box(35, 14, 10, 4, ink)
  box(36, 15, 7, 1, brass)
  runningGear(t)
}
function heart(t, phase, charge, shield, hp) {
  const x = 14,
    y = 0,
    a = t * (phase === 2 ? 2 : 1)
  disk(x, y, 23, ink)
  disk(x, y, 21, jade)
  disk(x, y, 20, iron)
  for (let i = 0; i < 16; i++) {
    const ang = (i * tau) / 16
    const dx = cos(ang),
      dy = sin(ang)
    line(x + dx * 19, y + dy * 19, x + dx * 20, y + dy * 20, ink, 3)
    dot(x + dx * 20, y + dy * 20, i < 16 * hp ? mint : glaze)
  }
  disk(x, y, 18, ink)
  disk(x, y, 16, copper)
  disk(x, y, 15, brass)
  disk(x, y, 14, ink)
  for (let i = 0; i < 8; i++) {
    const dx = cos((i * tau) / 8 + a * 0.5),
      dy = sin((i * tau) / 8 + a * 0.5)
    disk(x + dx * 15, y + dy * 15, 2, ink)
    disk(x + dx * 15, y + dy * 15, 1, brass)
  }
  const dim = shield ? jade : rust,
    outer = shield ? glaze : copper,
    mid = shield ? ice : orange
  const bright = shield ? frost : gold
  disk(x, y, 12, dim)
  disk(x, y, 10, outer)
  for (let i = -8; i <= 8; i++) {
    const h = R(sqrt(100 - i * i)),
      v = R(sin(t * 11 + i * 0.72) * 2 + cos(t * 7 + i) * 1.5)
    box(x + i, y - h + 3 + v, 1, max(1, h * 2 - 3 - v), mid)
  }
  disk(x, y, charge ? 9 : 7 + R(sin(t * 6)), shield ? mint : brass)
  disk(x, y, charge ? 7 : 5, bright)
  shape(white, x, y - 8, x + 4, y, x, y + 8, x - 4, y)
  if (charge) star(x, y, 11, ivory)
  // Segments of the cage spread apart when the firebox opens for a charge.
  for (const dir of [-1, 1]) {
    const u = x + (charge ? 10 : 8) * dir
    box(u - 1, -9, 3, 19, ink)
    box(u, -7, 1, 14, copper)
    box(u, -8, 1, 4, brass)
  }
}
function lowerJaw(t, open) {
  const drop = open ? 5 : 1 + R(sin(t * 4))
  shape(
    ink,
    -40,
    7,
    -12,
    -1,
    0,
    5,
    -7,
    20 + drop,
    -19,
    26 + drop,
    -36,
    24 + drop,
    -45,
    17 + drop,
    -45,
    13 + drop,
    -39,
    16 + drop,
  )
  shape(
    jade,
    -43,
    16 + drop,
    -38,
    18 + drop,
    -22,
    18 + drop,
    -8,
    12,
    -14,
    21 + drop,
    -22,
    24 + drop,
    -33,
    23 + drop,
  )
  shape(glaze, -42, 17 + drop, -38, 18 + drop, -28, 19 + drop, -23, 23 + drop, -32, 22 + drop)
  line(-38, 20 + drop, -31, 22 + drop, mint)
  line(-19, 22 + drop, -12, 17 + drop, glaze)
  shape(open ? orange : rust, -38, 8, -11, 4, -21, 14 + drop, -34, 16 + drop)
  if (open) {
    shape(gold, -35, 10, -20, 9, -20, 14, -35, 17)
    star(-28, 13, 5, ivory)
  }
  for (let i = 0; i < 4; i++) {
    const u = -39 + i * 5
    const y = 15 + drop - (i > 2 ? 2 : 0)
    shape(ivory, u, y + 1, u + 2, y - 5, u + 3, y + 1)
    box(u + 1, y, 3, 1, copper)
  }
}
function dragon(t, open, phase) {
  lowerJaw(t, open)
  // Antlers, swept ear and cheek frills.
  shape(
    ink,
    -36,
    -10,
    -36,
    -27,
    -27,
    -43,
    -26,
    -33,
    -16,
    -41,
    -13,
    -43,
    -14,
    -32,
    -21,
    -20,
    -19,
    -5,
  )
  shape(copper, -34, -12, -34, -26, -29, -37, -29, -29, -16, -38, -18, -32, -30, -13)
  line(-33, -24, -17, -37, brass, 2)
  line(-34, -26, -29, -37, gold)
  shape(
    ink,
    -22,
    -14,
    -6,
    -32,
    5,
    -45,
    13,
    -50,
    10,
    -39,
    22,
    -46,
    21,
    -40,
    12,
    -33,
    2,
    -31,
    -9,
    -17,
  )
  shape(
    copper,
    -17,
    -16,
    -6,
    -29,
    5,
    -43,
    10,
    -46,
    6,
    -35,
    18,
    -42,
    17,
    -39,
    9,
    -35,
    0,
    -34,
    -12,
    -18,
  )
  line(-14, -21, 6, -43, brass, 2)
  line(-3, -32, 9, -45, gold)
  line(8, -35, 18, -42, brass)
  shape(
    ink,
    -18,
    -16,
    9,
    -26,
    3,
    -13,
    10,
    -12,
    0,
    -5,
    11,
    0,
    -3,
    7,
    6,
    15,
    -12,
    15,
    -19,
    21,
    -32,
    12,
    -37,
    -4,
  )
  shape(jade, -14, -13, 4, -22, 0, -13, -16, -7)
  shape(mint, -13, -14, 4, -22, -1, -18)
  shape(iron, -15, -6, 6, -11, -5, -2, 7, 0, -6, 5, 2, 13, -12, 11, -17, 17, -25, 11)
  shape(glaze, -8, -7, 3, -9, -4, -5, -13, -3)
  shape(jade, -9, 1, 4, 0, -6, 4, -15, 5)
  shape(glaze, -11, 7, -4, 8, -1, 11, -12, 10)
  // Swept brow. The eye slit follows a mechanical blink.
  shape(ink, -40, 2, -38, -14, -31, -22, -20, -22, -7, -28, -10, -16, -16, -7, -11, 4, -28, 11)
  shape(
    jade,
    -39,
    2,
    -36,
    -12,
    -30,
    -20,
    -21,
    -20,
    -11,
    -24,
    -16,
    -16,
    -23,
    -13,
    -25,
    -6,
    -19,
    3,
    -30,
    8,
  )
  shape(glaze, -37, -7, -36, -13, -30, -20, -21, -20, -12, -23, -23, -16, -31, -15)
  line(-35, -13, -29, -19, mint)
  line(-28, -19, -23, -19, mint)
  line(-21, -19, -12, -23, mint)
  shape(ink, -34, -10, -24, -12, -13, -17, -18, -7, -26, -2, -33, -4)
  const blink = t % 4.2 > 4.05 && !open
  if (!blink) {
    shape(phase === 2 ? brass : aqua, -33, -9, -24, -10, -17, -14, -21, -8, -27, -5, -32, -6)
    box(-30, -9, 2, 4, ink)
    dot(-31, -9, white)
    if (open) line(-39, -7, -21, -8, white)
  } else line(-32, -7, -21, -10, mint)
  // Four armoured fangs around the exhaust port.
  for (let j = 0; j < 4; j++) {
    const u = -42 + j * 6,
      h = j === 0 || j === 3 ? 9 : 6
    shape(ink, u - 1, 5, u + 6, 5, u + 2, 8 + h)
    shape(ivory, u, 6, u + 5, 6, u + 2, 6 + h)
    line(u + 1, 7, u + 2, h + 5, brass)
  }
  shape(ink, -47, 7, -47, -1, -43, -6, -35, -6, -29, -2, -19, 0, -15, 5, -22, 9, -37, 8, -40, 10)
  shape(jade, -45, 6, -45, -1, -42, -4, -36, -4, -30, 0, -21, 1, -19, 4, -26, 6, -35, 5, -41, 8)
  shape(glaze, -45, -1, -41, -4, -36, -4, -30, 0, -22, 1, -26, 3, -38, 1)
  line(-43, -3, -37, -3, mint)
  line(-40, 7, -34, 5, brass)
  line(-34, 5, -22, 6, copper)
  box(-43, -1, 5, 4, ink)
  box(-42, 0, 2, 1, open ? ivory : orange)
  disk(-14, 3, 6, ink)
  disk(-14, 3, 4, copper)
  disk(-14, 3, 3, gold)
  disk(-14, 3, 2, iron)
  dot(-14, 2, white)
  // A jointed whisker unspools below the lower jaw.
  for (let i = 0; i < 58; i++) {
    const z = i / 57
    const x = -42 + z * 38 - sin(z * PI) * 14
    const y = 2 + z * 37 + sin(z * 8 - t * 4) * 4 * z
    box(x - 1, y - 1, 3, 3, ink)
  }
  for (let i = 0; i < 58; i++) {
    const z = i / 57
    const x = -42 + z * 38 - sin(z * PI) * 14
    const y = 2 + z * 37 + sin(z * 8 - t * 4) * 4 * z
    dot(x, y, z < 0.4 ? brass : mint)
    if (i === 57) star(x, y, 2, ivory)
  }
}
function ward(t) {
  for (let j = 0; j < 8; j++) {
    const a = (j * tau) / 8 + t * 0.7
    for (let n = 0; n < 38; n++) {
      const u = a + n * 0.018
      for (const rad of [45, 46, 47]) dot(cos(u) * rad, sin(u) * rad, rad === 46 ? aqua : jade)
      if (n < 11) dot(cos(u) * 43, sin(u) * 43, ice)
    }
    const x = cos(a) * 46,
      y = sin(a) * 46
    disk(x, y, 3, ink)
    star(x, y, 2, mint)
    dot(x, y, white)
  }
}
export function drawLantern(c, e, t) {
  const phase = e.phase || 0,
    dash = e.mode === 'dash',
    charge = dash || e.mode === 'aim'
  pixels.fill(0)
  smoke(t, phase, charge, dash)
  shell(t, phase)
  heart(t, phase, charge, e.shroud, e.hp / e.max)
  dragon(t, charge, phase)
  if (e.shroud) ward(t)
  c.save()
  c.imageSmoothingEnabled = false
  if (e.face === 1) c.scale(-1, 1)
  blit(c, e.flash)
  c.restore()
}
