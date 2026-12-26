import { mint, cream, rect as r, disk, text } from './ink.js'
import { ink, sun, fog, panel, rule, type, heading, blade, bound, footer } from './panels.js'
import { heirlooms, heirloomIcon } from './heirlooms.js'
import { mutationRank, mutations, carried, mixes, ranks, starters } from './mutations.js'
import { mutantArt, sites, notebook } from './mutant-art.js'
import { freightIcon } from './freight-art.js'
import { evolutions } from './evolutions.js'
import { freightItems, linkFor, nextEvolution } from './freight.js'
import { drawGuardian } from './guardian-art.js'
import { still } from './world.js'
import { medalFace, medalArt } from './stops.js'
import { simpleRide } from './onboarding.js'
import { pathFor } from './gun-paths.js'

function crop(c, x, y, w, h, scene) {
  c.drawImage(still(scene, 'sample'), 0, 0, w, h, x, y, w, h)
  r(c, x, y, w, h, '#11122567')
}
function icon(c, draw, id, x, y, t, scale) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  draw(c, id, 0, 0, t)
  c.restore()
}
function stack(c, x, y, n, hot) {
  for (let i = 0; i < 3; i++) {
    const fill =
      i < n ? (hot ? ink : mint) : i === n ? (hot ? '#9d4626' : sun) : hot ? '#da9036' : rule
    const u = x + 11 * i
    r(c, u, y, 9, 5, fill)
    if (i === n) r(c, u + 2, y + 1, 5, 3, hot ? sun : panel)
  }
}
function portrait(c, k, x, y, t) {
  crop(c, x, y, 40, 60, sites[k])
  for (let j = 0; j < 60; j++) {
    const edge = 31 + Math.floor((59 - j) / 7)
    r(c, x + edge, y + j, 40 - edge, 1, ink)
  }
  disk(c, x + 17, y + 30, 16, '#111225ae')
  mutantArt(c, k, x + 17, y + 30, t)
}
function cargoNote(g, id) {
  const k = starters[id],
    n = g.cargo?.[k] || 0
  if (n >= 4) return 'Full / +6 scrap'
  const evo = evolutions[nextEvolution(g, k)]
  if (evo) return 'Evolve / ' + evo[0]
  const link = linkFor(g, k)
  if (!n && link) return 'Link / ' + link[2]
  return '+ ' + freightItems[k][0] + '   ' + (n + 1) + '/4'
}

const firstEffects = {
  arsenal: 'Guns fire on their own',
  heart: 'Pull enemies together',
  scrap: 'Turn scrap into armor',
  wraith: 'Steal a machine',
  boiler: 'Fire faster',
  echo: 'A twin shoots with you',
}

function firstMutation(c, g, id, t) {
  const [name, action, effect] = mutations[id]
  crop(c, 222, 38, 290, 102, sites[id])
  icon(c, mutantArt, id, 367, 89 + Math.round(2 * Math.sin(t * 2)), t, 3)
  r(c, 222, 140, 290, 120, panel)
  type(c, name, 238, 153, sun)
  text(c, action, 238, 176, cream)
  text(c, effect, 238, 189, cream)
  r(c, 238, 210, 258, 1, rule)
  const item = starters[id]
  const [bonus, line] = freightItems[item]
  const full = g.cargo?.[item] >= 4
  freightIcon(c, item, 247, 231)
  text(c, 'Crew bonus', 266, 221, mint)
  text(c, full ? '+6 scrap' : bonus, 494, 221, mint, 1, 'right')
  text(c, full ? 'Already carrying four copies.' : line, 266, 236, cream)
}

