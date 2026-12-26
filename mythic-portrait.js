import { disk, line, rect, R } from './ink.js'

const { cos, sin, PI } = Math
const ink = '#121327'
const pearl = ['#28253f', '#474261', '#8a88aa', '#cdcfe1', '#fff2de', '#ffffff']
const brass = ['#532237', '#934027', '#df7c2c', '#ffbb43', '#ffe989', '#fffae5']
const mint = ['#143452', '#136673', '#13a7aa', '#35e9d1', '#97ffe3', '#ffffff']
const rose = ['#572156', '#ad2869', '#e74969', '#ff6688', '#ffc0aa', '#fff0ce']

// The visor, scarf and enamel stay independent even on the moving pieces.
export function mythicHead(c, p, { shell, visor, scarf, second, hat }, phase) {
  const draw = [paradox, wyrmfire, seraph, ninefold][hat - 13]
  draw(c, p, shell, visor || mint, scarf || rose, second, phase)
}

function stroke(c, x, y, X, Y, color, width) {
  const d = width >> 1
  line(c, x - d, y - d, X - d, Y - d, color, width)
}

function star(p, x, y, n, col) {
  const d = Math.max(1, R(n * 0.24))
  p(col, x, y - n, x + d, y - d, x + n, y, x + d, y + d, x, y + n,
    x - d, y + d, x - n, y, x - d, y - d)
}

function jewel(p, x, y, w, h, colors) {
  p(ink, x, y - h - 3, x + w + 3, y, x, y + h + 3, x - w - 3, y)
  p(colors[2], x, y - h, x + w, y, x, y + h, x - w, y)
  p(colors[4], x, y - h, x + w, y, x, y + 2, x - w, y)
  p(colors[5], x, y - h, x, y + 2, x - w, y)
  p(colors[3], x, y + 2, x + w, y, x, y + h)
}

function arc(c, x, y, radius, depth, tilt, start, length, col, w) {
  let lastX, lastY
  const n = Math.ceil(Math.abs(length) * 9)
  for (let i = 0; i <= n; i++) {
    const a = start + i * length / n
    const X = x + R(radius * cos(a))
    const Y = y + R(depth * sin(a) + tilt * cos(a))
    if (i) stroke(c, lastX, lastY, X, Y, col, w)
    lastX = X
    lastY = Y
  }
}

function paradox(c, p, s, v, f, second, a) {
  const tilt = -18 + R(8 * sin(a))
  const ring = (start, length, color, width, dy = 0) =>
    arc(c, 307, 155 + dy, 61, 16, tilt, start, length, color, width)
  const satellite = () => {
    const dx = 307 + R(61 * cos(a)), dy = 155 + R(16 * sin(a) + tilt * cos(a))
    disk(c, dx, dy, 6, ink)
    disk(c, dx, dy, 4, f[3])
    disk(c, dx + 1, dy - 1, 2, v[5])
  }
  ring(PI, PI, ink, 9)
  ring(PI, PI, f[3], 4)
  ring(PI, PI, v[4], 2)
  if (a > PI) satellite()
  // Faceted anchoring ring. The dark well remains black under every paint.
  p(ink, 260, 192, 249, 159, 260, 130, 290, 110, 323, 107, 350, 124,
    361, 148, 355, 186, 342, 203, 304, 216)
  p(s[2], 265, 188, 254, 159, 264, 133, 290, 115, 324, 111, 346, 126, 352, 181, 341, 199, 308, 211)
  p(s[3], 254, 159, 264, 133, 290, 115, 311, 113, 276, 157, 259, 166)
  p(s[5], 265, 132, 290, 115, 320, 112, 295, 118)
  p(ink, 261, 157, 275, 130, 284, 127, 276, 155, 286, 188, 271, 182)
  p(f[3], 265, 154, 275, 135, 270, 154, 277, 166)
  for (const [x, y] of [[309, 133], [333, 127]].slice(second ? 0 : 1)) {
    p(ink, x - 10, y, x - 4, y - 29, x + 7, y - 19, x + 11, y + 9)
    p(v[3], x - 5, y - 5, x - 2, y - 22, x + 2, y - 17, x + 5, y)
    p(v[5], x - 4, y - 8, x - 2, y - 21, x, y - 14)
  }
  const x = 318, y = 155
  disk(c, x, y, 44, ink)
  disk(c, x, y, 40, f[1])
  disk(c, x, y, 37, s[0])
  for (let j = 0; j < 3; j++) {
    const start = -a + j * PI * 2 / 3
    arc(c, x, y, 40, 40, 0, start, 1.45, f[3], 4)
    arc(c, x, y, 41, 41, 0, start, 0.48, f[5], 2)
    arc(c, x, y, 34, 34, 0, -start, 1.2, v[4], 3)
  }
  disk(c, x, y, 30, v[2])
  disk(c, x, y, 28, v[4])
  disk(c, x, y, 25, '#090920')
  disk(c, x - 3, y + 3, 24, '#140d31')
  disk(c, x + 2, y, 21, '#08091c')
  ring(0, PI, ink, 10)
  ring(0, PI, f[3], 6)
  ring(0, PI, f[5], 2, -2)
  ring(0, PI, v[3], 2, 2)
  ring(a / 2, 0.36, v[5], 3)
  if (a <= PI) satellite()
  const pulse = R(2 * cos(a * 2))
  for (const dx of second ? [-4, 10] : [5]) {
    const X = x + dx, Y = y - 5 - R(dx / 5)
    star(p, X, Y, 14 + pulse - (second ? 5 : 0), v[3])
    star(p, X, Y, 8 + pulse - (second ? 3 : 0), v[5])
  }
  p(ink, 285, 190, 308, 198, 336, 193, 351, 181, 345, 204, 326, 213, 305, 214)
  p(s[3], 295, 198, 310, 203, 336, 197, 344, 191, 340, 201, 321, 209, 307, 209)
  stroke(c, 320, 205, 336, 200, v[4], 2)
}

