import { rect as r, line as l, disk, R, random, canvas } from './ink.js'
import { horizon } from './horizon.js'
import { farLines } from './far-lines.js'
import { insertCut } from './scanline.js'

// Six continuous panoramas. The two spare margins in each strip are folded
// back into its ends, so even a tall tree can straddle the repeat boundary.
const { sin, cos, sqrt, abs, max, min, floor, PI } = Math
const tau = 2 * PI
const mod = (a, b) => a - b * floor(a / b)
const wrap = (x) => mod(x + 250, 1024) - 250
function panorama([top, bottom], paint) {
  const side = 160
  const b = canvas(1024 + 2 * side, bottom - top, (c) => {
    c.translate(side, -top)
    paint(c)
  })
  return canvas(1024, bottom - top, (c) => {
    c.drawImage(b, -side, 0)
    c.drawImage(b, -side - 1024, 0)
    c.drawImage(b, 1024 - side, 0)
  })
}
// Scanline filling keeps all sloped facets aligned to the artwork's pixel grid.
function poly(c, x, y, ink, coords) {
  const points = []
  for (let i = 0; i < coords.length; i += 2) points.push([R(coords[i] + x), R(coords[i + 1] + y)])
  const top = min(...points.map((p) => p[1])),
    bottom = max(...points.map((p) => p[1]))
  const cuts = []
  for (let v = top; v < bottom; v++) {
    let count = 0
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[i],
        [u, w] = points[j]
      if (b > v !== w > v) insertCut(cuts, count++, R(a + ((v - b) * (u - a)) / (w - b)))
    }
    for (let k = 0; k + 1 < count; k += 2) r(c, cuts[k], v, cuts[k + 1] - cuts[k] + 1, 1, ink)
  }
}
function ellipse(c, x, y, w, h, col) {
  for (let i = -h; i <= h; i++) {
    // Sample at the outer edge of the last pixel. Otherwise the top and
    // bottom rows of every sun, halo and jellyfish collapse to a lone dot.
    const dx = floor((w + 0.5) * sqrt(1 - (i * i) / (h + 0.5) ** 2))
    r(c, x - dx, y + i, 2 * dx + 1, 1, col)
  }
}
export function orb(c, x, y, radius, col) {
  ellipse(c, x, y, radius, radius, col)
}
function glow(c, x, y, size, col) {
  const a = c.globalAlpha
  c.globalAlpha = a * 0.095
  for (const q of [1, 0.76, 0.45, 0.29, 0.18]) orb(c, x, y, R(size * q), col)
  c.globalAlpha = a
}
function spark(c, x, y, n, col) {
  r(c, x - n, y, n * 2 + 1, 1, col)
  r(c, x, y - n, 1, n * 2 + 1, col)
}
function sky(c, colors) {
  const g = c.createLinearGradient(0, 0, 0, 250)
  for (const [i, col] of colors.entries()) g.addColorStop(i / (colors.length - 1), col)
  r(c, 0, 0, 512, 288, g)
}
function ridge(c, f, y, amp, ink, lit, phase = 0) {
  for (let x = 0; x < 1024; x++) {
    const k = (x * tau) / 1024
    let v = R(
      y + amp * (sin(k * 6 + phase) * 0.55 + sin(k * 13 + 1) * 0.32 + cos(k * 25) * 0.1) + f() * 2,
    )
    r(c, x, v, 1, 290 - v, ink)
    if (lit) r(c, x, v, 1, 2 + sin(x * 0.06), lit)
  }
}
function cable(c, x, y, span, sag, col) {
  for (let j = 0; j <= span; j++) {
    const u = j / span
    r(c, x + j, y + u * (1 - u) * sag * 4, 1, 1, col)
  }
}

