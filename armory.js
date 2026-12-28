import { ranges } from './selection-scenes.js'
import { mutations, starters as cargo } from './mutations.js'
import { rect as r, text, cream, mint, disk, line, ring } from './ink.js'
import { ink, sun, fog, panel, rule, bound, type, blade, action, backButton, badge } from './panels.js'
import {
  guns,
  unlocks,
  unlocked,
  mods,
  pups,
  starters,
  coreKeys,
  hasCore,
  coreGoals,
  training,
  rank,
  rules,
} from './catalog.js'
import { drawHero, drawWeapon, muzzlePose } from './actors.js'
import { signatureFlash } from './signature-fx.js'
import { finishId } from './looks.js'
import { freightItems } from './freight.js'
import { freightIcon } from './freight-art.js'
import { mutantArt } from './mutant-art.js'
import { cores, drawCore, coreHooks } from './cores.js'
import { drawPup } from './pup.js'
import { gunList } from './session.js'
import { difficulties } from './difficulty.js'
import { newcomer } from './onboarding.js'
import { at } from './view.js'
import { drawDeck } from './train.js'
import { world } from './world.js'

function lock(c, x, y, col, inside) {
  r(c, x + 1, y, 5, 2, col)
  r(c, x, y + 1, 7, 7, col)
  r(c, x + 2, y + 2, 3, 4, inside)
  r(c, x - 1, y + 5, 9, 6, col)
  r(c, x + 3, y + 7, 1, 2, inside)
}

function picker(c, a, core, pilot, title, t) {
  const rows = core ? coreKeys : gunList
  const step = core ? 40 : 30
  backButton(c, a)
  if (a.two) {
    r(c, 46, 11, 21, 14, pilot ? sun : mint)
    text(c, 'P' + (pilot + 1), 51, 15, ink)
  }
  type(c, title, a.two ? 75 : 46, 13)
  for (const [i, id] of rows.entries()) {
    const y = 41 + i * step,
      cy = y + Math.floor(step / 2)
    const open = core ? hasCore(a.prof, i) : unlocked(a.prof, id)
    const hot = i === a.cursor
    const col = hot ? ink : open ? cream : fog
    if (hot) blade(c, 11, y, 183, step - 3)
    c.globalAlpha = open || hot ? 1 : 0.55
    if (core) drawCore(c, id, 33, cy - 1, t)
    else at(c, id === 'twin' ? 34 : 24, cy - 1, 1, () =>
      drawWeapon(c, id, t, 0, false, finishId(a.opts.looks?.[pilot], 'weapon')))
    c.globalAlpha = 1
    type(c, (core ? cores : guns)[id][0], core ? 50 : 54, cy - 6, col)
    if (!open) lock(c, 164, cy - 6, col, hot ? sun : ink)
    else if (core && a.cores[pilot] === id) {
      // The first core is already installed for this pilot on Double shift.
      line(c, 163, cy, 166, cy + 3, hot ? ink : mint, 2)
      line(c, 166, cy + 3, 172, cy - 4, hot ? ink : mint, 2)
    } else if (pilot && (core ? a.cores[0] === id || a.seconds[0] === id : a.guns[0] === id))
      text(c, 'P1', 163, cy - 4, hot ? ink : mint)
    bound(a, i, 11, y, 183, step)
  }
}

// The previews use the same art as combat. All coordinates and timings are
// local to the illustration, with the first frame held in Calm mode.
function stage(c, scene, t, draw) {
  r(c, 0, 0, 512, 288, ink)
  c.save()
  c.beginPath()
  c.rect(194, 36, 318, 105)
  c.clip()
  c.save()
  c.translate(0, -47)
  world(c, scene, 62, t * 0.17, !t)
  c.translate(0, -64)
  drawDeck(c, 0, t, scene)
  c.restore()
  draw()
  c.restore()
  for (let y = 36; y < 141; y++) {
    const d = Math.floor((140 - y) / 5)
    r(c, 194, y, d, 1, ink)
    r(c, 194 + d, y, 4, 1, panel)
  }
}

