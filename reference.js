import { evolutions, evolved } from './evolutions.js'
import { finishId } from './looks.js'
import { cream, mint, text, rect as r, disk } from './ink.js'
import { clearCount, difficulties } from './difficulty.js'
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
  action,
  turnButton,
  badge,
  partText,
} from './panels.js'
import {
  mods,
  allJobs as jobs,
  scheduledBoss,
  guns,
  scenes,
  ranks,
  rank,
  toward,
  fusions,
  training,
  specialties,
  familyName,
  regular,
  home,
  canHunt,
  midbosses,
  unlocks,
  unlocked,
  companions,
  pups,
  thresholds,
  total,
} from './catalog.js'
import {
  choices,
  groups,
  fusionList,
  fusionPart,
  gunList,
  timeText,
  cargoIds,
  links,
  pairsPerPage,
  cargoPages,
  hasFreightEntry,
} from './session.js'
import { freightItems, freightPairs } from './freight.js'
import { freightIcon } from './freight-art.js'
import { drawHero, drawWeapon } from './actors.js'
import { specialCalls } from './dispatches.js'
import { seal } from './dispatch-art.js'
import { stories } from './signals.js'
import { addFoe } from './run.js'
import { at, machine, watch, spotKey } from './view.js'
import { spotExample } from './move-sign.js'
import { seat } from './combat-ui.js'
import { world } from './world.js'
import { drawDeck } from './train.js'

const clock = (a) => (a.opts.calm ? 0 : a.t)
const sections = ['Ranks', 'Mastery', 'Stats', 'Machines', 'Bounties']
function compact(n) {
  if (n < 1e8) return String(n)
  for (const [unit, mark] of [
    [1e15, 'Q'],
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
  ])
    if (n >= unit) return Math.floor(n / unit) + mark
}

function careerTabs(c, a) {
  heading(c, 'Career', '', '', a)
  let x = 116
  for (const [i, label] of sections.entries()) {
    const width = label.length * 6 + 16
    action(c, a, 'tab:' + i, label, x, 7, width, 23, i === a.tab ? 'active' : 'normal')
    x += width + 3
  }
  action(c, a, 'KeyB', 'Parts book', 418, 7, 82, 23, 'quiet')
}

function split(c, left, top = 38) {
  r(c, 0, 38, left, 250, ink)
  r(c, left, top, 512 - left, 288 - top, panel)
}

// Keep long lists browsable by click alone without making the scroll
// controls part of the hovered list. A tap advances one visible row.
function listTurns(c, a, count) {
  if (count <= 10) return
  turnButton(c, a, 'ArrowUp', -1, 12, 256, 34, 22)
  text(c, (a.cursor + 1) + ' / ' + count, 89, 263, cream, 1, 'center')
  turnButton(c, a, 'ArrowDown', 1, 132, 256, 34, 22)
}

function track(c, x, y, w, n) {
  r(c, x, y, w, 3, rule)
  r(c, x, y, w * Math.min(1, n), 3, mint)
}

function pinRestriction(a) {
  if (a.g?.daily) return 'Daily Express / No pins'
  if (rank(a.prof) < 1) return 'Pin parts at ' + ranks[1][0] + ' XP'
  return a.g ? '' : 'Open during a ride to pin a part'
}

