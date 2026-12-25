import { hasMutation, mutationRank } from './mutations.js'
import { rect, disk, line, ring, mint, cream, gold, dark, clamp, R } from './ink.js'

export const spoilsFor = {
  loom: ['mantle', 'shears'],
  bells: ['clapper', 'choir'],
  mint: ['fist', 'crown'],
}
export const heirlooms = {
  mantle: [
    'Moth Mantle',
    'Fire down to load one extra air jump.',
    'That leap sheds seeking needles.',
  ],
  shears: ['Silver Shears', 'Kick to set blades at your height.', 'Fire to snip the entire lane.'],
  clapper: [
    'Molten Clapper',
    'Hold fire to wind a burning hammer.',
    'Release to hurl it through crowds.',
  ],
  choir: ['Choir Bell', 'Your core sends out three rings.', 'Shots crossing a ring split in two.'],
  fist: ["King's Knuckle", 'Hits charge a giant gold fist.', 'Kick to punch through a whole line.'],
  crown: ['Prism Crown', 'Kills and boss hits shed crystals.', 'Grab one to rain spears on foes.'],
}

const { sin, cos, PI, min, max, abs, hypot } = Math
const hot = '#ff7737',
  ice = '#9eeaff',
  rose = '#ff91bf',
  purple = '#c3a5ff'
const owns = (g, id) => g.heirlooms?.includes(id)
const active = (e) => e.hp > 0 && !e.shroud && !e.object && e.warn <= 0
const tint = (p) => (p.id ? gold : mint)
const point = ({ x, y }) => ({ x, y })

// Only ownership persists across legs. Each pilot manages one charge of
// each artifact. The bell rings and loose crystals are shared by the crew.
export function setupHeirlooms(g) {
  g.treasury = g.heirlooms?.length
    ? {
        gems: [],
        seats: g.players.map(() => ({
          wing: 'folded',
          heat: 0,
          coins: 0,
          levy: 0,
          next: 0,
        })),
      }
    : null
}
const seat = (g, p) => g.treasury?.seats[p.id]

// Called after coyote time and the regular double jump have priority.
// The normal jump still consumes the buffer and activates every jump item.
export function useWing(g, p) {
  const s = seat(g, p)
  if (p.ground || s?.wing !== 'ready') return false
  s.wing = 'open'
  return true
}

function jump(g, p, a) {
  const s = seat(g, p)
  if (s?.wing !== 'open') return
  s.wing = 'spent'
  const n = 5 + (g.cargo?.moth || 0) + (p.host && hasMutation(p, 'wraith') ? 2 : 0)
  for (let i = 0; i < n; i++) {
    a.round(g, p, p.x, p.y, PI / 2 + ((i - (n - 1) / 2) * 3) / n, 325, 16, 'spark', {
      smart: true,
      through: 1,
      banks: 1,
      tint: ice,
      source: 'needleFan',
    })
  }
  a.ring(g, p.x, p.y, 28, mint)
}
function land(g, p) {
  const s = seat(g, p)
  if (s) s.wing = 'folded'
}
function fire(g, p, b) {
  const s = seat(g, p)
  if (!s || b.echo) return
  if (owns(g, 'mantle') && s.wing === 'folded' && !p.ground && sin(b.a) > 0.65) s.wing = 'ready'
  if (s.cut && !s.cut.at) {
    s.cut.at = g.clock + 0.08
    s.cut.seen = []
  }
}
function kick(g, p, a) {
  const s = seat(g, p)
  if (!s) return
  if (owns(g, 'shears')) s.cut = { y: p.y, until: g.clock + 4 }
  if (!s.coins) return
  const target = a.nearest(g, p, 146, active)
  const dir = target ? a.angle(p, target) : p.angle
  s.fist = { ...point(p), dir, coins: s.coins, seen: [], end: g.clock + 0.84 }
  s.coins = 0
  a.sound(g, 'slam', p.x)
}
function gem(g, e) {
  const bank = g.treasury.gems
  if (bank.length === 6) bank.shift()
  bank.push({
    x: clamp(e.x, g.left + 4, g.right - 4),
    y: clamp(e.y - 16, g.ceiling + 5, 220),
    end: g.clock + 4,
  })
}
function kill(g, p, e) {
  if (owns(g, 'crown') && activeDrop(e)) gem(g, e)
}
function activeDrop(e) {
  return !e.boss && !e.object
}
function hit(g, b, e) {
  const s = seat(g, b.p)
  // One stamp per trigger, even with Buckshot, Backfire, or orbitals.
  if (!s || !b.volley || b.volley.stamped || e.shroud || e.warn > 0 || e.object) return
  b.volley.stamped = true
  if (owns(g, 'fist')) s.coins = min(5, s.coins + 1)
  if (owns(g, 'crown') && e.boss && e.hp > 0 && g.clock >= s.next && ++s.levy >= 4) {
    s.levy = 0
    s.next = g.clock + 0.8
    gem(g, e)
  }
}
function after(g, p, u, a) {
  const s = seat(g, p)
  if (!s) return
  if (owns(g, 'choir') && u.special && p.coreCD === p.coreMax && p.coreMax > 0) {
    s.bell = { ...point(p), start: g.clock }
  }
  if (!owns(g, 'clapper')) return
  const vent = p.graft?.lock > 0 && hasMutation(p, 'boiler')
  if (u.fire && !vent) {
    s.heat = min(1, s.heat + a.dt)
    s.aim = p.angle
    s.focus = p.graft?.hole ? point(p.graft.hole) : null
  } else {
    if (s.heat >= 0.3 || (s.heat && vent)) {
      const dir = s.focus ? a.angle(p, s.focus) : s.aim
      s.hammer = { ...point(p), dir, power: vent ? 1 : s.heat, seen: [], end: g.clock + 0.97 }
      a.sound(g, 'rail', p.x)
      a.ring(g, p.x, p.y, 18, hot)
    }
    s.heat = 0
    s.focus = null
  }
}

