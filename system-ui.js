import { mutations, carried, mutationRank, links as pairings, hasMutation } from './mutations.js'
import { mutantArt } from './mutant-art.js'
import { heirloomIcon } from './heirlooms.js'
import { evolutions, evolved } from './evolutions.js'
import { sidingHint } from './sidings.js'
import { receipt } from './cosmetics.js'
import { simpleRide } from './onboarding.js'
import { rect as r, cream, mint, text, disk, line } from './ink.js'
import { canLoop } from './run.js'
import { pace } from './pursuit.js'
import {
  ink,
  sun,
  fog,
  panel,
  rule,
  bound,
  type,
  blade,
  heading,
  footer,
  cap,
  keycap,
  badge,
  partText,
} from './panels.js'
import { choices, canRetryBoss, gunList, timeText, cargoIds, links } from './session.js'
import {
  allJobs as jobs,
  scenes,
  home,
  guns,
  unlocks,
  unlocked,
  rank,
  ranks,
  total,
  mods,
  fusions,
  contracts,
  midbosses,
  familyName,
} from './catalog.js'
import { addFoe } from './run.js'
import { drills, practiceBosses, practiceLevel, kitSize } from './practice.js'
import { phaseName } from './finale.js'
import { difficulties, highestUnlocked, rulesFor } from './difficulty.js'
import { at, machine, cog } from './view.js'
import { drawHero } from './actors.js'
import { pathFor } from './gun-paths.js'
import { drawCore, cores } from './cores.js'
import { drawBoss } from './boss.js'
import { drawLantern } from './lantern.js'
import { world } from './world.js'
import { drawDeck } from './train.js'

const coral = '#ff8867'
const time = (seconds) => timeText(seconds).replace('.', ':')
const titleTime = (a) => (a.opts.calm ? 0 : a.t)
const count = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's')

function menu(c, a, x, y, width, height) {
  for (const [i, row] of choices(a).entries()) {
    const active = i === a.cursor
    const top = y + i * height
    if (active) blade(c, x, top, width, height - 2)
    type(c, row, x + 14, top + Math.floor((height - 13) / 2), active ? ink : cream)
    bound(a, i, x, top, width, height)
  }
}

// Sloped ink at the edge of the scene separates moving scenery from the controls.
function rail(c, x, bottom) {
  for (let y = 38; y < bottom; y++) {
    const edge = x + Math.floor((bottom - y) / 5)
    r(c, 0, y, edge, 1, ink)
    r(c, edge, y, 4, 1, '#17132c88')
  }
}

function rival(c, id, level, t) {
  if (id === 'ghost') {
    at(c, 332, 107 + 3 * Math.sin(t * 2), 1, () =>
      drawLantern(c, { hp: 1, max: 1, face: -1, mode: 'idle', phase: 0 }, t),
    )
  } else if (id === 'boss') {
    at(c, 297, 167, 1, () =>
      drawBoss(
        c,
        {
          preview: true,
          health: 1,
          wind: 0,
          flash: 0,
          open: 0.15 + 0.14 * Math.sin(t * 3),
          speed: 1,
        },
        t,
      ),
    )
  } else {
    const pair = id === 'twins'
    const preview = {
      m: {},
      players: [{ hp: 1, x: 100, y: 124 }],
      foes: [],
      level,
      uid: 0,
      rng: 321,
    }
    for (let i = 0; i < (pair ? 2 : 1); i++) {
      const e = addFoe(preview, id, 256, 124, false, i)
      const zoom = id === 'marshal' || pair ? 2 : 1
      // Reserve room for the full swing of the arms, blades and tentacles.
      const y = id === 'kraken' ? 92 : id === 'digger' ? 113 : 104
      const move = (pair ? 2 : e.fly ? 4 : 0) * Math.sin(t * 2 + i * 3)
      at(c, pair ? 291 + i * 130 : 356, y + move, zoom, () => {
        c.translate(-256, -124)
        machine(c, preview, e, t)
      })
    }
  }
}

const rallyNotes = {
  4: 'Dodge for cover. Tap to help your partner.',
  6: 'Max on 3. Duck under the press.',
  7: 'Max on 3. Deck cover on the last strike.',
  12: 'Max on 3. Deck cover on the last two strikes.',
  18: 'Max on 3. Deck cover on the last three strikes.',
}

