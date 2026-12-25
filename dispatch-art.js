import { at, rect as r, line, disk, text, cream, mint } from './ink.js'
import { ink, fog, panel, sun, blade, type, heading, footer, bound } from './panels.js'
import { world } from './world.js'
import { specialCalls } from './dispatches.js'
import { contraband, contrabandIcon } from './contraband.js'

// Brass, purple glass and green enamel. All sprites are drawn at integer
// zooms on a 23 px grid so the same item can sit in the pocket journal.
const purple = '#db94ff',
  teal = '#1d9c98',
  amber = '#ec7726',
  plum = '#a54491',
  steel = '#8283aa',
  shade = '#49436e'
const colors = { legendary: sun, corrupted: purple, event: mint, scrap: fog, outlaw: '#ff8867' }

export function seal(c, id, x, y, scale, t = 0) {
  at(c, x, y, scale, () => {
    if (Object.hasOwn(contraband,id)) return contrabandIcon(c,id,t)
    const box = (...args) => r(c, ...args)
    const dot = (x, y, n, col) => disk(c, x, y, n, col)
    const stroke = (...args) => line(c, ...args)
    const v = Math.sin(t * 4)
    if (id === 'bobbin') {
      box(-6, -6, 13, 14, amber)
      for (let j = -5; j < 8; j += 3) {
        stroke(-6, j + 1, 6, j, sun, 2)
        box(-4, j + 1, 2, 1, cream)
      }
      for (const j of [-9, 7]) {
        box(-8, j, 17, 3, steel)
        box(-7, j, 15, 1, cream)
        box(5, j + 1, 3, 2, shade)
      }
      dot(4, 2, 6, ink)
      dot(4, 2, 5, mint)
      dot(4, 2, 4, ink)
      stroke(4, 2, 4, -1, cream)
      stroke(4, 2, 4 + 3 * Math.cos(t * 2), 2 + 3 * Math.sin(t * 2), sun)
    } else if (id === 'anvil') {
      for (let i = 0; i < 6; i++)
        box(-10 + i, -4 + i, 20 - i * 2, 1, i === 0 ? cream : i < 3 ? steel : shade)
      box(-4, -5, 12, 2, cream)
      box(-3, 1, 7, 5, steel)
      box(1, 1, 3, 5, shade)
      box(-5, 5, 11, 2, sun)
      box(-7, 7, 15, 2, amber)
      for (const u of [-7, -1, 5]) box(u, -10 + Math.round(v) + Math.abs(u % 3), 1, 3, sun)
    } else if (id === 'loom') {
      for (const side of [-1, 1]) {
        const u = 8 * side
        box(u - 2, 5, 5, 3, steel)
        box(u - 1, -4, 3, 9, shade)
        for (let j = 0; j < 3; j++) box(u - 2, -2 + j * 2, 5, 1, sun)
        dot(u, -5, 3, amber)
        dot(u, -6, 2, sun)
        dot(u - 1, -7, 1, cream)
      }
      stroke(-6, -5, -1, 1 + v, mint, 2)
      stroke(-1, v, 2, -5 + v, cream, 2)
      stroke(2, -5, 5, 1 - v, mint, 2)
      stroke(5, 1 - v, 7, -5, cream)
    } else if (id === 'foundry') {
      box(-6, -7, 4, 9, amber)
      box(-7, -8, 6, 2, cream)
      box(-6, -5, 4, 1, ink)
      box(-2, -5, 7, 6, sun)
      box(4, -4, 7, 3, steel)
      box(9, -5, 2, 5, cream)
      box(-8, -1, 16, 5, amber)
      box(-9, -1, 18, 2, sun)
      box(-8, -1, 9, 1, cream)
      box(-7, 4, 15, 5, shade)
      for (const u of [-6, 0, 6]) {
        dot(u, 6, 2, steel)
        box(u, 6, 1, 1, ink)
      }
      box(3, 2, 3, 1, mint)
      box(-4, -11, 2, 1, steel)
    } else if (id === 'turntable') {
      for (let rad = 9; rad >= 2; rad -= 2)
        dot(-1, 0, rad, rad === 3 ? sun : rad === 7 ? ink : shade)
      dot(-1, 0, 1, ink)
      stroke(-7, 0, -2, -6, steel)
      stroke(0, 6, 3, 3, steel)
      stroke(9, -7, 9, 2, cream, 2)
      stroke(9, 2, 4, 6, cream, 2)
      dot(9, -7, 2, sun)
      dot(4, 6, 2, amber)
      box(3, 5, 2, 2, sun)
    } else if (id === 'guillotine') {
      for (const u of [-8, 7]) box(u, -9, 2, 19, plum)
      const y = -6 + Math.round(1 + v)
      for (let j = 0; j < 12; j++) {
        const h = 6 + Math.floor(j / 2)
        box(j - 5, y, 1, h, steel)
        box(j - 5, y + h - 3, 1, 3, cream)
      }
      box(-9, -10, 19, 3, purple)
      box(-3, -9, 7, 1, cream)
      box(-5, 9, 12, 1, plum)
    } else if (id === 'zenith') {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t * 0.35
        stroke(6 * Math.cos(a), 6 * Math.sin(a), 10 * Math.cos(a), 10 * Math.sin(a), sun)
      }
      dot(0, 0, 7, amber)
      dot(0, 0, 6, sun)
      dot(2, -1, 6, ink)
      stroke(0, 1, 4, -2, purple, 2)
    } else if (id === 'thorn') {
      for (let j = -2; j <= 2; j++) {
        const u = j * 4
        for (let i = 0; i < 8; i++) {
          const dx = Math.round(j * i * 0.15)
          box(u - dx - 1, 2 - i, 3, 1, i < 4 ? plum : purple)
        }
        dot(u + Math.sign(j) * 2, -6, j % 2 ? 1 : 2, j % 2 ? sun : purple)
      }
      box(-8, 2, 17, 4, plum)
      box(-8, 3, 17, 1, purple)
      box(-7, 6, 15, 1, cream)
      dot(0, 2, 3, ink)
      dot(0, 2, 2, sun)
      box(0, 1, 1, 1, cream)
    } else if (id === 'loan' || id === 'salvage') {
      if (id === 'loan')
        for (const side of [-1, 1])
          for (let i = 0; i < 7; i++)
            box(side * (10 - i * 0.4) - Math.floor(i / 2), i - 10, 1 + i, 1, i < 3 ? cream : purple)
      dot(0, 1, 8, amber)
      dot(0, 0, 8, sun)
      dot(0, 0, 6, amber)
      dot(0, 0, 5, sun)
      stroke(-4, -2, -2, 0, ink, 2)
      stroke(2, 0, 4, -2, ink, 2)
      box(-2, 3, 5, 1, amber)
      box(-4, -5, 4, 1, cream)
    } else if (id === 'tar') {
      box(-8, -4, 11, 5, steel)
      box(-10, -6, 4, 9, shade)
      box(-10, -6, 2, 9, purple)
      box(0, -4, 8, 5, steel)
      box(3, -1, 5, 4, shade)
      box(1, 2, 9, 2, purple)
      box(-5, -4, 9, 1, cream)
      box(4, 4, 3, 2, plum)
      dot(5, 7 + v, 1, purple)
      box(3, 10, 6, 1, plum)
    } else if (id === 'updraft') {
      for (let i = 0; i < 4; i++) {
        stroke(-9 + i * 2, -3 + i * 4, 9 - i, -9 + i * 4, teal, 3)
        stroke(-9 + i * 2, -3 + i * 4, 9 - i, -9 + i * 4, i === 0 ? cream : mint)
      }
      dot(-6, 4, 4, mint)
      dot(-6, 4, 2, teal)
    } else if (id === 'goldrush') {
      for (let i = 0; i < 6; i++) {
        const u = [-6, 1, 6, -2, 5, -7][i],
          w = [2, 6, -1, -3, -8, 8][i] + (i % 2 ? v : -v)
        dot(u, w, 3, amber)
        dot(u, w - 1, 2, sun)
        box(u - 1, w - 2, 1, 2, cream)
      }
    } else if (id === 'pinball') {
      for (const [u, z] of [
        [-7, -6],
        [7, -6],
        [0, 7],
      ]) {
        dot(u, z, 4, teal)
        dot(u, z - 1, 3, mint)
        dot(u, z - 1, 1, ink)
      }
      stroke(-9, 7, -3, -3, sun)
      stroke(-3, -3, 2, 2, sun)
      stroke(2, 2, 6, -1, sun)
      dot(-1, -2, 3, steel)
      dot(-2, -3, 2, cream)
    } else if (id === 'livewire') {
      for (const [u, z] of [
        [-6, -4],
        [-2, -6],
        [3, -5],
        [7, -4],
      ])
        dot(u, z, 4, z === -4 ? teal : mint)
      for (let i = 0; i < 6; i++) {
        box(-i, -3 + i, 6, 1, cream)
        box(2 - i, 3 + i, 6 - i, 1, sun)
      }
      box(-4, 9, 1, 1, amber)
    } else if (id === 'amber') {
      for (let j = 0; j <= 8; j++) {
        const w = Math.max(1, j - 1)
        for (const s of [1, -1]) {
          box(-w, j * s, 2 * w + 1, 1, teal)
          if (w > 1)
            box(1 - w, j * s, w * 2 - 1, 1, s < 0 && j > 5 ? ink : s > 0 && j < 6 ? ink : sun)
        }
      }
      for (const j of [-10, 9]) box(-8, j, 17, 2, cream)
      box(0, 1, 1, 6, sun)
    } else if (id === 'smelter') {
      for (const u of [-4, 4]) dot(u, -3, 5, plum)
      for (let j = 0; j < 10; j++) box(j - 9, j, 19 - j * 2, 1, j < 3 ? '#ff6360' : amber)
      for (const u of [-4, 4]) dot(u, -4, 4, '#ff6360')
      box(-6, -6, 3, 2, cream)
      dot(3, 4, 5, amber)
      dot(3, 3, 4, sun)
      box(2, 1, 2, 5, amber)
    }
  })
}

