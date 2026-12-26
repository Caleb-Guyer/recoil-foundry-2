import { canvas, rect as r, text, cream, mint, gold } from './ink.js'
import { ink, panel, rule, fog, sun, type, bound, footer } from './panels.js'
import { poster } from './poster.js'
import { coverLook } from './title.js'
import { logo } from './logo.js'
import { drawHero, drawWeapon, muzzlePose, pilotHelmet } from './actors.js'
import { signatureFlash, signatureWake } from './signature-fx.js'
import { guns } from './catalog.js'
import { outfit, resolveLook, colors, skies, channels, finishes, finishId } from './looks.js'
import { collections, rewards, previewReward, canMix } from './cosmetics.js'
import { parts, skinRows, finishRows, designName } from './fitting.js'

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
    for (let j = 0; j < 12; j++) r(c, 18 + i * 5 - Math.floor(j / 4), 12 + j, 3, 1, seats[pilot])
  const title = a.screen === 'rewards' ? 'Rewards' : a.screen === 'finishes' ? 'Gun + FX' : 'Paint shop'
  type(c, title, 39, 13, cream)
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
    bound(a, i, x, y - 9, w, 19, key)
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
    bound(a, i, x - 1, y - 9, 11, 19, key)
  })
}

function choice(c, a, i, y, label, hot) {
  type(c, label, 157, y - 5, hot ? ink : cream, 'center')
  for (const dir of [-1, 1]) {
    const x = 157 + dir * 67, key = dir < 0 ? 'ArrowLeft' : 'ArrowRight'
    for (let k = 0; k < 4; k++)
      r(c, x - k * dir, y - k, 1, 1 + 2 * k, hot ? ink : fog)
    bound(a, i, dir < 0 ? 82 : 157, y - 9, 75, 19, key)
  }
}

