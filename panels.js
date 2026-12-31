import { rect as r, text, dark, cream, mint, red, gold, disk } from './ink.js'
import { drawTrophy } from './trophies.js'
import { drawCore } from './cores.js'
import { drawWeapon } from './actors.js'
import { partIcon } from './icons.js'
import { ticketStock as mods } from './catalog.js'
import { at } from './ink.js'

export const ink = '#121327',
  sun = '#ffbd3e',
  fog = '#afb5d0',
  panel = '#1d2039',
  rule = '#343652'
export function bound(a, i, x, y, w, h, key = 'click') {
  a.bounds.push({ i, x, y, w, h, key })
}

// Narrow station lettering at 11 pixels. Variable widths keep the dash and I
// from looking like spaces. Decode each shape once for the whole interface.
const glyphs = {
  A: '3c7ec3c3c3c3ffffc3c3c3',
  C: '3f7fc0c0c0c0c0c0c07f3f',
  D: 'fcfec3c3c3c3c3c3c3fefc',
  E: 'ffffc0c0fcfcc0c0c0ffff',
  I: 'c0c0c0c0c0c0c0c0c0c0c0',
  L: 'c0c0c0c0c0c0c0c0c0ffff',
  N: 'c3e3e3f3f3dbcfcfc7c7c3',
  O: '3c7ec3c3c3c3c3c3c37e3c',
  W: 'c3c3c3c3c3c3dbdbdbff66',
  P: 'fcfec3c3c3fefcc0c0c0c0',
  R: 'fcfec3c3c3fefcdccfc7c3',
  S: '3f7fc0c07e3f030303fefc',
  T: 'ffff181818181818181818',
  U: 'c3c3c3c3c3c3c3c3c37e3c',
  B: 'fcfec3c3fefec3c3c3fefc',
  F: 'ffffc0c0fcfcc0c0c0c0c0',
  G: '3f7fc0c0c0cfcfc3c37f3f',
  H: 'c3c3c3c3ffffc3c3c3c3c3',
  J: '1f1f0303030303c3c37e3c',
  K: 'c3c6ccd8f0f0d8ccc6c3c3',
  M: 'c3e7e7ffdbdbc3c3c3c3c3',
  Q: '3c7ec3c3c3c3c3dbcf7e3b',
  V: 'c3c3c3c3c36666663c3c18',
  X: 'c3c366663c183c6666c3c3',
  Y: 'c3c3c366663c1818181818',
  Z: 'ffff03060c183060c0ffff',
  0: '3c7ec3c3c7dbe3c3c37e3c',
  1: '1838781818181818187e7e',
  2: '7cfe8303030e3860c0ffff',
  3: 'fcfe03031e1e030303fefc',
  4: '060e1e3666c6ffff060606',
  5: 'ffffc0c0fcfe030303fefc',
  6: '3f7ec0c0fcfec3c3c37e3c',
  7: 'ffff030306060c0c181818',
  8: '3c7ec3c37e7ec3c3c37e3c',
  9: '3c7ec3c3c37f3f03037e7c',
  '/': '030306060c18306060c0c0',
  '+': '00001818ffff1818000000',
  '!': 'c0c0c0c0c0c0c00000c0c0',
  '?': '7cfe03030e381800001818',
  '.': '000000000000000000c0c0',
  "'": 'c0c0800000000000000000',
  ':': '0000c0c000000000c0c000',
  '-': '0000000000f8f800000000',
}

