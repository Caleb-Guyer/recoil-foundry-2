import {
  canStamp,
  canvas,
  clamp,
  gold,
  cream,
  red,
  mint,
  dark,
  line,
  rect,
  disk,
  ring,
} from './ink.js'
import { adapt, decide, signal } from './instinct.js'
// This catalog is imported when building run.js's initial stat tables.
// Queue primitive feedback here so the module stays independent of run.js.
function effect(g, type, x, y, col, n, dur, x2 = 0, y2 = 0) {
  g.fx.push({ type, x, y, col, n, dur, life: dur, x2, y2 })
}
function burst(g, x, y, col, n) {
  effect(g, 'burst', x, y, col, n, 0.33)
}
function sound(g, name, x) {
  g.sounds.push([name, clamp((x - g.cam - 256) / 285, -1, 1), 1])
}

// name, field tip, base health, collision radius, flyer, resting height
export const beasts = {
  jelly: ['Bell jar', 'Read the pulse. Mint center is safe.', 50, 12, true, 232],
  spore: ['Puffcap', 'Leave the marked ledge or pop the cap.', 67, 12, false, 233],
  wisp: ['Starling', 'Step off the line after it locks on.', 43, 11, true, 232],
  geode: ['Rock tumbler', 'Jump the roll. Dodge the shards.', 91, 13, false, 231],
  rotor: ['Dynamo', 'Break its link by killing either end.', 54, 12, true, 232],
  fox: ['Foxfire', 'Jump the slash or duck under its arc.', 58, 11, false, 234],
  bunker: ['Ironclad', 'Flank it or fire above the shield.', 92, 14, false, 231],
  stitch: ['Patchwork', 'Hit the medic to interrupt a repair.', 44, 10, true, 232],
}

const { sin, cos, hypot, PI, abs, min, max, sign, round, atan2 } = Math
const timings = {
  // warning, rest, horizontal reach
  jelly: [0.7, 1.58, 91],
  spore: [0.48, 1.95, 255],
  wisp: [0.69, 1.58, 238],
  geode: [0.73, 1.9, 268],
  rotor: [0.94, 1.96, 202],
  fox: [0.45, 1.76, 162],
  bunker: [0.73, 2, 315],
  stitch: [0.8, 1.75, 260],
}
const point = (x, y) => ({ x, y })
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y)
const lerp = (a, b, f) => a + (b - a) * f
const elapsed = (e) => (e.duration ? clamp(1 - e.cd / e.duration, 0, 1) : 0)
// Veterans and adaptive tactics leave a half second to read a committed attack,
// even in Rush Hour, Overtime, or when an ice effect ends mid-warning.
const minimumTell = 0.52
export function windTime(e, seconds) {
  return e.veteran || e.plan || e.ambush ? max(seconds, minimumTell * max(1, e.rate)) : seconds
}
export function tickPatrol(e, dt, warning) {
  e.rate = dt * 60
  if (e.veteran && !e.deployed) {
    e.deployed = true
    e.cd = min(e.cd, 0.09 + 0.085 * (e.uid % 4))
  }
  const elapsed =
    (e.veteran || e.plan || e.ambush) && warning ? min(dt, e.duration / (minimumTell * 60)) : dt
  e.cd = max(0, e.cd - elapsed)
  e.time += dt
}
function phase(e, mode, secs) {
  e.mode = mode
  e.duration = e.cd = secs
  e.wind = 0
  e.vx = e.vy = 0
}
function rest(e, delay = timings[e.kind][1]) {
  phase(e, 'idle', (delay + (e.uid % 4) * 0.07) * (e.elite ? 0.82 : 1))
  e.ally = 0
  e.twin = null
  e.plan = null
}

// Do not keep a reference to another actor in a saved run. Drones may
// target each other, and target IDs naturally expire on the next stage.
function ally(g, e) {
  return g.foes.find((f) => f.uid === e.ally && f.hp > 0 && !(f.warn > 0))
}
function friend(g, e, repair, rescue = null) {
  let pick = null,
    best = Infinity
  for (const f of g.foes) {
    if (
      f === e ||
      f.object ||
      f.boss ||
      f.hp <= 0 ||
      f.warn > 0 ||
      f.x < g.cam + 5 ||
      f.x > g.right
    )
      continue
    const d = dist(e, f)
    if (d > 213) continue
    if (repair) {
      if (f.kind === 'stitch' || f.hp >= f.max || (f.mended || 0) >= f.max * 0.3) continue
    } else if (d < 55) continue
    const score = rescue
      ? dist(f, rescue) + (f.hp / f.max) * 22
      : repair
        ? d * 0.4 + (f.hp / f.max) * 100
        : abs(d - 147) + (f.fly ? 43 : 0)
    if (score < best) {
      pick = f
      best = score
    }
  }
  return pick
}

export function beastDamage(g, e, dmg, p, src) {
  // Melee, damage-over-time and shots from above can bypass the iron apron.
  if (e.kind === 'bunker' && e.mode === 'idle' && src === 'shot' && p) {
    if ((p.x - e.x) * e.face > 0 && p.y > e.y - 46) {
      if (!e.hitT) burst(g, e.x + e.face * 12, e.y, cream, 3)
      return dmg * 0.38
    }
  }
  if (e.kind === 'stitch' && e.mode === 'wind' && e.ally && src !== 'burn' && dmg > 0) {
    burst(g, e.x, e.y, mint, 5)
    rest(e, 1.2)
  }
  return dmg
}

// Art follows the enemy and its attack timer, including time slowed by ice.
export function drawBeast(c, e, t) {
  sprite(c, e, t)
}
export function drawBeastField(c, g, e, t) {
  field(c, g, e, t)
}
export function stepBeast(g, e, p, dt, attack) {
  advance(g, e, p, dt, attack)
}