export function finals(c, a) {
  const id = practiceBosses[a.cursor],
    level = practiceLevel(id, a.practiceLeg)
  const scene = home[id],
    kit = drills[a.drill],
    t = titleTime(a)
  world(c, scene, t * 10, t, a.opts.calm)
  if (id === 'boss' || id === 'digger' || id === 'marshal') {
    c.save()
    const deck = id === 'marshal' ? 168 : id === 'boss' ? 167 : 156
    c.translate(0, deck - 244)
    drawDeck(c, t * 10, t, scene)
    c.restore()
  }
  rival(c, id, level, t)
  rail(c, 192, 260)
  heading(c, 'Boss practice', difficulties[highestUnlocked(a.prof)].name + '   /   No XP')
  if (level < 24) {
    const route = level === 4 || level === 7 ? 'Express' : 'Main Line'
    const w = cap(c, a, 'KeyR', 192, 12, sun)
    text(c, 'Leg ' + level + '  ' + route, 198 + w, 15, cream)
    bound(a, null, 184, 0, 146, 38, 'KeyR')
  } else text(c, 'Leg 24', 208, 15, fog)
  menu(c, a, 10, 46, 178, 23)
  r(c, 192, 171, 320, 89, panel)
  const tip = a.practiceDuo && level < 24 ? rallyNotes[level] : jobs[id][1]
  text(c, tip, 352, 177, cream, 1, 'center')
  r(c, 207, 189, 289, 1, rule)
  cap(c, a, 'KeyX', 208, 198)
  text(c, a.practiceDuo ? 'Local co-op' : 'Solo', 229, 201, mint)
  bound(a, null, 192, 190, 112, 27, 'KeyX')
  cap(c, a, 'KeyQ', 311, 198)
  const tag = a.drill === 3 ? (level >= 18 ? 'Max Rail' : 'Hot Rail') : ''
  text(
    c,
    'Kit ' + (a.drill + 1) + '/' + drills.length + '  ' + kitSize(kit, level) + ' parts',
    332,
    201,
    sun,
  )
  text(c, tag, 496, 201, sun, 1, 'right')
  bound(a, null, 304, 190, 208, 27, 'KeyQ')
  for (let i = 0; i < 2; i++) {
    const x = 226 + i * 145,
      active = i === 0 || a.practiceDuo,
      look = a.opts.looks?.[i]
    c.save()
    if (!active) c.globalAlpha = 0.65
    at(c, x, 234, 1, () =>
      drawHero(c, { id: i, look, gun: kit.guns[i], vx: 0, ground: true, angle: -0.22 }, t),
    )
    text(c, 'P' + (i + 1) + ' ' + guns[kit.guns[i]][0], x + 27, 224, cream)
    text(c, cores[kit.cores[i]][0], x + 27, 238, i ? sun : mint)
    c.restore()
  }
  bound(a, null, 192, 217, 320, 43, 'KeyQ')
  footer(c, a, [
    ['vertical', 'Boss'],
    ['arrows', 'Kit'],
    ['KeyB', a.practiceSlow ? 'Half speed' : 'Full speed'],
    ['Enter', 'Fight'],
    ['Escape', 'Back'],
  ])
}

