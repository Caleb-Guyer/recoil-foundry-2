import { line, rect as r } from './ink.js'

// The near and far sides of a crown are painted on opposite sides of
// the helmet shell. The entire assembly moves with the pilot's glance.
const ink = '#121327'
const ivory = ['#29304c', '#495578', '#7693a9', '#b8cdcc', '#fff6d4', '#ffffff']
const brass = ['#45243d', '#852e2d', '#d6501b', '#ff921d', '#ffbb2c', '#fff4a6']
const gold = ['#583247', '#a84426', '#dc671d', '#ffb52b', '#fff09a', '#fffbea']
const cobalt = ['#131c51', '#1b3092', '#204ac4', '#367afc', '#69c9ff', '#bffaff']
const red = ['#5e203a', '#91223a', '#c82036', '#e53235', '#ff5733', '#ff9940']

export function costume(look) {
  const second = !!look?.id
  return {
    second,
    shell: look?.shell || (second ? brass : ivory),
    visor: look?.visor || (second ? gold : null),
    scarf: look?.scarf || (second ? cobalt : null),
    hat: look?.hat || 0,
    mark: look?.mark || 0,
  }
}

// Keep the two brass exhaust caps on P2 even with a painted shell.
// Seat them lower and further apart for the swept crest.
function chimney(p, x, y, shell) {
  const panel = (color, ...xy) => p(color, ...xy.map((n, i) => n + (i % 2 ? y : x)))
  panel(ink, 1, 5, 2, 1, 18, -2, 21, 0, 27, 32, 7, 36)
  panel(shell[1], 5, 8, 17, 6, 22, 29, 10, 31)
  panel(shell[3], 9, 8, 17, 6, 22, 28, 14, 29)
  panel(brass[3], 4, 5, 17, 2, 18, 9, 5, 12)
  panel(brass[5], 4, 5, 17, 2, 17, 5, 4, 8)
  panel(ink, 6, 12, 19, 9, 19, 12, 6, 15)
  panel(brass[4], 16, 12, 19, 12, 21, 22, 18, 20)
}

export function behindHelmet(p, { second, shell: s, scarf, hat }) {
  const trim = scarf || red
  if (second && hat >= 5) {
    chimney(p, 253, 119, s)
    chimney(p, 327, 114, s)
  } else if (second) {
    chimney(p, hat === 4 ? 254 : hat === 2 ? 276 : 266, hat === 4 ? 122 : 108, s)
    chimney(p, hat === 3 ? 299 : hat === 2 ? 307 : 320, hat === 4 ? 106 : 100, s)
  }
  if (hat === 1) {
    p(ink, 280, 139, 253, 105, 281, 110, 311, 132, 309, 143)
    p(s[3], 279, 131, 262, 110, 280, 114, 302, 131)
    p(trim[3], 275, 120, 264, 111, 279, 115, 297, 128)
    p(trim[5], 263, 110, 280, 113, 292, 123, 279, 116)
  } else if (hat === 2) {
    p(ink, 310, 129, 320, 112, 339, 96, 345, 96, 351, 125, 349, 144)
    p(s[3], 316, 127, 323, 114, 342, 100, 347, 124, 346, 137)
    p(s[5], 340, 102, 342, 100, 347, 124, 346, 137, 343, 125)
    p(trim[2], 324, 124, 339, 108, 342, 127)
    p(trim[4], 331, 122, 338, 111, 341, 126)
  }
}

// Twin goggle apertures. Reuse this exact contour as the highlight
// mask so the reflection skips the metal bridge between the lenses.
export function apertures(p, color) {
  p(color, 311, 169, 315, 165, 328, 162, 331, 164, 330, 176, 326, 179, 316, 181, 312, 178)
  p(color, 336, 163, 339, 159, 351, 156, 354, 158, 353, 169, 350, 172, 340, 175, 336, 173)
}

export function twinLenses(p, v) {
  p('#21366a', 300, 165, 316, 158, 348, 151, 356, 152, 354, 175, 344, 181, 314, 187, 304, 180)
  p('#457de5', 301, 165, 318, 158, 354, 151, 355, 153, 320, 161)
  p(ink, 307, 166, 313, 162, 351, 153, 357, 155, 356, 172, 352, 175, 315, 185, 307, 181)
  apertures(p, v[2])
  for (const [x, y] of [[312, 169], [337, 163]]) {
    p(v[3], x, y, x + 3, y - 4, x + 15, y - 6, x + 16, y + 4, x + 4, y + 8)
    p(v[4], x + 1, y, x + 3, y - 4, x + 15, y - 6, x + 16, y, x + 3, y + 4)
    p(v[5], x + 5, y - 4, x + 12, y - 5, x + 13, y - 2, x + 6, y)
  }
  p('#ff8025', 313, 190, 352, 181, 349, 186, 316, 194)
  for (let i = 0; i < 3; i++) {
    const x = 324 + i * 8, y = 189 - i * 2
    p(ink, x, y, x + 4, y - 1, x + 4, y + 7, x + 1, y + 7)
  }
}

