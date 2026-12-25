import { rect as r, text, canvas, cream } from './ink.js'
import { jobs, rank, ranks, total, scenes } from './catalog.js'
import { choices } from './session.js'
import { rulesFor } from './difficulty.js'
import { logo } from './logo.js'
import { poster } from './poster.js'
import { invitation } from './departure.js'
import { ink, sun, fog, type, blade, keycap, rule } from './panels.js'

const symbols = {
  'New ride': '0000 0180 0180 0180 0180 3ffc 3ffc 3ffc 0180 0180 0180 0180',
  Continue: '0000 6020 7030 7838 7c3c 7e3e 7f3f 7e3e 7c3c 7838 7030 6020',
  'Ride solo': '07e0 1ff8 3ffc 3ffe 7c02 79fa 79fa 7c02 3ffe 1ffc 07f8 0ff0 1838',
  'Local co-op': '0000 1c38 3e7c 3e7c 3e7c 1c38 0000 3e7c 7f3e ff9f ff9f ff9f',
  Career: '1ff8 1ff8 ffff dffb dffb 5ffa 3ffc 0ff0 07e0 0180 0180 07e0 0ff0',
  Controls: '0000 1ff8 3ffc 77ef 63ff 63b7 77ff ffef ffff fc3f f81f 700e',
  Options: '0180 03c0 33cc 7ffe 3e7c 1c38 f81f f81f 1c38 3e7c 7ffe 33cc 03c0 0180',
}
const labels = new Map()
function option(c, item, y, hot) {
  const id = item + hot
  if (!labels.has(id))
    labels.set(
      id,
      canvas(150, 16, (b) => {
        const rows = symbols[item].split(' ')
        rows.forEach((v, j) => {
          for (let i = 0; i < 16; i++)
            if (parseInt(v, 16) & (32768 >> i)) r(b, i, j + 1, 1, 1, hot ? ink : fog)
        })
        type(b, item, 29, 2, hot ? ink : cream)
      }),
    )
  c.drawImage(labels.get(id), 36, y - 7)
}
function key(c, x, str, col) {
  keycap(c, str, x, 260, col)
}

function checkpointNote(c, g) {
  const legs = total(g)
  const next = g.chest
    ? 'Heirloom'
    : g.splices?.length
      ? 'P' + (g.splices[0].pilot + 1) + ' mutation'
      : g.signal
        ? 'Event'
        : g.prize
          ? 'Trophy'
          : g.mode === 'draft'
            ? 'Ticket'
            : g.siding?.name || scenes[g.scene] || 'Departure'
  const step = legs === 10 ? 5 : 2
  for (let i = 0; i < legs; i++) {
    const current = i + 1 === g.level,
      done = i + 1 < g.level || (current && g.mode === 'draft')
    r(
      c,
      28 + i * step,
      122 - Number(current),
      step - 1,
      current ? 6 : 4,
      current ? sun : done ? '#49f4cd' : rule,
    )
  }
  text(c, g.loop ? 'Loop ' + g.loop : rulesFor(g).name, 83, 121, sun)
  text(c, next, 215, 121, cream, 1, 'right')
}
function prompts(c, a, bind) {
  for (let j = 0; j < 4; j++) {
    r(c, 29 - j, 261 + j, j * 2 + 1, 1, fog)
    r(c, 29 - j, 271 - j, j * 2 + 1, 1, fog)
  }
  key(c, 40, a.padHints ? 'A' : 'ENTER', fog)
  text(c, a.padHints ? 'Select' : 'Go', a.padHints ? 60 : 84, 263, fog)
  if (a.screen === 'replace') {
    const pad = a.padHints
    key(c, 116, pad ? 'B' : 'ESC', fog)
    text(c, 'Back', pad ? 137 : 149, 263, cream)
    bind(a, null, 109, 253, 73, 27, 'Escape')
    return
  }
  key(c, 107, 'X', sun)
  text(c, 'Boss practice', 127, 263, a.hoverKey === 'KeyX' ? sun : cream)
  bind(a, null, 102, 255, 107, 25, 'KeyX')
}
function status(c, a) {
  const job = jobs[a.opts.rematch]
  if (a.offline || job || a.prof.xp) {
    const label = a.offline ? 'SAVES' : job ? 'Rematch' : ranks[rank(a.prof)][1]
    const value = a.offline ? 'UNAVAILABLE' : job ? job[0] : a.prof.xp + ' XP'
    if (!a.offline && !job) {
      const [xp] = ranks[rank(a.prof)],
        next = ranks[rank(a.prof) + 1]?.[0]
      const fill = next ? (a.prof.xp - xp) / (next - xp) : 1
      for (let j = 0; j < 10; j++)
        r(c, 439 + 6 * j, 277, 5, 2, j < Math.floor(fill * 10) ? sun : rule)
    }
    text(c, label, 497, 252, a.offline ? '#ff846c' : sun, 1, 'right')
    text(c, value, 497, 264, cream, 1, 'right')
  }
}

