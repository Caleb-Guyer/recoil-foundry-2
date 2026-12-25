import { rect as r, line, R, clamp, cream, gold, dark, mint, red } from './ink.js'

const { sin, cos, PI, abs, max, sqrt } = Math
const brass = '#c57031',
  rust = '#813946',
  steel = '#878bb5',
  navy = '#393456',
  ice = '#a1edff',
  plum = '#633182',
  lilac = '#dab1ff',
  rose = '#ff7092',
  lemon = '#ffeb8f'
const sides = [-1, 1]
const part = (p, start, end) => clamp((p - start) / (end - start), 0, 1)
function ease(p, start, end) {
  const u = part(p, start, end)
  return u * u * (3 - 2 * u)
}
function glint(c, x, y, n, col) {
  if (n < 1) return
  r(c, x - n, y, n * 2 + 1, 1, col)
  r(c, x, y - n, 1, n * 2 + 1, col)
  r(c, x - 1, y - 1, 3, 3, cream)
}

// The dive nearly touches the carriage. Follow the same path a few frames
// behind the wingtips to leave two curls of frost as the bird pulls up.
function flight(e, p) {
  const turn = ease(p, 0.37, 0.86)
  const x = e.x - 54 + 254 * (1 - part(p, 0.03, 0.43)) ** 2 + 54 * turn
  const y = 211 - 169 * (1 - part(p, 0.03, 0.39)) ** 1.5 + (e.y - 211) * turn - 17 * sin(PI * turn)
  return [R(x), R(y)]
}

function kestrel(c, e, p, draw) {
  const [x, y] = flight(e, p)
  for (const d of sides) {
    for (let i = 12; i > 0; i--) {
      const t = p - i * 0.011
      if (t < 0.04 || t > 0.75) continue
      const [a, b] = flight(e, t),
        [u, v] = flight(e, t + 0.011)
      const w = d * 51
      line(c, a + w, b, u + w, v, i > 8 ? '#4773ac' : ice, i > 5 ? 1 : 2)
      if (i < 7) line(c, a + w - 8 * d, b + 7, u + w - 8 * d, v + 7, cream)
    }
  }
  // Individual gilded flight feathers cartwheel away from the turn.
  for (let i = 0; i < 6; i++) {
    const u = part(p, 0.34 + i * 0.025, 0.79 + i * 0.031)
    if (u <= 0 || u >= 1) continue
    const d = i % 2 ? 1 : -1,
      reach = R(11 * (1 - u * u))
    const x = e.x - 54 + d * (27 + u * (49 + i * 11))
    const y = 201 - (42 + i * 5) * sin(PI * u) + u * 22
    const a = u * 7 * d + i,
      dx = cos(a) * reach,
      dy = sin(a) * reach
    line(c, x - dx - 2, y - dy - 2, x + dx - 2, y + dy - 2, dark, 5)
    line(c, x - dx - 1, y - dy - 1, x + dx - 1, y + dy - 1, brass, 3)
    line(c, x - dx, y - dy, x + dx, y + dy, cream)
    line(c, x, y, x + dx + dy * 0.44, y + dy - dx * 0.44, ice, 2)
  }
  draw(x, y)
}

function chains(c, x, y, angle) {
  const dx = sin(angle),
    dy = cos(angle)
  // Alternate flat and edge-on links. Both the hoist and the bell
  // unwind from a fixed point above the visible frame.
  if (y > 0) line(c, x - 1, y, x - (y * dx) / dy - 1, 0, navy, 3)
  for (let i = 0; y - i * dy > -9; i += 8) {
    const a = x - dx * i,
      b = y - dy * i
    const w = i % 16 ? 2 : 4
    r(c, a - w, b - 7, 2 * w + 1, 11, dark)
    r(c, a - w + 1, b - 6, 2 * w - 1, 9, steel)
    r(c, a - w + 1, b - 6, 1, 6, cream)
    if (w > 2) r(c, a - 2, b - 4, 5, 5, navy)
  }
}

