import { rect, line, disk, R, clamp, gold, cream, dark, mint } from './ink.js'
import { spirit } from './final-entrances.js'

const { PI, sin, cos } = Math
const smooth = (p, a, b) => {
  const t = clamp((p - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

// A pair of angled jets leaves the stack. On the second brake, the
// rivets shear and two of the heavy bands come off with them.
function vent(c, x, y, p, bands) {
  for (const d of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const t = (p - i * 0.031) / 0.65
      if (t < 0 || t > 1) continue
      const sx = x + d * (5 + t * (bands ? 55 : 26) + sin(i * 2.3) * t * 9)
      const sy = y - t * (65 - (i % 4) * 7) + t * t * 12
      const r = R((bands ? 11 : 9) * sin(t * PI))
      if (!r) continue
      disk(c, sx, sy, r + 1, bands ? '#b85948' : '#707996')
      disk(c, sx - d, sy - 2, r, bands ? '#ff9f3c' : '#bfbac2')
      disk(c, sx - d * 2, sy - 4, R(r * 0.67), bands ? '#ffe19e' : cream)
    }
    if (!bands) continue
    const a = p * 6 * d,
      bx = x + d * (10 + 72 * p),
      by = y - p * (184 - p * 198)
    const dx = R(cos(a) * 12),
      dy = R(sin(a) * 12)
    for (const [col, w] of [
      [dark, 8],
      ['#af3d35', 6],
      [gold, 2],
    ])
      line(c, bx - dx, by - dy, bx + dx, by + dy, col, w)
    for (const k of [-1, 1]) disk(c, bx + dx * k, by + dy * k, 2, cream)
  }
}
function glint(c, x, y, r, col) {
  if (r < 1) return
  rect(c, x - r, y, 2 * r + 1, 1, col)
  rect(c, x, y - r, 1, 2 * r + 1, cream)
  if (r > 3) rect(c, x - 1, y - 1, 3, 3, cream)
}

// At the split, the two pressure paths follow the axis of the new
// targets. The coils and their actual indicators paint over these.
function divide(c, e, p, engine) {
  for (const d of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const u = p - i * 0.022
      if (u < 0) continue
      const a = u * PI * 3,
        drift = sin(a) * 33,
        q = d * (26 + 59 * smooth(u, 0, 0.72))
      const x = e.x + (engine ? drift : q),
        y = e.y + (engine ? q : drift)
      const col = engine ? gold : mint
      if (!i) glint(c, x, y, 9, col)
      else disk(c, x, y, R((17 - i) / 5), i > 7 ? col : cream)
    }
  }
}

export function finalShift(c, g, e, p, phase) {
  const engine = e.kind === 'boss'
  c.globalAlpha *= 1 - smooth(p, 0.67, 1)
  if (phase === 3) return divide(c, e, p, engine)
  if (engine) return vent(c, e.x - 8, e.y - 39, p, phase === 2)
  // The ward spins up. A pale half moon separates from the dragon,
  // then a second, counter-rotating moon marks the next eclipse.
  for (let j = 0; j < phase; j++) {
    const d = j ? -1 : 1
    const rad = 32 + smooth(p, 0, 0.56) * (j ? 49 : 33)
    const a = d * (p * 4.3 - PI / 2) + j * 1.1
    for (let i = 0; i < 25; i++) {
      const u = a - i * 0.102 * d
      const x = e.x + rad * cos(u),
        y = e.y + rad * sin(u) * 0.93
      const size = R(5 * sin((i * PI) / 25))
      const col = j ? '#c5abff' : '#81ffdd'
      if (!i) spirit(c, R(x), R(y), 4)
      else {
        disk(c, x, y, size, col)
        glint(c, x + cos(u) * 10, y + sin(u) * 10, i % 5 === 1 ? 3 : 0, col)
      }
    }
  }
}

function derail(c, e, p, draw) {
  const x = R(e.x),
    y = R(e.y),
    seam = y + 16
  const burst = smooth(p, 0, 0.25)
  c.globalAlpha *= 1 - smooth(p, 0.45, 0.98)
  vent(c, x - 8, y - 39, p, true)
  // The bogie runs out from under the boiler. The two sections use
  // the same seam in the original sprite before gravity pulls them apart.
  for (const top of [false, true]) {
    c.save()
    const dx = R(top ? 14 * burst : -p * 96)
    const dy = R(top ? p * (236 * p - 128) : 196 * Math.max(0, p - 0.32) ** 2)
    c.translate(x + dx, seam + dy)
    if (top) c.rotate(p * 0.67)
    c.beginPath()
    c.rect(-100, top ? -99 : 0, 200, top ? 99 : 40)
    c.clip()
    draw(0, -16, { open: burst, speed: 1.6, wind: 0.3 })
    c.restore()
  }
  // Hot connecting rods tumble with their crank pins still attached.
  for (let i = 0; i < 4; i++) {
    const q = clamp((p - i * 0.04) / 0.88, 0, 1)
    if (!q) continue
    const ax = x - 32 + i * 28 - q * (49 + i * 19),
      ay = seam + q * (259 * q - 147 - 17 * (i % 2))
    const bx = ax + cos(i + q * 9) * 24,
      by = ay + sin(i + q * 9) * 24
    line(c, ax, ay, bx, by, dark, 6)
    line(c, ax, ay, bx, by, '#d48d63', 3)
    for (const [xx, yy] of [
      [ax, ay],
      [bx, by],
    ]) {
      disk(c, xx, yy, 4, dark)
      disk(c, xx, yy, 2, gold)
    }
  }
  for (let i = 0; i < 34; i++) {
    const q = (p - 0.009 * i) / 0.69
    if (q < 0 || q > 1) continue
    const dx = ((i * 67) % 123) - 89,
      dy = -((i * 31) % 106) - 29
    const xx = x - 42 + ((i * 47) % 99) + q * dx,
      yy = seam + q * (dy + 144 * q)
    line(
      c,
      xx,
      yy,
      xx - dx * 0.05,
      yy - (dy + 288 * q) * 0.05,
      q < 0.3 ? cream : gold,
      i % 4 ? 1 : 2,
    )
  }
}
function unweave(c, e, p, draw) {
  const pull = smooth(p, 0, 0.54),
    rise = smooth(p, 0.36, 1)
  const x = R(e.x + 14 * sin(rise * PI)),
    y = R(e.y - rise * 94)
  // Re-form the procession that arrived at the start of the fight.
  // The little lights meet at the core and leave as one paper lamp.
  if (pull < 1) {
    c.save()
    const h = R(85 * (1 - pull))
    c.globalAlpha *= 1 - pull
    c.beginPath()
    c.rect(x - 148, y - h, 296, h * 2 + 1)
    c.clip()
    draw(x, y)
    c.restore()
  }
  c.globalAlpha *= 1 - smooth(p, 0.76, 1)
  for (let i = 0; i < 33; i++) {
    const u = (p - (i % 7) * 0.027) / 0.74
    if (u <= 0 || u >= 1) continue
    const a = i * 2.4 + u * 2.7,
      r = (29 + (i % 9) * 8) * (1 - u)
    glint(
      c,
      e.x + cos(a) * r,
      e.y + sin(a) * r - 36 * u,
      R(4 * sin(PI * u)),
      i % 3 ? mint : '#b7a1ed',
    )
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3 + pull * 5.8
    const rad = 69 * sin(pull * PI)
    const size = R(5 * sin(pull * PI))
    if (size) spirit(c, R(e.x + rad * cos(a)), R(e.y + rad * sin(a)), size)
  }
  const wick = smooth(p, 0.22, 0.52)
  if (wick > 0.05) {
    disk(c, x, y, R(wick * 22), '#73ffe634')
    disk(c, x, y, R(wick * 15), '#93ffd951')
    glint(c, x, y, R(38 * sin(wick * PI)), mint)
    if (wick > 0.16) spirit(c, x, y, R(wick * 7))
  }
}
export function finalFall(c, g, e, p, draw) {
  if (e.kind === 'boss') derail(c, e, p, draw)
  else unweave(c, e, p, draw)
}
