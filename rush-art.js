import { rect, line, disk, ring, R, clamp, cream, dark, gold, red } from './ink.js'

const { min, max, floor, ceil, sin, cos, PI } = Math
const white = '#fffef4',
  amber = '#ff8228',
  rust = '#9e3032'
const steel = '#747aab',
  ice = '#c2e4ff',
  violet = '#8250dc',
  pink = '#ff9ce9'

// Work in integer pixels, with x increasing in the direction of travel.
// Keep even the flying sparks inside the moving collision rectangle.
function surface(c, w, pending) {
  const top = w.low ? 182 : 36,
    height = w.low ? 62 : 151
  const left = pending ? (w.from === 1 ? 0 : 488) : floor(w.x - w.r) + 1
  const width = pending ? 24 : ceil(w.x + w.r) - left
  return {
    width,
    height,
    fillStyle: dark,
    fillRect(x, y, dx, dy) {
      const a = max(0, x),
        b = min(width, x + dx)
      const u = max(0, y),
        v = min(height, y + dy)
      if (b <= a || v <= u) return
      const i = left + (w.from === 1 ? a : width - b)
      const j = max(0, i),
        k = min(512, i + b - a)
      if (j < k) rect(c, j, top + u, k - j, v - u, this.fillStyle)
    },
  }
}

// The rail shows the full height of the coming strike. Its fuse burns from
// both ends toward the middle. The arrows point into the arena.
function warning(c, age, remaining, parry) {
  const h = c.height,
    mid = floor(h / 2)
  const hot = remaining < 0.26
  const color = parry ? gold : red
  rect(c, 0, 0, 8, h, dark)
  rect(c, 1, 2, 5, h - 4, rust)
  const n = R((mid - 2) * remaining)
  rect(c, 1, mid - n, 5, 2 * n, color)
  rect(c, 1, mid - n, 2, 2 * n, white)
  for (const y of [0, h - 6]) {
    rect(c, 0, y, 17, 6, dark)
    rect(c, 1, y + 1, 15, 4, color)
    rect(c, 1, y + 1, 11, 2, hot ? white : color)
  }
  const count = h > 100 ? 5 : 2
  for (let i = 0; i < count; i++) {
    const y = R((h * (i + 0.5)) / count)
    const x = 8 + floor((age * 19) % 4)
    for (const side of [-1, 1]) {
      line(c, x - 2, y + side * 7 - 3, x + 5, y - 3, dark, 7)
      line(c, x, y + side * 7 - 2, x + 7, y - 2, color, 4)
      if (hot) line(c, x, y + side * 7, x + 7, y, cream)
    }
    if (!parry) {
      for (const side of [-1, 1]) line(c, x - 4, y + side * 3 - 1, x + 2, y - side * 3 - 1, dark, 4)
      for (const side of [-1, 1]) line(c, x - 3, y + side * 3, x + 3, y - side * 3, red, 2)
    }
  }
}

function jet(c, x, y, t) {
  for (const d of [-1, 1]) {
    line(c, x - 3, y + d * 3, x - 8, y + d * 8, dark, 3)
    line(c, x - 3, y + d * 3, x - 8, y + d * 8, red, 2)
  }
  const flare = R(2 * sin(37 * t))
  line(c, x - 7, y - 1, x - 13 + flare, y - 1, red, 3)
  line(c, x - 6, y, x - 11 + flare, y, cream)
  rect(c, x - 8, y - 5, 14, 11, dark)
  disk(c, x + 5, y, 5, dark)
  disk(c, x + 5, y, 4, red)
  rect(c, x - 7, y - 3, 11, 7, steel)
  rect(c, x - 7, y - 2, 10, 2, ice)
  rect(c, x - 4, y - 4, 2, 9, dark)
  rect(c, x + 2, y - 4, 2, 9, gold)
  rect(c, x + 6, y - 2, 2, 2, white)
}

