import { canvas, rect as r, disk, line, random, R } from './ink.js'

const { sin, cos, sqrt, abs, max, min, PI } = Math
const gold = '#ffbc4b', cream = '#fff7cc'

// The title camera uncovers 62 extra rows above the menu on the wide shot.
// Keep the main landmark near (344, 64) so it stays visible in all three crops.
function wash(c, ...colors) {
  const ramp = c.createLinearGradient(0, -64, 0, 240)
  colors.forEach((color, j) => ramp.addColorStop(j / (colors.length - 1), color))
  r(c, 0, -64, 720, 352, ramp)
}

function glint(c, x, y, n, col = cream) {
  r(c, x - n, y, n * 2 + 1, 1, col)
  r(c, x, y - n - 1, 1, n * 2 + 3, col)
}

function stars(c, count) {
  const pick = random(136)
  for (let k = 0; k < count; k++) {
    const x = 190 + R(pick() * 530), y = R(pick() * 183) - 64
    if (k % 24) r(c, x, y, 1, 1, k % 4 ? '#afceff99' : '#ffdb9f')
    else glint(c, x, y, 1, '#effeff')
  }
}

// A single curved cable, lit by the sky. The same geometry carries thread,
// hanging foundry chains and electrical lines across the different skylines.
function cable(c, x, y, end, high, sag, color, thick = 1) {
  let prev = y
  for (let i = x; i <= end; i++) {
    const u = (i - x) / (end - x)
    const row = R(y + u * (high - y) + 4 * sag * u * (1 - u))
    r(c, i, min(prev, row), 1, thick + abs(row - prev), color)
    prev = row
  }
}

// SKY LOOM. The warp passes over two bobbins fixed to each floating island.
function loom(c) {
  wash(c, '#40377f', '#a68ddf', '#ffc7c5', '#ffedc3', '#ab8ad7', '#483885')
  for (const n of [76, 57, 43]) disk(c, 406, 81, n, '#fff7af21')
  disk(c, 406, 81, 36, '#fff8d3')
  const pick = random(217)
  function clouds(y, size, light, shade) {
    // Compose the overlapping lobes into one skyline per bank before
    // painting it. Only the top slice of each column catches sunlight.
    const top = new Int16Array(720).fill(300), baseRow = new Int16Array(720).fill(-64)
    for (let x = 165; x < 780; x += size * 2) {
      const base = R(y + 9 * sin(x / 52) + pick() * 8)
      for (let j = -2; j <= 2; j++) {
        const radius = R(size * (0.57 + pick() * 0.56) / (1 + abs(j) * 0.4))
        const lobe = x + j * R(size * 0.67)
        for (let k = -radius; k <= radius; k++) {
          const edge = lobe + k
          if (edge >= top.length) continue
          const h = R(sqrt(radius * radius - k * k))
          top[edge] = min(top[edge], base - h)
          baseRow[edge] = max(baseRow[edge], base)
        }
      }
      r(c, x - size, base, 3 * size, 2, shade)
      r(c, x - size * 2, base + 4, size + 4, 1, light)
    }
    for (let x = 130; x < top.length; x++) {
      const h = baseRow[x] - top[x]
      const shine = min(h, 3 + R(0.09 * h))
      r(c, x, top[x], 1, shine, light)
      r(c, x, top[x] + shine, 1, h - shine, shade)
    }
  }
  clouds(-7, 12, '#eabdff', '#ae95ec')
  clouds(108, 22, '#fff5d4', '#ffd2d9')
  clouds(138, 24, '#ffe8e1', '#de9ad4')
  for (const [x, y, w] of [[215, 86, 31], [275, 129, 23], [443, 74, 28], [607, 99, 35], [702, 46, 25]]) {
    let cut = 0
    for (let i = -w; i <= w; i++) {
      if ((i + w) % 5 === 0) cut = 0.55 + pick() * 0.45
      const h = R((w - abs(i)) * cut)
      r(c, x + i, y, 1, 2 + h, i > 0 ? '#815895' : '#615289')
      r(c, x + i, y - 1, 1, 3, '#f4a165')
    }
    r(c, x - w, y - 5, 2 * w, 4, '#513e79')
    const left = x - w + 7, right = x + w - 8
    for (let k = 0; k < 6; k++)
      cable(c, left, y - w - 8 + k * 4, right, y - w - 18 + k * 5, 6, k % 2 ? cream : '#df4c88', 2)
    for (const pole of [left, right]) {
      const top = y - w - (pole === left ? 14 : 24)
      r(c, pole - 4, top, 9, y - top, '#593d74')
      r(c, pole - 1, top, 4, y - top - 1, '#aa5479')
      for (let j = top + 4; j < y - 8; j += 3) r(c, pole - 3, j, 7, 1, '#f69c8c')
      for (const j of [top, y - 9]) {
        r(c, pole - 6, j, 13, 4, '#57345d')
        r(c, pole - 5, j, 11, 2, gold)
      }
      r(c, pole, top - 8, 1, 8, '#613d7b')
      r(c, pole, top - 9, 10, 4, '#e54876')
    }
  }
  cable(c, 238, 35, 259, 93, 18, '#cc558c', 2)
  for (let j = 0; j < 3; j++)
    cable(c, 290, 87 + j * 4, 421, 38 + j * 4, 34, j === 1 ? cream : '#d7588a', 2)
  clouds(184, 32, '#ffdcdf', '#c893d9')
  clouds(235, 44, '#ca94d7', '#8667ae')
}