// A little trackside radio on the options screen. Its meter follows the
// highlighted channel, including silence. It never touches the audio context.
function radio(c, t, level) {
  const metal = '#536688',
    edge = '#b6d6d2',
    orange = '#ef6437',
    rust = '#983949'
  const box = (x, y, w, h, color) => r(c, x, y, w, h, color)
  line(c, 27, 3, 36, -13, ink, 2)
  line(c, 27, 2, 36, -13, edge)
  disk(c, 36, -13, 1, ink)
  box(6, -6, 22, 6, ink)
  box(8, -4, 18, 4, '#5b3855')
  box(6, -6, 22, 1, edge)
  box(2, -1, 31, 22, ink)
  box(0, 1, 35, 18, ink)
  box(2, 1, 31, 17, rust)
  box(2, 1, 31, 15, orange)
  box(10, -2, 8, 2, ink)
  box(11, -2, 3, 1, sun)
  box(15, -2, 2, 1, metal)
  box(3, 1, 29, 1, sun)
  box(2, 4, 1, 11, sun)
  box(31, 3, 2, 13, rust)
  box(2, 18, 31, 1, metal)
  for (const x of [3, 31]) {
    box(x, 2, 1, 1, cream)
    box(x, 16, 1, 1, ink)
  }
  box(4, 21, 6, 2, ink)
  box(25, 21, 6, 2, ink)
  disk(c, 11, 9, 7, ink)
  disk(c, 11, 9, 6, metal)
  disk(c, 11, 9, 5, panel)
  box(9, 3, 4, 1, edge)
  box(6, 6, 1, 3, edge)
  box(12, 14, 2, 1, ink)
  disk(c, 11, 9, level && Math.sin(t * 12) > 0 ? 3 : 2, ink)
  disk(c, 11, 9, 1, metal)
  box(10, 8, 2, 1, edge)
  box(20, 3, 11, 6, ink)
  for (let j = 0; j < 4; j++) {
    const h = level
      ? Math.max(1, Math.round(((2.7 + 1.3 * Math.sin(t * 10 + 2 * j)) * level) / 10))
      : 1
    box(22 + j * 2, 8 - h, 1, h, level ? mint : rule)
  }
  for (const x of [22, 28]) {
    disk(c, x, 13, 2, ink)
    disk(c, x, 13, 1, metal)
    box(x, 12, 1, 1, cream)
  }
}
const help = [
  ['Music volume', 'Adjust the soundtrack.', 'Set to zero to mute music.'],
  ['Sound effects', 'Adjust gunfire, impacts', 'and menu sounds.'],
  ['Motion', 'Calm reduces scenery motion', 'and camera shake.'],
  ['Auto aim', 'Aim at enemies when firing', 'without manual aim.'],
  ['Combat contrast', 'Dim scenery and friendly trails.', 'Keep enemy shots bright.'],
  ['Stops', 'Quick fits routine upgrades.', 'Full lets you pick every time.'],
  ['Back', 'Your settings save locally.', 'Return to the previous screen.'],
]
export function options(c, a) {
  const t = titleTime(a),
    o = a.opts
  const level = a.cursor === 1 ? o.fx : o.music
  const v = [
    o.music * 10 + '%',
    o.fx * 10 + '%',
    o.calm ? 'Calm' : 'Full',
    o.assist ? 'On' : 'Off',
    o.contrast ? 'High' : 'Normal',
    o.fullStops ? 'Full' : 'Quick',
  ]
  world(c, 0, 0, t * 0.24, o.calm)
  if (o.contrast) r(c, 0, 0, 512, 260, '#0c0c28a1')
  c.save()
  c.translate(0, -87)
  drawDeck(c, 0, t, 0)
  c.restore()
  at(c, 344, 88, 3, () => radio(c, t, level))
  rail(c, 276, 260)
  heading(c, 'Options', a.offline ? 'Saves unavailable' : 'Local settings')
  const [title, one, two] = help[a.cursor]
  r(c, 276, 169, 236, 91, panel)
  type(c, title, 294, 185, sun)
  text(c, one, 294, 209, cream)
  text(c, two, 294, 224, cream)
  for (const [i, item] of choices(a).entries()) {
    const y = 47 + i * 27 + (i === 6 ? 12 : 0),
      active = a.cursor === i
    const col = active ? ink : cream
    if (active) blade(c, 11, y, 255, 24)
    type(c, item, 24, y + 6, col)
    if (i < 2) {
      const n = i ? o.fx : o.music
      for (let j = 0; j < 10; j++)
        r(c, 116 + 7 * j, y + 8, 5, 8, j < n ? (active ? ink : sun) : active ? '#d38d3b' : rule)
    }
    if (i < 6) {
      text(c, '<', 192, y + 8, active ? ink : fog)
      text(c, v[i], 219, y + 8, active ? ink : sun, 1, 'center')
      text(c, '>', 241, y + 8, active ? ink : fog)
      bound(a, i, 11, y, 175, 25)
      bound(a, i, 186, y, 22, 25, 'ArrowLeft')
      bound(a, i, 208, y, 23, 25)
      bound(a, i, 231, y, 35, 25, 'ArrowRight')
    } else bound(a, i, 11, y, 255, 25)
  }
  footer(c, a, [
    ['vertical', 'Option'],
    ['arrows', 'Change'],
    ['Enter', a.cursor === 6 ? 'Return' : 'Cycle'],
    ['Escape', 'Back'],
  ])
}

function note(c, msg, x, y, maxChars, color) {
  const words = msg.split(' ')
  let row = ''
  for (const word of words) {
    if (row.length + word.length + 1 > maxChars) {
      text(c, row, x, y, color)
      row = ''
      y += 12
    }
    row += row ? ' ' + word : word
  }
  text(c, row, x, y, color)
}

// The trip meter uses the actual number of stops on either line.
function trip(c, g, x, y, width = 120) {
  const n = total(g)
  const space = Math.floor(width / n)
  text(c, 'Leg ' + g.level + '/' + n, x, y, cream)
  for (let i = 1; i <= n; i++) {
    const u = x + 64 + space * (i - 1)
    const here = i === g.level && g.mode !== 'win'
    const h = here ? 9 : 4
    r(c, u, y + Math.floor((7 - h) / 2), space - 2, h, here ? sun : i <= g.level ? mint : rule)
  }
}