function saw(c, x, y, t, i) {
  const d = i % 2 ? 1 : -1
  for (let j = 0; j < 8; j++) {
    const a = d * t * 7 + (j * PI) / 4,
      b = a + 0.33 * d
    const u = x + R(10 * cos(a)),
      v = y + R(10 * sin(a))
    line(c, u - 2, v - 2, x + 6 * cos(b) - 2, y + 6 * sin(b) - 2, dark, 5)
    line(c, u - 1, v - 1, x + 6 * cos(b) - 1, y + 6 * sin(b) - 1, ice, 3)
  }
  disk(c, x, y, 9, dark)
  ring(c, x, y, 7, steel)
  disk(c, x, y, 6, d > 0 ? violet : rust)
  for (const sign of [-1, 1])
    line(c, x + sign * 4 - 1, y - 3, x + sign - 1, y, d > 0 ? pink : gold, 2)
  rect(c, x - 2, y + 2, 5, 1, cream)
}

function badge(c, x, y, t) {
  disk(c, x, y, 9, dark)
  disk(c, x, y, 7, rust)
  for (let j = 0; j < 5; j++) {
    const a = t * 2 + j * PI * 0.4,
      b = a + PI * 0.8
    const u = x + R(9 * cos(a)),
      v = y + R(9 * sin(a))
    disk(c, u, v, 3, dark)
    disk(c, u, v, 2, gold)
    line(c, u - 1, v - 1, x + 9 * cos(b) - 1, y + 9 * sin(b) - 1, gold, 3)
    line(c, u, v, x + 9 * cos(b), y + 9 * sin(b), cream)
  }
  disk(c, x, y, 4, dark)
  disk(c, x, y, 3, red)
  rect(c, x - 1, y - 2, 2, 2, cream)
}

function breaker(c, x, y, t) {
  const blue = '#3758ba',
    spray = '#53deff'
  // Curl a crest around a dark pocket and let flecks peel off the lip.
  for (let j = 0; j < 19; j++) {
    const a = j * 0.24 + 0.25,
      r = 11 - j * 0.48
    const u = x + R(cos(a) * r) - 1,
      v = y + R(sin(a) * r)
    disk(c, u, v, 4, dark)
    disk(c, u, v, 3, blue)
    disk(c, u + 1, v - 1, 2, spray)
    if ((floor(t * 17) + j) % 5 < 2) rect(c, u, v - 3, 3, 2, white)
  }
  for (let j = 0; j < 3; j++) {
    const k = (floor(t * 16) + j * 4) % 12
    disk(c, x + 6 + j * 2, y + 1 - k, 2, blue)
    disk(c, x + 6 + j * 2, y + 1 - k, 1, white)
  }
}

function wasp(c, x, y, t) {
  const flap = R(3 * sin(t * 34))
  for (const side of [-1, 1]) {
    const a = x - 4 + flap,
      b = y + side * (8 - flap)
    line(c, x - 3, y - 3, a - 3, b - 3, dark, 7)
    line(c, x - 2, y - 2, a - 2, b - 2, ice, 5)
    rect(c, a - 1, b - 1, 3, 2, white)
  }
  line(c, x - 9, y - 1, x - 12, y - 1, dark, 3)
  rect(c, x - 9, y - 5, 14, 11, dark)
  for (let i = 0; i < 3; i++) {
    rect(c, x - 8 + i * 4, y - 3, 2, 7, gold)
    rect(c, x - 8 + i * 4, y - 3, 2, 2, cream)
  }
  disk(c, x + 5, y, 6, dark)
  line(c, x + 4, y - 3, x + 8, y - 1, red, 2)
  line(c, x + 4, y + 2, x + 8, y, red, 2)
  rect(c, x + 8, y - 1, 2, 2, cream)
}

