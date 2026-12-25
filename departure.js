import { canvas, rect as r, disk, R, random } from './ink.js'
import { ink, type } from './panels.js'

// The extra sky lies above the menu's field of view. The last band
// meets the first row of the original sunset at world height zero.
export function evening(c, shape) {
  const glow = c.createLinearGradient(0, -64, 0, 0)
  glow.addColorStop(0, '#151632')
  glow.addColorStop(0.52, '#2b214e')
  glow.addColorStop(1, '#54376a')
  r(c, 0, -64, 720, 64, glow)
  const f = random(661)
  for (let i = 0; i < 80; i++) {
    const x = 202 + R(f() * 512),
      y = R(f() * 62) - 64
    r(c, x, y, 1, 1, i % 4 ? '#86638e' : '#cf95a2')
  }
  for (const [x, y] of [
    [265, -40],
    [612, -28],
    [574, -51],
    [310, -13],
    [668, -54],
  ]) {
    r(c, x - 1, y, 3, 1, '#c7849b')
    r(c, x, y - 2, 1, 5, '#c7849b')
    r(c, x, y, 1, 1, '#fff1c9')
  }
  function cloud(col, ...pts) {
    shape(c, col, ...pts)
  }
  cloud('#392556', 202, -32, 228, -35, 255, -24, 276, -23, 311, -8, 342, -3, 351, 1, 202, 0)
  cloud('#71416e', 202, -26, 221, -24, 247, -13, 277, -10, 287, -5, 304, -4, 319, 2, 202, 9)
  cloud('#ad4d71', 202, -10, 248, -8, 267, 1, 291, 5, 296, 9, 213, 14, 202, 12)
  cloud('#ec696a', 202, 11, 268, 7, 313, 9, 285, 11, 223, 15, 202, 15)
  cloud('#f97d67', 205, 18, 272, 14, 250, 18, 229, 19)
  cloud('#703868', 581, 5, 620, -11, 641, -12, 680, -29, 720, -30, 720, 15, 575, 14)
  cloud(
    '#9d4670',
    483,
    4,
    504,
    -3,
    535,
    -5,
    557,
    -1,
    576,
    -3,
    603,
    3,
    647,
    -4,
    683,
    -5,
    702,
    3,
    720,
    1,
    720,
    24,
    494,
    22,
  )
  cloud('#8b4469', 496, 0, 527, 0, 560, 6, 592, 6, 626, 14, 642, 27, 496, 27)
  cloud('#713d68', 499, 0, 530, 0, 565, 10, 590, 10, 606, 17, 629, 21, 497, 21)
  cloud('#df606b', 492, 27, 668, 26, 655, 30, 547, 32, 510, 30)
  cloud('#ff9469', 514, 32, 601, 31, 671, 32, 588, 34, 534, 34)
  cloud('#e46769', 601, 37, 618, 32, 649, 31, 674, 18, 695, 18, 702, 14, 720, 11, 720, 42, 589, 40)
  cloud('#ff9c66', 578, 41, 713, 38, 720, 39, 720, 42, 628, 43)
  r(c, 641, 48, 58, 1, '#ffae64')
  r(c, 627, 50, 44, 1, '#ffb462')
  r(c, 295, 19, 34, 1, '#f48071')
  r(c, 278, 21, 41, 1, '#f88f6a')
}