// Midnight Reef. Both bays of the tunnel have a whale and a shoal
// passing behind the reef. Stalks are kept out of the upper sea lanes.
function ocean(c, f) {
  sky(c, ['#62e2ca', '#2aafbd', '#1b799f', '#214b82', '#172650'])
  for (let i = 0; i < 18; i++) {
    const x = f() * 700 - 50,
      w = 4 + f() * 51
    poly(c, x, 0, '#baffe419', [0, 0, w, 0, w - 82, 155, -124, 204])
  }
  for (let j = 0; j < 70; j++) {
    const x = f() * 512,
      y = 8 + f() * 33
    r(c, x, y, 5 + f() * 27, 1, '#caffee39')
  }
}
function fan(c, x, y, h, ink, lit) {
  for (let k = -2; k <= 2; k++) {
    let sx = x,
      sy = y
    for (let j = 1; j <= 4; j++) {
      const nx = x + k * h * j * 0.072 + sin(j * 3 + k) * h * 0.08,
        ny = y - (1 - abs(k) * 0.18) * j * h * 0.25
      l(c, sx, sy, nx, ny, ink, 3)
      if (j >= 2) {
        const dir = sin(j + k) > 0 ? 1 : -1
        l(c, nx, ny, nx + dir * 5, ny - 2, ink, 2)
        l(c, nx + dir * 5, ny - 2, nx + dir * 6, ny - 7, ink, 2)
        r(c, nx + dir * 6, ny - 7, 2, 2, lit)
      }
      sx = nx
      sy = ny
    }
  }
}
function reef(c, f, near) {
  const ink = near ? '#182a57' : '#215580',
    tint = near ? '#174567' : '#216c8f',
    floorY = near ? 233 : 208
  ridge(c, f, floorY, 19, ink, tint, near ? 0 : 2)
  for (let i = 0; i < 20; i++) {
    const x = i * 51 + f() * 35,
      y = R(floorY - 8 - f() * 15)
    for (let q = 0; q < 5; q++) {
      const bottom = y + 23,
        k = x + q * 5,
        height = R(f() * 51 + 24)
      for (let j = 0; j < height; j++) {
        const u = k + sin(j * 0.18 + i) * 3 + j * 0.08,
          w = max(1, 3 + sin(j * 0.39 + q) * 2 - (j / height) * 1.2)
        r(c, u, bottom - j, w, 1, tint)
        if (j % 6 === 0) l(c, u, bottom - j, u + sin(j) * 7, bottom - j - 6, tint, 2)
      }
    }
    if (i % 2 === 0)
      fan(c, x, y + 4, 24 + f() * 39, near ? '#834385' : '#285286', near ? '#cf6597' : '#25769b')
    for (let q = 0; q < 4; q++) {
      const xx = x + q * 10,
        v = y + f() * 14
      ellipse(c, xx, v + 5, 11, 9, tint)
      ellipse(c, xx, v + 11, 13, 12, ink)
    }
    if (i % 3 === 1)
      for (let j = 0; j < 5; j++) {
        const v = y + 12 - j * 2,
          u = x + j * 4
        r(c, u, v, 4, 12 + j * 2, near ? '#14647b' : '#237593')
        ellipse(c, u + 1, v, 3, 1, near ? '#42a5a1' : '#2a89a1')
        r(c, u, v, 2, 1, ink)
      }
  }
  ridge(c, f, floorY + 5, 11, ink)
}
function distantReef(c, f) {
  for (const x of [62, 419, 547, 800, 930]) {
    const h = R(70 + f() * 84)
    for (let j = 0; j < h; j++) {
      const w = R(18 + f() * 2 + sin(j * 0.23) * 2 + j * j * 0.004)
      r(c, x - w, j + 224 - h, w * 2, 1, '#236d915e')
    }
    for (let i = 0; i < 5; i++) ellipse(c, x + f() * 29 - 16, 224 - h + f() * 15, 10, 9, '#237996')
  }
}
function whale(c, x, y, t, s) {
  const tail = sin(t * 1.22) * 7
  const back = '#19507a',
    belly = '#26789b',
    light = '#3d92aa'
  const shape = (col, xy) =>
    poly(
      c,
      x,
      y,
      col,
      xy.map((n) => n * s),
    )
  // Paired flukes and the narrow caudal peduncle.
  shape(back, [
    -57,
    -3,
    -81,
    -4 + tail,
    -93,
    -21 + tail,
    -85,
    -20 + tail,
    -75,
    -11 + tail,
    -62,
    -15 + tail,
    -64,
    -9 + tail,
    -74,
    -3 + tail,
    -57,
    5,
  ])
  shape(
    back,
    [
      -58, -4, -40, -9, -33, -16, -29, -17, -30, -11, -4, -17, 28, -19, 48, -17, 62, -12, 70, -5,
      70, 2, 63, 10, 50, 15, 19, 16, -17, 11, -42, 3, -59, 3,
    ],
  )
  shape(belly, [0, 9, 32, 10, 61, 5, 70, 1, 63, 10, 50, 15, 19, 16, -12, 12])
  shape(light, [-34, -10, -4, -17, 28, -19, 48, -17, 62, -12, 47, -15, 20, -17, -4, -15])
  shape(back, [4, 5, 19, 8, -4, 24, -23, 29, -11, 16])
  l(c, x + 9 * s, y + 9 * s, x - 21 * s, y + 27 * s, belly)
  r(c, x + 46 * s, y, 2, 1, '#72c6ca')
  for (let k = 0; k < 9; k++)
    l(c, x + (31 + k * 3) * s, y + 10 * s, x + (34 + k * 3) * s, y + (15 - max(0, k - 5)) * s, back)
  for (let k = 0; k < 14; k++)
    r(c, x + (k * 3 - 28) * s, y + (sin(k * 23) * 4 - 5) * s, 2, 1, belly)
}
function shoal(c, t, d) {
  for (let j = 0; j < 2; j++) {
    const x = wrap(266 + j * 514 - d * 0.026 + t * 9),
      y = 79 + sin(t * 0.4 + j) * 7 + 17 * j
    if (x < 640 && x > -95) whale(c, R(x), R(y), t + j, j ? 0.78 : 1)
  }
  for (let j = 0; j < 3; j++)
    for (let n = 0; n < 13; n++) {
      const x = wrap(43 + j * 334 + n * 6 - d * 0.062 + t * 8)
      if (x < -6 || x > 520) continue
      const y = 115 + j * 16 + sin(n * 42) * 12 + sin(t * 1.2 + n * 0.18) * 5
      r(c, x, y, 5, 2, '#22638a')
      r(c, x - 1, y, 1, 1, '#22638a')
      r(c, x + 2, y, 2, 1, '#4197a9')
      r(c, x - 2, y - 1, 1, 3, '#21638e')
    }
}
function jelly(c, x, y, t) {
  const wobble = sin(t * 2.3),
    w = R(11 + wobble)
  const bell = '#64c5c7',
    rim = '#a0ecda',
    violet = '#6372b2'
  // Join the samples so the fast-moving ends never shed stray pixels.
  for (let k = -2; k <= 2; k++) {
    const root = x + k * 3
    let last = root
    for (let i = 2; i <= 20 + k * 4; i += 2) {
      const u = root + R(sin(t * 2 + k + i * 0.33) * (i * 0.16))
      l(c, last, y + i, u, y + i + 2, k % 2 ? bell : violet)
      last = u
    }
  }
  ellipse(c, x, y, w, 6, violet)
  ellipse(c, x, y - 2, w, 7, bell)
  ellipse(c, x - 1, y - 4, w - 3, 5, rim)
  ellipse(c, x + 1, y - 2, w - 4, 5, bell)
  ellipse(c, x, y + 2, w, 3, rim)
  ellipse(c, x, y + 3, w - 1, 2, violet)
  for (let j = -1; j <= 1; j++) disk(c, x + 4 * j, y + 3, 1, rim)
}
function medusae(c, t, d) {
  for (let j = 0; j < 4; j++) {
    const x = wrap(121 + j * 256 - d * 0.16 + sin(t * 0.6 + j) * 8)
    if (x > -15 && x < 530) jelly(c, R(x), 123 + (j % 2) * 24 + R(sin(t + j * 7) * 11), t + j)
  }
  for (let i = 0; i < 29; i++) {
    const x = mod(81 + i * 31 - d * 0.33 + 3 * sin(t + i), 530) - 9,
      y = mod(i * 73 - t * (7 + (i % 5)), 253)
    if (i % 4) r(c, x, y, 1, 1, '#84d9d4')
    else {
      disk(c, x, y, 2, '#4797bc')
      disk(c, x, y + 1, 1, '#226b96')
      r(c, x - 1, y - 1, 1, 1, '#a2dcd2')
    }
  }
}

