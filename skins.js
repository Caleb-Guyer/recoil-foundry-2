import { canvas, rect as r, text, cream, mint, gold } from './ink.js'
import { ink, panel, rule, fog, sun, type, bound, footer } from './panels.js'
import { poster } from './poster.js'
import { coverLook } from './title.js'
import { logo } from './logo.js'
import { drawHero, drawWeapon, muzzlePose, pilotHelmet } from './actors.js'
import { signatureFlash, signatureWake } from './signature-fx.js'
import { guns } from './catalog.js'
import { outfit, resolveLook, colors, channels, finishId } from './looks.js'
import { skinRows, skinItems, gridColumns, fittedIndex, unlocked, skinPreview, testGun } from './fitting.js'
import { skinIcon } from './skin-icons.js'

const seats = [mint, gold]
const weapons = Object.keys(guns)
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
}

function header(c, a, pilot) {
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 12; j++) r(c, 16 + i * 5 - Math.floor(j / 4), 12 + j, 3, 1, seats[pilot])
  const title = a.screen === 'skinGrid' ? a.fitting.category : 'Paint shop'
  type(c, title, 35, 13, cream)
  for (let i = 0; i < 2; i++) {
    const x = 166 + i * 38, key = 'pilot' + (i + 1)
    r(c, x, 8, 34, 20, i === pilot ? seats[i] : panel)
    type(c, 'P' + (i + 1), x + 17, 13, i === pilot ? ink : seats[i], 'center')
    if (a.hoverKey === key) r(c, x + 1, 28, 32, 1, cream)
    bound(a, null, x, 4, 36, 29, key)
  }
}