function fusionBoard(c, a) {
  const g = a.g,
    pairs = fusionList(g)
  const equipped = (id) => !!g?.m[id]
  const complete = ([u, v]) => equipped(u) && equipped(v)
  const ready = ([u, v]) => equipped(u) !== equipped(v)
  const count = pairs.filter(complete).length
  split(c, 178)
  heading(c, 'Fusions', '', '', a)
  text(c, g ? count + ' / ' + pairs.length + ' active' : 'All recipes', 196, 15, mint)
  action(c, a, 'KeyB', 'Close book', 418, 7, 82, 23, 'quiet')
  const origin = Math.max(0, Math.min(pairs.length - 10, a.cursor - 4))
  for (const [row, pair] of pairs.slice(origin, origin + 10).entries()) {
    const i = origin + row
    const [, , label] = pair
    const y = 46 + 19 * row,
      hot = a.cursor === i,
      status = complete(pair) ? mint : ready(pair) ? sun : fog
    if (hot) blade(c, 9, y, 161, 18)
    const col = hot ? ink : status
    for (let side = 0; side < 2; side++) {
      const fit = equipped(pair[side]),
        x = 19 + side * 8
      r(c, x, y + 6, 6, 6, col)
      if (!fit) r(c, x + 1, y + 7, 4, 4, hot ? sun : ink)
    }
    text(c, label, 43, y + 5, hot ? ink : complete(pair) ? mint : cream)
    if (g?.pin && pair.slice(0, 2).includes(g.pin)) text(c, '*', 143, y + 5, col)
    bound(a, i, 9, y, 161, 18, 'hover')
  }
  r(c, 172, 46, 2, 189, rule)
  r(c, 172, 46 + (189 * origin) / pairs.length, 2, 1890 / pairs.length, sun)
  const leftToFind = pairs.filter(ready).length
  text(
    c,
    g ? leftToFind + (leftToFind === 1 ? ' needs one part' : ' need one part') : 'Select a recipe',
    18,
    242,
    g ? sun : fog,
  )
  const pair = pairs[a.cursor],
    [left, right, name, note] = pair
  const id = fusionPart(a, pair)
  type(c, name, 196, 51)
  text(
    c,
    complete(pair) ? 'Active' : ready(pair) ? 'One away' : 'Recipe',
    494,
    53,
    complete(pair) ? mint : sun,
    1,
    'right',
  )
  text(c, note, 196, 71, cream)
  // The bars connect two fitted parts. Missing halves are left dark.
  for (const [i, k] of [left, right].entries()) {
    const x = 196 + i * 161,
      cx = x + 68,
      hot = id === k,
      on = equipped(k),
      marked = g?.pin === k
    const col = on ? mint : hot ? sun : fog
    r(c, x, 91, 137, 85, hot ? '#333958' : ink)
    r(c, x, 91, 137, 2, hot ? sun : rule)
    at(c, cx, 118, 1.5, () => badge(c, k, 0, 0, clock(a)))
    text(c, mods[k][0], cx, 143, cream, 1, 'center')
    text(
      c,
      on
        ? 'Fitted'
        : marked
          ? '* Pinned'
          : !g
            ? a.prof.parts.includes(k)
              ? 'Found'
              : 'Untried'
            : 'Missing',
      cx,
      158,
      col,
      1,
      'center',
    )
    bound(a, null, x, 91, 137, 85, hot ? 'Enter' : 'ArrowRight')
  }
  type(c, '+', 345, 127, complete(pair) ? mint : fog, 'center')
  text(c, partText(g, id), 196, 188, cream)
  r(c, 196, 207, 298, 1, rule)
  const lock = g?.practice ? 'Practice / parts locked' : pinRestriction(a)
  const can = !lock && !equipped(id)
  const pin = g?.pin === id
  const note2 = complete(pair) && !g?.practice
    ? 'Both parts fitted. Fusion active.'
    : lock ||
      (equipped(id)
        ? 'Select the missing part to pin it.'
        : pin
          ? 'Pinned for this ride'
          : g.nextPin > g.level
            ? 'Draw after leg ' + g.nextPin
            : 'Pin for the next draw')
  text(c, note2, 196, 227, can || complete(pair) ? mint : fog)
  if (can) action(c, a, 'Enter', pin ? 'Unpin' : 'Pin part', 396, 219, 98, 24, 'primary')
  listTurns(c, a, pairs.length)
}
export function book(c, a) {
  if (a.fusionPage) return fusionBoard(c, a)
  const pages = groups(a)
  const [name, keys] = pages[a.tab]
  const g = a.g,
    id = keys[a.cursor]
  const [title, , kind, family, parent, tip] = mods[id]
  const found = a.prof.parts.includes(id),
    fitted = g?.m[id]
  const origin = Math.max(0, Math.min(keys.length - 10, a.cursor - 4))
  split(c, 178)
  heading(c, 'Parts book', '', '', a)
  turnButton(c, a, 'ArrowLeft', -1, 163, 7, 25, 23)
  type(c, name, 256, 13, sun, 'center')
  turnButton(c, a, 'ArrowRight', 1, 324, 7, 25, 23)
  text(c, (a.tab + 1) + '/' + pages.length, 380, 15, fog, 1, 'center')
  action(c, a, 'KeyX', 'Fusions', 418, 7, 82, 23, 'quiet')
  for (const [j, key] of keys.slice(origin, origin + 10).entries()) {
    const i = origin + j,
      y = 46 + 19 * j,
      hot = i === a.cursor
    const has = g?.m[key],
      known = a.prof.parts.includes(key)
    const color = hot ? ink : has ? mint : known ? cream : fog
    if (hot) blade(c, 9, y, 161, 18)
    at(c, 24, y + 9, 0.56, () => badge(c, key, 0, 0, 0))
    text(c, (mods[key][4] ? '> ' : '') + mods[key][0], 39, y + 5, color)
    text(c, g?.pin === key ? '*' : has ? '+' : known ? '.' : '', 143, y + 5, color)
    bound(a, i, 9, y, 161, 18)
  }
  if (keys.length > 10) {
    r(c, 172, 46, 2, 189, rule)
    r(c, 172, 46 + (189 * origin) / keys.length, 2, 1890 / keys.length, sun)
  }
  if (keys.length <= 10) text(c, a.cursor + 1 + ' / ' + keys.length, 18, 262, fog)
  text(c, g ? '+ FIT   * PIN' : '. FOUND', 161, keys.length <= 10 ? 262 : 242, fog, 1, 'right')
  listTurns(c, a, keys.length)
  const center = 236
  disk(c, center, 86, 36, fitted ? mint : rule)
  disk(c, center, 86, 34, ink)
  at(c, center, 86, 2, () => badge(c, id, 0, 0, clock(a)))
  type(c, title, 289, 71)
  text(
    c,
    (family ? familyName(family) + ' / ' : '') + (fitted ? 'FITTED' : found ? 'FOUND' : 'UNTRIED'),
    289,
    93,
    fitted ? mint : sun,
  )
  text(c, partText(g, id), 198, 132, cream)
  r(c, 198, 150, 296, 1, rule)
  const trophy = kind === 'trophy'
  const pair = fusions.find(([x, y]) => x === id || y === id)
  const next = Object.values(mods).filter((m) => m[4] === id)
  if (trophy) {
    text(c, 'Beat   ' + jobs[family][0], 198, 162, sun)
    text(c, tip, 198, 179, cream)
    text(c, 'Choose one of two trophies', 198, 196, fog)
  } else if (pair) {
    const other = pair[0] === id ? pair[1] : pair[0]
    const enabled = fitted && g.m[other]
    disk(c, 219, 183, 20, ink)
    at(c, 219, 183, 1, () => badge(c, other, 0, 0, clock(a)))
    text(
      c,
      (enabled ? 'Fitted with  ' : 'Pair with  ') + mods[other][0],
      249,
      162,
      enabled ? mint : sun,
    )
    text(c, pair[2] + (enabled ? '   /   Active' : ''), 249, 179, mint)
    text(c, pair[3], 249, 196, cream)
    bound(a, null, 185, 151, 318, 64, 'KeyX')
  } else {
    text(c, parent ? 'Needs   ' + mods[parent][0] : 'No prerequisite', 198, 162, sun)
    text(
      c,
      next.length
        ? 'Opens   ' + next.map((m) => m[0]).join(' + ')
        : parent
          ? 'Final upgrade'
          : 'Independent part',
      198,
      179,
      cream,
    )
    const target = g && toward(g, id)
    if (target) text(c, 'Path   ' + mods[target][0], 198, 196, mint)
  }

  const lock = g?.practice
    ? 'Practice / parts locked'
    : trophy
      ? 'Boss trophy'
      : pinRestriction(a) || (fitted ? 'Already fitted' : '')
  const pinned = g?.pin === id
  const message =
    lock ||
    (pinned
      ? 'Pinned'
      : g.nextPin > g.level
        ? 'Draw after leg ' + g.nextPin
        : 'Pin for the next draw')
  r(c, 198, 218, 296, 1, rule)
  text(c, message, 198, 234, lock ? fog : mint)
  if (!lock) action(c, a, 'Enter', pinned ? 'Unpin' : 'Pin part', 396, 226, 98, 24, 'primary')
}

