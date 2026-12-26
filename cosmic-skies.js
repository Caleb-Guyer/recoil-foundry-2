import { canvas, rect as r, disk, line, random, R } from './ink.js'

const { sin, cos, abs, min, max, sqrt, PI } = Math
const ivory = '#fff9dd', gold = '#ffbf48', violet = '#975af6'
const X = 344, Y = 67

// All three views share this vanishing point. The opening shot pans the
// landscape down and to the left, revealing the sky above the menu.
function sky(c, ...colors) {
  const fade = c.createLinearGradient(0, -64, 0, 224)
  colors.forEach((color, i) => fade.addColorStop(i / (colors.length - 1), color))
  r(c, 0, -64, 720, 352, fade)
}

function sparkle(c, x, y, size, color) {
  r(c, x - size, y, size * 2 + 1, 1, color)
  r(c, x, y - size - 1, 1, size * 2 + 3, color)
}

// STARFALL. Warp the far half of the disk over the pole. Plasma streaks
// follow the same path as the stationary bands under them.
function orbitY(x, radius, far) {
  const width = sqrt(max(0, 1 - (x / radius) ** 2))
  const height = far ? -radius * 0.11 - 26 * Math.exp(-x * x / 995) : radius * 0.12
  return R(Y + width * height - x * 0.27)
}

function orbit(c, radius, far, start, end, color, thickness) {
  let prev = orbitY(start, radius, far)
  for (let x = start; x <= end; x++) {
    const y = orbitY(x, radius, far)
    r(c, X + x, min(prev, y), 1, abs(y - prev) + thickness, color)
    prev = y
  }
}

function voidSky(c) {
  sky(c, '#070923', '#101238', '#3d2070', '#c35199', '#50348b', '#211c49')
  const pick = random(271)
  for (let j = 0; j < 168; j++) {
    const x = R(pick() * 720), y = R(126 - x * 0.23 + 34 * sin(x / 78) + pick() * 54)
    r(c, x, y, 3 + pick() * 71, 1 + pick() * 4, j % 3 ? '#6e53e21f' : '#fc57ff17')
  }
  for (const points of [
    [216, 9, 227, 23, 254, 18, 277, 30, 288, 16, 282, -2, 254, 18],
    [417, -18, 456, -4, 476, 12, 499, 4, 525, 26, 548, 22],
    [519, 72, 550, 57, 564, 33, 610, 27, 620, 40, 641, 25, 610, 27],
  ]) {
    for (let i = 2; i < points.length; i += 2)
      line(c, points[i - 2], points[i - 1], points[i], points[i + 1], '#545ca3')
    for (let i = 0; i < points.length; i += 2)
      sparkle(c, points[i], points[i + 1], i % 6 ? 0 : 1, '#c6f7ff')
  }
  for (let j = 0; j < 360; j++) {
    const x = R(170 + pick() * 550), y = R(pick() * 210) - 64
    if (j % 29 === 0) sparkle(c, x, y, 1, ivory)
    else r(c, x, y, 1, 1, ['#56dffd', '#ff9abf', '#aeaffb', '#fcf4d2'][j % 4])
  }
  for (let n = 8; n > 0; n--) disk(c, X, Y, 31 + n * 6, '#7847ff18')
  for (let i = 0; i < 6; i++)
    disk(c, X, Y, [36, 33, 31, 30, 28, 27][i],
      ['#6421ac', violet, '#ffd3ff', '#8d58e1', '#3e226f', '#080620'][i])
  for (const far of [true, false]) {
    const radii = [136, 117, 98, 86, 69, 52, 42]
    const colors = ['#8065fc', '#7136af', '#b751de', '#fc8adb', '#ffe8fd', '#baf8ff', '#5fbefb']
    for (let i = 0; i < radii.length; i++) {
      const q = radii[i]
      orbit(c, q, far, -q, q, colors[i], i === 0 ? 1 : 3)
    }
    for (let i = 0; i < 44; i++) {
      const q = 44 + R(pick() * 99), start = R((pick() * 2 - 1) * q)
      orbit(c, q, far, start, min(q, start + 2 + R(pick() * 28)),
        ['#ec62ff', '#ffc4fd', '#f6fcff', '#99ceff'][i % 4], 1)
    }
  }
  // Ruined skybridges fade into the night. Keep the broken piers below
  // the edge of the moving orbit in every crop.
  for (let i = 0; i < 2; i++) {
    const col = i ? '#16143d' : '#44216a'
    const edge = i ? violet : '#f784db'
    const arch = i ? '#643eb1' : '#ba519d'
    for (let x = 139 - 19 * i; x < 753; x += 38) {
      const y = R(131 + 8 * cos(x * 0.08 + i) + i * 48 + 5 * pick())
      const h = R(13 + pick() * 48)
      const pier = max(y - h, x < 503 ? 103 + R((X - x) * 0.23) : 0)
      r(c, x, y, 13, 235, col)
      if (pier < y) {
        r(c, x + 2, pier, 9, y - pier, col)
        r(c, x, pier, 13, 4, col)
        r(c, x, pier, 13, 1, edge)
        r(c, x + 3, pier + 4, 1, y - pier - 4, arch)
        r(c, x + 5, pier + 4, 1, y - pier - 4, arch)
        r(c, x + 2, y - 4, 9, 1, edge)
      }
      for (let u = -15; u <= 15; u++) {
        const h = R(sqrt(225 - u * u))
        r(c, x + 25 + u, y, 1, 24 - h, col)
        r(c, x + 25 + u, y, 1, 1, edge)
        r(c, x + 25 + u, y + 20 - h, 1, 1, arch)
        r(c, x + 25 + u, y + 70, 1, 22 - h, col)
      }
      r(c, x, y - 1, 13, 4, col)
      r(c, x, y - 1, 13, 1, edge)
      r(c, x, y + 3, 13, 1, arch)
      r(c, x + 2, y + 5, 9, 15, '#211543')
      r(c, x + 6, y + 8, 1, 7, edge)
      r(c, x + 4, y + 11, 5, 1, edge)
    }
  }
}

