import { rect as r, line, disk, random, canvas, R } from './ink.js'
import { drawBoss } from './boss.js'
import { insertCut } from './scanline.js'
import { evening, freight, nearBank } from './departure.js'
import { backdrop, tintSky, movingSky } from './title-sky.js'
import { costume, behindHelmet, crown, apertures, twinLenses, patch } from './portrait-art.js'
import { prizeHelmet, prizeJacket, backMount } from './prize-art.js'
import { mythicHead, mythicBarrel, mythicCoat } from './mythic-portrait.js'
import { liveries } from './cosmetics.js'
import { colors } from './looks.js'

const ink = '#121327'
// Scan-convert the key art on the game's own pixel grid. All points are
// integral so the edges agree with the animated sprites at every scale.
function shape(c, col, ...xy) {
  let low = 288,
    high = 0
  for (let i = 1; i < xy.length; i += 2) {
    low = Math.min(low, xy[i])
    high = Math.max(high, xy[i])
  }
  const intersections = []
  for (let y = low; y < high; y++) {
    let count = 0
    for (let i = 0, j = xy.length - 2; i < xy.length; j = i, i += 2) {
      const y1 = xy[i + 1],
        y2 = xy[j + 1]
      if (y1 <= y === y2 <= y) continue
      insertCut(intersections, count++, R(xy[i] + ((y - y1) * (xy[j] - xy[i])) / (y2 - y1)))
    }
    for (let i = 0; i + 1 < count; i += 2)
      r(c, intersections[i], y, intersections[i + 1] - intersections[i], 1, col)
  }
}
function sky(c) {
  const color = c.createLinearGradient(0, 0, 0, 190)
  for (const [x, v] of [
    [0, '#54376a'],
    [0.27, '#cf5866'],
    [0.54, '#fe8954'],
    [0.87, '#ffc260'],
    [1, '#ffdc83'],
  ])
    color.addColorStop(x, v)
  r(c, 0, 0, 720, 288, color)
  evening(c, shape)
  // Sample to the outer pixel edge so the top of the sun has a flat arc.
  for (const radius of [106, 84, 69, 60, 53]) {
    for (let y = -radius; y <= radius; y++) {
      const half = Math.floor(Math.sqrt((radius + 0.5) ** 2 - y * y))
      r(c, 345 - half, 91 + y, 2 * half + 1, 1, radius === 53 ? '#fff3ba' : '#ffe87613')
    }
  }
  const p = (col, ...xy) => shape(c, col, ...xy)
  // Long ribbons of sunset cloud, lit from underneath.
  p(
    '#8b4469',
    383,
    28,
    403,
    24,
    418,
    23,
    443,
    12,
    460,
    10,
    469,
    5,
    482,
    5,
    499,
    -2,
    512,
    -2,
    512,
    27,
  )
  p('#713d68', 425, 21, 453, 11, 460, 10, 473, 3, 495, 1, 502, -3, 512, -3, 512, 21)
  p('#f77763', 374, 29, 417, 26, 497, 26, 461, 29)
  p(
    '#f48266',
    337,
    40,
    369,
    37,
    374,
    35,
    395,
    35,
    402,
    32,
    440,
    32,
    432,
    35,
    404,
    36,
    398,
    39,
    365,
    39,
  )
  r(c, 359, 39, 39, 1, '#ffb270')
  p('#b95469', 222, 49, 267, 31, 289, 35, 301, 41, 310, 42, 315, 45, 327, 46, 333, 49)
  p(
    '#fd8963',
    212,
    54,
    235,
    36,
    270,
    34,
    276,
    40,
    288,
    42,
    297,
    47,
    307,
    47,
    312,
    50,
    326,
    50,
    334,
    52,
    300,
    54,
  )
  p('#ffba71', 250, 52, 310, 52, 339, 53, 301, 54, 276, 57, 246, 57)
  r(c, 285, 58, 29, 1, '#ffb868')
  r(c, 320, 55, 6, 1, '#ffd17a')
  r(c, 336, 44, 16, 1, '#ff9d68')
  r(c, 353, 43, 4, 1, '#ffad6b')
  p('#ffae60', 256, 87, 277, 83, 285, 82, 293, 85, 312, 86, 284, 88)
  r(c, 287, 90, 12, 1, '#ffcf82')
  p('#ffce77', 273, 117, 298, 115, 302, 112, 310, 113, 319, 116, 352, 117, 332, 119, 274, 119)
  r(c, 293, 122, 33, 1, '#ffd680')
}
// A flock crosses the sun in loose formation. Each wingbeat is followed
// by a longer glide so the silhouettes stay legible at this distance.
function birds(c, t) {
  const u = (0.56 + t / 14) % 1
  c.save()
  c.globalAlpha *= Math.min(1, u * 8, (1 - u) * 8)
  for (let i = 0; i < 3; i++) {
    const phase = t * 2.6 - i * 1.2
    const beat = Math.sin(phase * 4) * Math.max(0, Math.cos(phase))
    const x = R(424 - 183 * u + i * 8 + 2 * Math.sin(phase / 3))
    const y = R(72 + (i === 0 ? 0 : i === 1 ? -5 : 5) + 4 * Math.sin(t * 1.1 - i * 0.6))
    const wing = R(y - 1 + (4 - i) * beat)
    line(c, x - (4 - i), wing, x, y + 1, '#8b4149')
    line(c, x, y + 1, x + (4 - i), wing - 1, '#8b4149')
  }
  c.restore()
}

