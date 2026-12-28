import { at, rect as r, line, cream, mint, gold, dark, text, R } from './ink.js'
import { pathFor } from './gun-paths.js'
import { drawWeapon } from './actors.js'
import { finishId } from './looks.js'
import { action, backButton, blade, bound, ink, panel, rule, sun, fog, type } from './panels.js'
import {
  mutations,
  mutationKeys,
  starters,
  mastery,
  mutationRank,
  carried,
  ranks,
  links,
  hasMutation,
} from './mutations.js'
import { freightPairs, freightItems } from './freight.js'
import { freightIcon } from './freight-art.js'
import { world } from './world.js'

const enamel = {
  '#': dark,
  w: cream,
  y: gold,
  a: '#ffdf76',
  o: '#e16f24',
  r: '#9c3940',
  f: '#ff5238',
  d: '#3c3f5c',
  b: '#6682a0',
  s: '#b0ced6',
  m: mint,
  M: '#cbffec',
  k: '#149788',
  K: '#23617c',
  g: '#caff72',
  G: '#59d56f',
  p: '#ffacd0',
  q: '#ff5288',
  n: '#b63771',
  N: '#74285f',
  v: '#c67aff',
  V: '#ffdbff',
  l: '#783ead',
  L: '#45296d',
  c: '#6feaff',
  u: '#3b8bea',
  B: '#344894',
}

// Leave a single ink seam between overlapping pieces. Outlines follow the
// silhouettes even when the barrels separate or the twin swaps sides.
function plate(pixels, palette = enamel) {
  const rows = pixels.trim().split(/\s+/)
  const w = 2 + Math.max(...rows.map((s) => s.length)),
    h = 2 + rows.length
  const map = Array.from({ length: h }, () => Array(w))
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '.') continue
      map[y + 1][x + 1] = palette[row[x]]
      map[y][x + 1] ??= dark
      map[y + 2][x + 1] ??= dark
      map[y + 1][x] ??= dark
      map[y + 1][x + 2] ??= dark
    }
  }
  const runs = []
  for (const [y, row] of map.entries()) {
    for (let x = 0, n; x < w; x = n) {
      n = x + 1
      while (n < w && row[n] === row[x]) n++
      if (row[x]) runs.push([x - (w >> 1), y - (h >> 1), n - x, row[x]])
    }
  }
  return (c, x, y) => {
    for (const [u, v, len, col] of runs) r(c, x + u, y + v, len, 1, col)
  }
}

const helmet = plate(`
  .........Mwwwwwwa.......
  .......Mwwwwwwwawwa.....
  ......MwwwwMwwwwwwwa....
  .....mwwwwssbb#######...
  ....kwwMssbb#sssssssb#..
  ....Msssb##bssbbbbbbbb..
  ...sbbbb#dbbb#########..
  ...bbb#######KmmMMMMMMM.
  ..b##bsb####KkmmMMMMMMM.
  ..##skmbb###Kkmmmmmmmmm.
  ..##smmkb###KKkmmmmmmmm.
  ...##kkb####KKKkkkmmmmM.
  ....bbd#b#############..
  .....dd#bsMwwwwwwwwwa...
  .....#kkkbsmmmmmmmmb....
  ..fffr###KKkkkkkbbb.....
  ffoooffff########.......
  rrffffrroooffffff.......
  ..rrr..##rrfffffr.......
  ......fff######.........
  ....ffrr................`)

const pistol = plate(`
  ..w..........sw.
  .wwwwwwwwwwswaw.
  .sbsbsbsbbbsoyo.
  yffffffrdddbooo.
  .rryrro###.ddb..
  .bfro#b.d.......
  .rro..bb........
  rof.............`)

const eye = plate(`
  ...wow...
  .fooooor.
  fo#####ro
  y#kmMMm#o
  y#mmmmk#r
  o#kkkKK#r
  .or###rr.
  ..rrrro..`)