function benefits(c, g, p, id, t) {
  const lv = mutationRank(p, id),
    sub = lv ? ranks[id][lv - 1] : mutations[id][1]
  const mix = mixes(p, id)
  r(c, 222, 38, 290, 222, panel)
  crop(c, 222, 38, 290, 65, sites[id])
  for (let y = 0; y < 65; y++) {
    const edge = 308 + ((64 - y) >> 2)
    r(c, edge - 3, 38 + y, 3, 1, '#11122580')
    r(c, edge, 38 + y, 512 - edge, 1, '#121327ed')
  }
  icon(c, mutantArt, id, 268, 71, t, 2)
  type(c, mutations[id][0], 331, 49, cream)
  stack(c, 331, 69, lv, false)
  text(c, 'Rank ' + (lv + 1) + ' of 3', 374, 68, sun)
  if (!lv) {
    freightIcon(c, starters[id], 339, 89)
    text(c, cargoNote(g, id), 353, 86, mint)
  } else text(c, lv === 2 ? 'Final rank' : 'Rank up', 331, 86, mint)
  text(c, sub, 236, 113, cream)
  text(c, lv ? mutations[id][1] : mutations[id][2], 236, 126, lv ? fog : cream)
  r(c, 236, 142, 259, 1, rule)
  if (!mix.length) {
    text(c, lv ? 'Rank bonuses' : 'Next ranks', 236, 153, sun)
    for (const [i, line] of ranks[id].entries()) {
      const y = 173 + i * 18
      r(c, 236, y - 2, 13, 11, lv >= i + 1 ? mint : fog)
      text(c, i + 2, 240, y, ink)
      text(c, line, 255, y, lv >= i + 1 ? mint : cream)
    }
    text(c, lv ? 'You keep all existing mixes.' : 'Keep every power you collect.', 236, 219, cream)
    text(c, lv ? 'Duplicates improve this power.' : 'Each new pair unlocks a mix.', 236, 233, fog)
    return
  }
  text(c, lv ? 'Active mixes' : 'New mixes', 236, 151, lv ? fog : mint)
  text(c, mix.length + ' / 5', 495, 151, fog, 1, 'right')
  const compact = mix.length > 3
  for (const [i, [l, h, name, line]] of mix.entries()) {
    const other = l === id ? h : l,
      y = compact ? 168 + 18 * i : 168 + 30 * i
    icon(c, mutantArt, other, 245, y + (compact ? 3 : 8), 0, compact ? 0.58 : 0.78)
    if (!compact) {
      text(c, mutations[other][0], 262, y, sun)
      text(c, name, 495, y, mint, 1, 'right')
    }
    text(c, line, 262, y + (compact ? 0 : 11), cream)
  }
  if (mix.length === 1) {
    r(c, 236, 198, 259, 1, rule)
    if (lv === 2) text(c, 'Rank 3 completes this mutation.', 236, 215, fog)
    else {
      text(c, 'Next / Rank ' + (lv + 2), 236, 212, sun)
      text(c, ranks[id][lv], 236, 228, cream)
    }
  }
}
export function spliceScreen(c, a) {
  const g = a.g,
    { pilot, options } = g.splices[0],
    p = g.players[pilot]
  const id = options[a.cursor],
    lv = mutationRank(p, id),
    t = a.opts.calm ? 0 : a.t
  const yours = carried(p)
  const first = !yours.length && simpleRide(g)
  r(c, 0, 0, 512, 288, ink)
  heading(c, '', first ? 'Lasts for this run' : '')
  if (a.two) {
    r(c, 18, 12, 21, 14, pilot ? sun : mint)
    text(c, 'P' + (pilot + 1), 23, 16, ink)
  }
  type(c, first ? 'Choose a mutation' : 'Mutation found', a.two ? 48 : 18, 13)
  if (!first) {
    text(c, 'Carried  ' + yours.length + '/6', 238, 15, fog)
    for (let i = 0; i < 6; i++) {
      const x = 345 + i * 28
      if (yours[i]) icon(c, mutantArt, yours[i], x, 17, 0, 0.78)
      for (let j = 0; j < 3; j++)
        r(c, x - 9 + j * 7, 30, 5, 2, yours[i] && mutationRank(p, yours[i]) > j ? mint : rule)
    }
  }
  for (const [i, k] of options.entries()) {
    const y = 48 + 71 * i,
      hot = i === a.cursor,
      n = mutationRank(p, k)
    if (hot) blade(c, 10, y, 211, 60)
    else r(c, 10, y, 202, 60, panel)
    // Place the note edge under the portrait.
    const fill = hot ? sun : panel
    portrait(c, k, 10, y, hot ? t : 0)
    for (let j = 0; j < 60; j++)
      r(c, 42 + Math.floor((59 - j) / 7), y + j, 10 - Math.floor((59 - j) / 7), 1, fill)
    const label = mutations[k][0],
      col = hot ? ink : cream
    type(c, label, 51, y + 14, col)
    bound(a, i, 10, y, 211, 60)
    if (first) {
      text(c, firstEffects[k], 51, y + 36, hot ? ink : fog)
      continue
    }
    const growth = !n && nextEvolution(g, starters[k]) >= 0
    const duo = !n && !g.cargo?.[starters[k]] && linkFor(g, starters[k])
    const weapon = !n && pathFor(p)?.gene === k
    const note = weapon ? 'Gun combo' : growth
      ? 'Evolve'
      : duo
        ? 'Link'
        : !n && yours.length
          ? '+' + yours.length + (yours.length === 1 ? ' mix' : ' mixes')
          : ''
    if (note) text(c, note, 189, y + 35, hot ? ink : mint, 1, 'right')
    stack(c, 51, y + 36, n, hot)
    text(c, n ? 'Rank ' + n + ' > ' + (n + 1) : 'New', 93, y + 35, hot ? ink : n ? sun : mint)
  }
  if (a.mixPage) notebook(c, p, id, true)
  else if (first) firstMutation(c, g, id, t)
  else benefits(c, g, p, id, t)
  if (first)
    return footer(c, a, [
      ['vertical', 'Browse'],
      ['Enter', 'Take mutation', sun],
      ['KeyB', a.mixPage ? 'Back' : 'Details'],
      ['KeyX', 'Skip +6 scrap'],
    ])
  footer(c, a, [
    ['vertical', 'Mutation'],
    ['Enter', lv ? 'Rank up' : 'Add mutation', sun],
    ['KeyB', a.mixPage ? 'Info' : 'Ranks + mixes'],
    ['KeyX', 'Recycle +6 scrap'],
  ])
}