function vortex(c, t) {
  for (let j = 0; j < 22; j++) {
    const q = 46 + (j * 17) % 99
    const angle = j * 2.4 + t * (1.6 - q * 0.008)
    const x = R(q * cos(angle)), prev = R(q * cos(angle - 0.18))
    const far = sin(angle) < 0
    orbit(c, q, far, min(prev, x), max(prev, x), j % 3 ? '#fff6ff' : '#88faff', 1)
    if (!(j % 5)) sparkle(c, X + x, orbitY(x, q, far), 2, ivory)
  }
  // A rain of tiny meteors passes behind the event horizon.
  for (let j = 0; j < 13; j++) {
    const u = (t * 0.15 + j * 0.233) % 1
    const x = R(198 + (j * 78.23) % 615 - u * 186), y = R(197 * u - 70)
    const clearance = max(abs(x - X) - 148, abs(y - Y + 0.27 * (x - X)) - 57)
    const len = min(8, R(clearance * 0.4))
    if (len < 1) continue
    line(c, x, y, x + len, y - len, '#bd8bfb')
    line(c, x, y, x + (len >> 1), y - (len >> 1), '#fff5ff')
  }
}

// HIGH CHOIR. Use a single skyline for every cloud bank so the rim light
// follows the rolling edge of the clouds, even where the lobes overlap.
function clouds(c, height, light, mid, shade, pick) {
  const top = new Int16Array(720).fill(288)
  for (let i = -23; i < 750; i += 9) {
    const n = 11 + R(22 * pick())
    const base = R(height + 19 * sin(i / 49 + height) + 12 * pick())
    for (let x = max(0, i - n); x <= min(719, i + n); x++)
      top[x] = min(top[x], base - R(sqrt(n * n - (x - i) ** 2)))
  }
  for (let x = 0; x < 720; x++) {
    const y = top[x], lit = R(2 + 2 * cos(x / 12))
    r(c, x, y, 1, 288 - y, shade)
    r(c, x, y, 1, 9 + lit, mid)
    r(c, x, y, 1, 1 + lit, light)
  }
}

function choir(c) {
  sky(c, '#132a68', '#277b9e', '#8dd5cf', '#ffdc88', '#fff2cb')
  const pick = random(89)
  for (let i = 0; i < 72; i++) {
    const x = R(pick() * 720), y = R(12 * sin(x / 68) + 18 + pick() * 57)
    r(c, x, y, 8 + pick() * 69, i % 4 ? 1 : 3, '#fffce636')
  }
  clouds(c, 130, ivory, '#ffdf9d', '#de98a1', pick)
  for (const x of [225, 261, 299, 386, 448, 466, 536, 632, 692]) {
    const y = R(51 + 25 * sin(x / 76) + 40 * pick())
    const shade = '#514c82', wall = '#986994'
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 14, h = y + abs(j) * 29
      for (let dx = -6; dx <= 6; dx++) {
        const start = h + abs(dx) * 3
        r(c, u + dx, start, 1, 204 - start, dx < 0 ? wall : shade)
        r(c, u + dx, start, 1, 20 - abs(dx) * 3, dx < 0 ? gold : '#ce7154')
      }
      r(c, u - 7, h + 19, 15, 2, ivory)
      r(c, u - 1, h - 8, 2, 15, gold)
      sparkle(c, u, h - 6, 1, ivory)
      for (let k = 0; k < 6; k++) {
        r(c, u - 4, h + 23 + k * 9, 1, 5, '#ffe7a3')
        r(c, u + 2, h + 23 + k * 9, 1, 5, '#efb38a')
      }
    }
  }
  clouds(c, 166, ivory, '#ffe2aa', '#e7a693', pick)
  clouds(c, 212, '#ffc792', '#d88582', '#7d5986', pick)
  // Long wedges of gold slant down from the unseen upper city.
  for (const x of [220, 275, 356, 374, 411, 579, 647]) {
    for (let y = -64; y < 186; y++)
      r(c, x - y * 0.57, y, (y + 170) * 0.084, 1, '#ffe8a239')
  }
  for (let i = 5; i > 0; i--) disk(c, X, Y, 24 + i * 8, '#fff4af2b')
}