// Each glyph is one pixel. The moving parts below are registered to the
// same local pivots as their combat hitboxes.
const palette = {
  '#': dark,
  x: '#362344',
  d: '#5d3551',
  n: '#435278',
  b: '#6485a7',
  s: '#b1d4df',
  R: '#80203f',
  r: '#bd3c45',
  f: red,
  o: '#ff8a38',
  y: gold,
  a: '#ffec99',
  w: cream,
  m: mint,
  k: '#0f8981',
  t: '#59dbff',
  h: '#267abc',
  i: '#3e3899',
  v: '#a766e6',
  l: '#ddb0fb',
  p: '#ff6494',
  P: '#ffbfd0',
  u: '#badc54',
  g: '#428f55',
  G: '#205154',
}
function stamp(pattern) {
  const runs = []
  for (const [j, row] of pattern.trim().split(/\s+/).entries()) {
    for (let i = 0, end; i < row.length; i = end) {
      const c = row[i]
      end = i + 1
      while (row[end] === c) end++
      if (c !== '.') runs.push([i, j, end - i, c])
    }
  }
  return (c, x, y, flash) => {
    x = round(x)
    y = round(y)
    for (const [i, j, w, k] of runs)
      rect(c, x + i, y + j, w, 1, k !== '#' && flash ? cream : palette[k])
  }
}
const hood = stamp(`
........#######........
......##ttwwttt##......
....##ttwwttthhht##....
...#mwwtmmththhihhh#...
..#twwthmttihiiihhhv#..
..#tttthhhiii###iihv#..
.#mthhiiii###rrr##ivv#.
.#mhiivv##rroayyo#vvl#.
#thiivl#x#foawayo#vilv#
#hhivll#x#fyooyo#x#vlv#
#iiviliv##rrrrr#x##vil#
#viiviiiv########ivvvv#
.##vviihhhtttthhiivv##.
...###ivvvvvillvv###...
......###########......
`)
const cap = stamp(`
........#####.........
......##ypppo##.......
....##wwpppfoff##.....
...#ywwopprrfoyff#....
..#yyporrffrraaofr#...
.#ppofrrffforryorr#...
.#worrryofrrrfrrRRr#..
#oorffawworrRRRRRxx#..
#rrffroyorRRxxxx###g#.
#rRrrrrRRxx##gggggug#.
#RRx#####ggguuuuuug#..
.#gggguuuuugGGGGG##...
..##uugGGG#######.....
....######............
`)
const stem = stamp(`
..##yyyyo####...
.#ywwysb#xnnn#..
#ywwysb#x#yaay#.
#syysbn#x#ooyo#.
#snnbnn#xxx###..
.#GggGG####bn#..
..##GGGgggbnn#..
....#########...
`)
const wing = stamp(`
##...............
#w##.............
.#ww##...........
.#sywa###........
..#syyyya###.....
...#booyaayy####.
...##nnoooyyyyn##
...#bbsssaoynnn##
....##bbbooyyyn#.
.....#ssnbboooy#.
......###nbbbon#.
........###nno#..
...........###...
`)
const helm = stamp(`
......###..........
....##aya##......#.
...#yawsyoy#...##y#
..#asssbyoo####ayo#
.#ysbbbn###yaaoyo#.
.#ysnnn#rrfrrroo##.
#oxnxx#rfaayfo#x#..
#bnxx#xfyawoyf#y#..
#nxxx#xrfffoor#y#..
.#xooy#xrrrrr#yo#..
..#ynno######yo#...
...#xnsbbnoooo#....
....##nxxxxxx#.....
......#######......
`)
const crystal = stamp(`
.......##...............
......#lt#........#.....
......#wtv#.....##t#....
.....#lwlv#....#ttt#....
.....#ltivv#..#whhv#....
.#...#llviv#.#tthiv#....
#t###vvviiiv#ttihv#.....
#ltth#iviixihhhvi#..##..
.#ltthiixivvivi##.##tt#.
.#vihhixxvliiix###tth#..
..#vvix#xlvhixxiihhh#...
...####xiixxxxxivivv#...
.......##xxx########....
.........###............
`)
const rock = stamp(`
.....#######.......
...##sbbnnbb##.....
..#bsnnxxxnnbn#....
.#bnxxiiivxxnnb#...
#bnxiillviii#nn#...
#snxillvvvv##xn#...
#bnxvvvii##oyo#n#..
#nnxiiv##yawwwo##
#nnxii#x#oyyaao#
.#nxxxx#x######.
..##nxx##xxnns#.
....##nnbbsbb#..
......#######...
`)
const nacelle = stamp(`
....########.........
..##swwwwsss##.......
.#nsbbbssbbooo##.....
#sbbbnnhh#xxooo##....
#bbnnnhhh#xfyyo###...
#bnnnhhhi#xfawo#nn##.
#nxxxxxii#xfyyo#bnsn#
.#bsbnnnnn#####bbnn#.
..##sbbbnnnnnnn###...
....############.....
`)
const mask = stamp(`
..###..........##..
..#ys##......##yw#.
..#srpy######yprw#.
..#wrrsswwwwsrrsw#.
..#wwswyyrryywsww#.
.#wsrwwsrrrswwwrw#.
.#sfr#wwrrrww#rfs#.
.#sww##wsyss##wws#.
#www#yy#www#yy#www#
.#sw#rof#w#for#ws#.
..#wwwsswwwsswww#..
...#srww###wwrs#...
....##sww#wws##....
......##sss##......
........###........
`)
const foxbody = stamp(`
..###########.....
.#oyyyyooooor###..
#yfoorrrrrrrfooo#.
#orRRRrRxxrrrfoo#.
.#rxx#bbnnxxrrr#..
..##xnsssbbbxxn#..
....###########...
`)
const tank = stamp(`
...........####..........
.......####assa##........
.....##bbbysyyyo#........
....#bnnnnboorrro##......
..##bnxxxxx####rro#......
.#bbnxx#xx#royo#o##......
#sbbnnx#xx#fawo#o#.......
#bnnnnn#xx#ryyo#n#.......
#nxxxnnn#####x#nnn#......
#bsssbnbbbbnnnnnbb#......
#nsbnnn##ssssssnn#.......
.#######xnnnnnn##........
.#bsbbbnnxxxxxxb#........
..##############.........
`)
const plate = stamp(`
....#####...
...#ywyyo#..
..#yyoooy#..
.#nssbbbny#.
.#nnbnnnsb#.
.#nnsbbbns#.
.#ooyyyyoo#.
.#yyy#x#yy#.
.#bon###ns#.
.#bbnnxnsb#.
.#nnbnnnsb#.
.#bnnnnsbb#.
.#bnsssbny#.
.#yooyyooy#.
.#xyyoooo#..
.#xxnnbby#..
.#bbbxxns#..
#obssnsbyy#.
#yoyyyoooy#.
.#########..
`)
const ambulance = stamp(`
.....#######.....
...##sswwwws##...
..#swwwwrrwwws#..
.#bwwwwwffwwwss#.
.#bwwwwffffwwss#.
.#sbwwwwffwwssb#.
#obbbwssrrssbboo#
#yonbnsssssbnnoy#
.#yo#########oy#.
..##xx#fyyyf#n#..
..#nbx#oywayo##..
...#nx#rrrro#s#..
....##xxxxx##b#..
......#######....
`)