// The foundry hoist releases before the king lands. His piston feet
// remain planted while the weight of the furnace compresses the legs.
function kiln(c, e, p, draw) {
  const { x, y } = e
  const lift = 1 - ease(p, 0, 0.3)
  const height = R(-156 * lift - 114 * (1 - part(p, 0.34, 0.54) ** 2))
  const hook = y - 18 - 156 * lift - 114 - 136 * ease(p, 0.36, 0.63)
  for (const d of sides) {
    const a = x + d * (33 + 22 * ease(p, 0.31, 0.5))
    chains(c, a, hook, 0)
    r(c, a - 6, hook - 3, 13, 19, dark)
    r(c, a - 4, hook - 2, 9, 16, brass)
    r(c, a - 4, hook + 1, 9, 4, gold)
    r(c, a - 9 - d * 3, hook + 11, 19, 9, dark)
    r(c, a - 7 - d * 3, hook + 13, 15, 4, steel)
  }
  const land = part(p, 0.54, 0.96)
  const kick = sin(land * PI * 3) * (1 - land) ** 2
  c.save()
  c.translate(0, height)
  draw(x, y + R(10 * kick))
  c.restore()
  if (land <= 0 || land >= 1) return
  for (const d of sides) {
    // Cooled crust forms around each ingot as it bounces free.
    for (let i = 0; i < 9; i++) {
      const u = part(land, i * 0.02, 0.72 + i * 0.035)
      if (u >= 1) continue
      const a = x + d * (21 + u * (49 + i * 6)),
        b = 240 - (16 + ((i * 23 + d * 3) % 47)) * 4 * u * (1 - u)
      const n = R(((i % 3) + 2) * (1 - u * u))
      if (!n) continue
      r(c, a - n - 1, b - n - 1, 2 * n + 3, 2 * n + 3, u < 0.43 ? red : navy)
      r(c, a - n, b - n, 2 * n + 1, 2 * n + 1, u < 0.43 ? gold : brass)
      r(c, a - n, b - n, 2 * n, 1, u < 0.43 ? cream : gold)
    }
    const left = x + d * (32 + 86 * land)
    r(c, left - 23 * (1 - land), 242, 46 * (1 - land), 2, gold)
  }
}

function carriage(c, x, y, w) {
  // Beveled door leaves with a pair of narrow green carriage windows.
  for (const side of sides) {
    const a = x + (side < 0 ? -54 : 0) + side * w
    r(c, a, y - 62, 54, 124, dark)
    r(c, a + 2, y - 60, 50, 120, navy)
    r(c, a + 4, y - 58, 46, 116, plum)
    r(c, a + 4, y - 58, 46, 2, lilac)
    r(c, a + 7, y - 50, 40, 48, dark)
    r(c, a + 9, y - 48, 36, 44, '#198b96')
    r(c, a + 9, y - 48, 36, 6, mint)
    for (let i = 0; i < 3; i++) line(c, a + 10 + i * 7, y - 24, a + 24 + i * 7, y - 40, ice, 2)
    for (const b of [y + 8, y + 48]) r(c, a + 7, b, 40, 3, brass)
    for (let i = 0; i < 4; i++) r(c, a + 12 + i * 9, y + 14, 4, 28, navy)
    r(c, a + 24 - side * 20, y + 4, 5, 15, gold)
    r(c, a + 24 - side * 20, y + 4, 2, 8, cream)
  }
}

function conductor(c, e, p, draw) {
  const { x, y } = e
  const opening = R(54 * ease(p, 0.21, 0.52))
  const span = R(65 * ease(p, 0.01, 0.2) * (1 - ease(p, 0.61, 0.81)))
  const pose = () =>
    draw(x + R(18 * (1 - ease(p, 0.34, 0.68))), y - R(11 * sin(PI * ease(p, 0.36, 0.86))))
  if (span) {
    c.save()
    c.beginPath()
    c.rect(x - 54, y - span, 108, span * 2)
    c.clip()
    r(c, x - 54, y - 65, 108, 130, dark)
    r(c, x - 51, y - 62, 102, 124, '#198b96')
    r(c, x - 45, y - 57, 90, 114, mint)
    r(c, x - 41, y - 54, 82, 108, cream)
    if (opening && opening < 54) pose()
    carriage(c, x, y, opening)
    c.restore()
    for (const d of sides) r(c, x - 54, y + d * span - 1, 108, 2, gold)
  }
  if (opening === 54) pose()
  for (let i = 0; i < 10; i++) {
    const u = part(p, 0.36 + i * 0.024, 0.77 + i * 0.024)
    if (u <= 0 || u >= 1) continue
    const d = i % 2 ? 1 : -1,
      a = x + d * (51 + u * (39 + i)),
      b = y + 28 - i * 5 + 87 * u * u - 46 * sin(u * PI)
    const h = R((2 + 3 * abs(cos(u * 9 + i))) * (1 - u ** 5))
    if (!h) continue
    r(c, a - 9, b - h - 1, 19, 2 * h + 3, dark)
    r(c, a - 8, b - h, 17, 2 * h + 1, i % 3 ? gold : mint)
    r(c, a - 5, b - 1, 6, 2, navy)
    r(c, a + 3, b - h, 1, 2 * h, cream)
    r(c, a + 5, b - 1, 3, 3, dark)
  }
}

