// The same pixel grid is used for the signs, labels and sprites.
export const dark = '#17132c',
  cream = '#fff5d4',
  mint = '#49f4cd',
  gold = '#ffbc47',
  red = '#ff5337'
export const R = Math.round
// A worker may have to wait for the page to finish a task when it first
// reads a new canvas, even for a tiny icon. Draw short spans inline there.
export const workerInk = typeof WorkerGlobalScope !== 'undefined'
export const canStamp = (c) =>
  typeof c.drawImage === 'function' &&
  (typeof OffscreenCanvas === 'function' ||
    typeof globalThis.document?.createElement === 'function')
export function at(c, x, y, scale, fn) {
  c.save()
  c.translate(R(x), R(y))
  c.scale(scale, scale)
  fn()
  c.restore()
}
export function rect(c, x, y, w, h, col) {
  if (w <= 0 || h <= 0) return
  c.fillStyle = col
  c.fillRect(R(x), R(y), R(w), R(h))
}
export function line(c, x, y, X, Y, col, w = 1) {
  c.fillStyle = col
  strokePixels(c, x, y, X, Y, w)
}
function strokePixels(c, x, y, X, Y, w) {
  x = R(x)
  y = R(y)
  X = R(X)
  Y = R(Y)
  const dx = X - x,
    dy = Y - y
  const n = Math.max(1, Math.abs(dx), Math.abs(dy))
  if (n <= 2 || Math.abs(dx) === Math.abs(dy) || !Number.isInteger(w)) {
    for (let k = 0; k <= n; k++) c.fillRect(R(x + (dx * k) / n), R(y + (dy * k) / n), w, w)
    return
  }
  // Draw consecutive pixels of the same row or column as a single span.
  // Wide lines use one pass per offset so translucent overlaps still blend
  // exactly as often as the individual squares did.
  const vertical = Math.abs(dy) > Math.abs(dx)
  const base = vertical ? y : x,
    h = vertical ? x : y,
    sign = (vertical ? dy : dx) > 0 ? 1 : -1,
    slope = vertical ? dx : dy
  if (slope === 0) {
    const a = sign > 0 ? base : base - n
    for (let i = 0; i < Math.min(w, n + 1); i++) {
      const span = w * (1 + Math.floor((n - i) / w))
      if (vertical) c.fillRect(h, a + i, w, span)
      else c.fillRect(a + i, h, span, w)
    }
    return
  }
  let start = 0,
    pos = h
  for (let k = 1; k <= n + 1; k++) {
    const cross = R(h + (slope * k) / n)
    if (k <= n && pos === cross) continue
    const a = base + (sign > 0 ? start : 1 - k)
    for (let i = 0; i < Math.min(w, k - start); i++) {
      const span = w * (1 + Math.floor((k - 1 - start - i) / w))
      if (vertical) c.fillRect(pos, a + i, w, span)
      else c.fillRect(a + i, pos, span, w)
    }
    start = k
    pos = cross
  }
}
// Retain separate scanlines on rotated sprites. Joining neighboring rows
// there would change the antialiasing along the edge of a turning gun.
const radii = []
export function disk(c, x, y, r, col) {
  if (r < 0) return
  c.fillStyle = col
  if (Number.isInteger(r) && r <= 128) {
    let rows = radii[r]
    if (!rows) {
      rows = radii[r] = new Uint8Array(r + 1)
      for (let i = 0; i <= r; i++) rows[i] = R(Math.sqrt(r * r - i * i))
    }
    for (let i = -r; i <= r; i++) {
      const h = rows[Math.abs(i)]
      c.fillRect(R(x - h), R(y + i), h * 2 + 1, 1)
    }
    return
  }
  for (let i = -r; i <= r; i++) {
    let h = R(Math.sqrt(r * r - i * i))
    c.fillRect(R(x - h), R(y + i), h * 2 + 1, 1)
  }
}

// One unrotated plate with transparent corners. Different colors and
// radii share a fixed budget across runs. Opacity stays on the caller.
const rounds = new Map()
const spans = []
// Translucent bitmap compositing rounds colors differently in Chrome.
// Merge equal-width rows instead so the canvas still blends the original
// ink directly onto the background. Only for axis-aligned artwork.
function flatDisk(c, x, y, r, col) {
  let rows = spans[r]
  if (!rows) {
    spans[r] = rows = []
    for (let i = -r; i <= r; i++) {
      const h = R(Math.sqrt(r * r - i * i))
      if (rows.length && rows[rows.length - 3] === h) rows[rows.length - 1]++
      else rows.push(h, i, 1)
    }
  }
  c.fillStyle = col
  for (let i = 0; i < rows.length; i += 3) {
    const h = rows[i]
    c.fillRect(R(x - h), R(y + rows[i + 1]), 2 * h + 1, rows[i + 2])
  }
}
export function roundSprite(c, x, y, r, col) {
  if (!Number.isInteger(r) || r < 2 || r > 128 || !canStamp(c)) return disk(c, x, y, r, col)
  if (workerInk || c.globalAlpha !== 1 || r > 48 || col?.length !== 7)
    return flatDisk(c, x, y, r, col)
  const key = col + r
  let img = rounds.get(key)
  if (!img) {
    img = canvas(2 * r + 1, 2 * r + 1, (s) => disk(s, r, r, r, col))
    if (rounds.size >= 192) rounds.delete(rounds.keys().next().value)
    rounds.set(key, img)
  }
  c.drawImage(img, R(x) - r, R(y) - r)
  c.fillStyle = col
}