function advance(ch) {
  if (ch === ' ') return 5
  if ("I!.:'".includes(ch)) return 5
  return ch === '-' ? 7 : 10
}
const dots = {}
for (const [ch, bits] of Object.entries(glyphs)) {
  const run = (dots[ch] = [])
  for (let y = 0; y < 11; y++) {
    const row = parseInt(bits.slice(y * 2, y * 2 + 2), 16)
    for (let x = 0; x < 8; x++) if (row & (128 >> x)) run.push(x, y)
  }
}
export function measure(s) {
  let w = 0
  for (const ch of String(s).toUpperCase()) w += advance(ch)
  return Math.max(0, w - 2)
}
export function type(c, str, x, y, color = cream, align = 'left') {
  const s = String(str).toUpperCase()
  if (align === 'center') x -= measure(s) / 2
  if (align === 'right') x -= measure(s)
  x = Math.round(x)
  y = Math.round(y)
  c.fillStyle = color
  for (const ch of s) {
    const run = dots[ch]
    if (run) for (let j = 0; j < run.length; j += 2) c.fillRect(x + run[j], y + run[j + 1], 1, 1)
    else if (ch !== ' ') text(c, ch, x + 2, y + 2, color)
    x += advance(ch)
  }
}
export function blade(c, x, y, w, h, col = sun) {
  const cut = Math.floor((h - 1) / 4)
  for (let j = 0; j < h; j++) {
    const left = x + Math.floor((h - 1 - j) / 4)
    const tail = left + w - cut
    const face = col === sun ? (j === 0 ? '#ffdf80' : j === h - 1 ? '#ee882f' : sun) : col
    r(c, left, y + j, w - cut - 13, 1, face)
    r(c, tail - 10, y + j, 5, 1, col)
    r(c, tail - 2, y + j, 2, 1, col)
  }
}
// Active tabs, primary actions and utility buttons share their hit boxes
// with their visible faces, including when the game is scaled up.
function face(c, a, key, i, x, y, w, h, style) {
  const contact = i == null ? a.hoverKey === key : a.cursor === i
  const hot = style === 'primary' || contact
  const color = hot ? sun : style === 'active' ? mint : style === 'quiet' ? '#282b46' : '#222540'
  r(c, x, y, w, h, color)
  r(c, x, y, w, 1, contact ? cream : hot ? '#ffdf80' : style === 'active' ? '#a1fff0' : '#414665')
  r(c, x, y + h - 2, w, 2, hot ? '#c97330' : style === 'active' ? '#228879' : '#0b0d1e')
  if (!a.intro) bound(a, i, x, y, w, h, key)
  return hot || style === 'active' ? ink : cream
}

export function action(c, a, key, label, x, y, w, h = 22, style = 'normal', i = null) {
  const col = face(c, a, key, i, x, y, w, h, style)
  text(c, label, x + Math.floor(w / 2), y + Math.floor((h - 8) / 2), col, 1, 'center')
}

export function feedbackButton(c, a, x, y, w, crew = false) {
  const col = face(c, a, 'feedback', null, x, y, w, 23, 'quiet')
  if (crew) {
    const tint = col === ink ? ink : mint
    keycap(c, a.padHints ? 'Y' : 'Q', x + 6, y + 4, col === ink ? cream : mint)
    text(c, a.showPair ? 'Results' : 'Feedback', x + 29, y + 7, col)
    if (a.showPair) backArrow(c, x + w - 14, y + 11, tint)
    else {
      for (const [i, j] of [[0, 0], [6, 0], [0, 6]]) {
        r(c, x + w - 19 + i, y + 6 + j, 5, 5, tint)
        r(c, x + w - 17 + i, y + 8 + j, 1, 1, col === ink ? sun : ink)
      }
      r(c, x + w - 13, y + 12, 2, 5, tint)
      r(c, x + w - 10, y + 15, 2, 2, tint)
    }
    return
  }
  const left = x + Math.floor((w - 60) / 2)
  text(c, 'Feedback', left, y + 7, col)
  // Arrow leaving the panel marks a link to another tab, not another stop.
  const arrow = col === ink ? ink : mint
  externalArrow(c, left + 52, y + 7, arrow)
}

function externalArrow(c, x, y, color) {
  r(c, x + 1, y, 7, 2, color)
  r(c, x + 6, y, 2, 7, color)
  for (let i = 0; i < 6; i++) r(c, x + i, y + 6 - i, 2, 2, color)
}