function switcher(c, a, key, label, x, w) {
  action(c, a, key, label, x, 7, w, 23)
  turn(c, x + w - 12, 17, 1, a.hoverKey === key ? ink : sun)
}
function advance(c, a, label, disabled) {
  if (disabled) {
    lock(c, 322, 263, fog, ink)
    text(c, label, 338, 265, fog)
  } else {
    action(c, a, 'Enter', label, 197, 257, 306, 23, 'primary')
    turn(c, 488, 267, 1, ink)
  }
}
function turn(c, x, y, dir, col = sun) {
  for (let j = 0; j < 5; j++) r(c, x + j * dir, y - 4 + j, 1, 9 - j * 2, col)
}
function cycle(c, a, cy, y, h) {
  turn(c, 208, cy, -1, a.hoverKey === 'ArrowLeft' ? cream : sun)
  turn(c, 490, cy, 1, a.hoverKey === 'ArrowRight' ? cream : sun)
  bound(a, null, 197, y, 153, h, 'ArrowLeft')
  bound(a, null, 350, y, 153, h, 'ArrowRight')
}

function range(c, id, pilot, buddy, t, look) {
  const [, , cd, recoil, , pellets, speed, spread] = guns[id]
  const x = buddy ? 352 : 321,
    y = pilot ? 95 : 93,
    burst = id === 'swarm' ? 5 : cd < 0.3 ? 3 : 1,
    age = (t + 0.09) % (cd * burst + 1.55),
    shot = age - Math.min(burst - 1, Math.floor(age / cd)) * cd,
    strength = Math.max(0, 1 - shot / 0.16) * Math.min(1, recoil / 145)
  const angle = id === 'forge' ? -0.29 : -0.12
  const pose = { id: pilot, look, ground: true, vx: 0, gun: id, angle, fireAnim: strength }
  at(c, x, y, 4, () => {
    const flare = finishId(look, 'flash')
    if (flare && age < burst * cd && shot < 0.076) {
      pose.x = pose.y = 0
      const muzzle = muzzlePose(pose, t)
      signatureFlash(c, flare, pilot, muzzle.x, muzzle.y, muzzle.angle, shot / 0.076)
    }
    drawHero(c, pose, t)
  })
  const start = x + 76
  // One short burst, then enough breathing room to inspect the gun.
  for (let n = 0; n < burst; n++) {
    const u = age - n * cd
    if (u < 0 || u > 0.48) continue
    const dx = u * speed * 0.68
    const y0 = y + 9 + 74 * angle
    if (id === 'saw') {
      // Leave the full turning circle in view even with a companion.
      const z = start + Math.sin((u / 0.48) * Math.PI) * Math.min(90, 490 - start)
      disk(c, z, y0, 10, ink)
      for (let i = 0; i < 7; i++) {
        const b = (i * 2 * Math.PI) / 7 + t * 12
        line(c, z, y0, z + 11 * Math.cos(b), y0 + 11 * Math.sin(b), cream, 3)
      }
      disk(c, z, y0, 6, ink)
      disk(c, z, y0, 3, sun)
    } else if (id === 'maul') {
      if (u > 0.25) continue
      const radius = Math.min(19, Math.round((0.25 - u) * 240))
      const z = start + dx,
        cy = y0 - 3
      for (let i = 0; i < 3; i++) {
        const b = (i * 2 * Math.PI) / 3 + u * 13
        line(c, z, cy, z + radius * Math.cos(b), cy + radius * Math.sin(b), ink, 5)
        line(c, z + 1, cy + 1, z + radius * Math.cos(b), cy + radius * Math.sin(b), mint, 3)
      }
      disk(c, z, cy, Math.min(radius, 5), ink)
      disk(c, z, cy, Math.min(radius, 3), sun)
    } else if (id === 'forge') {
      const z = start + dx,
        cy = y0 + dx * angle + 195 * u * u
      disk(c, z, cy, 9, ink)
      disk(c, z, cy, 7, '#fc5b34')
      disk(c, z - 1, cy - 1, 5, sun)
      disk(c, z - 2, cy - 2, 3, cream)
    } else {
      for (let i = 0; i < pellets; i++) {
        const slope = angle + (i - (pellets - 1) / 2) * spread
        const cy = y0 + dx * slope + (id === 'swarm' ? Math.sin(n * 3 + u * 10) * 8 : 0)
        const trail = id === 'rail' ? 60 : id === 'scatter' ? 9 : 16
        const shotColor = id === 'rail' ? mint : id === 'twin' ? '#e495ff' : sun
        const head = start + dx,
          tail = Math.max(start, head - trail)
        line(c, tail, cy - (head - tail) * slope - 2, head, cy - 2, ink, 5)
        line(c, tail, cy - (head - tail) * slope - 1, head, cy - 1, shotColor, 3)
        r(c, head, cy - 1, 4, 3, cream)
        if (id === 'twin') {
          const rear = x - 62 - dx
          line(c, rear, y + 16 + dx * 0.12, rear + 12, y + 14 + dx * 0.12, ink, 5)
          line(c, rear, y + 17 + dx * 0.12, rear + 12, y + 15 + dx * 0.12, shotColor, 3)
        }
      }
    }
  }
  if (buddy) at(c, 244, 110, 2, () => drawPup(c, buddy, t, 1))
}