function previewLook(a, id) {
  const pilot = a.g?.players[id]
  return pilot ? pilot.look : a.opts.looks?.[id]
}

function ranksPage(c, a) {
  const p = a.prof,
    current = rank(p)
  const t = clock(a)
  c.save()
  c.translate(-249, -27)
  world(c, 0, 0, t, a.opts.calm)
  c.restore()
  const look = previewLook(a, 0)
  at(c, 85, 91, 3, () =>
    drawHero(c, { id: 0, look, gun: 'rivet', ground: true, vx: 0, angle: -0.12 }, t),
  )
  r(c, 0, 121, 178, 167, ink)
  r(c, 0, 121, 178, 2, sun)
  r(c, 178, 38, 334, 250, panel)
  type(c, ranks[current][1], 18, 139, sun)
  const next = ranks[current + 1]?.[0]
  text(c, compact(p.xp) + (next ? ' / ' + next : '') + ' XP', 18, 161, cream)
  track(c, 18, 176, 142, next ? p.xp / next : 1)
  for (const [i, [key, value]] of [
    ['Side jobs', p.contracts],
    ['Legs', p.miles],
  ].entries()) {
    text(c, key, 18, 193 + i * 17, fog)
    text(c, compact(value), 160, 193 + i * 17, cream, 1, 'right')
  }
  // Keep import/export feedback in the status area, clear of the last rank.
  if (a.t < a.until) {
    const cut =
      a.notice.length > 24 ? a.notice.lastIndexOf(' ', Math.floor(a.notice.length / 2)) : -1
    if (cut === -1) text(c, a.notice, 18, 235, sun)
    else {
      text(c, a.notice.slice(0, cut).trim(), 18, 229, sun)
      text(c, a.notice.slice(cut + 1).trim(), 18, 242, cream)
    }
  } else text(c, '+9 scrap  +10 XP / job', 18, 235, sun)
  action(c, a, 'KeyO', 'Export', 12, 256, 74)
  action(c, a, 'KeyI', 'Import', 92, 256, 74)
  // The line follows rank progression. A gold station marks the current rank.
  r(c, 198, 58, 1, (ranks.length - 1) * 33, rule)
  r(c, 198, 58, 1, current * 33, mint)
  for (const [i, [need, label, benefit]] of ranks.entries()) {
    const y = 53 + i * 33
    const col = i === current ? sun : i < current ? mint : fog
    disk(c, 198, y + 5, i === current ? 4 : 3, col)
    if (i > current) disk(c, 198, y + 5, 2, panel)
    type(c, label, 211, y, i === current ? sun : cream)
    text(c, need + ' XP', 494, y + 2, col, 1, 'right')
    text(c, benefit, 211, y + 15, i <= current ? cream : fog)
  }
}

