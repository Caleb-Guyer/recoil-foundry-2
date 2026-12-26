import { canvas, rect as r, disk, line, random, R } from './ink.js'
import { insertCut } from './scanline.js'

const { abs, cos, max, min, sin, PI } = Math
const gold = '#ffb348', flame = '#fff79a', fire = '#ff532d', dark = '#25132f'

// A single pixel grid for the wing membranes, tiled eaves and paper mask.
// Used only when baking a backdrop or one of the small animation cels.
function fill(c, color, ...points) {
  let low = 288, high = -64
  for (let i = 1; i < points.length; i += 2) {
    low = min(low, points[i])
    high = max(high, points[i])
  }
  const cuts = []
  for (let y = low; y < high; y++) {
    let n = 0
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const a = points[i + 1], b = points[j + 1]
      if ((a > y) === (b > y)) continue
      insertCut(cuts, n++, R(points[i] + (y - a) * (points[j] - points[i]) / (b - a)))
    }
    for (let i = 1; i < n; i += 2) r(c, cuts[i - 1], y, cuts[i] - cuts[i - 1], 1, color)
  }
}

function sky(c, colors) {
  const wash = c.createLinearGradient(0, -64, 0, 236)
  colors.forEach((color, i) => wash.addColorStop(i / (colors.length - 1), color))
  r(c, 0, -64, 720, 352, wash)
}

// DRAGONFALL. Vent openings stay fixed while the train approaches the ridge.
const vents = [[227, 79], [469, 39], [650, 94]]
function caldera(c) {
  const pick = random(806)
  sky(c, ['#210e33', '#661536', '#ee3c38', '#ff8934', '#ffe35c', '#fd5a20', '#380d38'])
  for (const size of [106, 89, 76, 67]) disk(c, 343, 70, size, '#ffad3736')
  disk(c, 343, 70, 61, '#ffdd5a')
  disk(c, 343, 70, 59, '#fff396')
  // Streamers of cloud trail east behind the wings.
  for (let i = 0; i < 87; i++) {
    const x = R(160 + 555 * pick()), y = R(-61 + 170 * pick())
    if (abs(x - 312) < 63 && y < 91) continue
    const w = R(7 + 41 * pick())
    r(c, x, y, w, 1, '#ffd07666')
    r(c, x + 7, y - 3, w + 12, 2, '#b525473b')
  }
  for (let layer = 0; layer < 2; layer++) {
    const body = layer ? '#981e39' : '#d14435'
    for (let x = 126; x < 730; x += 26) {
      const y = R(67 + 44 * pick() + layer * 24 + max(0, 36 - abs(332 - x) / 2))
      fill(c, body, x - 44, 160, x, y, x + 23, y + 23, x + 80, 160)
      fill(c, '#ff7438', x, y, x - 7, y + 21, x - 13, y + 28)
    }
  }
  for (const [x, y] of vents) {
    c.save()
    c.translate(x, y)
    for (let i = 13; i >= 0; i--) {
      const a = R(3 * i + min(14, i * 2) * sin(0.6 * i + x) + pick() * 7), b = -i * 8 - 4
      const w = R(4 + i * 2 + pick() * 7)
      disk(c, a, b, w, '#a7213e')
      disk(c, a + 2, b - 5, w, '#541430')
      disk(c, a - 8, b - 6, R(w * 0.75), '#711434')
    }
    fill(c, '#541333', -108, 160, -46, 32, -32, 26, -17, 1, 18, 0, 44, 26, 65, 33, 150, 160)
    fill(c, '#9d193e', -113, 160, -17, 0, -6, 6, -10, 25, -28, 50, -31, 72)
    fill(c, '#341133', 10, 16, 19, 3, 31, 15, 47, 65)
    fill(c, '#ff341a', -43, 29, -17, 0, 18, 0, 32, 15, 10, 6, 0, 12, -10, 8)
    r(c, -18, -1, 37, 3, gold)
    r(c, -12, -1, 25, 2, flame)
    for (let k = 0; k < 4; k++) {
      let x0 = k * 9 - 14
      for (let y0 = 2; y0 < 138;) {
        const x1 = x0 + R(11 * pick() - 7 + (k - 1) * 3), y1 = y0 + 2 + R(12 * pick())
        line(c, x0, y0, x1, y1, '#dc2131', 5)
        line(c, x0 + 1, y0, x1 + 1, y1, fire, 3)
        line(c, x0 + 2, y0, x1 + 2, y1, k === 1 ? flame : gold)
        x0 = x1
        y0 = y1
      }
    }
    c.restore()
  }
  r(c, 0, 143, 720, 67, '#ee3d26')
  for (let i = 0; i < 350; i++) {
    const x = 150 + R(570 * pick()), y = 143 + R(65 * pick())
    r(c, x, y, 4 + pick() * 46, 1 + pick() * 2, i % 2 ? gold : '#ad192f')
  }
  for (let x = 151; x < 750; x += 16) {
    const y = 179 + R(22 * pick() + 11 * sin(x / 22))
    fill(c, dark, x - 19, 290, x - 5, y, x + 2, y - 5, x + 21, y, x + 18, 290)
    line(c, x + 2, y - 5, x + 20, y, fire)
  }
}