// Glowcap Grove. Tall caps have ribbed undersides, hanging moss,
// and a crown of softly lit nodules. The understory uses smaller fans.
function canopy(c, f) {
  sky(c, ['#171437', '#303060', '#58488a', '#267081', '#14294b'])
  for (const x of [132, 355]) glow(c, x, 102, 115, '#615bb1')
}
function cap(c, x, y, w, h, ink, light, bloom, stem, f) {
  const height = R(w * 0.55),
    curve = 6 + f() * 12,
    lean = f() - 0.5
  for (let j = 0; j < h; j++) {
    const u = x + sin(j * 0.04) * curve * 0.45 + j * lean * 0.18,
      thick = R(w * (0.11 + 0.2 * (j / h) ** 4) + sin(j * 0.12))
    r(c, u - thick, y + j, thick * 2, 1, stem)
    r(c, u - thick + 1, y + j, 2, 1, ink)
    r(c, u + thick - 2, y + j, 2, 1, light)
    if (j < h * 0.34) r(c, u + thick - 2, y + j, 1, 1, bloom)
  }
  glow(c, x, y, w * 1.2, light)
  const arc = R(w * 0.17)
  ellipse(c, x, y, w, arc, ink)
  ellipse(c, x, y - 1, w - 2, arc, bloom)
  ellipse(c, x, y, w - 4, arc - 1, light)
  for (let j = -10; j <= 10; j++) {
    const v = j / 10
    l(c, x, y - 3, x + v * w * 0.9, y + arc * sqrt(1 - v * v) - 1, ink)
  }
  for (let j = -w; j <= w; j++) {
    const a = abs(j / w),
      size = R((1 - a ** 1.6) ** 0.85 * height + 1 + sin(j * 0.17) * 1.5),
      yy = R(y - sin(a * PI) * 3)
    r(c, x + j, yy - size, 1, size, ink)
    r(c, x + j, yy - size, 1, max(1, R(size * (0.27 - j * 0.004))), light)
    r(c, x + j, yy - size, 1, 1, bloom)
    if (j % 5 !== 0) r(c, x + j, yy - 1, 1, 1, bloom)
  }
  for (let j = 0; j < w / 4; j++) {
    const a = f() * 1.68 - 0.84,
      b = -((1 - abs(a) ** 1.6) * height * (0.18 + f() * 0.7)) + y - 4
    ellipse(c, x + a * w, b, 1 + floor(f() * 3), 1, bloom)
  }
  for (let j = -2; j <= 2; j++) {
    const a = x + j * w * 0.38,
      u = y + arc * 0.85,
      h = R(f() * 18)
    l(c, a, u, a, u + h, ink)
    r(c, a - 1, u + h, 3, 3, light)
    r(c, a, u + h + 2, 1, 2, bloom)
  }
}
function jungle(c, f, near) {
  const col = near ? '#22224a' : '#313564',
    edge = near ? '#2e4669' : '#474775'
  for (let j = 0; j < 8; j++) {
    const x = j * 128 + 30
    for (let y = 0; y < 259; y++) {
      const u = x + sin(y * 0.034 + j) * 8
      r(c, u, y, 11 + sin(y * 0.043) * 6, 1, col)
      r(c, u + 1, y, 2, 1, edge)
    }
    for (let k = 0; k < 4; k++) {
      const dx = x + 12 + k * 11,
        h = f() * 70 + 15
      l(c, dx, 0, dx, h, col)
      for (let n = 0; n < 6; n++) {
        const a = h - n * 7,
          s = n % 2 ? 1 : -1
        l(c, dx, a, dx + s * 4, a - 3, edge, 2)
      }
    }
    for (let i = 0; i < 17; i++)
      disk(c, x - 33 + i * 9, R(sin(i * 0.35) * 11), 13 + floor(f() * 16), col)
  }
  if (!near) {
    for (let j = 0; j < 15; j++) {
      const y = R(93 + f() * 85)
      cap(
        c,
        j * 68 + 32,
        y,
        20 + floor(f() * 25),
        240 - y,
        '#524286',
        '#645b9b',
        '#8087bf',
        '#424577',
        f,
      )
    }
  }
}
function spires(c, f) {
  for (const [x, y, w, blue] of [
    [65, 94, 51],
    [146, 157, 31, 1],
    [317, 108, 70, 1],
    [399, 145, 30],
    [535, 137, 34],
    [584, 101, 61, 1],
    [735, 130, 46],
    [886, 92, 56],
    [933, 150, 32, 1],
  ]) {
    cap(
      c,
      x,
      y,
      w,
      260 - y,
      blue ? '#24537a' : '#693d89',
      blue ? '#268b9b' : '#bd569e',
      blue ? '#7de9c8' : '#ffbdac',
      '#3e3064',
      f,
    )
  }
}
function ferns(c, f) {
  ridge(c, f, 227, 20, '#151d3b', '#245163')
  for (let j = 0; j < 28; j++) {
    const x = f() * 1024,
      y = R(218 + f() * 22)
    for (let k = -4; k <= 4; k++) {
      const a = k * 0.37,
        h = 13 + f() * 25
      poly(c, x, y, k % 2 ? '#1e4759' : '#1f3657', [
        0,
        0,
        sin(a) * h * 0.55 - 4,
        -cos(a) * h * 0.6,
        sin(a) * h,
        -cos(a) * h,
        sin(a) * h * 0.6 + 3,
        -cos(a) * h * 0.6,
      ])
    }
  }
  for (let j = 0; j < 10; j++)
    cap(
      c,
      j * 102 + 15,
      195 + floor(f() * 42),
      13 + floor(f() * 10),
      56,
      '#442d66',
      '#6852a4',
      '#969ee9',
      '#392754',
      f,
    )
}
function spores(c, t, d) {
  for (let i = 0; i < 65; i++) {
    const x = mod(i * 77 - d * ((i % 4) * 0.071 + 0.14) + sin(t + i) * 7, 522) - 5,
      y = mod(i * 41 - t * (8 + (i % 5)), 240) + 12
    r(c, x, y, i % 4 ? 1 : 2, 1, sin(i + t * 2) > 0.65 ? '#ffdf99' : '#68b0a4')
    if (i % 7 === 0) disk(c, x, y, 3, '#ffe28e18')
  }
}
// Sunless Court. A dark disk is surrounded by a strip of amber corona.
// Patches of broken masonry leak bright water into the clouds below.
function eclipse(c, f) {
  sky(c, ['#181432', '#49306b', '#bc577f', '#ed9269', '#ffcd81'])
  for (let i = 0; i < 100; i++) {
    const x = R(512 * f()),
      y = R(139 * f())
    if (i % 12) spark(c, x, y, 0, '#ffdab1')
    else spark(c, x, y, 1, '#ffdbc6')
  }
  const x = 312,
    y = 83
  glow(c, x, y, 156, '#ff734a')
  for (let j = 0; j < 60; j++) {
    const a = f() * tau,
      k = 37 + f() * 23
    l(c, x + cos(a) * 36, y + sin(a) * 36, x + cos(a) * k, y + sin(a) * k, '#ffaf6248')
  }
  orb(c, x, y, 41, '#ef7859')
  orb(c, x, y, 39, '#ffc66b')
  orb(c, x, y, 37, '#fff6bd')
  orb(c, x - 1, y - 2, 35, '#261541')
  for (let i = 0; i < 3; i++) {
    const k = 51 + i * 3
    for (let dir of [-1, 1]) l(c, x + dir * k, y + 16, x + dir * 30, y + 16, '#ffc06355')
  }
  spark(c, x + 27, y + 25, 6, '#ffef9f')
  spark(c, x + 27, y + 25, 3, '#fffdd9')
}
function bank(c, x, y, n, ink, shade, edged) {
  const lobes = []
  for (let j = 0; j < n; j++) {
    const z = j / (n - 1),
      w = 8 + sin(j * 3 + x) * 4 + sin(PI * z) ** 2 * 12
    lobes.push([R(x + (j - n * 0.5) * 7), R(w), R(w * (0.65 + 0.27 * cos(j * 1.43 + x)))])
  }
  for (let i = R(x - n * 4.5); i <= x + n * 4.5; i++) {
    let h = 0
    for (const [u, w, height] of lobes) {
      const dx = (i - u) / w
      if (abs(dx) < 1) h = max(h, R(height * sqrt(1 - dx * dx)))
    }
    if (!h) continue
    const z = R(sin(i * 0.19) * 1.5)
    r(c, i, y - h, 1, h + 1, edged)
    r(c, i, y - h + 2, 1, h + 1, ink)
    r(c, i, y - h * 0.45 + z, 1, h * 0.45 + 4 - z, shade)
  }
  r(c, x - n * 3.4, y + 6, n * 6.7, 1, shade)
  r(c, x - n * 2.8, y + 9, n * 5.2, 1, edged)
}
function haze(c, f) {
  for (let j = 0; j < 5; j++) {
    const x = 117 + 204 * j,
      y = 142 + R(f() * 55)
    bank(c, x, y, 20, '#ee9376', '#d16970', '#ffbd83')
  }
  for (let j = 0; j < 80; j++)
    r(c, f() * 1024, 123 + f() * 116, 8 + f() * 64, f() > 0.5 ? 1 : 2, '#ffdca85a')
}
function pillar(c, x, y, h, w, ink, side, lip) {
  r(c, x - w, y - h, w * 2, h + 4, ink)
  r(c, x - w, y - h, w - 1, h, side)
  r(c, x - w, y - h, 1, h, lip)
  if (w >= 4) {
    r(c, x + 1, y - h, 1, h, side)
    r(c, x - w + 2, y - h, 1, h, ink)
  }
  for (let i = 0; i < 2; i++) {
    const u = x - w - 3 + i,
      v = y - h + 3 * i
    r(c, u, v, 2 * w + 6 - i * 2, 3, ink)
    r(c, u, v, w + 4, 1, lip)
    r(c, u, y - i * 3, 2 * w + 6 - i * 2, 3, ink)
    r(c, u, y - i * 3, w + 4, 1, side)
  }
}
function platform(c, x, y, w, ink, side, lip, f) {
  r(c, x, y, w, 6, ink)
  for (let i = 0; i < w; i += 3) {
    const h = R((0.4 + 0.38 * cos(((i - w / 2) * 5) / w)) * w * (0.29 + f() * 0.41))
    r(c, x + i, y, 4, h, ink)
    if (f() < 0.55) r(c, x + i, y, 2, h, side)
    if (f() < 0.18) r(c, x + i, y + h + 3, 1, 4, lip)
  }
  r(c, x - 2, y, w + 4, 5, side)
  r(c, x - 2, y, w + 4, 1, lip)
  r(c, x - 2, y + 2, w + 4, 1, ink)
}
const courts = [
  [57, 108, 84],
  [236, 173, 53],
  [444, 99, 69],
  [607, 130, 75],
  [795, 89, 63],
  [951, 152, 73],
]
function islands(c, f) {
  for (const [x, y, w] of courts) {
    const ink = '#693064',
      side = '#9b4c72',
      lip = '#ffbb7a'
    platform(c, x - w / 2, y, w, ink, side, lip, f)
    const count = w > 70 ? 4 : 3
    for (let j = 0; j < count; j++) {
      const u = x + (j - (count - 1) * 0.5) * 15
      pillar(c, u, y - 3, 33, 3, ink, side, lip)
    }
    const a = R(w * 0.42)
    r(c, x - a, y - 42, a * 2, 7, ink)
    r(c, x - a - 1, y - 43, a * 2 + 2, 2, lip)
    poly(c, x, y - 44, side, [-a, 1, -4, -11, 5, -11, a, 1])
    poly(c, x, y - 44, ink, [-a + 8, 1, -2, -8, 2, -8, a - 8, 1])
    r(c, x - 1, y - 65, 2, 19, ink)
    spark(c, x, y - 61, 3, lip)
  }
}
function streams(c, t, offset) {
  for (const [x, y, w] of courts) {
    const u = wrap(x + offset - w * 0.25)
    if (u < -18 || u > 512) continue
    r(c, u, y + 2, 7, 247 - y, '#ffde9971')
    r(c, u + 1, y + 2, 1, 247 - y, '#ffc993')
    for (let i = 0; i < 10; i++)
      r(c, u + (i % 8), y + 3 + mod(i * 13 + t * 45, 246 - y), 1, 8, '#ffe4ad')
  }
}
function court(c, f) {
  for (let i = 0; i < 8; i++)
    bank(c, i * 128 + 31, 218 + R(f() * 20), 17, '#b45777', '#924374', '#ee936e')
  for (const [x, y] of [
    [161, 148],
    [369, 210],
    [519, 201],
    [702, 146],
    [916, 221],
  ]) {
    const ink = '#42214e',
      side = '#623360',
      lip = '#cd7369'
    const h = y < 180 ? 76 : 41
    platform(c, x - 37, y, 74, ink, side, lip, f)
    pillar(c, x - 21, y - 4, h, 6, ink, side, lip)
    pillar(c, x + 21, y - 4, h, 6, ink, side, lip)
    if (h > 45) {
      r(c, x - 33, y - h - 11, 66, 9, ink)
      r(c, x - 35, y - h - 12, 70, 1, lip)
      r(c, x - 24, y - h - 16, 48, 4, side)
      r(c, x - 12, y - h - 17, 24, 1, lip)
      for (let j = -1; j <= 1; j++) {
        r(c, x + j * 9, y - h - 4, 1, 13 + 5 * (1 - abs(j)), ink)
        disk(c, x + j * 9, y - h + 9 + 5 * (1 - abs(j)), 2, lip)
      }
    }
    r(c, x - 26, y - h + 3, 9, h * 0.55, '#a03e60')
    r(c, x - 24, y - h + 3, 1, h * 0.53, '#ee986b')
    r(c, x - 26, y - h + 5, 9, 1, '#ffbc72')
  }
}
function columns(c, f) {
  for (let i = 0; i < 16; i++) {
    const x = 30 + i * 64
    pillar(c, x, 247, 18 + R(f() * 31), 4, '#2d1b42', '#60305a', '#dd7368')
    cable(c, x, 225, 64, 11, '#322042')
  }
}