function balloon(size, warm) {
  const ink = '#4e3059', red = warm ? '#ee4862' : '#3779bf', dark = warm ? '#ae3255' : '#454997'
  return canvas(2 * size + 3, size * 4, b => {
    b.translate(size + 1, size + 1)
    for (let i = -size; i <= size; i++) {
      const u = i / size
      const cap = R(sqrt((size + 0.4) ** 2 - i * i))
      const half = i < 0 ? cap : R(size - size * u * u * 0.7)
      const y = i < 0 ? i : R(i * 1.5)
      r(b, -half - 1, y, 2 * half + 3, 2, ink)
      r(b, -half, y, 2 * half + 1, 2, dark)
      r(b, -half * 0.72, y, half * 1.45, 2, u < 0.58 ? cream : '#ffab68')
      r(b, -half * 0.45, y, half * 0.79, 2, u < 0.55 ? red : dark)
      r(b, half * 0.77, y, max(1, half * 0.16), 2, red)
    }
    const base = R(size * 1.5), lift = R(size * 2)
    r(b, -size * 0.36, base, size * 0.72, 3, ink)
    for (const dir of [-1, 1]) line(b, dir * R(size * 0.29), base, dir * R(size * 0.18), lift, ink)
    r(b, -size * 0.26, lift, size * 0.52, R(size * 0.39), ink)
    r(b, -size * 0.19, lift + 1, size * 0.4, 2, gold)
    if (size > 14) {
      disk(b, -1, 6, 6, ink)
      disk(b, -1, 6, 5, gold)
      glint(b, -1, 6, 3, '#fffbe1')
      r(b, -6, base + 1, 12, 1, gold)
      r(b, -1, lift - 4, 3, 4, '#ff653c')
      r(b, 0, lift - 3, 1, 3, cream)
    }
  })
}
let balloons
function flight(c, t) {
  balloons ??= [balloon(21, true), balloon(11, false), balloon(8, true)]
  c.drawImage(balloons[1], R(270 + 6 * cos(t * 0.64)), R(17 + 7 * sin(t * 1.1)))
  c.drawImage(balloons[2], R(642 + 6 * sin(t)), R(-31 + 6 * cos(t * 0.9)))
  c.drawImage(balloons[0], R(323 + 5 * sin(t * 0.59)), R(32 + 4 * cos(t * 1.17)))
}