export const heirloomHooks = { jump, land, fire, kick, kill, hit, after }
function snip(g, p, o, a) {
  if (!o.at || o.at > g.clock) return g.clock < o.until
  const progress = min(1, (g.clock - o.at) / 0.38)
  const length = (g.right - g.left) / 2
  const center = g.left + length
  const width = 10 + (g.cargo?.claw || 0) * 2
  o.left = g.left + length * progress
  o.right = g.right - length * progress
  for (const e of g.foes) {
    if (!active(e) || !a.inside(g, e) || o.seen.includes(e.uid)) continue
    if (abs(e.y - o.y) > width + e.r || min(abs(e.x - o.left), abs(e.x - o.right)) > e.r + 10)
      continue
    o.seen.push(e.uid)
    a.damage(g, e, 78, p, 'snip')
    if (g.m.ice) e.ice = max(e.ice, 0.95)
    a.burst(g, e.x, e.y, ice, 4)
  }
  if (progress < 1) return true
  a.ring(g, center, o.y, 22, rose)
  // The two shades meet at the same place as the blades.
  if (hasMutation(p, 'echo'))
    for (const d of [-1, 1])
      a.round(g, p, center, o.y, d < 0 ? PI : 0, 506, 27, 'spark', {
        through: 3,
        banks: g.m.bounce ? 2 : 0,
        tint: rose,
        source: 'crosscut',
      })
  return false
}

