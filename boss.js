import { hitPalette } from './hit-art.js'

// The locomotive. Sprite coordinates are measured from the top; y=84 is rail level.
// A small indexed surface preserves hard pixel edges through all the articulation.
const forge = (() => {
  // The entrance runs from a negative time into the first playable pose.
  const cycle = (t) => t - Math.floor(t)
  const palette = [
    '000000',
    '17132c',
    '352342',
    '603650',
    '914055',
    'af4850',
    'dd5142',
    'f47441',
    'ffad4e',
    'ffdb69',
    'fff1bc',
    'fff8db',
    '434363',
    '6c88a0',
    'aac3c0',
    'd3e4cc',
    '933743',
    '571e37',
    '2b1f35',
    'ef914b',
  ]
  palette.push('402363', '6534a8', '9358f0', 'd488ff', 'edaeff', '81e0ff', 'eef6ff')
  const [
    _,
    ink,
    coal,
    rust,
    wine,
    red,
    scarlet,
    orange,
    amber,
    gold,
    straw,
    white,
    iron,
    steel,
    fog,
    light,
    blood,
    maroon,
    black,
    brass,
    indigo,
    grape,
    violet,
    lilac,
    arc,
    ice,
    frost,
  ] = palette.map((v, i) => i)
  const colors = palette.map((v, i) =>
    i ? parseInt('ff' + v.slice(4) + v.slice(2, 4) + v.slice(0, 2), 16) >>> 0 : 0,
  )
  const impact = hitPalette(colors)
  const w = 192,
    h = 148,
    left = 12,
    top = 60,
    pix = new Uint8Array(w * h)
  let board, brush, image, rgba

  function show(c, flash) {
    if (!board) {
      board =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(w, h)
          : typeof document !== 'undefined'
            ? document.createElement('canvas')
            : new c.canvas.constructor(w, h)
      board.width = w
      board.height = h
      brush = board.getContext('2d')
      image = brush.createImageData(w, h)
      rgba = new Uint32Array(image.data.buffer)
    }
    const ramp = impact(flash)
    for (let i = 0; i < pix.length; i++) rgba[i] = ramp[pix[i]]
    brush.putImageData(image, 0, 0)
    c.drawImage(board, -left, -top - 84)
  }
  const dot = (col, x, y) => {
    pix[(y + top) * w + x + left] = col
  }
  function rect(col, x, y, a = 1, b = 1) {
    for (let i = (y + top) * w + x + left; b > 0; b--, i += w) pix.fill(col, i, i + a)
  }
  function line(col, x, y, u, v, thick = 1) {
    const len = Math.max(1, Math.abs(u - x), Math.abs(v - y))
    for (let i = 0; i <= len; i++) {
      const a = x + Math.round(((u - x) * i) / len),
        b = y + Math.round(((v - y) * i) / len)
      if (thick === 1) dot(col, a, b)
      else rect(col, a, b, thick, thick)
    }
  }
  function disc(col, x, y, r) {
    for (let j = -r; j <= r; j++) {
      const dx = Math.floor(Math.sqrt((r + 0.33) ** 2 - j * j))
      rect(col, x - dx, y + j, 1 + 2 * dx)
    }
  }
  // Convex plates and bevels
  function plate(col, ...xy) {
    let lo = xy[1],
      hi = lo
    for (let i = 3; i < xy.length; i += 2) {
      lo = Math.min(lo, xy[i])
      hi = Math.max(hi, xy[i])
    }
    for (let y = lo; y <= hi; y++) {
      let a = 1e3,
        b = -1e3
      for (let i = 0, j = xy.length - 2; i < xy.length; j = i, i += 2) {
        const y1 = xy[i + 1],
          y2 = xy[j + 1]
        if (y === y1) {
          a = Math.min(a, xy[i])
          b = Math.max(b, xy[i])
        }
        if (y1 < y !== y2 < y) {
          const x = Math.round(xy[i] + ((xy[j] - xy[i]) * (y - y1)) / (y2 - y1))
          a = Math.min(a, x)
          b = Math.max(b, x)
        }
      }
      if (b >= a) rect(col, a, y, b - a + 1)
    }
  }
  function pin(x, y, col = steel) {
    rect(ink, x - 1, y, 3, 2)
    dot(col, x, y)
    dot(rust, x, y + 1)
  }
  function wheel(x, r, theta) {
    const y = 83 - r
    disc(ink, x, y, r)
    disc(iron, x, y, r - 2)
    disc(steel, x, y - 1, r - 3)
    disc(rust, x, y, r - 3)
    disc(ink, x, y, r - 4)
    for (let i = 0; i < 8; i++) {
      const a = theta + (i * Math.PI) / 4
      const dx = Math.round((r - 4) * Math.cos(a)),
        dy = Math.round((r - 4) * Math.sin(a))
      line(coal, x, y, x + dx, y + dy, 2)
      line(i % 2 ? wine : iron, x, y, x + dx, y + dy)
    }
    disc(ink, x, y, 4)
    disc(red, x, y, 3)
    disc(rust, x, y + 1, 2)
    const cx = x + Math.round(Math.cos(theta) * 4),
      cy = y + Math.round(Math.sin(theta) * 4)
    disc(ink, cx, cy, 3)
    disc(brass, cx, cy, 2)
    dot(straw, cx, cy)
    rect(steel, x - 3, 82, 6)
  }
  function bogie(theta) {
    rect(ink, 13, 50, 101, 16)
    rect(rust, 15, 59, 96, 3)
    rect(iron, 18, 61, 93)
    rect(ink, 63, 63, 52, 8)
    wheel(22, 9, theta * 1.57)
    wheel(44, 14, theta)
    wheel(73, 14, theta)
    wheel(102, 14, theta)
    const x = 44 + Math.round(7 * Math.cos(theta)),
      y = 69 + Math.round(7 * Math.sin(theta))
    rect(ink, x - 3, y - 3, 65, 7)
    rect(iron, x, y - 2, 59, 4)
    rect(fog, x, y - 2, 59)
    rect(steel, x, y - 1, 59)
    rect(rust, x, y + 2, 59)
    for (let i = 0; i < 3; i++) {
      disc(ink, x + 29 * i, y, 4)
      disc(brass, x + 29 * i, y, 3)
      disc(rust, x + 29 * i, y, 2)
      dot(white, x + 29 * i - 1, y - 1)
    }
    rect(ink, 22, 64, x - 28, 5)
    rect(steel, 22, 65, x - 28, 2)
    line(ink, 23 + x - 42, 64, x - 2, y - 2, 5)
    line(iron, x - 18, 65, x - 1, y - 1, 3)
    line(light, x - 18, 65, x - 1, y - 1)
    pin(x, y)
  }
  function fire(x, y, i, t, len) {
    const p = cycle(t * (1.25 + (i % 4) * 0.33) + i * 0.381)
    const u = Math.round(x + p * (6 + (i % 6))),
      v = Math.round(y - p * len)
    line(p < 0.4 ? gold : p < 0.8 ? orange : red, u, v, u + 1, v - 1)
  }
  function exhaust(t, wind, health, drift) {
    const scorch = health < 0.42
    for (let i = 10; i >= 0; i--) {
      const p = (i + cycle(t * 12)) / 11
      const x = 48 + Math.round(drift * p * p + 6 * Math.sin(p * 13 - t * 4) * p)
      const y = -2 - Math.round(34 * p + 5 * Math.cos(p * 19 - t * 3) * p)
      const r = Math.round((1 - p * p) * (9 + 4 * Math.sin(3 * p)))
      if (!r) continue
      disc(scorch ? coal : iron, x, y, r)
      disc(scorch ? iron : steel, x, y - 2, r - 1)
      if (p > 0.25) disc(scorch ? steel : fog, x + 2, y - Math.round(r * 0.8), Math.round(r * 0.34))
      disc(scorch ? coal : iron, x + 1, y + Math.round(r * 0.4), Math.round(r * 0.7))
      if (p < 0.35) disc(wind > 0.2 ? orange : rust, x, y + 2, Math.round(r * 0.6))
    }
    for (let i = 0; i < 16; i++) {
      const p = cycle(t * (1.2 + (i % 4) * 0.31) + i * 0.61)
      const x = 44 + Math.round((i % 9) + p * p * Math.min(17 + i * 4, drift)),
        y = -1 - Math.round(p * (23 + i))
      line(p < 0.4 ? gold : orange, x, y, x + Math.round(2 * p), y - 1)
    }
  }
  function stack() {
    rect(ink, 41, 7, 14, 16)
    rect(iron, 43, 7, 10, 15)
    rect(coal, 49, 7, 4, 15)
    rect(steel, 44, 7, 2, 15)
    rect(ink, 39, 16, 18, 4)
    rect(brass, 40, 17, 16, 1)
    rect(rust, 44, 18, 12)
    plate(ink, 35, 3, 60, 3, 54, 13, 42, 13)
    plate(iron, 37, 4, 58, 4, 53, 11, 43, 11)
    plate(coal, 49, 4, 58, 4, 53, 11, 49, 11)
    line(steel, 40, 4, 44, 10, 2)
    rect(ink, 34, 0, 28, 5)
    rect(red, 36, 1, 24, 2)
    rect(amber, 36, 1, 17)
    rect(straw, 39, 1, 5)
    rect(rust, 54, 2, 5)
    rect(ink, 42, 12, 12)
    for (let i = 0; i < 3; i++) pin(46 + i * 4, 7)
  }
  function cabin(heat, health) {
    rect(ink, 88, 10, 26, 45)
    rect(rust, 91, 16, 21, 31)
    rect(blood, 92, 15, 18, 29)
    for (let i = 0; i < 2; i++) {
      const x = 92 + i * 10
      rect(ink, x, 17, 9, 18)
      rect(maroon, x + 1, 18, 7, 15)
      rect(red, x + 2, 20, 5, 12)
      rect(orange, x + 2, 24, 5, 8)
      rect(heat, x + 2, 27, 5, 5)
      rect(gold, x + 3, 30, 3, 2)
      rect(ink, x + 1, 22, 7, 1)
      line(rust, x, 17, x + 7, 17)
    }
    rect(ink, 90, 35, 23, 2)
    rect(brass, 91, 36, 21)
    rect(iron, 94, 38, 17, 8)
    rect(ink, 95, 39, 15, 7)
    for (let i = 0; i < 5; i++) rect(heat, 96 + i * 3, 40, 1, 5)
    plate(ink, 84, 8, 90, 4, 112, 4, 117, 9, 117, 15, 84, 15)
    plate(iron, 86, 9, 91, 6, 111, 6, 115, 10, 86, 10)
    line(steel, 92, 6, 111, 6)
    rect(steel, 87, 9, 13)
    rect(rust, 87, 11, 28)
    rect(wine, 88, 12, 26)
    for (let i = 0; i < 5; i++) dot(ink, 89 + i * 6, 12)
    if (health < 0.44) {
      plate(ink, 105, 4, 111, 4, 114, 10, 111, 10, 106, 7)
      line(ink, 106, 7, 103, 11, 2)
      line(ink, 103, 11, 106, 17, 2)
      line(orange, 106, 8, 104, 11)
      plate(ink, 101, 23, 110, 18, 107, 25, 112, 29, 100, 33)
      line(orange, 103, 27, 107, 22)
    }
  }
  function boiler(t, b, heat) {
    // Steam dome, whistle and blackened brass pipes
    disc(ink, 69, 17, 8)
    disc(brass, 69, 17, 6)
    disc(rust, 71, 18, 5)
    rect(ink, 59, 16, 20, 4)
    rect(red, 61, 17, 16)
    rect(straw, 65, 12, 3)
    rect(gold, 64, 13, 2)
    rect(ink, 76, 7, 7, 13)
    rect(brass, 78, 8, 3, 9)
    rect(straw, 78, 9, 1, 5)
    rect(ink, 75, 7, 9, 3)
    rect(gold, 76, 8, 6)
    rect(ink, 33, 19, 59, 40)
    rect(maroon, 39, 21, 50, 32)
    rect(blood, 39, 21, 50, 21)
    rect(red, 37, 21, 52, 11)
    rect(scarlet, 42, 22, 47, 5)
    rect(brass, 45, 22, 44)
    rect(amber, 42, 25, 29)
    rect(red, 53, 28, 28)
    rect(ink, 42, 43, 47, 9)
    for (let i = 0; i < 9; i++) line(i % 2 ? scarlet : heat, 48 + i * 5, 44, 45 + i * 5, 49, 2)
    for (const x of [54, 77, 85]) {
      rect(ink, x, 20, 6, 29)
      rect(iron, x + 1, 21, 4, 23)
      rect(steel, x + 1, 21, 2, 11)
      rect(light, x + 1, 23, 3, 2)
      rect(rust, x + 1, 37, 4, 7)
      pin(x + 2, 29)
      pin(x + 2, 38)
    }
    // Hand-painted revolutions plate
    rect(ink, 60, 27, 17, 15)
    rect(brass, 61, 28, 15, 13)
    rect(maroon, 62, 29, 13, 11)
    for (const x of [64, 70]) {
      rect(gold, x, 31, 3, 1)
      rect(gold, x + 1, 32, 2, 5)
      rect(straw, x, 37, 4)
    }
    if (b.health < 0.68) {
      plate(ink, 52, 22, 57, 21, 63, 31, 58, 39, 54, 34)
      line(red, 56, 22, 60, 31, 2)
      line(heat, 60, 31, 57, 36)
      line(orange, 56, 23, 56, 29)
      for (let i = 0; i < 9; i++) fire(56, 28, i, t, 27)
    }
    rect(ink, 45, 50, 70, 7)
    rect(steel, 54, 51, 59)
    rect(iron, 55, 52, 58, 2)
    rect(coal, 51, 54, 62)
    rect(ink, 54, 55, 61, 5)
    rect(wine, 54, 56, 60, 2)
    for (let i = 0; i < 6; i++) pin(58 + i * 10, 56)
    for (let i = 0; i < 2; i++) {
      const x = 79 + i * 7
      rect(ink, x, 33, 6, 20)
      rect(rust, x + 1, 34, 4, 17)
      rect(brass, x + 1, 34, 2, 14)
      rect(straw, x + 1, 36, 1, 5)
      rect(ink, x, 45, 6, 3)
      rect(steel, x + 1, 46, 4)
    }
    rect(ink, 77, 48, 37, 5)
    rect(wine, 78, 49, 34, 3)
    rect(orange, 78, 49, 34)
    for (let i = 0; i < 4; i++) rect(ink, 80 + i * 10, 48, 2, 5)
  }
  function jaw(open, t, heat, health) {
    // The lower jaw pivots on the forward connecting rod.
    const d = Math.round(open * 14)
    plate(ink, 4, 41, 55, 41, 49, 56, 5, 56 + d)
    plate(maroon, 6, 43, 45, 43, 38, 53, 7, 53 + d)
    const flame = Math.round(open * (3 + Math.sin(20 * t)))
    for (let x = 6; x < 39; x++) {
      const h = Math.round((1 - x / 45) * d * 0.5)
      const r = Math.round(
        (1 + Math.cos(t * 21 + x * 0.5) + Math.sin(t * 13 + x * 0.3)) * flame * 0.45,
      )
      rect(red, x, 46 + h - r, 1, 4 + Math.max(0, r + flame))
      if (d > 1) {
        rect(orange, x, 47 + h - r, 1, 2 + flame)
        rect(heat, x, 48 + h, 1, 1 + Math.round(open * 1.5))
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 8,
        y = 55 + Math.round((d * (47 - x)) / 43)
      const tip = y - (i === 0 ? 10 : 7)
      plate(ink, x - 2, y, x - 1, tip - 2, x + 6, y - 3, x + 6, y)
      plate(steel, x, y, x, tip + 1, x + 5, y)
      line(light, x, tip + 2, x + 3, y - 2)
    }
    plate(ink, 1, 53 + d, 42, 51, 51, 58, 40, 63, 10, 64 + d, 1, 58 + d)
    plate(rust, 3, 54 + d, 39, 53, 44, 59, 12, 62 + d, 3, 57 + d)
    line(iron, 5, 55 + d, 38, 53, 3)
    line(steel, 4, 54 + d, 37, 52)
    line(ink, 12, 59 + d, 35, 57, 2)
    line(orange, 13, 59 + d, 34, 57)
    pin(8, 57 + d)
    pin(36, 55 + Math.round(d * 0.25))
    for (let i = 0; i < 5; i++) {
      const x = 9 + i * 8,
        y = 42 + (i % 2)
      if (i === 2 && health < 0.37) continue
      const tip = y + (i === 0 ? 12 : 8)
      plate(ink, x - 4, y, x + 4, y, x - 2, tip + 2, x - 4, tip - 2)
      plate(fog, x - 3, y, x + 3, y, x - 2, tip)
      line(white, x - 3, y, x - 2, tip - 1)
      line(steel, x + 2, y + 1, x - 1, tip - 3)
    }
    plate(ink, 0, 34, 12, 27, 26, 29, 45, 36, 45, 46, 4, 46, 0, 43)
    plate(iron, 2, 35, 15, 28, 32, 35, 37, 42, 2, 42)
    plate(ink, 3, 33, 20, 28, 22, 34, 3, 37)
    plate(steel, 3, 35, 20, 29, 20, 32, 3, 37)
    line(fog, 3, 35, 17, 30)
    rect(ink, 3, 38, 4, 4)
    rect(orange, 4, 39, 2, 2)
    rect(ink, 9, 36, 9, 5)
    for (let i = 0; i < 3; i++) rect(red, 10 + i * 3, 37, 1, 3)
    rect(wine, 3, 43, 30)
    rect(rust, 4, 44, 34)
    rect(steel, 7, 41, 14)
    pin(21, 39)
    line(ink, 36, 40, 47, 51, 10)
    line(wine, 38, 42, 48, 52, 5)
    line(orange, 39, 43, 45, 49, 2)
    disc(ink, 47, 51, 10)
    disc(iron, 47, 51, 8)
    disc(steel, 46, 50, 7)
    disc(ink, 47, 51, 6)
    disc(rust, 47, 51, 4)
    disc(brass, 47, 51, 3)
    const dx = Math.round(3 * Math.cos(open * 0.42 + 0.6)),
      dy = Math.round(3 * Math.sin(open * 0.42 + 0.6))
    line(ink, 47 - dx, 51 - dy, 47 + dx, 51 + dy)
    dot(straw, 46, 49)
  }
  function face(b, t) {
    const { wind, health, dead } = b
    plate(ink, 12, 25, 20, 15, 46, 15, 53, 26, 53, 39, 42, 46, 25, 45, 13, 33)
    plate(rust, 15, 25, 22, 17, 43, 17, 51, 25, 51, 38, 42, 43, 22, 39)
    plate(red, 13, 23, 21, 17, 43, 17, 46, 21, 40, 30, 18, 28)
    line(orange, 19, 20, 43, 20)
    line(amber, 23, 17, 42, 17)
    plate(ink, 42, 28, 53, 22, 53, 32, 44, 41, 40, 41)
    for (let i = 0; i < 3; i++) line(i === 1 ? amber : scarlet, 44 + i * 3, 31, 42 + i * 3, 35)
    rect(ink, 17, 23, 7, 4)
    rect(brass, 18, 24, 4)
    disc(ink, 30, 31, 14)
    disc(rust, 30, 31, 12)
    disc(red, 30, 30, 11)
    disc(ink, 30, 31, 10)
    disc(maroon, 30, 31, 9)
    disc(dead ? rust : scarlet, 30, 31, 8)
    if (!dead) {
      disc(orange, 30, 31, 7)
      disc(amber, 30, 31, 6)
      disc(gold, 30, 31, 4 + Math.round(wind * 2))
      disc(straw, 30, 31, 3 + Math.round(wind * 1.6))
      const squeeze = wind > 0.22 ? 1 : 0
      rect(ink, 27 + squeeze, 27, 3 - squeeze, 9)
      rect(black, 28, 26, 1, 11)
      rect(white, 26, 28, 2, 2)
      rect(white, 32, 33, 2, 2)
      if (wind > 0.68) {
        disc(white, 30, 31, Math.round(4 * (wind - 0.68) * 3))
        line(gold, Math.round(18 - 10 * wind), 31, 41, 31)
        if (Math.sin(t * 44) > 0.3) line(white, 30, 24, 30, 37)
      }
    } else {
      line(ink, 26, 27, 32, 33, 2)
      line(ink, 26, 33, 32, 27, 2)
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 0.63 + 0.28
      pin(30 + Math.round(Math.cos(a) * 11), 31 + Math.round(Math.sin(a) * 11), brass)
    }
    plate(ink, 11, 19, 23, 19, 51, 10, 49, 18, 36, 24, 22, 29, 12, 26)
    plate(red, 14, 21, 24, 21, 48, 13, 44, 18, 23, 26, 14, 24)
    line(orange, 15, 21, 23, 21)
    line(amber, 24, 21, 47, 13)
    line(wine, 24, 24, 44, 17)
    pin(18, 23, straw)
    pin(39, 18, straw)
    if (health < 0.32) {
      line(ink, 33, 19, 30, 22, 2)
      line(ink, 32, 21, 36, 25, 2)
      line(orange, 35, 20, 37, 23)
      line(ink, 31, 43, 36, 39, 2)
      line(ink, 36, 39, 39, 43)
    }
  }

  // The Baron's armored envelope doubles as a helmet. Palette and pixel surface
  // are shared with the engine. Center (51,33), eye (19,25), gun (13,55).
  function oval(col, x, y, rx, ry) {
    for (let i = -ry; i <= ry; i++) {
      const r = Math.round(rx * Math.sqrt(Math.max(0, 1 - (i / ry) ** 2)))
      rect(col, x - r, y + i, 2 * r + 1)
    }
  }
  function wake(x, y, t, amount) {
    const size = 8 + Math.round(24 * amount)
    for (let row = -3; row <= 3; row++) {
      const len = Math.round((size + Math.sin(45 * t + row * 8) * 5) * (1 - Math.abs(row * 0.23)))
      rect(scarlet, x, y + row, len)
      if (Math.abs(row) <= 2) rect(amber, x, y + row, Math.round(len * 0.72))
      if (Math.abs(row) <= 1) rect(straw, x, y + row, Math.round(len * 0.4))
    }
    for (let i = 0; i < 7; i++) {
      const q = cycle(i * 0.75 + t * (3.5 + i * 0.21))
      rect(
        i % 3 ? orange : straw,
        x + Math.round(q * (size + 14)),
        y + Math.round(Math.sin(i * 2.6 + q * 3) * 6),
        2 + (i % 4),
      )
    }
  }
  function rotor(x, y, t) {
    rect(ink, x - 13, y - 4, 17, 9)
    for (let i = 0; i < 3; i++) {
      const a = t * 23 + (i * 2 * Math.PI) / 3
      const u = x + Math.round(Math.cos(a) * 5),
        v = y + Math.round(Math.sin(a) * 20)
      line(ink, x - 2, y - 2, u - 2, v - 2, 5)
      line(steel, x - 1, y - 1, u - 1, v - 1, 3)
      line(white, x, y, u, v)
      rect(scarlet, u - 1, v - 1, 3, 3)
    }
    disc(ink, x, y, 5)
    disc(rust, x, y, 3)
    disc(amber, x - 1, y, 2)
  }
  function prop(t) {
    disc(ink, 66, 30, 15)
    disc(rust, 66, 30, 13)
    disc(amber, 65, 29, 12)
    disc(scarlet, 66, 30, 11)
    disc(ink, 66, 30, 10)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - t * 9
      const x = 66 + Math.round(Math.cos(a) * 8),
        y = 30 + Math.round(Math.sin(a) * 8)
      const u = 66 + Math.round(Math.cos(a + 0.3) * 3),
        v = 30 + Math.round(Math.sin(a + 0.3) * 3)
      line(iron, u - 1, v - 1, x - 1, y - 1, 3)
      line(i % 2 ? steel : fog, u, v, x, y)
      dot(light, x, y)
    }
    disc(ink, 66, 30, 4)
    disc(red, 66, 30, 3)
    disc(brass, 65, 29, 2)
    rect(straw, 64, 28, 2, 1)
  }
  function gondola(t, b) {
    const heat = b.wind > 0.6 ? white : b.wind > 0.25 ? gold : orange
    if (!b.dead) wake(77, 54, t, b.wind * 0.64)
    // Cable stays, window light and jet exhaust
    for (let i = 0; i < 4; i++) {
      const x = 27 + 13 * i
      line(ink, x, 39, x + 5, 51, 3)
      line(iron, x, 40, x + 5, 51)
    }
    rect(ink, 66, 48, 13, 13)
    rect(iron, 70, 50, 7, 9)
    rect(steel, 69, 50, 9, 2)
    rect(ink, 72, 49, 2, 10)
    rect(amber, 75, 52, 2, 5)
    plate(ink, 26, 46, 69, 46, 71, 52, 65, 62, 58, 65, 30, 65, 26, 61)
    rect(iron, 32, 48, 35, 10)
    rect(steel, 33, 48, 34)
    rect(rust, 31, 58, 30, 5)
    for (let x = 42; x <= 63; x += 7) {
      rect(ink, x, 50, 6, 8)
      rect(blood, x + 1, 51, 4, 6)
      rect(heat, x + 1, 53, 4, 4)
      rect(straw, x + 1, 55, 2, 2)
    }
    line(ink, 42, 59, 64, 59)
    line(scarlet, 42, 60, 62, 60)
    // Gatling cluster, rotating barrels and recoiling housing
    const recoil = Math.round(b.open * 3)
    disc(ink, 34, 55, 10)
    disc(iron, 34, 55, 8)
    disc(steel, 33, 54, 6)
    disc(ink, 34, 55, 6)
    disc(rust, 34, 55, 4)
    rect(ink, 14, 48, 19 + recoil, 15)
    for (let i = 0; i < 3; i++) {
      const offset = Math.round(Math.sin(t * 15 + (i * 2 * Math.PI) / 3) * 4)
      rect(iron, 16, 54 + offset, 16 + recoil, 3)
      rect(offset < 0 ? light : steel, 16, 54 + offset, 16 + recoil)
      rect(b.wind > 0.3 ? heat : rust, 16, 55 + offset, 16 + recoil)
    }
    rect(ink, 12, 48, 7, 15)
    rect(iron, 14, 49, 2, 13)
    rect(steel, 14, 50, 3, 3)
    rect(ink, 24 + recoil, 48, 4, 14)
    rect(iron, 25 + recoil, 49, 2, 11)
    rect(amber, 25 + recoil, 50, 2, 2)
    pin(36, 55, amber)
    if (b.wind > 0.1) {
      rect(scarlet, 12, 50, 2, 10)
      rect(heat, 11, 52, 3, 6)
      if (b.wind > 0.6) {
        line(white, 8, 55, 18, 55)
        line(white, 13, 49, 13, 61)
      }
    }
  }
  function hull(t, b) {
    const goldband = b.wind > 0.64 ? straw : gold
    for (const sign of [-1, 1]) {
      const h = 25 + sign * 23
      plate(ink, 55, 24, 75, h, 92, h, 86, 24)
      plate(red, 67, 24, 76, h - sign * 2, 89, h - sign * 2, 83, 24)
      line(scarlet, 75, h - sign * 4, 86, h - sign * 4)
      line(brass, 76, h - sign * 6, 85, h - sign * 6)
    }
    if (!b.dead) wake(91, 24, t + 0.33, b.wind)
    rotor(99, 24, b.dead ? 0 : t)
    oval(ink, 46, 24, 46, 23)
    oval(rust, 46, 24, 44, 21)
    oval(orange, 46, 21, 43, 18)
    oval(amber, 45, 18, 40, 15)
    oval(goldband, 41, 14, 33, 11)
    oval(amber, 44, 18, 34, 9)
    rect(straw, 35, 5, 17)
    rect(white, 39, 6, 6)
    for (const x of [32, 48, 71]) {
      const offset = x === 71 ? 5 : x === 32 ? 1 : 0
      const u = x + offset
      line(ink, x - 2, 3 + offset, u + 3, 16, 4)
      line(ink, u + 3, 16, u, 36, 4)
      line(rust, x - 1, 3 + offset, u + 4, 16, 2)
      line(rust, u + 4, 16, u + 1, 34, 2)
      line(straw, x - 1, 5 + offset, u + 2, 11 + offset)
      pin(u + 4, 16)
    }
    plate(ink, 9, 26, 51, 20, 85, 17, 92, 24, 78, 37, 38, 46, 15, 41)
    plate(blood, 10, 28, 53, 22, 84, 19, 89, 24, 75, 36, 35, 43, 16, 40)
    line(scarlet, 17, 28, 83, 20, 2)
    line(amber, 30, 26, 82, 20)
    for (let i = 0; i < 4; i++) {
      const x = 38 + 4 * i
      line(ink, x, 28, x - 2, 34, 2)
      line(orange, x, 29, x - 1, 32)
    }
    for (let i = 0; i < 4; i++) pin(35 + i * 5, 39 - Math.floor(i / 2), brass)
    if (b.health < 0.57) {
      plate(ink, 47, 2, 55, 5, 53, 12, 48, 20, 42, 17, 46, 12, 43, 7)
      line(blood, 47, 3, 51, 11, 2)
      line(orange, 51, 11, 47, 18)
      for (let i = 0; i < 8; i++) fire(46, 12, i, t, 19)
    }
    if (b.health < 0.28) {
      plate(ink, 76, 21, 84, 13, 84, 18, 89, 23, 82, 29, 77, 28)
      line(red, 83, 17, 80, 22, 2)
      line(gold, 81, 21, 83, 26)
      for (let i = 0; i < 16; i++) fire(81, 24, i, t, 32)
    }
    prop(b.dead ? 0 : t)
  }
  function captain(t, b) {
    // Officer's cap with winged brass badge and a smoked monocle.
    disc(ink, 19, 25, 16)
    disc(iron, 19, 25, 14)
    disc(rust, 19, 25, 12)
    disc(brass, 19, 25, 11)
    disc(ink, 19, 25, 10)
    if (!b.dead) {
      disc(red, 19, 25, 8)
      disc(orange, 19, 25, 7)
      disc(gold, 18, 25, 6)
      disc(straw, 18, 25, 4)
      // A quick blink, suppressed during the attack cue.
      const blink = t % 3 < 0.08 && b.wind < 0.1
      if (blink) {
        disc(iron, 19, 25, 9)
        line(ink, 11, 25, 26, 25, 2)
      } else {
        rect(ink, 15, 21, 4, 10)
        rect(white, 14, 22, 3, 3)
        rect(white, 21, 28, 2, 2)
        if (b.wind > 0.62) line(white, 7, 25, 30, 25)
      }
    } else {
      line(rust, 13, 20, 22, 29, 2)
      line(rust, 13, 29, 22, 20, 2)
    }
    plate(ink, 2, 12, 17, 1, 37, 0, 36, 9, 23, 19, 5, 23)
    plate(iron, 5, 12, 16, 4, 34, 2, 33, 8, 11, 16)
    line(steel, 11, 9, 20, 4)
    line(red, 6, 16, 31, 7, 3)
    line(gold, 7, 18, 30, 10)
    plate(ink, 0, 20, 9, 18, 32, 11, 27, 18, 13, 24, 2, 23)
    line(iron, 2, 21, 23, 15)
    disc(ink, 17, 11, 5)
    disc(brass, 17, 11, 4)
    disc(straw, 16, 10, 2)
    pin(17, 11)
    // The forward prop guards curl up in a handlebar moustache.
    const lift = Math.round(2 * Math.sin(9 * t) + 3 * b.wind)
    plate(ink, 1, 31 - lift, 8, 34, 15, 30, 25, 35, 11, 42, 2, 39)
    plate(steel, 3, 34 - lift, 6, 37, 14, 33, 19, 36, 10, 40, 4, 38)
    plate(ink, 12, 34, 20, 31, 35, 35, 41, 29 - lift, 40, 39, 29, 46, 19, 41)
    plate(iron, 14, 35, 20, 33, 33, 38, 39, 34 - lift, 37, 39, 29, 43, 20, 39)
    line(fog, 17, 35, 28, 38, 2)
    line(steel, 28, 38, 35, 38)
    line(white, 5, 36, 8, 37)
    disc(ink, 13, 33, 5)
    disc(scarlet, 13, 33, 3)
    rect(gold, 11, 31, 3, 2)
  }
  function baron(c, b, t) {
    pix.fill(0)
    gondola(t, b)
    hull(t, b)
    captain(t, b)
    c.save()
    c.translate(-51, 51)
    show(c, b.flash)
    c.restore()
  }

  // Two counter-rotating saws with floating faceplates, one grinning and
  // one scanning the rails with a single moving lens.
  function twins(c, b, t) {
    pix.fill(0)
    const purple = b.id === 1,
      dir = purple ? -1 : 1,
      x = 46,
      y = 35
    const base = purple ? indigo : maroon,
      mid = purple ? grape : blood,
      panel = purple ? violet : scarlet,
      edge = purple ? lilac : orange,
      glow = purple ? ice : gold,
      hot = purple ? frost : white
    const spin = dir * (b.dead ? 0 : t * 4.6 + Math.sin(t * 4) * 0.38)
    const charge = b.dead ? 0 : b.wind
    const rx = (angle, r) => x + Math.round(r * Math.cos(angle))
    const ry = (angle, r) => y + Math.round(r * Math.sin(angle))
    const polar = (a, r) => [rx(a, r), ry(a, r)]
    disc(ink, x, y, 21)
    for (let i = 0; i < 10; i++) {
      const a = spin + (i * Math.PI) / 5
      plate(
        ink,
        ...polar(a - 0.38 * dir, 18),
        ...polar(a - 0.16 * dir, 25),
        ...polar(a + 0.26 * dir, 27),
        ...polar(a + 0.12 * dir, 19),
      )
      plate(
        charge > 0.68 ? glow : steel,
        ...polar(a - 0.3 * dir, 19),
        ...polar(a - 0.12 * dir, 24),
        ...polar(a + 0.18 * dir, 25),
        ...polar(a + 0.04 * dir, 18),
      )
      plate(
        panel,
        ...polar(a - 0.32 * dir, 19),
        ...polar(a - 0.1 * dir, 23),
        ...polar(a + 0.05 * dir, 20),
      )
      line(charge > 0.7 ? hot : fog, ...polar(a - 0.12 * dir, 24), ...polar(a + 0.18 * dir, 25))
      if (i % 2 === 1 || charge > 0.3) {
        const p = cycle(t * 4 + i * 0.37)
        const angle = a + 0.18 * dir
        const r = 26 + Math.round((3 + charge * 8) * p)
        if (!b.dead)
          line(p < 0.48 ? glow : edge, ...polar(angle, r), ...polar(angle - dir * 0.12, r + 1))
      }
    }
    disc(ink, x, y, 20)
    disc(base, x, y, 18)
    disc(panel, x, y - 1, 17)
    disc(edge, x, y - 2, 16)
    disc(mid, x, y, 15)
    disc(ink, x, y, 14)
    disc(base, x, y, 12)
    disc(ink, x, y + 1, 11)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - spin * 0.35
      const u = rx(a, 16),
        v = ry(a, 16)
      if (i % 2) {
        rect(ink, u - 1, v - 1, 3, 3)
        rect(glow, u - 1, v - 1, 2, 2)
        dot(hot, u, v)
      } else pin(u, v, hot)
    }
    if (b.dead) {
      line(base, 40, 29, 50, 39, 3)
      line(base, 50, 29, 40, 39, 3)
    } else if (!purple) {
      for (const sign of [-1, 1]) {
        const a = x + sign * 10
        plate(scarlet, a, 26, x + sign, 33, x + sign, 36, x + sign * 7, 36)
        plate(
          charge > 0.7 ? hot : glow,
          a,
          27,
          x + sign * 2,
          33,
          x + sign * 3,
          35,
          x + sign * 8,
          34,
        )
        line(hot, a, 28, x + sign * 4, 32)
      }
      // Triangular teeth opening with the attack.
      const drop = Math.round(b.open * 3)
      plate(orange, 36, 36, 46, 39, 56, 36, 52, 43 + drop, 46, 45 + drop, 40, 43 + drop)
      plate(ink, 37, 37, 46, 40, 55, 37, 51, 42 + drop, 46, 44 + drop, 41, 42 + drop)
      for (let i = 0; i < 5; i++) {
        const u = 38 + i * 4,
          v = 39 - Math.abs(i - 2)
        plate(i % 2 ? gold : straw, u, v, u + 3, v + 1, u + 2, v + 3)
      }
    } else {
      plate(grape, 38, 24, 54, 24, 49, 29, 43, 29)
      plate(arc, 46, 23, 48, 27, 45, 30, 43, 27)
      rect(mid, 34, 31, 25, 9)
      rect(ink, 34, 32, 25, 7)
      rect(edge, 35, 34, 23, 3)
      rect(ice, 36, 35, 21)
      const xx = x + Math.round((1 - charge) * 5 * Math.sin(t * 3))
      disc(violet, xx, 35, 5)
      disc(ice, xx, 35, 4)
      rect(hot, xx - 1, 31, 3, 9)
      rect(ink, xx, 33, 1, 5)
      for (let i = 0; i < 3; i++) rect(edge, 42 + 3 * i, 42, 2, 3 + (i % 2))
      if (charge > 0.62) rect(hot, 30, 35, 33)
    }
    if (b.health < 0.42) {
      line(ink, 55, 24, 57, 28, 2)
      line(ink, 56, 27, 60, 30, 2)
      line(edge, 57, 26, 60, 29)
      if (!b.dead)
        for (let i = 0; i < 6; i++) {
          const p = cycle(t * 2 + i * 0.15)
          const u = 58 + Math.round((i + 2) * p),
            v = 26 - Math.round(24 * p)
          rect(i % 2 ? panel : glow, u, v, 2)
        }
    }
    if (charge > 0.18) {
      for (let i = 0; i < 4; i++) {
        const a = spin * 0.8 + (i * Math.PI) / 2
        const d = 25 + Math.round(6 * charge)
        const col = charge > 0.7 ? hot : glow
        line(col, ...polar(a, 22), ...polar(a + 0.16, d))
        line(col, ...polar(a + 0.16, d), ...polar(a + 0.34, d - 5))
        line(col, ...polar(a + 0.34, d - 5), ...polar(a + 0.62, d + 1))
        line(col, ...polar(a + 0.62, d + 1), ...polar(a + 0.82, 21))
      }
    }
    c.save()
    c.translate(-x, 84 - y)
    show(c, b.flash)
    c.restore()
  }

  let theta = 0,
    previous = -1
  function engine(c, b, t) {
    const { health, wind, open, speed, flash, dead } = b
    // A menu pose must not inherit the wheel phase of the last battle.
    const rate = 3.8 + (speed ?? 0) * 8.3
    if (!b.preview) {
      const dt = t - previous
      if (dt < 0 || dt > 0.5) theta = -t * 6
      else if (!dead) theta -= dt * rate
      previous = t
    }
    const heat = dead ? blood : wind > 0.45 || Math.sin(t * 18) > 0.25 ? gold : orange
    pix.fill(0)
    if (!dead) exhaust(t, wind, health, b.preview ? (b.drift ?? 84) : 99)
    bogie(b.preview ? -t * rate : theta)
    stack()
    cabin(heat, health)
    boiler(t, b, heat)
    jaw(open, t, heat, health)
    face(b, t)
    if (health < 0.6) for (let i = 0; i < 11; i++) fire(47, 45, i, t, 32)
    if (health < 0.3) for (let i = 0; i < 18; i++) fire(87, 46, i, t, 45)
    if (!dead && wind > 0.15)
      for (let i = 0; i < 10; i++) {
        const p = cycle(i * 0.634 + t * (2 + i * 0.04))
        const r = 9 + Math.round(26 * (1 - p) * wind),
          a = i * 1.8 + t * 0.1
        const x = Math.round(30 + r * Math.cos(a)),
          y = Math.round(31 + r * Math.sin(a))
        rect(p < 0.4 ? orange : straw, x, y, 2, 1)
      }
    show(c, flash)
  }
  return { engine, baron, twins }
})()

export function drawBoss(c, b, t) {
  forge.engine(c, b, t)
}
export function drawBaron(c, b, t) {
  forge.baron(c, b, t)
}
export function drawTwins(c, b, t) {
  forge.twins(c, b, t)
}