// Six overlapping feathers per wing. Bake only the poses that have
// actually been seen. Mirror the same plate about the golden arch.
const wings = []
function pinions(n) {
  return canvas(100, 100, c => {
    for (let i = 5; i >= 0; i--) {
      const length = 67 - i * 7, y = 60 + i * 3
      for (let x = 0; x <= length; x++) {
        const u = x / length
        const h = R((1 - u) ** 0.6 * 15)
        const z = y - R((13 - 3 * i) * u + (26 - n - 3 * i) * u ** 3)
        r(c, x, z, 1, h + 3, '#934959')
        r(c, x, z, 1, h + 2, gold)
        r(c, x, z + 1, 1, h, '#ffdfa2')
        r(c, x, z + 1, 1, h - 2, ivory)
      }
    }
  })
}

let gate
function arch() {
  return canvas(71, 93, c => {
    for (const [q, color] of [[32, '#924755'], [31, '#ffb430'], [29, ivory],
      [28, '#da6a38'], [25, '#ffdb66'], [23, ivory], [22, '#cc7347'], [21, '#184d6f']])
      disk(c, 35, 47, q, color)
    for (let i = 0; i < 24; i++) {
      const a = i * PI / 12
      line(c, 35 + cos(a) * 25, 47 + sin(a) * 25, 35 + cos(a) * 30, 47 + sin(a) * 30, ivory)
    }
    for (const dir of [-1, 1]) {
      const x = 35 + dir * 29
      disk(c, x, 47, 6, '#8b4055')
      disk(c, x, 47, 5, '#ffbe42')
      disk(c, x, 47, 3, ivory)
      disk(c, x, 47, 2, '#45cbbc')
      for (let y = 1; y <= 44; y++) {
        const h = R(min(y, 44 - y) * 0.28)
        const z = 47 + dir * y
        r(c, 35 - h, z, h * 2 + 1, 1, '#a34f48')
        r(c, 36 - h, z, h * 2 - 1, 1, gold)
        r(c, 35, z, h, 1, ivory)
      }
    }
    disk(c, 35, 47, 15, '#27808f')
    disk(c, 35, 47, 11, '#4eb7a8')
    disk(c, 35, 47, 8, '#c9f8c3')
  })
}

function ascend(c, t) {
  const breath = sin(t * 2.25), y = Y + R(3 * breath)
  const pose = R(11 - 11 * cos(t * 2.25))
  const wing = (wings[pose] ??= pinions(pose))
  for (const side of [-1, 1]) {
    c.save()
    c.translate(X, y)
    c.scale(side, 1)
    c.drawImage(wing, 24, -73)
    c.restore()
  }
  gate ??= arch()
  c.drawImage(gate, X - 35, y - 47)
  // Two interlocking rings of vanes travel in opposite directions.
  for (let j = 0; j < 12; j++) {
    const a = j * PI / 6 + t * 0.56
    const b = j * PI / 6 - t * 0.4
    line(c, X + cos(a) * 15, y + sin(a) * 15,
      X + cos(a) * 19, y + sin(a) * 19, '#6fbea5')
    line(c, X + cos(b) * 24, y + sin(b) * 24,
      X + cos(b) * 28, y + sin(b) * 28, ivory)
  }
  const glow = R(4 + 2 * sin(t * 3))
  disk(c, X, y, glow, '#fff8c4')
  sparkle(c, X, y, 11 + glow, '#ffffff')
  for (let j = 0; j < 32; j++) {
    const u = (t * 0.079 + j * 0.378) % 1
    const x = 185 + (j * 43.23) % 555 + R(19 * sin(4 * PI * u + j))
    const v = R(180 - u * 227)
    if ((x - X) ** 2 + (v - y) ** 2 < 35 ** 2) continue
    const wind = 2 * cos(t * 3 + j)
    if (j % 4) line(c, x, v, x + wind, v + 3, ivory)
    else sparkle(c, x, v, 1, '#ffeb93')
  }
}

export const cosmicSkies = {
  9: [voidSky, vortex],
  11: [choir, ascend],
}