const heart = plate(`
  ...ppppp.......ppppp...
  ..pVwwppq.....qpppppq..
  .pVwqqqqqq...qpqqqqqqn.
  pVwqqqqqqnn.nqqqqqqqqqn
  pwqpqqqqpppppqqqqqqqqnn
  pqqqqqpVwwwwVpqqqqqqnnn
  qpqqqpwvllllvwvqqqqnnnN
  qqnnpwvL#####LwvqnnnnnN
  qqnnVvL#######LvpnnnnNN
  .qnpwv#########vVnnnNN.
  .qnnVv#########vVlnnNN.
  ..qnvvl#######LvVlnNN..
  ...nnvvl#####LvwvlNN...
  ....NnlvvvvvvvwvlNN....
  .....NnlvvVVVvvlNN.....
  ......NqnllvlllNN......
  .......NqnlnlnNN.......
  ........NqnnnNN........
  .........NnnNN.........
  ..........NnN..........
  ...........N...........`)

const king = plate(`
  ...........aw...........
  ..a.......away.......a..
  ..wy.....awaooy.....ay..
  ..ayy....ayrryo....ayo..
  ...yyyo.ayrffryo.ayyoo..
  ...owayyyyrqqryyyyayyo..
  ...oyyyoooyrryoooyyyo...
  ....awwwwyyyyyyyyaay....
  .....oooooooorrrrro.....
  ...sb##############bs...
  ..sb#wwayyyoooyyyayo#b..
  swsb#yyoooorroooooyo#bbs
  aoyo#yo#oooooooor#yr#oyo
  ooob#y###########bod#oor
  .rrb#yb#ff####ff#bbr#br.
  ...b#o##yy####yy##or#b..
  ..b##o############rr##b.
  ..b#ooo#sbbsbbbbb#rrr#b.
  ...#aooo#d#d#d#d#ooro#..
  ....rao#sb#b#b#b#oro....
  .....ro#sb#b#b#b#or.....
  .......#db#b#b#b#.......
  ........#dddddd#........`)

const ghost = plate(`
  ..............g........
  ............gG.........
  .........gggGG...g.....
  .......gwgggGG..G......
  ......gwwwwggGG.GG.....
  .....gwwwwwwgggGGG.....
  ....gwwwwwwwwwggggG....
  ....gwwwwwwwwwwgggG....
  ...gwww###www###ggG....
  ...gwww###www###ggG....
  ...gwww#k#www#k#ggG....
  ..gwwggwwwwwwwwwggG....
  ..gwgGggww###wwggGG....
  .gwwG.GggwwwggggGG.....
  gwwG....GGggggGG..Gg...
  ggG......GGgggG...Ggg..
  gG.....ggggggG....Ggwg.
  ......GggGGG.......GggG
  .....GggG.......G...GGg
  .....GgggG....GGG.....g
  ......GggggGGGG........`)
const chassis = plate(`
  b...........b
  sbssssssssssb
  b######d####b
  b#GG##d##GG#b
  b#gg#####gg#b
  db#########bd
  ..bs##b##sb..
  ...dbd#dbd...`)

const furnace = plate(`
  ......wyyyaaayy......
  ....aayyyoooyyyoo....
  ....rrrooooooorrro...
  .bbb###########d#bb..
  bssbd##wwwww##dd#ssb.
  brrob#waaaayy#db#rorb
  byyo#wwwwwyyff#b#oyyb
  byyo#wwwwwyfff#d#oyor
  borb#sswwyyffr#d#broo
  .bbsb#sswwwyr#bsbsbb.
  .soyb###sss###byoyb..
  .ryoowwwwwyyyyyoyor..
  ..ooorrroorrrroooo...
  ..rs#f#f#y#f#f#sr....
  ..ob#y#y#w#y#y#bo....
  ..rb#o#o#f#o#o#br....
  .bsbyyyyoooooorrbb...
  .bdbbbbbbbbbbbbbdb...`)
const flame = plate(`
  .......f....
  ......ff....
  ..f..ffof...
  .f..foyof...
  .fffooyoff.f
  .ffoyyyaoff.
  ffooawwayoff
  .ffywwwwyff.
  .ffffyyoof..`)

const twin = `
  .......MMMc......
  .....MMwwwccc....
  ...MMwwcccuucc...
  ..McwcccuuuuuB...
  .MccuuuuuBBB#B...
  .ccuuBB########..
  ccB##B#MMmmmmmm#.
  uB#ccB#mmmmmmm#..
  uB#uB##kkkmmm#...
  uBB####Kkkkm#....
  .BBBbc#####cc....
  ..BBucccucuc.....
  ...#BuucuuB......
  ....#BBBBB.......
  .....u#####......
  ...ccuuuu........
  .MccuuBBB........
  ccBBBB...........`