// Shoulder, elbow and wrist move on different beats. The wing tips follow
// the wrist through a smaller arc on the recovery stroke.
function wing(c, phase, far) {
  const reach = R(15 * cos(phase))
  const lift = R(28 * sin(phase))
  const elbow = -12 - R(9 * sin(phase + 0.5))
  const x = 23 + R(6 * sin(phase)), y = -15 - lift
  const end = x + 26 + R(reach / 3), tip = y + 20 - R(9 * cos(phase))
  const bone = far ? '#782039' : dark
  const sail = far ? '#ac2436' : '#cd2130'
  const xAt = v => far ? R(v * 0.49) - 6 : v
  const yAt = v => far ? R(v * 0.89) - 4 : v
  const paint = (color, ...xy) => fill(c, color, ...xy.map((v, i) => i % 2 ? yAt(v) : xAt(v)))
  const stroke = (a, b, u, v, col, w) => line(c, xAt(a), yAt(b), xAt(u), yAt(v), col, w)
  const mid = R((tip + y) / 2), base = R(tip * 0.65)
  paint(bone, -6, -1, 2, elbow - 1, x - 3, y - 2, x + 8, y, end, tip,
    end - 9, tip - 4, end - 17, tip - 4, end - 18, tip + 5,
    x, base - 2, x - 5, base + 1, x - 7, base + 8, 5, 2)
  paint(sail, 2, -2, 4, elbow + 1, x - 2, y + 1, x - 11, base - 5, x - 9, base + 3)
  paint(sail, x, y, end - 21, tip - 3, end - 20, tip, x, base - 5, x - 6, base - 3)
  paint(sail, x + 5, y + 2, end - 5, tip - 4, end - 10, tip - 6, end - 16, tip - 6)
  stroke(x + 6, y, end, tip, bone, 2)
  stroke(end - 10, tip - 5, end, tip, bone)
  stroke(1, elbow, x - 3, y - 3, fire)
  stroke(x + 1, y - 2, x - 1, y - 6, bone, 2)
  stroke(x, y + 2, x + 3, mid, '#ff6c24')
}