const styles = {
  rivet: 'Steady fire',
  scatter: 'Wide spread',
  rail: 'Piercing',
  saw: 'Returns',
  swarm: 'Homing',
  forge: 'Explosive',
  maul: 'Melee parry',
  twin: 'Front + rear',
}
const gunTips = {
  rivet: 'Light recoil makes it easy to stay on target.',
  scatter: 'Five pellets hit hard up close. Strong recoil.',
  rail: 'Line up enemies to hit them all at once.',
  saw: 'Catch enemies twice with the same blade.',
  swarm: 'Small rockets chase moving targets.',
  forge: 'Lob shots into groups of enemies.',
  maul: 'Get close to hit enemies and deflect shots.',
  twin: 'Keep running while you shoot pursuers.',
}
// A single pad joins P2 in co-op, even if P1 used it to browse the menu.
function combatKey(a, key, pad) {
  if (!a.padHints) return key
  return a.two ? key + ' or ' + pad : pad
}
const maxKick = Math.max(...Object.values(guns).map((row) => row[3]))
function gunInfo(c, a, id, ready, pilot, learning) {
  const s = a.prof
  const [, , cd, kick, power, count] = guns[id]
  type(c, styles[id], 206, 149)
  if (ready && learning) {
    const trigger = combatKey(a, pilot ? 'K' : 'F', 'RT')
    text(c, 'Hold ' + trigger + ' to fire', 494, 151, sun, 1, 'right')
  } else if (ready) {
    const n = s.mastery[id] || 0
    const next = training.find((x) => n < x)
    text(
      c,
      next ? 'Mastery  ' + n + '/' + next + ' legs' : 'Mastery  ' + n + ' legs',
      494,
      151,
      fog,
      1,
      'right',
    )
  } else {
    const [field, goal, task] = unlocks[id]
    text(c, task + '  ' + s[field] + '/' + goal, 494, 151, sun, 1, 'right')
  }
  if (learning) return text(c, gunTips[id], 206, 168, cream)
  const rounds = id === 'twin' ? 2 : count
  text(c, 'Base hit', 206, 170, fog)
  text(c, power + (rounds > 1 ? ' x' + rounds : ''), 260, 170, cream)
  text(c, 'Rate', 303, 170, fog)
  text(c, (1 / cd).toFixed(1) + '/s', 333, 170, cream)
  text(c, 'Recoil', 393, 170, fog)
  const fill = Math.round((kick / maxKick) * 59)
  for (let j = 0; j < 10; j++) {
    r(c, 435 + j * 6, 170, 5, 7, rule)
    r(c, 435 + j * 6, 170, Math.min(5, fill - j * 6), 7, sun)
  }
}
const companion = [
  'Companion off',
  'Fetches scrap and boosts',
  'Blocks a bullet every 3.6s',
  'Fires homing shots',
]
export function garage(c, a) {
  const s = a.prof,
    learning = newcomer(s),
    p = a.guns.length,
    id = gunList[a.cursor],
    ready = unlocked(s, id)
  const pool = starters(a, id),
    roll = a.roll % pool.length
  const k = p ? a.starter : pool[roll],
    t = a.opts.calm ? 0 : a.t
  const buddy = s.mail && a.opts.pup
  stage(c, ranges.arm[a.cursor], t, () => range(c, id, p, buddy, t, a.opts.looks?.[p]))
  picker(c, a, false, p, 'Choose a gun', t)
  switcher(c, a, 'KeyQ', a.totalLegs === 10 ? 'Express  10 legs' : 'Main Line  24 legs', 349, 154)
  if (s.mail) {
    const name = a.opts.pup
      ? pups[a.opts.pup] + ' / ' + ['', 'Fetch', 'Block', 'Homing'][a.opts.pup]
      : 'Buddy off'
    switcher(c, a, 'KeyX', name, 207, 136)
  }

  if (ready) bound(a, null, 218, 36, 294, 105, 'Enter')
  gunInfo(c, a, id, ready, p, learning)
  const cy = 210
  r(c, 197, cy - 24, 306, 48, panel)
  at(c, 230, cy, 1, () => badge(c, k, 0, 0, t))
  const builtIn = (id === 'swarm' && k === 'smart') || (id === 'twin' && k === 'mirror')
  const starter = learning
    ? a.two ? 'Team starter' : 'Starter upgrade'
    : a.two ? 'Shared starter' : 'Starter'
  text(
    c,
    p
      ? (learning ? 'Team starter chosen by P1' : 'Shared starter / P1')
      : starter + '  ' + (roll + 1) + '/' + pool.length,
    249,
    cy - 18,
    fog,
  )
  type(c, mods[k][0], 249, cy - 6, mint)
  text(c, builtIn ? 'Built in. Add 40% damage instead.' : mods[k][1], 249, cy + 11, cream)
  if (!p) cycle(c, a, cy - 2, cy - 24, 48)
  const tier = difficulties[a.difficulty]
  if (!learning || s.mail) {
    text(c, tier.name, 207, 243, sun)
    const finale = a.two && a.difficulty === 1 && a.totalLegs === 10
    const detail = finale ? 'No retry in the finale.' : buddy ? companion[a.opts.pup] : tier.lines[1]
    text(c, detail, 494, 243, fog, 1, 'right')
  } else text(c, tier.name, 207, 15, sun)
  advance(c, a, ready ? 'Equip ' + guns[id][0] : 'Locked', !ready)
}
const coreHands = [
  'Drop through a gap between volleys.',
  'Face the shot just before it hits.',
  'It keeps shooting while you move.',
  'Cross your own path to double back.',
  'Scrap a pack before calling them in.',
  'Fire into the crowd as it collapses.',
]

