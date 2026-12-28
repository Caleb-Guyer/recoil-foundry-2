import { canvas, rect as r, text, cream, mint, gold } from './ink.js'
import { ink, panel, rule, fog, sun, type, bound } from './panels.js'
import { poster } from './poster.js'
import { coverLook } from './title.js'
import { logo } from './logo.js'
import { drawHero, drawWeapon, muzzlePose } from './actors.js'
import { signatureFlash, signatureWake } from './signature-fx.js'
import { guns } from './catalog.js'
import { outfit, resolveLook, channels, finishId } from './looks.js'
import { shopTiles, shopColumns, skinItems, gridColumns, fittedIndex, unlocked, skinPreview, testGun } from './fitting.js'
import { skinIcon, equippedIcon } from './skin-icons.js'

const seats = [mint, gold]
const weapons = Object.keys(guns)
let face
function plate(c) {
  for (let y = 0; y < 288; y++) {
    // The canyon starts at x=253 in this framing. Keep the panel over
    // that seam and leave a gap before the fluttering tips at x=264.
    const edge = Math.max(253, 266 - Math.floor(y / 20))
    r(c, 0, y, edge, 1, ink)
    r(c, edge, y, 6, 1, '#090b18cd')
    r(c, edge - 1, y, 1, 1, rule)
  }
}

// The two shop actions have their own captions. The expand icon
// sits on the portrait, where its caption only appears on hover.
function tool(c, a, key, x, y, w, h, label, glyph) {
  const hot = a.hoverKey === key
  r(c, x, y, w, h, hot ? sun : panel)
  r(c, x, y, w, 1, hot ? cream : rule)
  r(c, x, y + h - 2, w, 2, hot ? '#cd772c' : '#090b18')
  const col = hot ? ink : cream
  const inline = key === 'KeyX' || key === 'KeyR'
  const mid = x + (w >> 1)
  const center = inline ? mid - (label.length * 3 + 3) : mid
  glyph(c, center, y + (h >> 1) - 1, col, hot ? sun : panel)
  bound(a, null, x, y, w, h, key)
  if (inline) text(c, label, center + 14, y + 11, col)
  else if (hot && label) {
    const width = label.length * 6 + 14
    r(c, x - width, y + 6, width, 18, ink)
    text(c, label, x - width + 7, y + 11, cream)
  }
}

function backArrow(c, x, y, col) {
  r(c, x - 6, y - 1, 14, 3, col)
  for (let i = 0; i < 6; i++) {
    r(c, x - 8 + i, y - i - 1, 3, 2, col)
    r(c, x - 8 + i, y + i, 3, 2, col)
  }
}

function dice(c, x, y, col, bg) {
  r(c, x - 7, y - 6, 14, 13, col)
  r(c, x - 6, y - 7, 12, 15, col)
  for (const dx of [-5, 2]) for (const dy of [-5, 2]) r(c, x + dx, y + dy, 3, 3, bg)
  r(c, x - 1, y - 1, 3, 3, bg)
}

function resetArrow(c, x, y, col) {
  r(c, x - 3, y - 7, 7, 2, col)
  r(c, x - 3, y + 5, 7, 2, col)
  r(c, x + 5, y - 3, 2, 6, col)
  for (let i = 0; i < 3; i++) {
    r(c, x + 3 + i, y - 6 + i, 2, 2, col)
    r(c, x + 3 + i, y + 4 - i, 2, 2, col)
    r(c, x - 5 - i, y - 6 + i, 2, 2, col)
    r(c, x - 5 - i, y + 4 - i, 2, 2, col)
  }
  for (let i = 0; i < 7; i++) r(c, x - 9, y - 7 + i, 1 + i, 1, col)
}

function expand(c, x, y, col) {
  for (const dx of [-8, 7]) for (const dy of [-6, 5]) {
    r(c, x + dx, y + dy - (dy > 0 ? 3 : 0), 2, 5, col)
    r(c, x + dx - (dx > 0 ? 4 : 0), y + dy, 6, 2, col)
  }
}

function header(c, a, pilot) {
  tool(c, a, 'Escape', 12, 7, 25, 23, '', backArrow)
  type(c, a.screen === 'skinGrid' ? a.fitting.category : 'Paint shop', 43, 13, cream)
  for (let i = 0; i < 2; i++) {
    const x = 174 + i * 37, key = 'pilot' + (i + 1)
    r(c, x, 8, 33, 20, i === pilot ? seats[i] : panel)
    type(c, 'P' + (i + 1), x + 16, 13, i === pilot ? ink : seats[i], 'center')
    if (a.hoverKey === key) r(c, x + 1, 28, 31, 1, cream)
    bound(a, null, x, 5, 34, 26, key)
  }
}

// A light rim stays distinct even when P2's gold matches the focus color.
function focus(c, x, y, w, h) {
  r(c, x, y, w, 2, cream)
  r(c, x, y + h - 2, w, 2, cream)
  r(c, x, y + 2, 2, h - 4, cream)
  r(c, x + w - 2, y + 2, 2, h - 4, cream)
}

function slots(c, a, fit) {
  const hot = !a.cursor, selected = fit.rack.slots[fit.pilot]
  text(c, 'Outfit', 14, 43, hot ? cream : fog)
  bound(a, 0, 12, 36, 48, 21)
  for (let i = 0; i < 3; i++) {
    const x = 61 + i * 62, key = 'pick:' + i
    const active = i === selected
    const focused = a.hoverKey?.startsWith('pick:') ? a.hoverKey === key : active
    r(c, x, 36, 59, 20, active ? seats[fit.pilot] : panel)
    text(c, 'ABC'[i], x + 29, 43, active ? ink : cream, 1, 'center')
    if (hot && focused) focus(c, x, 36, 59, 20)
    bound(a, 0, x, 36, 59, 21, key)
  }
}

