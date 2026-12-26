import { random, clamp, rect, line, disk, ring, label, cream, mint, gold, dark } from './ink.js'
import { bosses, mods } from './catalog.js'
import { addFoe, fit } from './run.js'

export const incidents = {
  whale: ['Brass whale', 'Catch the falling gold.'],
  star: ['Wish star', 'Catch it for a free part.'],
  storm: ['Gilt storm', 'Shots turn into gold.'],
  pirates: ['Sky pirates', 'Wreck both for a redraw.'],
}
const ids = Object.keys(incidents)
const { sin, cos, hypot, min, max, PI } = Math
const wishes = [
  'shock',
  'flak',
  'ice',
  'chain',
  'ember',
  'skip',
  'stomp',
  'impact',
  'jet',
  'orbit',
  'echo',
  'pierce',
  'steal',
]
const violet = '#c489ff',
  bronze = '#bd6029'
const distance = (a, b) => hypot(a.x - b.x, a.y - b.y)

// One private, repeatable lottery per outdoor leg. Do not consume the
// encounter, ticket, or gun-spread stream to schedule a surprise.
export function prepareIncident(g) {
  g.incident = null
  if (g.level < 2 || g.arena || bosses.includes(g.job)) return
  const rng = random((g.seed ^ Math.imul(g.level, 0x517cc1b7) ^ 0xcab55fbd) >>> 0)
  // Advance the generator before the decision so adjacent seeds are not clustered.
  rng()
  rng()
  if (rng() >= 1 / 3) return
  const id = ids[Math.floor(rng() * ids.length)]
  g.incident = { id, at: 2.15 + rng() * 2.65, t: 0, pick: rng(), points: 0 }
}
const length = { whale: 5.55, star: 4.2, storm: 3.75, pirates: 6.6 }
function announce(g, message) {
  if (g.toastT > 0) return
  g.toast = message
  g.toastT = 2.05
}
function startIncident(g, s, a) {
  let [title, hint] = incidents[s.id]
  if (s.id === 'pirates' && g.line?.union) hint = 'Wreck both for 22 scrap.'
  announce(g, title + '  ' + hint)
  a.sound(g, 'whistle', g.cam + 233)
  if (s.id === 'whale') {
    s.cargo = []
    s.next = 0.42
  }
  if (s.id === 'star') {
    const pool = wishes.filter((k) => !g.m[k])
    s.part = pool[Math.floor(s.pick * pool.length)] || null
  }
  if (s.id === 'pirates') {
    // Attach the flags to ordinary, kickable enemies. A kill by either
    // pilot counts. A pirate left behind by the camera does not.
    const saved = g.rng
    const left = g.left ?? g.cam + 8,
      right = g.right ?? g.cam + 504
    const pack = s.pick < 0.5 ? ['wisp', 'wasp'] : ['kite', 'wasp']
    s.flags = pack.map((kind, i) => {
      const e = addFoe(g, kind, right - (right - left) * (i ? 0.12 : 0.42), i ? 117 : 69)
      e.warn = 0.72 + i * 0.35
      e.cd = 0.66
      return e.uid
    })
    g.rng = saved
  }
}

