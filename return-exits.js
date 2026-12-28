import { rect as r, line, disk, dark, gold, mint, cream, R, clamp } from './ink.js'

const { sin, cos, PI, abs, min } = Math
const sides = [-1, 1]
const brass = '#c57031',
  navy = '#393456',
  steel = '#878bb5'
const ice = '#a1edff',
  blue = '#4773ac',
  plum = '#633182',
  lilac = '#dab1ff'
const rose = '#ff7092',
  lemon = '#ffeb8f',
  fire = '#ff7732'
const threads = [mint, ice, rose, lilac]
const part = (p, start, end) => clamp((p - start) / (end - start), 0, 1)
function ease(p, start, end) {
  const u = part(p, start, end)
  return u * u * (3 - 2 * u)
}
function glint(c, x, y, n, col) {
  if (n < 1) return
  r(c, x - n, y, 2 * n + 1, 1, col)
  r(c, x, y - n, 1, 2 * n + 1, col)
  r(c, x - 1, y - 1, 3, 3, cream)
}
function prism(c, x, y, w, h, col) {
  h = R(h)
  if (h < 1) return
  for (let i = -h; i <= h; i++) {
    const a = R(w * (1 - abs(i) / h))
    r(c, x - a - 1, y + i, 2 * a + 3, 1, dark)
    r(c, x - a, y + i, 2 * a + 1, 1, col)
    r(c, x - a, y + i, a, 1, i < 0 ? cream : plum)
  }
}

// These ornaments sit on the mechanism, under its combat pose. No
// travelling projectiles, ground markers or outlines matching a counter.
function pinions(c, x, y, p, hot) {
  const rise = ease(p, 0, 0.44),
    drop = ease(p, 0.46, 1)
  for (const d of sides)
    for (let i = 0; i < 5; i++) {
      const q = part(p, i * 0.047, 0.81 + i * 0.047)
      const u = sin(q * PI)
      const angle = i * 0.26 + 0.12 + (hot ? 0.5 : 0.2) * (1 - rise + drop)
      const dx = d * cos(angle),
        dy = -sin(angle)
      const a = x + 27 * dx,
        b = y + 16 * dy
      const reach = (hot ? 57 : 45) * u
      const X = a + reach * dx,
        Y = b + reach * dy
      line(c, a - 3, b - 3, X - 3, Y - 3, navy, 7)
      line(c, a - 2, b - 2, X - 2, Y - 2, hot ? brass : blue, 5)
      line(c, a, b, X, Y, hot ? lemon : ice, 2)
      glint(c, X, Y, R(3 * u), cream)
    }
}
function vent(c, x, y, p, hot) {
  for (let i = -1; i <= 1; i++) {
    const q = part(p, abs(i) * 0.1, 1)
    const length = R((hot ? 47 : 35) * sin(q * PI))
    for (let j = 0; j < length; j += 2) {
      const w = R((hot ? 6 : 4) * (1 - j / length))
      const a = x + 15 * i + R((sin(p * 17 + j * 0.25 + i) * 0.16 + i * 0.52) * j)
      const b = y - (i ? 35 : 41) - j
      r(c, a - w - 1, b, 2 * w + 3, 2, hot ? fire : steel)
      r(c, a - w, b, 2 * w + 1, 2, hot ? lemon : cream)
    }
  }
}
function punch(c, x, y, p, hot) {
  // A strip of perforated stock shoots out of the ticket press.
  const n = R((hot ? 77 : 64) * sin(PI * p) ** 0.6)
  for (const d of sides) {
    const left = x + (d < 0 ? -n : 0),
      top = y - 18 + d * R(8 * cos(PI * p))
    r(c, left, top - 1, n, 16, dark)
    r(c, left, top, n, 14, hot ? gold : lilac)
    r(c, left, top, n, 2, cream)
    for (let j = 8; j < n - 1; j += 7) {
      const k = x + d * (n - j)
      r(c, k, top + 3, 2, 2, dark)
      r(c, k, top + 9, 2, 2, dark)
      if (j % 21 === 8) r(c, k, top + 5, 2, 4, dark)
    }
  }
}
function silk(c, x, y, p, hot) {
  // Two passes of the shuttle exchange places at each crossing.
  const span = R((hot ? 71 : 60) * sin(p * PI) ** 0.5)
  for (const d of sides)
    for (const k of sides) {
      let a = x,
        b = y
      for (let j = 3; j <= span; j += 3) {
        const X = x + d * j
        const Y = y + R(k * (j * 0.48) * sin(j * 0.124 + p * 9))
        line(c, a - 1, b - 1, X - 1, Y - 1, plum, 4)
        line(c, a, b, X, Y, k === d ? lilac : hot ? rose : ice, 2)
        a = X
        b = Y
      }
      glint(c, a, b, R(4 * sin(PI * p)), cream)
    }
}
function tuning(c, x, y, p, hot) {
  // Opposing organ pipes on the bellows. The brass keys chatter after the stroke.
  for (const d of sides)
    for (let i = 0; i < (hot ? 6 : 4); i++) {
      const q = part(p, i * 0.04, 0.8 + i * 0.04)
      if (!q || q >= 1) continue
      const a = x + d * (24 + 6 * i + R(4 * sin(q * PI)))
      const h = R((24 - i * 2) * (1 + 0.24 * sin(q * PI * 5 + i)) * sin(q * PI))
      r(c, a - 3, y - h - 1, 6, 2 * h + 2, navy)
      r(c, a - 2, y - h, 4, 2 * h, hot ? gold : brass)
      r(c, a - 2, y - h, 1, 2 * h, lemon)
      for (const k of sides) r(c, a - 2, y + k * h - 1, 4, 2, cream)
    }
}
function coronet(c, x, y, p, hot) {
  const k = hot ? 4 : 3
  for (let i = -k; i <= k; i++) {
    const q = part(p, abs(i) * 0.04, 0.84 + abs(i) * 0.04)
    const u = sin(q * PI)
    const a = i * ((PI * 0.47) / k)
    const X = x + sin(a) * 50 * u,
      Y = y - cos(a) * 47 * u
    line(c, x - 2, y - 2, X - 2, Y - 2, brass, 5)
    line(c, x, y, X, Y, gold, 2)
    prism(c, X, Y, 4 * u, 7 * u, hot ? rose : lemon)
  }
}