function wyrm(n) {
  const phase = n * PI / 8
  return canvas(130, 101, c => {
    c.translate(46, 54)
    wing(c, phase + 0.34, true)
    // The pointed tail sweeps back through the line of the body.
    for (let i = 0; i < 62; i++) {
      const y = R(3 + 0.13 * i + (3 + i / 10) * sin(i / 13 - phase))
      const w = max(1, R(5 - i / 13))
      r(c, i, y - w, 2, 2 * w + 2, dark)
      r(c, i, y + w, 2, 1, '#9a1c36')
      if (i === 61) fill(c, dark, 58, y, 65, y - 4, 71, y - 3, 64, y + 2)
    }
    fill(c, dark, 4, 5, 15, 4, 23, 12, 21, 16, 29, 18, 21, 20, 16, 15, 9, 14)
    fill(c, dark, -21, -6, -16, -11, -5, -4, 8, -6, 19, 1, 14, 11, 3, 12, -10, 6)
    fill(c, '#941835', -10, -3, 0, 1, 10, 2, 17, 7, 4, 10, -6, 5)
    fill(c, fire, -16, -5, -7, -1, -3, 5, -12, 1)
    for (let i = 0; i < 4; i++) line(c, i * 4 - 7, i + 2, i * 4 - 5, i + 6, dark, 2)
    fill(c, dark, -11, 2, -7, 8, -11, 16, -16, 13, -19, 17, -19, 11, -14, 10)
    // Crown and hooked jaw in profile.
    fill(c, dark, -40, 4, -40, -1, -32, -3, -29, -10, -17, -17, -22, -10,
      -10, -14, -16, -9, -9, -8, -15, -4, -20, -3, -25, 6, -35, 10, -38, 9, -29, 4)
    fill(c, '#ad1e36', -33, 0, -29, -5, -19, -8, -26, 0)
    fill(c, '#f8561c', -32, -4, -26, -8, -20, -9, -27, -5)
    line(c, -31, -3, -27, -4, flame, 2)
    r(c, -36, 2, 2, 4, flame)
    r(c, -38, 0, 2, 1, fire)
    wing(c, phase, false)
  })
}

const wings = []
function inferno(c, t, framing = 0) {
  const n = Math.floor(t * 13) & 15
  // Dive under the wordmark as the camera pulls back. The shop also
  // needs the lower flight path to keep the wingtips in the frame.
  const x = R(348 + 8 * cos(t * 0.7)), y = R(56 + 26 * framing + 5 * sin(1.3 * t) + 2 * sin(5.1 * t))
  for (const [vent, lip] of vents) {
    for (let i = 0; i < 18; i++) {
      const u = (t * 0.77 + i * 0.229) % 1
      const dx = R((i % 7 - 3) * 10 * u), dy = R(4 * u * (1 - u) * (18 + i % 5 * 4))
      r(c, vent + dx, lip - dy - 2, 2, i % 3 + 1, i % 4 ? gold : flame)
    }
  }
  // Keep the hot white throat anchored to the snout throughout the dive.
  const breath = max(0, min(1, 3 * cos(t * 1.4) + 1.7))
  for (let i = 0; i < R(86 * breath); i++) {
    const u = i / 86, a = x - 32 - i
    const b = y + 5 + R(i * 0.49 + u * 6 * sin(0.2 * i - t * 13))
    const h = R(2 + u * (16 + 5 * sin(i * 0.31 - t * 17)) * min(1, (breath - u) * 9))
    r(c, a, b - h, 1, 2 * h + 1, fire)
    r(c, a, b - h * 0.59, 1, h + 1, gold)
    r(c, a, b - h * 0.3, 1, h * 0.6 + 1, flame)
  }
  c.drawImage(wings[n] ??= wyrm(n), x - 46, y - 54)
  for (let i = 0; i < 32; i++) {
    const u = (t * (0.18 + (i % 5) * 0.029) + i * 0.49) % 1
    const x = 191 + (113 * i % 519) + R(10 * sin(t + i))
    if (abs(x - 344) < 62) continue
    r(c, x, 160 - u * 228, 1 + (i % 2), i % 3 + 1, u > 0.74 ? fire : u > 0.45 ? gold : flame)
  }
}
// FOX SHRINE. Tile silhouettes and the gleam on the water get baked into
// the same plate as the bamboo forest. Only the spirits cross the threshold.
const night = '#191338', red = '#a8234c', vermilion = '#fd4a49', jade = '#77ffe1'
function pagoda(c, x, y, tiers) {
  line(c, x, y - 24, x, y, night, 2)
  for (let i = 0; i < 4; i++) r(c, x - 2, y - 17 + i * 3, 6, 1, gold)
  for (let i = 0; i < tiers; i++) {
    const w = 22 + i * 4
    r(c, x - w + 10, y + 4, 2 * w - 19, 19, red)
    for (let j = -2; j < 3; j++) {
      r(c, x + j * 5 - 2, y + 12, 4, 7, gold)
      r(c, x + j * 5 - 2, y + 12, 4, 4, '#ffd792')
    }
    for (let j = -w; j <= w; j++) {
      const u = abs(j) / w
      const roof = R(y - 5 + 20 * u - 10 * u ** 4)
      r(c, x + j, roof, 1, y + 8 - roof + R(4 * (1 - u ** 5)), night)
      r(c, x + j, roof, 1, 1, '#a776c7')
      r(c, x + j, y + 8 + R(4 * (1 - u ** 5)), 1, 1, vermilion)
    }
    for (let j = -2; j <= 2; j++) {
      const drip = j * R(w / 3)
      line(c, x, y - 4, x + drip, y + 8, '#553c80')
    }
    r(c, x - w + 11, y + 14, w * 2 - 21, 1, '#a62647')
    r(c, x - w + 7, y + 18, w * 2 - 13, 2, '#63274d')
    for (const side of [-1, 1]) {
      r(c, x + side * w - 1, y + 4, 3, 4, night)
      r(c, x + side * w, y + 8, 1, 4, gold)
    }
    y += 20
  }
  r(c, x - 18, y, 37, max(0, 155 - y), night)
}