function wind(c, t) {
  // Two low streaks of cloud travel at different depths in front of
  // the sun. Ease out at either end of their paths, behind the train.
  const u = (0.25 + t / 22) % 1
  const v = (0.64 + t / 14) % 1
  c.save()
  c.translate(R(115 * u - 29), 0)
  c.globalAlpha *= Math.min(1, u * 5, (1 - u) * 5)
  shape(c, '#ffbc6a', 329, 109, 365, 106, 373, 103, 395, 102, 415, 98, 430, 111)
  r(c, 343, 110, 51, 1, '#ffd77b')
  c.restore()
  c.save()
  c.globalAlpha *= Math.min(1, v * 6, (1 - v) * 6)
  r(c, 275 + v * 172, 92, 27, 1, '#ffc16c')
  r(c, 308 + v * 172, 91, 6, 1, '#ffc16c')
  c.restore()
}
function canyon(c) {
  const f = random(45)
  function mesa(x, y, w, h, shadow, middle, light) {
    const left = x - w
    const right = x + w
    const floor = y + h
    for (let j = 0; j < h; j++) {
      const slope = Math.floor(w * Math.pow(j / h, 4) * 2)
      const u = left - slope + (j < 5 ? 0 : 1) - Math.floor(f() * 2)
      const v = right + slope - (j < 3 ? 0 : 2) + Math.floor(f() * 1.5)
      r(c, u, y + j, v - u, 1, shadow)
      const t = x + Math.floor(1.3 * Math.sin(j * 0.29)) - (slope >> 1)
      r(c, t, y + j, v - t, 1, middle)
      if (j < h * 0.83) r(c, v - Math.ceil(w / 4), y + j, Math.ceil(w / 4), 1, light)
      if (j === 2 || j === 6 || j === 12) r(c, u - 1, y + j, v - u, 1, middle)
    }
    r(c, left + 2, y - 1, 2 * w - 4, 1, light)
    r(c, x - 4, y + 6, 2, h * 0.34, middle)
    r(c, x + 3, y + 11, 2, h * 0.48, shadow)
    r(c, left - 2 * w, floor, 6 * w, 60, shadow)
  }
  const far = ['#ef8054', '#fb9952', '#ffbd5c']
  mesa(360, 124, 6, 34, ...far)
  mesa(376, 114, 8, 43, ...far)
  mesa(314, 130, 5, 28, ...far)
  mesa(275, 104, 11, 58, ...far)
  mesa(295, 124, 4, 36, ...far)
  shape(
    c,
    '#e1684d',
    200,
    145,
    252,
    131,
    285,
    154,
    315,
    157,
    344,
    152,
    360,
    157,
    385,
    141,
    512,
    120,
    512,
    288,
    200,
    288,
  )
  mesa(257, 83, 14, 89, '#913858', '#be4851', '#ef6646')
  mesa(282, 125, 5, 43, '#a33d52', '#d34e4a', '#ef6c47')
  // The start screen looks down the rest of the train, beyond the
  // right edge of the menu. Keep the same skyline as the camera pans.
  shape(c, '#e1684d', 512, 120, 553, 127, 600, 111, 666, 128, 720, 87, 720, 288, 512, 288)
  mesa(536, 87, 11, 63, ...far)
  mesa(556, 94, 6, 58, ...far)
  mesa(594, 107, 10, 47, ...far)
  mesa(631, 86, 12, 86, '#b34553', '#dc624e', '#ff964e')
  mesa(658, 105, 7, 59, '#ae4050', '#cd534d', '#ff9046')
  mesa(695, 52, 17, 115, '#773255', '#983852', '#e75d4a')
  shape(c, '#ad4150', 512, 136, 551, 145, 621, 119, 641, 127, 720, 111, 720, 288, 512, 288)
  shape(c, '#843352', 512, 151, 591, 149, 720, 124, 720, 288, 512, 288)
  shape(c, '#512747', 512, 183, 610, 161, 720, 140, 720, 288, 512, 288)
  shape(c, '#2c1b39', 512, 221, 675, 179, 720, 188, 720, 288, 512, 288)
  shape(
    c,
    '#ad4150',
    200,
    151,
    244,
    142,
    307,
    177,
    373,
    171,
    419,
    158,
    512,
    136,
    512,
    288,
    200,
    288,
  )
  shape(c, '#843352', 200, 185, 330, 191, 388, 179, 444, 184, 512, 151, 512, 288, 200, 288)
  shape(c, '#512747', 200, 211, 329, 223, 405, 200, 454, 217, 512, 183, 512, 288, 200, 288)
  shape(c, '#2c1b39', 195, 242, 294, 259, 512, 221, 512, 288, 195, 288)
}
const rail = 155
function trestle(c) {
  const steel = '#362037',
    gleam = '#b8504d'
  for (let x = 113; x < 780; x += 64) {
    line(c, x, rail + 10, x + 63, rail + 54, steel, 4)
    line(c, x + 63, rail + 10, x, rail + 54, steel, 4)
    line(c, x, rail + 9, x + 63, rail + 53, gleam)
    for (const dx of [-1, 1]) {
      const edge = x + 5 * dx
      line(c, edge, rail + 11, edge + dx * 17, rail + 139, steel, 5)
      line(c, edge, rail + 11, edge + dx * 17, rail + 139, gleam)
      line(c, edge, rail + 11, edge + dx * 27, rail + 11, steel, 4)
      line(c, edge, rail + 31, edge + dx * 27, rail + 11, steel, 4)
    }
    r(c, x - 22, rail + 53, 48, 4, steel)
    r(c, x - 20, rail + 53, 44, 1, gleam)
    line(c, x - 10, rail + 56, x + 15, rail + 99, steel, 3)
    line(c, x + 13, rail + 56, x - 13, rail + 99, steel, 3)
  }
  r(c, 110, rail, 670, 11, steel)
  r(c, 110, rail, 670, 1, '#ffce6e')
  r(c, 110, rail + 2, 670, 1, gleam)
  r(c, 110, rail + 9, 670, 1, '#632b43')
  for (let i = 116; i < 780; i += 16) r(c, i, rail + 5, 10, 2, '#603048')
}