const cyan = plate(twin)
const rose = plate(twin, {
  ...enamel,
  M: enamel.V,
  w: enamel.V,
  c: enamel.p,
  u: enamel.q,
  B: enamel.n,
  m: enamel.p,
  k: enamel.q,
  K: enamel.n,
})

function glint(c, x, y, size, col = cream) {
  r(c, x - size, y, 2 * size + 1, 1, col)
  r(c, x, y - size, 1, 2 * size + 1, col)
}

const portraits = {
  plain(c, x, y, t) {
    helmet(c, x, y)
    if (Math.cos(2.8 * t) > 0.95) glint(c, x - 4, y - 7, 1)
  },
  arsenal(c, x, y, t) {
    const gap = R(Math.sin(3 * t))
    for (const d of [-1, 1]) {
      line(c, x + 6 * d, y + 10 * d, x + 9 * d, y + 8 * d, enamel.k)
      line(c, x + 10 * d, y + 7 * d, x + 12 * d, y + 4 * d, mint)
      r(c, x + 12 * d, y + 2 * d, 1, 1, cream)
    }
    eye(c, x, y)
    for (const d of [-1, 1]) {
      c.save()
      c.translate(x, y)
      c.scale(d, d)
      const fire = d * Math.sin(5 * t) > 0.85
      pistol(c, -4 - (fire ? 1 : 0), -8 - gap)
      if (fire) {
        glint(c, 6, -10 - gap, 2, gold)
        r(c, 5, -10 - gap, 6, 1, cream)
      }
      c.restore()
    }
  },
  heart(c, x, y, t) {
    heart(c, x, y)
    for (const d of [-1, 1]) {
      line(c, x + 14 * d, y - 5 * d, x + 8 * d, y - 3 * d, enamel.v, 2)
      line(c, x + 9 * d, y - 3 * d, x + 5 * d, y - d, enamel.V, 2)
      line(c, x + 5 * d, y - d, x + 2 * d, y, enamel.v)
      const u = R(11 + Math.sin(3 * t) * 3)
      glint(c, x + u * d, y - R(0.34 * u) * d, 1)
    }
  },
  scrap(c, x, y, t) {
    king(c, x, y)
    glint(c, x - 9, y - 10, Math.cos(4 * t) > 0.6 ? 2 : 1)
  },
  wraith(c, x, y, t) {
    ghost(c, x, y - 2)
    chassis(c, x, y + 8 + R(Math.sin(t * 4)))
    if (t)
      for (const d of [-1, 1]) {
        const rise = R((10 * t + (d > 0 ? 5 : 0)) % 10)
        r(c, x + d * 13, y + 5 - rise, 1, 2, rise < 3 ? enamel.g : enamel.G)
      }
  },
  boiler(c, x, y, t) {
    flame(c, x, y - 8 + R(Math.sin(t * 10)))
    furnace(c, x, y + 4)
    line(c, x - 1, y + 2, x + 2, y - 1 + R(Math.sin(t * 7)), dark)
    if (t)
      for (const d of [-1, 1]) {
        const rise = R((19 * t + (d > 0 ? 4 : 0)) % 7)
        r(c, x + d * (7 + (rise >> 1)), y - 6 - rise, 1, 2, rise < 4 ? gold : enamel.f)
      }
  },
  echo(c, x, y, t) {
    const gap = R(Math.sin(t * 3))
    cyan(c, x - 5 - gap, y - 3)
    c.save()
    c.translate(x + 5 + gap, y + 3)
    c.scale(-1, 1)
    rose(c, 0, 0)
    c.restore()
    line(c, x + 5, y - 12, x - 6, y + 12, dark, 2)
    line(c, x + 5, y - 12, x - 6, y + 12, cream)
    glint(c, x + 4, y - 9, 2)
  },
}
export function mutantArt(c, id, x, y, t = 0) {
  portraits[id]?.(c, R(x), R(y), t)
}