// Seam Ripper cuts through the center of a woven cocoon. The two sides
// peel away from the cut and unravel into separate loose lengths of silk.
function loom(c, e, p, draw) {
  const x = e.x,
    y = e.y + 34 - R(148 * (1 - ease(p, 0, 0.27)))
  const rip = part(p, 0.26, 0.46)
  const fall = part(p, 0.4, 0.83)
  const rise = ease(p, 0.34, 0.84)
  const opening = R(49 * ease(p, 0.3, 0.58))
  if (rip > 0) {
    c.save()
    c.globalAlpha *= ease(p, 0.26, 0.39)
    draw(x, y - R(34 * rise + 19 * sin(PI * rise)))
    c.restore()
  }
  for (const d of sides) {
    const cx = x + d * opening,
      cy = y + R(180 * fall ** 2)
    const end = cy - 39 - R(290 * ease(p, 0.36, 0.8))
    if (end >= 0) line(c, x + d * 11, 0, cx, end, lilac, 2)
    if (end >= -6) line(c, x + d * 9, 0, cx - d * 4, end + 6, mint)
    if (fall < 1) {
      c.save()
      c.globalAlpha *= 1 - ease(fall, 0.58, 0.94)
      for (let j = -42; j <= 42; j++) {
        const w = R(33 * sqrt(1 - (j / 43) ** 2)),
          a = cx + (d < 0 ? -w : 0)
        const tooth = d * (3 - abs(((j + 42) % 12) - 6)) * rip
        r(c, a + tooth - 1, cy + j, w + 2, 1, dark)
        r(c, a + tooth + 1, cy + j, w - 2, 1, (j + 42) % 9 < 4 ? plum : navy)
        r(c, cx + d * (w - 5) + tooth, cy + j, 2, 1, lilac)
        const k = (j + 42) % 14
        r(c, cx + d * R(3 + (abs(7 - k) * (w - 5)) / 8) + tooth, cy + j, 3, 1, k < 7 ? rose : lilac)
        if (j + 42 < rip * 84) r(c, cx + tooth, cy + j, 2, 1, mint)
      }
      glint(c, cx, cy - 42 + 84 * rip, R(7 * sin(rip * PI)), cream)
      c.restore()
    }
    // Each silk end follows a different curl as it comes off its bobbin.
    for (let k = 0; k < 4; k++) {
      const t = part(p, 0.38 + k * 0.038, 0.77 + k * 0.058)
      if (!t || t === 1) continue
      let u = cx,
        v = y + 12 * k - 26 + 99 * t * t
      for (let i = 1; i < 15; i++) {
        const a = cx + d * R(i * t * 5 + sin(k + 2 * PI * t) * 7),
          b = v + R(3 * sin(i * 0.42 + 7 * t + k))
        if (i > 14 * t) line(c, u, v, a, b, k % 2 ? mint : lilac, 2)
        u = a
        v = b
      }
    }
  }
}

// Dead Ringer swings from a chain. Two successive strikes throw arcs
// of brass sound outwards, the second smaller as the swing loses energy.
function bells(c, e, p, draw) {
  const d = e.x > 256 ? 1 : -1
  const t = part(p, 0.1, 0.92)
  const angle = d * 1.03 * cos(PI * t * 3) * (1 - t) ** 2
  const length = 154
  const x = e.x + R(sin(angle) * length)
  const y = e.y + R((cos(angle) - 1) * length)
  chains(c, x, y - 19 - R(130 * ease(p, 0.69, 0.96)), angle)
  let light = 0
  for (let i = 0; i < 2; i++) {
    const u = part(p, 0.24 + i * 0.27, 0.68 + i * 0.27)
    if (!u || u === 1) continue
    light = max(light, 1 - 4 * u)
    c.save()
    c.globalAlpha *= 1 - u * u
    for (const side of sides) {
      const radius = R(34 + u * (i ? 59 : 91))
      for (let k = 0; k < 3; k++) {
        const a = radius - k * 9
        let lastX = e.x + side * R(a * cos(-0.72)),
          lastY = e.y + R(a * sin(-0.72))
        for (let n = 1; n <= 12; n++) {
          const phi = (n - 6) * 0.12
          const u = e.x + side * R(a * cos(phi)),
            v = e.y + R(a * sin(phi))
          line(c, lastX, lastY, u, v, k === 1 ? cream : gold, k === 1 ? 2 : 1)
          lastX = u
          lastY = v
        }
      }
      glint(c, e.x + side * radius, e.y, R(5 * (1 - u)), lemon)
    }
    c.restore()
  }
  draw(x, y, { flash: light })
}