// Swap only the score column. Keep the rematch menu and its cursor live.
export function pairPanel(c, a, ticket) {
  type(c, 'Co-op feedback', 20, 48, cream)
  text(c, ticket.code, 229, 50, mint, 1, 'right')
  text(c, 'Both scan or choose below', 125, 69, fog, 1, 'center')
  const rows = ticket.rows
  const side = (rows.length + 8) * 3
  const x = Math.floor(125 - side / 2), y = 86
  // The four-module white border stays clear even while hovering.
  if (a.hoverKey === 'pairLink') r(c, x - 3, y - 3, side + 6, side + 6, mint)
  r(c, x, y, side, side, '#ffffff')
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows.length; i++)
      if (rows[j][i]) r(c, x + 12 + i * 3, y + 12 + j * 3, 3, 3, '#000000')
  bound(a, null, x, y, side, side, 'pairLink')
  for (let i = 0; i < 2; i++) {
    const key = i ? 'P2' : 'P1', left = i ? 129 : 20
    const col = face(c, a, key, null, left, 221, 100, 25, 'normal')
    const tint = col === ink ? ink : i ? '#ff9c3c' : '#53e3fc'
    text(c, key, left + 12, 229, tint)
    text(c, 'Form', left + 32, 229, col)
    externalArrow(c, left + 78, 229, tint)
  }
}

export function turnButton(c, a, key, dir, x, y, w = 23, h = 22) {
  const col = face(c, a, key, null, x, y, w, h)
  const cx = x + Math.floor(w / 2) + dir * 2, cy = y + Math.floor(h / 2) - 1
  const vertical = key === 'ArrowDown' || key === 'ArrowUp'
  for (let d = -4; d <= 4; d++) {
    if (vertical) r(c, cx - dir * 2 + d, cy + dir * (2 - Math.abs(d)) - 1, 1, 3, col)
    else r(c, cx - dir * Math.abs(d) - 1, cy + d, 3, 1, col)
  }
}

export function backArrow(c, x, y, col) {
  r(c, x - 6, y - 1, 14, 3, col)
  for (let i = 0; i < 6; i++) {
    r(c, x - 8 + i, y - i - 1, 3, 2, col)
    r(c, x - 8 + i, y + i, 3, 2, col)
  }
}

export function backButton(c, a, key = 'Escape', i = null) {
  const col = face(c, a, key, i, 12, 7, 25, 23)
  backArrow(c, 24, 17, col)
}

export function pauseButton(c, a) {
  const col = face(c, a, 'Escape', null, 12, 7, 25, 23)
  r(c, 19, 12, 4, 11, col)
  r(c, 26, 12, 4, 11, col)
}