function blossom(c, x, y, dir, pick) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  fill(c, night, -4, 146, 1, 59, 13, 42, 12, 10, 19, 35, 42, 14,
    37, 23, 83, -1, 71, 11, 35, 31, 12, 59, 16, 142)
  line(c, 14, 52, 65, 26, night, 3)
  for (const [a, b, w] of [[1, 15, 27], [18, -1, 23], [40, 14, 20], [57, 33, 12], [71, 1, 21], [88, -4, 13]]) {
    for (let j = 0; j < 11; j++) {
      const px = a + R((pick() - 0.5) * 2 * w), py = b + R((pick() - 0.5) * w)
      const n = R((0.2 + pick() * 0.3) * w)
      disk(c, px, py, n, '#531b5a')
      disk(c, px - 1, py - 2, n - 1, '#aa2867')
      disk(c, px + 1, py - 4, n - 2, '#ea3a77')
      for (let k = 0; k < 4; k++)
        r(c, px - n + R(pick() * n * 2), py - R(pick() * n) - 2, k % 3 + 1, 2, k ? '#ff86a2' : '#ffcfda')
    }
  }
  c.restore()
}

function torii(c) {
  for (const x of [307, 383]) {
    r(c, x - 6, 31, 13, 110, night)
    r(c, x - 5, 34, 10, 99, red)
    r(c, x - 4, 34, 4, 99, vermilion)
    r(c, x - 4, 56, 1, 66, '#ff9568')
    for (const y of [51, 116]) {
      r(c, x - 7, y, 15, 6, night)
      r(c, x - 6, y + 1, 13, 1, gold)
    }
    r(c, x - 8, 121, 17, 18, night)
    r(c, x - 7, 121, 14, 3, '#553562')
  }
  r(c, 293, 45, 105, 7, night)
  r(c, 294, 45, 103, 5, vermilion)
  r(c, 295, 47, 101, 3, red)
  r(c, 338, 32, 15, 15, red)
  // Matching curved tiles and eaves, with a gilded cap at either end.
  for (let i = -63; i <= 63; i++) {
    const y = 25 - R(10 * (i / 63) ** 4)
    r(c, 345 + i, y, 1, 8, night)
    r(c, 345 + i, y, 1, 1, '#c65c8b')
    if (abs(i) < 59) {
      r(c, 345 + i, y + 8, 1, 6, red)
      r(c, 345 + i, y + 8, 1, 2, vermilion)
      r(c, 345 + i, y + 14, 1, 1, gold)
    }
  }
  r(c, 339, 33, 13, 16, night)
  r(c, 340, 34, 11, 14, gold)
  r(c, 341, 35, 9, 12, '#542449')
  fill(c, gold, 345, 36, 349, 41, 345, 46, 342, 41)
  for (let i = -38; i <= 38; i++) {
    const y = 59 - R(8 * (i / 38) ** 2)
    r(c, 345 + i, y, 1, 3, night)
    r(c, 345 + i, y, 1, 2, i % 3 ? gold : '#ed603b')
    if (abs(i) === 29 || abs(i) === 20) {
      r(c, 344 + i, y + 2, 3, 5, '#fff5ea')
      r(c, 346 + i, y + 5, 3, 6, '#ffc4d5')
      r(c, 344 + i, y + 9, 3, 5, '#fff5ea')
    }
  }
  for (const x of [307, 383]) {
    for (const y of [37, 113]) {
      r(c, x - 5, y, 10, 1, gold)
      r(c, x - 1, y + 2, 2, 1, gold)
    }
  }
  for (let i = 0; i < 4; i++) {
    r(c, 292 - i * 4, 134 + i * 4, 107 + i * 8, 4, night)
    r(c, 292 - i * 4, 134 + i * 4, 107 + i * 8, 1, '#9760a1')
  }
}