function sovereign(c, x, y, w) {
  // Scanline a turning sovereign so its milled edge remains visible
  // even at the thinnest point of its spin.
  for (let j = -42; j <= 42; j++) {
    const half = R(w * sqrt(1 - (j / 42) ** 2))
    r(c, x - half - 4, y + j - 1, 2 * half + 9, 3, dark)
  }
  for (let j = -42; j <= 42; j++) {
    const half = R(w * sqrt(1 - (j / 42) ** 2))
    r(c, x - half - 2, y + j, 2 * half + 5, 1, j % 4 ? brass : rust)
    r(c, x - half - 2, y + j, 2 * half + 1, 1, j < -26 ? lemon : gold)
    r(c, x - half + 2, y + j, 2 * half - 7, 1, j < -27 ? gold : brass)
    r(c, x - half + 4, y + j, 2 * half - 11, 1, j < -24 ? lemon : gold)
    if (half > 9)
      r(c, x - half + 6, y + j, 2 * half - 15, 1, j < -28 ? gold : j > 26 ? brass : lemon)
  }
  if (w < 12) return
  // The crown engraved into the coin matches the one on his helmet.
  for (let i = -19; i <= 19; i++) {
    const a = x + R((i * w) / 36)
    const rise = max(8, 22 - abs(i) * 1.5, abs(i) * 1.6 - 14)
    r(c, a, y - rise, 2, rise + 8, brass)
    r(c, a, y - rise + 3, 2, rise + 4, rust)
    r(c, a, y + 11, 2, 4, rust)
  }
  for (let i = -6; i <= 6; i++) r(c, x - 3 + abs(i) * 0.5, y + i, 7 - abs(i), 1, rose)
  glint(c, x - 1, y - 4, 4, cream)
}

function midas(c, e, p, draw) {
  const { x, y } = e
  const spin = ease(p, 0, 0.45)
  const bust = part(p, 0.42, 0.93)
  const top = y + 27 + R(190 * (1 - spin) - 31 * sin(PI * spin))
  const rise = ease(p, 0.42, 0.88)
  const width = R(4 + 34 * abs(cos(PI * 3 * spin)))
  if (bust < 0.26) sovereign(c, x, top - R(158 * ease(bust, 0, 0.26)), width)
  if (bust > 0) draw(x, top - R(rise * 27 + 15 * sin(PI * rise)), { flash: max(0, 1 - bust * 6) })
  if (!bust || bust === 1) return
  for (let i = 0; i < 17; i++) {
    const phi = (i * PI * 2) / 17
    const a = x + cos(phi) * (35 + (72 + (i % 3) * 8) * bust)
    const b = top + sin(phi) * (35 + 79 * bust) + 105 * bust * bust
    const w = 1 + R(abs(cos(phi + 12 * bust)) * 5 * (1 - bust ** 3))
    const h = R(6 * (1 - bust ** 3))
    if (!h) continue
    for (let j = -h; j <= h; j++) {
      const span = R(w * sqrt(1 - (j / (h + 1)) ** 2))
      r(c, a - span - 1, b + j, 2 * span + 3, 1, dark)
      r(c, a - span, b + j, 2 * span + 1, 1, brass)
      r(c, a - span, b + j, 2 * span, 1, j === -h ? cream : j > h - 2 ? brass : gold)
    }
    if (w > 2) r(c, a - 1, b - h + 2, 2, 2 * h - 4, rust)
    glint(c, a - w, b - h, R(6 * (1 - bust)), lemon)
  }
}

const entrances = { kestrel, kiln, conductor, loom, bells, mint: midas }

export function returnEntrance(c, g, e, p, draw) {
  const animate = entrances[e.guardian || g.job]
  if (!animate || p >= 1) return draw()
  animate(c, e, p, draw)
}