function fly(g, p, o, a, hammer) {
  const r = hammer ? 7 + 6 * o.power : 7 + o.coins
  const speed = hammer ? 481 : 620
  o.x += a.dt * speed * cos(o.dir)
  o.y += a.dt * speed * sin(o.dir)
  for (const e of g.foes) {
    if (!active(e) || !a.inside(g, e) || o.seen.includes(e.uid) || a.dist(o, e) > e.r + r) continue
    o.seen.push(e.uid)
    if (hammer) {
      e.burn = max(e.burn, 2.1)
      e.litBy = p
      a.damage(g, e, 32 + o.power * 53, p, 'clapper')
      a.ring(g, e.x, e.y, 24, hot)
    } else {
      a.damage(g, e, 22 + 14 * o.coins, p, 'fist')
      a.burst(g, e.x, e.y, gold, 6)
      if (g.cargo?.coin && o.seen.length === 1)
        for (let i = 0; i <= g.cargo.coin; i++)
          a.round(g, p, e.x, e.y, o.dir + (i - g.cargo.coin / 2) * 0.58, 410, 12, 'spark', {
            hits: [e.uid],
            banks: 2,
            tint: gold,
            source: 'dividend',
          })
    }
  }
  if (
    g.clock >= o.end ||
    o.x < g.left - r ||
    o.x > g.right + r ||
    o.y < g.ceiling - r ||
    o.y > 244 + r
  ) {
    if (!hammer && !o.back && hasMutation(p, 'scrap')) {
      o.x = clamp(o.x, g.left, g.right)
      o.y = clamp(o.y, g.ceiling, 234)
      o.back = true
      o.dir = a.angle(o, p)
      o.end = g.clock + 0.81
      o.seen = []
      o.coins = Math.ceil(o.coins / 2)
      return true
    }
    return false
  }
  return true
}

const beat = 0.81
function chorus(g, p, o, a) {
  const n = (g.clock - o.start) / beat
  if (n >= 3) return false
  const strike = Math.floor(n)
  if (o.strike !== strike) {
    o.strike = strike
    o.notes = 9 + mutationRank(p, 'arsenal') * 3
    a.sound(g, 'pickup', o.x)
  }
  o.r = 9 + (n - strike) * (158 + 10 * (g.cargo?.drum || 0))
  // Copy the actual round after flight, including curves and ricochets.
  // A pellet can ring only once even where two pilots' pulses overlap.
  for (const b of g.shots) {
    if (!o.notes) break
    if (!b.main || b.remove || b.sung || !b.p.hp) continue
    const v = hypot(b.vx, b.vy)
    if (abs(a.dist(b, o) - o.r) > b.r + v * a.dt * 0.6 + 3) continue
    const twin = a.round(
      g,
      b.p,
      b.x,
      b.y,
      Math.atan2(b.vy, b.vx) + 0.065 * (o.notes % 2 ? -1 : 1),
      v,
      min(43, b.d * 0.65),
      b.kind === 'maul' ? 'spark' : b.kind,
      {
        through: b.through,
        gravity: b.gravity,
        r: b.r,
        banks: b.banks,
        smart: b.smart,
        boomer: b.boomer,
        life: max(0.25, b.life - b.t),
        hits: b.hits.slice(),
        source: 'chorus',
        tint: gold,
      },
    )
    if (!twin) break
    o.notes--
    b.sung = true
    a.ring(g, b.x, b.y, 8, gold)
  }
  return true
}
function collectGems(g, a) {
  const tray = g.treasury
  tray.gems = tray.gems.filter((o) => {
    if (g.clock >= o.end || o.x < g.cam - 8) return false
    if (o.end - g.clock > 3.8) return true
    let distance = Infinity,
      pilot
    for (const p of g.players) {
      if (!p.hp) continue
      const d = a.dist(p, o)
      const reach = 54 + 19 * (g.cargo?.magnet || 0) + (p.host && hasMutation(p, 'wraith') ? 54 : 0)
      if (d < reach && d < distance) {
        pilot = p
        distance = d
      }
    }
    if (!pilot) return true
    o.x += (pilot.x - o.x) * 0.21
    o.y += (pilot.y - o.y) * 0.21
    if (distance > 17) return true
    const foes = g.foes.filter((e) => active(e) && a.inside(g, e))
    foes.sort((e, f) => a.dist(e, pilot) - a.dist(f, pilot))
    const count = 3 + (g.cargo?.prism || 0)
    for (let i = 0; i < count; i++) {
      const e = foes[i % foes.length] || pilot
      const x = clamp(e.x + 21 * (i - (count - 1) / 2), g.left, g.right)
      const y = max(g.ceiling, 29 - g.lift)
      const dir = foes.length ? Math.atan2(e.y - y, e.x - x) : PI / 2
      a.round(g, pilot, x, y, dir, 600, 21, 'rail', {
        r: 3,
        smart: true,
        through: 2,
        banks: g.m.bounce ? 1 : 0,
        tint: purple,
        source: 'prismRain',
      })
    }
    a.sound(g, 'pickup', pilot.x)
    a.burst(g, pilot.x, pilot.y, purple, 7)
    return false
  })
}