function comet(c, x, y, t) {
  for (let j = -1; j < 2; j++) {
    const k = R(sin(t * 13 + j) * 3)
    line(c, x, y + j * 3, x - 11 + k, y + j * 5, violet, 2)
    rect(c, x - 11 + k, y + j * 5, 2, 2, pink)
  }
  x += 2
  disk(c, x, y, 10, dark)
  ring(c, x, y, 8, violet)
  for (let j = -10; j <= 10; j++) {
    const r = R(8 * (1 - Math.sqrt(Math.abs(j) / 10)))
    rect(c, x - r, y + j, r * 2 + 1, 1, pink)
  }
  const size = 5 + R(2 * sin(t * 16))
  rect(c, x - size, y, size * 2 + 1, 1, white)
  rect(c, x, y - size, 1, size * 2 + 1, white)
}

function drill(c, x, y, t) {
  rect(c, x - 10, y - 8, 7, 17, dark)
  rect(c, x - 9, y - 7, 5, 14, steel)
  for (let j = -6; j <= 6; j += 4) rect(c, x - 9, y + j, 5, 2, ice)
  rect(c, x - 6, y - 10, 5, 21, dark)
  rect(c, x - 5, y - 9, 3, 19, amber)
  rect(c, x - 5, y - 8, 3, 6, gold)
  for (let j = 0; j < 13; j++) {
    const r = R((12 - j) * 0.6)
    const k = (j + floor(t * 28)) % 5
    rect(c, x - 1 + j, y - r - 1, 1, r * 2 + 3, dark)
    if (!k) continue
    rect(c, x - 1 + j, y - r, 1, r * 2 + 1, violet)
    rect(c, x - 1 + j, y - r, 1, r + 1, k === 4 ? cream : pink)
  }
}

const tools = {
  baron: jet,
  twins: saw,
  marshal: badge,
  kraken: breaker,
  queen: wasp,
  oracle: comet,
  digger: drill,
}
function moving(c, kind, t, parry) {
  const h = c.height,
    w = c.width,
    count = h > 100 ? 5 : 2
  const color = parry ? gold : red
  rect(c, 0, 0, w, h, parry ? '#ff9d158f' : '#e7103899')
  for (const y of [0, h - 4]) {
    rect(c, 0, y, w, 4, dark)
    rect(c, 1, y + 1, w - 2, 2, color)
  }
  for (let i = 0; i < count; i++) {
    const stagger = clamp(floor((w - 30) / 3), 0, 4)
    const x = floor((w - 3) / 2) + stagger * (i % 2 ? 1 : -1),
      y = R((h * (i + 0.5)) / count)
    tools[kind](c, x, y, t + i * 0.31, i)
  }
  // The white leading edge is continuous at the actual contact line.
  rect(c, 0, 0, 2, h, dark)
  rect(c, 1, 1, 1, h - 2, color)
  rect(c, w - 5, 0, 5, h, dark)
  rect(c, w - 4, 1, 3, h - 2, color)
  rect(c, w - 2, 1, 1, h - 2, white)
  for (let y = (floor(t * 70) % 16) - 16; y < h; y += 16) {
    if (parry) rect(c, w - 4, y, 2, 8, cream)
    else {
      for (const side of [-1, 1]) line(c, w - 8, y + side * 4, w - 4, y, dark, 4)
      for (const side of [-1, 1]) line(c, w - 7, y + side * 4 + 1, w - 3, y + 1, red, 2)
    }
  }
}

export function drawRush(c, g, s) {
  if (!s?.rush) return
  let lastStart = 0
  for (const w of s.rush.waves) {
    if (w.cancelled) continue
    if (s.age < w.start) {
      const remain = clamp((w.start - s.age) / max(0.01, w.start - lastStart), 0, 1)
      warning(surface(c, w, true), s.age, remain, w.parry)
      break
    }
    lastStart = w.start
  }
  // A second warning must never cover the passing strike at the launch edge.
  for (const w of s.rush.waves)
    if (!w.cancelled && s.age >= w.start && s.age <= w.start + w.span)
      moving(surface(c, w, false), s.kind, s.age, w.parry)
}