function shade(c) {
  shape(c, ink, 0, 0, 274, 0, 222, 288, 0, 288)
  shape(c, '#1e1b35', 262, 0, 271, 0, 219, 288, 210, 288)
  shape(c, '#623146', 272, 0, 274, 0, 222, 288, 220, 288)
}

// The foreground helmet follows the three bands of the little pilot sprite.
// Leave a dark rim against the sun, then pick out the top right in ivory.
function visor(c, color) {
  shape(c, color, 311, 168, 321, 161, 345, 155, 355, 155, 353, 171, 344, 176, 319, 181, 312, 178)
}
function helmet(c, suit) {
  const p = (col, ...v) => shape(c, col, ...v)
  const [navy, slate, blue, steel, ivory, gloss] = suit.shell
  const sand = '#ffc07b'
  behindHelmet(p, suit)
  p(
    ink,
    257,
    171,
    260,
    149,
    272,
    133,
    292,
    124,
    321,
    120,
    341,
    123,
    352,
    134,
    358,
    152,
    356,
    176,
    352,
    185,
    350,
    198,
    329,
    214,
    289,
    219,
    265,
    202,
    254,
    190,
  )
  // Crown and sloping cheek armor
  p(
    steel,
    261,
    167,
    264,
    149,
    276,
    135,
    293,
    128,
    324,
    124,
    339,
    127,
    349,
    136,
    352,
    145,
    308,
    160,
    301,
    170,
  )
  p(ivory, 275, 155, 278, 139, 296, 129, 324, 124, 339, 127, 349, 136, 352, 145, 308, 160)
  p(gloss, 288, 139, 300, 130, 327, 125, 339, 128, 347, 136, 320, 133)
  p(sand, 332, 126, 340, 127, 349, 136, 353, 145, 349, 144, 344, 134)
  p(blue, 261, 167, 264, 150, 275, 136, 292, 129, 281, 139, 278, 152, 289, 159, 289, 169)
  p(slate, 261, 167, 263, 153, 274, 141, 270, 154, 275, 165)
  p(steel, 309, 150, 319, 141, 339, 139, 345, 143, 324, 150)
  p(ivory, 288, 154, 295, 142, 300, 140, 293, 152)
  p(ivory, 297, 151, 303, 141, 306, 140, 302, 149)
  p(navy, 261, 169, 289, 161, 301, 164, 301, 195, 272, 200, 258, 188)
  p(slate, 271, 188, 305, 179, 324, 198, 314, 209, 289, 211, 270, 202)
  p(blue, 292, 190, 338, 183, 343, 195, 329, 208, 310, 210, 292, 200)
  p(steel, 299, 189, 350, 179, 347, 195, 337, 202, 316, 206, 306, 200)
  p(ivory, 310, 190, 350, 180, 347, 195, 338, 199, 319, 202)
  p(sand, 346, 184, 350, 180, 347, 195, 338, 199, 343, 194)
  p(slate, 318, 199, 328, 196, 331, 202, 323, 204)
  p(ink, 319, 199, 324, 198, 325, 201, 320, 202)
  // The brow projects over a single luminous wraparound visor.
  p(ink, 289, 165, 306, 148, 336, 140, 353, 140, 358, 149, 356, 176, 349, 185, 306, 193, 290, 184)
  p(navy, 296, 164, 308, 151, 336, 143, 352, 144, 354, 150, 320, 157)
  p(slate, 298, 162, 308, 152, 337, 143, 351, 144, 332, 148)
  p(blue, 304, 156, 308, 152, 335, 144, 336, 146)
  if (suit.second) twinLenses(p, suit.visor)
  else {
    const v = suit.visor
    p(v?.[1] || '#13565e', 305, 167, 317, 160, 345, 154, 355, 154, 353, 174, 346, 180, 317, 186, 308, 181)
    visor(c, v?.[2] || '#1cb6aa')
    p(v?.[3] || '#43ffcf', 316, 166, 343, 157, 355, 156, 353, 170, 331, 175, 320, 174)
    p(v?.[4] || '#c4ffde', 330, 163, 345, 158, 355, 157, 354, 165, 337, 169)
    p(v?.[5] || '#ffffff', 340, 161, 354, 158, 354, 161, 342, 164)
    p(v?.[4] || '#aaffda', 319, 166, 322, 165, 327, 174, 324, 175)
    p(v?.[0] || '#174153', 310, 177, 315, 181, 348, 175, 344, 180, 318, 185, 309, 182)
  }
  // The ear guard and paired vents are in shadow.
  p(ink, 253, 170, 263, 163, 278, 161, 289, 166, 293, 185, 281, 197, 266, 197, 254, 188)
  p(navy, 257, 172, 264, 166, 277, 164, 286, 168, 289, 184, 278, 194, 265, 193, 257, 186)
  p(slate, 257, 172, 264, 166, 277, 164, 286, 168, 282, 178, 266, 184, 257, 181)
  p(blue, 259, 172, 266, 166, 278, 165, 282, 167, 268, 170, 262, 178, 259, 178)
  p(ink, 265, 177, 271, 171, 279, 171, 284, 178, 282, 186, 276, 190, 267, 187)
  p(slate, 268, 178, 272, 174, 278, 174, 281, 178, 280, 184, 273, 186)
  line(c, 272, 181, 277, 178, steel, 2)
  for (let i = 0; i < 3; i++) line(c, 295 + i * 4, 189 - i, 298 + i * 4, 197 - i, navy, 2)
  line(c, 336, 191, 341, 190, sand, 2)
  r(c, 288, 149, 2, 2, blue)
  if (suit.hat >= 5) prizeHelmet(c, p, suit)
  else crown(c, p, suit)
}