export function tickHeirlooms(g, a) {
  const h = g.treasury
  if (!h) return
  for (const p of g.players) {
    const s = seat(g, p)
    if (!p.hp) {
      s.cut = s.hammer = s.fist = s.bell = null
      s.heat = 0
      s.wing = 'folded'
      continue
    }
    if (s.cut && !snip(g, p, s.cut, a)) s.cut = null
    if (s.hammer && !fly(g, p, s.hammer, a, true)) s.hammer = null
    if (s.fist && !fly(g, p, s.fist, a, false)) s.fist = null
    if (s.bell && !chorus(g, p, s.bell, a)) s.bell = null
  }
  if (h.gems.length) collectGems(g, a)
}
function showCut(c, g, cut, t) {
  const y = cut.y
  for (const d of [-1, 1]) {
    const x = d > 0 ? (cut.left ?? g.left + 4) : (cut.right ?? g.right - 4)
    const tilt = cut.left == null ? 4 : 2 + R(2 * sin(39 * t))
    for (const s of [-1, 1]) {
      line(c, x - d * 4 - 1, y - 2 * s - 1, x + d * 11 - 1, y + tilt * s - 1, dark, 3)
      line(c, x - d * 4, y - 2 * s, x + d * 11, y + tilt * s, cream)
      disk(c, x - d * 6, y - s * 4, 3, dark)
      ring(c, x - d * 6, y - s * 4, 2, rose)
    }
    disk(c, x, y, 1, gold)
  }
}
function showHammer(c, x, y, angle, power) {
  c.save()
  c.translate(R(x), R(y))
  c.rotate(angle)
  rect(c, -2, -1, 5, 13, dark)
  rect(c, -1, 2, 3, 9, gold)
  rect(c, -8, -5, 17, 10, dark)
  rect(c, -7, -4, 15, 7, '#943c24')
  rect(c, -7, -4, 15, 2, hot)
  for (const d of [-1, 1]) {
    rect(c, d * 6 - 1, -4, 3, 8, gold)
    rect(c, d * 6 - 1, -4, 3, 2, cream)
  }
  rect(c, -2, -2, 5, 5, hot)
  rect(c, -1, -1, 3, 3, power > 0.8 ? cream : gold)
  c.restore()
}
function showFist(c, f) {
  const d = cos(f.dir) < 0 ? -1 : 1
  const x = R(f.x),
    y = R(f.y)
  for (const i of [-6, 0, 6]) {
    line(c, x, y + i, x - cos(f.dir) * 23, y + i - sin(f.dir) * 23, gold + '9c')
  }
  rect(c, x - 8, y - 7, 17, 15, dark)
  rect(c, x - 7, y - 6, 15, 13, '#bf561b')
  rect(c, x - 7, y - 6, 15, 8, gold)
  for (const i of [-6, -2, 2, 6]) {
    rect(c, x + d * 6 - 4, y + i - 2, 9, 5, dark)
    rect(c, x + d * 6 - 3, y + i - 1, 7, 3, gold)
    rect(c, x + d * 7 - 2, y + i - 1, 5, 1, cream)
  }
  rect(c, x - d * 3 - 5, y - 8, 11, 7, dark)
  rect(c, x - d * 3 - 4, y - 7, 9, 5, gold)
  rect(c, x - d * 3 - 3, y - 7, 7, 1, cream)
  disk(c, x - d * 3, y + 1, 3, dark)
  disk(c, x - d * 3, y + 1, 2, f.back ? mint : purple)
}

