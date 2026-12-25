import { rect, line, disk, dark, cream, gold, mint } from './ink.js'

const steel = '#777496',
  sky = '#8adfff',
  cherry = '#ff5b54',
  rust = '#bd3c47',
  amber = '#da6730',
  teal = '#258d98'
const lacquer = '#493565'
const { round, sin, cos, PI } = Math

// All dimensions are in source pixels. Render the emblem into the same
// twenty-three pixel square in a case, the pocket book and a small stamp.
export function contrabandIcon(c, id, t = 0) {
  const box = (...args) => rect(c, ...args)
  const bar = (...args) => line(c, ...args)
  const bead = (...args) => disk(c, ...args)
  const shine = Math.floor(t * 6) % 18
  if (id === 'winch') {
    // Ratchet drum, cable and brass hook.
    box(-9, -8, 18, 10, dark)
    box(-8, -7, 16, 8, steel)
    for (const x of [-9, 5]) {
      box(x, -10, 4, 14, dark)
      box(x + 1, -9, 2, 12, teal)
      box(x + 1, -9, 2, 3, mint)
      box(x + 1, 1, 2, 1, sky)
    }
    for (let i = 0; i < 5; i++) {
      const x = -5 + i * 2
      bar(x, -7, x + 1, 0, amber, 2)
      bar(x, -7, x + 1, -2, i === shine ? cream : gold)
      box(x, -6, 1, 2, cream)
    }
    box(-1, 0, 2, 5, gold)
    box(-2, 3, 5, 2, steel)
    box(-2, 3, 4, 1, cream)
    bar(0, 5, 0, 8, amber, 2)
    bar(1, 8, 3, 9, gold, 2)
    bar(4, 9, 6, 7, cream, 2)
    box(6, 5, 2, 3, cream)
    box(5, 5, 1, 1, gold)
  } else if (id === 'spur') {
    // Six-point brass rowel with an enamel centre.
    for (let i = 0; i < 6; i++) {
      const u = (i * PI) / 3 - PI / 2 + 0.12 * sin(3 * t)
      const x = round(9 * cos(u)),
        y = round(9 * sin(u))
      for (const d of [-1, 1]) {
        const col = d < 0 ? amber : gold
        for (let j = 0; j <= 4; j++)
          bar(x, y, round(cos(u) * 2 - sin(u) * j * d), round(sin(u) * 2 + cos(u) * j * d), col)
      }
      bead(x, y, 1, cream)
    }
    bead(0, 0, 5, gold)
    bead(0, 0, 4, dark)
    bead(0, 0, 3, rust)
    box(-2, -1, 5, 3, cherry)
    box(-1, -2, 3, 5, cherry)
    box(-1, -2, 2, 2, cream)
  } else if (id === 'sling') {
    // Bent wooden horns drawn beneath two stretched bands.
    for (const d of [-1, 1]) {
      bar(-2, -1, d * 8 - 2, -7, dark, 5)
      bar(-1, -1, d * 8 - 1, -7, amber, 3)
      bar(0, -1, d * 8, -7, gold)
      box(d * 8 - 2, -8, 5, 4, cherry)
      box(d * 8 - 2, -8, 5, 1, cream)
    }
    box(-3, 1, 7, 10, dark)
    box(-2, 1, 5, 9, amber)
    box(-2, 1, 2, 8, gold)
    for (let i = 0; i < 3; i++) bar(-2, 5 + i * 2, 2, 4 + i * 2, rust)
    const y = -5 + round(sin(4 * t))
    for (const d of [-1, 1]) bar(8 * d, -7, 0, y + 3, cherry, 2)
    bead(0, y, 5, dark)
    bead(0, y, 4, steel)
    box(-2, y - 3, 3, 2, sky)
    box(-2, y, 5, 2, dark)
    box(0, y, 2, 1, cherry)
  } else if (id === 'crosscut') {
    for (const d of [-1, 1]) {
      const col = d < 0 ? cherry : mint,
        shade = d < 0 ? rust : teal
      bar(-8 * d - 1, 7, 6 * d - 1, -7, dark, 4)
      for (let j = 0; j < 13; j++) {
        const x = (j - 4) * d,
          y = 4 - j
        box(x - 1, y - 1, 3, 3, col)
        box(x + d, y + 1, 1, 1, shade)
        box(x - d, y - 1, 1, 1, cream)
      }
      box(9 * d, -9, 1, 1, cream)
      bar(-7 * d, 2, -2 * d, 7, amber, 2)
      bar(-7 * d, 1, -2 * d, 6, gold, 2)
      bar(-8 * d, 8, -5 * d, 5, steel, 2)
      bead(-8 * d, 8, 1, gold)
    }
    if (shine < 5) {
      box(-2, 0, 5, 1, cream)
      box(0, -2, 1, 5, cream)
    }
  } else if (id === 'dice') {
    for (const side of [1, -1]) {
      const x = side * 4,
        y = -side * 4
      const face = side > 0 ? cherry : mint,
        shadow = side > 0 ? rust : teal
      box(x - 5, y - 6, 11, 13, dark)
      box(x - 6, y - 5, 13, 11, dark)
      box(x - 5, y - 4, 11, 10, shadow)
      box(x - 4, y - 5, 9, 10, face)
      box(x - 5, y - 4, 11, 8, face)
      box(x - 4, y - 5, 8, 1, cream)
      box(x - 5, y - 4, 1, 6, cream)
      for (const d of [-1, 1]) {
        box(x + 3 * d - 1, y - 4, 2, 2, dark)
        box(x + 3 * d - 1, y + 2, 2, 2, dark)
        if (side === 1) box(x + 3 * d - 1, y - 1, 2, 2, dark)
      }
      if (side < 0) box(x - 1, y - 1, 2, 2, dark)
    }
  } else if (id === 'bellows') {
    // Leather concertina, brass pin and flared nozzle.
    const lift = round(sin(4 * t))
    for (let j = 0; j < 3; j++) {
      const y = -5 + j * 4 + lift
      bar(-6, y, 4, j - 1, rust, 4)
      bar(-6, y, 3, j - 1, cherry)
    }
    for (const d of [-1, 1]) {
      const y = 7 * d + (d < 0 ? lift * 2 : 0)
      bar(-7, y - 1, 3, d - 1, dark, 4)
      bar(-7, y, 3, d, amber, 2)
      bar(-6, y, 3, d, gold)
      box(-10, y - 1, 4, 3, steel)
      box(-10, y - 1, 3, 1, cream)
    }
    box(4, -1, 5, 3, amber)
    box(4, -1, 5, 1, cream)
    box(8, -2, 2, 5, gold)
    bead(3, 0, 3, dark)
    bead(3, 0, 2, gold)
    box(3, -1, 1, 2, cream)
    if (lift > 0) {
      box(10, -4, 2, 1, mint)
      box(10, 4, 2, 1, mint)
    }
  }
}