function display(c, offer, cy, hot, t) {
  const col = colors[offer.kind],
    cx = 80
  r(c, 22, cy + 33, 116, 4, ink)
  for (let i = 0; i < 3; i++) {
    const dx = i * 9
    r(c, 30 + dx, cy + 29 - i * 3, 100 - 2 * dx, 3, i === 1 ? shade : ink)
  }
  r(c, 50, cy + 24, 60, 1, hot ? col : steel)
  disk(c, cx, cy - 2, 29, ink)
  if (hot)
    for (let j = 0; j < 6; j++) {
      const u = cx + (j % 2 ? 1 : -1) * (32 + ((j * 13) % 20)),
        y = cy + ((j * 19 + Math.floor(t * 10)) % 48) - 28
      const d = Math.sin(j * 5 + t * 4) > 0.5 ? 2 : 0
      r(c, u - d, y, d * 2 + 1, 1, col)
      r(c, u, y - d, 1, d * 2 + 1, cream)
    }
  seal(c, offer.key, cx, cy - 3 + Math.round(Math.sin(t * 3) * 2), 2, t)
}
export function dispatchScreen(c, a) {
  const g = a.g,
    s = g.signal,
    t = a.opts.calm ? 0 : a.t
  world(c, g.scene, 0, t * 0.3, a.opts.calm)
  r(c, 0, 0, 512, 288, '#10143080')
  r(c, 148, 38, 364, 222, ink)
  const [title, prompt] = specialCalls[s.id]
  heading(c, title, 'Leg ' + g.level + ' clear   /   ' + prompt)
  const mixed = s.choices[0].kind !== s.choices[1].kind
  for (const [i, b] of s.choices.entries()) {
    const y = 48 + i * 86,
      hot = a.cursor === i,
      col = colors[b.kind]
    display(c, b, y + 37, hot, hot ? t : 0)
    r(c, 158, y, 342, 78, hot ? '#2b2d4c' : panel)
    if (hot) blade(c, 158, y, 342, 27, col)
    type(c, b.name, 171, y + 8, hot ? ink : cream)
    if (mixed) text(c, b.kind, 469, y + 10, hot ? ink : col, 1, 'right')
    // Keep prices, risks and changes to the world's rules visible
    // before the first click. Expand other secondary effects on focus.
    const price = b.kind === 'corrupted' || b.key === 'spur'
    const expanded = hot || price || b.kind === 'event'
    text(c, b.line, 171, y + (expanded ? 37 : 42), hot ? cream : '#d5d9ed')
    if (expanded)
      text(c, b.detail, 171, y + 54, price ? '#ff9b77' : hot ? mint : fog)
    bound(a, i, 0, y - 3, 500, 84)
  }
  const pass = a.cursor === 2
  if (pass) blade(c, 158, 222, 342, 26)
  type(c, 'Pass', 171, 230, pass ? ink : fog)
  if (pass) text(c, 'Keep things as they are', 232, 232, ink)
  bound(a, 2, 158, 218, 342, 36)
  footer(c, a, [
    ['vertical', 'Compare'],
    ['Enter', pass ? 'Pass' : s.choices[a.cursor].name],
  ])
}