// The two sides of the dragon's bite hinge at the cheek pin. Each tongue
// of fire lags its neighbor and folds back toward the hot air stream.
function wyrmfire(c, p, s, v, f, second, a) {
  const bite = R(8 * Math.max(0, sin(a - 1)) ** 2)
  for (let i = 0; i < 5; i++) {
    const x = 273 + i * 14, y = 146 - i * 3
    const tilt = R(4 * sin(2 * a + i * 1.6))
    const tip = y - 26 - (i === 2 ? 9 : 0) + R(4 * cos(2 * a - i) + 2 * sin(a + i))
    const edge = x - 17 + tilt
    p('#932037', x - 9, y + 3, x - 17, y - 12, edge - 3, tip - 5, x + 1, y - 21,
      x, y - 26, x + 12, y - 13, x + 12, y + 2)
    p(f[3], x - 5, y, x - 14, y - 13, edge, tip, x + 5, y - 16, x + 8, y)
    p(brass[3], x, y, x - 9, y - 13, x - 11, tip + 8, x + 6, y - 11, x + 8, y)
    p(brass[5], x + 2, y, x - 5, y - 16, x + 7, y - 9, x + 10, y)
  }
  p(ink, 308, 139, 319, 105, 326, 100, 336, 138)
  p(brass[2], 316, 137, 324, 109, 331, 136)
  p(brass[5], 316, 136, 324, 109, 323, 130)
  p(ink, 254, 176, 260, 140, 298, 125, 331, 121, 356, 133, 347, 148,
    368, 146, 375, 164, 368, 175, 349, 175, 335, 209, 296, 211, 265, 201)
  p(s[1], 258, 174, 264, 143, 306, 128, 343, 140, 324, 206, 271, 197)
  p(s[3], 260, 167, 264, 143, 298, 130, 329, 125, 349, 135, 309, 158)
  p(s[4], 276, 139, 298, 130, 331, 124, 346, 134, 326, 130)
  p(s[5], 286, 136, 305, 128, 331, 124, 338, 129, 321, 128)
  // Curved near horn and the three gill blades below.
  p(ink, 304, 142, 282, 127, 253, 123, 237, 110, 244, 134, 269, 155, 291, 157)
  p(brass[2], 295, 142, 280, 132, 251, 127, 244, 120, 248, 132, 271, 151)
  p(brass[4], 289, 140, 253, 133, 244, 120, 251, 127, 281, 132)
  stroke(c, 248, 126, 281, 133, brass[5], 2)
  for (let i = 0; i < 3; i++) {
    const x = 242 + i * 5, y = 146 + i * 17
    p(ink, x, y, x + 41, y + 6, x + 50, y + 22, x + 23, y + 22)
    p(s[2], x + 10, y + 6, x + 40, y + 11, x + 43, y + 17, x + 24, y + 17)
    p(s[4], x + 10, y + 5, x + 39, y + 10, x + 19, y + 11)
  }
  p(ink, 291, 153, 347, 134, 344, 151, 365, 155, 339, 174, 307, 180)
  p(v[2], 300, 153, 341, 141, 335, 160, 326, 166, 313, 165)
  p(v[4], 306, 153, 341, 141, 334, 156, 323, 161, 316, 161)
  p(v[5], 311, 153, 338, 142, 329, 151)
  for (const i of second ? [0, 12] : [5]) {
    const x = 315 + i, y = 151 - R(i / 3)
    p(ink, x, y, x + 5, y - 2, x + 6, y + 11, x + 2, y + 7)
  }
  // Light travels down the throat just before the jaws open.
  p(ink, 294, 181, 320, 167, 369, 169, 366, 187 + bite, 335, 201 + bite, 299, 196)
  p(f[2], 307, 182, 345, 170, 362, 174, 356, 189 + bite, 321, 195)
  p(v[bite > 2 ? 4 : 2], 319, 184, 361, 176, 355, 186 + bite, 342, 187)
  p(ink, 298, 188, 322, 190, 362, 177 + bite, 369, 178 + bite, 356, 196 + bite, 335, 206 + bite, 311, 207)
  p(s[3], 305, 193, 326, 195, 362, 183 + bite, 353, 193 + bite, 332, 203 + bite, 317, 203)
  for (let i = 0; i < 4; i++) {
    const x = 320 + i * 12, y = 175 - i * 3
    p(ink, x - 3, y, x + 11, y - 4, x + 3, y + 16)
    p(pearl[4], x, y, x + 8, y - 3, x + 3, y + 11)
  }
  p(ink, 288, 168, 329, 164, 348, 150, 367, 147, 373, 165, 316, 181, 305, 194)
  p(s[3], 297, 172, 331, 168, 351, 154, 365, 151, 368, 162, 313, 177, 307, 186)
  p(s[5], 331, 168, 351, 154, 365, 151, 359, 155, 353, 156)
  p(ink, 351, 160, 362, 155, 360, 161)
  disk(c, 290, 179, 14, ink)
  disk(c, 290, 179, 10, s[2])
  jewel(p, 290, 179, 5, 6, v)
}