export function crown(c, p, { hat, shell: s, scarf, visor }) {
  const trim = scarf || red
  if (hat === 1) {
    // Racing fins. Three rigid vanes share one pivot on the ear guard.
    p(ink, 281, 170, 254, 159, 240, 143, 251, 145, 235, 117, 263, 127, 295, 154, 290, 165)
    p(s[2], 278, 165, 255, 155, 249, 148, 270, 152)
    p(s[4], 281, 163, 262, 146, 243, 124, 262, 131, 290, 154)
    p(s[5], 245, 125, 261, 130, 278, 144, 261, 135)
    p(s[3], 264, 148, 251, 135, 264, 140, 287, 157, 281, 162)
    p(trim[4], 249, 131, 261, 136, 285, 155, 277, 152, 256, 139)
    p(s[1], 253, 142, 269, 150, 282, 165, 270, 159)
    p(trim[3], 250, 147, 265, 151, 268, 155, 255, 151)
    line(c, 286, 157, 282, 162, ink, 2)
  } else if (hat === 2) {
    // Near ear with a folded lip and an inset triangular panel.
    p(ink, 267, 158, 254, 111, 254, 100, 260, 99, 284, 111, 308, 134, 291, 147)
    p(s[3], 270, 153, 258, 109, 259, 103, 282, 115, 302, 134, 288, 143)
    p(s[4], 262, 105, 282, 115, 302, 134, 290, 137, 279, 119)
    p(s[5], 262, 105, 283, 115, 301, 133, 281, 118)
    p(s[1], 274, 146, 263, 113, 280, 121, 294, 135)
    p(trim[2], 275, 142, 267, 118, 279, 124, 290, 135)
    p(trim[4], 275, 142, 271, 127, 289, 135)
    line(c, 268, 153, 278, 148, s[2], 2)
  } else if (hat === 3) {
    // A leather band runs behind the brass lens cups.
    p(ink, 258, 154, 291, 137, 330, 123, 345, 130, 261, 169)
    p('#873f36', 261, 156, 298, 139, 309, 144, 262, 164)
    line(c, 263, 156, 296, 141, '#d17944', 2)
    p(ink, 277, 147, 284, 144, 290, 155, 282, 159)
    line(c, 281, 148, 284, 155, '#ffbe59', 2)
    const lens = visor || ['#174153', '#13565e', '#1cb6aa', '#43ffcf', '#aaffda', '#c4ffde']
    for (const [x, y] of [[337, 123], [311, 130]]) {
      const cup = (col, w, h) => p(col, x - w, y - h + 6, x - w + 5, y - h, x + w - 6, y - h - 2,
        x + w, y - h + 3, x + w + 1, y + h - 5, x + w - 4, y + h, x - w + 6, y + h + 2, x - w, y + h - 2)
      cup(ink, 16, 15)
      cup('#b55b38', 13, 12)
      cup(ink, 10, 9)
      cup(lens[1], 8, 7)
      line(c, x - 11, y - 11, x + 6, y - 14, '#ffce73', 2)
      line(c, x + 10, y - 11, x + 12, y - 4, '#fffad6', 2)
      line(c, x - 5, y - 4, x + 4, y - 6, lens[3], 3)
      line(c, x, y - 6, x + 3, y, lens[5], 2)
    }
  } else if (hat === 4) {
    p(ink, 286, 139, 267, 123, 245, 119, 253, 112, 267, 110, 250, 100, 271, 97,
      291, 102, 282, 94, 306, 96, 325, 105, 335, 119, 334, 130, 309, 130)
    p(trim[1], 287, 135, 270, 120, 254, 117, 279, 111, 263, 102, 277, 102, 301, 108,
      295, 99, 306, 100, 323, 109, 331, 120, 332, 127)
    p(trim[3], 283, 126, 271, 116, 287, 117, 268, 103, 305, 112, 301, 101, 325, 113, 332, 125)
    p(trim[4], 288, 122, 272, 104, 299, 114, 316, 113, 306, 102, 324, 111, 332, 125)
    p(trim[5], 296, 99, 306, 100, 324, 110, 331, 120, 315, 107)
    p(trim[5], 262, 102, 272, 100, 295, 109, 282, 107)
    p(ink, 284, 136, 309, 125, 331, 123, 337, 128, 322, 128, 289, 139)
    line(c, 297, 132, 308, 128, s[4], 2)
  }
}

// Enamel shoulder patches. Each two-pixel cell catches light at the top.
const emblems = [
  null,
  [0x01f0, 0x03e0, 0x03c0, 0x0780, 0x0ff8, 0x0ff0, 0x01e0, 0x03c0, 0x0380, 0x0700, 0x0400],
  [0x0040, 0x00e0, 0x00e0, 0x01f0, 0x1fff, 0x0ffe, 0x03f8, 0x03f8, 0x07fc, 0x071c, 0x0404],
  [0x01f0, 0x07fc, 0x0ffe, 0x0ffe, 0x08e2, 0x08e2, 0x0fbe, 0x07fc, 0x01f0, 0x0150, 0x0150],
  [0x0000, 0x071c, 0x0fbe, 0x0ffe, 0x0ffe, 0x0ffe, 0x07fc, 0x03f8, 0x01f0, 0x00e0, 0x0040],
  [0x0000, 0x0000, 0x0040, 0x1e4f, 0x0ffe, 0x03f8, 0x07bc, 0x03f8, 0x00e0, 0x0040, 0x0000],
]
export function patch(c, p, { shell, scarf, mark }) {
  const trim = scarf || red
  p(ink, 253, 267, 262, 252, 281, 250, 291, 260, 290, 276, 280, 285, 261, 285, 253, 279)
  p(shell[1], 255, 268, 263, 254, 280, 252, 289, 261, 288, 275, 279, 283, 262, 283, 255, 278)
  p(ink, 256, 269, 264, 256, 279, 254, 287, 261, 286, 274, 278, 281, 263, 281, 256, 277)
  line(c, 263, 254, 279, 252, shell[4])
  line(c, 281, 253, 287, 259, shell[3])
  const motif = emblems[mark]
  for (const [row, bits] of motif.entries())
    for (let i = 0; i < 13; i++) {
      const mask = 4096 >> i
      if (!(bits & mask)) continue
      const x = 259 + i * 2, y = 257 + row * 2
      r(c, x, y, 2, 2, trim[row < 5 ? 4 : 3])
      if (!(motif[row - 1] & mask)) r(c, x, y, 2, 1, trim[5])
    }
}
