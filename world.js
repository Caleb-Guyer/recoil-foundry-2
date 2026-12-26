import { rect as r, line as l, disk, canvas, R, random, workerInk } from './ink.js'
import { landLayers, drawLand, orb } from './lands.js'
import { horizon } from './horizon.js'
import { localLines } from './local-lines.js'
import { valleyLines } from './valley-lines.js'
// Each landscape has a separate sky ramp, cloud pair, far and near pairs, ink and glint.
const palettes = [
  '524984 ec7669 ffb364 fff1a4 fff1b2 fda567 e36a45 af4353 8c3956 622d52 392447 ffc35c',
  '15486a 459899 92dca2 ffd887 fff9bb b7e59c 74b796 448d82 2b7070 22505a 242f49 ffc365',
  '333c94 6898db b4e9ed ffebd7 fffffb d1f6ff b1ccf5 82a7d5 6082c0 3c518a 262c58 fdeac1',
  '151138 302464 8a4686 f78393 fff7cf 995692 734280 523874 372655 251f48 1f173a ff9c5b',
  '151735 434271 4791a4 89ccb3 ffe7a3 f88954 42718a 374b73 2e3d61 292349 181731 ffc16b',
  '205590 309dc1 67d5de ffe6a0 fffde4 bcffff 96d8d1 6bb4c3 4587a4 2f597b 21284e fff9ae',
  '26142d a8334d ff7437 ffc14c ffffba ff8b41 e75738 b8373e 882843 531f3c 311839 ffd558',
  '4a4789 a171a6 ff9792 ffc67d fff5bb ffcb93 df7e81 be5573 99466a 5e3663 342750 ffe27e',
].map((s) => s.split(' ').map((k) => '#' + k))
const cache = new Map()
// The art wraps before the camera does. Keep the edges of the same peak,
// tree or ledge in lockstep at each end of the 1,024-pixel panorama.
function span(c, x, y, w, h, col) {
  r(c, x, y, w, h, col)
  if (x < 0) r(c, x + 1024, y, w, h, col)
  if (x + w > 1024) r(c, x - 1024, y, w, h, col)
}
function sky(c, s, p, f) {
  const grad = c.createLinearGradient(0, 0, 0, 216)
  for (let i = 0; i < 4; i++) grad.addColorStop(i / 3, p[i])
  r(c, 0, 0, 512, 288, grad)
  for (let i = 0; i < 130; i++) {
    let x = f() * 512,
      y = f() * 130
    c.globalAlpha = 0.15 + f() * 0.65
    if ([2, 3, 6, 7].includes(s)) {
      r(c, x, y, 1, 1, p[4])
      if (f() < 0.06) {
        r(c, x - 1, y, 3, 1, p[4])
        r(c, x, y - 1, 1, 3, p[4])
      }
    }
  }
  c.globalAlpha = 1
  if (s === 4) return
  const x = [385, 117, 392, 373, 0, 329, 380, 158][s],
    y = [104, 87, 60, 70, 0, 79, 115, 97][s],
    a = s === 3 ? 26 : s === 2 ? 18 : s === 0 ? 43 : 39
  for (let i = 6; i > 0; i--) {
    c.globalAlpha = 0.058
    orb(c, x, y, a + i * i * 2, p[4])
  }
  c.globalAlpha = 1
  orb(c, x, y, a, p[4])
  if (s === 3) {
    orb(c, x - 8, y - 7, a - 3, '#513275')
    return
  }
  for (let i = 0; i < 6; i++) {
    const start = R(a * (0.36 + i * 0.113))
    for (let dy = start; dy < start + (i < 3 ? 1 : 2); dy++) {
      const w = Math.floor(Math.sqrt((a + 0.5) ** 2 - dy * dy))
      r(c, x - w, y + dy, w * 2 + 1, 1, p[3])
    }
  }
}
function cloud(c, x, y, a, p, f) {
  // Short, wind-sheared tails below overlapping, sunlit cumulus lobes.
  const spans = [
    [-1.9, 0.23],
    [-1.36, 0.45],
    [-0.86, 0.68],
    [0, 1],
    [0.8, 0.53],
    [1.25, 0.36],
    [1.9, 0.22],
  ]
  const points = spans.map(([u, z]) => [
    R(x + a * u),
    R(a * z * (0.72 + 0.43 * f())),
    R(a * 0.08 * f()),
  ])
  const base = R(y)
  for (let i = R(x - a * 2.5); i <= x + a * 2.5; i++) {
    let h = 0,
      shine = 0
    for (let [cx, rad, b] of points) {
      const q = (i - cx) * 0.81
      if (Math.abs(q) > rad) continue
      const k = R(Math.sqrt(rad * rad - q * q)) + b
      if (k > h) {
        h = k
        shine = 1 + R(Math.max(0, q) * 0.15)
      }
    }
    if (!h) continue
    const depth = R(a * 0.07 * (1 + Math.sin(i * 0.15)))
    r(c, i, base - h, 1, h + depth, p[4])
    r(c, i, base - h + shine, 1, h - shine - 1, p[5])
  }
  for (let j = 0; j < 6; j++) {
    const w = R(a * (0.65 + 1.5 * f()))
    r(c, x - 1.82 * a + f() * a * 2 - w * 0.45, y + f() * a * 0.5 - 1, w, 1, j % 2 ? p[4] : p[5])
  }
}