function jacket(c, suit, enamel) {
  const p = (col, ...v) => shape(c, col, ...v)
  p(ink, 211, 288, 229, 244, 245, 234, 272, 205, 311, 203, 334, 214, 356, 250, 378, 288)
  p('#34253f', 226, 284, 248, 237, 272, 224, 301, 234, 327, 282)
  p('#4f2b48', 231, 274, 251, 236, 272, 224, 297, 229, 279, 243, 261, 234, 246, 249)
  p('#32324e', 298, 237, 333, 216, 349, 249, 326, 279)
  p('#a36962', 304, 238, 332, 222, 337, 230, 315, 249)
  p('#eb8050', 320, 232, 332, 222, 336, 229)
  p(ink, 266, 274, 312, 231, 328, 240, 305, 288, 264, 288)
  p('#38314b', 277, 272, 312, 235, 322, 241, 294, 288, 272, 288)
  p('#773f4b', 297, 258, 312, 238, 321, 242, 311, 255)
  // The pauldron catches more reflected light than the helmet.
  p(ink, 231, 288, 239, 263, 254, 246, 274, 240, 293, 246, 307, 267, 305, 288)
  p(enamel?.[1] || '#333451', 236, 288, 242, 265, 256, 250, 274, 244, 290, 249, 303, 268, 301, 288)
  p(enamel?.[2] || '#5d6a89', 242, 274, 245, 264, 256, 250, 274, 244, 290, 249, 300, 263, 285, 260, 257, 265)
  p(enamel?.[3] || '#acc5c5', 248, 262, 258, 250, 274, 244, 290, 249, 300, 263, 284, 257, 264, 256)
  p(enamel?.[5] || '#fff3c1', 262, 250, 274, 244, 289, 249, 298, 260, 286, 253)
  p('#ed7957', 290, 252, 301, 264, 301, 272, 294, 264)
  if (suit.hat >= 13) mythicCoat(c, p, suit)
  else if (suit.hat >= 5) prizeJacket(c, p, suit)
  if (suit.mark) return patch(c, p, suit)
  p(ink, 247, 279, 263, 266, 275, 266, 282, 271, 282, 277, 264, 273, 251, 282)
  p(suit.scarf?.[3] || '#df5342', 252, 277, 264, 268, 275, 268, 279, 272, 264, 270)
  line(c, 243, 285, 253, 283, '#96606a', 2)
}
function collar(c, cloth) {
  const p = (col, ...v) => shape(c, col, ...v)
  p(
    ink,
    245,
    210,
    253,
    197,
    267,
    193,
    283,
    202,
    303,
    207,
    337,
    202,
    340,
    211,
    332,
    225,
    306,
    240,
    274,
    234,
    254,
    225,
  )
  p(
    cloth?.[1] || '#91223a',
    249,
    211,
    257,
    200,
    267,
    197,
    289,
    208,
    306,
    211,
    334,
    206,
    329,
    222,
    307,
    235,
    281,
    231,
    259,
    221,
  )
  p(
    cloth?.[3] || '#e53235',
    251,
    210,
    257,
    201,
    267,
    197,
    289,
    208,
    306,
    211,
    334,
    206,
    329,
    215,
    309,
    228,
    282,
    222,
    274,
    214,
  )
  p(cloth?.[4] || '#ff5733', 260, 200, 267, 197, 292, 208, 306, 211, 335, 205, 331, 211, 310, 217, 288, 215)
  p(cloth?.[5] || '#ff9940', 315, 210, 336, 205, 333, 209)
  p(cloth?.[0] || '#5e203a', 266, 212, 292, 223, 305, 225, 284, 225)
  p(cloth?.[4] || '#ff6338', 304, 231, 322, 222, 313, 229)
  p(cloth?.[2] || '#aa2136', 251, 210, 263, 204, 271, 208, 259, 219)
}
// The tails move in the wind, but the fold tucked under the collar stays put.
function ribbon(c, t, cloth) {
  const gust = Math.sin(t * 2.1) + 0.5 * Math.sin(t * 3.9)
  const phase = 5.5 * t + gust
  const anchor = 254
  function tail(tip, front) {
    const shadow = front ? cloth?.[2] || '#c82036' : cloth?.[1] || '#a31d36'
    const light = front ? cloth?.[4] || '#ff4a2c' : cloth?.[3] || '#e22b35'
    const rim = front ? cloth?.[5] || '#ff923e' : cloth?.[4] || '#ff5434'
    let prevY, prevBottom
    for (let x = anchor; x >= tip; x--) {
      const d = (anchor - x) / (anchor - tip)
      const bend = Math.sin((front ? 2.25 : 2.48) * d)
      const flutter = Math.sin(phase - d * 4.6 + (front ? 3.5 : 2.5)) * d * d
      const rise = gust * d * 2
      const top =
        (front ? 209 - 21 * bend * bend + 7 * flutter : 216 - 5 * bend * bend + 6 * flutter) - rise
      // Cut each free end on the bias. Trim the rim and lit fold to
      // the same silhouette so even the last pixel moves with the cloth.
      const bottom = R(top + (front ? 8 + 4 * bend : 6 + 2 * bend))
      const height = Math.min(bottom - R(top), x - tip + 1)
      const edge = bottom - height
      // Keep a shared pixel between columns even as a tip turns sharply.
      const y = x === anchor ? edge : Math.max(prevY - height + 1, Math.min(prevBottom, edge))
      prevY = y
      prevBottom = y + height - 1
      r(c, x, y - 2, 1, height + 4, ink)
      r(c, x, y, 1, height, shadow)
      r(c, x, y, 1, Math.ceil(height * 0.53), light)
      r(c, x, y, 1, Math.min(height, front ? 2 : 1), rim)
    }
  }
  tail(216 + R(2 * gust), false)
  tail(212 + R(gust), true)
}