function shop(c, a, fit, gun) {
  const { rack, pilot } = fit
  slots(c, a, fit)
  for (const [i, label] of shopTiles.entries()) {
    const x = 12 + i % shopColumns * 79, y = 63 + Math.floor(i / shopColumns) * 45
    const hot = a.cursor === i + 1
    const seat = label === 'Title pilot' ? rack.cover : pilot
    const raw = outfit(rack, seat)
    r(c, x, y, 74, 41, hot ? sun : rule)
    const inset = hot ? 2 : 1
    r(c, x + inset, y + inset, 74 - inset * 2, 41 - inset * 2, hot ? '#3b2f3d' : panel)
    equippedIcon(c, label, x + 37, y + 15, seat, raw, rack.sky, gun)
    text(c, label, x + 37, y + 30, hot ? sun : cream, 1, 'center')
    if (skinItems(label)?.some(v => a.newRewards.includes(v.reward?.key))) {
      r(c, x + 63, y + 7, 7, 1, mint)
      r(c, x + 66, y + 4, 1, 7, mint)
      r(c, x + 65, y + 6, 3, 3, mint)
    }
    bound(a, i + 1, x, y, 74, 41)
  }
  const last = shopTiles.length + 1
  const hot = a.cursor === last
  r(c, 170, 247, 74, 31, hot ? sun : seats[pilot])
  r(c, 170, 247, 74, 2, '#ffffff55')
  r(c, 170, 275, 74, 3, '#080c3555')
  for (let i = 0; i < 5; i++) r(c, 177 + i, 261 + i, 3, 3, ink)
  for (let i = 0; i < 10; i++) r(c, 181 + i, 265 - i, 3, 3, ink)
  type(c, 'Save', 199, 256, ink)
  if (hot) focus(c, 170, 247, 74, 31)
  bound(a, last, 170, 247, 74, 31)
  tool(c, a, 'KeyX', 12, 247, 74, 31, 'Shuffle', dice)
  tool(c, a, 'KeyR', 91, 247, 74, 31, 'Reset', resetArrow)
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
  const counter = (weapon + 1) + '/' + weapons.length
  const x = compact ? 178 : 30, top = compact ? 170 : 118
  const active = a.hoverKey === 'KeyX' ? sun : fog
  text(c, counter, x, top, active, 1, 'center')
  for (let j = 0; j < 4; j++) {
    r(c, x + 15 + j, top + j, 2, 7 - 2 * j, active)
  }
  if (compact) text(c, guns[gun][0], 182, 184, cream, 1, 'center')
  else text(c, guns[gun][0], 230, 118, seats[pilot], 1, 'right')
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
  const col = hot ? (fit.pilot ? cream : sun) : current ? seats[fit.pilot] : rule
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
  if (items.some(v => v.reward)) text(c, count + '/' + items.length, 164, 15, fog, 1, 'right')
  for (const v of items) {
    const x = Math.floor((v.value % cols) * width)
    const y = 37 + Math.floor(v.value / cols) * height
    const w = Math.floor((v.value % cols + 1) * width) - x
    tile(c, a, v, 14 + x, y, w - 4, height - 3, selected === v.value, gun)
  }
  if (testGun(label)) bench(c, a, look, gun, t)
  const has = unlocked(fit, item), reward = item.reward
  const fitted = selected === item.value
  r(c, 14, 212, 224, 1, rule)
  type(c, item.name, 14, 224, cream)
  if (!has) {
    lock(c, 189, 229, sun, ink)
    text(c, 'Locked', 237, 226, sun, 1, 'right')
  } else {
    // Click the tile itself. A second equip button below the grid would
    // change its target as the pointer crossed other items on the way.
    const status = fitted ? 'Fitted' : fit.highlights.includes(reward?.key) ? 'New' : 'Owned'
    text(c, status, 237, 226, seats[fit.pilot], 1, 'right')
  }
  if (reward) {
    const progress = !has && reward.target > 1 ? reward.progress(a.prof) + '/' + reward.target : ''
    const source = reward.source || (reward.part === 'hat' && reward.value >= 13 ? 'Mythic' : 'Challenge')
    text(c, reward.goal, 14, 249, has ? cream : sun)
    text(c, source, 14, 266, fog)
    if (progress) text(c, progress, 237, 266, mint, 1, 'right')
  } else {
    text(c, item.name === 'Match suit' ? 'Follows your helmet' : 'Available from the start', 14, 249, fog)
  }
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
    r(c, 12, 7, 25, 23, panel)
    backArrow(c, 24, 17, cream)
    bound(a, null, 0, 0, 512, 288, 'Escape')
    return
  }
  c.save()
  c.translate(53, 0)
  poster(c, t, 0, resolveLook(pilot, look, sky), false)
  c.restore()
  const gun = weapons[fit.weapon || 0]
  runner(c, pilot, look, gun, t)
  face ??= canvas(272, 288, plate)
  c.drawImage(face, 0, 0)
  header(c, a, pilot)
  if (item) skinGrid(c, a, item, look, gun, t)
  else shop(c, a, fit, gun)
  tool(c, a, 'KeyB', 470, 247, 31, 31, 'Preview title', expand)
}