// Keep both gilded eaves below the logo and above the floating mask.
const gateY = 18
function shrine(c) {
  const pick = random(445)
  sky(c, ['#120e33', '#432074', '#9550ad', '#ffa6af', '#ffd099', '#201a55'])
  for (const n of [100, 78, 65, 56]) disk(c, 345, 64, n, '#afcbff24')
  disk(c, 345, 64, 49, '#b9fff4')
  disk(c, 343, 65, 47, '#fff5e6')
  for (let i = 0; i < 9; i++) {
    const y = 64 + R(pick() * 39)
    r(c, 310 + R(pick() * 24), y, 38, 1 + R(4 * pick()), '#a2d7eb4f')
  }
  for (let i = 0; i < 180; i++) {
    const x = 200 + R(pick() * 520), y = R(-64 + pick() * 138)
    if ((x - 345) ** 2 + (y - 64) ** 2 < 2500) continue
    r(c, x, y, 1, 1, '#fff1fa')
    if (i % 13 === 0) {
      r(c, x - 1, y, 3, 1, '#ffea99')
      r(c, x, y - 2, 1, 5, '#ffea99')
    }
  }
  for (let j = 0; j < 3; j++) {
    for (let x = 140; x < 720; x++) {
      const y = 115 + R(12 * sin(x / 22 - j * 2) + 16 * cos(x / 48 + j) + j * 10 - 8 * pick())
      r(c, x, y, 1, 153 - y, ['#8e558e', '#67407b', '#402663'][j])
    }
  }
  pagoda(c, 456, 35, 5)
  pagoda(c, 245, 64, 4)
  pagoda(c, 622, 72, 4)
  blossom(c, 188, 5, 1, pick)
  blossom(c, 561, -1, -1, pick)
  blossom(c, 697, 8, -1, pick)
  c.save()
  c.translate(0, gateY)
  torii(c)
  c.restore()
  r(c, 0, 150, 720, 138, night)
  for (let i = 0; i < 480; i++) {
    const x = 190 + R(pick() * 530), y = 150 + R(pick() * 138)
    const a = abs(x - 345)
    const color = a < 32 ? (i % 3 ? '#ae82d4' : jade) : a < 52 ? red : '#4a327e'
    r(c, x, y, R(3 + 11 * pick()), 1, color)
  }
}