// A fold over the jacket brings both tails into the wrap.
function knot(c, cloth) {
  shape(c, cloth?.[1] || '#a31d36', 239, 214, 250, 208, 260, 210, 264, 216, 256, 224, 250, 223, 239, 219)
  shape(c, cloth?.[0] || '#5e203a', 245, 216, 254, 218, 261, 212, 258, 221, 255, 223)
  shape(c, cloth?.[3] || '#e53235', 241, 211, 247, 207, 254, 206, 259, 209, 253, 216, 246, 215)
  shape(c, cloth?.[4] || '#ff5733', 241, 211, 247, 207, 254, 206, 247, 210)
}

// Rivet gun. Author on its own axes, then align the metalwork and the
// glove to a 3:4 pitch without rotating or interpolating the sprite.
function rivet(c, suit, phase) {
  const navy = '#2d2f4b',
    violet = '#474b6b',
    steel = '#7996b1',
    sky = '#afd2cf'
  const white = '#fff3c5',
    orange = '#f46a38',
    red = '#953141'
  const p = (color, ...points) => {
    for (let i = 0; i < points.length; i += 2) {
      const u = points[i],
        v = points[i + 1]
      points[i] = 308 + R((4 * u + 3 * v) / 5)
      points[i + 1] = 288 + R((4 * v - 3 * u) / 5)
    }
    shape(c, color, ...points)
  }
  const bar = (color, x, y, w, h) => p(color, x, y, x + w, y, x + w, y + h, x, y + h)
  // Barrel, bands and hooded muzzle
  bar(ink, 50, -14, 91, 30)
  bar(violet, 64, -10, 69, 19)
  bar(steel, 64, -10, 69, 6)
  bar(sky, 70, -10, 57, 2)
  bar(navy, 68, 5, 57, 7)
  for (let i = 0; i < 3; i++) {
    bar(ink, 88 + i * 9, -1, 5, 8)
    bar('#696488', 90 + i * 9, 0, 3, 4)
  }
  p(ink, 115, -17, 137, -17, 144, -12, 144, 12, 138, 18, 115, 18)
  p(navy, 119, -13, 136, -13, 140, -10, 140, 10, 136, 14, 119, 14)
  bar(violet, 119, -12, 16, 15)
  bar(steel, 119, -13, 15, 8)
  bar(white, 119, -13, 15, 3)
  bar(sky, 121, -10, 4, 4)
  bar(red, 136, -10, 4, 19)
  bar(orange, 137, -10, 3, 5)
  bar(ink, 121, 5, 12, 3)
  // Receiver, three vent slots and illuminated charge window
  p(ink, -7, -11, 9, -21, 59, -21, 68, -15, 77, -15, 77, 17, 53, 17, 44, 25, -5, 25)
  p(navy, -3, -9, 10, -17, 57, -17, 67, -10, 67, 11, 51, 11, 42, 20, -3, 20)
  p(violet, -3, -9, 10, -17, 54, -17, 61, -12, 49, -6, 8, -6)
  p(steel, 0, -8, 10, -17, 49, -17, 43, -12, 12, -12)
  p(white, 8, -15, 11, -17, 40, -17, 37, -15)
  p(ink, 2, -3, 31, -3, 36, 2, 29, 13, 2, 13)
  bar(suit.visor?.[1] || '#197b80', 5, 0, 22, 10)
  bar(suit.visor?.[3] || '#27e4bc', 5, 0, 23, 5)
  bar(suit.visor?.[4] || '#adffda', 5, 0, 15, 2)
  bar(ink, 39, -5, 21, 16)
  for (let i = 0; i < 3; i++) bar(violet, 42 + i * 6, -2, 3, 8)
  bar(ink, 67, -11, 12, 24)
  bar(red, 69, -11, 6, 22)
  bar(orange, 69, -11, 6, 13)
  bar('#ffce68', 69, -11, 6, 5)
  bar(ink, 78, -15, 6, 32)
  bar(violet, 79, -11, 3, 22)
  bar(sky, 79, -11, 3, 6)
  // Gauntlet and support hand
  shape(c, ink, 377, 271, 408, 245, 422, 264, 412, 294, 372, 294)
  shape(c, navy, 380, 274, 407, 253, 418, 265, 408, 294, 382, 294)
  shape(c, violet, 387, 294, 394, 275, 414, 261, 415, 267, 400, 294)
  shape(c, steel, 411, 266, 417, 262, 414, 271, 409, 272)
  line(c, 408, 274, 414, 271, orange, 2)
  p(ink, 60, 50, 69, 21, 71, 13, 85, 9, 105, 9, 113, 14, 113, 25, 100, 50)
  p(violet, 66, 52, 72, 19, 98, 14, 107, 25, 99, 49)
  p(navy, 72, 57, 92, 25, 107, 23, 96, 51)
  p(ink, 76, 36, 81, 28, 102, 28, 101, 35)
  for (let i = 0; i < 3; i++) {
    const u = 76 + i * 12
    p(ink, u, 23, u, 11, u + 4, 6, u + 10, 6, u + 13, 10, u + 13, 24)
    p(steel, u + 1, 20, u + 2, 12, u + 5, 9, u + 10, 9, u + 11, 13, u + 10, 20)
    p(sky, u + 2, 15, u + 5, 9, u + 10, 9, u + 11, 12)
    bar(navy, u + 1, 20, 10, 3)
  }
  p(ink, 61, 34, 63, 18, 72, 11, 82, 11, 86, 18, 75, 27, 73, 34)
  p(violet, 65, 34, 67, 19, 73, 14, 80, 14, 82, 17, 72, 25, 70, 34)
  p(steel, 67, 23, 67, 19, 73, 14, 80, 14, 81, 16, 74, 18)
  bar(orange, 89, 32, 13, 3)
  if (phase != null) mythicBarrel(p, bar, suit, phase)
}