// Prism Quarry. The vein angles vary with the seam, and each crystal
// has separate front and side faces, a point cut and an internal reflection.
function gem(c, x, y, h, w, lean, p) {
  const [back, face, edge, sheen] = p
  const a = lean / 2,
    b = lean,
    d = lean * 0.78
  poly(c, x, y, back, [-w, 0, d - w, h * 0.78, b, h, d + w, h * 0.78, w, 0])
  poly(c, x, y, face, [-w, 0, d - w, h * 0.78, d - w * 0.1, h * 0.72, 0, 0])
  poly(c, x, y, edge, [d - w, h * 0.78, b, h, d - w * 0.1, h * 0.72])
  poly(c, x, y, sheen, [d - w, h * 0.78, b, h, d - w * 0.66, h * 0.775])
  poly(c, x, y, edge, [d + w, h * 0.78, d + w * 0.52, h * 0.8, w * 0.4, 0, w * 0.52, 0])
  poly(c, x, y, face, [d + w, h * 0.78, b, h, d + w * 0.52, h * 0.8])
  l(c, x - w, y, x + d - w, y + h * 0.78, edge)
  l(c, x, y, x + d - w * 0.1, y + h * 0.72, back)
  l(c, x + a * 0.7 - w * 0.78, y + h * 0.35, x + a - w * 0.3, y + h * 0.48, edge)
}
function stone(c, f) {
  sky(c, ['#171531', '#3f2870', '#724188', '#3e2b69', '#291947'])
  glow(c, 147, 133, 140, '#ca6dea')
  glow(c, 427, 152, 98, '#4a9fca')
}
const quartz = ['#55327f', '#784696', '#a55fba', '#d480e8'],
  violet = ['#362164', '#613292', '#9953b1', '#da8de3'],
  blueGem = ['#1e3263', '#3b5692', '#368db9', '#89d8d5'],
  pink = ['#672963', '#9b3578', '#d65697', '#ffacd6']