const arcs = Array.from({ length: 32 }, (_, i) => {
  const a = ((i + 1) * Math.PI) / 16
  return [Math.cos(a), Math.sin(a)]
})
export function ring(c, x, y, r, col, w = 1) {
  c.fillStyle = col
  let prevX = x + r,
    prevY = y
  for (let i = 0; i < 32; i++) {
    const X = x + r * arcs[i][0],
      Y = y + r * arcs[i][1]
    strokePixels(c, prevX, prevY, X, Y, w)
    prevX = X
    prevY = Y
  }
}
export function random(seed) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const glyphs = {
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0f10101010100f',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0f10101711110f',
  H: '1111111f111111',
  I: '0e04040404040e',
  J: '0702020212120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191513111111',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '11111111110a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '11110a04040404',
  Z: '1f01020408101f',
  0: '0e11131519110e',
  1: '040c040404040e',
  2: '1e01010e10101f',
  3: '1e01010e01011e',
  4: '02060a121f0202',
  5: '1f10101e01011e',
  6: '0e10101e11110e',
  7: '1f010204080808',
  8: '0e11110e11110e',
  9: '0e11110f01010e',
  '.': '00000000000606',
  ':': '00060600060600',
  '/': '01010204081010',
  '!': '04040404040004',
  '?': '0e110102040004',
  '-': '0000000e000000',
  '+': '0004041f040400',
  "'": '04040000000000',
  '>': '00100804081000',
  '<': '00010204020100',
  '%': '19190204081313',
  ',': '00000000040408',
  '[': '0e08080808080e',
  ']': '0e02020202020e',
  '*': '00150e1f0e1500',
  '=': '00001f001f0000',
  '#': '0a1f0a0a1f0a00',
  '(': '02040808080402',
  ')': '08040202020408',
}
const dots = {},
  glyphRects = {}
for (const [k, v] of Object.entries(glyphs)) {
  const a = (dots[k] = [])
  // A glyph's opaque runs share edges. Tile them once with non-overlapping
  // bars so a translucent or moving label keeps the same pixel coverage.
  const tiles = (glyphRects[k] = [])
  const rows = v.match(/../g).map((r) => parseInt(r, 16))
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 5; x++) {
      const mark = 16 >> x
      if (!(rows[y] & mark)) continue
      let h = 1,
        w = 1
      while (rows[y + h] & mark) h++
      while (rows[y] & (mark >> w)) w++
      if (h > w) w = 1
      else h = 1
      tiles.push(x, y, w, h)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rows[y + j] &= ~(mark >> i)
    }
  for (let y = 0; y < 7; y++) {
    let bits = parseInt(v.slice(y * 2, y * 2 + 2), 16)
    for (let x = 0; x < 5; x++) if (bits & (16 >> x)) a.push(x, y)
  }
}
const signs = new Map(),
  seen = new Set()
function letters(c, s, x, y, size) {
  for (const ch of s) {
    const a = glyphRects[ch]
    if (a)
      for (let i = 0; i < a.length; i += 4)
        c.fillRect(x + a[i] * size, y + a[i + 1] * size, a[i + 2] * size, a[i + 3] * size)
    x += 6 * size
  }
}
export function text(c, s, x, y, col = cream, size = 1, align = 'left', thick = 0) {
  s = String(s).toUpperCase()
  let width = (6 * s.length - 1) * size + thick
  x = R(x - (align === 'center' ? width / 2 : align === 'right' ? width : 0))
  y = R(y)
  c.fillStyle = col
  if (!thick && Number.isInteger(size)) {
    // Keep one-off numbers and scrolling strings out of the image cache.
    // Only store an opaque sign after it appears on a second paint.
    if (
      size > 0 &&
      size <= 2 &&
      s.length >= 2 &&
      width <= 512 &&
      col.length === 7 &&
      c.globalAlpha === 1 &&
      canStamp(c)
    ) {
      if (workerInk && typeof Path2D === 'function') {
        // Reuse the same pixel outlines when a meter changes color.
        const key = size + s
        let path = signs.get(key)
        if (!path) {
          path = new Path2D()
          letters({ fillRect: (x, y, w, h) => path.rect(x, y, w, h) }, s, 0, 0, size)
          if (signs.size >= 192) signs.delete(signs.keys().next().value)
          signs.set(key, path)
        }
        c.save()
        c.translate(x, y)
        c.fill(path)
        c.restore()
        return
      }
      const key = col + size + s
      let img = signs.get(key)
      if (!img && seen.has(key)) {
        img = canvas(width, 7 * size, (b) => {
          b.fillStyle = col
          letters(b, s, 0, 0, size)
        })
        if (signs.size >= 192) signs.delete(signs.keys().next().value)
        signs.set(key, img)
        seen.delete(key)
      }
      if (img) {
        c.drawImage(img, x, y)
        return
      }
      if (seen.size >= 512) seen.clear()
      seen.add(key)
    }
    return letters(c, s, x, y, size)
  }
  for (const ch of s) {
    let d = dots[ch]
    if (d)
      for (let i = 0; i < d.length; i += 2)
        c.fillRect(x + d[i] * size, y + d[i + 1] * size, size + thick, size)
    x += 6 * size
  }
}
export function label(c, s, x, y, col = cream, size = 1, align = 'center') {
  text(c, s, x, y + size, dark, size, align)
  text(c, s, x, y, col, size, align)
}
export const canvas = (w, h, draw) => {
  // Sprite plates are never inserted into the DOM. Keep a regular
  // canvas fallback for browsers without offscreen 2D support.
  const buf =
    typeof OffscreenCanvas === 'function' &&
    (typeof OffscreenCanvasRenderingContext2D === 'function' || typeof document === 'undefined')
      ? new OffscreenCanvas(w, h)
      : document.createElement('canvas')
  if (buf.width !== w) buf.width = w
  if (buf.height !== h) buf.height = h
  const c = buf.getContext('2d')
  c.imageSmoothingEnabled = false
  draw(c)
  return buf
}