// BELL FORGE. A casting yard sits below a travelling suspension chain.
function forge(c) {
  wash(c, '#221235', '#792143', '#e74730', '#ffb23c', '#ff5524', '#3a193e')
  const pick = random(700)
  for (let layer = 0; layer < 2; layer++) {
    const body = layer ? '#59203a' : '#ab3340'
    for (let x = 186; x < 730; x += 28) {
      const y = R((layer ? 135 : 98) + pick() * 58)
      r(c, x, y, 30, 187, body)
      r(c, x, y - 3, 29, 3, '#e5552a')
      const top = y - 20 - R(pick() * 56)
      r(c, x + 5, top, 10, y - top, body)
      r(c, x + 5, top, 2, y - top, '#ff6533')
      r(c, x + 3, top, 14, 4, body)
      r(c, x + 4, top, 12, 1, gold)
      for (let k = 0; k < 3; k++) {
        r(c, x + k * 8 + 3, y + 6, 4, 8, k === 1 ? '#ff7b34' : gold)
        r(c, x + k * 8 + 4, y + 7, 2, 4, cream)
      }
      if (pick() < 0.5) continue
      r(c, x + 3, y + 18, 13, 82, '#ff7234')
      r(c, x + 6, y + 18, 4, 82, '#ffdc6d')
      r(c, x + 12, y + 18, 1, 82, gold)
    }
  }
  r(c, 0, 193, 720, 110, '#471739')
  for (let k = 0; k < 4; k++)
    cable(c, 170, -48 - k, 740, -47 - k, 58, k === 0 ? '#ed7735' : '#381730', 2)
  for (const [x, bottom] of [[223, 68], [352, 29], [489, 41], [645, 8], [694, 23]]) {
    for (let y = -67; y < bottom; y += 9) {
      r(c, x - 2, y, 5, 7, '#2b1733')
      r(c, x, y + 1, 1, 5, '#c05745')
      r(c, x - 1, y + 5, 3, 5, '#2b1733')
    }
    if (x !== 352) {
      c.save()
      c.translate(x, bottom)
      disk(c, 0, 31, 4, '#431632')
      disk(c, 0, 31, 2, '#ed8733')
      bell(c, 0.52)
      c.restore()
    }
  }
}

function bell(c, scale) {
  const ink = '#32152b'
  const s = n => R(n * scale)
  disk(c, 0, 1, s(7), ink)
  disk(c, 0, 1, s(4), '#f4a441')
  for (let i = 0; i <= s(50); i++) {
    const y = i / scale
    const h = s(y < 20 ? sqrt(441 - (y - 20) ** 2) : 21 + 11 * ((y - 20) / 30) ** 3)
    r(c, -h - 2, i, h * 2 + 5, 1, ink)
    r(c, -h, i, 2 * h + 1, 1, '#8e3030')
    r(c, -0.79 * h, i, 1.55 * h, 1, '#e86c21')
    r(c, -0.6 * h, i, 0.78 * h, 1, gold)
    r(c, -0.45 * h, i, 0.23 * h, 1, '#ffed8d')
    r(c, -h, i, 1, 1, '#ffae30')
    if ((y > 12 && y < 17) || (y > 36 && y < 41))
      r(c, -h, i, 2 * h + 1, 1, y < 14 || (y > 36 && y < 38) ? cream : '#8f3525')
  }
  disk(c, 0, s(26), s(7), '#832538')
  disk(c, 0, s(26), s(5), '#ffea7e')
  r(c, -s(1), s(22), s(3), s(6), '#dd4a23')
  r(c, -s(36), s(49), s(72), s(9), ink)
  r(c, -s(34), s(50), s(68), s(4), '#ff8d2e')
  r(c, -s(32), s(50), s(56), s(2), cream)
  r(c, -s(26), s(56), s(50), 1, '#f9562a')
}

let casting
function chime(c, t) {
  casting ??= canvas(74, 67, b => {
    b.translate(37, 7)
    bell(b, 1)
  })
  const x = 352 + R(2 * sin(t * 2))
  line(c, 352, 20, x, 30, '#32152b', 2)
  const pin = x + R(10 * sin(t * 2 + 0.6))
  line(c, x, 81, pin, 93, '#431632', 5)
  disk(c, pin, 94, 7, '#431632')
  disk(c, pin - 1, 94, 5, '#c75029')
  disk(c, pin - 2, 93, 3, gold)
  c.drawImage(casting, x - 37, 22)
  for (let i = 0; i < 52; i++) {
    const u = (i * 0.367 + t * (0.2 + (i % 7) * 0.05)) % 1
    const x = 190 + ((i * 97) % 540) + sin(t * 3 + i) * u * 10
    r(c, x, 166 - 218 * u, 1 + i % 2, 2 + i % 3, u < 0.45 ? cream : u < 0.75 ? gold : '#f05735')
  }
}