function veins(c, f) {
  for (let j = 0; j < 31; j++) {
    const x = j * 33 + 22
    gem(c, x, 248, -50 - f() * 128, 22 + f() * 17, f() * 62 - 31, quartz)
  }
}
function hanging(c, f) {
  for (let i = 0; i < 12; i++) {
    const x = i * 85 + 39
    for (let j = 0; j < 5; j++) {
      const u = R(x + j * 13 - 26),
        h = 10 + R(66 * f())
      gem(c, u, 6, h, 5 + floor(f() * 11), f() * 33 - 16, i % 3 === 1 ? blueGem : violet)
    }
    for (let j = 0; j < 9; j++) {
      const u = x - 42 + j * 11,
        h = R(f() * 19)
      disk(c, u, h, 14, '#29204e')
    }
  }
  for (let j = 0; j < 7; j++) {
    const x = j * 147 + 39,
      y = R(f() * 43 + 73)
    r(c, x, 0, 1, y, '#25193f')
    glow(c, x, y, 28, '#ffd57e')
    r(c, x - 5, y - 5, 11, 10, '#372048')
    r(c, x - 3, y - 4, 7, 8, '#cc6b54')
    r(c, x - 2, y - 2, 5, 5, '#ffcf83')
    r(c, x, y - 4, 1, 8, '#804261')
  }
}
function quarry(c, f) {
  for (let x = 0; x < 1024; x += 128) {
    // Ore trestles and diagonal bracing.
    for (const d of [-1, 1]) {
      l(c, x + d * 3, 144, x + d * 14, 249, '#2c214b', 4)
      for (let j = 0; j < 6; j++)
        l(c, x - d * (j * 2 + 3), 147 + j * 16, x + d * (j * 2 + 5), 163 + j * 16, '#2c214b', 2)
      l(c, x, 198, x + d * 42, 143, '#34244e', 3)
    }
    r(c, x, 142, 128, 4, '#2b204a')
    r(c, x, 141, 128, 1, '#cd7458')
    r(c, x, 136, 128, 1, '#35234f')
    for (let i = 0; i < 128; i += 8) r(c, x + i, 136, 1, 7, '#30204b')
  }
  ridge(c, f, 224, 15, '#211a44', '#392359')
  for (let j = 0; j < 8; j++) {
    const x = 81 + j * 128,
      y = R(237 + sin(j * 1.7) * 12),
      v = j % 3 === 1 ? pink : blueGem
    for (let i = -2; i <= 2; i++)
      gem(c, x + i * 15, y, -38 - f() * 60, 9 + f() * 8, i * 11, i % 2 ? v : violet)
  }
}
function pit(c, f) {
  ridge(c, f, 229, 13, '#171633', '#1c2244')
  for (let j = 0; j < 18; j++) {
    const x = j * 57 + 21
    for (let i = -1; i < 3; i++)
      gem(c, x + i * 6, 247, -10 - f() * 31, 4 + f() * 3, i * 8, (j + i) % 3 ? violet : blueGem)
  }
}
function carts(c, t, x) {
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const u = R(wrap(x + 122 + j * 345 + i * 28 + t * 28))
      if (u < -15 || u > 530) continue
      const p = j % 2 ? blueGem : pink
      for (let n = -1; n <= 1; n++) gem(c, u + n * 5, 132, -7 - (n === 0 ? 6 : 0), 3, n * 3 + 1, p)
      for (const dir of [-1, 1]) disk(c, u + dir * 6, 138, 3, '#231b44')
      poly(c, u, 130, '#32214c', [-12, 0, 12, 0, 9, 8, -9, 8])
      r(c, u - 12, 129, 24, 2, '#ac614f')
      r(c, u - 8, 133, 16, 1, '#704255')
      r(c, u + 6, 133, 2, 1, '#f8ab6f')
    }
  for (let i = 0; i < 7; i++)
    if (sin(t * 3.1 + i * 13) > 0.8)
      spark(c, wrap(x + i * 152 + 62), 170 + (i % 3) * 29, 2, '#cbace9')
}