function pilotControls(c, a, p, y, solo) {
  // Combat bindings belong to each pilot. The last menu input can be from either seat.
  const pad = a.pilotPads?.[p.id] ?? (a.padHints && (solo || p.id === 1))
  const keys = pad
    ? ['Stick', 'A', 'RT', 'B', 'Y']
    : p.id
      ? ['< >', 'Up', 'K', 'L', 'J']
      : ['A/D', 'W', 'F', 'E', 'Q']
  if (solo) text(c, cores[p.core][1], 279, y + 30, cream)
  const top = y + (solo ? 47 : p.second ? 28 : 25)
  for (const [i, action] of ['Move', 'Jump', 'Fire', 'Kick', 'Core'].entries()) {
    const x = 294 + i * 47
    keycap(c, keys[i], x - 4 - keys[i].length * 3, top, fog)
    text(c, action, x, top + 17, cream, 1, 'center')
  }
}

function pilot(c, a, p, y, height, t, intro) {
  const set = carried(p),
    tint = p.id ? sun : mint,
    solo = a.g.players.length === 1
  const key = 'pilot' + (p.id + 1)
  const lit = a.hoverKey === key || (a.hoverKey === 'KeyQ' && !p.id)
  const center = y + Math.round(height / 2) + (solo ? 6 : 4)
  // Use the active biome behind each pilot, cut along the station sign edge.
  c.save()
  c.beginPath()
  c.rect(166, y, 106, height)
  c.clip()
  c.save()
  c.translate(0, center - 112)
  world(c, a.g.scene, a.g.cam || 0, 0, true)
  c.restore()
  c.translate(0, center + 20 - 244)
  drawDeck(c, a.g.cam || 0, 0, a.g.scene)
  c.restore()
  // Both sizes need room for 18 pixels of scarf and 25 of spinning flywheel.
  at(c, 208, center, 2, () =>
    drawHero(c, { id: p.id, look: p.look, gun: p.gun, evolution: p.evolution, vx: 0, ground: true, angle: -0.21 }, t),
  )
  for (let i = 0; i < height; i++) {
    const x = 271 - Math.floor(i / 5)
    r(c, x - 3, y + i, 3, 1, tint)
    r(c, x, y + i, 512 - x, 1, lit ? '#272c49' : panel)
  }
  r(c, 279, y + 8, 20, 13, tint)
  text(c, 'P' + (p.id + 1), 284, y + 11, ink)
  const path = pathFor(p)
  if (path) text(c, path.name, 306, y + 11, path.color)
  else type(c, guns[p.gun][0], 306, y + 9)
  text(c, cores[p.core][0], 494, y + (p.second ? 6 : 11), tint, 1, 'right')
  if (p.second) text(c, '+ ' + cores[p.second][0], 494, y + 18, tint, 1, 'right')
  bound(a, null, 166, y, 346, height, key)
  if (intro) {
    // Keep the starting mutation visible while the controls occupy the loadout row.
    if (set.includes(p.mutation)) at(c, 180, y + 13, 0.75, () => mutantArt(c, p.mutation, 0, 0))
    return pilotControls(c, a, p, y, solo)
  }
  if (solo || !set.length) text(c, cores[p.core][1], 273, y + 33, cream)
  const line = y + height - 17
  if (!set.length && solo) text(c, 'No mutations', 273, line - 3, fog)
  for (const [i, id] of set.entries()) {
    const x = 289 + i * 26
    at(c, x, line - 2, 0.75, () => mutantArt(c, id, 0, 0, 0))
    for (let j = 0; j < 3; j++)
      r(c, x - 7 + j * 5, line + 9, 4, 2, j < mutationRank(p, id) ? tint : '#535778')
  }
  if (set.length === 1) {
    const id = set[0]
    text(c, mutations[id][0] + '  /  Rank ' + mutationRank(p, id), 310, line - 4, tint)
  } else if (set.length > 1) {
    const n = mixCount(p)
    text(c, n + (n === 1 ? ' mix' : ' mixes'), 494, line - 4, tint, 1, 'right')
  }
}

const mixCount = (p) => pairings.filter(([x, y]) => hasMutation(p, x) && hasMutation(p, y)).length
const stackCount = (g) => cargoIds(g).reduce((n, id) => n + g.cargo[id], 0)
const fusionList = (g) => fusions.filter(([m, n]) => g.m[m] && g.m[n])
const upgradeCount = (g) => evolutions.filter((_, i) => evolved(g, i)).length