export function heading(c, title, note = '', detail = '', a = null, control = backButton) {
  r(c, 0, 0, 512, 38, ink)
  r(c, 0, 37, 512, 1, rule)
  if (a) control(c, a)
  type(c, title, a ? 46 : 18, 13, cream)
  if (note) text(c, note, 494, detail ? 8 : 15, sun, 1, 'right')
  if (detail) text(c, detail, 494, 22, fog, 1, 'right')
}
// Keep the leg and its loop together when a long event description
// or gear notice occupies the rest of the header.
export function stopHeading(c, g, title, note, a = null) {
  const leg = 'Leg ' + g.level + ' clear'
  if (g.loop) heading(c, title, 'Loop ' + g.loop + '  /  ' + leg, note, a, pauseButton)
  else heading(c, title, leg + '   /   ' + note, '', a, pauseButton)
}
// Key faces and prompts share a baseline even on the shorter gamepad hints.
export function keycap(c, label, x, y, col, strong = false) {
  const w = label.length * 6 + 9
  r(c, x, y + 1, w, 13, '#090b18')
  r(c, x + 1, y + 2, w - 2, 12, col)
  r(c, x + 1, y + 12, w - 2, 2, '#12132766')
  r(c, x, y + 1, w, 10, col)
  r(c, x + 1, y, w - 2, 12, col)
  r(c, x + 2, y, w - 4, 1, '#fff5d44f')
  // Keep the two counters in W open at native resolution. Simply
  // thickening the five-pixel glyph turns the bottom into a solid bar.
  if (strong && label === 'W') {
    r(c, x + 3, y + 3, 2, 6, ink)
    r(c, x + 10, y + 3, 2, 6, ink)
    r(c, x + 7, y + 5, 1, 3, ink)
    for (const dx of [4, 8]) r(c, x + dx, y + 8, 3, 2, ink)
  } else if (strong && label.length === 1)
    text(c, label, x + 4, y + 3, ink, 1, 'left', 1)
  else text(c, label, x + 5, y + 3, ink)
  return w
}
// Enamel stamps give the six families a silhouette on the ticket and in the book.
const emblems = {
  venom: [
    '...####...',
    '...#ww#...',
    '...#mw#...',
    '...#mw#...',
    '..#m..w#..',
    '..#mmww#..',
    '.#mmwmmm#.',
    '#mm##m#mm#',
    '#mmmmmmmm#',
    '.########.',
  ],
  acrobat: [
    '..........',
    '##......##',
    '#w#....#w#',
    '#ww#..#ww#',
    '.#ww##ww#.',
    '.##wwww##.',
    '..#mmmm#..',
    '...#mm#...',
    '....##....',
    '..........',
  ],
  parry: [
    '....##....',
    '..##ww##..',
    '##mwwmmm##',
    '#mmwwmmmm#',
    '#mmwwmmmm#',
    '.##wwmmm#.',
    '..#wwmm#..',
    '...#ww#...',
    '....##....',
    '..........',
  ],
  debt: [
    '..######..',
    '.##wwww##.',
    '#wwwwwwww#',
    '#wmwwwmww#',
    '#wwwwwwww#',
    '#wwwwwwww#',
    '#wmwwwmww#',
    '#wwwwwwww#',
    '.##mmmm##.',
    '..######..',
  ],
  medic: [
    '...####...',
    '...#ww#...',
    '...#wm#...',
    '####wm####',
    '#wwwwwwww#',
    '#mmwwmmmm#',
    '####wm####',
    '...#wm#...',
    '...#mm#...',
    '...####...',
  ],
  weather: [
    '...####...',
    '..#wwww#..',
    '.#mwwww##.',
    '#mmwwmmww#',
    '#mmmmmmmm#',
    '.###ww###.',
    '...#w#....',
    '..#www#...',
    '...#w#....',
    '..#w#.....',
  ],
}
export function partText(g, k) {
  const all = (gun) => g?.players?.every((p) => p.gun === gun)
  if (k === 'return' && all('saw')) return 'Returning saws hit 65% harder.'
  if (k === 'return' && all('maul')) return 'Your swing hooks back for a second hit.'
  if ((k === 'smart' && all('swarm')) || (k === 'mirror' && all('twin')))
    return 'Built in. Add 40% gun damage instead.'
  return mods[k][1]
}
export function badge(c, k, x, y, t) {
  const [, , kind, fam] = mods[k]
  if (kind === 'trophy') return drawTrophy(c, k, x, y, t)
  if (kind === 'supply') return partIcon(c, {patchKit:'shell', strongbox:'cash', bountyBox:'big'}[k], x, y, t)
  if (!fam) return partIcon(c, k, x, y, t)
  if (kind === 'core') drawCore(c, k, x, y, t)
  if (kind === 'gun') at(c, x - (fam === 'twin' ? 0 : 9), y + 1, 1, () => drawWeapon(c, fam, t))
  if (kind === 'relic') {
    const paint = {
      '#': dark,
      w: cream,
      m: {
        medic: red,
        weather: '#62adfd',
        venom: '#8bd337',
        debt: '#ffa03c',
        parry: mint,
        acrobat: '#c193ff',
      }[fam],
    }
    for (const [j, line] of emblems[fam].entries())
      for (const [i, ch] of [...line].entries())
        if (paint[ch]) r(c, x - 10 + i * 2, y - 10 + j * 2, 2, 2, paint[ch])
  }
  if (mods[k][4]) {
    disk(c, x + 10, y + 8, 5, dark)
    text(c, '+', x + 8, y + 5, gold)
  }
}