// A short section of the coal car stays in frame through the full sway.
function tender(c, t) {
  const steel = '#6c88a0'
  r(c, 112, -25, 19, 6, ink)
  r(c, 114, -24, 16, 2, steel)
  r(c, 124, -26, 31, 11, ink)
  for (const dx of [0, 6, 13, 18]) {
    const y = -44 - (dx % 5)
    disk(c, 132 + dx, y, 5, ink)
    r(c, 130 + dx, y - 3, 4, 2, '#434363')
  }
  r(c, 125, -45, 30, 24, ink)
  r(c, 127, -42, 28, 18, '#603650')
  r(c, 127, -43, 28, 2, '#dd5142')
  r(c, 127, -43, 26, 1, '#ffad4e')
  r(c, 127, -37, 28, 9, '#352342')
  r(c, 126, -22, 29, 1, '#af4850')
  for (const x of [128, 139, 150]) {
    r(c, x, -41, 4, 20, ink)
    r(c, x + 1, -40, 2, 17, '#434363')
    r(c, x + 1, -39, 1, 2, steel)
    r(c, x + 1, -26, 2, 1, steel)
  }
  disk(c, 136, -9, 8, ink)
  r(c, 134, -1, 5, 1, ink)
  disk(c, 136, -9, 6, '#603650')
  disk(c, 136, -9, 4, ink)
  disk(c, 136, -9, 2, '#af4850')
  const phase = -t * 6.65
  r(c, 135 + 4 * Math.cos(phase), -10 + 4 * Math.sin(phase), 2, 2, steel)
}