export function drawHeirlooms(c, g, t = 0) {
  if (!g.treasury) return
  for (const gem of g.treasury.gems) {
    const { x, y } = gem
    const Y = y + 2 * sin(5 * t + x)
    for (let i = -5; i <= 5; i++) {
      const w = 4 - Math.floor(abs(i) * 0.8)
      rect(c, x - w - 1, Y + i, 2 * w + 3, 1, dark)
      rect(c, x - w, Y + i, 2 * w + 1, 1, purple)
      rect(c, x - w, Y + i, w, 1, '#874abb')
    }
    gleam(c, x + 1, Y - 2, cream)
    rect(c, x - 2, Y - 7, 5, 1, gold)
  }
  for (const p of g.players) {
    const s = seat(g, p)
    if (!p.hp || !s) continue
    if (s.wing === 'ready') {
      for (const d of [-1, 1]) {
        const x = p.x + 9 * d
        const y = p.y + R(2 * sin(13 * t))
        for (let j = 0; j < 3; j++) {
          line(c, x - 1, y + j * 2 - 1, x + d * (7 - j * 2) - 1, y + j * 3 - 6, dark, 3)
          line(c, x, y + j * 2, x + d * (7 - j * 2), y + j * 3 - 5, j ? mint : cream)
        }
      }
    }
    if (s.cut) showCut(c, g, s.cut, t)
    if (s.bell?.r) {
      const { x, y, r } = s.bell
      for (let i = 0; i < 24; i++) {
        const theta = (i * PI) / 12 + t * 0.22
        line(
          c,
          x + r * cos(theta),
          y + r * sin(theta),
          x + r * cos(theta + 0.14),
          y + r * sin(theta + 0.14),
          i % 3 ? tint(p) + '8d' : cream,
        )
      }
      disk(c, x, y + 2, 3, dark)
      disk(c, x, y + 2, 2, gold)
      rect(c, x - 4, y - 4, 9, 7, dark)
      rect(c, x - 3, y - 3, 7, 5, gold)
      rect(c, x - 5, y, 11, 2, cream)
    }
    if (s.hammer) {
      const { x, y, power, dir } = s.hammer
      line(c, x, y, x - 20 * cos(dir), y - 20 * sin(dir), hot + '97', 3)
      showHammer(c, x, y, t * 18, power)
    } else if (s.heat >= 0.3) {
      const alpha = t * 6
      showHammer(c, p.x + 18 * cos(alpha), p.y + 15 * sin(alpha), alpha - PI / 2, s.heat)
    }
    if (s.coins) {
      const dir = p.face || 1
      for (let i = 0; i < s.coins; i++) {
        const x = p.x - dir * (14 + i * 3),
          y = p.y + 5 + 2 * sin(t * 8 + i)
        rect(c, x - 1, y - 3, 3, 6, dark)
        rect(c, x, y - 2, 1, 4, s.coins === 5 ? cream : gold)
      }
    }
    if (s.fist) showFist(c, s.fist)
  }
}
// Each motif lives on the same 23 px stamp as the route rewards.
// The mantle, bell and crown are folded at the middle column.
const palette = {
  '#': dark,
  w: cream,
  m: mint,
  s: '#377787',
  d: '#24465d',
  a: ice,
  g: gold,
  h: '#d06326',
  b: '#7e3730',
  f: hot,
  y: '#fff675',
  p: rose,
  v: '#8a3b9d',
  u: purple,
  l: '#54317a',
}
const fold = (rows) => rows.map((row) => row + [...row.slice(0, -1)].reverse().join(''))
const designs = {
  mantle: fold([
    '........#..',
    '.......#w##',
    '.####...#m#',
    '#wmmm##..##',
    '#mssmmm##.#',
    '#ms##ssmm##',
    '#m#wp##ss#g',
    '#s#ppv#sm#y',
    '.#s##smm#wg',
    '.#smmmd#p#y',
    '..##dd#pp#g',
    '...###wmd#h',
    '..#wmmmd#s#',
    '.#msssm#sm#',
    '.#s##md#sw#',
    '.#pvm#dsw#.',
    '..###dmw#..',
    '...#dmw#...',
    '..#ww##....',
    '..###......',
  ]),
  shears: [
    '.#.................#.',
    '.##...............##.',
    '.#w#.............#w#.',
    '.#wa#...........#wa#.',
    '..#wa#.........#wa#..',
    '..#was#.......#was#..',
    '...#was#.....#was#...',
    '....#was#...#was#....',
    '.....#was#.#was#.....',
    '......#wa##was#......',
    '.......##ggg##.......',
    '........#gyh#........',
    '...######hhb######...',
    '..#wpppv#ss#vpppw#...',
    '.#wp###pp##pp###pw#..',
    '#wp#...#pvvp#...#pw#.',
    '#pp#...#v##v#...#pp#.',
    '#pv#..#v#..#v#..#vp#.',
    '.#pv##v#....#v##vp#..',
    '..#vvv#......#vvv#...',
    '...###........###....',
  ],
  clapper: [
    '..........###........',
    '.........#wyw#.......',
    '........#wygg##......',
    '.......#wygh#gg##....',
    '......#wygh#gbbyw#...',
    '.......#yh#gbyyggh#..',
    '........##gbwyghbgh#.',
    '.........#byyfh#fgh#.',
    '.........#ygfh#fgyw#.',
    '........#gg#b#fggh#..',
    '.......#yy#h##ggb#...',
    '......#yg#.f.#hb#....',
    '.....#yg#..y.#bf#....',
    '....#yg#.....#f#..f..',
    '...#bg#..f...#f#..y..',
    '..#hh#...y....y......',
    '.#ygh#..f........f...',
    '#gyg#.......f....y...',
    '#gh#........y........',
    '.##..................',
  ],
  choir: fold([
    '.........##',
    '........#wy',
    '........#g#',
    '........#hy',
    '......##www',
    '..#..#wyggg',
    '.#g##wggghh',
    '#g#.#yghbgg',
    '#y#.#yghyy#',
    '#g#.#yghgy#',
    '.#g##ggbbgg',
    '..##gyhbfbb',
    '...#ggbfyyf',
    '..#ggbyffff',
    '.#wwwwwwwww',
    '.#ggggggggg',
    '..###hhhhhh',
    '.....####hh',
    '........#yg',
    '.........#h',
    '..........#',
  ]),
  fist: [
    '......####.####......',
    '..####wygg#wygg#.....',
    '.#wyy#yyyh#yygh####..',
    '.#yyg#gggh#gggh#wyw#.',
    '.#ygg#ghhh#ghhh#ygg#.',
    '.#ghh#hhhb#hhhb#ghh#.',
    '.#hbb#bbb##bbb##hhb#.',
    '..###gggghggghghbbb#.',
    '.#wwwwwwggghhggg###..',
    '#wyyyyygh#bggghhgh#..',
    '#yggggghb#gg#hhggh#..',
    '#gg#####bgg#uhhghh#..',
    '#ghhhggggg#wp#ghhb#..',
    '.#ggggghhh#pu#hhb#...',
    '..#hhhhhhgh##hhb#....',
    '...#bbbgggghhhb#.....',
    '...#wwwwwwwwwww#.....',
    '...#gghh#upu#gg#.....',
    '...#hhhb#vvv#hh#.....',
    '....###########......',
  ],
  crown: fold([
    '..........#',
    '.........#w',
    '....#...#wu',
    '...#w#..#pu',
    '...#u#...#v',
    '.#..#....#w',
    '#w#.#y#.#wy',
    '#y#.#yg##yg',
    '#g###gg#ygh',
    '#gywyg#hgh#',
    '.#gghhggh#w',
    '.#gh##gg#wu',
    '.#g#up#y#up',
    '..#hvv#gg#v',
    '..#bbbbbhg#',
    '..#wwwwwwww',
    '..#gggyhggh',
    '...#hhhhhhh',
    '....#######',
  ]),
}
const stamps = Object.fromEntries(
  Object.entries(designs).map(([id, rows]) => {
    const dots = []
    for (const [y, row] of rows.entries())
      for (const [x, ch] of [...row].entries())
        if (palette[ch])
          dots.push([x - Math.floor(row.length / 2), y - Math.floor(rows.length / 2), palette[ch]])
    return [id, dots]
  }),
)
function gleam(c, x, y, col) {
  rect(c, x - 1, y, 3, 1, col)
  rect(c, x, y - 2, 1, 5, col)
  rect(c, x, y, 1, 1, cream)
}
export function heirloomIcon(c, id, x, y, t = 0) {
  for (const [dx, dy, col] of stamps[id] || []) rect(c, x + dx, y + dy, 1, 1, col)
  if (sin(t * 4) > 0.58) gleam(c, x + 9, y - 9, cream)
}