export const sites = { plain: 0, arsenal: 4, heart: 3, scrap: 2, wraith: 9, boiler: 6, echo: 11 }
function showcase(c, id, t) {
  c.save()
  c.beginPath()
  c.rect(222, 38, 290, 102)
  c.clip()
  c.translate(0, -47)
  world(c, sites[id], 62, t * 0.17, !t)
  c.restore()
  for (let y = 38; y < 140; y++) {
    const cut = Math.floor((140 - y) / 6)
    r(c, 222, y, cut, 1, ink)
    r(c, 222 + cut, y, 5, 1, panel)
  }
  r(c, 222, 140, 290, 2, rule)
  c.save()
  c.translate(371, 88 + R(3 * Math.sin(2 * t)))
  c.scale(3, 3)
  mutantArt(c, id, 0, 0, t)
  c.restore()
}

function synergy(c, id) {
  const starter = starters[id]
  if (!starter) return text(c, 'Field notes', 238, 207, mint)
  const [left, right] = freightPairs.find(([l, r]) => l === starter || r === starter)
  const partner = starter === left ? right : left
  text(c, 'Freight', 238, 207, mint)
  let x = 494
  for (const stamp of [partner, starter]) {
    const name = freightItems[stamp][0]
    text(c, name, x, 207, mint, 1, 'right')
    x -= 6 * name.length + 11
    freightIcon(c, stamp, x, 210)
    if (stamp === partner) {
      text(c, '+', x - 21, 207, fog)
      x -= 31
    }
  }
}

// Same view at departure, on a find and while inspecting either pilot.
// Keep existing pairs distinct from pairs that need the highlighted find.
export function notebook(c, p, id, offer = false) {
  const level = p ? mutationRank(p, id) : 0
  const list = links.filter(([a, b]) => a === id || b === id)
  const held = (k) => !!p && hasMutation(p, k)
  const mate = ([a, b]) => (a === id ? b : a)
  list.sort((a, b) => Number(held(mate(b))) - Number(held(mate(a))))
  r(c, 222, 38, 290, 222, panel)
  type(c, mutations[id][0], 236, 47)
  text(c, level ? 'Rank ' + level + '/3' : offer ? 'New' : 'Ranks', 495, 49, sun, 1, 'right')
  for (let i = 0; i < 2; i++) {
    const y = 67 + i * 15,
      got = level >= i + 2,
      next = offer && level === i + 1
    const col = got ? mint : next ? sun : fog
    r(c, 236, y - 2, 13, 11, col)
    text(c, i + 2, 240, y, ink)
    text(c, ranks[id][i], 255, y, got || next ? col : cream)
  }
  r(c, 236, 97, 259, 1, rule)
  for (const [i, pair] of list.entries()) {
    const [, , name, desc] = pair
    const other = mate(pair),
      y = 106 + i * 30
    const ready = held(other),
      active = ready && !!level
    const col = active ? mint : ready && offer ? sun : cream
    c.save()
    c.translate(244, y + 8)
    c.scale(0.7, 0.7)
    mutantArt(c, other, 0, 0, 0)
    c.restore()
    text(c, mutations[other][0], 260, y, col)
    text(
      c,
      (active ? 'On / ' : ready && offer ? 'New / ' : '') + name,
      495,
      y,
      ready ? col : sun,
      1,
      'right',
    )
    text(c, desc, 260, y + 12, ready ? cream : fog)
  }
}
export function comboNotes(c, g, p, path, t) {
  text(c, 'Combos', 244, 165, path.color)
  r(c, 288, 168, 206, 1, rule)
  const { gene, cargo } = path
  for (let i = 0; i < 2; i++) {
    const y = 179 + i * 37
    const active = i ? !!g.cargo?.[cargo] : hasMutation(p, gene)
    const name = i ? freightItems[cargo][0] : mutations[gene][0]
    if (i) freightIcon(c, cargo, 260, y + 15)
    else mutantArt(c, gene, 260, y + 15, t)
    text(c, name, 282, y + 4, active ? mint : cream)
    if (active) text(c, 'Active', 494, y + 4, mint, 1, 'right')
    text(c, path.combo[i], 282, y + 17, fog)
  }
}