function coins(g, p, a, n) {
  g.scrap += n
  a.pop(g, p.x, p.y - 23, '+' + n, gold)
  a.sound(g, 'pickup', p.x)
}
function whale(g, s, living, a) {
  s.x = g.cam + 554 - s.t * 141
  s.y = 72 - g.lift + 9 * sin(s.t * 3)
  if (s.next < 3.65 && s.t >= s.next) {
    s.cargo.push({ x: s.x, y: s.y + 10, vy: 24, t: 0 })
    s.next += 0.28
  }
  for (const b of s.cargo) {
    b.t += a.dt
    b.vy += a.dt * 198
    b.y = Math.min(231, b.y + b.vy * a.dt)
    const p = living.find((q) => q.hp > 0 && distance(q, b) < (g.pup === 1 ? 125 : 26))
    if (p) {
      coins(g, p, a, 3)
      a.burst(g, b.x, b.y, gold, 5)
      b.t = 4
    }
  }
  s.cargo = s.cargo.filter((b) => b.t < 2.3)
}
function star(g, s, living, a) {
  s.x = g.cam + 506 - s.t * 122
  s.y = 118 - g.lift + 32 * sin(s.t * 3)
  const p = living.find((q) => q.hp > 0 && distance(q, s) < 24)
  if (!p) return
  if (s.part && !g.m[s.part]) {
    fit(g, s.part)
    a.pop(g, p.x, p.y - 17, mods[s.part][0], mint)
  } else coins(g, p, a, 22)
  a.ring(g, p.x, p.y, 44, gold)
  a.burst(g, p.x, p.y, cream, 14)
  a.sound(g, 'heal', p.x)
  g.incident = null
}
function pirates(g, s, living, a) {
  s.flags = s.flags.filter((id) => {
    const target = g.foes.find((e) => e.uid === id)
    return !target || target.hp > 0
  })
  if (s.flags.length) return
  const p = living.find((q) => q.hp > 0)
  if (!p) return
  if (g.line?.union) coins(g, p, a, 22)
  else {
    g.freeRoll++
    a.pop(g, p.x, p.y - 20, 'FREE REDRAW', mint)
    a.sound(g, 'pickup', p.x)
  }
  a.burst(g, p.x, p.y, mint, 10)
  g.incident = null
}
function storm(g, s, living, a) {
  // Three strikes with a fixed cash cap, even on a screen full of rounds.
  const count = Math.floor(s.t / 1.13)
  if (count < 1 || count === (s.strikes || 0)) return
  s.strikes = count
  a.sound(g, 'rail', g.cam + 242)
  const p = living.find((q) => q.hp > 0)
  if (!p) return
  let n = 0
  for (const b of g.enemy) {
    if (b.remove || b.x < g.cam || b.x > g.cam + 512 || b.y + g.lift < 20 || b.y + g.lift > 244)
      continue
    b.remove = true
    a.ray(g, b.x, 30 - g.lift, b.x, b.y, gold)
    a.burst(g, b.x, b.y, gold, 4)
    a.round(g, p, b.x, b.y, Math.atan2(-b.vy, -b.vx), 348, 36, 'spark', { smart: true })
    n++
  }
  // A quiet sky still sends down a single friendly bolt.
  if (!n) {
    const target = a.nearest(g, p, 400, (e) => !e.object)
    const x = target?.x ?? p.x
    a.round(g, p, x, 37 - g.lift, PI / 2, 337, 48, 'spark', { smart: true })
    a.burst(g, x, 42 - g.lift, gold, 8)
  }
  const take = min(24 - s.points, max(2, n * 3))
  s.points += take
  if (take) coins(g, p, a, take)
}
const run = { whale, star, pirates, storm }
export function tickIncident(g, living, a) {
  const s = g.incident
  if (!s || g.finish || g.clock < s.at) return
  if (!s.t) {
    // Keep the start of an active raid readable before introducing a target.
    if (g.raidEvent) return
    startIncident(g, s, a)
  }
  s.t += a.dt
  if (s.t > length[s.id]) {
    g.incident = null
    return
  }
  run[s.id](g, s, living, a)
}
export function drawIncident(c, g, t, prompts) {
  const s = g.incident
  if (!s || !s.t || g.finish) return
  render(c, g, s, prompts)
}
// The whale is a segmented brass airship. Its jointed flukes and propeller
// keep moving as the cargo hatch spills loose coins onto the train.
const hull = `
............#########.........................
........####aaawwyyyy####.....................
.....###yaawwwwwaaayyyooo####.................
...##yyawwyyaaayyyyoooooorrrr###..............
..#yawwyoooo#ooorrrrrrrrrrrrrrro###...........
.#ywwyoorrrr#rrrxxxxxxrrr#rrrrooooy##.........
#yaayorrrrrr#rrx##aaa##xx#roooooyyyyy###......
#yyoorr####r#rx#aswwssa#x#oyyyyyyaaaayyy###...
#yoor#xwwox##rx#swtthhs#x#yaaaayyyyyyoooorr##.
#yrrr#xxoo##rrx#sthhiih#x#yyyyoooorrrrxxxxxxx#
#orrro####roorx#asshhsa#x#oorrrrxxxxxx#######.
#raaaayyyyyyyoo##yaaaa##x#rrrrxx######........
#awwwwaaayyyyooo#xxxxx#rrrxxxx##..............
.##aaaaaawwyyyyyooooorrrrxxx##................
...###wwaawaaayyyoorrrrxxx##..................
......#####aaayyrrrxxx####....................
...........###########........................
`
  .trim()
  .split(/\s+/)
