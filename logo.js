import { canvas, rect } from './ink.js'

// Cut the two lines of type to the same width. Each row describes horizontal
// strokes in the unskewed letter, so the counters stay open after the slant.
const letters = {
  R: ['08', '09', '0a', '037a', '037a', '09', '08', '07', '0348', '0359', '036a', '036a'],
  E: ['0a', '0a', '0a', '03', '03', '09', '09', '03', '03', '0a', '0a', '0a'],
  C: ['2a', '1a', '0a', '03', '03', '03', '03', '03', '03', '0a', '1a', '2a'],
  O: ['28', '19', '0a', '037a', '037a', '037a', '037a', '037a', '037a', '0a', '19', '28'],
  I: ['0a', '0a', '0a', '0a', '0a', '0a', '0a', '0a', '0a', '0a', '0a', '0a'],
  L: ['03', '03', '03', '03', '03', '03', '03', '03', '03', '0a', '0a', '0a'],
  F: ['0a', '0a', '0a', '03', '03', '09', '09', '09', '03', '03', '03', '03'],
  U: ['037a', '037a', '037a', '037a', '037a', '037a', '037a', '037a', '037a', '0a', '19', '28'],
  N: ['037a', '047a', '057a', '057a', '067a', '0a', '0a', '034a', '035a', '035a', '036a', '037a'],
  D: ['07', '08', '09', '037a', '037a', '037a', '037a', '037a', '037a', '09', '08', '07'],
  Y: ['037a', '037a', '037a', '037a', '1469', '1559', '28', '37', '37', '37', '37', '37'],
}

function word(c, s, x, top, widths, height, face, base, edge) {
  for (const [i, ch] of [...s].entries()) {
    const rows = letters[ch],
      w = widths[i]
    for (let j = 0; j < height; j++) {
      const y = top + j,
        row = rows[Math.floor((j * rows.length) / height)]
      const left = x + Math.floor((55 - y) / 4)
      for (let k = 0; k < row.length; k += 2) {
        const unit = w / 10
        const start = Math.round(parseInt(row[k], 16) * unit)
        const width = Math.round(parseInt(row[k + 1], 16) * unit) - start
        rect(c, left + start - 1, y + 3, width, 1, base)
        rect(c, left + start, y, width, 1, j >= height - 3 ? edge : face)
      }
    }
    x += w + 3
  }
}

let sign, shadow, reflection
function glint(c, x, y, t) {
  const pass = (t % 5) - 1.1
  if (pass < 0 || pass >= 0.7) return
  reflection ??= canvas(220, 60, (b) => {
    b.drawImage(sign, 0, 0)
    b.globalCompositeOperation = 'source-in'
    rect(b, 0, 0, 220, 60, '#fffbe4')
  })
  // The reflection tracks the slant of the lettering. Clip it to the
  // original opaque pixels, including the red numeral.
  const u = x - 34 + Math.round(pass * 400)
  c.save()
  c.beginPath()
  for (const [left, w] of [
    [u, 13],
    [u + 18, 4],
  ]) {
    c.moveTo(left, y)
    c.lineTo(left + w, y)
    c.lineTo(left + w - 15, y + 60)
    c.lineTo(left - 15, y + 60)
    c.closePath()
  }
  c.clip()
  c.globalAlpha *= 0.45
  c.drawImage(reflection, x, y)
  c.restore()
}
export function logo(c, x, y, wide = 0, t = 0) {
  sign ??= canvas(220, 60, (b) => {
    word(b, 'RECOIL', 1, 0, [28, 25, 24, 28, 11, 24], 25, '#fff6da', '#874251', '#ffd69c')
    word(b, 'FOUNDRY', 1, 30, [18, 20, 20, 21, 20, 20, 18], 25, '#ffb637', '#9f363e', '#ff822a')
    // Give the numeral a continuous diagonal rather than scaling a small glyph.
    for (let y = 0; y < 55; y++) {
      const x = 162 + Math.floor((55 - y) / 4)
      function strip(start, end) {
        rect(b, x + start - 1, y + 3, end - start, 1, '#8f2541')
        rect(b, x + start, y, end - start, 1, y >= 52 ? '#ed2e37' : '#ff5034')
      }
      if (y < 10) strip(Math.max(0, 7 - y), Math.min(43, 36 + y))
      else {
        if (y < 17) strip(0, 14)
        if (y < 44)
          strip(
            Math.max(0, 29 - Math.max(0, y - 17) * 1.26),
            Math.max(14, 43 - Math.max(0, y - 23) * 1.52),
          )
        else strip(0, 43)
      }
    }
  })
  if (!wide) {
    c.drawImage(sign, x, y)
    glint(c, x, y, t)
    return
  }
  shadow ??= canvas(230, 72, (b) => {
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 6; j++)
        if (Math.abs(i) + Math.max(0, -j, j - 3) <= 4) b.drawImage(sign, 5 + i, 4 + j)
    b.globalCompositeOperation = 'source-in'
    rect(b, 0, 0, 230, 72, '#19142f')
  })
  // Leave daylight above the engine's highest puff of smoke. Round
  // both edges from the same origin so the rim follows the sign.
  const scale = 1 + wide * 0.31
  const height = 1 + wide * 0.21
  const left = Math.round(x + (256 - x - 110 * scale) * wide)
  const top = y - Math.round(7 * wide)
  c.save()
  c.globalAlpha = Math.min(1, wide * 3)
  c.drawImage(
    shadow,
    left - Math.round(5 * scale),
    top - Math.round(4 * height),
    Math.round(230 * scale),
    Math.round(72 * height),
  )
  c.restore()
  c.drawImage(sign, left, top, Math.round(220 * scale), Math.round(60 * height))
}