function stroke(c, x, y, X, Y, w, col) {
  line(c, x - 1, y - 1, X - 1, Y - 1, dark, w + 2)
  line(c, x, y, X, Y, col, w)
}
function eye(c, x, y, t, w) {
  if (!w) return
  const a = 1 + round(w * (2 + abs(sin(t * 21))))
  disk(c, x, y, 2, red)
  line(c, x - a, y, x + a, y, cream)
  line(c, x, y - a, x, y + a, cream)
}
// Rotate a prepainted pixel plate, not individual strokes. This prevents
// rotating crystals from showing seams between adjacent rows.
const geodeFaces = []
function foldedGeode(c, flash) {
  const draw = (ctx) => {
    crystal(ctx, -11, -10, flash)
    rock(ctx, -8, -4, flash)
  }
  if (!canStamp(c)) return draw(c)
  const key = Number(flash)
  if (!geodeFaces[key]) {
    geodeFaces[key] = canvas(24, 24, (ctx) => {
      ctx.translate(12, 12)
      draw(ctx)
    })
  }
  c.imageSmoothingEnabled = false
  c.drawImage(geodeFaces[key], -12, -12)
}
function sprite(c, e, t) {
  t = e.time ?? t
  const f = e.flash > 0,
    w = e.wind || 0,
    bob = round(sin(t * 6)),
    facing = e.face === -1 ? -1 : 1
  c.save()
  c.scale(facing, 1)
  switch (e.kind) {
    case 'jelly': {
      const squash = round(2 * sin(t * 4.5) + 2 * w)
      for (let i = -2; i <= 2; i++) {
        let x = i * 4,
          y = 3 + squash
        for (let j = 1; j <= 3; j++) {
          const u = i * 4 + sin(t * 6 + j + 2 * i) * j * 0.97,
            v = 5 + j * (3 - 0.31 * abs(i))
          stroke(c, x, y, u, v, 1, f ? cream : j === 2 ? palette.v : palette.t)
          x = u
          y = v
        }
        disk(c, x, y, 2, dark)
        disk(c, x, y, 1, w ? gold : mint)
      }
      hood(c, -11, -11 + squash, f)
      eye(c, 3, -3 + squash, t, w)
      break
    }
    case 'spore': {
      const y = round(2 * w + sin(t * 8))
      for (const i of [-1, 1]) {
        const n = i * round(1.2 * sin(t * 15))
        stroke(c, i * 3, 2, i * 7 + n, 7, 3, palette.g)
        rect(c, i * 7 + n - 2, 7, 6, 4, dark)
        rect(c, i * 7 + n - 1, 8, 4, 2, palette.u)
      }
      stem(c, -8, -1 + y, f)
      cap(c, -11, -13 + y, f)
      if (w) for (let i = 0; i < 3; i++) disk(c, -6 + i * 6, -11 + y - w * 7 + (i % 2), 1, cream)
      eye(c, 4, y + 2, t, w)
      break
    }
    case 'wisp': {
      const dive = e.mode === 'dive'
      const lift = round(2 * sin(t * 17))
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        c.translate(-4, bob - 2)
        c.rotate((dive ? 0.82 : 0.17 + w * 0.17) + lift * 0.09)
        wing(c, -14, -8, f)
        c.restore()
      }
      stroke(c, 0, -8 + bob, 0, 9 + bob, 1, gold)
      disk(c, 0, 11 + bob, 2, dark)
      disk(c, 0, 11 + bob, 1, cream)
      helm(c, -9, bob - 7, f)
      eye(c, 2, bob, t, w)
      break
    }
    case 'geode': {
      const rolling = e.mode === 'roll'
      // The crystal folds into its shell as it rolls. A whole number of
      // turns along the committed path brings it back upright at the split.
      disk(c, 0, 0, 12, dark)
      disk(c, 0, 0, 11, palette.i)
      if (rolling) {
        const travel = abs((e.to?.x ?? 0) - (e.from?.x ?? 0))
        const turns = max(1, round(travel / (2 * PI * 12)))
        c.rotate(2 * PI * turns * elapsed(e))
        foldedGeode(c, f)
      } else {
        const y = round(w * 2 + sin(t * 10))
        crystal(c, -13, y - 15, f)
        rock(c, -8, y - 3, f)
        eye(c, 5, 4 + y, t, w)
      }
      break
    }
    case 'rotor': {
      stroke(c, -9, bob - 2, -15, bob + 1, 2, palette.t)
      nacelle(c, -8, bob - 3, f)
      const spin = t * 7 + w * 8
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * PI * 2) / 3
        const dx = (d) => round(-4 + d * cos(a)),
          dy = (d) => round(-3 + d * sin(a))
        stroke(c, dx(2), dy(2), dx(10), dy(10), 2, palette.s)
        stroke(c, dx(9), dy(9), dx(13), dy(13), 2, palette.o)
      }
      disk(c, -3, -2, 4, dark)
      disk(c, -3, -2, 3, palette.b)
      disk(c, -3, -2, 1, gold)
      eye(c, 4, bob + 2, t, w)
      break
    }
    case 'fox': {
      const rush = e.mode === 'rush'
      for (let i = -1; i <= 1; i++) {
        const dx = -13 + i * 3,
          dy = -4 - i * 4 + round(sin(t * 9 + i))
        stroke(c, -5, 2, dx, dy, 3, palette.r)
        stroke(c, dx, dy, dx - 2, dy - 3, 2, cream)
      }
      for (let i of [-1, 1]) {
        const gait = i * (rush ? 3 : round(sin(t * 22) * 2))
        stroke(c, i * 5, 2, i * 5 + gait, 7, 2, palette.o)
        rect(c, i * 5 + gait - 1, 8, 5, 2, dark)
      }
      foxbody(c, -9, -2 + bob, f)
      mask(c, -4, -11 + (rush ? 3 : bob), f)
      eye(c, 7, -3 + bob, t, w)
      break
    }
    case 'bunker': {
      const shut = e.mode === 'idle'
      const y = bob - 4
      rect(c, -12, 4, 24, 9, dark)
      rect(c, -11, 6, 22, 6, palette.n)
      for (let i = -8; i < 10; i += 6) {
        disk(c, i, 8, 3, dark)
        disk(c, i, 8, 2, palette.b)
        rect(c, i + sin(t * 7), 8 + cos(t * 7), 1, 1, palette.s)
      }
      tank(c, -12, y - 5, f)
      stroke(c, 3, y + 7, 12, y + 7, 4, palette.n)
      plate(c, shut ? 3 : -14, shut ? -9 : -13 + round(5 * w), f)
      if (!shut) eye(c, 15, y + 9, t, w)
      break
    }
    case 'stitch': {
      for (let i of [-1, 1]) {
        const y = bob + round(1.5 * sin(t * 12 + i))
        stroke(c, i * 4, y - 2, i * 11, y - 5, 2, palette.r)
        stroke(c, i * 11 - 4, y - 5, i * 11 + 4, y - 5, 1, palette.s)
        stroke(c, i * 11 - 3, y - 3, i * 11 + 3, y - 3, 1, palette.t)
        stroke(c, i * 3, 4, i * 6, y + 8, 1, palette.b)
        rect(c, i * 6 - 1, y + 7, 3, 3, dark)
        rect(c, i * 6, y + 8, 1, 1, mint)
      }
      ambulance(c, -8, bob - 8, f)
      eye(c, 2, bob + 2, t, w)
      break
    }
  }
  c.restore()
}
function dotted(a, b, c, col, spacing = 9) {
  const count = min(90, max(1, round(dist(a, b) / spacing)))
  for (let i = 0; i <= count; i++) {
    const x = lerp(a.x, b.x, i / count),
      y = lerp(a.y, b.y, i / count)
    rect(c, x - 1, y - 1, 5, 4, dark)
    rect(c, x, y, 3, 2, col)
  }
}
function zone(c, a, r, col) {
  const n = max(12, round(r * 0.63))
  for (let i = 0; i < n; i++) {
    const x = a.x + r * cos((i * PI * 2) / n),
      y = a.y + r * sin((i * PI * 2) / n)
    rect(c, x - 1, y - 1, 4, 4, dark)
    rect(c, x, y, 2, 2, col)
  }
}
function podField(c, e, a, b, f) {
  const rc = e.elite ? 47 : 34
  zone(c, b, rc, e.mode === 'wind' ? gold : f < 0.85 ? red : cream)
  if (e.mode !== 'pod') return
  const u = min(1, f * 2),
    x = lerp(a.x, b.x, u),
    y = lerp(a.y, b.y, u) - 4 * u * (1 - u) * 55
  disk(c, x, y, 6, dark)
  disk(c, x, y - 1, 5, f > 0.8 ? cream : palette.p)
  disk(c, x - 1, y - 2, 2, cream)
  if (f > 0.5) ring(c, b.x, b.y, round(rc * (1 - f) * 2), red)
}
function podTarget(g, x, y) {
  let floor = 244
  for (const tile of g.tiles) {
    if (x < tile.x || x > tile.x + tile.w || tile.y < y + 7) continue
    floor = min(floor, tile.y)
  }
  return point(x, floor - 5)
}
function spread(e) {
  if (e.crossfire) return e.crossfire
  return e.kind === 'bunker' ? (e.elite ? [-0.27, 0, 0.27] : [-0.135, 0.135]) : [0]
}
// Warnings and motion use this same curve, including the return stroke.
function path(e, u) {
  return point(
    lerp(e.from.x, e.to.x, u),
    lerp(e.from.y, e.to.y, u) + 4 * u * (1 - u) * (e.plan?.arc || 0),
  )
}
function drawPath(c, e, col, trail = false) {
  if (!e.plan?.arc) {
    if (trail) line(c, e.from.x, e.from.y, e.x, e.y, cream)
    else dotted(e.from, e.to, c, col)
    return
  }
  const n = max(8, round((dist(e.from, e.to) + abs(e.plan.arc) * 1.6) / 8))
  let prev = e.from
  for (let i = 0; i <= n; i++) {
    const p = path(e, (i / n) * (trail ? elapsed(e) : 1))
    if (trail) line(c, prev.x, prev.y, p.x, p.y, cream)
    else {
      rect(c, p.x - 1, p.y - 1, 5, 4, dark)
      rect(c, p.x, p.y, 3, 2, col)
    }
    prev = p
  }
}
// The inward wave stops before the mint eye. Both radii include space
// for the width of the damaging rim.
const pulseRadius = (e, u) => (e.plan?.pull ? lerp(pulseSize(e), 36, u) : pulseSize(e) * u)
function field(c, g, e, t) {
  if (
    e.hp <= 0 ||
    e.mode === 'idle' ||
    !e.from ||
    !e.to ||
    e.x < g.cam - 24 ||
    e.x > min(g.right + 22, g.cam + 525)
  )
    return
  const { mode, from: a, to: b, wind } = e
  const col = wind > 0.75 ? cream : red,
    f = elapsed(e)
  switch (e.kind) {
    case 'jelly': {
      const center = e.plan?.origin || e
      const { x, y } = center
      if (mode === 'wind') {
        zone(c, center, pulseSize(e), col)
        if (e.plan) {
          const dir = e.plan.pull ? 1 : -1
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const r = pulseRadius(e, (f * 2) % 1)
            const X = x + dx * r,
              Y = y + dy * r
            for (const side of [-1, 1]) {
              const a = X + dir * dx * 6 + side * dy * 5,
                b = Y + dir * dy * 6 + side * dx * 5
              line(c, a, b, X, Y, dark, 3)
              line(c, a, b, X, Y, gold, 2)
            }
          }
        }
      }
      if (e.plan?.pull) zone(c, center, 24, mint)
      if (mode === 'pulse') {
        const r = round(pulseRadius(e, f))
        ring(c, x, y, r, dark, 4)
        ring(c, x + 1, y + 1, r, red, 2)
        ring(c, x + 2, y + 2, r, cream)
      }
      break
    }
    case 'spore': {
      podField(c, e, a, b, f)
      if (e.twin) podField(c, e, a, e.twin, f)
      break
    }
    case 'wisp':
      if (mode === 'wind') {
        drawPath(c, e, col)
        ring(c, b.x, b.y, round(19 - wind * 9), dark, 2)
        ring(c, b.x + 1, b.y + 1, round(19 - wind * 9), col)
      } else if (mode === 'dive') {
        if (!e.plan?.arc) line(c, a.x, a.y, e.x, e.y, gold, 2)
        drawPath(c, e, col, true)
      }
      break
    case 'geode':
      if (mode === 'wind') dotted(a, b, c, col)
      if (mode === 'split')
        for (const k of shards(e)) dotted(e, point(e.x + cos(k) * 88, e.y + sin(k) * 88), c, col)
      break
    case 'rotor':
      if (mode === 'wind') {
        const joint = e.plan?.joint
        if (joint) {
          dotted(a, joint, c, col, 7)
          dotted(joint, b, c, col, 7)
          ring(c, joint.x, joint.y, 6, dark, 3)
          ring(c, joint.x + 1, joint.y + 1, 6, gold)
        } else dotted(a, b, c, col, 7)
        ring(c, b.x, b.y, 6, dark, 3)
        ring(c, b.x + 1, b.y + 1, 6, col)
        const [start, end, u] = !joint
          ? [a, b, wind]
          : wind < 0.5
            ? [a, joint, wind * 2]
            : [joint, b, wind * 2 - 1]
        const x = lerp(start.x, end.x, u),
          y = lerp(start.y, end.y, u)
        disk(c, x, y, 3, red)
        disk(c, x, y, 1, cream)
      }
      break
    case 'fox':
      if (mode === 'wind') {
        // This silhouette signals the swap point without obscuring a pilot.
        for (const side of [-1, 1]) {
          stroke(c, b.x + side * 9, b.y, b.x + side * 7, b.y - 11, 1, col)
          stroke(c, b.x + side * 7, b.y - 11, b.x + side * 3, b.y - 4, 1, col)
          rect(c, b.x + side * 4 - 1, b.y + 1, 3, 2, red)
        }
      }
      if (mode === 'draw') drawPath(c, e, col)
      if (mode === 'rush') drawPath(c, e, col, true)
      break
    case 'bunker':
    case 'stitch':
      if (mode === 'wind') {
        if (e.ally) {
          const patient = ally(g, e)
          if (patient) {
            dotted(e, patient, c, mint)
            const x = lerp(e.x, patient.x, wind),
              y = lerp(e.y, patient.y, wind)
            rect(c, x - 4, y - 1, 9, 3, cream)
            rect(c, x - 1, y - 4, 3, 9, cream)
          }
        } else {
          const dir = atan2(b.y - a.y, b.x - a.x),
            range = e.crossfire ? 315 : clamp(dist(a, b) + 28, 60, 315)
          for (const offset of spread(e)) {
            const angle = dir + offset
            const y = sin(angle)
            const len =
              e.crossfire && y !== 0 ? min(range, (y > 0 ? 244 - a.y : 34 - a.y) / y) : range
            dotted(a, point(a.x + cos(angle) * len, a.y + y * len), c, col)
          }
        }
      }
      break
  }
}
function idle(g, e, p, dt, lo, hi) {
  const u = e.uid % 4,
    clock = e.time,
    dx = p.x - e.x,
    side = sign(dx) || e.face
  let x = p.x,
    y = e.ground,
    speed = 78
  switch (e.kind) {
    case 'jelly':
      x += 18 * sin(clock * 2)
      y = clamp(p.y - 32, 67, 188) + 9 * sin(clock * 4)
      speed = 102
      break
    case 'spore':
      x -= side * (157 + 26 * cos(clock * 2))
      speed = 48
      break
    case 'wisp':
      x -= side * (104 + 38 * sin(clock * 2))
      y = 65 + 19 * sin(clock * 4)
      speed = 141
      break
    case 'geode':
      x -= side * 137
      speed = 58
      break
    case 'rotor':
      x += 72 * sin(clock * 2)
      y = 99 + 29 * sin(clock * 3)
      speed = 110
      break
    case 'fox':
      x -= side * (68 + 23 * sin(clock * 6))
      speed = 116
      break
    case 'bunker':
      // The shield turns slowly enough for a passing pilot to hit the back.
      if (side !== e.face) {
        e.pivot = (e.pivot || 0) + dt
        if (e.pivot > 0.72) e.face = side
      } else e.pivot = 0
      x -= e.face * 79
      speed = 42
      break
    case 'stitch': {
      const target = friend(g, e, true)
      x = target ? target.x + 20 * cos(clock * 4) : p.x - side * 148
      y = target ? clamp(target.y - 61, 53, 167) : 115 + 42 * cos(clock * 2)
      speed = 90
      break
    }
  }
  let vx = clamp((clamp(x, lo, hi) - e.x) * 3, -speed, speed)
  let vy = (y - e.y) * 4
  for (const f of g.foes) {
    if (f === e || f.hp <= 0 || abs(f.x - e.x) > 39 || abs(f.y - e.y) > 37) continue
    const n = max(0, e.r + f.r + 6 - dist(f, e))
    if (!n) continue
    if (e.fly && f.fly) vy += (sign(e.y - f.y) || 1) * n * 6
    else {
      let away = sign(e.x - f.x) || (e.uid < f.uid ? -1 : 1)
      if (f.x < lo + 9) away = 1
      if (f.x > hi - 9) away = -1
      vx += away * n * 10
    }
  }
  const rate = min(1, dt * 12)
  e.vx = lerp(e.vx, clamp(vx, -speed, speed), rate)
  e.vy = lerp(e.vy, clamp(vy, -136, 136), rate)
  e.x = clamp(e.x + e.vx * dt, lo, hi)
  e.y = e.fly ? clamp(e.y + e.vy * dt, 47, 233) : e.ground
  if (e.kind !== 'bunker') e.face = side
  e.angle = atan2(p.y - e.y, p.x - e.x)
  const [delay, , reach] = timings[e.kind]
  if (
    e.cd > 0 ||
    abs(dx) > (e.veteran && e.kind === 'jelly' ? pulseSize(e) : reach) ||
    e.x < g.cam + 6
  )
    return
  if (e.kind === 'jelly' && dist(p, e) > (e.veteran ? pulseSize(e) + 5 : 93)) return
  if (e.kind === 'wisp' && dist(p, e) < 48) return
  // Prevent packs from starting simultaneous, visually indistinguishable tells.
  if (
    g.foes.some(
      (f) => f !== e && f.hp > 0 && f.kind === e.kind && f.mode === 'wind' && abs(f.x - e.x) < 169,
    )
  )
    return
  const read = adapt(g, e, p)
  e.plan = read ? {} : null
  phase(e, 'wind', windTime(e, delay))
  e.wind = 0.05
  e.face = side
  e.ally = 0
  e.twin = null
  e.crossfire = null
  e.back = false
  e.from = point(e.x, e.y)
  e.to = point(clamp(p.x, lo, hi), clamp(p.y, 40, 233))
  const partner =
    (e.veteran || read) && g.players.find((q) => q !== p && q.hp > 0 && q.x >= lo && q.x <= hi)
  if (read) {
    signal(g, e, commit(g, e, p, partner, read, side, lo, hi))
    // Spare pods and wire sockets use the same placement rules as usual.
    if (e.kind !== 'spore' && e.kind !== 'rotor') return
  }
  switch (e.kind) {
    case 'spore': {
      // Plant on the ledge the player is using. The pod follows a fixed arc
      // and remains disarmable by taking out the owner before it bursts.
      if (!read) e.to = podTarget(g, e.to.x, p.y)
      if (e.veteran) {
        // The second pod covers a partner or a route ahead. Leave room to stand
        // between the two outlines even when the pilot is against a wall.
        const gap = e.elite ? 140 : 114
        const dir = sign(p.vx) || -side
        const u = e.to.x + dir * gap
        const candidate = partner && podTarget(g, partner.x, partner.y)
        if (candidate && dist(candidate, e.to) >= gap) e.twin = candidate
        else {
          const x = u >= lo && u <= hi ? u : e.to.x - dir * gap
          if (x >= lo && x <= hi) e.twin = podTarget(g, x, p.y)
        }
      }
      break
    }
    case 'geode':
      e.to = point(clamp(p.x + side * 56, lo, hi), e.ground)
      break
    case 'rotor': {
      // A veteran draws a wire in front of a runner rather than simply
      // choosing the closest socket behind them.
      const link = !read && e.veteran && abs(p.vx) > 45
      const f = !link && friend(g, e, false)
      e.ally = f?.uid || 0
      // Fix the line to the marked socket. Do not track a moving pilot.
      e.to = f
        ? point(f.x, f.y)
        : read
          ? point(clamp(e.plan.joint.x + side * 58, lo, hi), 240)
          : point(clamp(p.x + (link ? clamp(0.42 * p.vx, -91, 91) : 0), lo, hi), 240)
      break
    }
    case 'fox':
      e.to = point(clamp(p.x + side * 75, lo, hi), e.ground)
      break
    case 'stitch':
      e.ally = friend(g, e, true)?.uid || 0
      if (!e.ally && e.veteran) e.to.x = clamp(p.x + clamp(0.45 * p.vx, -76, 76), lo, hi)
      break
    case 'bunker':
      if (e.veteran) {
        // Shoot through the center instead of leaving the usual central gap.
        const x = partner ? partner.x : e.to.x
        const y = partner ? partner.y : p.y > 174 ? p.y - 69 : 230
        const diff = atan2(y - e.y, x - e.x) - atan2(e.to.y - e.y, e.to.x - e.x)
        e.crossfire = cos(diff) < 0.985 ? [0, diff] : [0]
      }
      break
  }
}
// Apply a single read at commitment. Retain geometry and actor ids, never
// the read or a reference to a pilot. Reversing after the tell can bait it.
function commit(g, e, p, partner, r, side, lo, hi) {
  const plan = e.plan
  const flying = r.air > 0.43
  const rush = r.drift > 0.5 || abs(r.direction) > 0.5
  const lead = clamp(r.dx * 0.56 + r.direction * 26 + (r.slip || 0) * (rush ? 12 : 32), -75, 75)
  const x = clamp(p.x + lead, lo, hi)
  const y = clamp(p.y + clamp(r.dy * 0.4, -36, 36), 49, 232)
  switch (e.kind) {
    case 'jelly': {
      plan.pull = r.stationary > 0.5 || r.stack > 0.45 || r.kicks > 0.65 || r.deck > 0.7
      plan.origin = point(
        clamp(e.x + clamp((x - e.x) * 0.56, -32, 32), lo, hi),
        clamp(e.y + clamp((y - e.y) * 0.56, -24, 24), 60, 211),
      )
      return plan.pull ? 'DRAW IN' : 'DRIFT RING'
    }
    case 'spore':
      if (flying) {
        e.to = point(x, clamp(y, 70, 169))
        return 'AIR MINE'
      }
      // Bomb a shared ledge, or cut off the next landing.
      e.to = podTarget(g, partner && r.stack > 0.5 ? (p.x + partner.x) / 2 : x, p.y)
      return partner && r.stack > 0.5 ? 'CROWD' : 'LANDING'
    case 'wisp': {
      e.to = point(x, y)
      // Bound the quadratic control point to the visible playfield.
      const mid = (e.y + y) * 0.5
      const bow = 40 + decide(g, e, 'hook') * 22
      plan.arc = clamp(flying ? bow : -bow, (42 - mid) * 0.5, (233 - mid) * 0.5)
      return flying ? 'LOW HOOK' : 'HIGH HOOK'
    }
    case 'geode': {
      // Brake under a flier and throw a tight fan. Deck runners
      // instead draw two low skimming shots with the same ammo.
      e.to = point(clamp(x + (flying ? 0 : side * 30), lo, hi), e.ground)
      const bias = clamp((x - e.to.x) * 0.008 + lead * 0.005, -0.3, 0.3)
      const crown = -PI / 2 + bias
      plan.fan = flying
        ? (e.elite ? [-0.76, -0.38, 0, 0.38, 0.76] : [-0.46, 0, 0.46]).map((v) => crown + v)
        : e.elite
          ? [-PI + 0.065, -2.64, crown, -0.5, -0.065]
          : [-PI + 0.065, crown, -0.065]
      return flying ? 'HIGH FAN' : 'SKIMMERS'
    }
    case 'rotor':
      plan.joint = point(x, clamp(y, 52, 222))
      return rush ? 'CUT WIRE' : 'DOGLEG'
    case 'fox': {
      // Blink in the runner's path. An airborne pilot draws a
      // leaping cut that leaves a safe passage along the deck.
      const facing = rush && lead ? sign(lead) : side
      const room = facing === 1 ? hi - x : x - lo
      e.face = room < 43 ? -facing : facing
      e.to = point(clamp(x + e.face * 73, lo, hi), e.ground)
      if (flying || r.kicks > 0.6) plan.arc = -clamp(e.ground - y, 62, 152)
      return plan.arc ? 'SKY SLASH' : 'CUT OFF'
    }
    case 'bunker': {
      // Replace the usual symmetric spread with a pair of lanes.
      // The second lane covers a flank, a landing or a jump.
      e.to = point(x, y)
      const aim = (X, Y) => atan2(Y - e.y, X - e.x)
      const base = aim(x, y)
      const flanked = partner && (partner.x - e.x) * side < 0
      const other = flanked ? aim(partner.x, partner.y) : aim(x, flying ? 231 : 139)
      const diff = atan2(sin(other - base), cos(other - base))
      e.crossfire = cos(diff) < 0.985 ? [0, diff] : [0]
      if (e.elite && !e.veteran && !flanked && abs(diff) > 0.34) e.crossfire.push(diff / 2)
      return flanked ? 'BOTH SIDES' : flying ? 'HIGH LOW' : 'JUMP TRAP'
    }
    case 'stitch': {
      // A medic reads the threatened part of the formation. It can
      // still be interrupted and the repair budget does not change.
      const danger = r.kicks > 0.5 || r.fire > 3 ? p : point(x, y)
      const patient = friend(g, e, true, danger)
      if (patient) {
        e.ally = patient.uid
        return 'FRONT AID'
      }
      e.to = point(x, flying ? clamp(y + 24, 50, 230) : y)
      return 'NEEDLE'
    }
  }
}
const pulseSize = (e) => (e.elite ? 91 : 74) + (e.veteran ? 26 : 0)
function sweep(g, e, attack) {
  for (const q of g.players) if (q.hp > 0 && dist(q, e) < e.r + 6) attack.hurt(g, q, e.x, 1, beasts[e.kind][0])
}
function blast(g, e, attack, x, y, r) {
  effect(g, 'ring', x, y, red, r, 0.26)
  burst(g, x, y, gold, 8)
  sound(g, 'blast', x)
  for (const q of g.players) if (q.hp > 0 && hypot(q.x - x, q.y - y) <= r + 5) attack.hurt(g, q, x, 1, beasts[e.kind][0])
}
function touchesWire(q, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const u = clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / max(1, dx * dx + dy * dy), 0, 1)
  return hypot(q.x - a.x - dx * u, q.y - a.y - dy * u) <= 10
}
function release(g, e, attack, lo, hi) {
  switch (e.kind) {
    case 'jelly':
      phase(e, 'pulse', 0.48)
      sound(g, 'enemy', e.x)
      break
    case 'spore':
      phase(e, 'pod', 0.85)
      sound(g, 'jump', e.x)
      break
    case 'wisp':
      e.from = point(e.x, e.y)
      phase(e, 'dive', max(0.21, dist(e, e.to) / 407))
      sound(g, 'dash', e.x)
      break
    case 'geode':
      e.from = point(e.x, e.y)
      phase(e, 'roll', max(0.26, dist(e, e.to) / 229))
      sound(g, 'dash', e.x)
      break
    case 'rotor': {
      const a = e.from,
        b = e.to
      // One snap, rather than damage on every frame the link is visible.
      const joint = e.plan?.joint
      for (const q of g.players) {
        if (q.hp > 0 && (touchesWire(q, a, joint || b) || (joint && touchesWire(q, joint, b))))
          attack.hurt(g, q, e.x, 1, beasts[e.kind][0])
      }
      if (joint) effect(g, 'zip', a.x, a.y, red, 1, 0.15, joint.x, joint.y)
      effect(g, 'zip', joint?.x ?? a.x, joint?.y ?? a.y, red, 1, 0.15, b.x, b.y)
      sound(g, 'rail', e.x)
      rest(e)
      break
    }
    case 'fox':
      burst(g, e.x, e.y, red, 5)
      e.x = clamp(e.to.x, lo, hi)
      e.face = -e.face
      e.from = point(e.x, e.ground)
      e.to = point(clamp(e.x + e.face * (e.elite ? 190 : 145), lo, hi), e.ground)
      phase(e, 'draw', windTime(e, 0.5))
      sound(g, 'dash', e.x)
      break
    case 'bunker':
    case 'stitch': {
      if (e.kind === 'stitch' && e.ally) {
        const f = ally(g, e)
        if (f) {
          // A fixed budget per patient keeps the last survivor killable.
          const amount = max(0, min(f.max - f.hp, f.max * 0.3 - (f.mended || 0), 18 + g.level))
          f.mended = (f.mended || 0) + amount
          f.hp += amount
          effect(g, 'ray', e.x, e.y, mint, 1, 0.23, f.x, f.y)
          burst(g, f.x, f.y, mint, 6)
          sound(g, 'heal', e.x)
        }
      } else {
        const guard = e.kind === 'bunker'
        const a = atan2(e.to.y - e.from.y, e.to.x - e.from.x)
        for (const k of spread(e))
          attack.shot(g, e.x, e.y, a + k, guard ? 167 : 114, guard ? 4.5 : 3.5)
        sound(g, 'enemy', e.x)
      }
      if (e.kind === 'bunker') phase(e, 'vent', 0.84)
      else rest(e)
      break
    }
  }
}
function advance(g, e, p, dt, attack) {
  if (!p || p.hp <= 0 || dt <= 0 || e.hp <= 0) return
  const wall = max(g.left ?? g.cam, g.cam) + e.r + 3
  const lo = e.elite || !g.cam ? wall : min(wall, e.x),
    hi = max(lo, min(g.right ?? g.cam + 512, g.cam + 512) - e.r - 3)
  e.x = clamp(e.x, lo, hi)
  tickPatrol(e, dt, e.mode === 'wind' || e.mode === 'draw' || e.mode === 'split')
  const f = elapsed(e)
  switch (e.mode) {
    case 'idle':
      return idle(g, e, p, dt, lo, hi)
    case 'wind':
      if (e.from && abs(e.x - e.from.x) > 0.01) {
        e.flareUntil = 0
        return rest(e, 0.26)
      }
      if (e.ally && !ally(g, e)) return rest(e, 0.78)
      e.wind = max(0.05, f)
      if (!e.cd) release(g, e, attack, lo, hi)
      break
    case 'pulse': {
      const r = pulseRadius(e, f),
        center = e.plan?.origin || e
      for (const q of g.players)
        if (q.hp > 0 && abs(dist(q, center) - r) < 9) attack.hurt(g, q, center.x, 1, beasts[e.kind][0])
      if (!e.cd) rest(e)
      break
    }
    case 'pod':
      if (!e.cd) {
        blast(g, e, attack, e.to.x, e.to.y, e.elite ? 47 : 34)
        if (e.twin) blast(g, e, attack, e.twin.x, e.twin.y, e.elite ? 47 : 34)
        if (e.elite) for (const a of [-2.02, -1.12]) attack.shot(g, e.to.x, e.to.y, a, 109, 4)
        rest(e)
      }
      break
    case 'draw':
      e.wind = max(0.05, f)
      if (!e.cd) {
        phase(e, 'rush', 0.31)
        sound(g, 'kick', e.x)
      }
      break
    case 'roll':
    case 'rush':
    case 'dive': {
      const pos = path(e, f)
      e.x = clamp(pos.x, lo, hi)
      e.y = pos.y
      sweep(g, e, attack)
      if (!e.cd) {
        burst(g, e.x, e.y, gold, 4)
        if (e.kind === 'geode') phase(e, 'split', windTime(e, 0.43))
        else if (
          e.veteran &&
          !e.back &&
          (e.kind === 'wisp' || e.kind === 'fox') &&
          dist(e, e.from) > 46
        ) {
          // Lock the return stroke to the original path. A pilot who steps
          // clear stays clear even when the crew changes places mid-attack.
          e.back = true
          e.to = e.from
          e.from = point(e.x, e.y)
          e.face = sign(e.to.x - e.x) || -e.face
          phase(e, e.kind === 'wisp' ? 'wind' : 'draw', windTime(e, 0.61))
          e.wind = 0.05
        } else rest(e)
      }
      break
    }
    case 'split':
      e.wind = f
      if (!e.cd) {
        for (const a of shards(e)) attack.shot(g, e.x, e.y, a, 143, 3.5)
        sound(g, 'enemy', e.x)
        phase(e, 'vent', 0.49)
      }
      break
    case 'vent':
      if (!e.cd) rest(e)
      break
  }
}
function shards(e) {
  if (e.plan?.fan) return e.plan.fan
  if (e.veteran) return e.elite ? [-2.94, -2.18, -PI / 2, -0.96, -0.2] : [-2.94, -PI / 2, -0.2]
  return e.elite ? [-2.8, -2.18, -PI / 2, -0.96, -0.34] : [-2.54, -PI / 2, -0.6]
}