function loadout(c, a, t, intro) {
  const g = a.g,
    duo = g.players.length > 1,
    height = duo ? 55 : 86
  for (const p of g.players) pilot(c, a, p, 38 + (height + 3) * p.id, height, t, intro)
  const parts = Object.keys(g.m)
  const pairs = fusionList(g)
  let top = duo ? 154 : 127
  if (intro) {
    const exit = !g.arena && g.done >= g.total
    const goal = g.guardian
      ? 'Defeat ' + g.guardian.name + '.'
      : exit
        ? 'Reach the front of the train.'
        : jobs[g.job][1]
    text(c, 'Goal', 178, top + 8, mint)
    text(c, goal, 219, top + 8, cream)
    if (g.total && !exit && !g.guardian)
      text(c, g.done + '/' + g.total, 494, top + 8, mint, 1, 'right')
    top += 22
  }
  const bottom = g.practice ? 228 : 201
  const inset = intro ? 4 : 15
  const limit = 3 * Math.floor((bottom - top - inset) / 14)
  const lit = a.hoverKey === 'KeyB'
  if (lit) r(c, 166, top, 346, bottom - top, panel)
  if (!intro) {
    text(c, count(parts.length, 'part'), 178, top + 4, lit ? cream : sun)
    text(c, count(pairs.length, 'fusion'), 260, top + 4, pairs.length ? mint : fog)
    if (parts.length > limit) text(c, 'Last ' + limit, 494, top + 4, fog, 1, 'right')
  }
  if (!parts.length) {
    const next = intro ? 'Finish this job to pick an upgrade.' : 'Fit your first part after this job.'
    text(c, next, 178, top + (intro && duo ? 8 : 24), fog)
  } else if (parts.length === 1 && !(intro && duo)) {
    const y = top + (intro ? 25 : duo ? 30 : 43)
    at(c, 195, y, 1, () => badge(c, parts[0], 0, 0, t))
    text(c, mods[parts[0]][0], 217, y - 10, cream)
    text(c, partText(g, parts[0]), 217, y + 3, fog)
  } else
    parts.slice(-limit).forEach((v, i) => {
      const x = 182 + (i % 3) * 109,
        y = top + inset + 8 + Math.floor(i / 3) * 14
      at(c, x, y, 0.5, () => badge(c, v, 0, 0, t))
      const link = intro && g.fittedPair
      const linked = (link && (link.owned === v || link.id === v)) ||
        pairs.some(([l, h]) => l === v || h === v)
      text(c, mods[v][0], x + 12, y - 3, linked ? mint : cream)
    })
  bound(a, null, 166, top, 346, bottom - top, 'KeyB')
  if (g.practice) return
  const stacks = stackCount(g)
  const hot = a.hoverKey === 'freight'
  r(c, 166, 201, 346, 27, hot ? '#272c49' : panel)
  cap(c, a, 'KeyX', 178, 208, hot ? cream : sun)
  text(c, 'Freight', 199, 211, cream)
  if (intro) {
    if (stacks) text(c, count(stacks, 'stack'), 254, 211, mint)
    text(c, 'Score ' + g.score, 494, 211, cream, 1, 'right')
  } else {
    const linked = links(g)
    const upgrades = upgradeCount(g)
    text(c, count(stacks, 'stack'), 264, 211, stacks ? cream : fog)
    text(c, count(linked, 'link'), 352, 211, linked ? mint : fog)
    text(c, upgrades + ' evolved', 494, 211, upgrades ? sun : fog, 1, 'right')
  }
  bound(a, null, 166, 201, 346, 27, 'freight')
}