// Each feather has a dark leading edge and a separate beveled vane.
// The fan hinges on its center pin, with the outer feathers opening first.
function feather(p, x, y, tipX, tipY, shape, color) {
  const dx = tipX - x, dy = tipY - y
  const len = Math.hypot(dx, dy)
  const point = (u, v) => [x + R(dx * u - v * shape * dy / len), y + R(dy * u + v * shape * dx / len)]
  function path(col, ...coords) {
    const points = []
    for (let i = 0; i < coords.length; i += 2) points.push(...point(coords[i], coords[i + 1]))
    p(col, ...points)
  }
  path(ink, 0, -0.7, 0.28, -1, 0.7, -0.65, 1, 0, 0.67, 0.74, 0.25, 1, 0, 0.69)
  path(color[2], 0.02, -0.5, 0.3, -0.7, 0.68, -0.44, 0.91, 0, 0.61, 0.56, 0.15, 0.66)
  path(color[4], 0.1, 0, 0.91, 0, 0.64, 0.48, 0.2, 0.63)
  path(color[5], 0.1, 0, 0.91, 0, 0.53, 0.18)
}

function seraph(c, p, s, v, f, second, a) {
  const lift = R(3 * sin(a))
  const ring = (r, tilt, col, width) => arc(c, 303, 112 + lift, r, 9, tilt, 0, PI * 2, col, width)
  ring(44, -6, ink, 9)
  ring(44, -6, brass[3], 5)
  ring(44, -6, brass[5], 2)
  for (let i = 0; i < 5; i++) {
    const angle = a + i * PI * 2 / 5
    const X = 303 + R(44 * cos(angle)), Y = 112 + lift + R(9 * sin(angle) - 6 * cos(angle))
    star(p, X, Y, 5, v[5])
  }
  const extension = R(6 * cos(a))
  feather(p, 335, 159, 357 + extension, 105, 11, brass)
  feather(p, 340, 161, 372, 124 + extension, 10, s)
  feather(p, 343, 162, 373, 143 + extension, 9, s)
  p(ink, 256, 178, 262, 147, 287, 125, 323, 114, 348, 122, 364, 142, 355, 183, 339, 210, 298, 218, 271, 200)
  p(s[2], 261, 177, 267, 149, 293, 126, 322, 118, 343, 125, 359, 143, 347, 183, 331, 207, 305, 211, 274, 195)
  p(s[4], 271, 155, 293, 126, 322, 118, 343, 125, 353, 137, 330, 149, 309, 158)
  p(s[5], 290, 133, 320, 118, 341, 125, 310, 126)
  p(ink, 277, 154, 308, 151, 356, 136, 362, 143, 355, 180, 317, 201, 285, 189)
  p(brass[2], 282, 155, 316, 145, 355, 136, 359, 141, 331, 152, 300, 164)
  p(brass[5], 297, 152, 356, 136, 331, 148)
  p(brass[3], 315, 188, 355, 172, 347, 186, 321, 201, 304, 200)
  p(s[4], 316, 191, 352, 177, 338, 201, 326, 205)
  p(s[1], 311, 187, 322, 196, 312, 206, 297, 192)
  p(brass[4], 346, 184, 345, 201, 326, 211, 331, 202)
  // Sweeping gilded eye frame with an independently turning pupil.
  p(v[1], 292, 174, 320, 153, 352, 151, 341, 174, 318, 182)
  p(v[4], 297, 173, 324, 156, 350, 152, 336, 173, 317, 180)
  const eye = (x, y, radius) => {
    disk(c, x, y, radius, ink)
    disk(c, x, y, radius - 3, v[2])
    star(p, x, y, radius - 1, v[5])
  }
  const x = 324 + R(4 * sin(a))
  if (second) {
    eye(x - 8, 170, 8)
    eye(x + 10, 163, 8)
  } else eye(x + 1, 166, 12)
  jewel(p, 327, 136, 5, 10, v)
  for (let i = 0; i < 4; i++) {
    const span = sin(a - i * 0.44)
    feather(p, 291, 177, 239 + R(4 * cos(a)) + i * 6, 181 - i * 23 - R(span * 9), 14, i === 1 ? brass : s)
  }
  disk(c, 288, 180, 16, ink)
  disk(c, 288, 180, 12, brass[1])
  arc(c, 288, 180, 12, 12, 0, a, PI, brass[4], 3)
  jewel(p, 288, 180, 6, 9, f)
}

