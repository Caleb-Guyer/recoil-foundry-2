import { evolutions } from './evolutions.js'
import { freightItems, holdSeconds, linkFor } from './freight.js'
import { drawStock } from './stock.js'
import { drawBoxes } from './boxcars.js'
import { drawFreight, freightIcon } from './freight-art.js'
import { rect as r, line, disk, text, R, dark, clamp, mint, cream, gold } from './ink.js'
const lilac = '#e1aeff',
  violet = '#9853da',
  rail = '#41425e',
  fog = '#bbbada',
  blue = '#74d6ff'
const { sin, cos, min, max, abs, floor } = Math

function engine(c, z, t) {
  c.save()
  c.translate(R(z.x), R(z.y))
  c.scale(z.dir, 1)
  for (let i = 0; i < 3; i++) r(c, -29 - i * 6, -6 + i * 4, 12 + i * 3, 1, lilac)
  r(c, -19, 3, 39, 2, dark)
  r(c, -18, 4, 36, 1, cream)
  r(c, -17, -8, 32, 11, dark)
  r(c, -16, -7, 30, 9, '#5936a4')
  if (z.lead) {
    r(c, -18, -12, 14, 12, dark)
    r(c, -16, -10, 10, 8, violet)
    r(c, -14, -9, 5, 6, mint)
    r(c, -19, -13, 16, 2, lilac)
    r(c, 5, -11, 5, 4, dark)
    r(c, 3, -14, 9, 4, dark)
    r(c, 4, -13, 7, 2, lilac)
    for (let i = 0; i < 4; i++) r(c, 7 - i * 6, -16 - i * 2 + sin(t * 19 + i) * 2, 4 + i, 2, lilac)
    r(c, -4, -6, 18, 3, violet)
    r(c, 13, -6, 3, 6, gold)
    r(c, 15, -5, 3, 3, cream)
  } else {
    r(c, -18, -10, 34, 3, dark)
    r(c, -17, -9, 32, 1, lilac)
    for (let x = -14; x < 12; x += 7) r(c, x, -6, 5, 5, mint)
  }
  r(c, -17, 1, 33, 2, lilac)
  for (const x of [-11, -2, 9]) {
    disk(c, x, 5, 4, dark)
    disk(c, x, 5, 3, violet)
    r(c, x - 1 + cos(t * 30), 4 + sin(t * 30), 2, 2, cream)
  }
  c.restore()
}

export function cargoField(c, g) {
  const f = g.freight
  drawFreight(c, g)
  drawStock(c, g)
  drawBoxes(c, g)
  if (f && f.phase < 3 && !f.near && !f.active && f.x - g.cam < 530 && f.x - g.cam > 0) {
    const x = f.x,
      y = f.y >= 85 ? f.y - 29 : f.y + 23
    disk(c, x, y, 9, dark)
    freightIcon(c, f.prize, x, y)
  }
  for (const z of g.freightFX || []) {
    if (z.t < 0) continue
    const q = z.t / z.life
    if (z.type === 'train') engine(c, z, g.clock)
    if (z.type === 'fuse') {
      disk(c, z.x, z.y, 4, dark)
      disk(c, z.x, z.y, 3, q > 0.55 ? cream : lilac)
      for (let j = 0; j < 4; j++) {
        const angle = 1.571 * j + q * 2,
          d = 12 - 7 * q
        r(c, z.x + d * cos(angle), z.y + d * sin(angle), 2, 2, lilac)
      }
    }
    if (z.type === 'steam') {
      const h = min(1, z.t / 0.14) * 90
      c.globalAlpha = 1 - q * q
      for (let i = 0; i < 5; i++) {
        const x = z.x - 10 + i * 5
        const y = z.y - h * (0.92 + 0.08 * sin(i * 31 + z.t * 55))
        line(c, x, z.y - 4, x, y, i % 2 ? blue : '#79dfff88', 2)
        r(c, x - 1, y, 4, 4, cream)
        r(c, x - 2, y + 8, 3, 5, blue)
      }
      c.globalAlpha = 1
    }
  }
}
export function moth(c, b) {
  const h = 2 + R(2 * abs(sin(b.t * 32)))
  for (const side of [-1, 1]) {
    r(c, b.x + side * 3 - 1, b.y - h, 3, h, blue)
    r(c, b.x + side * 2 - 1, b.y, 3, 2, '#7770ef')
  }
  r(c, b.x - 1, b.y - 2, 2, 4, cream)
}