// The glass and its reflection share a silhouette. Copy each lit
// strip from the mask so the light can't cross the helmet's rim.
function reflection(c, mask, phase) {
  if (phase <= 0 || phase >= 1) return
  const center = R(phase * 75) - 20
  c.save()
  c.globalAlpha *= 0.66 * Math.sin(phase * Math.PI)
  for (let row = 0; row < 26; row++) {
    const left = center + (row >> 1)
    const x = Math.max(0, left)
    const end = Math.min(44, left + 6)
    if (end > x) c.drawImage(mask, x, row, end - x, 1, 311 + x, 155 + row, end - x, 1)
    if (left > 3 && left < 48) c.drawImage(mask, left - 4, row, 1, 1, 307 + left, 155 + row, 1, 1)
  }
  c.restore()
}

// Prepaint each rigid part only once, keeping a few extra rows of
// glove below frame so the pilot can raise the gun without a seam.
function part(x, y, w, h, paint) {
  return canvas(w, h, (b) => {
    b.translate(-x, -y)
    paint(b)
  })
}

// An independent gun keeps the same palette as its gameplay sprite.
// Matching sets keep the original hand-painted title colors.
function finish(look, suit) {
  const weapon = look?.weapon ?? (suit.hat >= 13 ? suit.hat : 0)
  if (!weapon) return null
  if (weapon === suit.hat) return { ...suit, weapon }
  const paint = liveries.find(v => v.look.hat === weapon)?.look
  if (!paint) return null
  return {
    weapon,
    shell: colors[paint.shell].ramp,
    visor: colors[paint.visor].ramp,
    scarf: colors[paint.scarf].ramp,
  }
}

// Keep only the current costume for each seat. Changing the weather,
// scrubbing the intro or alternating pilots never rebuilds these layers.
const portraits = []
function prepare(look) {
  const id = look?.id || 0
  const last = portraits[id]
  if (last && last.key === look?.key) return last
  const suit = costume(look)
  const barrel = finish(look, suit)
  const enamel = suit.second ? suit.shell : look?.shell
  const coat = part(210, 202, 170, 86, (b) => jacket(b, suit, enamel))
  const scarf = part(238, 192, 104, 50, (b) => {
    collar(b, suit.scarf)
    knot(b, suit.scarf)
  })
  // Animate the helmet and weapon independently. A stock part keeps
  // one plate across every cel of the other part's animation.
  const head = suit.hat >= 13 ? null : part(232, 90, 138, 131, (b) => helmet(b, suit))
  const gun = barrel ? null : part(288, 186, 154, 109, (b) => rivet(b, suit))
  const glass = head && part(311, 155, 44, 26, (b) => {
    if (suit.second) apertures((color, ...v) => shape(b, color, ...v), '#fffbe3')
    else visor(b, '#fffbe3')
  })
  return (portraits[id] = {
    key: look?.key, coat, head, scarf, gun, glass, cloth: suit.scarf, suit, barrel,
    gunY: gun ? 186 : 174, poses: head && gun ? null : [],
  })
}

// The back mounts sit under both scarf tails. Their short loops are shared
// by both pilots, independently of the colors of the helmet and jacket.
const mounts = []
function mount(c, id, t) {
  const frames = (mounts[id] ??= [])
  const frame = Math.floor(t * 10) & 7
  const layer = frames[frame] ??= part(212, 96, 68, 128, (b) =>
    backMount(b, (color, ...xy) => shape(b, color, ...xy), id, frame))
  c.drawImage(layer, 212, 96)
}

function motion(layer, t) {
  const { poses, suit } = layer
  const frame = Math.floor(t * 12) & 15
  if (poses[frame]) return poses[frame]
  const phase = frame * Math.PI / 8
  const head = layer.head || part(232, 90, 148, 131, b =>
    mythicHead(b, (col, ...xy) => shape(b, col, ...xy), suit, phase))
  const gun = layer.gun || part(288, 174, 164, 121, b => rivet(b, layer.barrel, phase))
  return (poses[frame] = { head, gun })
}

export function portrait(c, t, look) {
  const layer = prepare(look)
  const { coat, scarf, glass, cloth } = layer
  const { head, gun } = layer.poses ? motion(layer, t) : layer
  // The breath leads the weight of the gauntlet. Every few breaths
  // the pilot lifts their head to follow the passing engine.
  const breath = t * 2.42
  const shoulder = R(1 - Math.cos(breath))
  const glance = Math.min(1, Math.max(0, 2 * Math.sin(t * 1.21 - 0.8) - 0.95))
  c.save()
  c.translate(0, shoulder)
  if (look?.trinket) mount(c, look.trinket, t)
  ribbon(c, t, cloth)
  c.drawImage(coat, 210, 202)
  c.save()
  c.translate(R(2 * glance + Math.sin(breath) * 0.8), R(-Math.cos(breath - 0.35) - 2 * glance))
  c.drawImage(head, 232, 90)
  if (glass) reflection(c, glass, ((t + 4.25) % 5.19) / 0.7)
  c.restore()
  c.drawImage(scarf, 238, 192)
  c.restore()
  c.drawImage(gun, 288 + R(Math.sin(breath - 0.7)), layer.gunY - R(2 * Math.cos(breath - 0.74) + glance))
}