const paint = {
  '#': dark,
  x: '#592844',
  r: '#9a4934',
  o: bronze,
  y: gold,
  a: '#ffdf87',
  w: cream,
  s: '#b1d9e7',
  h: '#247ec9',
  t: '#69eef3',
  i: '#52427a',
}
function band(c, x, y, X, Y, col, w) {
  line(c, x - 1, y - 1, X - 1, Y - 1, dark, w + 2)
  line(c, x, y, X, Y, col, w)
}
function brass(c, s) {
  const { x, y, t } = s
  if (x > -30) {
    const lift = 4 * sin(t * 6)
    band(c, x + 16, y - 1, x + 27, y + lift, bronze, 4)
    for (let i of [-1, 1]) band(c, x + 26, y + lift, x + 34, y + lift + i * 8, gold, 3)
    const v = 6 * sin(t * 38)
    band(c, x + 30, y + lift - v, x + 30, y + lift + v, cream, 1)
    band(c, x - 10, y - 6, x - 10, y - 12, bronze, 4)
    for (let i = 0; i < 3; i++) {
      const h = (t * 19 + 5 * i) % 15
      disk(
        c,
        x - 8 + h * 0.52,
        y - 13 - h,
        1 + Math.floor(h / 4),
        i & 1 ? '#ffe6b98c' : '#fff7d4bc',
      )
    }
    for (let j = 0; j < hull.length; j++) {
      const row = hull[j]
      for (let i = 0; i < row.length; i++)
        if (row[i] !== '.') rect(c, x - 25 + i, y - 7 + j, 1, 1, paint[row[i]])
    }
    const u = 3 * sin(t * 8)
    band(c, x, y + 5, x + 9, y + 9 + u, gold, 3)
    band(c, x + 5, y + 8 + u * 0.6, x + 10, y + 11 + u, bronze, 2)
  }
  for (const b of s.cargo) {
    const w = 1 + Math.floor(4 * Math.abs(cos(b.t * 10)))
    for (let j = -5; j <= 5; j++) {
      const half = Math.round(w * Math.sqrt(1 - (j / 5.4) ** 2))
      rect(c, b.x - half - 1, b.y + j, half * 2 + 3, 1, dark)
      if (Math.abs(j) < 5) rect(c, b.x - half, b.y + j, half * 2 + 1, 1, j > 2 ? bronze : gold)
    }
    rect(c, b.x - w + 1, b.y - 2, 1, 4, cream)
    rect(c, b.x, b.y - 2, 1, 5, bronze)
  }
}
function spark(c, x, y, size, col) {
  for (let k = -size; k <= size; k++) {
    const half = Math.round(size * (1 - Math.sqrt(Math.abs(k) / size)) ** 2)
    rect(c, x - half, y + k, 1 + 2 * half, 1, col)
  }
}
function render(c, g, s, prompts) {
  const { x, y, t } = s
  if (s.id === 'whale') brass(c, s)
  if (s.id === 'star') {
    for (let j = 8; j > 0; j--) {
      const h = t - j * 0.05
      const yy = 118 - g.lift + 32 * sin(h * 3)
      disk(c, x + j * 6, yy, 5 - Math.ceil(j / 2), j % 2 ? violet : mint)
    }
    const r = 13 + Math.round(2 * sin(t * 8))
    ring(c, x, y, 19, gold)
    spark(c, x, y, r + 2, dark)
    spark(c, x, y, r, gold)
    spark(c, x, y, r - 4, cream)
    // A vertical patrol lane can cover the whole approach. The leading
    // edge is clear of the star's trail when the top label can't fit.
    if (prompts) prompts.push({ word: 'CATCH', x, y: y - 30, other: x - 40, row: y - 3, color: cream })
    else label(c, 'CATCH', x, y - 30, cream)
  }
  if (s.id === 'pirates') {
    for (let id of s.flags) {
      const e = g.foes.find((v) => v.uid === id)
      if (!e) continue
      const X = e.x,
        Y = max(38 - g.lift, e.y - e.r - 35)
      line(c, X - 7, Y, X - 7, Y + 17, dark, 2)
      for (let i = 0; i < 16; i++) rect(c, X - 7 + i, Y + sin(i * 0.28 + t * 9), 1, 12, dark)
      disk(c, X, Y + 5, 4, cream)
      for (const d of [-2, 2]) disk(c, X + d, Y + 5, 1, dark)
      rect(c, X - 1, Y + 8, 3, 1, dark)
    }
    const word = 'FLAGS ' + s.flags.length + '  ' + Math.ceil(length.pirates - t) + 'S'
    if (prompts) prompts.push({
      word, x: g.cam + 256, y: 33 - g.lift,
      other: g.cam + 256, row: 58 - g.lift, color: gold,
    })
    else label(c, word, g.cam + 256, 29 - g.lift, gold)
  }
  if (s.id === 'storm') {
    const f = (t / 1.13) % 1
    for (let i = 0; i < 8; i++) {
      const X = g.cam + 32 + i * 64,
        Y = 42 - g.lift + 3 * cos(i * 2 + t * 5)
      for (let j = -2; j <= 2; j++) {
        const r = 10 - Math.abs(j) * 2
        disk(c, X + 9 * j, Y, r, dark)
        disk(c, X + 9 * j, Y - 1, r - 1, f > 0.87 ? cream : '#996291')
        disk(c, X + 9 * j, Y + 1, r - 2, f > 0.87 ? gold : '#55315a')
      }
      line(c, X - 22, Y + 6, X + 22, Y + 6, gold, 2)
      if (f > 0.82) {
        line(c, X + 3, Y, X - 2, Y + 8, cream, 2)
        line(c, X - 2, Y + 8, X + 2, Y + 8, cream, 2)
        line(c, X + 2, Y + 8, X - 2, Y + 15, cream, 2)
      }
      spark(c, X + sin(t * 6 + i) * 15, Y + 10 + f * 14, 3, gold)
    }
    for (const b of g.enemy)
      if (!b.remove && b.y + g.lift > 20 && b.x >= g.cam && b.x < g.cam + 512)
        ring(c, b.x, b.y, b.r + 4, gold)
  }
}