function mastery(c, a) {
  const p = a.prof,
    id = gunList[a.cursor],
    count = p.mastery[id] || 0
  split(c, 178)
  for (const [i, key] of gunList.entries()) {
    const y = 51 + i * 28,
      hot = i === a.cursor
    if (hot) blade(c, 9, y, 161, 27)
    const n = p.mastery[key] || 0
    text(c, guns[key][0], 21, y + 10, hot ? ink : cream)
    text(c, compact(n), 145, y + 10, hot ? ink : n ? mint : fog, 1, 'right')
    bound(a, i, 9, y, 161, 28, 'hover')
  }
  at(c, id === 'twin' ? 439 : 412, 70, 3, () =>
    drawWeapon(c, id, clock(a), 0, false, finishId(a.opts.looks?.[a.wardrobe?.cover ?? 0], 'weapon')))
  type(c, 'Starter parts', 198, 54, sun)
  text(
    c,
    compact(count) + (count === 1 ? ' leg' : ' legs') + ' with ' + guns[id][0],
    198,
    76,
    cream,
  )
  track(c, 198, 97, 294, count / training.at(-1))
  for (const [i, key] of specialties(id).entries()) {
    const y = 122 + i * 53,
      open = count >= training[i]
    type(c, mods[key][0], 198, y, open ? mint : cream)
    text(c, open ? 'Open' : training[i] + ' legs', 494, y + 2, open ? mint : sun, 1, 'right')
    text(c, mods[key][1], 198, y + 20, fog)
  }
}

export function ledger(c, a) {
  if (a.tab === 0) ranksPage(c, a)
  else mastery(c, a)
  careerTabs(c, a)
}

export function records(c, a) {
  const p = a.prof
  split(c, 178)
  careerTabs(c, a)
  const data = [
    ['Best score', p.score],
    ['Rides', p.runs],
    ['Knockouts', p.kills],
    ['Air kills', p.air],
    ['Kicks', p.kicks],
    ['Best chain', 'X' + compact(p.chain)],
    ['Bosses', p.bosses],
    ['Best leg', compact(p.furthest) + '/24'],
    ['Wins', p.wins],
    ['Parts tried', p.parts.length + '/' + Object.keys(mods).length],
    ['Main Line', p.bestTime ? timeText(p.bestTime) : '--'],
    ['Night wins', p.nightWins],
  ]
  for (const [i, [label, value]] of data.entries()) {
    const y = 54 + i * 19
    text(c, label, 18, y, fog)
    text(c, typeof value === 'number' ? compact(value) : value, 160, y, cream, 1, 'right')
  }
  type(c, 'Armory', 198, 52, sun)
  for (const [i, id] of gunList.entries()) {
    const [key, n, hint] = unlocks[id],
      open = unlocked(p, id),
      y = 79 + i * 19
    text(c, guns[id][0], 198, y, open ? cream : fog)
    text(
      c,
      open ? 'Open' : hint + '   ' + p[key] + '/' + n,
      494,
      y,
      open ? mint : cream,
      1,
      'right',
    )
  }
  r(c, 198, 231, 296, 1, rule)
  const n = clearCount(p)
  const next = n === difficulties.length ? 'All difficulties cleared'
    : n === difficulties.length - 1 ? 'Overtime unlocked'
      : 'Clear ' + difficulties[n].name + ' to unlock ' + difficulties[n + 1].name
  text(c, next, 198, 245, sun)
  text(c, n + '/' + difficulties.length, 494, 245, mint, 1, 'right')
  const tier = companions(p.mail)
  text(
    c,
    a.offline
      ? 'Saves unavailable'
      : tier < 3
        ? pups[tier + 1] + '   /   Find air mail   ' + p.mail + '/' + thresholds[tier + 1]
        : 'All pups open at gun select',
    198,
    263,
    fog,
  )
}