const changes = {
  kestrel: pinions,
  kiln: vent,
  conductor: punch,
  loom: silk,
  bells: tuning,
  mint: coronet,
}
export function returnShift(c, g, e, p, phase) {
  if (p <= 0 || p >= 1) return
  c.save()
  c.globalAlpha *= ease(p, 0, 0.16) * (1 - ease(p, 0.78, 1))
  changes[e.guardian || g.job](c, R(e.x), R(e.y), p, phase > 1)
  c.restore()
}

// Separate actual sections of the last pose along their pixel boundaries.
// All displacements are relative to the real impact point.
function piece(c, x, y, draw, left, top, w, h, dx, dy) {
  c.save()
  c.translate(R(dx), R(dy))
  c.beginPath()
  c.rect(x + left, y + top, w, h)
  c.clip()
  draw()
  c.restore()
}

function feather(c, x, y, a, u) {
  const dx = cos(a),
    dy = sin(a)
  const n = R(15 * (1 - u * u))
  for (let k = 0; k < n; k++) {
    const w = R(2.5 * sin((PI * k) / n))
    const a = x + k * dx,
      b = y + k * dy
    line(c, a - w * dy, b + w * dx, a + w * dy, b - w * dx, blue, 2)
    r(c, a - w * dy, b + w * dx, 2, 2, ice)
  }
  line(c, x - dx * 3, y - dy * 3, x + n * dx, y + n * dy, cream)
}

