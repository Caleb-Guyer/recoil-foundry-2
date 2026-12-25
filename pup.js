import { canStamp, canvas } from './ink.js'
// Right-facing, nose to the wind. Each brush stroke is one pixel at game scale.
const enamel = {
  '#': '#17132c',
  n: '#3b3451',
  d: '#505875',
  b: '#829bb3',
  l: '#c4dcdd',
  o: '#df6931',
  a: '#ffab48',
  r: '#ac422f',
  p: '#ff9683',
  h: '#f9515c',
  s: '#dfc89d',
  w: '#fff8db',
  m: '#39e8cb',
  M: '#c6fff2',
  f: '#f03e3c',
  y: '#ffd15c',
  u: '#4583b5',
  t: '#6adeec',
  j: '#fd743d',
  z: '#ffbd48',
}
const coats = [
  enamel,
  {
    ...enamel,
    o: '#29253d',
    a: '#47455e',
    r: '#1c1a2d',
    f: '#3ce8c3',
    s: '#b5cad0',
    y: '#7cddda',
    j: '#148fbc',
    z: '#45f7ed',
  },
  { ...enamel, o: '#eb9437', a: '#ffce60', r: '#b56431', f: '#3498d5', y: '#ffe677' },
]

function stamp(shape, x, y) {
  const strokes = []
  const lines = shape.trim().split(/\s+/)
  for (const [j, row] of lines.entries()) {
    for (let i = 0, k; i < row.length; i = k) {
      for (k = i + 1; row[k] === row[i]; k++) {}
      if (row[i] !== '.') strokes.push([x + i, y + j, k - i, row[i]])
    }
  }
  return strokes
}

const rump = stamp(
  `
   ..########..
   .#aaaaaoow#.
   #oaaooawwws#
   #oaaaoowwww#
   .#roossswws#
   ..####ss###.
   ......##....
`,
  -7,
  -1,
)
const feet = [
  stamp(
    `
   .####....####..
   #aaw#...#aaww#.
   #oss#...#ossw#.
   .###.....####..
 `,
    -6,
    3,
  ),
  stamp(
    `
   ...###...###...
   .##aw#..#aaw##.
   #awws#..#osww#.
   .####....####..
 `,
    -6,
    3,
  ),
]
const tails = [
  stamp(
    `
   .##...
   #ww#..
   #ws#..
   .#aa#.
   .#oa#.
   ..#oo#
   ...##.
 `,
    -11,
    -5,
  ),
  stamp(
    `
   .###..
   #wwa#.
   #swaa#
   .#soo#
   ..###.
 `,
    -11,
    -2,
  ),
  stamp(
    `
   ...###
   .##ao#
   #wwao#
   #wso#.
   .###..
 `,
    -11,
    0,
  ),
]
const faces = [
  stamp(
    `
   .#......#....
   #a#....#a#...
   #ap#..#ao#...
   #app##aao#...
   #aaaaaawo#...
   #oaa##aaaw#..
   #oaa#w#wwa#..
   #oaw###www###
   .#wwwwwww###.
   ..#swwwww#p#.
   ...##sss#ph#.
   .....####.#..
 `,
    -2,
    -8,
  ),
  stamp(
    `
   .##.....##...
   #aa#...#aa#..
   #oaa###aao#..
   #nooaawwno#..
   .#ooaawwoo#..
   .#oo##Mwoo#..
   .#oo#w#wwo#..
   #aow###www###
   #wwwwwwww###.
   .#wswwwww#p#.
   ..#sssss#ph#.
   ...######.#..
 `,
    -2,
    -8,
  ),
  stamp(
    `
   ....#####....
   ..##yaaao#...
   .#oaayyaao#..
   #oao####.##..
   #ao#tMMt#Mt#.
   #ao#tMut#tu#.
   #oo#uudn#uu#.
   .#ro####w####
   ..##swaaw#p#.
   ...#ssss#ph#.
   ....#####.#..
 `,
    -2,
    -7,
  ),
]
const collar = stamp(
  `
   #######.
   #ffffyf#
   .####y#.
   .....#..
`,
  -2,
  1,
)
const tag = stamp(
  `
  #ff#
  .#y#
  ..#.
`,
  -1,
  2,
)
const pack = stamp(
  `
   .####.
   #llbb#
   #bldd#
   #fyyf#
   #frro#
   #nMMn#
   #dbdn#
   .#nn#.
   .#bb#.
`,
  -7,
  -6,
)
const jets = [
  stamp(
    `
   ..jjj.
   .zwwz.
   .zwz..
   .jj...
   .j....
 `,
    -8,
    3,
  ),
  stamp(
    `
   .jjj..
   .zwwz.
   .jzz..
   ..jj..
   ...j..
 `,
    -7,
    3,
  ),
  stamp(
    `
   ..jjj.
   .jwwz.
   .zzj..
   .j....
 `,
    -8,
    3,
  ),
]

function body(c, index, fur, tick, jet) {
  const put = (strokes) => {
    for (const [x, y, width, key] of strokes) {
      c.fillStyle = fur[key]
      c.fillRect(x, y, width, 1)
    }
  }

  put(tails[[0, 1, 2, 1][tick % 4]])
  put(feet[(tick >> 1) & 1])
  put(rump)
  put(jets[jet])
  put(pack)
  put(collar)
  put(faces[index])
  put(tag)
}

// Tail, feet and jet produce twelve poses per companion. The two blink
// animations stay independent so their timing still follows the clock.
const poses = []
export function drawPup(c, id, t = 0, dir = 1) {
  const index = id - 1
  const fur = coats[index]
  if (!fur) return
  c.save()
  if (dir < 0) c.scale(-1, 1)
  const tick = Math.floor((t + index * 0.3) * 13)
  const jet = Math.floor(t * 24) % 3
  if (canStamp(c) && c.globalAlpha === 1) {
    const key = index * 12 + (tick % 4) * 3 + jet
    const pose = (poses[key] ??= canvas(36, 28, (b) => {
      b.translate(18, 14)
      body(b, index, fur, tick, jet)
    }))
    c.drawImage(pose, -18, -14)
  } else body(c, index, fur, tick, jet)
  if (index === 2 && t % 2.3 < 0.22) {
    const x = 2 + Math.floor((t % 2.3) * 12)
    c.fillStyle = fur.w
    c.fillRect(x, -3, 1, 1)
    c.fillRect(x - 1, -2, 1, 1)
  }
  if (index < 2 && (t + index * 0.55) % 3.65 > 3.54) {
    c.fillStyle = fur.a
    c.fillRect(2, -3, 2, 1)
    c.fillRect(2, -2, 3, 1)
    c.fillStyle = fur['#']
    c.fillRect(2, -1, 3, 1)
  }
  c.restore()
}