export function posters(c, a) {
  const ids = choices(a),
    boss = a.tab === 4,
    id = ids[a.cursor]
  const next = a.opts.rematch,
    selected = next === id
  const [label, hint, scene] = boss ? [...jobs[id], home[id]] : regular[id]
  const t = clock(a)
  world(c, scene, 76, t, a.opts.calm)
  const stage = {
    m: {},
    players: [{ hp: 1, x: 206, y: 134 }],
    foes: [],
    level: 1,
    uid: 0,
    rng: 321,
  }
  const e = addFoe(stage, id, 256, 124)
  if (id === 'boss') Object.assign(e, { preview: true, speed: 0 })
  const scale = boss ? (id === 'marshal' || id === 'twins' ? 2 : 1) : 3
  // Rest the wheels on their home rail. The airborne and aquatic portraits
  // keep the full skyline, including the tentacles below Bell Diver.
  const train = { marshal: [104, 168], boss: [125, 167], digger: [111, 154] }
  const [y, rail] =
    train[id] ||
    (boss || e.fly
      ? [id === 'kraken' ? 92 : 106 + (e.fly ? 4 * Math.sin(t * 3) : 0), 0]
      : [151 - (244 - e.ground) * scale, 151])
  if (rail) {
    c.save()
    c.translate(0, rail - 244)
    drawDeck(c, 0, t, scene)
    c.restore()
  }
  const pair = id === 'twins'
  const cast = pair ? [e, addFoe(stage, id, 256, 124, false, 1)] : [e]
  for (const [i, foe] of cast.entries()) {
    at(c, pair ? 280 + i * 130 : id === 'ghost' ? 320 : 345, y, scale, () => {
      c.translate(-256, -124)
      machine(c, stage, foe, t)
    })
  }
  split(c, 178, 171)
  careerTabs(c, a)
  const step = boss ? 26 : 17
  for (const [i, key] of ids.entries()) {
    const n = a.prof.defeated?.[key] || 0,
      known = n || canHunt(a.prof, key)
    const hot = i === a.cursor,
      y = 45 + i * step
    const mid = y + Math.floor((step - 7) / 2)
    if (hot) blade(c, 9, y, 161, step - 1)
    const item = boss ? jobs[key][0] : regular[key][0]
    if (next === key) text(c, '*', 17, mid, hot ? ink : sun)
    text(c, item, 27, mid, hot ? ink : known ? cream : fog)
    text(
      c,
      n > 9999 ? '9999+' : n || (known ? '+' : '-'),
      144,
      mid,
      hot ? ink : known ? mint : fog,
      1,
      'right',
    )
    bound(a, i, 9, y, 161, step, 'hover')
  }
  type(c, label, 198, 185)
  text(c, scenes[scene], 494, 187, fog, 1, 'right')
  text(c, hint, 198, 207, cream)
  r(c, 198, 225, 296, 1, rule)
  const can = boss && canHunt(a.prof, id)
  const prompt = !boss
    ? 'Knockouts   ' + (a.prof.defeated?.[id] || 0)
    : !midbosses.includes(id)
      ? 'Midnight Junction  /  ' + (id === 'boss' ? 'Main Line' : 'Night Line')
      : !can
        ? 'Beat this boss to unlock a rematch'
        : selected
          ? 'First boss next ride'
          : 'Make first boss next ride'
  text(c, prompt, 198, 251, selected ? mint : sun)
  if (can) action(c, a, 'Enter', selected ? 'Cancel' : 'Rematch', 395, 242, 99, 26, selected ? 'quiet' : 'primary')
}

export function directions(c, a) {
  heading(c, 'Controls', a.opts.assist ? 'F / K   Auto aim on' : 'F / K   Auto aim off', '', a)
  r(c, 0, 38, 512, 250, ink)
  const rows = [
    ['Move', 'A / D', 'Left / Right', 'L stick'],
    ['Jump', 'W / Space', 'Up', 'A'],
    ['Drop', 'S', 'Down', 'L down'],
    ['Fire', 'F / Click', 'K', 'RT / X'],
    ['Kick / Dash', 'E / R-click', 'L', 'RB / B'],
    [
      'Aim',
      a.two && a.g ? 'Mouse' : 'Mouse / Arrows',
      a.opts.assist ? 'Auto' : 'Facing',
      'R stick',
    ],
    ['Core', 'Q', 'J', 'Y'],
    ['Pause', 'Esc / P', 'Esc / P', 'Start'],
  ]
  const columns = [18, 130, 269, 403]
  r(c, 0, 38, 512, 161, panel)
  for (const [j, col] of ['Action', 'Pilot 1', 'Pilot 2', 'Pad'].entries()) {
    const tint = j === 1 ? mint : j === 2 ? sun : cream
    if (j === 1 || j === 2) {
      const id = j - 1
      const gun = id ? 'scatter' : 'rivet'
      const look = previewLook(a, id)
      at(c, columns[j] + 10, 53, 1, () =>
        drawHero(c, { gun, id, look, ground: true, vx: 0, angle: -0.17 }, 0),
      )
    }
    type(c, col, columns[j] + (j === 1 || j === 2 ? 40 : 0), 46, tint)
  }
  r(c, 18, 65, 476, 1, rule)
  for (const [i, row] of rows.entries()) {
    const y = 72 + i * 16
    if (i % 2 === 0) r(c, 10, y - 4, 492, 16, '#252943')
    for (const [j, value] of row.entries()) {
      if (j === 0) text(c, value, columns[j], y, fog)
      else {
        let x = columns[j]
        for (const [n, key] of value.split(' / ').entries()) {
          if (n) {
            text(c, '/', x + 4, y, fog)
            x += 13
          }
          if (i === 5 && j === 2) text(c, key, x, y, cream)
          else {
            const width = key.length * 6 + 9
            const tint = j === 1 ? '#90e7d9' : j === 2 ? '#f6ca82' : '#c3cbe8'
            r(c, x, y - 1, width, 9, tint)
            r(c, x + 1, y - 2, width - 2, 11, tint)
            text(c, key, x + 5, y, ink)
            x += width
            if (i === 5 && key === 'Arrows') text(c, 'Solo', x + 5, y, fog)
            if (i === 5 && j === 3) text(c, 'Fires', x + 5, y, fog)
          }
        }
      }
    }
  }
  const tips = [
    ['Climb', 'Jump, hold down and keep firing to ride the recoil.'],
    ['Kick', 'Target weak or attacking marks, or fresh wrecks. Two charges.'],
    ['Dash', 'No mark? Dash. Block a close shot to cut the 2.35s recharge.'],
    ['Revive', 'Stand close. After one revive, stop firing to donate 1 HP.'],
    ['Co-op', 'One pad controls P2. Orange chevrons mark veterans.'],
  ]
  for (const [i, [label, line]] of tips.entries()) {
    if (i === 3 && a.g?.spotter) return spotControls(c, a)
    const y = 209 + i * 15
    text(c, label, 18, y, i === 0 ? mint : fog)
    text(c, line, 99, y, cream)
  }
}