// Squall Ridge. Storm shelf, layered plateaus and working turbines.
// The diffuse lightning stays inside the high cloud layer.
function storm(c, f) {
  sky(c, ['#262746', '#526385', '#89a9a9', '#f8b072', '#695477'])
  glow(c, 172, 151, 132, '#ffd06e')
  orb(c, 172, 151, 29, '#ffde93')
  for (let i = 0; i < 7; i++) r(c, 144 + R(f() * 14), 150 + i * 4, 52 - f() * 25, 1, '#f2a370')
  const layers = []
  for (let j = 0; j < 36; j++)
    layers.push([j * 15, 67 + R(sin(j * 0.49 + 1) * 9), 20 + R(f() * 24)])
  for (let i = 0; i < 512; i++) {
    let depth = 0
    for (const [x, y, h] of layers) {
      const k = (i - x) / (h * 1.35)
      if (abs(k) < 1) depth = max(depth, y + h * sqrt(1 - k * k))
    }
    const v = R(depth)
    r(c, i, 0, 1, v, '#9d8b92')
    r(c, i, 0, 1, v - 3 - sin(i * 0.1) * 2, '#66667e')
    r(c, i, 0, 1, v - 11 + sin(i * 0.07) * 6, '#4d4f71')
  }
  for (let i = 0; i < 41; i++) {
    const x = R(f() * 512),
      y = R(f() * 41 + 98)
    r(c, x, y, f() * 68, 1, '#ffce9059')
  }
}
function front(c, f) {
  for (let j = 0; j < 10; j++)
    if (j % 3 !== 2) poly(c, j * 102 + 43, 36, '#5e698438', [-92, 0, 15, 0, -34, 190, -142, 190])
  const clouds = []
  for (let j = 0; j < 32; j++) {
    const x = j * 32,
      v = 40 + sin(j * 0.63) * 13,
      h = 14 + R(f() * 22)
    clouds.push([x, v, h])
  }
  for (let i = 0; i < 1024; i++) {
    const mask = (shift, diff) => {
      let edge = 0
      for (const [x, y, h] of clouds) {
        const k = (mod(i - x + shift + 512, 1024) - 512) / (h * 1.4)
        if (abs(k) < 1) edge = max(edge, y + h * sqrt(1 - k * k))
      }
      return R(edge - diff)
    }
    const low = mask(0, 0)
    r(c, i, 0, 1, low, '#3a3c5f')
    r(c, i, 0, 1, min(mask(8, 6), low), '#333553')
    r(c, i, 0, 1, min(mask(20, 23), low), '#2a2b4c')
  }
}
function plateau(c, f, y, amp, ink, light) {
  for (let i = 0; i < 1024; i++) {
    const v = (i * tau) / 1024,
      h = R(y - amp * (0.2 + cos(v * 4) * sin(v * 5) * 0.9 + cos(v * 8) * 0.23) + f() * 1.5)
    r(c, i, h, 1, 288 - h, ink)
    r(c, i, h, 1, 3 + sin(i * 0.11) * 1.4, light)
  }
}
function moor(c, f) {
  plateau(c, f, 197, 24, '#60617b', '#b77d84')
  for (let i = 0; i < 19; i++) {
    const x = i * 54,
      y = R(152 + 14 * sin(i * 1.31))
    r(c, x, y, 1, 59, '#585978')
    disk(c, x, y, 2, '#665778')
    for (let k = 0; k < 3; k++) {
      const a = (tau * k) / 3 + i
      l(c, x, y, x + cos(a) * 13, y + sin(a) * 13, '#6b5a76')
    }
  }
}
const mills = [
  [46, 145, 24],
  [296, 111, 46],
  [367, 167, 17],
  [549, 130, 35],
  [667, 151, 23],
  [871, 119, 42],
  [956, 167, 18],
]
function windfield(c, f) {
  for (const [x, y, w] of mills) {
    const col = '#323553'
    poly(c, x, y, col, [-1, 0, 2, 0, 4, 245 - y, -3, 245 - y])
    l(c, x - 1, y, x - 3, 230, '#846471')
    r(c, x - 6, y + 7, 13, 3, col)
    for (let i = 0; i < 4; i++) r(c, x - 4, y + 17 + i * 16, 2, 7, '#cf7866')
    r(c, x, y - 5, w * 0.3, 7, col)
    r(c, x + 1, y - 5, w * 0.24, 1, '#8d6c75')
    r(c, x + w * 0.2, y - 7, 2, 2, '#f28a61')
  }
  plateau(c, f, 220, 19, '#383552', '#65516c')
  for (let j = 0; j < 10; j++) {
    const x = 87 + j * 102,
      y = R(213 + cos(j) * 4)
    r(c, x, y - 16, 34, 23, '#34324f')
    r(c, x + 2, y - 17, 18, 2, '#413955')
    r(c, x + 21, y - 19, 8, 4, '#413955')
    r(c, x + 4, y - 24, 3, 9, '#34324f')
    for (let i = 0; i < 5; i++) r(c, x + 4 + 5 * i, y - 10, 3, 3, i % 2 ? '#94636c' : '#e09b68')
  }
}
function turbines(c, x, t) {
  for (const [j, [u, y, w]] of mills.entries()) {
    const center = wrap(u + x)
    if (center < -w || center > 512 + w) continue
    for (let i = 0; i < 3; i++) {
      const a = t * (1.3 - 0.005 * w) + j * 4.7 + (i * tau) / 3,
        dx = cos(a),
        dy = sin(a)
      const size = w / 14
      poly(c, center, y, '#343453', [
        0,
        0,
        dx * w * 0.21 - dy * size,
        dy * w * 0.21 + dx * size,
        dx * w,
        dy * w,
        dx * w * 0.53 + dy * size * 0.8,
        dy * w * 0.53 - dx * size * 0.8,
      ])
      l(
        c,
        center + dx * w * 0.2 - dy * size,
        y + dy * w * 0.2 + dx * size,
        center + dx * w,
        y + dy * w,
        '#856677',
      )
      l(
        c,
        center + dx * w * 0.83,
        y + dy * w * 0.83,
        center + dx * w * 0.99,
        y + dy * w * 0.99,
        '#df856b',
      )
    }
    disk(c, center, y, 4, '#282b4c')
    disk(c, center - 1, y, 2, '#946d76')
  }
}
function fence(c, f) {
  for (let x = 0; x < 1024; x += 128) {
    r(c, x, 193, 4, 62, '#211d38')
    r(c, x - 6, 196, 19, 2, '#211d38')
    r(c, x - 9, 203, 24, 2, '#211d38')
    for (const i of [0, 7]) cable(c, x, 196 + i, 128, 12, '#29213f')
    for (const i of [-5, 9]) r(c, x + i, 193, 3, 3, '#65506c')
  }
  ridge(c, f, 236, 8, '#241e3c', '#413054')
}
function rain(c, d, t, calm) {
  if (!calm && mod(t + 1.81, 7.3) < 0.47) {
    const u = 153 + R(87 * sin(floor((t + 1.81) / 7.3) * 11.4))
    for (let j = 1; j < 11; j++) {
      const x = u + sin(j * 9.7) * 8 - j * 2,
        xx = u + sin((j + 1) * 9.7) * 8 - (j + 1) * 2
      l(c, x, j * 8, xx, j * 8 + 8, '#bbbfe1')
      l(c, x, j * 8, xx, j * 8 + 8, '#8793bc54', 3)
      if (j % 4 === 0) l(c, x, j * 8, x + 12, j * 8 + 15, '#8ca1bf')
    }
  }
  for (let i = 0; i < 73; i++) {
    const factor = 0.45 + (i % 5) * 0.055,
      x = mod(i * 31.717 - d * factor, 528),
      y = mod(i * 73.3 + t * factor * 265, 268) - 9
    l(c, x, y, x - (i % 2 ? 3 : 2), y + (i % 2 ? 8 : 5), '#a1c6d746')
  }
}