export function drawCutter(c, g) {
  const cable = g.freight?.cable
  if (!cable) return
  const { x, y, X, Y, nx, ny, left } = cable
  const color = left < 0.29 ? '#ff5337' : '#ffac42'
  for (const side of [-1, 1]) {
    const dx = nx * 10 * side,
      dy = ny * 10 * side
    for (let i = 0; i < 20; i += 2) {
      const u = i / 20,
        v = u + 0.025
      const a = x + dx + (X - x) * u,
        b = y + dy + (Y - y) * u
      const A = x + dx + (X - x) * v,
        B = y + dy + (Y - y) * v
      line(c, a - 1, b - 1, A - 1, B - 1, dark, 3)
      line(c, a, b, A, B, color)
    }
  }
  const k = min(0.5, (1 - left / 0.98) / 2)
  for (const u of [0, 1]) {
    const a = x + (X - x) * u,
      b = y + (Y - y) * u
    const A = x + (X - x) * (u ? 1 - k : k),
      B = y + (Y - y) * (u ? 1 - k : k)
    line(c, a - 1, b - 1, A - 1, B - 1, dark, 3)
    line(c, a, b, A, B, color)
    disk(c, A, B, 4, dark)
    disk(c, A, B, 3, color)
    disk(c, A, B, 1, cream)
  }
}

export function lockerMark(c, g) {
  for (const f of [g.freight, g.nextLocker]) {
    if (!f || f.phase === 3 || f.x < g.cam) continue
    const x = 8 + R((116 * f.x) / g.width)
    for (let i = -3; i <= 3; i++) r(c, x - 3 + abs(i), 278 + i, 7 - 2 * abs(i), 1, dark)
    for (let i = -2; i <= 2; i++) r(c, x - 2 + abs(i), 278 + i, 5 - 2 * abs(i), 1, lilac)
  }
}

// Reuse the job strip only at the locker. Nothing else competes with
// calls in the middle of the field or follows the pilots around.
export function lockerStrip(c, g) {
  const f = g.freight
  if (!f || g.raidEvent || (!f.near && !f.flash && g.toastT > 0) || g.finish || g.lift > 48)
    return false
  if (g.gates.some((d) => !d.open && d.x < f.x)) return false
  if (
    !f.flash &&
    (f.phase === 3 ||
      f.x - g.cam < 10 ||
      f.x - g.cam > 469 ||
      !g.players.some((p) => p.hp > 0 && abs(p.x - f.x) < 288))
  )
    return false
  const id = f.flash ? f.last : f.prize
  const [title, desc] = id === 'scrap' ? ['6 scrap', 'All freight at maximum.'] : freightItems[id]
  freightIcon(c, id, 144, 272)
  if (f.flash) {
    if (f.evolution >= 0 && !f.cable) {
      const [name, desc] = evolutions[f.evolution]
      text(c, 'Evolved   ' + name, 164, 263, mint)
      text(c, desc, 256, 275, cream, 1, 'center')
      return true
    }
    const count = g.cargo?.[id]
    const link = count === 1 && linkFor(g, id)
    text(c, title + (count ? '  x' + count : ''), 164, 263, mint)
    text(c, link ? link[2] : f.phase === 3 ? 'UNLOADED' : 'EQUIPPED', 369, 263, lilac, 1, 'right')
    text(c, f.cable ? 'DODGE THE CABLE' : link ? link[3] : desc, link ? 151 : 164, 275, cream)
  } else if (!f.active && !f.near) {
    text(c, 'HOT FREIGHT', 164, 263, lilac)
    text(c, title, 369, 263, cream, 1, 'right')
    text(c, 'Stay in ring for loot + patrols', 164, 275, cream)
  } else {
    text(c, title, 164, 263, cream)
    if (!f.active)
      text(
        c,
        'PATROL IN ' + (Math.ceil(10 * holdSeconds[0] * (1 - f.charge)) / 10).toFixed(1) + 'S',
        369,
        263,
        gold,
        1,
        'right',
      )
    else text(c, f.cable ? 'DODGE' : 'HEAT', 315, 263, f.cable ? '#ff8547' : gold, 1, 'right')
    if (f.active)
      for (let i = 0; i < 3; i++) {
        const x = 322 + i * 16
        for (let j = 0; j < 7; j++)
          r(
            c,
            x - floor(j / 3),
            263 + j,
            13,
            1,
            i < f.heat ? ['#ffbc47', '#ff8547', '#ff5546'][i] : rail,
          )
      }
    text(c, f.near ? 'Hold ' + (f.phase + 1) + '/3' : 'Rejoin', 164, 275, f.near ? mint : fog)
    r(c, 220, 276, 149, 5, rail)
    r(c, 220, 276, clamp(R(149 * f.charge), 0, 149), 5, lilac)
  }
  return true
}