// Shear both wing pins. The breastplate drops between the wings, which
// keep coasting while their gilded blades spin loose.
function kestrel(c, x, y, p, draw) {
  const fall = part(p, 0.1, 0.71),
    bounce = part(p, 0.71, 0.96)
  const peel = part(p, 0.07, 0.96)
  const y0 = R((218 - y) * fall ** 2 - 32 * sin(PI * fall) - 16 * sin(PI * bounce))
  const skid = (x > 256 ? -1 : 1) * R(20 * fall + 25 * bounce)
  piece(c, x, y, draw, -21, -32, 43, 68, skid, y0)
  for (const d of sides) {
    const dx = R(d * 69 * peel),
      dy = R(-27 * sin(PI * peel) + (274 - y) * peel * peel)
    piece(c, x, y, draw, d === 1 ? 22 : -89, -46, 68, 104, dx, dy)
    glint(c, x + dx + d * 22, y + dy - 10, R(8 * sin(PI * part(p, 0.05, 0.36))), lemon)
    for (let i = 0; i < 6; i++) {
      const q = part(p, 0.15 + i * 0.053, 0.76 + i * 0.048)
      if (!q || q === 1) continue
      feather(
        c,
        x + d * (38 + q * (44 + 10 * i)),
        y - 9 + q * q * (258 - y) - sin(q * PI) * (19 + i * 6),
        i + d * q * 8,
        q,
      )
    }
    if (bounce > 0)
      for (let k = 0; k < 7; k++) {
        const a = x + skid + d * (17 + bounce * (24 + 9 * k)),
          b = 241 - (34 * sin(bounce * PI) * ((k % 3) + 1)) / 3
        line(c, a, b, a + d * (1 - bounce) * 6, b + 1, k % 2 ? lemon : cream)
      }
  }
}

// A split down the lining drains the furnace. The pistons buckle and
// the chimneys pop out of their sockets before the slag cools.
function kiln(c, x, y, p, draw) {
  const sink = ease(p, 0.13, 0.77)
  const spill = ease(p, 0.05, 0.73)
  const crack = part(p, 0, 0.25)
  const dy = R(119 * sink)
  const base = y - 27
  if (base + dy < 244) {
    // Simple rectangular cuts keep Chrome from masking every furnace
    // stroke. Join adjacent stacks to the right fist until they eject.
    piece(c, x, base, draw, -75, 0, 150, 244 - base - dy, 0, dy)
    piece(c, x, base, draw, -75, -55, 52, 55, 0, dy)
    if (p <= 0.16) {
      piece(c, x, base, draw, -22, -55, 97, 55, 0, dy)
    } else {
      const attached = p <= 0.2
      if (attached) piece(c, x, base, draw, -22, -55, 15, 55, 0, dy)
      const left = attached ? 8 : 23
      piece(c, x, base, draw, left, -55, 75 - left, 55, 0, dy)
    }
  }
  for (let i = -1; i <= 1; i++) {
    const q = part(p, 0.16 + abs(i) * 0.04, 0.87 + i * 0.045)
    if (q <= 0 || q >= 1) continue
    const a = x + i * (15 + q * 58),
      b = y - (i ? 35 : 41) - sin(q * PI) * 66 + q * q * 105
    const dx = sin(q * (i || 1) * 8),
      dy = cos(q * (i || 1) * 8)
    line(c, a - 6, b - 6, a + 19 * dx - 6, b + 19 * dy - 6, dark, 13)
    line(c, a - 4, b - 4, a + 19 * dx - 4, b + 19 * dy - 4, brass, 9)
    line(c, a, b, a + 19 * dx, b + 19 * dy, gold, 2)
    line(c, a - 6 * dy, b + 6 * dx, a + 6 * dy, b - 6 * dx, cream, 3)
  }
  for (let i = 0; i < 6 * crack; i++) {
    const a = x + (i % 2 ? 6 : -4),
      b = y - 24 + 8 * i + 119 * sink
    if (b < 235) line(c, a, b, a + (i % 2 ? -10 : 10), b + 8, cream, 3)
  }
  const radius = R(82 * spill * (1 - ease(p, 0.81, 1)))
  for (let i = -radius; i < radius; i += 2) {
    const h = R((1 - abs(i) / radius) * (7 + 8 * abs(sin(0.2 * i + 16 * p))))
    r(c, x + i, 242 - h, 2, h + 2, p < 0.7 ? fire : navy)
    r(c, x + i, 242 - h, 2, min(h, 4), p < 0.63 ? lemon : p < 0.79 ? gold : steel)
  }
  for (let i = 0; i < 10; i++) {
    const q = part(p, 0.18 + i * 0.046, 0.51 + i * 0.045)
    if (!q || q >= 1) continue
    const a = x + sin(23 * i) * 62 * spill + sin(8 * q + i) * 4,
      b = 237 - q * 34
    disk(c, a, b, R(7 * sin(q * PI)), steel)
    disk(c, a + 1, b - 2, R(5 * sin(q * PI)), ice)
  }
}