// Light the two cutouts in sequence on each downstroke. Keep all hit
// areas, labels and the checkpoint readout stationary.
function selection(c, a, y, width) {
  blade(c, 22, y - 12, width, 24)
  if (a.opts.calm || a.reduceMotion || a.menuPhase == null) return
  const beat = a.menuPhase
  const first = Math.max(0, 1 - beat * 3)
  const second = Math.max(0, 1 - Math.abs(beat - 0.17) * 4)
  c.save()
  const alpha = c.globalAlpha
  for (let j = 0; j < 24; j++) {
    const x = 22 + Math.floor((23 - j) / 4)
    const tail = x + width - 5
    c.globalAlpha = alpha * first
    r(c, tail - 10, y - 12 + j, 5, 1, cream)
    c.globalAlpha = alpha * second
    r(c, tail - 2, y - 12 + j, 2, 1, cream)
    c.globalAlpha = alpha * (1 - beat)
    r(c, x - 5 - Math.round(beat * 13), y - 12 + j, 2, 1, sun)
  }
  c.restore()
}

function menu(c, a, bind, reveal = 1) {
  const replace = a.screen === 'replace'
  if (replace) {
    text(c, 'Replace ride?', 27, 106, sun, 2, 'left', 1)
    text(c, 'A new ride will erase your', 27, 132, cream)
    text(c, rulesFor(a.check).name + ' checkpoint.', 27, 144, cream)
  }
  const rows = choices(a),
    dy = a.check ? 24 : 28
  for (const [i, item] of rows.entries()) {
    const slide = Math.min(1, Math.max(0, (reveal - i * 0.055) / 0.72))
    if (!slide) continue
    if (slide < 1) {
      c.save()
      c.globalAlpha = Math.min(1, slide * 2)
      c.translate(-Math.round(20 * (1 - slide) ** 3), 0)
    }
    const hot = a.cursor === i
    const util = i >= rows.length - 3
    const y = replace
      ? 180 + i * 30
      : (a.check ? (i ? 118 : 104) : 114) + dy * i + (util ? (a.check ? 4 : 7) : 0)
    const extra = item === 'Continue' ? 12 : 0
    if (hot) selection(c, a, y, 185 + extra)
    option(c, item, y, hot)
    if (item === 'Continue') {
      const g = a.check
      const stop = g.players.length + 'P ' + g.level + '/' + total(g)
      text(c, stop, 198, y - 3, hot ? ink : sun, 1, 'right')
      if (!replace) checkpointNote(c, g)
    }
    bind(a, i, 22, y - 12, 185 + extra, 24)
    if (slide < 1) c.restore()
  }
  if (reveal < 1) {
    c.save()
    c.globalAlpha = Math.max(0, (reveal - 0.66) / 0.34)
  }
  prompts(c, a, bind)
  status(c, a)
  if (reveal < 1) c.restore()
}

const inactive = () => {}
export function title(c, a, bind) {
  const intro = a.intro
  const t = a.opts.calm || intro?.calm || a.reduceMotion ? 0 : a.t
  if (!intro) {
    poster(c, t)
    logo(c, 25, 23, 0, t)
    menu(c, a, bind)
    return
  }
  const { frame, duration, calm } = intro
  const phase = Math.max(0, frame) / duration
  if (calm) {
    // Only a short dip to the menu background, with no camera motion.
    if (phase < 0.5) {
      poster(c, 0, 1)
      logo(c, 25, 23, 1)
      invitation(c, 0, -1)
    } else {
      poster(c, 0)
      logo(c, 25, 23)
      menu(c, a, inactive)
    }
    c.save()
    c.globalAlpha = 1 - Math.abs(1 - phase * 2)
    r(c, 0, 0, 512, 288, ink)
    c.restore()
    return
  }
  const wide = 1 - phase * phase * (3 - 2 * phase)
  poster(c, t, wide)
  logo(c, 25, 23, wide)
  if (frame < 10) invitation(c, t, frame)
  if (phase > 0.56) menu(c, a, inactive, (phase - 0.56) / 0.44)
}