let cars, bank
// Finish the cropped coal tender and add two lit carriages. The lamps
// and wheels use the engine's motion rather than a second idle clock.
function rollingStock(c) {
  const red = '#af4850',
    glint = '#fe9952',
    plum = '#5b304c'
  r(c, 0, 48, 230, 5, ink)
  r(c, 0, 47, 230, 1, '#ad4e51')
  for (let x = 0; x < 48; x += 6) {
    const y = 20 - Math.floor(4 * Math.sin(x * 0.48))
    disk(c, x, y, 6, ink)
    r(c, x - 2, y - 4, 4, 2, '#454465')
  }
  r(c, 0, 21, 53, 28, ink)
  r(c, 0, 23, 50, 22, '#603650')
  r(c, 0, 22, 50, 2, '#dd5142')
  r(c, 0, 22, 51, 1, '#ffad4e')
  r(c, 0, 28, 50, 9, '#352342')
  r(c, 0, 43, 50, 1, red)
  for (let i = 0; i < 50; i += 11) {
    r(c, i, 24, 4, 20, ink)
    r(c, i + 1, 25, 2, 17, '#434363')
    r(c, i + 1, 26, 1, 2, '#8b8990')
  }
  for (const x of [64, 160]) {
    for (const u of [x + 9, x + 64]) {
      r(c, u, 9, 13, 7, ink)
      r(c, u + 1, 10, 10, 1, red)
    }
    r(c, x, 15, 90, 34, ink)
    r(c, x + 4, 12, 82, 5, ink)
    r(c, x + 2, 14, 86, 3, plum)
    r(c, x + 1, 15, 88, 1, glint)
    r(c, x + 3, 19, 84, 25, plum)
    r(c, x + 3, 19, 84, 2, red)
    r(c, x + 3, 39, 84, 3, '#c45046')
    r(c, x + 3, 39, 84, 1, glint)
    for (let i = 0; i < 7; i++) {
      const u = x + 6 + i * 11
      r(c, u, 23, 10, 14, ink)
      r(c, u + 1, 24, 8, 10, '#b64442')
      r(c, u + 2, 24, 6, 9, i === 3 ? '#794353' : '#ff9943')
      if (i !== 3) r(c, u + 2, 24, 6, 5, '#ffd875')
      r(c, u + 4, 24, 1, 10, plum)
      r(c, u + 1, 27, 8, 1, plum)
      r(c, u, 36, 9, 1, red)
    }
    for (const u of [x + 6, x + 62]) r(c, u, 50, 24, 5, ink)
    for (const u of [x + 10, x + 23, x + 67, x + 80]) {
      disk(c, u, 58, 7, ink)
      disk(c, u, 58, 5, plum)
      disk(c, u, 58, 3, ink)
      disk(c, u, 58, 1, red)
    }
  }
  for (const x of [19, 38]) {
    disk(c, x, 56, 9, ink)
    disk(c, x, 56, 7, plum)
    disk(c, x, 56, 5, ink)
    disk(c, x, 56, 2, red)
  }
}
export function freight(c, t) {
  cars ??= canvas(230, 65, rollingStock)
  c.drawImage(cars, 154, -65)
  for (const x of [173, 192]) {
    r(c, x - 1 + 4 * Math.cos(t * 6.65), -10 - 4 * Math.sin(t * 6.65), 2, 2, '#6c88a0')
  }
}

function riverbank(c) {
  const f = random(24)
  for (let i = 0; i < 512; i++) {
    const v = Math.min(i, 511 - i)
    const y = R(31 - 28 * Math.exp(-v / 65) + 2 * Math.sin(i * 0.07) + f() * 2)
    r(c, i, y - 8, 1, 65, '#301c39')
    r(c, i, y - 8, 1, 1, '#6b2943')
    r(c, i, y, 1, 65, '#121327')
  }
}
// The dark near shore drops out of view first, clearing the ticket list.
export function nearBank(c, t, wide) {
  bank ??= canvas(512, 68, riverbank)
  c.drawImage(bank, 0, 220 + R(72 * (1 - wide)))
  for (let i = 0; i < 28; i++) {
    const p = (t * (0.26 + (i % 6) * 0.053) + i * 0.3181) % 1
    const x = R((i * 97 + 95 * p) % 512)
    const y = R(295 - (18 + (i % 6) * 7) * p + 72 * (1 - wide))
    if (x > 137 && x < 375) continue
    r(c, x, y, i % 4 === 1 ? 3 : 1, 1, p < 0.32 ? '#ffb43f' : p < 0.72 ? '#eb5632' : '#a3383b')
  }
}

export function invitation(c, t, frame) {
  const active = frame >= 0
  const y = 258 + (active ? R(30 * (frame / 10) ** 2) : 0)
  const pulse = active ? 1 : 0.5 + 0.5 * Math.cos(t * 3.6)
  c.save()
  c.globalAlpha = active ? Math.max(0, 1 - frame / 10) : 0.8 + 0.2 * pulse
  type(c, 'Press any key to start', 256, y + 2, '#652d44', 'center')
  type(c, 'Press any key to start', 256, y, active ? '#ffcb54' : '#fff4d2', 'center')
  for (const dir of [-1, 1]) {
    const dx = dir * (118 - R(pulse * 3))
    for (let j = -5; j <= 5; j++) {
      const u = 256 + dx + dir * Math.abs(j)
      r(c, u, y + 5 + j, 3, 1, '#ffbd3e')
      r(c, u + dir * 7, y + 5 + j, 2, 1, '#ea5432')
    }
  }
  c.restore()
}