function row(c, a, label, i, fit, look) {
  const { pilot, rack } = fit
  const y = 45 + i * 19 + (i >= 2 ? 3 : 0) + (i >= 8 ? 3 : 0)
  const hot = i === a.cursor
  if (label === 'Gun + FX' || label === 'Rewards') {
    const mix = label === 'Gun + FX'
    const x = mix ? 13 : 112, w = mix ? 95 : 124
    const n = a.newRewards.length
    r(c, x, 234, w, 22, hot ? sun : panel)
    r(c, x, 234, 3, 22, hot ? cream : mix ? sun : mint)
    type(c, label, x + 9, 240, hot ? ink : cream)
    if (mix) {
      if (!canMix(fit.owned)) lock(c, x + 81, 245, hot ? ink : fog, hot ? sun : panel)
      else for (let j = 0; j < 4; j++) r(c, x + 86 - j, 245 - j, 1, j * 2 + 1, hot ? ink : sun)
    } else {
      const tag = n ? n + ' new' : fit.owned.size + '/' + rewards.length
      text(c, tag, 230, 242, hot ? ink : n ? mint : fog, 1, 'right')
    }
    bound(a, i, x, 234, w, 22)
    return
  }
  if (hot) {
    r(c, 13, y - 9, 223, 19, sun)
    r(c, 13, y - 9, 223, 1, '#ffdd74')
    r(c, 13, y + 9, 223, 1, '#e78026')
    r(c, 8, y - 9, 3, 19, sun)
  }
  const [field, values] = parts[label] || []
  const paint = values === colors
  text(c, label, 19, y - (hot && paint ? 8 : 3), hot ? ink : fog)
  bound(a, i, 13, y - 9, 69, 19, 'ArrowRight')
  if (paint) {
    if (hot) text(c, colors[look[field]].name, 19, y + 1, '#78311c')
    swatches(c, a, i, y, look[field], hot)
  } else if (label === 'Outfit') tabs(c, a, i, y, ['A', 'B', 'C'], rack.slots[pilot], hot)
  else if (label === 'Title pilot') tabs(c, a, i, y, ['P1', 'P2'], rack.cover, hot, true)
  else {
    const empty = label === 'Accessory' && !collections[1].items.some(v => fit.owned.has(v.key))
    const name = label === 'Design' ? designName(look) : label === 'Scenery' ? skies[rack.sky]
      : empty ? 'Find gear' : values[look[field]]
    choice(c, a, i, y, name, hot)
  }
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

function armStand(c, a, hat, gun, t) {
  const { weapon = 0, pilot } = a.fitting
  r(c, 14, 153, 224, 57, panel)
  r(c, 14, 153, 224, 1, a.hoverKey === 'KeyX' ? cream : rule)
  displayGun(c, pilot, gun, t, hat, hat, true)
  text(c, 'Weapon ' + (weapon + 1) + '/' + weapons.length, 183, 169, fog, 1, 'center')
  type(c, guns[gun][0], 183, 183, cream, 'center')
  bound(a, null, 14, 153, 224, 57, 'KeyX')
}

function finishBench(c, a, look, gun, t) {
  const { pilot, rack, weapon = 0 } = a.fitting
  const color = seats[pilot]
  text(c, 'Slot ' + 'ABC'[rack.slots[pilot]], 146, 15, color, 1, 'right')
  r(c, 14, 33, 224, 1, rule)
  finishRows.forEach((label, i) => {
    const y = 48 + i * 25, hot = i === a.cursor
    if (hot) r(c, 14, y - 11, 224, 23, sun)
    text(c, label, 19, y - 3, hot ? ink : fog)
    bound(a, i, 14, y - 9, 68, 19, 'ArrowRight')
    choice(c, a, i, y, finishes[look[channels[label]]], hot)
  })
  r(c, 14, 116, 224, 139, panel)
  const hover = a.hoverKey === 'KeyX'
  r(c, 14, 116, 224, 1, hover ? cream : rule)
  text(c, 'Test gun ' + (weapon + 1) + '/' + weapons.length, 21, 122, hover ? cream : fog)
  text(c, guns[gun][0], 230, 122, color, 1, 'right')
  displayGun(c, pilot, gun, t, finishId(look, 'weapon'), finishId(look, 'flash'), false)
  bound(a, null, 14, 116, 224, 82, 'KeyX')

  // A separate strip keeps the wake visible behind the pilot rather
  // than the gun. Both previews use the same effects as a live ride.
  r(c, 14, 199, 224, 56, '#191932')
  r(c, 14, 198, 224, 1, rule)
  r(c, 14, 252, 224, 2, rule)
  for (let x = 22 - Math.round(t * 186) % 28; x < 232; x += 28)
    if (x > 14) r(c, x, 252, 4, 2, fog)
  const trail = finishId(look, 'trail')
  c.save()
  c.translate(160 + Math.round(11 * Math.sin(t * 4)), 234)
  c.scale(2, 2)
  for (let j = 10; j >= 0; j--) {
    const age = (j + t * 14 % 1) / 11
    c.globalAlpha = (1 - age) * 0.85
    signatureWake(c, trail, pilot, -15 - age * 46, 0, age)
  }
  c.globalAlpha = 1
  drawHero(c, { id: pilot, look, gun, x: 0, vx: 248, ground: true, dash: 0.1 }, t)
  c.restore()
  footer(c, a, [
    ['arrows', 'Change'], ['KeyQ', 'Pilot'], ['KeyX', 'Gun'], ['KeyR', 'Match'],
    ['KeyB', 'Title'], ['Escape', 'Cancel'], ['Enter', 'Apply'],
  ])
}

function rewardList(c, a, fit, item, sky, gun, t) {
  const { owned, tab, highlights } = fit
  for (const [i, group] of collections.entries()) {
    const x = 14 + i * 57, hot = i === tab
    const n = group.items.filter(v => owned.has(v.key)).length
    const fresh = group.items.some(v => a.newRewards.includes(v.key))
    if (hot) text(c, n + '/' + group.items.length, 142, 15, fog, 1, 'right')
    r(c, x, 36, 53, 17, hot ? mint : panel)
    text(c, group.name, x + 26, 41, hot ? ink : group.weapons ? sun : cream, 1, 'center')
    if (fresh || a.hoverKey === 'tab' + i) r(c, x, 53, 53, 2, fresh ? mint : sun)
    bound(a, null, x, 35, 56, 20, 'tab' + i)
  }
  const group = collections[tab], items = group.items
  const h = group.weapons ? 23 : Math.floor(157 / items.length)
  for (const [i, v] of items.entries()) {
    const hot = v === item, has = owned.has(v.key)
    const y = 57 + i * h + Math.floor(h / 2)
    const bg = hot ? sun : ink
    if (hot) r(c, 14, 57 + i * h, 224, h, sun)
    const color = hot ? ink : has ? cream : fog
    if (has) {
      for (let j = 0; j < 3; j++) r(c, 20 + j, y + j, 2, 2, hot ? ink : mint)
      for (let j = 0; j < 6; j++) r(c, 22 + j, y + 2 - j, 2, 2, hot ? ink : mint)
    } else lock(c, 21, y, color, bg)
    type(c, v.name, 38, y - 5, color)
    const current = v.part === 'sky' ? fit.rack.sky : outfit(fit.rack, fit.pilot)[v.part]
    const tag = current === v.value ? 'Fitted' : highlights.includes(v.key) ? 'New' : ''
    if (tag) text(c, tag, 228, y - 3, hot ? ink : mint, 1, 'right')
    bound(a, i, 14, 57 + i * h, 224, h)
  }
  const has = owned.has(item.key)
  if (group.weapons) armStand(c, a, item.value, gun, t)
  const source = item.source || (group.weapons ? '+ ' + skies[sky] + ' scene' : 'Challenge')
  let progress = ''
  if (item.target > 1 && !has) progress = ' ' + item.progress(a.prof) + '/' + item.target
  r(c, 14, 216, 224, 1, rule)
  text(c, source + progress, 18, 224, fog)
  text(c, has ? 'Unlocked' : 'Locked', 234, 224, has ? mint : sun, 1, 'right')
  text(c, item.goal, 18, 240, cream)
  footer(c, a, [
    ['arrows', 'Tab'], ['KeyQ', 'Pilot'], ...(group.weapons ? [['KeyX', 'Gun']] : []),
    ['KeyB', 'Preview'], ['Escape', 'Back'],
    ['Enter', has ? 'Try on' : 'Locked', has ? sun : fog],
  ])
}

export function skins(c, a) {
  const fit = a.fitting, { rack, pilot } = fit
  const mixing = a.screen === 'finishes'
  const item = a.screen === 'rewards' && collections[fit.tab].items[a.cursor]
  const t = a.opts.calm || a.reduceMotion ? 0 : a.t
  const { look, sky } = item ? previewReward(fit, item) : { look: outfit(rack, pilot), sky: rack.sky }
  if (fit.preview) {
    const cover = item || mixing ? resolveLook(pilot, look, sky) : coverLook(rack)
    poster(c, t, 1, cover)
    logo(c, 25, 23, 1)
    const back = item ? 'Back to rewards' : mixing ? 'Back to gun + FX' : 'Back to skins'
    type(c, back, cover.featured ? 172 : 256, 258, cream, 'center')
    bound(a, null, 0, 0, 512, 288, 'Escape')
    return
  }
  c.save()
  c.translate(53, -28)
  poster(c, t, 0, resolveLook(pilot, look, sky), false)
  c.restore()
  const gun = mixing || (item && collections[fit.tab].weapons) ? weapons[fit.weapon || 0] : 'rivet'
  runner(c, pilot, look, gun, t)
  face ??= canvas(272, 260, plate)
  c.drawImage(face, 0, 0)
  header(c, a, pilot)
  if (item) return rewardList(c, a, fit, item, sky, gun, t)
  if (mixing) return finishBench(c, a, look, gun, t)
  for (const y of [33, 74, 191]) r(c, 16, y, 216, 1, rule)
  skinRows.forEach((label, i) => row(c, a, label, i, fit, look))
  footer(c, a, [
    ['arrows', 'Change'], ['KeyQ', 'Pilot'], ['KeyX', 'Shuffle'], ['KeyR', 'Reset'],
    ['KeyB', 'Title'], ['Escape', 'Cancel'], ['Enter', ['Rewards', 'Gun + FX'].includes(skinRows[a.cursor]) ? 'Open' : 'Save'],
  ])
}