function ninefold(c, p, s, v, f, second, a) {
  // A fan of nine brush tips trails the two ear servos. Color runs
  // outward along the shapes rather than adding floating particles.
  for (let i = 0; i < 9; i++) {
    const angle = i * 0.252 + 0.12 * cos(a + i * 0.68) - 0.52
    const tipX = 305 - R((64 + 5 * (i & 1)) * cos(angle))
    const tipY = 166 - R((60 + 5 * (i & 1)) * sin(angle))
    const tail = (col, ...coords) => {
      const xy = []
      for (let j = 0; j < coords.length; j += 2) {
        const u = coords[j], d = coords[j + 1]
        xy.push(R(305 + (tipX - 305) * u + d * sin(angle)), R(166 + (tipY - 166) * u - d * cos(angle)))
      }
      p(col, ...xy)
    }
    const fur = i % 2 ? f : s
    tail(ink, 0, -3, 0.56, -14, 0.86, -7, 1, 4, 0.65, 9, 0.51, 13, 0, 5)
    tail(fur[2], 0, -3, 0.55, -10, 0.82, -4, 0.93, 2, 0.65, 6, 0.49, 9, 0, 5)
    tail(fur[4], 0.35, 2, 0.68, -4, 0.93, 2, 0.65, 6, 0.49, 8)
    tail(i % 2 ? pearl[4] : v[4], 0.76, 4, 0.84, 2, 0.78, -5, 0.93, 2)
  }
  const twitch = R(6 * Math.max(0, sin(a * 2)) ** 3)
  const ear = (x, y, d, h) => {
    const X = x + d, Y = y - h
    p(ink, x - 22, y, X, Y, x + 12, y - 24, x + 20, y + 15)
    p(pearl[4], x - 17, y, X + (d < 0 ? 3 : -4), Y + 11, x + 8, y - 21, x + 14, y + 10)
    p(f[3], x - 12, y - 2, X + (d < 0 ? 6 : -7), Y + 19, x + 4, y - 17, x + 10, y + 6)
    p(f[1], x - 7, y, x - 2, y - 13, x + 9, y + 4)
  }
  ear(345, 145, 13 + twitch, 47 - twitch)
  p(ink, 254, 172, 277, 127, 314, 119, 349, 130, 365, 152, 358, 178,
    371, 185, 352, 202, 326, 214, 283, 210, 264, 197)
  p(s[1], 260, 171, 278, 138, 302, 126, 329, 131, 326, 206, 284, 206, 266, 195)
  p(s[3], 262, 171, 280, 134, 307, 126, 291, 185)
  ear(293, 150, -29 - twitch, 47 - twitch)
  p(pearl[3], 284, 162, 306, 130, 325, 125, 348, 135, 361, 153, 352, 178,
    365, 185, 346, 201, 324, 209, 296, 194, 288, 178)
  p(pearl[4], 294, 153, 311, 129, 331, 126, 348, 135, 360, 155, 345, 173, 363, 185, 338, 201, 315, 178)
  p(pearl[5], 311, 134, 333, 127, 345, 135, 320, 138, 311, 150)
  p(f[3], 295, 154, 333, 164, 329, 177, 306, 178)
  p(ink, 297, 149, 322, 159, 341, 160, 326, 176, 310, 171)
  p(v[3], 305, 156, 332, 163, 322, 171, 313, 167)
  p(v[5], 311, 160, 331, 163, 321, 167)
  p(ink, 318, 160, 324, 161, 323, 172)
  if (second) {
    p(ink, 345, 158, 361, 143, 356, 163, 346, 168)
    p(v[4], 348, 159, 358, 149, 352, 161, 347, 164)
  }
  p(f[3], 297, 172, 318, 181, 324, 179, 315, 187)
  p(f[3], 308, 188, 323, 188, 331, 185, 324, 194)
  p(ink, 348, 182, 363, 178, 369, 184, 360, 190)
  p(s[3], 349, 182, 363, 180, 359, 184)
  stroke(c, 340, 196, 355, 191, ink, 2)
  stroke(c, 355, 191, 359, 187, ink, 2)
  const breath = R(2 * sin(a))
  jewel(p, 335, 141, 5, 9 + breath, f)
  jewel(p, 282, 173, 9, 12, v)
  stroke(c, 283, 185, 279, 192, brass[3], 2)
  disk(c, 280, 195, 6, ink)
  disk(c, 280, 195, 4, brass[3])
  rect(c, 279, 192, 4, 2, brass[5])
}