// A one-heart crew can't donate. Use those two tip rows to replay the
// corner gestures at double size for anyone who pauses to look closer.
function spotControls(c, a) {
  const s = a.g.spotter, mate = a.g.players[1 - s.id]
  const pads = a.pilotPads || []
  const exit = a.g.finale?.phase === 3
  const still = a.opts.calm || a.reduceMotion
  const u = ((a.t || 0) % 1.4) / 1.4
  const aim = pads[s.id] ? 'RT' : s.id ? 'K' : 'F'
  const kick = pads[s.id] ? 'B' : s.id ? 'L' : 'E'
  const fire = pads[mate.id] ? 'LB' : mate.id ? 'I' : 'R'
  r(c, 18, 247, 476, 1, rule)
  if (!exit) {
    const x = spotKey(c, aim, 18, 259, seat(s), still || u < 0.8)
    text(c, 'AIM', x, 261, seat(s))
    const trigger = spotKey(c, fire, 79, 259, seat(mate), still || (u >= 0.36 && u < 0.8))
    text(c, 'FIRE', trigger, 261, seat(mate))
    at(c, 144, 264, 2, () => spotExample(c, 0, 0, s, mate, false, still ? 0.51 : u))
  }
  let left = exit ? 142 : 297
  if (exit) {
    left = spotKey(c, aim, left, 259, seat(s), true)
    text(c, '/', left, 261, fog)
    left += 10
  }
  const end = spotKey(c, kick, left, 259, seat(s), still || exit || u < 0.8)
  text(c, 'CALL', end, 261, seat(s))
  at(c, exit ? 265 : 390, 264, 2, () => spotExample(c, 0, 0, s, mate, true, still ? 0.27 : u))
}

const habits = {
  STACK: ['Close together', 'Split as the fork opens.'],
  SPLIT: ['Far apart', 'Trade sides after the sights lock.'],
  FLIGHT: ['High flight', 'Bait the high shot, then drop.'],
  KICKS: ['Frequent kicks', 'Save a charge for the return shot.'],
  CAMP: ['Holding ground', 'Move once the shot lines up.'],
  SPRINT: ['One way run', 'Brake to make a lead shot miss.'],
  DECK: ['On the deck', 'Jump late over a low sweep.'],
  BURST: ['Rapid fire', 'Change height between bursts.'],
  DRIFT: ['Mixed movement', 'Vary which way you dodge.'],
}
function patrolReport(c, g) {
  const { pilots, lastSeen } = g.scout
  type(c, 'Patrol report', 205, 54)
  watch(c, 477, 60)
  for (const p of g.players) {
    const sample = pilots[p.id]
    const [style, hint] = (sample?.n >= 42 && habits[sample.habit]) || [
      'Watching',
      'No pattern yet.',
    ]
    const second = p.id && sample?.n >= 42 && sample.habit === pilots[0]?.habit
    const advice = !second
      ? hint
      : sample.habit === 'SPLIT'
        ? 'Cover the crossing from above.'
        : sample.habit === 'STACK'
          ? 'Drop as your partner jumps.'
          : 'Try a different route from P1.'
    const y = 81 + p.id * 36
    text(c, 'P' + (p.id + 1) + '   ' + style, 205, y, p.id ? sun : mint)
    text(c, advice, 205, y + 13, cream)
  }
  r(c, 205, 151, 289, 1, rule)
  if (lastSeen) {
    const { kind, cue, level } = lastSeen
    text(c, 'Last sighting   /   Leg ' + level, 205, 164, fog)
    text(c, (regular[kind] || jobs[kind])[0] + '  /  ' + cue, 205, 180, sun)
  } else {
    text(c, 'Look for the brass eye', 205, 164, sun)
    text(c, 'It marks a response to your play.', 205, 180, cream)
  }
}