function fox() {
  return canvas(47, 44, c => {
    for (const side of [1, -1]) {
      c.save()
      c.translate(23, 0)
      c.scale(side, 1)
      fill(c, night, 0, 10, 7, 10, 21, 0, 19, 17, 16, 22, 18, 28, 8, 33, 3, 39, 0, 40)
      fill(c, '#ffc3d3', 0, 12, 7, 12, 19, 3, 18, 16, 14, 21, 16, 27, 6, 32, 2, 37, 0, 38)
      fill(c, '#fff7eb', 0, 12, 7, 12, 17, 6, 13, 20, 14, 25, 5, 29, 0, 36)
      fill(c, '#e82060', 9, 14, 17, 7, 15, 16, 14, 19)
      fill(c, night, 2, 24, 7, 20, 13, 19, 11, 24, 5, 27)
      fill(c, '#23d9ba', 4, 24, 11, 21, 8, 24, 5, 25)
      fill(c, red, 5, 29, 11, 26, 9, 29)
      fill(c, '#e82060', 0, 13, 4, 18, 0, 23)
      r(c, 0, 31, 2, 2, night)
      c.restore()
    }
  })
}

let mask, lamps
function lanterns(c, t) {
  lamps ??= [4, 7].map(w => canvas(w * 2 + 3, 4 * w, b => {
    r(b, 2, 0, 2 * w - 1, 3 * w, night)
    r(b, 0, 3, 2 * w + 3, 3 * w - 6, night)
    r(b, 1, 2, 2 * w + 1, 3 * w - 4, '#ff405b')
    r(b, 2, 3, 2 * w - 1, 3 * w - 6, gold)
    r(b, 4, 4, 2 * w - 5, 3 * w - 8, '#fff5ce')
    r(b, 1, 1, 2 * w + 1, 1, vermilion)
    for (let i = 0; i < 3; i++) r(b, 1, 4 + i * (w - 1), 2 * w + 1, 1, '#fb5f4c')
    r(b, w, 3 * w, 2, w, vermilion)
    r(b, w, 3 * w, 2, 2, gold)
  }))
  for (let i = 0; i < 16; i++) {
    const x = 195 + (157 * i) % 518
    if (abs(x - 337) < 55) continue
    const u = (i * 0.313 + t * (0.062 + i % 3 * 0.018)) % 1
    c.drawImage(lamps[i % 2], x + R(6 * sin(t * 1.3 + i)), R(199 - 304 * u))
  }
  const y = 63 + gateY + R(3 * sin(t * 2))
  for (let i = 0; i < 6; i++) {
    const a = t * 1.7 + i * PI / 3
    const x = 345 + R(26 * cos(a)), h = y + 30 + R(14 * sin(a) + 3 * cos(3 * a))
    const size = sin(a) < 0 ? 2 : 3
    for (let j = 0; j < 5; j++)
      r(c, x + 2 * cos(j - 4 * t), h - 2 * j, 2, 3, '#4cffdec9')
    disk(c, x, h, size + 1, '#196ba7')
    disk(c, x, h, size, jade)
    r(c, x - 1, h - 1, 2, 2, '#f2ffff')
  }
  c.drawImage(mask ??= fox(), 322, y)
  for (let i = 0; i < 64; i++) {
    const u = (i * 0.3177 + (0.09 + i % 3 * 0.015) * t) % 1
    const x = 170 + (i * 39 + 180 * u) % 567 + 7 * sin(12 * u + i)
    if (abs(x - 345) < 24) continue
    const y = 256 * u - 71 + 5 * sin(20 * u + i)
    r(c, x, y, 2 + cos(t * 5 + i), 1, i % 3 ? '#ff96b2' : '#ffe1d9')
    r(c, x - 1, y + 1, 2, 1, '#ff5585')
  }
}

export const spiritSkies = {
  10: [caldera, inferno],
  12: [shrine, lanterns],
}