// The red-rock basin. Each outcrop is carved with a cap, softer undercut
// layers and a scree apron. Its slope and cast shadow share a silhouette.
function butte(c, x, y, w, h, inks, f) {
  const [deep, face, hot, edge] = inks
  const band = R(5 + f() * 6),
    ledge = R(h * (0.4 + f() * 0.32))
  const tilt = f() * 0.08 - 0.04,
    split = 0.32 + f() * 0.42
  let notch = 0,
    knuckle = 0
  for (let i = 0; i < h; i++) {
    if (i % 4 === 0) notch = R(f() * 2) - 1
    if (i % 7 === 0) knuckle = R(f() * 3) - 1
    const t = i / h,
      flare = Math.pow(Math.max(0, (t - 0.48) * 2), 2.2)
    const shelf =
      i < 2 ? -1 : i < band ? 1 : i < band + 3 ? -1 : i >= ledge && i < ledge + 6 ? 3 : 0
    const spread = R(i * 0.063 + h * 0.44 * flare + shelf)
    const a = R(x + notch + i * tilt) - spread,
      b = R(x + w + knuckle + i * tilt) + spread
    const seam = R(x + w * split + i * tilt + Math.sin(i * 0.095) * 1.6 + notch * 0.6 - i * 0.045)
    const low = i === band || i === band + 1 || i === ledge + 5
    const lip = i === 0 || i === 2 || i === ledge || i === band - 2
    span(c, a, y + i, b - a, 1, lip ? face : deep)
    span(c, seam, y + i, b - seam, 1, low ? deep : lip ? hot : face)
    const shaft = R(w * 0.072 + Math.max(0, i - ledge) * 0.17)
    span(c, b - shaft - 1, y + i, shaft + 1, 1, lip ? edge : low ? face : hot)
    if (i < band + 3 || i > ledge) r(c, b, y + i, 1, 1, edge)
    if (i > band + 4 && i < ledge - 2 && w > 15) {
      r(c, seam - 4, y + i, 2, 1, face)
      if (i > h * 0.26) r(c, seam + R(w * 0.1), y + i, 2, 1, deep)
    }
    if (i > ledge + 6 && i % 4 === 0) span(c, a + 4, y + i, R((b - a) * f() * 0.5), 1, face)
    if (w > 32 && i > band && i < ledge - 9) {
      const z = R((i - band) * 0.15)
      span(c, a + 7 + z, y + i, 1 + R(i * 0.028), 1, face)
      span(c, b - 12 - z, y + i, 1 + R(i * 0.018), 1, hot)
    }
  }
  r(c, x + 3, y - 1, Math.max(1, w * 0.61), 2, face)
  if (w > 20) r(c, x + w * 0.48, y - 2, w * 0.26, 2, hot)
}
function ridge(c, base, amp, col, shade, f) {
  for (let x = 0; x < 1024; x++) {
    const k = (x * Math.PI) / 512,
      y = R(
        base +
          amp * (0.46 * Math.sin(k * 6) + 0.29 * Math.sin(k * 15) + 0.2 * Math.cos(k * 27)) +
          f(),
      )
    r(c, x, y, 1, 244 - y, col)
    r(c, x, y + 1, 1, 2 + Math.sin(k * 19) * 1.7, shade)
  }
}
function canyon(c, f, front) {
  const colors = front
    ? ['#672e51', '#843553', '#ae4852', '#de6a4b']
    : ['#ac4455', '#d95e4a', '#fa8a4d', '#ffd275']
  const floor = front ? 211 : 169
  if (!front) {
    ridge(c, 145, 17, '#ee8557', '#f69d5b', f)
    for (let i = 0; i < 20; i++) {
      const h = R(8 + f() * 31)
      butte(
        c,
        i * 52 + 6,
        151 - h,
        R(8 + f() * 14),
        h,
        ['#e37654', '#f08a51', '#ffab59', '#ffc673'],
        f,
      )
    }
  }
  const shapes = front
    ? [
        [25, 167, 22],
        [57, 145, 9],
        [76, 156, 18],
        [111, 184, 25],
        [240, 178, 13],
        [258, 165, 7],
        [286, 158, 42],
        [324, 177, 15],
        [486, 174, 49],
        [542, 165, 8],
        [603, 183, 36],
        [687, 148, 19],
        [704, 124, 12],
        [724, 158, 25],
        [912, 166, 37],
        [955, 176, 25],
      ]
    : [
        [35, 79, 21],
        [62, 46, 67],
        [125, 70, 17],
        [157, 111, 7],
        [210, 131, 14],
        [249, 85, 12],
        [267, 61, 18],
        [308, 119, 9],
        [450, 100, 17],
        [477, 85, 8],
        [524, 57, 42],
        [561, 92, 28],
        [621, 108, 8],
        [639, 77, 24],
        [735, 135, 37],
        [802, 89, 35],
        [870, 54, 28],
        [898, 71, 11],
        [940, 113, 14],
        [988, 133, 16],
      ]
  for (const [x, y, w] of shapes) butte(c, x, y, w, floor - y + 15, colors, f)
  if (!front) {
    // A sandstone arch spans two columns in the second half of the panorama.
    for (let x = 0; x < 45; x++) {
      const high = R(Math.sin((x * Math.PI) / 45) * 11),
        d = R(Math.sin((x * Math.PI) / 45) * 15)
      r(c, 833 + x, 86 - high, 1, 26 - d, colors[0])
      r(c, 833 + x, 86 - high, 1, 5, colors[1])
      r(c, 833 + x, 86 - high, 1, 1, colors[2])
    }
  }
  ridge(c, floor - 3, 14, front ? '#683053' : '#be5053', front ? '#a74351' : '#f4774b', f)
  // Windblown strips of dust between the two ridges.
  const haze = c.createLinearGradient(0, floor - 39, 0, floor + 28)
  haze.addColorStop(0, front ? '#96375800' : '#ff976000')
  haze.addColorStop(1, front ? '#a3414b' : '#ff995b')
  r(c, 0, floor - 39, 1024, 82, haze)
  for (let i = 0; i < 120; i++) {
    const x = R(f() * 1024),
      y = floor - 6 + R(f() * 34)
    r(c, x, y, 5 + f() * 36, 1, f() > 0.76 ? colors[2] : colors[1])
  }
  if (front)
    for (const x of [152, 431, 684, 870]) {
      const h = R(6 + f() * 8)
      const w = R(15 + f() * 17)
      r(c, x, 209 - h, w, h + 7, '#632946')
      for (let i = 0; i < 6; i++) r(c, x + i * 2, 209 - h - i, w - i * 4, 1, '#632946')
      r(c, x + w - 7, 201 - h, 3, 9, '#632946')
      r(c, x + 4, 213 - h, 4, h, '#812f4d')
      for (let i = 12; i < w - 2; i += 6) r(c, x + i, 213 - h, 3, 3, '#d76b51')
      r(c, x - 6, 216, w + 13, 2, '#69304b')
      r(c, x - 11, 219, w + 21, 1, '#873655')
    }
}
function pine(c, x, y, h, col, lit, snow) {
  span(c, x - 1, y - h, 2, h, col)
  const depth = R(h * 0.24)
  for (let j = 0; j < 5; j++) {
    const w = h * (0.074 + j * 0.026),
      yy = y - h + j * h * 0.15
    for (let k = 0; k < depth; k++) {
      const a = R(
        ((k * w) / depth) * (0.83 + 0.12 * Math.sin(k * 1.3 + x) + 0.07 * Math.sin(k * 2.1)),
      )
      span(c, x - a, yy + k, a * 2 + 1, 1, col)
      span(
        c,
        x + R(a * 0.2),
        yy + k,
        Math.max(1, a * 0.8),
        1,
        snow && k < depth * 0.72 ? '#a6cbec' : lit,
      )
    }
  }
}
function peak(c, x, y, h, w, col, lit, snow, f) {
  let a = 0
  for (let i = 0; i < h; i++) {
    a += (f() - 0.5) * 3
    let wing = (i * w) / h
    span(c, x - wing + a, y + i, wing * 2, 1, col)
    let b = wing * 0.24 * Math.sin(i * 0.09) + wing * 0.1 * Math.cos(i * 0.26) + Math.sin(i * 0.52)
    span(c, x + b + a, y + i, wing - b, 1, lit)
    if (snow && i < 0.54 * h) {
      let u = i / h
      span(c, x - wing * (1 - u * 2) + a, y + i, Math.max(1, wing * (1.7 - 3 * u)), 1, '#ddf3ff')
      if (i > 3) span(c, x + wing * 0.53 + a, y + i, wing * (0.48 - u * 0.84), 1, '#e7fcff')
    }
  }
}
function viaduct(c, col, lit) {
  for (let x = 0; x < 1024; x += 64) {
    for (let k = 0; k < 64; k++) {
      const h = R(Math.sqrt(Math.max(0, 27 * 27 - (k - 32) ** 2)))
      const y = h === 0 ? 231 : 197 - h
      r(c, x + k, 159, 1, y - 159, col)
      r(c, x + k, y - 3, 1, 2, lit)
    }
    span(c, x - 7, 176, 14, 4, col)
    span(c, x - 4, 178, 2, 47, lit)
    for (let j = 0; j < 4; j++) r(c, x + 16 * j, 153, 2, 7, col)
  }
  r(c, 0, 153, 1024, 1, col)
  r(c, 0, 158, 1024, 3, lit)
}
function ropeway(c, col, lit) {
  for (let x = -39; x < 1024; x += 256) {
    cable(c, x, 89, 256, 33, col)
    cable(c, x, 92, 256, 33, col)
    for (const side of [-1, 1]) l(c, x + side * 3, 89, x + side * 14, 229, col, 2)
    for (let k = 0; k < 8; k++) {
      const w = 4 + k,
        y = 92 + k * 17
      l(c, x - w, y, x + w, y + 17, col)
      l(c, x + w, y, x - w, y + 17, col)
    }
    r(c, x - 11, 88, 22, 3, col)
  }
}
function skyline(c, col, lit, gl) {
  for (const x of [118, 702]) {
    r(c, x - 18, 110, 36, 122, col)
    for (let i = 0; i < 4; i++) {
      r(c, x - 15 + i * 3, 99 - i * 10, 30 - i * 6, 22, col)
      r(c, x - 15 + i * 3, 99 - i * 10, 30 - i * 6, 1, lit)
    }
    r(c, x - 2, 54, 4, 28, col)
    r(c, x, 38, 1, 31, col)
    r(c, x, 37, 1, 2, gl)
    for (let i = -1; i <= 1; i++) {
      r(c, x + i * 3 - 1, 76, 2, 37, lit)
      r(c, x + i * 3, 77, 1, 29, gl)
    }
    for (let i = 0; i < 10; i++) {
      r(c, x - 12, 115 + i * 5, 24, 1, lit)
      r(c, x - 10 + (i % 3) * 5, 115 + i * 5, 4, 1, gl)
    }
  }
}
function grotto(c, p, f, front) {
  const col = p[front ? 9 : 7],
    lit = p[front ? 8 : 6],
    base = front ? 209 : 174
  for (let i = 0; i < 51; i++) {
    const x = R(20 * i + f() * 9),
      h = R(17 + Math.sin(i * 0.7) * 12 + f() * (front ? 36 : 83))
    const k = R(25 + f() * 68)
    for (let j = 0; j < h; j++) {
      const w = R((1 - j / h) ** 2 * 24 + (1 - j / h) * 6 + f())
      span(c, x - w, j, w * 2 + 1, 1, col)
      span(c, x + w * 0.55, j, Math.max(1, w * 0.45), 1, lit)
    }
    if (i % 3 === 0) {
      for (let j = 0; j < k; j++) {
        const w = R((j / k) ** 2 * 28 + (j / k) * 6 + f() * 0.8)
        span(c, x - w, base - k + j, w * 2 + 1, 1, col)
        span(c, x + w * 0.45, base - k + j, Math.max(1, w * 0.55), 1, lit)
      }
    }
  }
  ridge(c, base - 3, 16, col, lit, f)
  if (!front) return
  for (const x of [52, 337, 620, 967]) {
    const y = R(f() * 62 + 51)
    for (let i = 0; i < y; i += 4) {
      r(c, x - 1, i, 3, 3, col)
      r(c, x, i + 2, 1, 2, col)
    }
    for (let i = 5; i > 0; i--) {
      c.globalAlpha = 0.075
      orb(c, x, y + 6, i * i + 4, p[5])
    }
    c.globalAlpha = 1
    r(c, x - 5, y, 11, 12, col)
    r(c, x - 7, y, 15, 3, col)
    r(c, x - 4, y + 3, 9, 7, '#f7814b')
    r(c, x - 3, y + 4, 7, 5, p[11])
    r(c, x, y + 2, 1, 9, col)
  }
  for (let i = 0; i < 30; i++) {
    const x = f() * 1024,
      y = 195 + f() * 35
    for (let k = 0; k < 4; k++) {
      const len = f() * 17 + 5
      l(c, x, y, x + f() * 16 - 8, y - len, '#335071', 3)
      l(c, x + 1, y, x + (k - 1.5) * 6, y - len, '#40789a')
    }
  }
}
function plant(c, x, y, col, light, glint, f, s) {
  const h = 20 + f() * 50,
    w = 17 + f() * 40
  r(c, x, y - h, w, h + 60, col)
  r(c, x + w - 3, y - h, 3, h, light)
  if (s === 3) {
    r(c, x + 6, y - h - 6, w - 16, 6, col)
    l(c, x + 8, y - h - 17, x + 8, y - h, col)
    r(c, x + 8, y - h - 19, 1, 2, glint)
    for (let i = 3; i < w - 6; i += 5)
      for (let j = 4; j < h; j += 5)
        if (f() < 0.54) r(c, x + i, y - h + j, 2, 2, f() < 0.2 ? glint : light)
    if (f() < 0.38) r(c, x + 3, y - h + 2, w - 9, 2, '#f39391')
  } else {
    for (let i = 0; i < 2; i++) {
      let a = x + 4 + i * 11,
        b = y - h - 20 - f() * 52
      r(c, a, b, 7, y - h - b, col)
      r(c, a + 6, b, 1, y - h - b, light)
      r(c, a - 1, b, 9, 3, light)
      r(c, a, b + 6, 7, 4, light)
      r(c, a, b + 14, 7, 4, light)
      r(c, a, b - 1, 7, 1, glint)
    }
    r(c, x - 2, y - h, w + 5, 2, light)
    for (let i = 4; i < w - 7; i += 6) r(c, x + i, y - h + 7, 3, 9, f() < 0.5 ? glint : light)
    for (let i = 0; i < 3; i++) {
      r(c, x + w - 13 + i * 4, y - h + 23, 2, h, light)
    }
  }
}
function furnaces(c, col, lit, gl) {
  for (const x of [84, 152, 593, 666, 730]) {
    const y = x % 3 === 0 ? 89 : 76
    for (let i = 1; i < 9; i++) {
      c.globalAlpha = 0.26 - i * 0.023
      orb(c, x - R(i ** 1.7), y - i * 7, 9 + i * 2, '#5c2442')
    }
    c.globalAlpha = 1
    for (let i = 0; i < 150; i++) {
      const w = 14 + R((i - 42) ** 2 * 0.0025)
      r(c, x - w, y + i, w * 2, 1, col)
      r(c, x + w - 6, y + i, 5, 1, lit)
      if (i < 6 || (i >= 45 && i < 49)) r(c, x - w - 1, y + i, 2 * w + 2, 1, lit)
    }
    r(c, x - 18, y, 36, 2, gl)
    r(c, x - 20, y + 4, 40, 3, col)
    for (let i = -1; i <= 1; i++) r(c, x + i * 5 - 1, y + 15, 2, 21, lit)
  }
}
function island(c, x, y, base, col, lit, gl, f, beacon) {
  peak(c, x, y, base - y + 16, 77, col, lit, false, f)
  if (!beacon) {
    for (let i = -3; i < 4; i++) {
      let a = x + i * 12,
        b = R(y + Math.abs(i) * 5 + f() * 5 - 8)
      r(c, a, b, 13, base - b, col)
      for (let k = 0; k < 6; k++) r(c, a + k - 1, b - k, 15 - k * 2, 1, col)
      r(c, a + 1, b + 2, 10, 7, lit)
      r(c, a + 3, b + 4, 2, 3, col)
      r(c, a + 7, b + 4, 2, 3, col)
    }
    return
  }
  for (let i = 0; i < 55; i++) {
    const w = 5 + R(i * 0.06)
    r(c, x - w, y - 44 + i, w * 2, 1, col)
    r(c, x + 1, y - 44 + i, w - 1, 1, lit)
    if (i % 19 < 5) r(c, x - w, y - 44 + i, w * 2, 1, col)
  }
  r(c, x - 9, y - 42, 18, 3, col)
  r(c, x - 6, y - 51, 12, 10, col)
  r(c, x - 4, y - 51, 8, 8, gl)
  r(c, x - 8, y - 53, 16, 3, col)
  for (let i = 0; i < 6; i++) r(c, x - 5 + i, y - 54 - i, 11 - i * 2, 1, col)
  r(c, x, y - 67, 1, 9, col)
  for (let i = 0; i < 87; i++) {
    c.globalAlpha = 0.23 * (1 - i / 87)
    r(c, x + 5 + i, y - 48 - i * 0.18, 1, 3 + i * 0.25, gl)
  }
  c.globalAlpha = 1
}
function pagoda(c, x, y, col, lit) {
  r(c, x - 1, y - 17, 2, 28, col)
  r(c, x - 4, y - 7, 8, 2, col)
  for (let k = 0; k < 5; k++) {
    const h = y + k * 16,
      w = 11 + k * 3
    r(c, x - w + 3, h + 6, w * 2 - 6, 13, col)
    for (let i = -1; i <= 1; i++) r(c, x + i * 5 - 1, h + 11, 2, 4, lit)
    for (let i = 0; i < 9; i++) {
      const span = 3 + R((i / 8) ** 2 * (w + 7))
      r(c, x - span, h + i, span * 2 + 1, 1, col)
    }
    for (let i = 0; i < 5; i++) {
      r(c, x - w - 7 + i, h + 5 + i, i + 2, 1, col)
      r(c, x + w + 6 - i * 2, h + 5 + i, i + 2, 1, col)
    }
  }
  r(c, x - 23, y + 79, 46, 82, col)
}
function landscape(c, s, p, f, front) {
  let col = p[front ? 9 : 7],
    lit = p[front ? 8 : 6],
    gl = p[11],
    base = front ? 223 : 174
  if (s === 0) return canyon(c, f, front)
  if (s === 4) return grotto(c, p, f, front)
  if (s === 7) {
    for (let i = 0; i < 8; i++) {
      let x = i * 128 + f() * 36,
        h = (front ? 25 : 36) + f() * (front ? 50 : 88)
      peak(c, x, base - h, h, 120, col, lit, false, f)
    }
    if (front)
      for (const x of [402, 921]) {
        pagoda(c, x, 114, col, gl)
        peak(c, x, 185, 51, 72, col, lit, false, f)
      }
  } else if (s === 1 || s === 2) {
    for (let i = 0; i < 10; i++) {
      const h = front ? 28 + f() * 70 : 56 + f() * 96
      peak(c, i * 104, base - h, h, 140, col, lit, !front && s === 2, f)
    }
    if (front && s === 1) viaduct(c, col, lit)
    if (front && s === 2) ropeway(c, col, lit)
    if (front)
      for (let i = 0; i < 79; i++) {
        let h = 22 + Math.sin(i * 0.3) * 14 + f() * 42
        pine(c, i * 13, base + 11, h, col, lit, s === 2)
      }
  } else if (s === 3 || s === 6) {
    if (s === 6 && front) furnaces(c, col, lit, gl)
    for (let i = 0; i < 33; i++) {
      if (s === 6 && i % 3 === 1) continue
      plant(c, i * 30 + 5, base + 6 + (front ? 0 : -f() * 45), col, lit, gl, f, s)
    }
    if (s === 3 && front) skyline(c, col, lit, gl)
  } else {
    if (front)
      for (const [x, y, beacon] of [
        [151, 178, true],
        [387, 193, false],
        [575, 167, true],
        [813, 179, false],
      ])
        island(c, x, y, base, col, lit, gl, f, beacon)
    else
      for (let i = 0; i < 4; i++) peak(c, i * 267, base - 20 - f() * 27, 52, 98, col, lit, false, f)
  }
  r(c, 0, base, 1024, 100, col)
  if (s === 5 || s === 1 || s === 7) {
    for (let i = 0; i < 280; i++)
      r(c, f() * 1024, base + f() * 65, 3 + f() * 32, 1, i % 8 === 0 ? gl : lit)
  } else
    for (let i = 0; i < 145; i++) r(c, f() * 1024, base + f() * 60, 10 + f() * 90, f() * 2, lit)
}
function cable(c, x, y, w, drop, col) {
  for (let i = 0; i < w; i++) {
    const u = i / w
    span(c, x + i, y + R(4 * drop * u * (1 - u)), 1, 1, col)
  }
}
function desertLine(c, p, f) {
  const ink = p[10],
    steel = '#532c4b'
  // A pair of uneven lines of insulated copper wire.
  for (let x = -118; x < 1024; x += 256) {
    cable(c, x, 171, 256, 18, steel)
    cable(c, x, 174, 256, 20, steel)
    r(c, x - 1, 167, 3, 80, ink)
    r(c, x + 2, 167, 1, 80, '#9c4352')
    r(c, x - 7, 171, 15, 2, ink)
    r(c, x - 6, 175, 13, 2, ink)
    for (const i of [-6, -3, 3, 6]) {
      r(c, x + i, 168, 1, 4, ink)
      r(c, x + i, 168, 1, 1, '#f7b568')
    }
  }
  for (const x of [53, 302, 602, 820]) {
    const h = R(f() * 19 + 22),
      y = 243 - h
    r(c, x - 2, y, 5, h, ink)
    r(c, x - 1, y - 2, 3, 2, ink)
    r(c, x + 2, y + 1, 1, h * 0.58, '#96404f')
    for (const side of [-1, 1]) {
      const top = R(y + h * (0.12 + f() * 0.27)),
        len = R(f() * 6 + h * 0.25)
      const u = x + (side < 0 ? -9 : 6)
      r(c, u, top, 4, len, ink)
      r(c, u + 1, top - 2, 2, 2, ink)
      r(c, u + (side < 0 ? 1 : -6), top + len - 2, 9, 4, ink)
    }
  }
  ridge(c, 236, 9, ink, '#4f2848', f)
  for (let i = 0; i < 62; i++) {
    const x = f() * 1024,
      y = 236 + f() * 6
    for (let j = 0; j < 3; j++) l(c, x, y + 3, x + f() * 10 - 5, y - f() * 8, ink)
  }
}
function windmill(c, x, y, t, col) {
  // The tail vane stays fixed while the blades turn.
  for (const dir of [-1, 1]) l(c, x + dir, y, x + dir * 8, y + 60, col, 2)
  for (let i = 0; i < 4; i++) {
    const a = i + 2,
      b = y + 14 + 11 * i
    l(c, x - a, b, x + a, b + 11, col)
    l(c, x + a, b, x - a, b + 11, col)
  }
  r(c, x - 6, y + 17, 13, 2, col)
  r(c, x - 26, y - 1, 27, 2, col)
  r(c, x - 27, y - 4, 5, 8, col)
  for (let i = 0; i < 10; i++) {
    const a = t * 1.12 + i * Math.PI * 0.2,
      u = Math.cos(a),
      v = Math.sin(a)
    l(c, x + u * 4, y + v * 4, x + u * 16, y + v * 16, col)
    l(c, x + u * 9 - v, y + v * 9 + u, x + u * 15 - v * 2, y + v * 15 + u * 2, col, 2)
  }
  disk(c, x, y, 4, col)
  disk(c, x, y, 1, '#d86651')
}
function roadside(c, s, p, f) {
  let ink = p[10],
    col = p[9],
    gl = p[11]
  if (s === 0) return desertLine(c, p, f)
  if (s === 3 || s === 6) {
    for (let i = 0; i < 16; i++) {
      const x = i * 64
      l(c, x, 212, x + 32, 235, ink, 2)
      l(c, x + 32, 235, x + 64, 212, ink, 2)
      r(c, x, 210, 3, 35, ink)
      r(c, x + 1, 206, 1, 2, gl)
    }
    r(c, 0, 208, 1024, 4, ink)
    r(c, 0, 237, 1024, 4, ink)
    return
  }
  if (s === 4) {
    cable(c, -83, 162, 128, 23, ink)
    for (let i = 0; i < 8; i++) {
      const x = i * 128 + 45
      r(c, x, 158, 5, 90, ink)
      r(c, x - 13, 158, 31, 4, ink)
      l(c, x - 12, 162, x, 178, ink, 2)
      l(c, x + 16, 162, x + 3, 178, ink, 2)
      cable(c, x, 162, 128, 23, ink)
    }
    ridge(c, 229, 16, ink, col, f)
    return
  }
  for (let i = 0; i < 8; i++) {
    const x = 35 + i * 128,
      y = 228 + R(f() * 10)
    if (s === 7) {
      if (i % 3 === 1) {
        r(c, x - 23, y - 41, 47, 4, ink)
        r(c, x - 19, y - 33, 39, 2, ink)
        r(c, x - 1, y - 38, 3, 7, ink)
        for (const side of [-1, 1]) {
          l(c, x + 14 * side, y - 37, x + 17 * side, y + 12, ink, 3)
          l(c, x + 20 * side, y - 41, x + 25 * side, y - 43, ink, 2)
        }
      } else pine(c, x, y + 10, 34 + f() * 40, ink, col, false)
    } else if (s === 1 || s === 2) pine(c, x, y + 18, 44 + f() * 62, ink, col, false)
    else if (s === 5) {
      if (i % 3 === 2) continue
      l(c, x - 31, y - 18, x + 37, y - 18, ink, 3)
      r(c, x - 29, y - 16, 62, 4, ink)
      r(c, x - 20, y - 12, 45, 4, ink)
      if (i % 2 === 0) {
        r(c, x - 12, y - 28, 25, 10, ink)
        r(c, x - 3, y - 43, 2, 18, ink)
        l(c, x - 18, y - 19, x - 3, y - 41, ink)
        r(c, x + 2, y - 25, 8, 3, gl)
      } else {
        r(c, x, y - 65, 2, 49, ink)
        for (let k = 1; k < 39; k++) {
          r(c, x + 3, y - 63 + k, k * 0.43, 1, ink)
          r(c, x - 2 - k * 0.55, y - 63 + k, k * 0.55, 1, ink)
        }
        // A split boom secures the sail corners to the mast.
        r(c, x - 4, y - 60, 9, 1, ink)
        r(c, x - 23, y - 25, 43, 1, ink)
        l(c, x - 23, y - 25, x - 16, y - 18, ink)
        l(c, x + 19, y - 25, x + 25, y - 18, ink)
      }
      r(c, x - 19, y - 7, 44, 1, col)
      r(c, x - 26, y - 5, 30, 1, col)
    }
  }
  r(c, 0, 241, 1024, 47, ink)
  r(c, 0, 238, 1024, 2, ink)
}
// Only rasterize and scroll the rows that can contain ink. These are
// padded [top, bottom) bounds for the four deterministic 1024px strips
// behind each route. The opaque sky still covers the entire screen.
const clouds = [16, 160]
const bands = [
  // Keep the canyon haze gradients at their original raster origin.
  [clouds, [0, 256], [0, 264], [152, 264]],
  [clouds, [16, 288], [104, 288], [128, 288]],
  [clouds, [16, 288], [80, 288], [128, 288]],
  [clouds, [40, 288], [24, 288], [200, 256]],
  [null, [0, 256], [0, 256], [152, 264]],
  [clouds, [128, 288], [88, 288], [152, 288]],
  [clouds, [8, 288], [0, 288], [200, 256]],
  [clouds, [40, 288], [88, 288], [160, 288]],
]
function strip([top, bottom], draw) {
  return canvas(1024, bottom - top, (c) => {
    c.translate(0, -top)
    draw(c)
  })
}
export function* sceneLayers(s) {
  if (s >= 8 && s < 14) {
    yield* landLayers(s)
    return
  }
  const p = palettes[s],
    f = random(4097 + s)
  yield canvas(512, 288, (c) => sky(c, s, p, f))
  const rows = bands[s]
  yield rows[0] &&
    strip(rows[0], (c) => {
      c.globalAlpha = s === 3 ? 0.27 : s === 6 ? 0.42 : s === 0 ? 0.78 : 0.82
      for (const [x, y, a] of [
        [96, 71, 24],
        [201, 112, 13],
        [276, 55, 18],
        [408, 144, 12],
        [505, 63, 28],
        [673, 114, 22],
        [782, 42, 15],
        [907, 84, 26],
      ])
        cloud(c, x, y, a, p, f)
    })
  yield strip(rows[1], (c) => landscape(c, s, p, f, false))
  yield strip(rows[2], (c) => landscape(c, s, p, f, true))
  yield strip(rows[3], (c) => roadside(c, s, p, f))
}
export const buildScene = (s) => Array.from(sceneLayers(s))