// Punch through the ticket left to right, then part the two stubs.
// The stationmaster's coat and cap leave on opposite trains.
function conductor(c, x, y, p, draw) {
  const open = ease(p, 0, 0.13),
    tear = ease(p, 0.31, 0.94)
  const w = R(66 * open),
    h = R(43 * open)
  for (const d of sides) {
    const sx = x + d * R(54 * tear),
      sy = y + d * R(76 * tear)
    const top = sy + (d < 0 ? -h : 0)
    r(c, sx - w - 2, top - 1, 2 * w + 4, h + 2, dark)
    r(c, sx - w, top, 2 * w, h, gold)
    r(c, sx - w + 2, top + 2, 2 * w - 4, h - 4, plum)
    r(c, sx - w + 4, top + 4, 2 * w - 8, h - 8, navy)
    for (const side of sides)
      for (let i = 10; i < h - 4; i += 6) r(c, sx + side * (w - 9) - 1, sy + d * i, 3, 3, lilac)
    piece(c, x, y, draw, -58, d < 0 ? -46 : 0, 116, 46, sx - x, sy - y)
    const tip = part(p, 0.11, 0.31)
    for (let i = 0; i < 17 * tip; i++) {
      const a = sx - 56 + i * 7
      disk(c, a, sy, 3, dark)
      if (i > 17 * tip - 2 && tip < 1) glint(c, a, sy, 8, cream)
    }
  }
  for (let i = -8; i <= 8; i++) {
    const q = part(p, 0.21 + i * 0.012, 0.87 + i * 0.012)
    if (!q || q >= 1) continue
    const a = x + i * (7 + q * 4),
      b = y + q * q * 135 - sin(PI * q) * (22 + 4 * (i & 7))
    r(c, a, b, 2 + 3 * abs(cos(15 * q + i)), 4, i % 2 ? mint : lemon)
  }
}

// The silk unravels row by row toward the two bobbins, each
// spiraling in a different color.
function loom(c, x, y, p, draw) {
  c.save()
  c.beginPath()
  for (let i = 0; i < 20; i++) {
    const q = ease(p, 0.19 + ((i * 7) % 17) * 0.014, 0.54 + ((i * 7) % 17) * 0.014)
    const a = R(48 * (1 - q))
    if (a > 0) c.rect(x - a, y - 42 + i * 4, a * 2, 4)
  }
  c.clip()
  draw()
  c.restore()
  for (const d of sides) {
    const roll = ease(p, 0.2, 1),
      u = sin(PI * part(p, 0.12, 1))
    const X = x + d * (43 + 45 * roll),
      Y = y - 8 + 44 * roll
    for (let i = 0; i < 20; i++) {
      const q = ease(p, 0.19 + ((i * 7) % 17) * 0.014, 0.54 + ((i * 7) % 17) * 0.014)
      if (q === 0) continue
      const from = 48 * (1 - q),
        b = y - 40 + i * 4
      const t = ease(p, 0.53 + ((i * 7) % 17) * 0.014, 0.77 + ((i * 7) % 17) * 0.014)
      if (t >= 1) continue
      const a = x + d * from
      let prevX = X,
        prevY = Y
      for (let k = 1; k <= 10; k++) {
        const f = k * 0.1 * (1 - t)
        const nextX = X + f * (a - X),
          nextY = Y + (b - Y) * f + sin(f * PI) * sin(i + p * 12) * 12
        line(c, prevX, prevY, nextX, nextY, threads[i % 4])
        prevX = nextX
        prevY = nextY
      }
    }
    const w = R(7 * u),
      h = R(13 * u)
    if (!w) continue
    r(c, X - w - 2, Y - h - 1, 2 * w + 5, 2 * h + 2, dark)
    r(c, X - w, Y - h, 2 * w + 1, 2 * h, d === 1 ? mint : rose)
    for (let j = R(28 * p) % 4; j < 2 * h; j += 4) r(c, X - w, Y - h + j, 2 * w + 1, 1, cream)
    for (const k of sides) r(c, X - w - 2, Y + k * h - 2, 2 * w + 5, 4, gold)
  }
}