function journalInfo(g, key) {
  const l = g.line
  if (key === 'quest' || key === 'blood') {
    if (l.delivered) return 'Delivered'
    return key === 'quest' ? 'Mail   ' + l.progress + '/2' : 'Air kills   ' + l.progress + '/20'
  }
  if (key === 'loan') return l.due + ' payments left'
  if (key === 'map') return scenes[l.mapped] + '   /   ' + l.mapRemaining + ' stops left'
  if (key === 'duel') return 'Leg ' + l.duelAt + '   /   ' + jobs[l.rival][0]
  return ''
}

function entries(c, g, sel, t) {
  if (!sel) {
    type(c, 'Watch the signals', 205, 101, sun)
    text(c, 'A decision will arrive early in the ride.', 205, 130, cream)
    return
  }
  if (specialCalls[sel.id]) {
    const hue = sel.kind === 'legendary' ? sun : sel.kind === 'corrupted' ? '#db94ff'
      : sel.kind === 'outlaw' ? '#ff8867' : mint
    const badge = sel.id === 'discovery' ? 'Secret / ' + sel.who : sel.kind
    type(c, sel.name, 205, 88, hue)
    text(c, badge, 205, 106, fog)
    seal(c, sel.key, 466, 104, 2, t)
    text(c, sel.line, 205, 139, cream)
    text(c, sel.detail, 205, 156, cream)
    const lap = sel.loop ? 'Loop ' + sel.loop : 'First ride'
    text(c, 'Leg ' + sel.level + '   /   ' + lap, 205, 182, fog)
    return
  }
  type(c, stories[sel.id][0], 205, 87, sun)
  let y = 111
  // Keep short choices on one line. Balance longer ones at a word break.
  for (const s of [sel.line, sel.detail]) {
    const middle = Math.floor(s.length / 2)
    const cut = s.length > 48 ? s.indexOf(' ', middle) : -1
    const lines = cut < 0 ? [s] : [s.slice(0, cut), s.slice(cut + 1)]
    for (const line of lines) {
      text(c, line, 205, y, cream)
      y += 13
    }
    y += 4
  }
  text(c, journalInfo(g, sel.key), 205, 180, mint)
}

function linked(c, x, y, col) {
  for (let j = 0; j < 4; j++) r(c, x + j, y + 2 + j, 2, 2, col)
  for (let j = 0; j < 6; j++) r(c, x + 4 + j, y + 5 - j, 2, 2, col)
}

function manifest(c, a) {
  const g = a.g,
    page = a.freightPage || 0
  // Owned pairs first. Show the missing half beside each incomplete pair.
  const owned = ([l, r]) => Number(!!g.cargo?.[l]) + Number(!!g.cargo?.[r])
  const pairs = freightPairs.slice().sort((a, b) => owned(b) - owned(a))
  turnButton(c, a, 'ArrowLeft', -1, 182, 7, 25, 23)
  text(c, 'Freight  ' + (page + 1) + '/' + cargoPages, 256, 15, cream, 1, 'center')
  turnButton(c, a, 'ArrowRight', 1, 305, 7, 25, 23)
  const first = page * pairsPerPage
  for (const [i, pair] of pairs.slice(first, first + pairsPerPage).entries()) {
    const top = 52 + i * 79,
      active = owned(pair) === 2
    if (i) r(c, 195, top - 10, 308, 1, rule)
    for (const [j, id] of pair.slice(0, 2).entries()) {
      const [name, effect] = freightItems[id]
      const n = g.cargo?.[id] || 0
      const y = top + 4 + j * 16
      c.save()
      if (!n) c.globalAlpha = 0.54
      freightIcon(c, id, 202, y + 3)
      c.restore()
      text(c, name, 215, y, n ? cream : fog)
      text(c, n + '/4', 293, y, n === 4 ? sun : n ? mint : fog)
      text(c, effect, 324, y, n ? cream : fog)
    }
    const y = top + 34
    r(c, 192, y - 3, 316, 13, active ? '#193b40' : ink)
    if (active) linked(c, 194, y, mint)
    else text(c, '+', 197, y, sun)
    text(c, pair[2], 208, y, active ? mint : sun)
    text(c, pair[3], 290, y, active ? cream : fog)
    const index = freightPairs.indexOf(pair),
      live = evolved(g, index)
    const [title, effect] = evolutions[index]
    const col = live ? sun : '#ae8dd2'
    r(c, 192, y + 11, 316, 14, live ? '#493021' : ink)
    for (let j = 0; j < 4; j++) r(c, 196 + j * 2, y + 19 - j * 2, 2, 3, col)
    text(c, title, 208, y + 14, col)
    text(c, effect, 290, y + 14, live ? cream : fog)
  }
}