// Three facets on each crystal, with a different rake on the near edge.
function crystals(c) {
  const pick = random(557)
  for (let j = 0; j < 3; j++) {
    const side = ['#373290', '#2b2368', '#23194d'][j]
    const face = ['#6049cf', '#8a4bb5', '#412472'][j]
    const cap = ['#60d9fb', '#ff70bc', '#863d9d'][j]
    for (let x = 165; x < 770; x += 18 + j * 12) {
      const far = abs(x - 345) > 66
      const y = R((far ? 18 : 96) + j * 38 + pick() * 71)
      const height = 290 - y
      const width = R(8 + pick() * 16 + j * 3), angle = (pick() - 0.5) * 0.43
      for (let dy = 0; dy < height;) {
        const half = min(width, R(dy * 0.38)), cx = x + R(angle * dy)
        const cut = R(max(-half, half - dy * 0.34))
        // Merge rows with the same silhouette below the tapered cap.
        let h = 1
        if (half === width && cut === -half)
          while (dy + h < height && x + R(angle * (dy + h)) === cx) h++
        r(c, cx - half, y + dy, 2 * half + 1, h, side)
        r(c, cx - half, y + dy, half + cut, h, cap)
        if (dy >= width * 3.3) r(c, cx, y + dy, half, h, face)
        if (dy < width * 3) r(c, cx + (x < 345 ? half : -half), y + dy, 1, 1, '#fbd8ff')
        dy += h
      }
    }
  }
}