const matches = {
  mantle: [['wraith', 'A stolen body adds two needles.']],
  shears: [['echo', 'Blades meet and fire both ways.']],
  clapper: [
    ['boiler', 'Overheat to throw at full power.'],
    ['heart', 'Aim the hammer through your well.'],
  ],
  choir: [['arsenal', 'Split 3 more shots per rank.']],
  fist: [['scrap', 'The fist returns for another hit.']],
  crown: [['wraith', 'A host pulls in distant crystals.']],
}
function seal(c, x, y, hot, t) {
  // Wings step down on the outer edge like the foundry’s ticket punch.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = 36 - 8 * i,
        u = x + side * 31,
        v = y - 10 + i * 8
      const accent = hot ? (i === 0 ? cream : sun) : '#757995'
      r(c, side > 0 ? u : u - w, v - 1, w, 8, ink)
      for (let j = 0; j < 5; j++)
        r(c, side > 0 ? u : u - w + 2 + j, v + j, w - 2 - j, 1, j === 4 ? '#854251' : accent)
    }
  }
  medalFace(c, x, y, 39, hot ? sun : '#52546e', 2, 2)
  if (!hot) return
  for (const side of [-1, 1]) {
    const u = x + side * 29,
      v = y - side * 22
    const s = 3 + Math.round(Math.sin(t * 4 + side))
    r(c, u - 1, v - 1, 3, 3, sun)
    r(c, u - s, v, 2 * s + 1, 1, cream)
    r(c, u, v - s, 1, 2 * s + 1, cream)
  }
}