// Maple Pass. Irregular leaf clusters are painted in three tones. Rows
// of torii appear on the near shore in front of the water reflections.
function dawn(c, f) {
  sky(c, ['#245489', '#5da7c7', '#ffdb9e', '#f7b777', '#4f7b92'])
  glow(c, 114, 80, 102, '#fff0c4')
  orb(c, 114, 80, 25, '#fff5c4')
  for (let i = 0; i < 27; i++) r(c, f() * 512, f() * 65 + 76, 12 + f() * 51, 1, '#ffebbc')
}
function snowcap(c, x, y, w, h, ink, lit, f) {
  let edge = 0
  for (let j = 0; j < h; j++) {
    const k = j / h
    edge += (f() - 0.5) * 1.2
    const left = R(-w * (0.13 * k + 0.94 * k ** 1.4) + edge),
      right = R(w * (0.17 * k + 0.82 * k ** 1.3) + edge)
    const mid = R(k * (sin(j * 0.25) * 9 + cos(j * 0.12) * 7))
    r(c, x + left, y + j, right - left + 1, 1, ink)
    r(c, x + left, y + j, mid - left, 1, lit)
    if (k < 0.48) {
      const a = R(-left * max(0, 0.43 - k) * 1.8)
      r(c, x + left, y + j, a + 1, 1, '#fff0ce')
      r(c, x + left * 0.7, y + j, a * 0.71, 1, '#fff0ce')
      r(c, x + mid - 2, y + j, a + 2, 1, k < 0.23 ? '#fff0ce' : '#edba9b')
      r(c, x + right * 0.8, y + j, a * 0.3 + 1, 1, '#e7bec0')
    }
  }
}
function mount(c, f) {
  for (let j = 0; j < 9; j++)
    bank(c, j * 118 + 53, 117 + R(sin(j * 4) * 18), 13, '#ffe6bb', '#f0c9a7', '#fff4cf')
  for (let j = 0; j < 6; j++)
    snowcap(c, 145 + j * 176, 100 + f() * 23, 129, 97, '#7d83a1', '#bb8b99', f)
  for (const x of [326, 834]) snowcap(c, x, 45, 135, 144, '#686e96', '#b3818f', f)
  for (let i = 0; i < 8; i++) r(c, f() * 1024, 122 + f() * 33, 54 + f() * 84, 1, '#ffd7a3')
}
const mapleInks = [
  ['#883248', '#be4746', '#ee7642'],
  ['#ac4942', '#d76a38', '#ffb64e'],
  ['#582e47', '#993246', '#d6453c'],
  ['#452537', '#762a43', '#b83d38'],
]
function tree(c, x, y, h, colors, f) {
  const [a, b, d] = colors
  const w = R(h * 0.32),
    trunk = '#482139'
  const bend = R((f() - 0.5) * w * 0.55)
  poly(c, x, y, trunk, [
    -w * 0.13,
    0,
    bend - w * 0.07,
    -h * 0.34,
    bend + 1,
    -h * 0.83,
    bend + w * 0.06,
    -h * 0.34,
    w * 0.13,
    0,
  ])
  const groups = h > 70 ? 10 : 5
  for (let j = 0; j < groups; j++) {
    const z = j / groups,
      sign = j % 2 ? 1 : -1
    const arm = R(w * (0.74 - z * 0.47) * sign),
      u = x + bend + arm,
      v = R(y - h * (0.34 + z * 0.62) - f() * 4)
    l(c, x + bend, v + h * 0.11, u - arm * 0.32, v + 5, trunk, h > 70 ? 4 : 2)
    l(c, u - arm * 0.32, v + 5, u, v, trunk, 2)
    const size = R(w * (0.64 + f() * 0.13 - z * 0.26))
    for (let q = -size; q <= size; q++) {
      // Maple canopies grow in flattened sprays, irregular along the edge.
      const v1 = sqrt(1 - (q / size) ** 2),
        tilt = (q / size) * sign,
        z1 = R(sin(q * 0.63 + x) * size * 0.1 + f() * 3)
      const top = R(v - v1 * size * 0.52 + z1 + tilt * 2)
      const bottom = R(v + v1 * size * 0.25 + f() * 4)
      r(c, u + q, top, 1, bottom - top, a)
      r(c, u + q, top, 1, size * v1 * (0.18 + f() * 0.25), b)
      if (f() < 0.84) r(c, u + q, top, 1, v1 * size * 0.1 + f() * 2, d)
      if (f() < 0.23) r(c, u + q, top - 3 + f() * 3, 2, 1, d)
    }
    if (h > 70)
      for (let i = 0; i < 34; i++) {
        const xx = u + (f() - 0.5) * size * 2,
          yy = v + (f() - 0.5) * size * 0.39
        r(c, xx, yy, 1 + f() * 3, 1 + f(), i % 4 ? b : d)
      }
  }
}
function autumn(c, f) {
  ridge(c, f, 167, 21, '#70415e', '#96566a')
  for (let i = 0; i < 56; i++) tree(c, i * 18 + 16, 190, 25 + f() * 41, mapleInks[i % 2], f)
  r(c, 0, 181, 1024, 85, '#788a97')
  r(c, 0, 181, 1024, 2, '#563557')
  for (let i = 0; i < 170; i++) {
    const x = f() * 1024,
      v = f() * 64
    r(c, x, 185 + v, 6 + f() * 43, 1, v > 20 ? '#b4a1a1' : i % 3 ? '#b07672' : '#f6c37d')
  }
}
function gate(c, x, y, h) {
  const ink = '#41253e',
    post = '#a3343d',
    sun = '#f87945',
    w = R(h * 0.36),
    top = y - h
  for (let s of [-1, 1]) {
    const u = x + s * w
    r(c, u - 5, top, 11, h, ink)
    r(c, u - 4, top + 2, 9, h - 14, post)
    r(c, u - 4, top + 2, 2, h - 14, sun)
    r(c, u - 8, y - 15, 17, 3, ink)
    r(c, u - 8, y - 12, 17, 1, '#ba4a3c')
    r(c, u - 8, y - 4, 17, 5, ink)
    r(c, u - 11, top + 15, 23, 8, post)
  }
  r(c, x - w - 11, top + 15, 2 * w + 23, 7, post)
  r(c, x - w - 12, top + 15, 2 * w + 25, 2, sun)
  r(c, x - 4, top + 3, 9, 12, post)
  r(c, x - 2, top + 5, 6, 10, ink)
  r(c, x - 1, top + 6, 3, 8, '#ffcc74')
  for (let i = -w - 23; i <= w + 23; i++) {
    const d = R((i / (w + 23)) ** 6 * 7)
    r(c, x + i, top - 5 - d, 1, 8, ink)
    r(c, x + i, top - 6 - d, 1, 1, '#e8874d')
    if (abs(i) < w + 19) {
      r(c, x + i, top + 3 - d, 1, 5, post)
      r(c, x + i, top + 3 - d, 1, 1, sun)
    }
  }
  cable(c, x - w, top + 25, 2 * w, 10, ink)
  for (let i = -2; i <= 2; i++) {
    const u = x + R(i * w * 0.34),
      v = top + 34 - i * i
    r(c, u, v, 2, 6, '#f5c080')
    r(c, u - 1, v + 5, 2, 4, '#ffdf9d')
  }
}
function shrine(c, f) {
  for (const x of [28, 457, 555, 916]) tree(c, x, 237, 156 + R(f() * 30), mapleInks[x % 3], f)
  for (const x of [211, 711]) {
    gate(c, x, 226, 121)
    r(c, x - 62, 226, 125, 17, '#4c2940')
    for (let j = 0; j < 5; j++) {
      r(c, x - 19 - j * 3, 226 + 3 * j, 38 + 6 * j, 3, '#6f3950')
      r(c, x - 19 - j * 3, 226 + 3 * j, 38 + 6 * j, 1, '#cf6d55')
    }
  }
  r(c, 0, 225, 1024, 3, '#3c253c')
  r(c, 0, 224, 1024, 1, '#b33b3b')
  for (let i = 0; i < 32; i++) r(c, i * 32, 221, 4, 20, '#3c253c')
  ridge(c, f, 237, 9, '#57273c')
  for (let i = 0; i < 22; i++) tree(c, i * 47 + 15, 250, 23 + f() * 36, mapleInks[i % 3], f)
}
function maples(c, f) {
  ridge(c, f, 240, 8, '#311d3a', '#602542')
  for (let j = 0; j < 8; j++) {
    const x = 14 + 128 * j,
      y = 193 + R(sin(j * 7) * 6)
    r(c, x - 2, y, 5, 65, '#371d37')
    r(c, x - 6, y + 20, 13, 2, '#371d37')
    r(c, x - 7, y + 3, 15, 15, '#52203b')
    r(c, x - 5, y + 4, 11, 12, '#df6a3f')
    r(c, x - 3, y + 4, 7, 10, '#ffcc78')
    r(c, x - 1, y + 4, 2, 12, '#a4453d')
    r(c, x - 10, y, 21, 4, '#351e37')
    poly(c, x, y, '#351e37', [-8, 0, 0, -7, 8, 0])
    l(c, x - 7, y, x, y - 7, '#da5140')
  }
}
function leaves(c, d, t) {
  for (let i = 0; i < 29; i++) {
    const x = mod(41 * i - d * 0.4 + sin(i + t) * 8, 539) - 8,
      y = mod(i * 33 + t * (9 + (i % 8)) + cos(t * 2 + i) * 4, 246)
    const ink = i % 3 ? '#d74c37' : '#f4ac42'
    r(c, x, y, 2, 1, ink)
    r(c, x + R(sin(i + t * 5)), y - 1, 2, 1, ink)
    r(c, x - 1, y + 1, 1, 1, '#a43931')
  }
}