// STAR MINT. Eight faceted points around the bright die.
function mint(c) {
  wash(c, '#110f35', '#252268', '#7051cb', '#d37fd6', '#56349b', '#271754')
  stars(c, 220)
  crystals(c)
  c.translate(0, 6)
  for (const n of [58, 46, 37, 29]) disk(c, 346, 67, n, '#ffbb8130')
  for (const offset of [-1, 1]) {
    for (let i = -68; i <= 68; i++) {
      const y = 67 - i * 0.29 + offset * 29 * sqrt(1 - (i / 68) ** 2)
      r(c, 346 + i, y, 1, 1, '#ffdf8788')
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = PI * i / 4
    const reach = i % 2 ? 27 : 41
    for (let k = 0; k < reach; k++) {
      const h = R((1 - k / reach) * (i % 2 ? 8 : 13))
      const cx = 346 + k * cos(a), cy = 67 + k * sin(a)
      line(c, cx, cy, cx - h * sin(a), cy + h * cos(a), '#ff9e39', 2)
      line(c, cx, cy, cx + h * sin(a), cy - h * cos(a), '#fff692', 2)
    }
  }
  disk(c, 346, 67, 11, '#fff7d9')
  disk(c, 346, 67, 9, '#e56739')
  for (let j = -8; j <= 8; j++) {
    const half = R(5 - abs(j) / 1.5)
    r(c, 346 - half, 67 + j, half, 1, '#ffc136')
    r(c, 346, 67 + j, half + 1, 1, '#fff8d6')
  }
}
function coins(c, t) {
  for (let i = 0; i < 9; i++) {
    const phase = (i * 2 * PI) / 9 + t * 0.24
    const d = 68 * cos(phase)
    const cx = 346 + R(d), cy = 73 - R(d * 0.29 + 29 * sin(phase))
    const width = R(5 * abs(cos(i * 1.48 + 4.5 * t)))
    for (let j = -5; j <= 5; j++) {
      const h = R(width * sqrt(1 - j * j / 28))
      r(c, cx - h - 1, cy + j, h * 2 + 3, 1, '#89395e')
      r(c, cx - h, cy + j, h * 2 + 1, 1, j < -3 ? cream : gold)
      if (h > 2) r(c, cx - h + 1, cy + j, h - 2, 1, '#ff8438')
    }
    if (width > 3) r(c, cx + 1, cy - 2, 1, 5, cream)
  }
  const streak = R(4 + 4 * cos(t * 3))
  glint(c, 347, 73, streak)
  for (let i = 0; i < 18; i++) {
    const n = R(2 * sin(t * 2 + i * 11))
    if (n > 0) glint(c, 203 + ((i * 79) % 505), (i * 41 % 173) - 55, n, '#ffdbff')
  }
}

// DOWNPOUR. A storm over the electric waterfront.
const towers = [[243, -11], [344, 5], [492, 27], [651, -36]]
function city(c) {
  wash(c, '#18133b', '#343384', '#6664cd', '#ff799d', '#7d40a4', '#181239')
  const pick = random(80)
  for (let j = 0; j < 3; j++) {
    const shade = ['#674b9f', '#353375', '#201d50'][j]
    for (let x = 160; x <= 730; x += 18 + j * 9) {
      const y = R(10 + pick() * 69 + 28 * j)
      const color = pick() > 0.55 ? '#ff82b8' : '#4eddec'
      const w = R(15 + j * 7 + pick() * 9)
      r(c, x, y, w, 186 - y, shade)
      r(c, x + 5, y - 5, w - 9, 6, shade)
      r(c, x + 7, y - 21, 1, 22, shade)
      r(c, x + 7, y - 21, 1, 1, color)
      r(c, x + 2, y, w - 4, 1, color)
      for (let a = x + 3; a < x + w - 3; a += 5)
        for (let b = y + 7; b < 179; b += 6)
          if (pick() > 0.37) r(c, a, b, 3, 3, pick() < 0.68 ? shade : color)
    }
  }
  for (const [x, y] of towers) {
    r(c, x - 1, y, 3, 46, '#24183e')
    for (let i = 0; i < 3; i++) {
      const w = i * 6 + 8
      r(c, x - w, y + 20 + i * 8, w * 2, 157 - y - i * 8, '#171436')
      r(c, x - w, y + 21 + i * 8, w * 2, 2, '#43d4ed')
      r(c, x - w, y + 23 + i * 8, 2, 148 - y - i * 8, '#2451a1')
      r(c, x + w - 2, y + 23 + i * 8, 2, 148 - y - i * 8, '#ff52a2')
    }
    for (let i = 0; i < 6; i++)
      r(c, x - 10, y + 49 + i * 17, 20, 3, '#413275')
    if (x === 243 || x === 492) {
      // A vertical stack of falling chevrons echoes the ticket stamp.
      for (let k = 0; k < 3; k++) {
        const z = y + 54 + k * 11
        for (let j = -10; j <= 10; j++)
          r(c, x + j, z - abs(j) * 0.65, 1, 4, k === 2 ? '#fff1af' : '#ff7794')
      }
      continue
    }
    const sign = y + 63
    disk(c, x, sign, 17, '#442460')
    disk(c, x, sign, 15, '#ff53a7')
    disk(c, x, sign, 14, '#ffe7df')
    disk(c, x, sign, 13, '#482058')
    for (let j = -10; j <= 10; j++) {
      const start = j > 0 ? -1 - j * 0.4 : -7 - j * 0.94
      const end = j >= 0 ? 7 - j * 1.1 : 1 - j * 0.48
      r(c, x + start, sign + j, end - start, 1, '#95fbff')
    }
  }
  for (let j = 0; j < 2; j++)
    cable(c, 150, -74 + 16 * j, 719, -83 + 24 * j, 66, '#1c184b', 2)
  // A breakwater and parallel strips of pearly light on the near bank.
  r(c, 0, 135, 720, 5, '#181436')
  r(c, 0, 140, 720, 148, '#16163d')
  for (const [x] of towers)
    for (let k = 0; k < 12; k++) {
      const offset = R((pick() - 0.5) * 17)
      r(c, x - 14 + offset, 140 + k * 3, R(13 + pick() * 19), 1, k % 3 ? '#b84696' : '#51c5dd')
    }
  for (let i = 0; i < 550; i++) {
    const x = 170 + R(560 * pick())
    const col = x % 72 < 48 ? '#5f3eb0' : x % 72 < 60 ? '#ff5096' : '#2bd9ef'
    r(c, x, 140 + R(148 * pick()), 1 + R(15 * pick()), 1, col)
  }
}
function storm(c, t) {
  for (let j = 0; j < 176; j++) {
    const u = (j * 0.321 + t * (0.63 + 0.08 * (j % 5))) % 1
    const x = 187 + ((j * 132.75 + 55 * (1 - u)) % 558)
    const y = 363 * u - 75
    const n = (j % 3) + 2
    const color = j % 3 ? '#83cbff77' : '#c8efffa8'
    r(c, x, y, 1, n, color)
    r(c, x - 1, y + n, 1, n, color)
  }
  for (const [x, y] of towers) {
    if (cos(t * 4 + x) > 0.1) glint(c, x, y, 1, '#ff8e90')
    for (let i = 0; i < 4; i++) {
      const shift = 8 * sin(t * 2 + i * 8 + x)
      r(c, x - 5 + shift, 141 + 4 * i, 9 + 3 * cos(t * 3 + i), 1, '#83e9ff')
    }
  }
}

// ECLIPSE. Irregular radial prominences are baked into the sky. Only the
// brightest diamond beads on the limb move, avoiding per-frame ray casts.
function eclipse(c) {
  wash(c, '#0a0920', '#201631', '#7d2040', '#fc6041', '#5c223e', '#200e29')
  stars(c, 125)
  for (let k = 0; k < 5; k++) disk(c, 346, 66, 100 - k * 12, '#ff42201a')
  const pick = random(440)
  for (let i = 0; i < 280; i++) {
    const a = PI * 2 * i / 280
    const reach = 44 + pick() * 13 + 10 * cos(a * 7) ** 6
    for (let j = 0; j < 3; j++) {
      const x = 346 + R(cos(a) * (reach - j * 5))
      const y = 66 + R(sin(a) * (reach - j * 5))
      line(c, 346 + 40 * cos(a), 66 + 40 * sin(a), x, y, ['#e6392a', '#ff7b25', '#ffcb44'][j])
    }
  }
  disk(c, 346, 66, 40, '#ffad26')
  disk(c, 346, 66, 38, '#fff389')
  disk(c, 346, 66, 36, '#fffce2')
  disk(c, 345, 65, 34, '#160d25')
  // Vertical basalt columns catch fire only on the sun-facing edge.
  for (let layer = 0; layer < 3; layer++) {
    const pale = ['#b83232', '#752034', '#401632'][layer]
    const dark = ['#691c38', '#401731', '#18122b'][layer]
    for (let x = 168; x < 735;) {
      const h = 26 * sin(x / 16 + layer * 0.5)
      const y = R(layer * 38 + 51 + pick() * 42 - h + (abs(x - 346) < 64 ? 71 : 0))
      const w = 9 + R(pick() * 25), sunset = x < 346 ? 1 : -1
      const neck = R(w * 0.34)
      for (let j = 0; j < w; j++) {
        const u = sunset < 0 ? j : w - 1 - j
        const top = y + R((w - u) * 0.6) + (u > neck && u < w - 3 ? 4 : 0)
        r(c, x + j, top, 1, 289 - top, u > neck ? dark : pale)
        r(c, x + j, top, 1, 1, u > neck ? pale : '#ff8836')
        if (u === neck - 1 || u === 1) r(c, x + j, top, 1, 20 + pick() * 35, '#e34327')
      }
      x += w
    }
  }
}
function corona(c, t) {
  const a = 0.37 + sin(t * 0.48) * 0.4
  const x = 346 + R(36 * cos(a)), y = 66 + R(36 * sin(a))
  const n = R(4 + 2 * sin(t * 3))
  disk(c, x, y, n + 3, '#ffce6280')
  disk(c, x, y, n, '#ffebaa')
  glint(c, x, y, n + 6, '#fffcdb')
  for (let j = 0; j < 42; j++) {
    const phase = (j * 0.6071 + t * (0.04 + 0.01 * (j % 6))) % 1
    const x = 210 + (j * 45.8) % 502 + 12 * sin(j + 3 * phase)
    const y = 193 - phase * 264
    if ((x - 346) ** 2 + (y - 66) ** 2 < 39 ** 2) continue
    r(c, x, y, 1, 2, phase < 0.5 ? '#ff5732' : '#ffb842')
  }
}

export const landscapes = {
  4: [loom, flight],
  5: [forge, chime],
  6: [mint, coins],
  7: [city, storm],
  8: [eclipse, corona],
}