function matchesFor(g, id) {
  const pool = matches[id].map(([key, note]) => ({
    key,
    note,
    who: g.players.filter((p) => mutationRank(p, key)),
  }))
  return pool.find((v) => v.who.length) || pool[0]
}
function matchLabel(g, who) {
  return !who.length
    ? 'Find next'
    : g.players.length === 1
      ? 'Active'
      : who.length === 2
        ? 'Both pilots'
        : 'P' + (who[0].id + 1) + ' active'
}
function relicCase(c, g, id, x, hot, t) {
  const cx = x + 120
  const [name, first, last] = heirlooms[id]
  const { key, note, who } = matchesFor(g, id)
  r(c, x, 121, 240, 130, hot ? '#292d4a' : panel)
  if (!hot) r(c, x, 38, 240, 83, '#12132759')
  seal(c, cx, 79, hot, t)
  medalArt(c, heirloomIcon, id, cx, 79 + (hot ? Math.round(1.6 * Math.sin(t * 3)) : 0), t, 2.2)
  if (hot) {
    blade(c, x, 121, 240, 26)
    for (const u of [x, x + 238]) r(c, u, 147, 2, 104, sun)
    r(c, x, 249, 240, 2, sun)
  }
  type(c, name, cx, 129, hot ? ink : cream, 'center')
  const spare = g.heirlooms?.includes(id)
  text(c, spare ? 'Already fitted' : first, cx, 157, cream, 1, 'center')
  text(c, spare ? 'Sell the spare for 24 scrap' : last, cx, 170, cream, 1, 'center')
  r(c, x + 12, 187, 216, 1, '#454962')
  const col = who.length ? mint : fog
  icon(c, mutantArt, key, x + 21, 202, 0, 0.74)
  text(c, mutations[key][0], x + 37, 199, col)
  text(c, matchLabel(g, who), x + 227, 199, col, 1, 'right')
  text(c, note, cx, 224, who.length ? cream : fog, 1, 'center')
}

export function heirloomScreen(c, a) {
  const g = a.g,
    t = a.opts.calm ? 0 : a.t
  r(c, 0, 0, 512, 288, ink)
  if (a.screen === 'vaultbook') {
    const ids = g.heirlooms
    const offset = Math.floor(a.cursor / 3) * 3
    heading(c, 'Crew heirlooms', ids.length > 3 ? 'Page ' + (offset / 3 + 1) + '/2   /   ' + ids.length + ' kept' : ids.length + ' / 3   Kept for this ride')
    for (const [i, id] of ids.entries()) {
      if (i < offset || i >= offset + 3) continue
      const [name, first, last] = heirlooms[id],
        y = 44 + (i - offset) * 71,
        hot = i === a.cursor
      const { key, note, who } = matchesFor(g, id)
      r(c, 12, y, 488, 65, hot ? '#292d4a' : panel)
      r(c, 12, y, 3, 65, hot ? sun : rule)
      disk(c, 57, y + 32, 27, ink)
      icon(c, heirloomIcon, id, 57, y + 32, t, 2)
      type(c, name, 101, y + 8, hot ? sun : cream)
      text(c, first, 101, y + 24, cream)
      text(c, last, 101, y + 35, cream)
      text(c, mutations[key][0] + ' / ' + note, 101, y + 50, who.length ? mint : fog)
      text(c, matchLabel(g, who), 487, y + 10, who.length ? mint : fog, 1, 'right')
      bound(a, i, 12, y, 488, 65, 'hover')
    }
    footer(c, a, ids.length > 3 ? [['KeyQ', 'Next page'], ['Escape', 'Back']] : [['Escape', 'Back']])
    return
  }
  heading(c, '', 'Keep one for the crew')
  c.save()
  c.translate(40, 19)
  c.scale(0.5, 0.5)
  drawGuardian(c, { guardian: {} }, { guardian: g.siding.id, hp: 1, face: 1, x: 0, y: 0 }, t)
  c.restore()
  type(c, g.guardian.name, 74, 13)
  text(c, g.siding.name + ' / Clear', 268, 15, mint, 1, 'center')
  crop(c, 12, 38, 488, 83, g.scene)
  r(c, 252, 38, 8, 83, ink)
  for (const [i, id] of g.chest.entries()) {
    const x = 12 + 248 * i
    relicCase(c, g, id, x, a.cursor === i, t)
    bound(a, i, x, 38, 240, 213)
  }
  footer(c, a, [
    ['arrows', 'Heirloom'],
    ['Enter', g.heirlooms?.includes(g.chest[a.cursor]) ? 'Sell spare' : 'Keep ' + heirlooms[g.chest[a.cursor]][0], sun],
  ])
}