export function journal(c, a) {
  const g = a.g,
    list = g.journal || [],
    sel = list[a.cursor]
  const freight = cargoIds(g)
  const listed = hasFreightEntry(a)
  const cargo = listed && a.cursor === list.length
  const patrol = !sel && !cargo && g.scout
  if (!patrol && !cargo) {
    const t = clock(a)
    c.save()
    c.translate(0, -71)
    world(c, sel ? (specialCalls[sel.id] || stories[sel.id])[2] : g.scene, 0, t, a.opts.calm)
    c.restore()
  }
  split(c, 186, patrol || cargo ? 38 : 75)
  // Keep the same header on every page, including the widest freight
  // pager and a ten-digit origin seed after looping.
  const leg = 'Leg ' + g.level + '/' + total(g)
  const seed = 'Seed ' + (g.origin?.seed ?? g.seed)
  heading(c, 'Ride journal', g.loop ? 'Loop ' + g.loop + '  /  ' + leg : leg, seed, a)
  if (!list.length && !patrol) text(c, 'No calls yet', 18, 61, fog)
  // Keep the two reports pinned. Focus changes page only at the
  // boundary, so a row stays put while the pointer moves across it.
  const many = list.length > 7
  const step = many || list.length > 6 ? 16 : 19
  const offset = many ? Math.floor(Math.min(list.length - 1, a.cursor) / 6) * 6 : 0
  if (many) {
    turnButton(c, a, 'older', -1, 9, 40, 37, 17)
    text(c, (1 + offset / 6) + ' / ' + Math.ceil(list.length / 6), 93, 44, fog, 1, 'center')
    turnButton(c, a, 'newer', 1, 142, 40, 37, 17)
  }
  for (const [i, entry] of list.entries()) {
    if (many && (i < offset || i >= offset + 6)) continue
    const hot = i === a.cursor,
      y = (many ? 60 : 44) + (i - offset) * step
    if (hot) blade(c, 9, y, 170, step - 1)
    if (specialCalls[entry.id]) {
      disk(c, 26, y + 8, 7, ink)
      seal(c, entry.key, 26, y + 8, 0.5)
    } else text(c, String(entry.level).padStart(2, '0'), 20, y + 5, hot ? ink : fog)
    text(c, entry.name, 41, y + 5, hot ? ink : entry.key === 'pass' ? fog : cream)
    bound(a, i, 9, y, 170, step, 'hover')
  }
  const freightY = g.scout ? 158 : 179
  if (listed) {
    const y = freightY
    if (cargo) blade(c, 9, y, 170, 20)
    freightIcon(c, freight[0] || 'whistle', 27, y + 10)
    text(c, 'Hot freight', 44, y + 6, cargo ? ink : sun)
    const count = links(g)
    if (count) {
      linked(c, 128, y + 6, cargo ? ink : mint)
      text(c, count, 156, y + 6, cargo ? ink : mint, 1, 'right')
    }
    if (cargo && list.length <= 4) {
      text(c, 'Take both items to link.', 18, y - 30, cream)
      text(
        c,
        g.players.length > 1 ? 'Both pilots share stacks.' : 'Stacks last for this ride.',
        18,
        y - 17,
        fog,
      )
    }
    bound(a, list.length, 9, y, 170, 20, 'hover')
  } else action(c, a, 'KeyX', 'Hot freight', 9, freightY, 170, 20)
  if (g.scout) {
    if (patrol) blade(c, 9, 179, 170, 20)
    watch(c, 27, 189)
    text(c, 'Patrol report', 44, 185, patrol ? ink : sun)
    bound(a, list.length + (listed ? 1 : 0), 9, 179, 170, 20, 'hover')
  }
  if (cargo) {
    manifest(c, a)
    r(c, 18, 207, 150, 1, rule)
    const n = freightPairs.filter((_, i) => evolved(g, i)).length
    text(c, 'Evolutions   ' + n + ' / ' + freightPairs.length, 18, 222, sun)
    text(c, 'Link a pair. Reach four', 18, 242, cream)
    text(c, 'copies total to evolve.', 18, 256, cream)
    return
  }
  if (patrol) patrolReport(c, g)
  else entries(c, g, sel, clock(a))
  r(c, 0, 205, 512, 83, ink)
  const stops = total(g) === 10 ? [4, 7, 10] : [6, 12, 18, 24]
  // Each station sits in the center of its own column. Fill the
  // connection only as far as the last station the train reached.
  const stride = 476 / stops.length
  const station = i => 18 + Math.round((i + 0.5) * stride)
  r(c, 18, 226, 476, 2, rule)
  let reached = 0
  for (const [i, leg] of stops.entries()) {
    if (leg <= g.level) reached = station(i) - 18
  }
  if (g.level >= total(g)) reached = 476
  r(c, 18, 226, reached, 2, mint)
  for (const [i, leg] of stops.entries()) {
    const boss = scheduledBoss(g, leg)
    const x = station(i)
    const color = leg <= g.level ? mint : sun
    r(c, x - 4, 223, 8, 8, color)
    if (leg > g.level) r(c, x - 2, 225, 4, 4, ink)
    text(c, 'Leg ' + leg, x, 242, color, 1, 'center')
    text(c, jobs[boss][0], x, 258, cream, 1, 'center')
  }
}
