import { canvas, rect as r, text, cream, mint, gold } from './ink.js'
import { ink, panel, rule, fog, sun, type, bound, footer } from './panels.js'
import { poster } from './poster.js'
import { coverLook } from './title.js'
import { logo } from './logo.js'
import { drawHero, pilotHelmet } from './actors.js'
import { outfit, resolveLook, colors, skies } from './looks.js'
import { parts, skinRows, designName } from './fitting.js'

const seats = [mint, gold]
let face
function plate(c) {
  for (let y = 0; y < 260; y++) {
    // The canyon starts at x=253 in this framing. Keep the panel over
    // that seam and leave a gap before the fluttering tips at x=264.
    const edge = 266 - Math.floor(y / 20)
    r(c, 0, y, edge, 1, ink)
    r(c, edge, y, 6, 1, '#090b18cd')
    r(c, edge - 1, y, 1, 1, rule)
  }
  for (const y of [36, 88, 203]) r(c, 16, y, 216, 1, rule)
}

function header(c, a, pilot) {
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 12; j++) r(c, 18 + i * 5 - Math.floor(j / 4), 12 + j, 3, 1, seats[pilot])
  type(c, 'Paint shop', 39, 13, cream)
  for (let i = 0; i < 2; i++) {
    const x = 154 + i * 41, key = 'pilot' + (i + 1)
    r(c, x, 8, 38, 20, i === pilot ? seats[i] : panel)
    type(c, 'P' + (i + 1), x + 19, 13, i === pilot ? ink : seats[i], 'center')
    if (a.hoverKey === key) r(c, x + 1, 28, 36, 1, cream)
    bound(a, null, x, 4, 40, 29, key)
  }
}

// The small pilot runs on the overhead rail. Use the real articulated sprite,
// including its feet, recoil pose, fluttering scarf and the permanent seat light.
function runner(c, pilot, look, t) {
  const distance = Math.round(t * 88)
  c.save()
  c.translate(322, 34)
  c.scale(2, 2)
  drawHero(c, { id: pilot, look, ground: true, x: distance, vx: 88, gun: 'rivet', angle: -0.08 }, t)
  c.restore()
  r(c, 263, 54, 111, 7, ink)
  r(c, 263, 54, 109, 2, cream)
  r(c, 263, 56, 109, 1, seats[pilot])
  r(c, 263, 59, 108, 1, rule)
  for (let x = 270 - (distance * 2) % 28; x < 371; x += 28) {
    if (x < 263) continue
    r(c, x, 54, 2, 3, ink)
    r(c, x, 54, 1, 2, fog)
  }
  for (let i = 0; i < 6; i++) r(c, 265, 61 + i, 14 - 2 * i, 1, ink)
}

// Keep one thumbnail per slot. Reading all three suits through the moving
// pilot's sprite cache each frame would constantly rebuild its animation.
const previews = []
function thumbnail(pilot, slot, raw) {
  const index = pilot * 3 + slot
  const last = previews[index]
  if (!last || last.hat !== raw.hat || last.shell !== raw.shell ||
      last.visor !== raw.visor || last.scarf !== raw.scarf) {
    const image = canvas(26, 18, c => pilotHelmet(c, pilot, 13, 9, raw))
    previews[index] = { ...raw, image }
  }
  return previews[index].image
}
function tabs(c, a, i, y, labels, value, hot, pilots) {
  const w = 144 / labels.length
  labels.forEach((label, k) => {
    const x = 87 + w * k
    const key = 'pick:' + k
    const col = pilots && !hot ? seats[k] : cream
    r(c, x, y - 9, w - 3, 18, k === value ? col : hot ? ink : panel)
    const center = x + (pilots ? w / 2 - 2 : 10)
    text(c, label, center, y - 3, k === value ? ink : hot ? cream : fog, 1, 'center')
    if (!pilots) {
      const { pilot, rack } = a.fitting
      c.drawImage(thumbnail(pilot, k, rack.suits[pilot][k]), x + 16, y - 9)
    }
    if (hot && a.hoverKey === key) r(c, x, y + 9, w - 3, 1, ink)
    bound(a, i, x, y - 11, w, 22, key)
  })
}