export function pauseMenu(c, a) {
  const g = a.g,
    intro = simpleRide(g),
    t = titleTime(a)
  r(c, 0, 0, 512, 288, ink)
  const title = g.practice ? (a.practiceSlow ? 'Practice / Half speed' : 'Practice') : 'Paused'
  const stop = g.guardian?.name || g.siding?.name || jobs[g.job][0]
  const difficulty = rulesFor(g).name
  if (g.loop && !g.practice) heading(c, title, difficulty + '  /  Loop ' + g.loop, stop)
  else heading(c, title, difficulty + '  /  ' + stop)
  if (!g.practice) trip(c, g, 101, 15)
  menu(c, a, 9, 43, 151, 25)
  r(c, 19, 174, 130, 1, rule)
  cog(c, 24, 191)
  text(c, g.scrap + ' scrap', 34, 188, sun)
  text(c, time(g.rideTicks ? g.rideTicks / 60 : g.time), 148, 188, cream, 1, 'right')
  const seed = String(g.origin?.seed ?? g.seed)
  text(c, (seed.length > 7 ? '#' : 'Seed ') + seed, 19, 207, fog)
  if (!g.practice) text(c, 'Danger ' + pace(g), 148, 207, pace(g) >= 6 ? coral : mint, 1, 'right')
  else text(c, 'Leg ' + g.level, 148, 207, sun, 1, 'right')
  bound(a, null, 9, 174, 151, 54, 'KeyR')
  loadout(c, a, t, intro)
  r(c, 0, 228, 512, 32, panel)
  r(c, 18, 228, 476, 1, rule)
  const cue = g.practice
    ? 'Practice does not affect XP or career progress.'
    : a.offline
      ? 'Saves unavailable'
      : a.cursor === 3
        ? 'Continue restarts this leg from the checkpoint.'
        : g.guardian
          ? g.guardian.name + ' / ' + g.guardian.hint
          : sidingHint(g)
            ? sidingHint(g)
            : g.contract
              ? (intro ? 'Optional / ' : 'Side job / ') + contracts[g.contract][0] + '  +9 scrap +10 XP'
              : jobs[g.job][1]
  const loot = g.heirlooms || []
  const start = 500 - 28 * loot.length
  const cueWidth = loot.length ? start - 94 - 18 - 6 : 476
  const color = a.offline && !g.practice ? coral : cream
  if (cue.length * 6 > cueWidth) note(c, cue, 18, 234, Math.floor(cueWidth / 6), color)
  else text(c, cue, 18, 240, color)
  if (loot.length) {
    text(
      c,
      (a.padHints ? 'Y' : 'Q') + '>X  Heirlooms',
      start - 9,
      240,
      a.hoverKey === 'heirlooms' ? cream : sun,
      1,
      'right',
    )
    for (const [i, id] of loot.entries()) heirloomIcon(c, id, start + 14 + i * 28, 244, t)
    bound(a, null, start - 94, 229, 594 - start, 31, 'heirlooms')
  }
  footer(c, a, [
    ['Enter', 'Select'],
    ...(!intro || g.heirlooms?.length || g.players.some((p) => pathFor(p) || carried(p).length)
      ? [['KeyQ', g.players.some(pathFor) ? 'Pilot build' : 'Mutations', mint]]
      : []),
    ['KeyB', 'Parts book'],
    ['KeyR', 'Journal'],
    ['Escape', 'Resume'],
  ])
}

// Hold large barrels, the rear pistol and spinning blades clear of the track.
function portraitAngle(gun, raised = false) {
  if (raised) return gun === 'twin' ? -0.12 : -1.1
  if (gun === 'maul' || gun === 'saw') return -0.23
  return gun === 'forge' ? -0.06 : 0.06
}

export function confirmQuit(c, a) {
  const g = a.g
  world(c, g.scene, g.cam, g.clock, true)
  drawDeck(c, g.cam, g.clock, g.scene)
  r(c, 0, 0, 512, 288, 'rgba(18,19,39,.38)')
  const { id, gun, look, evolution } = g.players[0]
  const angle = Math.PI - portraitAngle(gun)
  at(c, 396, 204, 4, () =>
    drawHero(c, { id, look, gun, evolution, vx: 0, ground: true, angle }, titleTime(a)),
  )
  rail(c, 272, 260)
  heading(c, 'Paused', scenes[g.scene] + '  /  ' + jobs[g.job][0])
  text(c, 'End this ride?', 23, 69, sun, 2, 'left', 1)
  text(c, 'This deletes the checkpoint for', 23, 101, cream)
  text(c, 'leg ' + g.level + ' of ' + total(g) + '. Career progress stays.', 23, 115, cream)
  menu(c, a, 10, 149, 210, 31)
  footer(c, a, [
    ['vertical', 'Choose'],
    ['Enter', 'Select'],
    ['Escape', 'Keep riding'],
  ])
}

function resultName(g, win) {
  if (g.practice) return win ? 'Drill cleared' : 'Try again'
  if (win && g.job === 'conductor') return 'Clocked out'
  if (win) return g.job === 'ghost' ? 'Dawn at last' : 'Train stopped'
  return g.finale?.phase === 3 ? 'Exit missed' : 'Derailed'
}

function score(c, g) {
  const value = String(g.score).padStart(7, '0')
  text(c, value, 20, 72, cream, value.length > 7 ? 2 : 3, 'left', 1)
  text(c, 'Score', 20, 54, fog)
  text(c, g.practice ? 'Drill time' : 'Ride time', 229, 54, fog, 1, 'right')
  type(c, time(g.practice ? g.clock : g.time), 229, 82, sun, 'right')
  r(c, 20, 105, 209, 1, rule)
  for (const [i, [title, v]] of [
    ['Kills', g.kills],
    ['Kicks', g.kicks],
    ['Best', 'X' + g.best],
  ].entries()) {
    const x = 20 + 75 * i
    text(c, title, x, 116, fog)
    type(c, String(v), x, 131, cream)
  }
  text(
    c,
    g.practice
      ? count(g.damageTaken || 0, 'heart') + ' lost'
      : '+' + g.xpGain + ' XP    ' + count(g.sideCount, 'side job'),
    20,
    156,
    sun,
  )
  const loot = g.heirlooms || []
  if (loot.length > 3) {
    text(c, 'X' + loot.length, 205, 156, cream, 1, 'right')
    at(c, 219, 159, 0.67, () => heirloomIcon(c, loot.at(-1), 0, 0))
  } else for (const [i, id] of loot.entries())
    at(c, 221 - (loot.length - i - 1) * 18, 159, 0.67, () => heirloomIcon(c, id, 0, 0))
  r(c, 20, 173, 209, 1, rule)
}