// Layers are composited under the actors, so they can never mask bullets.
const designs = [
  [ocean, distantReef, null, (c, f) => reef(c, f, false), (c, f) => reef(c, f, true)],
  [canopy, (c, f) => jungle(c, f, false), (c, f) => jungle(c, f, true), spires, ferns],
  [eclipse, haze, islands, court, columns],
  [stone, veins, hanging, quarry, pit],
  [storm, front, moor, windfield, fence],
  [dawn, mount, autumn, shrine, maples],
]
// Padded [top, bottom) ranges for each scrolling strip. Fold the
// horizontal margins as before, without storing empty rows above or below.
const bands = [
  [[56, 232], null, [120, 288], [144, 288]],
  [
    [0, 272],
    [0, 272],
    [16, 272],
    [160, 288],
  ],
  [
    [112, 248],
    [16, 224],
    [40, 272],
    [192, 264],
  ],
  [
    [64, 264],
    [0, 144],
    [120, 288],
    [200, 288],
  ],
  [
    [0, 240],
    [112, 288],
    [96, 288],
    [184, 288],
  ],
  [
    [32, 224],
    [112, 288],
    [48, 288],
    [168, 288],
  ],
]
export function* landLayers(scene) {
  const f = random(4573 + scene),
    layers = designs[scene - 8]
  for (const [i, fn] of layers.entries()) {
    if (i === 0) yield canvas(512, 288, (c) => fn(c, f))
    else yield fn ? panorama(bands[scene - 8][i - 1], (c) => fn(c, f)) : null
  }
}
export function drawLand(c, layers, scene, cam, time, calm, load = 0, field = false, landscape) {
  const t = calm ? 0 : time,
    d = cam + t * 123
  // The shoal in region 8 swims between the two far layers.
  const reused = field && scene !== 8 && horizon(c, layers, bands[scene - 8], cam, d, true)
  if (!reused) c.drawImage(layers[0], 0, 0)
  for (let i = 1; i <= 4; i++) {
    const x = -mod(R(d * [0, 0.035, 0.087, 0.196, 0.497][i]), 1024)
    if (layers[i] && (!reused || i > 2)) {
      const top = bands[scene - 8][i - 1][0]
      c.drawImage(layers[i], x, top)
      if (x < -512) c.drawImage(layers[i], x + 1024, top)
    }
    if (scene === 8 && i === 1) shoal(c, t, d)
    if (scene === 8 && i === 3) medusae(c, t, d)
    if (scene === 9 && i === 4) {
      const alpha = c.globalAlpha
      c.globalAlpha = alpha * (1 - 0.68 * load)
      spores(c, t, d)
      c.globalAlpha = alpha
    }
    if (scene === 10 && i === 2) streams(c, t, x)
    if (landscape && i === 2) {
      const alpha = c.globalAlpha
      c.globalAlpha = alpha * (1 - 0.68 * load)
      farLines(c, scene, d, t, landscape.action, landscape.beat)
      c.globalAlpha = alpha
    }
    if (scene === 11 && i === 3) carts(c, t, x)
    if (scene === 12 && i === 3) turbines(c, x, t)
    if (i === 4 && (scene === 12 || scene === 13)) {
      const alpha = c.globalAlpha
      c.globalAlpha = alpha * (1 - 0.68 * load)
      if (scene === 12) rain(c, d, t, calm)
      else leaves(c, d, t)
      c.globalAlpha = alpha
    }
  }
}