function weaponNotes(c, g, p, path, t) {
  const offset = { twin: 0, maul: -11, saw: -11, rail: -10 }
  at(c, 368, 85, 4, () => {
    c.translate(offset[p.gun] ?? -9, 0)
    drawWeapon(c, p.gun, t, 0, false, finishId(p.look, 'weapon'), path)
  })
  text(c, path.desc, 367, 136, cream, 1, 'center')
  comboNotes(c, g, p, path, t)
}

export function mutantMenu(c, a) {
  const pilot = a.mutantPilot
  const ids = mutationKeys
  const id = ids[a.cursor]
  const fitted = a.mutations[pilot] || 'plain'
  const [title, first, second, tip, follow] = mutations[id]
  const t = a.opts.calm ? 0 : a.t
  const inspect = a.inspectMutation
  const p = inspect ? a.g.players[pilot] : null
  const path = pathFor(p)
  const hasSet = inspect && carried(p).length > 0
  const relics = inspect && a.g.heirlooms?.length
  r(c, 0, 0, 512, 288, ink)
  r(c, 0, 37, 512, 1, rule)
  r(c, 222, 38, 290, 250, panel)
  backButton(c, a)
  if (a.two) {
    if (inspect) {
      action(c, a, 'KeyQ', 'P' + (pilot + 1), 45, 7, 42, 23, pilot ? 'primary' : 'active')
      // One tap flips the inspected seat without leaving the build.
      for (let i = 0; i < 4; i++) r(c, 78 + i, 14 + i, 1, 7 - 2 * i, ink)
    } else {
      r(c, 46, 11, 21, 14, pilot ? sun : mint)
      text(c, 'P' + (pilot + 1), 51, 15, ink)
    }
  }
  type(c, path ? 'Pilot build' : 'Mutations', !a.two ? 46 : inspect ? 95 : 75, 13)
  if (inspect) text(c, 'Carried   ' + carried(p).length + ' / 6', 238, 15, cream)
  else text(c, 'Fitted  ' + mutations[fitted][0], 238, 15, mint)
  if (id !== 'plain')
    action(c, a, 'KeyB', a.mixPage ? 'Field notes' : 'Ranks + mixes', 390, 7, 110, 23)
  const step = relics ? 30 : 34
  for (const [i, key] of ids.entries()) {
    const y = 42 + i * step,
      hot = i === a.cursor
    if (hot) blade(c, 10, y, 216, step - 2)
    if (!i && path)
      at(c, p.gun === 'twin' ? 32 : 22, y + 14, 1, () =>
        drawWeapon(c, p.gun, t, 0, false, finishId(p.look, 'weapon'), path))
    else mutantArt(c, key, 32, y + 14, 0)
    const n = inspect && i ? mutationRank(p, key) : 0
    type(
      c,
      !i && path ? path.name : mutations[key][0],
      53,
      y + 9,
      hot ? ink : !i && path ? path.color :
        n || (!inspect && key === fitted) || (inspect && !i && !hasSet) ? mint : cream,
    )
    for (let j = 0; j < n; j++) r(c, 53 + 9 * j, y + 23, 7, 2, hot ? ink : mint)
    bound(a, i, 10, y, 216, step)
  }
  if (path && id === 'plain') weaponNotes(c, a.g, p, path, t)
  else if (a.mixPage && id !== 'plain') notebook(c, p, id)
  else {
    showcase(c, id, t)
    if (!inspect) bound(a, null, 232, 38, 280, 102, 'Enter')
    type(c, title, 238, 150)
    text(c, first, 238, 168)
    text(
      c,
      id === 'boiler' && inspect && mutationRank(p, id) > 1
        ? 'Jump at one third heat to vent.'
        : second,
      238,
      181,
    )
    r(c, 238, 197, 256, 1, rule)
    synergy(c, id)
    text(c, tip, 238, 222)
    text(c, follow, 238, 235)
    if (mastery[id]) text(c, mastery[id], 238, 248, sun)
  }
  if (relics) action(c, a, 'KeyX', 'Heirlooms', 12, 257, 198, 23)
  if (!inspect) {
    const label = id === fitted ? 'Keep' : id === 'plain' ? 'Remove mutation' : 'Equip ' + title
    action(c, a, 'Enter', label, 238, 260, 256, 22, 'primary')
  }
}