// A single move to try on the next attempt, based on the active phase.
function retryTip(g) {
  const s = g.finale
  if (g.conductor) return g.conductor.phase
    ? 'Move your kick away from the red stamp. Jump the low train.'
    : 'Stop firing on red. Kick the mint ticket to cash in your shots.'
  if (g.job === 'kiln') return 'Jump the orange wave. Kick the ingot after it turns mint.'
  if (g.job === 'kestrel') return 'Dodge the whole pass or kick a claw, feather or dive back.'
  if (g.guardian) {
    const h = g.guardian
    if (h.phrase?.signature) return h.phrase.tip
    if (h.phrase) return 'Stay inside the mint opening. Move with it until the flash ends.'
    if (h.braced || h.encore) return 'This attack cannot be interrupted. Dodge the marked area first.'
    return 'Wait for the mint flash, then kick the guardian to interrupt it.'
  }
  if (g.show?.act) return g.show.hint
  if (g.show?.hint) return g.show.hint + '. Release fire, then tap at the chime.'
  if (g.brake) return 'Touch the brake to release it. Fire down to lift yourself higher.'
  if (s?.phase === 3 && g.job === 'boss' && g.difficulty === 0)
    return 'Run to a green gap before the doors shut. Both pilots can use the same gap.'
  if (s?.backfire) return 'Wait for the kick prompt. Kick the engine while the lights are mint.'
  if (s?.heart) return g.job === 'ghost'
    ? 'Fire from the mint side of the car. Switch sides for the other star.'
    : 'Jump for the high coil and shoot from the deck for the low coil.'
  if (s?.hint) return s.hint
  if (g.job === 'baron') return 'Keep moving as the bombs fall. Fire up at the airship between passes.'
  if (g.job === 'twins') return 'Focus on one saw at a time. Jump over a low pass to keep firing.'
  return jobs[g.job][1]
}
function progress(c, a, win) {
  const g = a.g
  if (g.practice && g.guardian && win) {
    text(c, g.guardian.name, 20, 185, mint)
    text(c, 'Drill cleared', 20, 204, cream)
    return
  }
  if (!win && ((g.practice && g.guardian) || (canRetryBoss(a) && !g.unlock.length))) {
    const name = g.guardian?.name || g.show?.name || phaseName(g) || jobs[g.job][0]
    text(c, 'Try again   /   ' + name, 20, 185, mint)
    note(c, retryTip(g), 20, 204, 34, cream)
    return
  }
  if (g.practice) {
    const early = midbosses.includes(g.job)
    const stage = early
      ? win
        ? 'Drill cleared'
        : g.show?.name || g.scout?.lastSeen?.cue || 'Opening'
      : 'Phase ' + ((g.finale?.phase ?? 0) + 1) + '/4   ' + phaseName(g)
    const hint = early
      ? g.show?.hint || jobs[g.job][1]
      : win
        ? 'All clear'
        : g.finale?.hint || 'Stay on the move'
    text(c, stage, 20, 185, mint)
    note(c, hint, 20, 201, 35, cream)
    if (!win && g.finale?.phase === 3)
      text(c, g.finale.remaining.toFixed(1) + ' s to safety', 20, 239, sun)
  } else if (g.unlock.length) {
    text(c, 'Unlocked', 20, 185, mint)
    // A first clear can unlock all six remaining guns and three cores.
    const spacing = g.unlock.length > 8 ? 11 : 14
    g.unlock.forEach((id, i) =>
      text(c, familyName(id), 20 + (i % 2) * 110, 200 + Math.floor(i / 2) * spacing, cream),
    )
  } else {
    const id = gunList.find((k) => !unlocked(a.prof, k))
    if (id) {
      text(c, 'Next gun', 20, 185, mint)
      type(c, guns[id][0], 20, 201, cream)
      const [stat, target, label] = unlocks[id]
      text(c, label, 20, 223, fog)
      text(c, (a.prof[stat] || 0) + '/' + target, 229, 223, sun, 1, 'right')
      r(c, 20, 240, 209, 3, rule)
      r(c, 20, 240, 209 * Math.min(1, (a.prof[stat] || 0) / target), 3, sun)
    } else {
      const mixes = g.players.reduce((n, p) => n + mixCount(p), 0)
      text(c, 'Crew build', 20, 185, mint)
      text(c, count(Object.keys(g.m).length, 'part'), 20, 204, cream)
      text(c, count(stackCount(g), 'stack'), 229, 204, cream, 1, 'right')
      text(c, count(fusionList(g).length, 'fusion'), 20, 222, cream)
      text(c, upgradeCount(g) + ' evolved', 229, 222, cream, 1, 'right')
      text(c, mixes + (mixes === 1 ? ' mix' : ' mixes'), 20, 240, cream)
      text(c, count(g.heirlooms?.length || 0, 'heirloom'), 229, 240, cream, 1, 'right')
    }
  }
}