export function mythicCoat(c, p, { shell, hat, visor, scarf }) {
  const trim = hat === 15 ? brass : (visor || mint)
  const plate = hat === 16 ? pearl : shell
  // Three interlocking shoulder scales sit below the flapping scarf
  // and leave the cloth emblem clear.
  for (let i = 0; i < 3; i++) {
    const x = 253 - i * 9, y = 230 + i * 13
    p(ink, x + 9, y + 6, x - 11, y + 29, x - 17, y + 6, x - 6, y - 3)
    p(plate[2], x + 4, y + 7, x - 10, y + 22, x - 13, y + 8, x - 6, y + 1)
    p(plate[4], x + 4, y + 7, x - 13, y + 10, x - 6, y + 1)
    stroke(c, x - 9, y + 13, x - 4, y + 12, trim[3], 3)
  }
  if (hat === 13) arc(c, 270, 274, 35, 31, 0, 3.6, 2.25, trim[3], 2)
  if (hat === 14) p(brass[4], 240, 260, 230, 235, 251, 251)
  if (hat === 15) feather(p, 245, 263, 216, 235, 8, pearl)
  if (hat === 16) jewel(p, 242, 254, 4, 6, scarf || rose)
}


// Draw the signature mechanism in the same 3:4 local axes as the title
// pistol. The thumb and knuckles below the rail are shared by all four.
export function mythicBarrel(p, bar, { shell: s, weapon, visor, scarf }, a) {
  const v = visor || mint, f = scarf || rose
  const accent = weapon === 15 ? brass : f
  const base = weapon === 16 ? pearl : s
  const lift = R(3 * sin(a))
  p(ink, 0, -11, 11, -21, 53, -21, 65, -13, 75, -13, 75, 11, 42, 17, 0, 16)
  p(base[2], 4, -9, 12, -17, 52, -17, 65, -9, 69, 8, 41, 12, 4, 12)
  p(base[4], 6, -9, 13, -17, 43, -17, 51, -9)
  bar(base[5], 13, -16, 24, 3)
  p(ink, 7, -5, 33, -5, 39, 1, 31, 9, 7, 9)
  bar(v[2], 10, -2, 21, 8)
  bar(v[4], 10, -2, 11 + 3 * lift, 5)
  bar(v[5], 10, -2, 8 + lift, 2)
  bar(v[5], 19 + R(9 * cos(a)), -2, 3, 5)
  for (let i = 0; i < 3; i++) {
    const x = 44 + i * 7
    p(ink, x, -5, x + 5, -5, x + 2, 7, x - 3, 7)
  }
  bar(ink, 66, -15, 63, 21)
  bar(base[2], 69, -11, 59, 10)
  bar(base[4], 69, -11, 59, 4)
  bar(accent[3], 69, 2, 61, 3)
  bar(ink, 117, -16, 24, 30)
  bar(base[1], 121, -12, 17, 23)
  bar(base[4], 121, -12, 17, 7)
  bar(accent[4], 137, -10, 4, 21)
  if (weapon === 13) {
    const circle = (col, radius) => {
      const xy = []
      for (let j = 0; j < 24; j++) xy.push(107 + cos(j * PI / 12) * radius, -3 + sin(j * PI / 12) * radius)
      p(col, ...xy)
    }
    circle(ink, 23)
    circle(f[2], 19)
    circle(f[4], 16)
    circle(ink, 13)
    circle(v[3], 8 + lift)
    circle(ink, 5 + lift)
    const tilt = 7 + lift
    p(ink, 68, -4 - tilt, 87, -8 - tilt, 139, tilt, 147, 7 + tilt, 126, 6 + tilt)
    p(v[3], 76, -5 - tilt, 89, -5 - tilt, 140, tilt + 3, 132, tilt + 4)
    p(v[5], 85, -5 - tilt, 93, -4 - tilt, 120, 1 + tilt, 114, tilt)
    star(p, 107 + R(24 * cos(a)), -2 + R(12 * sin(a)), 7, v[5])
  } else if (weapon === 14) {
    const jaw = R(6 * Math.max(0, sin(a - 1)) ** 2)
    p(ink, 68, -29, 108, -19, 132, -20, 148, -13, 148, 14 + jaw, 134, 21 + jaw, 111, 10, 92, 5)
    p(brass[4], 77, -23, 103, -16, 112, -6, 96, -10)
    p(s[3], 94, 0, 109, -16, 132, -16, 145, -10, 145, -2, 121, -3, 111, 7)
    p(s[5], 107, -12, 113, -15, 132, -15, 118, -12)
    p(ink, 110, -9, 130, -11, 119, -4)
    p(v[5], 113, -9, 126, -10, 120, -6)
    p(f[3], 118, 7, 144, 0, 144, 11 + jaw, 134, 12 + jaw)
    p(brass[5], 126, 8, 144, 4, 144, 8 + jaw)
    for (const x of [124, 137]) p(pearl[4], x, -3, x + 6, -3, x + 2, 7)
    p(s[2], 112, 8, 141, 11 + jaw, 145, 11 + jaw, 135, 17 + jaw)
    jewel(p, 102, -1, 5, 5, v)
  } else if (weapon === 15) {
    feather(p, 102, -8, 64, -34 + lift, 10, brass)
    feather(p, 101, -5, 49, -27 + lift, 12, pearl)
    feather(p, 99, -4, 56, -8 - lift, 9, pearl)
    p(ink, 121, -13, 145, -17, 145, 17, 121, 14, 109, 0)
    p(brass[3], 124, -9, 141, -12, 141, 12, 125, 9, 115, 0)
    bar(brass[5], 125, -9, 16, 6)
    bar(f[3], 127, -1, 13, 5)
    jewel(p, 104, -4, 14, 15 + lift, brass)
    jewel(p, 104, -4, 7, 8 + lift, f)
  } else {
    const tail = (i, col) => {
      const dy = R(11 * sin(a + i * PI))
      p(ink, 80, -8, 111, -13, 134, dy - 10, 154, dy - 9, 144, dy + 2, 120, dy + 5, 91, 2)
      p(col[2], 88, -6, 111, -10, 134, dy - 7, 148, dy - 6, 140, dy - 1, 120, dy + 1, 99, -1)
      p(col[4], 97, -6, 109, -9, 134, dy - 7, 148, dy - 6, 119, dy - 3)
    }
    tail(0, f)
    tail(1, v)
    p(ink, 54, -28, 76, -18, 95, -27, 91, -5, 98, 2, 77, 17, 55, 3, 61, -6)
    p(pearl[4], 60, -21, 76, -14, 90, -20, 86, -4, 92, 3, 77, 13, 60, 2, 66, -6)
    p(f[3], 64, -5, 74, -2, 74, 4, 67, 3)
    p(f[3], 78, 4, 78, -2, 86, -6, 84, 1)
    jewel(p, 76, -8, 3, 4, v)
  }
}