function swatches(c, a, i, y, value, hot) {
  colors.forEach(({ ramp }, k) => {
    const x = 87 + k * 11, key = 'pick:' + k
    const selected = value === k
    if (selected || (hot && a.hoverKey === key)) {
      r(c, x - 1, y - 8, 11, 16, selected ? (hot ? ink : cream) : cream)
      r(c, x, y - 7, 9, 14, ink)
    }
    const pad = +selected
    r(c, x + pad, y - 5, 9 - pad * 2, 10, ramp?.[3] || ink)
    if (ramp) {
      r(c, x + pad, y - 5, 9 - pad * 2, 2, ramp[4])
      r(c, x + pad, y + 3, 9 - pad * 2, 2, ramp[1])
    } else {
      for (let j = 0; j < 7; j++) r(c, x + 7 - j, y - 4 + j, 1, 2, cream)
    }
    if (hot && selected) r(c, x + 3, y + 6, 3, 1, cream)
    bound(a, i, x - 1, y - 11, 11, 22, key)
  })
}

function choice(c, a, i, y, label, hot) {
  type(c, label, 157, y - 5, hot ? ink : cream, 'center')
  for (const dir of [-1, 1]) {
    const x = 157 + dir * 67, key = dir < 0 ? 'ArrowLeft' : 'ArrowRight'
    for (let k = 0; k < 4; k++)
      r(c, x - k * dir, y - k, 1, 1 + 2 * k, hot ? ink : fog)
    bound(a, i, dir < 0 ? 82 : 157, y - 11, 75, 22, key)
  }
}

function row(c, a, label, i, fit, look) {
  const { pilot, rack } = fit
  const y = 51 + i * 22 + (i >= 2 ? 5 : 0) + (i >= 7 ? 5 : 0)
  const hot = i === a.cursor
  if (hot) {
    r(c, 13, y - 10, 223, 21, sun)
    r(c, 13, y - 10, 223, 1, '#ffdd74')
    r(c, 13, y + 10, 223, 1, '#e78026')
    r(c, 8, y - 10, 3, 21, sun)
  }
  const [field, values] = parts[label] || []
  const paint = values === colors
  text(c, label, 19, y - (hot && paint ? 8 : 3), hot ? ink : fog)
  bound(a, i, 13, y - 11, 69, 22, 'ArrowRight')
  if (paint) {
    if (hot) text(c, colors[look[field]].name, 19, y + 1, '#78311c')
    swatches(c, a, i, y, look[field], hot)
  } else if (label === 'Outfit') tabs(c, a, i, y, ['A', 'B', 'C'], rack.slots[pilot], hot)
  else if (label === 'Title pilot') tabs(c, a, i, y, ['P1', 'P2'], rack.cover, hot, true)
  else {
    const name = label === 'Design' ? designName(look) :
      label === 'Scenery' ? skies[rack.sky] : values[look[field]]
    choice(c, a, i, y, name, hot)
  }
}

export function skins(c, a) {
  const fit = a.fitting, { rack, pilot } = fit
  const t = a.opts.calm || a.reduceMotion ? 0 : a.t
  if (fit.preview) {
    const cover = coverLook(rack)
    poster(c, t, 1, cover)
    logo(c, 25, 23, 1)
    type(c, 'Back to skins', cover.featured ? 172 : 256, 258, cream, 'center')
    bound(a, null, 0, 0, 512, 288, 'Escape')
    return
  }
  const look = outfit(rack, pilot)
  c.save()
  c.translate(53, -28)
  poster(c, t, 0, resolveLook(pilot, look, rack.sky), false)
  c.restore()
  runner(c, pilot, look, t)
  face ??= canvas(272, 260, plate)
  c.drawImage(face, 0, 0)
  header(c, a, pilot)
  skinRows.forEach((label, i) => row(c, a, label, i, fit, look))
  footer(c, a, [
    ['arrows', 'Change'], ['KeyQ', 'Pilot'], ['KeyX', 'Shuffle'], ['KeyR', 'Reset'],
    ['KeyB', 'Title'], ['Escape', 'Cancel'], ['Enter', 'Save'],
  ])
}