// The page needs the current region, three tickets and two other stops.
// Battle can also keep the finished layers left over from making preview
// crops. Bound this by the number of unique landscapes, even after loops.
const maxRegions = workerInk ? 14 : 6
export function discard(layers) {
  for (const layer of layers) {
    if (layer?.close) layer.close()
    else if (layer?.getContext) layer.width = 0
  }
}
export function storeScene(s, layers) {
  if (cache.has(s)) {
    discard(layers)
    return
  }
  if (cache.size >= maxRegions) {
    const oldest = cache.keys().next().value
    discard(cache.get(oldest))
    cache.delete(oldest)
  }
  cache.set(s, layers)
}
export function touchScene(s) {
  const layers = cache.get(s)
  if (layers) {
    cache.delete(s)
    cache.set(s, layers)
  }
  return layers
}
let lastScene
export function prepareScene(s) {
  if (s !== lastScene) {
    touchScene(s)
    lastScene = s
  }
  if (!cache.has(s)) storeScene(s, buildScene(s))
  return cache.get(s)
}
// Static windows need only a strip of each panorama. Keep their tiny
// crops independent of the full-size parallax cache.
const previews = new Map()
const windows = { ticket: [26, 69, 512, 119], sample: [33, 62, 488, 83], event: [30, 28, 173, 260] }
export function makeWindow(s, id, layers) {
  const [cam, y, w, h] = windows[id]
  return canvas(w, h, (c) => {
    c.translate(0, -y)
    world(c, s, cam, 0, true, layers)
  })
}
export function hasPreviews(s) {
  return Object.keys(previews.get(s) || {}).length === 3
}
export function addPreviews(s, set) {
  previews.set(s, set)
}
export function still(s, id) {
  if (!previews.has(s)) previews.set(s, {})
  const group = previews.get(s)
  return (group[id] ??= makeWindow(s, id, prepareScene(s)))
}
export function world(
  c,
  s,
  cam,
  time,
  calm = false,
  layers = prepareScene(s),
  load = 0,
  field = false,
  landscape,
) {
  const living = !calm && landscape
  if (s >= 8 && s < 14) return drawLand(c, layers, s, cam, time, calm, load, field, living)
  const t = calm ? 0 : time,
    d = cam + t * 123
  const reused = field && horizon(c, layers, bands[s], cam, d, false)
  const transit = s === 1 || s === 2
  if (!reused) c.drawImage(layers[0], 0, 0)
  for (let i = 1; i < 5; i++) {
    if (!layers[i]) continue
    const x = -(((R(d * [0, 0.032, 0.078, 0.221, 0.574][i]) % 1024) + 1024) % 1024)
    if (!reused || i > 2) {
      const top = bands[s][i - 1][0]
      c.drawImage(layers[i], x, top)
      if (x < -512) c.drawImage(layers[i], x + 1024, top)
    }
    if (i === 3 && s === 0)
      for (const site of [203, 658]) {
        const u = ((x + site + 1054) % 1024) - 30
        if (u < 542) windmill(c, u, 158, t, palettes[s][9])
      }
    // The train, lift and hammer sit on the near strip. Other traffic
    // crosses behind it, outside the cached horizon on both render paths.
    if (i === (transit || s === 6 ? 3 : 2)) {
      if (living) {
        const alpha = c.globalAlpha
        c.globalAlpha = alpha * (1 - 0.68 * load)
        const draw = s < 4 ? localLines : valleyLines
        draw(c, s, d, t, living.action, living.beat)
        c.globalAlpha = alpha
      } else if (transit) localLines(c, s, d, 0)
    }
    if (i === 2 && (s === 5 || (!living && s !== 4 && s !== 6)))
      for (let k = 0; k < 4; k++) {
        const xx = 516 - ((d * 0.19 + k * 15) % 620),
          yy = 76 + Math.sin(k * 4) * 6 + Math.sin(t + 3 * k) * 3
        const tip = yy + Math.sin(6 * t + k) * 2
        l(c, xx - 3, tip, xx, yy + 1, palettes[s][9])
        l(c, xx, yy + 1, xx + 3, tip, palettes[s][9])
      }
  }
  if (s === 2 || s === 4 || s === 6 || s === 3) {
    const alpha = c.globalAlpha
    c.globalAlpha = alpha * (1 - 0.76 * load)
    c.fillStyle = palettes[s][s === 3 ? 6 : 11]
    for (let i = 0; i < 60; i++) {
      // A signed remainder strands flakes off the left edge on longer rides.
      const drift = 1300 + i * 3217 - d * (0.35 + (i % 5) * 0.15)
      const x = (((drift % 521) + 521) % 521) - 4,
        y = (((i * 431 + (s === 2 ? t : -t) * ((i % 9) + 12)) % 260) + 260) % 260
      c.fillRect(R(x), R(y), 1 + (i % 3), 1)
    }
    c.globalAlpha = alpha
  }
}