// The small pilot runs on the overhead rail. Use the real articulated sprite,
// including its feet, recoil pose, fluttering scarf and the permanent seat light.
function runner(c, pilot, look, gun, t) {
  const distance = Math.round(t * 88)
  c.save()
  c.translate(322, 34)
  c.scale(2, 2)
  drawHero(c, { id: pilot, look, ground: true, x: distance, vx: 88, gun, angle: -0.08 }, t)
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
function row(c, a, label, i, fit) {
  const hot = i === a.cursor
  const y = i === 0 ? 43 : 61 + (i - 1) * 15 + (i >= 8 ? 3 : 0) + (i >= 11 ? 3 : 0)
  const accent = seats[fit.pilot]
  if (label === 'Save') {
    r(c, 14, 240, 224, 17, hot ? sun : panel)
    r(c, 14, 240, 3, 17, hot ? cream : accent)
    text(c, 'Save', 21, 245, hot ? ink : cream)
    if (!a.padHints) text(c, 'Space', 229, 245, hot ? ink : fog, 1, 'right')
    bound(a, i, 14, 240, 224, 18)
    return
  }
  if (hot) {
    r(c, 14, y - 7, label === 'Outfit' || label === 'Title pilot' ? 77 : 224, 15, sun)
    r(c, 9, y - 7, 3, 15, sun)
  }
  text(c, label, 20, y - 3, hot ? ink : fog)
  const index = fittedIndex(fit, label)
  if (label === 'Outfit' || label === 'Title pilot') {
    bound(a, i, 14, y - 7, 79, 15)
    const pilots = label === 'Title pilot'
    const width = pilots ? 72 : 48
    for (let j = 0; j < (pilots ? 2 : 3); j++) {
      const x = 94 + j * width, key = 'pick:' + j
      const col = pilots ? seats[j] : accent
      const selected = index === j
      const h = pilots ? 13 : 18
      const top = y - Math.floor(h / 2)
      r(c, x, top, width - 3, h, selected ? col : panel)
      if (pilots) text(c, 'P' + (j + 1), x + 34, y - 3, selected ? ink : col, 1, 'center')
      else {
        text(c, 'ABC'[j], x + 7, y - 3, selected ? ink : cream)
        c.drawImage(thumbnail(fit.pilot, j, fit.rack.suits[fit.pilot][j]), x + 16, top)
      }
      if (hot && a.hoverKey === key) r(c, x, top + h - 1, width - 3, 1, cream)
      bound(a, i, x, top, width - 2, h, key)
    }
    return
  }
  const items = skinItems(label)
  const name = items[index]?.name ?? 'Custom'
  if (items.some(v => a.newRewards.includes(v.reward?.key))) {
    const x = 24 + label.length * 6
    r(c, x, y, 7, 1, hot ? ink : mint)
    r(c, x + 3, y - 3, 1, 7, hot ? ink : mint)
    r(c, x + 2, y - 1, 3, 3, hot ? ink : mint)
  }
  const dye = items[index]?.field
  if (['shell', 'visor', 'scarf'].includes(dye) && index) {
    const ramp = colors[index].ramp, x = 202 - name.length * 6
    r(c, x, y - 4, 9, 9, ramp[1])
    r(c, x, y - 4, 9, 7, ramp[3])
    r(c, x, y - 4, 9, 2, ramp[4])
  }
  text(c, name, 217, y - 3, hot ? ink : cream, 1, 'right')
  for (let j = 0; j < 4; j++) r(c, 230 - j, y - j, 1, 1 + 2 * j, hot ? ink : fog)
  bound(a, i, 14, y - 7, 224, 15)
}

function lock(c, x, y, ink, bg) {
  r(c, x + 1, y - 5, 5, 5, ink)
  r(c, x + 2, y - 4, 3, 3, bg)
  r(c, x, y - 1, 7, 5, ink)
  r(c, x + 3, y, 1, 2, bg)
}

// Cycle every finish on the selected set, even if the player hasn't
// unlocked that weapon yet. This never changes a loadout or a saved suit.
function displayGun(c, pilot, gun, t, weapon, flare, compact) {
  // Slow the shot down on the bench. Reduced motion holds the first
  // pose so even the muzzle can be inspected without a flashing light.
  const age = compact ? (t ? t % 1.4 : 1) : (t % 1.2) * 0.4
  const kick = Math.round(3 * Math.max(0, 1 - age / 0.19))
  const dual = gun === 'twin'
  const zoom = compact ? (dual ? 2 : 3) : (dual || gun === 'maul' || gun === 'saw' ? 3 : 4)
  c.save()
  if (compact) c.translate(dual ? 78 : 47, 182)
  else c.translate(dual ? 126 : 126 - zoom * 10, 167)
  c.scale(zoom, zoom)
  c.save()
  c.rotate(-kick * 0.034)
  drawWeapon(c, gun, t, kick, false, weapon)
  c.restore()
  if (age < 0.12) {
    const pose = { x: -1, y: -2, gun, fireAnim: kick / 3 }
    for (let i = 0; i < (dual ? 2 : 1); i++) {
      const { x, y, angle } = muzzlePose(pose, t, i)
      signatureFlash(c, flare, pilot, x, y, angle, age / 0.12, compact && !dual ? 1 : 0)
    }
  }
  c.restore()
}

// Use the same drawings as a live ride. Every finish is visible here
// from day one, even when the current gun is still locked in the armory.
function bench(c, a, look, gun, t) {
  const { pilot, weapon = 0, category } = a.fitting
  const trail = category === 'Kick trail', compact = category === 'Design'
  const y = compact ? 158 : 111
  r(c, 14, y, 224, 205 - y, panel)
  r(c, 14, y, 224, 1, a.hoverKey === 'KeyX' ? cream : rule)
  bound(a, null, 14, y, 224, 205 - y, 'KeyX')
  if (compact) {
    text(c, 'Gun ' + (weapon + 1) + '/' + weapons.length, 182, 170, fog, 1, 'center')
    text(c, guns[gun][0], 182, 184, cream, 1, 'center')
  } else {
    text(c, 'Gun ' + (weapon + 1) + '/' + weapons.length, 21, 118, fog)
    text(c, guns[gun][0], 230, 118, seats[pilot], 1, 'right')
  }
  if (!trail) {
    displayGun(c, pilot, gun, t, finishId(look, 'weapon'), finishId(look, 'flash'), compact)
    return
  }
  c.save()
  c.translate(166 + Math.round(11 * Math.sin(t * 4)), 166)
  c.scale(2, 2)
  for (let j = 10; j >= 0; j--) {
    const age = (j + t * 14 % 1) / 11
    c.globalAlpha = (1 - age) * 0.85
    signatureWake(c, finishId(look, 'trail'), pilot, -15 - age * 46, 0, age)
  }
  c.globalAlpha = 1
  drawHero(c, { id: pilot, look, gun, x: 0, vx: 248, ground: true, dash: 0.1 }, t)
  c.restore()
}

function tile(c, a, item, x, y, w, h, current, gun) {
  const fit = a.fitting, i = item.value
  const hot = a.cursor === i, has = unlocked(fit, item)
  const col = hot ? sun : current ? seats[fit.pilot] : rule
  const bg = hot ? '#483348' : has ? '#242943' : '#1b1e36'
  r(c, x, y, w, h, col)
  const inset = hot ? 2 : 1
  r(c, x + inset, y + inset, w - inset * 2, h - inset * 2, bg)
  const { look } = skinPreview(fit, fit.category, item)
  if (!has && !hot) c.globalAlpha = 0.78
  const compact = fit.category === 'Design'
  skinIcon(c, fit.category, i, x + w / 2 - (compact ? 2 : 0), y + h / 2, fit.pilot, look, gun)
  c.globalAlpha = 1
  if (!has) {
    r(c, x + w - 10, y + h - 12, 9, 11, ink)
    lock(c, x + w - 9, y + h - 6, hot ? sun : fog, ink)
  } else if (current) {
    const corner = seats[fit.pilot]
    r(c, x + w - 12, y + h - 10, 11, 9, ink)
    for (let j = 0; j < 3; j++) r(c, x + w - 11 + j, y + h - 6 + j, 2, 2, corner)
    for (let j = 0; j < 6; j++) r(c, x + w - 9 + j, y + h - 4 - j, 2, 2, corner)
  }
  if (fit.highlights.includes(item.reward?.key)) {
    r(c, x + 2, y + 2, 7, 7, ink)
    r(c, x + 3, y + 5, 5, 1, mint)
    r(c, x + 5, y + 3, 1, 5, mint)
  }
  bound(a, i, x, y, w, h)
}

function skinGrid(c, a, item, look, gun, t) {
  const fit = a.fitting, label = fit.category
  const items = skinItems(label), selected = fittedIndex(fit, label)
  const cols = gridColumns(label), rows = Math.ceil(items.length / cols)
  const width = 228 / cols, height = label === 'Design' ? 30 : channels[label] ? 36 : Math.floor(169 / rows)
  const count = items.filter(v => unlocked(fit, v)).length
  if (items.some(v => v.reward)) text(c, count + '/' + items.length, 158, 15, fog, 1, 'right')
  for (const v of items) {
    const x = Math.floor((v.value % cols) * width)
    const y = 37 + Math.floor(v.value / cols) * height
    const w = Math.floor((v.value % cols + 1) * width) - x
    tile(c, a, v, 14 + x, y, w - 4, height - 3, selected === v.value, gun)
  }
  if (testGun(label)) bench(c, a, look, gun, t)
  const has = unlocked(fit, item), reward = item.reward
  const fitted = selected === item.value
  const tag = !has ? 'Locked' : fitted ? 'Fitted' : fit.highlights.includes(reward?.key) ? 'New' : 'Owned'
  r(c, 14, 211, 224, 1, rule)
  type(c, item.name, 16, 217, cream)
  text(c, tag, 235, 219, has ? mint : sun, 1, 'right')
  if (reward) {
    const progress = !has && reward.target > 1 ? reward.progress(a.prof) + '/' + reward.target : ''
    const source = reward.source || (reward.part === 'hat' && reward.value >= 13 ? 'Mythic' : 'Challenge')
    text(c, reward.goal, 16, 234, has ? cream : sun)
    text(c, source, 16, 247, fog)
    if (progress) text(c, progress, 235, 247, mint, 1, 'right')
  } else {
    text(c, item.name === 'Match suit' ? 'Follows your helmet' : 'Available from the start', 16, 238, fog)
  }
  footer(c, a, [
    ['arrows', 'Browse'], ['KeyQ', 'Pilot'], ...(testGun(label) ? [['KeyX', 'Gun']] : []),
    ['KeyB', 'Title'], ['Escape', 'Back'], ['Enter', has ? 'Equip' : 'Locked', has ? sun : fog],
  ])
}

export function skins(c, a) {
  const fit = a.fitting, { rack, pilot, category } = fit
  const item = a.screen === 'skinGrid' && skinItems(category)[a.cursor]
  const t = a.opts.calm || a.reduceMotion ? 0 : a.t
  const { look, sky } = item ? skinPreview(fit, category, item) : { look: outfit(rack, pilot), sky: rack.sky }
  if (fit.preview) {
    const cover = item ? resolveLook(pilot, look, sky) : coverLook(rack)
    poster(c, t, 1, cover)
    logo(c, 25, 23, 1)
    type(c, item ? 'Back to ' + category : 'Back to skins', cover.featured ? 172 : 256, 258, cream, 'center')
    bound(a, null, 0, 0, 512, 288, 'Escape')
    return
  }
  c.save()
  c.translate(53, -28)
  poster(c, t, 0, resolveLook(pilot, look, sky), false)
  c.restore()
  const gun = item && testGun(category) ? weapons[fit.weapon || 0] : 'rivet'
  runner(c, pilot, look, gun, t)
  face ??= canvas(272, 260, plate)
  c.drawImage(face, 0, 0)
  header(c, a, pilot)
  if (item) return skinGrid(c, a, item, look, gun, t)
  for (const y of [160, 209]) r(c, 14, y, 224, 1, rule)
  skinRows.forEach((label, i) => row(c, a, label, i, fit))
  const label = skinRows[a.cursor]
  footer(c, a, [
    ['arrows', 'Change'], ['KeyQ', 'Pilot'], ['KeyX', 'Shuffle'], ['KeyR', 'Reset'],
    ['KeyB', 'Title'], ['Escape', 'Cancel'], ['Enter', skinItems(label) ? 'Open' : label === 'Save' ? 'Save' : 'Next'],
  ])
}