function bells(c, x, y, p, draw) {
  const fly = part(p, 0.23, 0.85),
    drop = part(p, 0.22, 0.72),
    bounce = part(p, 0.72, 0.98)
  const strike = ease(p, 0, 0.21)
  for (const d of sides) {
    const a = d * R(67 * fly),
      b = R((285 - y) * fly * fly - 32 * sin(fly * PI))
    c.save()
    c.translate(a, b)
    c.beginPath()
    c.rect(x + (d < 0 ? -46 : 0), y - 40, 46, 60)
    c.rect(x + (d < 0 ? -46 : 7), y + 20, 39, 10)
    c.clip()
    draw()
    c.restore()
    for (let i = 0; i < 2; i++) {
      const q = part(p, 0.1 + i * 0.12, 0.54 + i * 0.12)
      if (!q || q >= 1) continue
      const span = R(27 * sin(PI * q))
      for (let j = -span; j <= span; j++) {
        const sx = x + d * (38 + 42 * q - j * j * 0.018)
        r(c, sx, y + j, 1 + 3 * sin(PI * q), 1, i ? gold : cream)
      }
    }
  }
  if (!fly)
    for (let i = 0; i < 6 * strike; i++) {
      const a = x + (i % 2 ? 4 : -3)
      line(c, a, y + 17 - i * 8, 2 * x + 1 - a, y + 9 - i * 8, cream, 2)
    }
  const cx = x + R(22 * bounce),
    cy = y + 25 - 11 * strike + (222 - y) * drop ** 2 - 47 * sin(PI * bounce)
  if (!drop) line(c, x - 1, y + 7, cx - 1, cy, brass, 3)
  disk(c, cx, cy, 8, dark)
  disk(c, cx, cy, 6, gold)
  disk(c, cx + 1, cy + 1, 5, brass)
  r(c, cx - 3, cy - 4, 3, 3, lemon)
  glint(c, cx, cy - 5, R(12 * sin(PI * part(p, 0.16, 0.35))), cream)
}

// His fortune pays out in tumbling coins. The crown hangs in the air
// a beat longer before it falls back through the shower.
function midas(c, x, y, p, draw) {
  const scatter = part(p, 0.07, 0.69),
    crown = part(p, 0.15, 0.93)
  if (scatter < 1) piece(c, x, y, draw, -52, -10, 104, 50, 0, (258 - y) * scatter ** 2)
  piece(c, x, y, draw, -52, -44, 104, 34, 0, (264 - y) * crown ** 3 - 48 * sin(PI * crown))
  for (let i = 0; i < 24; i++) {
    const q = part(p, 0.065 + i * 0.01, 0.73 + i * 0.011)
    if (q <= 0 || q >= 1) continue
    const a = x + sin(i * 17) * (16 + q * 87),
      b = y + q * q * (254 - y) - sin(q * PI) * (28 + 46 * abs(sin(i * 5)))
    if (i % 7 === 4) {
      prism(c, a, b, 6, 9, rose)
      continue
    }
    const w = R(5 * abs(cos(q * PI * 4 + i)))
    for (let j = -6; j <= 6; j++) {
      const radius = R(w * Math.sqrt(1 - (j * j) / 42))
      r(c, a - radius - 1, b + j, 2 * radius + 3, 1, dark)
      if (abs(j) < 6)
        r(c, a - radius, b + j, 2 * radius + 1, 1, j < -2 ? lemon : j > 2 ? brass : gold)
    }
    r(c, a - 1, b - 1, 2, 4, brass)
    if (w === 5) glint(c, a + 2, b - 3, 4, cream)
  }
}

const falls = { kestrel, kiln, conductor, loom, bells, mint: midas }
export function returnFall(c, g, e, p, draw) {
  if (p >= 1) return
  if (p <= 0) return draw()
  c.save()
  c.globalAlpha *= 1 - ease(p, 0.8, 1)
  falls[e.guardian || g.job](c, R(e.x), R(e.y), p, draw)
  c.restore()
}