export function end(c, a) {
  const g = a.g,
    t = titleTime(a),
    win = g.mode === 'win'
  const scene = win && g.job === 'ghost' ? 10 : win ? 7 : g.scene
  world(c, scene, 0, t * 0.25, a.opts.calm)
  c.save()
  c.translate(0, -92)
  drawDeck(c, 0, t, scene)
  c.restore()
  const duo = g.players.length === 2
  const zoom = duo ? 2 : 3
  for (const p of g.players) {
    const x = duo ? 331 + p.id * 109 : 385
    at(c, x, 152 - zoom * 10, zoom, () =>
      drawHero(
        c,
        {
          id: p.id,
          look: p.look,
          gun: p.gun,
          evolution: p.evolution,
          vx: 0,
          ground: true,
          angle: portraitAngle(p.gun, win),
        },
        t,
      ),
    )
  }
  rail(c, 248, 260)
  r(c, 248, 165, 264, 95, panel)
  const where = g.practice ? 'Practice  /  ' + (g.guardian?.name || jobs[g.job][0]) : rulesFor(g).name
  const seed = 'Seed ' + (g.origin?.seed ?? g.seed)
  if (g.loop && !g.practice) heading(c, resultName(g, win), where + ' / Loop ' + g.loop, seed)
  else heading(c, resultName(g, win), where + ' / ' + seed)
  if (!g.practice) trip(c, g, 148, 15, 96)
  bound(a, null, 280, 0, 232, 38, 'KeyR')
  score(c, g)
  progress(c, a, win)
  const retry = canRetryBoss(a)
  const looping = canLoop(g), tight = retry || looping
  menu(c, a, 276, tight ? 169 : 174, 197, tight ? 22 : 26)
  if (looping) text(c, 'Keep build', 447, 197, a.cursor === 1 ? ink : mint, 1, 'right')
  if (looping && a.cursor === 1) {
    r(c, 281, 38, 231, 44, ink)
    text(c, a.offline ? 'Keep build / Save unavailable' : 'Win saved / Keep your build', 397, 47, mint, 1, 'center')
    text(c, 'More veterans and rival raids', 397, 63, cream, 1, 'center')
  } else if (retry) {
    // When the career panel is full, keep the move hint above the pilots.
    r(c, 281, 38, 231, g.unlock.length ? 55 : 20, ink)
    const label = g.difficulty === 1 ? 'Last attempt / Build saved' : 'Boss checkpoint / Build saved'
    text(c, a.offline ? 'Retry now / Save unavailable' : label, 397, 46, mint, 1, 'center')
    if (g.unlock.length) note(c, retryTip(g), 293, 58, 34, cream)
  } else if (win && !g.practice && g.clearedTier != null) {
    const next = difficulties[g.clearedTier + 1]
    r(c, 281, 38, 231, 44, ink)
    text(c, rulesFor(g).name + ' cleared', 397, 47, mint, 1, 'center')
    type(c, next ? next.name + ' unlocked' : 'All four cleared', 397, 61, sun, 'center')
  }
  if (!g.practice && a.lastFinal)
    footer(c, a, [
      ['Enter', 'Select'],
      ['KeyR', 'Journal'],
      ['KeyX', 'Practice this build / No XP'],
    ])
  else {
    r(c, 0, 260, 512, 28, ink)
    const width = cap(c, a, 'Enter', 18, 267, sun)
    text(c, 'Select', 24 + width, 270, cream)
    bound(a, null, 9, 260, 94, 28, 'Enter')
    const w = cap(c, a, 'KeyR', 124, 267)
    text(c, 'Journal', 130 + w, 270, cream)
    bound(a, null, 114, 260, 90, 28, 'KeyR')
    const note = g.practice
      ? 'Practice   /   No XP'
      : ranks[rank(a.prof)][1] +
        ' ' +
        a.prof.xp +
        ' XP  /  ' +
        (win
          ? rulesFor(g).name + ' cleared'
          : 'Parts tried ' + a.prof.parts.length + '/' + Object.keys(mods).length)
    const cosmetic = receipt(a, true)
    text(c, cosmetic ? 'Skins / ' + cosmetic : note, 495, 270, cosmetic ? mint : fog, 1, 'right')
  }
}