function steam(c, t) {
  // One valve stroke per revolution of the drive wheels.
  const cycle = ((t * 3.8) / (2 * Math.PI)) % 1
  c.save()
  const alpha = c.globalAlpha
  for (let i = 0; i < 5; i++) {
    const u = (cycle - i * 0.047) * 2
    if (u <= 0 || u >= 1) continue
    const x = 23 + R(u * (33 + 2 * i))
    const y = -12 - R((11 + (i % 3) * 7) * u * u)
    const size = R(1 + 6 * u)
    c.globalAlpha = alpha * 0.48 * (1 - u)
    disk(c, x, y, size, '#b8b6c2')
    disk(c, x - 1, y - 1, size - 1, '#ffefcd')
  }
  c.restore()
}

function cinders(c, t) {
  for (let i = 0; i < 17; i++) {
    const u = (0.618 * i + t * (0.37 + 0.043 * (i % 5))) % 1
    const x = 533 - R((146 + (i % 7) * 20) * u)
    const y = 241 - R(60 * u + 17 * Math.sin(i * 29 + 3 * u)) - (i % 4) * 9
    const len = i % 4 + 1
    const color = u < 0.38 ? '#ffdb74' : u < 0.65 ? '#ff974c' : '#eb4932'
    line(c, x, y, x + len, y + (len >> 1), color)
  }
}

let scene, bridge, panel, rocks
// Wide shot and menu share the same painted layers. Travel back to
// the menu on the pixel grid so the train never jumps off its rail.
export function poster(c, t, wide = 0, look, showPanel = true) {
  scene ??= canvas(720, 352, (b) => {
    b.translate(0, 64)
    sky(b)
    canyon(b)
  })
  bridge ??= canvas(780, 133, (b) => {
    b.translate(0, -rail)
    trestle(b)
  })
  rocks ??= canvas(512, 288, (b) => {
    shape(b, '#251b36', 386, 264, 431, 248, 459, 242, 486, 241, 512, 223, 512, 288, 386, 288)
    shape(b, '#1c182f', 388, 282, 421, 266, 457, 250, 483, 246, 512, 239, 512, 288, 388, 288)
  })
  panel ??= canvas(275, 288, shade)
  const x = -R(202 * wide),
    y = R(62 * wide)
  // A span is 64 pixels wide. Keep it passing beneath the locomotive
  // at the wheel speed even after the camera reaches the menu.
  const slide = R(((t * 52 + 32) % 64) - 32)
  // In the shop the overhead rail occupies the left of the sky. Nudge
  // unlockable landmarks clear of the runner without moving the bridge.
  const crop = !showPanel && look?.sky >= 4 && look.sky !== 12 ? 16 : 0
  c.drawImage(backdrop(scene, look?.sky || 0, canyon), x + crop, y - 64)
  c.save()
  c.translate(x + crop, y)
  if (!movingSky(c, look?.sky || 0, t, showPanel ? wide : 1)) {
    wind(c, t)
    birds(c, t)
  }
  c.restore()
  c.drawImage(bridge, x + slide, rail + y)
  c.drawImage(rocks, 0, R(90 * wide))
  c.save()
  c.translate(365 - R(178 * wide) + R(3 * Math.cos(t * 0.73)), rail + y)
  if (wide) freight(c, t)
  tender(c, t)
  drawBoss(
    c,
    {
      health: 1, wind: 0, open: 0.08 + 0.08 * Math.sin(t * 2), speed: 0, flash: 0,
      // The shop frames the stack closer to the right edge.
      preview: true, drift: showPanel ? 84 : 38,
    },
    t,
  )
  steam(c, t)
  // Short-lived hot filings skim the rail behind the drive wheels.
  for (let i = 0; i < 8; i++) {
    const u = (i * 0.319 + t * 1.3) % 1
    const x = 34 + (i % 3) * 31 + R(28 * u)
    const y = -1 - R((2 + (i % 5)) * Math.sin(Math.PI * u))
    r(c, x, y, u < 0.5 ? 1 : 3, 1, u < 0.42 ? '#ffea94' : '#ff864b')
  }
  c.restore()
  tintSky(c, look?.sky || 0, t, wide)
  if (wide) nearBank(c, t, wide)
  if (showPanel) c.drawImage(panel, -R(280 * wide * wide), 0)
  if (wide === 1 && !look?.featured) return
  c.save()
  c.globalAlpha *= 1 - wide
  cinders(c, t)
  c.restore()
  c.save()
  if (look?.featured) c.translate(R(133 * wide), R(11 * wide))
  else c.translate(R(28 * wide), R(216 * wide))
  portrait(c, t, look)
  c.restore()
}