// The combat arc and vortex are several times taller than this window.
// Project them onto the stage so the whole sweep and orbit stay visible.
function slash(c, t) {
  const pink = '#ff8ba2'
  const point = (a) => [370 + 85 * Math.cos(a), 85 + 40 * Math.sin(a)]
  const sweep = 1.18 * Math.sin(t * 5)
  const [x, y] = point(sweep)
  line(c, 333, 104, x, y, pink, 5)
  line(c, 334, 105, x + 1, y + 1, cream, 2)
  let [px, py] = point(-Math.PI / 2)
  for (let i = 1; i <= 32; i++) {
    const angle = Math.PI * (i / 32 - 0.5)
    const [nx, ny] = point(angle)
    const width = 1 + Math.round((7 * Math.cos(angle)) / (1 + Math.abs(angle - sweep)))
    line(c, px, py, nx, ny, pink, width)
    line(c, px, py, nx, ny, cream, 2)
    px = nx
    py = ny
  }
  line(c, x - 4, y + 2, x + 8, y + 2, cream, 2)
  line(c, x + 2, y - 4, x + 2, y + 8, cream, 2)
}
function vortex(c, t) {
  const violet = '#cc94ff'
  const x = 440,
    y = 85
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 22; i++) {
      const q = i / 21,
        angle = (arm * 2 * Math.PI) / 3 + 3 * q - t * 3
      const radius = 23 + q * q * 21
      const size = i < 8 ? 4 : i < 14 ? 3 : 2
      r(
        c,
        x + radius * Math.cos(angle),
        y + radius * Math.sin(angle),
        size + 1,
        size,
        i < 8 ? cream : violet,
      )
    }
  }
  const size = Math.round(20 + Math.sin(t * 11) * 2)
  disk(c, x, y, size, ink)
  ring(c, x, y, size, violet, 2)
  line(c, x - 31, y + 7, x + 31, y - 7, cream, 2)
}

// Pose one local copy of the selected pilot to demonstrate the actual ability.
// Reuse core state initialization so double shifts show their shared cooldown.
function demo(c, a, id, pilot, second, t) {
  const flying = id === 'cr_wing'
  const p = {
    id: pilot,
    look: a.opts.looks?.[pilot],
    hp: 1,
    core: id,
    second: second ? a.cores[pilot] : null,
    gun: a.guns[pilot],
    vx: 0,
    ground: !flying,
    angle: -0.12,
    x: 0,
    y: 0,
  }
  const g = { players: [p], m: {}, clock: t * 0.67 }
  coreHooks.stage(g)
  const s = p.coreState
  s.life = 1
  let x = 324,
    y = 103
  if (flying) {
    x = 348
    y = 85 + Math.round(Math.sin(t * 3) * 3)
    const landing = Math.floor((120 - y) / 3)
    for (let i = 0; i < 3; i++) {
      const d = (i + t * 2.65 + 0.35) % 3
      if (d < 2) s.bombs.push({ x: -21 - d * 8, y: 3 + (d * d * (landing - 3)) / 4 })
      else if (d < 2.4) s.flares.push({ x: -37, y: landing + 2 })
    }
  } else if (id === 'cr_turret') {
    x = 305
    Object.assign(s, {
      x: 40,
      y: -1,
      aim: -0.26 + 0.16 * Math.sin(t * 3),
      recoil: 1 - ((t * 2.8) % 1),
    })
  } else if (id === 'cr_pack') {
    x = 333
    for (const [i, dx] of [-29, 27, 47].entries())
      s.helpers.push({ x: dx, y: -11 + 1.5 * Math.sin(i + t * 3) })
  } else if (id === 'cr_echo') {
    x = 406
    s.frame = Math.floor(t * 18)
    s.ghosts.push({ x: -39 + Math.sin(t * 2) * 5, y: -4 - 3 * Math.cos(t * 2), pose: p })
  } else if (id === 'cr_saber') {
    x = 310
    slash(c, t)
  } else if (id === 'cr_void') {
    x = 310
    vortex(c, t)
  }
  at(c, x, y, 3, () => {
    if (id === 'cr_echo') {
      const d = s.ghosts[0]
      c.save()
      c.translate(Math.round(d.x), Math.round(d.y))
      c.globalAlpha = 0.34
      drawHero(c, { ...p, flash: 1 }, g.clock)
      c.restore()
    }
    if (id !== 'cr_void') coreHooks.draw(c, g)
    drawHero(c, p, t)
  })
  return p.coreMax
}
function mutationSlot(c, a, pilot, t) {
  const m = a.mutations?.[pilot] || 'plain',
    freight = cargo[m]
  r(c, 197, 194, 306, 28, a.hoverKey === 'KeyQ' ? rule : panel)
  at(c, 218, 208, 0.88, () => mutantArt(c, m, 0, 0, t))
  text(c, freight ? mutations[m][0] : 'Choose a mutation', 240, 204, mint)
  if (freight) {
    freightIcon(c, freight, 390, 208)
    text(c, '+ ' + freightItems[freight][0], 403, 204, cream)
  } else text(c, 'Optional', 476, 204, fog, 1, 'right')
  turn(c, 488, 207, 1, a.hoverKey === 'KeyQ' ? cream : sun)
  bound(a, null, 197, 194, 306, 28, 'KeyQ')
}
export function engine(c, a) {
  const learning = newcomer(a.prof)
  const second = a.rule === 3 && a.seconds.length < a.cores.length
  const pilot = a.cores.length - (second ? 1 : 0)
  const i = a.cursor,
    id = coreKeys[i],
    ready = hasCore(a.prof, i)
  const t = a.opts.calm ? 0 : a.t

  let cooldown
  stage(c, ranges.core[i], t, () => {
    cooldown = demo(c, a, id, pilot, second, t)
  })
  picker(c, a, true, pilot, second ? 'Second core' : learning ? 'Core ability' : 'Choose a core', t)
  text(
    c,
    (a.totalLegs === 10 ? 'Express' : 'Main Line') + ' / ' + guns[a.guns[pilot]][0],
    207,
    15,
    fog,
  )
  text(c, difficulties[a.difficulty].name, 494, 15, sun, 1, 'right')
  const duplicate = second && a.cores[pilot] === id
  if (ready && !duplicate) bound(a, null, 218, 36, 294, 105, 'Enter')
  type(c, cores[id][0], 206, 149)
  const key = pilot ? 'J' : 'Q'
  if (learning) {
    if (ready) text(c, 'Press ' + combatKey(a, key, 'Y') + ' in combat', 494, 151, sun, 1, 'right')
  } else {
    const hint = (a.padHints ? 'Y' : key) + ' in combat   ' + cooldown + 's cooldown'
    text(c, hint, 494, 151, fog, 1, 'right')
  }
  const [stat, n, goal] = coreGoals[i]
  text(c, cores[id][1], 206, 167, cream)
  text(
    c,
    !ready
      ? goal + '  ' + a.prof[stat] + '/' + n
      : duplicate
        ? 'Choose a different core'
        : learning ? 'Recharges in ' + cooldown + 's.' : coreHands[i],
    206,
    179,
    ready && !duplicate ? fog : sun,
  )

  mutationSlot(c, a, pilot, t)
  const more = rank(a.prof) >= 3,
    canChange = more && !a.cores.length
  if (!learning || more) {
    const ruleInfo = rules[a.rule]
    text(
      c,
      more ? 'Rule / ' + ruleInfo[0] : 'Ride rules  /  ' + a.prof.xp + '/165 XP',
      canChange ? 350 : 206,
      229,
      canChange ? sun : fog,
      1,
      canChange ? 'center' : 'left',
    )
    text(
      c,
      more ? ruleInfo[2] : 'Reach Engineer to set special rules.',
      canChange ? 350 : 206,
      243,
      cream,
      1,
      canChange ? 'center' : 'left',
    )
    if (canChange) cycle(c, a, 239, 222, 33)
  }
  const launch = pilot === a.guns.length - 1 && (a.rule !== 3 || second)
  const label = !ready ? 'Locked' : duplicate ? 'In use' : launch ? 'Depart' :
    a.rule === 3 && !second ? 'Pick second core' : 'Next pilot'
  advance(c, a, label, !ready || duplicate)
}
