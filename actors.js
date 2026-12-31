import { resolveLook } from './looks.js'
import { trophyFaces, ornaments } from './pilot-regalia.js'
import { drawMythic } from './mythic-arms.js'
import { pathFor } from './gun-paths.js'
import { drawFittings } from './path-art.js'
import { mythicFaces, mythicInk, pilotTrim } from './mythic-pilots.js'
import { hasMutation } from './mutations.js'
import { canStamp, canvas } from './ink.js'
import { spriteSheet, stamp } from './sprite-sheet.js'
// All the little machines are drawn facing right. One character is a pixel.
// Each plate has its own pivot so gait, aim, muzzle travel and cloth can run
// independently of one another, even in slow motion.
const paints = {
  '#': '#17132c',
  x: '#352342',
  d: '#603650',
  r: '#af4850',
  f: '#f13638',
  o: '#f47441',
  y: '#ffbf54',
  a: '#fff1bc',
  w: '#fff8db',
  n: '#435074',
  b: '#6c88a0',
  s: '#acc7cc',
  m: '#34ebc6',
  M: '#caffea',
  h: '#2c94ed',
  t: '#69dfff',
  k: '#157d84',
  R: '#741d3b',
  v: '#9762cf',
  V: '#e1b8f6',
}
const { sin, cos, abs, round, floor, PI } = Math
function plate(pixels, ink = paints) {
  const rows = pixels.trim().split(/\s+/)
  const width = Math.max(...rows.map((r) => r.length))
  const runs = []
  for (const [y, row] of rows.entries()) {
    for (let i = 0, j; i < row.length; i = j) {
      j = i + 1
      while (row[j] === row[i]) j++
      if (row[i] !== '.') runs.push([i, y, j - i, row[i]])
    }
  }
  function paint(c, x, y, flash) {
    for (const [u, v, len, key] of runs) {
      c.fillStyle = flash && key !== '#' ? paints.w : ink[key]
      c.fillRect(x + u, y + v, len, 1)
    }
  }
  // Cache on first use. The direct version also works in a DOM-free renderer.
  const cache = [],
    ghosts = []
  return (c, x, y, flash = false) => {
    const idx = flash ? 1 : 0
    if (cache[idx] === undefined) {
      const image =
        typeof OffscreenCanvas === 'function'
          ? new OffscreenCanvas(width, rows.length)
          : typeof document !== 'undefined'
            ? document.createElement('canvas')
            : c.canvas && new c.canvas.constructor(width, rows.length)
      const ctx = image && image.getContext?.('2d')
      if (ctx) {
        image.width = width
        image.height = rows.length
        paint(ctx, 0, 0, flash)
      }
      cache[idx] = ctx ? image : null
    }
    // The Rewind scanlines clip the hero under a 40% fade. A worker
    // canvas rounds the fractional source differently inside that clip.
    // Apply it once on the transparent plate to match the on-page colors.
    if (
      cache[idx] &&
      c.globalAlpha === 0.4 &&
      typeof document === 'undefined' &&
      typeof OffscreenCanvas === 'function' &&
      c.getTransform().a === 1
    ) {
      const faded = (ghosts[idx] ??= canvas(width, rows.length, (ctx) => {
        ctx.globalAlpha = 0.4
        ctx.drawImage(cache[idx], 0, 0)
      }))
      c.globalAlpha = 1
      c.drawImage(faded, x, y)
      c.globalAlpha = 0.4
    } else if (cache[idx]) c.drawImage(cache[idx], x, y)
    else paint(c, x, y, flash)
  }
}

function rect(c, key, x, y, w, h) {
  c.fillStyle = paints[key]
  c.fillRect(x, y, w, h)
}

// The edge light is one pixel outside the ink. Generate it once from
// each helmet so the silhouette stays intact when turning or taking a hit.
function helmet(pixels, ink, color) {
  const rows = pixels.trim().split(/\s+/)
  const wide = Math.max(...rows.map((r) => r.length)) + 2
  const rim = Array.from({ length: rows.length + 2 }, () => Array(wide).fill('.'))
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] !== '.') {
        rim[y][x + 1] = rim[y + 2][x + 1] = rim[y + 1][x] = rim[y + 1][x + 2] = '*'
      }
  })
  const border = plate(rim.map((r) => r.join('')).join(' '), { '*': color })
  // Reserve one dark pixel outside the running light. Cut the mask from
  // the actual antennae and visor so it follows a lean or a reverse dash.
  const mask = Array.from({ length: rim.length + 2 }, () => Array(wide + 2).fill('.'))
  rim.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] === '*') {
        mask[y][x + 1] = mask[y + 2][x + 1] = mask[y + 1][x] = mask[y + 1][x + 2] = '#'
      }
  })
  const surround = plate(mask.map((r) => r.join('')).join(' '))
  // At speed one pixel of color disappears against a matching volley.
  // Thicken the side lights, retaining a dark gap around both antennae.
  // Bake this into a plate so a full Arsenal adds no extra draw calls.
  const rails = mask.map(row => {
    const start = row.indexOf('#'), end = row.lastIndexOf('#')
    const out = ['.', ...row, '.']
    if (start >= 0 && end - start >= 8) {
      out[start] = out[end + 2] = '#'
      out[start + 1] = out[end + 1] = '*'
    }
    return out.join('')
  })
  const runningLights = plate(rails.join(' '), { '#': paints['#'], '*': color })
  const metal = plate(pixels, ink)
  return (c, x, y, lit, blink, pressure = 0) => {
    if (pressure > 0) {
      const alpha = c.globalAlpha
      c.globalAlpha = alpha * pressure
      if (lit) runningLights(c, x - 3, y - 2)
      else surround(c, x - 2, y - 2)
      c.globalAlpha = alpha
    }
    if (lit) border(c, x - 1, y - 1, blink)
    metal(c, x, y)
  }
}

const brass = {
  ...paints,
  y: '#ffb32c',
  a: '#ffed96',
  o: '#e87019',
  r: '#a33720',
  h: '#3584fd',
  t: '#79dfff',
  B: '#2247ac',
  D: '#14245f',
  z: '#fe8026',
}

// Anchor the wave at the collar. Stretch it with speed instead of
// repeating the sprite, so the two blue tails only split once.
const cloth = spriteSheet(28, 24, 256, 16)
function scarf(c, skin, second, lean, y, frame, stretch, lift) {
  if (!canStamp(c) || c.globalAlpha !== 1 || !Number.isInteger(lean) || !Number.isInteger(y))
    return paintScarf(c, skin, second, lean, y, frame, stretch, lift)
  const key = ((skin.clothBase + frame) * 9 + stretch) * 5 + lift + 2
  let plate = cloth.get(key)
  if (!plate) {
    plate = cloth.make(key, 28, 24, (b) => paintScarf(b, skin, second, 26, 12, frame, stretch, lift))
  }
  stamp(c, plate, lean - 26, y - 12)
}
function paintScarf(c, skin, second, lean, y, frame, stretch, lift) {
  const length = 14 + stretch
  const phase = (frame * PI) / 4
  const gap = 3.2 + 0.6 * sin(phase)
  const { light, face, shade } = skin
  for (let i = 0; i <= length; i++) {
    const x = lean - 4 - i
    const d = i / length
    const wave = sin(phase - d * 5) * (second ? 1.6 : 2)
    const mid = wave + lift
    const h = Math.min(3, length - i + 1)
    if (second && i >= 3) {
      const bottom = y + round(d * (mid + gap))
      c.fillStyle = paints['#']
      c.fillRect(x, bottom - 2, 1, h + 2)
      c.fillStyle = shade
      c.fillRect(x, bottom - 1, 1, h)
      c.fillStyle = face
      c.fillRect(x, bottom - 1, 1, 1)
    }
    const top = y - 1 + round(d * (mid - (second ? 3 : 0)))
    c.fillStyle = paints['#']
    c.fillRect(x, top - 1, 1, h + 2)
    c.fillStyle = face
    c.fillRect(x, top, 1, h)
    if (h === 3) {
      c.fillStyle = shade
      c.fillRect(x, top + 2, 1, 1)
    }
    if (wave <= 0) {
      c.fillStyle = light
      c.fillRect(x, top, 1, 1)
    }
  }
}

const pilots = [
  {
    helmet: `
    .....#######.....
    ...##Mwwwwwa##...
    ..#Mwwwwwwwwwa#..
    .#mwwwMssbb####..
    .#mwwsb##nnnnnb#.
    ##bssn#nn#######.
    #nsbn##JCCLLLLLL#
    #bmmb##JCCCCCCCC#
    #nkkb##JJJCCCCCL#
    .##nnbs#########.
    ..##ksMwwwwwwa#..
    ....#skmmmmms#...
    .....########....
  `,
    body: `
    ..#########..
    .#Mmmnbswws#.
    #mk#nn#sMmsb#
    #kx#b#x#kkkx#
    #xx#nxs#xx##.
    .##xbMmmn#...
    ..#######....
  `,
    foot: `
    .###...
    #sws##.
    #bMmsw#
    #nkkkb#
    #######
  `,
    knot: `
    ..###########.
    .#fooffffffff#
    #foffrrRrrrR#.
    .#rR########..
  `,
    hand: `
    .####..
    #Mwws#.
    #wmsb##
    #msbnx#
    .#kkx#.
    ..###..
  `,
  },
  {
    helmet: `
    ..####.....####.....
    ..#ay#.....#ay#.....
    ..#yo#.....#yo#.....
    .##oo#######oo###...
    .#aaaaaaaaaaaaayy#..
    .#oyyyyoyyyyyyyyy##.
    #royyyoyyyyyyyyaayy#
    #oo##o##############
    #y#nn##Dhhhhhhhhh##.
    #y#bs##D###########.
    #o#nn##D#WLL##WLL#..
    #oo##y#D#JCC##JCC#..
    .#oyyy############..
    .#royyoo#oy#oy#yo#..
    ..######ooyyyyyo#...
    ........########....
  `,
    body: `
    .############.
    #ayyo#Bhhyyao#
    #yo#r#hBB#yyor#
    #ro#x#hDB#oro##
    #xxnn##DD####..
    .##ooyyyyyo#...
    ...########....
  `,
    foot: `
    #####...
    #yyo###.
    #ooyyay#
    #nnbboo#
    ########
  `,
    knot: `
    ..############..
    ##tthhhhhhhht##.
    #hhhBBBBBBBBBh#.
    .#BBBD########..
    ..###...........
  `,
    hand: `
    .#####..
    #ayyy#..
    #yyoor#.
    #orrnnb#
    .#nnnx#.
    ..####..
  `,
  },
]

// Six rows above P1's brow and seven above P2's. The eye ports and chin
// stay in place, and both crowns fit under P2's original ceiling.
const crowns = [
  [
    null,
    `
    ####.............
    #OOO###..........
    .#FFFaa######....
    .#MFRRbwMwwwa#...
    .#Mwss#wwwwwwa#..
    .#mssMMssbb####..`,
    `
    ...##......##....
    ..#Mw#....#wa#...
    ..#wOF####FOw#...
    ..#wFFMwwwFFa#...
    .#MRbwwwwwwwRs#..
    .#mwwwMssbb####..`,
    `
    ......####.####..
    .....#aaya#yaay#.
    ...###WCCk#WCCk#.
    ..#EE#CCJk#CCJk#.
    .#Eee#yyyy#yyyy#.
    .#mww##########..`,
    `
    ..###..######....
    ..#OO##OOFFFF##..
    ...#FFFFFRRRRF#..
    ..##RRR#####RR#..
    ..#Mwwwwwwwwwa#..
    .#mwwwMssbb####..`,
  ],
  [
    null,
    `
    ####.......####.....
    #OaY###....#AY#.....
    .#oYYoa##..#Yo#.....
    ###Foyyy####oo###...
    #aY#FRR#aaaaaaayy#..
    .#oao##oyyyyyyyyy##.
    #royyyoyyyyyyyyaayy#`,
    `
    ..##..........##....
    ..#A#........#A#....
    .#YFa#......#aFY#...
    .#YFFY######YFFY#...
    .#oRRYaaaaaaYRRyy#..
    .#oyyyyoyyyyyyyyy##.
    #royyyoyyyyyyyyaayy#`,
    `
    ..####..####.####...
    ..#AY#.#aaya#yaay#..
    ..#Yo###WLLJ#WLLJ#..
    .##ooEE#CCJJ#CCJJ#..
    .#aEEee#yyyy#yyyy#..
    .#eee##############.
    #royyyoyyyyyyyyaayy#`,
    `
    ..###.#####..###....
    ..#OO#OOFFF##AY#....
    ...#FFFFFRRF#Yo#....
    ..####RRR###Roo##...
    .#AY#aaaaaa#Yaayy#..
    .#oyyyyoyyyyyyyyy##.
    #royyyoyyyyyyyyaayy#`,
  ],
]

// The tiny enamel patch hangs from the rear shoulder. Bake it into
// the knot so it stays attached through a lean and needs no new pass.
const patches = [
  null,
  '...OO ..OO. .FFFO ..FF. .FF..',
  '..O.. .OOO. OOOOO .FFF. F...F',
  '.OOO. OOOOO F#F#F FFFFF .F.F.',
  '.O.O. OOOOO FFFFF .FFF. ..F..',
  'O...O OO.OO .OFO. ..F.. .....',
]
function badge(knot, mark) {
  if (!mark) return knot
  const rows = knot.trim().split(/\s+/).map(row => '...' + row)
  const patch = ['.#####.', ...patches[mark].split(' ').map(row => '#' + row.replaceAll('.', '#') + '#')]
  for (const [i, line] of patch.entries()) rows[i + 2] = line + (rows[i + 2]?.slice(7) || '')
  return rows.join(' ')
}

// Shared independently of paint. Each accessory needs at most two
// cached plates, even when both pilots share it and swap outfits.
const mounts = []
function accessory(index) {
  if (!index) return null
  if (!mounts[index]) {
    const [rate, a, b] = ornaments[index]
    // Weld the support into each plate so the hinge is still visible
    // above the scarf at the bottom of the stride.
    const frames = [a, b].map(pixels => {
      const rows = pixels.trim().split(/\s+/)
      rows[10] = rows[10].slice(0, 9) + '#sn#'
      rows[11] = rows[11].slice(0, 10) + '#bn##'
      rows[12] = '...........#####'
      return plate(rows.join(' '))
    })
    mounts[index] = (c, x, y, t, flash) => frames[floor(t * rate) & 1](c, x - 20, y - 13, flash)
  }
  return mounts[index]
}

// Distinct gauntlet inlays carry the outfit onto the trigger arm. A
// glowing porthole, furnace grate or jewel uses the chosen lens color.
const inlays = [
  'AYA YYY', 'UCL UJJ', 'Y#Y #Y#', 'C#C J#J', 'LCC JCn', 'AYY YYn', 'ALA YCY', 'O#O FFF',
  'jWp iCj', 'lfl ulu', 'qeq kqk', 'ehh xet',
]
function gauntlet(hand, id, style, enamel) {
  const rows = hand.trim().split(/\s+/)
  const x = id ? 2 : 1
  const [a, b] = inlays[style].split(' ')
  rows[2] = rows[2].slice(0, x) + a + rows[2].slice(x + 3)
  rows[3] = rows[3].slice(0, x) + b + rows[3].slice(x + 3)
  return plate(rows.join(' '), enamel)
}

function animatedHelmet(hat, id, enamel, rim) {
  const faces = mythicFaces(hat, id)
  const paired = { ...enamel, ...pilotTrim(hat, id) }
  const frames = []
  return (c, x, y, lit, _blink, pressure, t = 0) => {
    const frame = floor(t * 10) & 7
    const key = lit ? frame + 8 : frame
    const paint = (frames[key] ??= helmet(faces[frame], lit ? paired : enamel, rim))
    // Keep the pilot's outline colored even on a hit. The gauntlets,
    // trinket, weapon and armor already flash white together.
    paint(c, x, y, lit, false, pressure)
  }
}

function makePilot(id, look = {}, dye = 0) {
  const art = pilots[id]
  const { shell, visor, scarf, hat, mark } = look
  const metal = { ...(id ? brass : paints) }
  if (shell) {
    const [n, b, s, base, light, high] = shell
    if (id) Object.assign(metal, { n, b, s, y: base, a: light, o: s, r: b, h: light, B: b, D: n })
    else Object.assign(metal, { n, b, s, w: base, a: light, m: light, M: high, k: b })
  }
  // The visor and helmet share some stock colors. Separate their
  // pixels so they can be repainted independently.
  const lens = visor
    ? { J: visor[2], C: visor[3], L: visor[4], W: visor[5] }
    : id
      ? { J: brass.z, C: brass.y, L: brass.a, W: brass.w }
      : { J: paints.k, C: paints.m, L: paints.M, W: paints.w }
  const cloth = { ...(id ? brass : paints) }
  if (scarf) {
    if (id) Object.assign(cloth, { t: scarf[4], h: scarf[3], B: scarf[2], D: scarf[1] })
    else Object.assign(cloth, { o: scarf[4], f: scarf[3], r: scarf[2], R: scarf[1] })
  }
  const light = id ? cloth.t : cloth.o
  const face = id ? cloth.h : cloth.f
  const shade = id ? cloth.B : cloth.R
  const accent = { O: light, F: face, R: shade }
  const top = crowns[id][hat]
  const mythic = hat >= 13 && hat <= 16
  const facePlate = trophyFaces[hat - 5]?.[id]
  const pixels = top
    ? top + ' ' + art.helmet.trim().split(/\s+/).slice(id ? 7 : 4).join(' ')
    : facePlate || art.helmet
  const enamel = { ...metal, ...lens, ...accent, A: brass.a, Y: brass.y, e: '#79413d', E: '#bc7247' }
  if (facePlate || mythic) {
    enamel.U = shell?.[4] || (id ? brass.a : paints.w)
    enamel.H = shell?.[5] || paints.w
    if (id && !shell) Object.assign(enamel, { n: brass.r, b: brass.o, s: brass.y })
  }
  if (mythic) Object.assign(enamel, mythicInk, { S: shell?.[3] || (id ? brass.y : paints.s) })
  const rim = id ? '#ff9c3c' : '#53e3fc'
  return {
    key: look.key,
    mythic: mythic ? hat : 0,
    weapon: look.weapon || 0,
    pack: accessory(look.trinket),
    clothBase: (2 * dye + id) * 8,
    light, face, shade,
    helmet: mythic ? animatedHelmet(hat, id, enamel, rim) : helmet(pixels, enamel, rim),
    rise: (facePlate || top || mythic) && !id ? 2 : 0,
    // Center the marshal's wide brim around the original eye apertures.
    brim: hat === 5 ? 2 - id : mythic ? 1 - id : 0,
    body: plate(art.body, metal),
    foot: plate(art.foot, metal),
    hand: facePlate || mythic ? gauntlet(art.hand, id, hat - 5, enamel) : plate(art.hand, metal),
    knotX: mark ? -11 : -8,
    knot: plate(badge(art.knot, mark), { ...cloth, O: scarf?.[5] || (id ? '#b8f8ff' : '#ffc26a'), F: light }),
  }
}

const crew = [makePilot(0), makePilot(1)]
const custom = []
function pilotSkin(id, raw) {
  if (!raw) return crew[id]
  const look = resolveLook(id, raw)
  if (custom[id]?.key !== look.key)
    custom[id] = makePilot(id, look, look.scarf ? raw.scarf : 0)
  return custom[id]
}

const guns = {
  rivet: plate(`
    ..#######....###.
    .#awaasbs####bws#
    ##sbsxx#s#ssbsbb#
    #xmmmx##y#nbnnbr#
    #xkkkx##o#xxnxnn#
    ##nnnnxb#####nnn#
    ..######.....###.
  `),
  scatter: plate(`
    ....######...###.
    .###ayyyoy###sws#
    #bssyooooynbnbbb#
    #nnnorrdrondxnnn#
    #xxxrxx#x#######.
    #sbnrorrrobsbsbs#
    #nx#drrrdonnnnnn#
    .##.#####.######.
  `),
  rail: plate(`
    ....###.##.......##.
    ..##bsb#bs######bsb#
    ##sm#s#s#smMMMMmmms#
    #bnk#b#b#bkkkkkkknb#
    #xxn#n#n#n######nnn#
    .#######.#......###.
  `),
  saw: plate(`
    ...##########...
    .##ayoyoyoyyo##.
    #bsoorororooror#
    #nxxrrrdrrd##rd#
    #nkknnnnnnnnnnn#
    #xxxbssbssbssb##
    .#############..
  `),
  swarm: plate(`
    ......####.......
    ....##ayoy####...
    .###bssbs#bsyy#..
    #tmmkknnr#ssrof#.
    #hkkknnn########.
    #x#xx#bnsbsbyy##.
    #nksm#nnxxxsorf#.
    .##xk#nn########.
    ...########......
  `),
  forge: plate(`
    ............####..
    ....####...#oyyy#.
    ...#rooo###orooor#
    ..#bsbbrnsbRrrrox#
    ##ssnnnbnbn#ff#xx#
    #nnbryrnnnn#oo#nx#
    #bxxfofxxnn#yy#nn#
    #nnnrrrxxnn#ff#nn#
    .##nxxxnnbnRrrrnx#
    ...#nnnx###xdddxx#
    ....####...######.
  `),
  maul: plate(`
    ..####......###..
    .#ysay######bsb#.
    #brornbbbsbnbsbn#
    #xrrrnxnnnnxnnnx#
    .#####xxxxxx###..
    ......######.....
  `),
  twin: plate(`
    ...######...###.
    .##VvvVs####bVs#
    #vmxxmvv#ssbsbb#
    #knxxknb#nnnnnv#
    #x####xn####nnb#
    .#....##....###.
  `),
}

const buzz = plate(`
  ...##...##...
  ...#s###a#...
  .###bssas#...
  #assbnnbs###.
  .#sbn##nbswa#
  .#sn#oy#nbs#.
  .#bn#yo#nbs#.
  .#sbn##nbsb#.
  #awsbnnbsb##.
  .###ssbsbswa#
  ...#a###s###.
  ...##...#....
`)
const flywheel = plate(`
  .......######..
  .....##wMMmt#..
  ....#wMmtkk##..
  ...#Mmtk###....
  ..#mtk#n#......
  ..#tk#bss#.....
  ...##n#y#n##...
  ....#syooys#...
  ...##n#y#n##...
  .....#ssb#kt#..
  ......#n#ktm#..
  ....###ktmM#...
  ..##kktmMM#....
  ..#tmMMw##.....
  ..######.......
`)

// The grip is (0,0), facing right. The armory can show the same moving parts
// as the in-game weapons without needing a player or a target.
export function drawWeapon(c, gun, t, kick = 0, flash = false, hat = 0, path = null, rear = null) {
  if (hat >= 13 && hat <= 16) drawMythic(c, gun, t, kick, flash, hat, rear)
  else drawStock(c, gun, t, kick, flash, rear)
  if (path && path.gun === gun) drawFittings(c, path, t, kick, flash, rear)
}
function drawStock(c, gun, t, kick, flash, rear) {
  const y = gun === 'forge' ? -5 : gun === 'scatter' || gun === 'swarm' ? -4 : -3
  const open = flash ? 0 : round(kick)
  c.save()
  c.imageSmoothingEnabled = false
  if (gun === 'twin') {
    rect(c, '#', -4, -2, 8, 5)
    rect(c, flash ? 'w' : 'v', -4, 0, 8, 1)
    c.save()
    if (rear) {
      c.translate(-rear.reach, 0)
      c.rotate(rear.turn)
    }
    c.scale(-1, 1)
    guns.twin(c, 1 - kick, -2, flash)
    if (open) rect(c, 'V', 13 - open, 0, open + 1, 1)
    c.restore()
  }
  ;(guns[gun] || guns.rivet)(c, -kick, y, flash)
  // Keep the working parts inside the barrel silhouette. Their travel
  // follows the slide so they seat again as soon as recoil settles.
  if (open && gun === 'rivet') {
    rect(c, 'x', 7 - open, -1, open + 2, 3)
    rect(c, open > 1 ? 'y' : 'o', 7 - open, -1, open + 1, 1)
    rect(c, open > 1 ? 'w' : 'y', 7 - open, 0, open, 1)
    rect(c, 'o', 15 - kick, 0, 1, 1)
  } else if (open && gun === 'scatter') {
    rect(c, 'x', 8 - open, 1, 6, 2)
    rect(c, 'y', 9 - open, 1, open, 1)
    rect(c, 'b', 9, 1, 4 - open, 2)
  } else if (open && gun === 'rail') {
    rect(c, 'm', 10 - open, 0, 7, 1)
    rect(c, 'w', 10 + open, -1, 2, 2)
  } else if (open && gun === 'swarm') {
    rect(c, 'y', 13 - open, -1, 2, 1)
    rect(c, 'y', 13 - open, 2, 2, 1)
    rect(c, 'w', 14 - open, open === 3 ? -1 : 2, 1, 1)
  } else if (open && gun === 'forge') {
    rect(c, 'y', 12 - open, -2, 2, 5)
    rect(c, 'w', 12 - open, 1 - open, 2, open)
  } else if (open && gun === 'twin') {
    rect(c, 'V', 12 - open, -1, open + 1, 1)
  }
  if (gun === 'saw' || gun === 'maul') {
    const close = gun === 'maul'
    c.translate(14 - kick, 0)
    c.rotate(t * (close ? 12 : 7) + kick * 0.4)
    if (close) flywheel(c, -7, -7, flash)
    else buzz(c, -6, -6, flash)
  }
  c.restore()
}

// Mirror the body and the barrel independently of the scarf.
function localAim(angle, facing) {
  return Math.atan2(sin(angle), facing * cos(angle))
}
// Keep the barrel on a quick shot through its four-frame flash.
// Live aim, steering and dashes always use the current commands.
function holdingShot(p) {
  return p.fireAnim > 0.46 && (!p.directAim || p.facingAim) && !p.dash && !p.flash
}
export function barrelAngle(p) {
  if (p.launchAngle != null && holdingShot(p)) return p.launchAngle
  return p.angle || 0
}
function weaponPose(p, t) {
  const angle = barrelAngle(p)
  // Match a Service skim's vertical dead zone. Hold the last movement
  // direction through small stick wobbles while the gun tracks its aim.
  const horizontal = cos(angle)
  const face = abs(horizontal) <= 0.12 && p.face ? p.face : horizontal < 0 ? -1 : 1
  const aim = localAim(angle, face)
  const shooting = round((p.fireAnim || 0) * 3)
  const dash = p.dash > 0
  const running = p.ground && abs(p.vx) > 18
  // Key the stride to distance on the deck. The planted foot stays on
  // one world pixel through acceleration, braking and backward aim.
  const step = round(p.x ?? t * 160) & 15
  const plant = (8 - step) * face
  const bob = dash ? 1 : running ? (abs(plant) > 4 ? 1 : 0) : p.ground && sin(4 * t) > 0.45 ? 1 : 0
  const up = Math.max(0, -sin(aim))
  const reach = 6 * up + Math.max(0, 3 * up - 1)
  const grip = 1 + round(reach - (p.gun === 'twin' ? 4 : 2) * Math.max(0, sin(aim)))
  const barrel = aim - shooting * 0.034
  // Reach the back hand out when aiming up behind the pilot so the
  // helmet never has to give way to the second pistol or its flash.
  let rear = null
  if (p.gun === 'twin' && p.rearAngle != null && holdingShot(p)) {
    const turn = face * (p.rearAngle - (angle + PI))
    if (turn) rear = { turn, reach: round((p.id ? 9 : 6) * Math.max(0, sin(aim + turn))) }
  }
  return { face, aim, shooting, dash, running, step, plant, bob, up, grip, barrel, rear }
}

// The flash rides the barrel, including the kick and the reversed pistol.
// This is a render transform only. Shots still use their simulation origins.
const lengths = {
  rivet: 17,
  scatter: 17,
  rail: 20,
  saw: 20,
  swarm: 16,
  forge: 18,
  maul: 17,
  twin: 16,
}
export function muzzlePose(p, t, back = false) {
  const { face, shooting, grip, bob, barrel, rear } = weaponPose(p, t)
  const tilt = back && rear ? barrel + rear.turn : barrel
  const reach = back && rear ? rear.reach : 0
  const length = back ? shooting - 17 : (lengths[p.gun] ?? 17) - shooting
  const offset = back ? 1 : 0
  return {
    x: round(p.x) + face * (grip - reach * cos(barrel) + length * cos(tilt) - offset * sin(tilt)),
    y: round(p.y) + 2 + bob - reach * sin(barrel) + length * sin(tilt) + offset * cos(tilt),
    angle: (face < 0 ? PI - tilt : tilt) + (back ? PI : 0),
  }
}

// Reuse the same silhouettes on equipment that belongs to just one pilot.
export function pilotHelmet(c, id, x, y, look) {
  const skin = pilotSkin(id, look)
  skin.helmet(c, x - (id ? 10 : 8) - skin.brim, y - (id ? 8 : 6) - skin.rise, true, false)
  if (!id) rect(c, 'w', x + 5, y, 2, 1)
}

export function drawHero(c, p, t, lit = false, shoulder = 0, helmets = null, pressure = 0) {
  const second = p.id === 1
  const skin = pilotSkin(second ? 1 : 0, p.look)
  const angle = barrelAngle(p)
  const flash = p.flash > 0
  const { face, aim, shooting, dash, running, step, plant, bob, up, grip, barrel, rear } = weaponPose(
    p,
    t,
  )
  const gait = dash ? (p.vx * face < 0 ? -2 : 3) : running ? Math.sign(p.vx * face) : 0
  // A close pair leans apart at the shoulders. Footing and gun grips
  // stay on the real pilot centers, even in a single narrow opening.
  const mingle = Math.min(1, abs(shoulder) / 5)
  const lean = shoulder * face + round(gait * (1 - mingle))
  // A headwind turns the scarf down instead of drawing it over the muzzle.
  const backing = p.vx * face < -30
  const clothFace =
    abs(shoulder) > 3 ? -Math.sign(shoulder) : backing && abs(cos(angle)) < 0.45 ? -face : face
  c.save()
  c.imageSmoothingEnabled = false
  c.scale(clothFace, 1)
  const flap = floor(t * (running || dash ? 23 : 14)) % 8
  const stretch = dash ? 8 : Math.min(8, round(abs(p.vx || 0) / 34))
  const lift = p.vy < -80 ? 2 : p.vy > 90 ? -2 : backing ? 1 : 0
  if (skin.pack) skin.pack(c, lean * face * clothFace, bob, t, flash)
  scarf(c, skin, second, lean * face * clothFace, bob + 1, flap, stretch, lift)
  c.scale(face * clothFace, 1)
  // Shoulders lean apart in a crossing, but the soles and grip have to
  // stay in place. Fill the exposed trouser and sleeve under the plates.
  const hip = round(lean * (0.5 + 0.22 * mingle))
  const hand = grip - 2 - round(shooting * cos(aim))
  const span = dash ? 6 : running ? abs(plant) : 4
  rect(c, '#', -span - 1, 4, span * 2 + 3, 2)
  if (abs(hand - hip) > 4) {
    const start = Math.min(hip, hand)
    rect(c, '#', start, 2 + bob, abs(hand - hip), 3)
    rect(c, flash ? 'w' : 'n', start, 3 + bob, abs(hand - hip), 1)
  }
  if (dash) {
    skin.foot(c, -11, 3, flash)
    skin.foot(c, -2, 5, flash)
  } else if (!p.ground) {
    skin.foot(c, -8, p.vy < -30 ? 5 : 3, flash)
    skin.foot(c, 0, p.vy < -30 ? 2 : 5, flash)
  } else if (running) {
    skin.foot(c, plant - 4, 5, flash)
  } else {
    skin.foot(c, -8, 5, flash)
    skin.foot(c, 1, 5, flash)
  }
  const headX = (second ? -10 : -8) + lean - round(((shooting > 1 ? 1 : 0) + 2 * up) * (1 - mingle))
  const headY = (second ? -14 : -11) + bob
  skin.body(c, -7 + hip, bob, flash)
  if (running && !dash) {
    const rise = round(3 * sin((step * PI) / 16))
    skin.foot(c, -plant - 4, 5 - rise, flash)
  }

  function head() {
    skin.helmet(c, headX - skin.brim, headY - skin.rise, lit, flash || (p.inv && floor(t * 14) % 2), pressure, t)
    // Animated visors carry their own moving highlights.
    if (second && !skin.mythic) {
      if ((t + 1) % 4.4 > 4.31 || dash) {
        for (const dx of [9, 14]) rect(c, '#', headX + dx, headY + 10, 3, 1)
      }
    } else if (!skin.mythic) {
      // A tiny aperture moves inside the visor and briefly narrows on recoil.
      const squint = shooting > 1 || dash || (t + (p.id || 0)) % 4.4 > 4.31
      if (squint) rect(c, '#', headX + 8, headY + 6, 7, 1)
      else
        rect(c, 'w', headX + 13 - round(2 * abs(sin(aim))), headY + 6 + (aim > 0.2 ? 1 : 0), 2, 1)
    }
    skin.knot(c, skin.knotX + lean, bob - 1)
  }
  // In a crossing, both visors must read above both weapons. Resolve
  // the helmets together, still below the foreground projectile pass.
  const path = pathFor(p)
  const high =
    !!path ||
    up > 0.36 ||
    (p.gun === 'twin' && sin(aim + (rear?.turn || 0)) > 0.28) ||
    (lit && (p.gun === 'saw' || p.gun === 'maul' || p.gun === 'forge'))
  if (helmets)
    helmets.push(() => {
      c.save()
      c.translate(round(p.x), round(p.y))
      c.scale(face, 1)
      head()
      c.restore()
    })
  else if (!high) head()
  c.save()
  c.translate(grip, 2 + bob)
  c.rotate(barrel)
  if (!hasMutation(p, 'arsenal')) drawWeapon(c, p.gun, t, shooting, flash, skin.weapon, path, rear)
  c.restore()
  if (!helmets && high) head()
  skin.hand(c, hand - 3, 1 + bob, flash)
  c.restore()
}

const drone = plate(`
  ....###...####........
  ...#oyo###oyay##......
  ..#y#oyo##oyyoyo#.....
  .#oy#oy#rroooooo#.....
  ##ox#or#ro#######.....
  #nxx#rr#r#royayr#.....
  .#r##rd#x#oawwao#.....
  ..##xx#nx#royaor#.....
  ....####bn######......
  ........##xn#.........
  ..........##..........
`)
const sting = plate(`
  .######.
  #byoyby#
  #nrrrnr#
  .######.
`)
function wasp(c, t, aim, speed, wind, flash) {
  const wobble = round(sin(10 * t))
  const rotorWidth = [5, 2, 6, 8][floor(t * 40) % 4]
  c.translate(0, wobble)
  for (const x of [-6, 4]) {
    rect(c, '#', x - 1, -7, 3, 5)
    rect(c, 'n', x, -7, 1, 4)
    const w = x < 0 ? rotorWidth : 9 - rotorWidth
    rect(c, '#', x - w, -8, w * 2 + 1, 2)
    rect(c, 's', x - w + 1, -8, w * 2 - 1, 1)
    rect(c, '#', x - 1, -9, 3, 2)
  }
  drone(c, -11, -5, flash)
  c.save()
  c.translate(3, 3)
  c.rotate(aim)
  sting(c, 0, -2, flash)
  charge(c, 7, 0, wind, t)
  c.restore()
  if (wind > 0.4) rect(c, 'w', 0, 1, 4, 1)
  // Retracting landing hooks.
  for (const x of [-5, 0]) {
    rect(c, '#', x, 3, 2, 4)
    rect(c, '#', x, 6, 3, 1)
    rect(c, 'y', x + 1, 4, 1, 2)
  }
}

const dogChassis = plate(`
  ..##########....
  .#yaayoyoyoy##..
  #oyooyoyoyooyy#.
  #rrrodyoyooodo#.
  #dxxrddddrrrdr#.
  #nnn#x#x#x#xx#..
  .#bnnbnbnbnb#...
  ..##########....
`)
const dogJaw = plate(`
  .###...###......
  .#yo###yo#......
  ..#oo#yo#.......
  .##royyy###.....
  #yoyoooyyyo##...
  #oorr##roooo#...
  #oro#ay#######..
  #rrr#wayyooyyr#.
  .#dd######rrxx#.
  .#nxxs#a##a##a#.
  ..#br#nxxxxxxxx#
  ...#r#nsbsbsbs#.
  ....##########..
`)
const dogLeg = plate(`
  ..####..
  .#yoyy#.
  .#ooro#.
  .#rdx#..
  .#nx#...
  #nb###..
  #xbbyy#.
  .#bbnn#.
  ..####..
`)
const dogTail = plate(`
  ###....
  #yo#...
  .#ro#..
  .#nr##.
  ..#xxn#
  ...###.
`)
function hound(c, t, aim, speed, wind, flash, e) {
  const phase = 22 * t
  // Plant the paws during wind-up. Unfold into a pounce and gather the
  // paws just before touchdown instead of running in midair.
  const flight =
    e.mode === 'rush' && e.y < e.ground ? Math.max(0, Math.min(1, (e.ground - e.y) / 20)) : 0
  const running = !flight && !wind && speed > 14
  const stride = running ? round(sin(phase) * 3) : 1
  const jump = running ? round(cos(phase) * 2) : 0
  const reach = 6 + round(4 * flight)
  const bob = (running ? abs(jump) - 1 : flight ? -1 : round(sin(5 * t) * 0.6)) + round(wind * 2)
  for (const side of [-1, 1]) {
    dogLeg(c, side * reach + stride - 3, -Math.max(0, jump) - round(2 * flight), flash)
  }
  dogTail(c, -15, -6 + bob + round(sin(16 * t)) - round(flight), flash)
  dogChassis(c, -12, -4 + bob, flash)
  dogJaw(c, -1, -8 + bob, flash)
  for (const side of [-1, 1]) {
    dogLeg(c, side * reach - stride - 4, Math.min(0, jump) - round(flight), flash)
  }
  charge(c, 5, bob - 1, wind, t)
}

const tracks = plate(`
  ..##################..
  .#bssbssbssbssbssbss#.
  #bxxxxxxxxxxxxxxxxxxb#
  #n##################n#
  #nxxxxxxxxxxxxxxxxxxn#
  .#nnnbnnbnnbnnbnnbnn#.
  ..##################..
`)
const wheel = plate(`
  ..###..
  .#bsb#.
  #bnxnb#
  #sxoxb#
  #bnxxn#
  .#nxn#.
  ..###..
`)
const turret = plate(`
  .....###.............
  ....#oyo#...####.....
  ....#oyo####oyyo#....
  ...##rrr#oyyoyyo##...
  ..#yyaayyyooooooyo#..
  .#yooooooooooooooy#..
  ##oro##########oro#..
  #yrr##xxxxroyo#rrd#..
  #yr#bsb###yawa#ddx#..
  #or#bnb#xxoyyo#xn##..
  .#dd###xnn####nbn#...
  .#rrdddnxxbnxbbbx#...
  ..##xx####bn####.....
  ..#nbbnnbbnnbbb#.....
  ...############......
`)
const cannon = plate(`
  .######....####.
  #yayaay####bsbs#
  #yyooyosssbnnbb#
  #ooooyobbbnxnxx#
  #rorrrdbbbnxnxx#
  #rdrdrdnnnbnnnb#
  .#####.####bnnb#
  ...........####.
`)
function tread(c, x, y, t, speed, flash) {
  tracks(c, x - 11, y, flash)
  for (const offset of [-7, 0, 7]) {
    const a = speed > 4 ? t * 18 : 0
    wheel(c, x + offset - 3, y, flash)
    rect(c, 's', x + offset + round(cos(a) * 2), y + 3 + round(sin(a) * 2), 1, 1)
  }
}
function gunner(c, t, aim, speed, wind, flash) {
  rect(c, '#', -8, 1, 15, 7)
  rect(c, 'n', -7, 1, 13, 5)
  rect(c, 'b', -6, 1, 3, 5)
  tread(c, 0, 5, t, speed, flash)
  const bob = round(wind) - (sin(7 * t) > 0.5 ? 1 : 0)
  turret(c, -11, -10 + bob, flash)
  c.save()
  c.translate(3, 1 + bob)
  c.rotate(aim)
  const shift = round(2 * wind)
  cannon(c, -shift, -4, flash)
  charge(c, 16 - shift, 0, wind, t)
  c.restore()
  wheel(c, -4, -3 + bob, flash)
  if (wind > 0) rect(c, sin(32 * t) > 0 ? 'w' : 'f', -6, -9 + bob, 3, 2)
}

const ramBody = plate(`
  ......####.....####.........
  .....#bssb#...#bssb#........
  .....#xnnx#...#xnnx#........
  .....#dxxd#####dxxd##.......
  ....##roooooooorroooo##.....
  ...#yofffffffffffffffoo#....
  ..#yofrrrfffrrrfffffrffo#...
  .#orrrfrffffrfrffffrrrrr#...
  .#rrRrrrrrrrrrrrrrrrrRxR#...
  ##rR#xxxxxx#RRRRRRRRRxxR#...
  #oR#bsbsbsb#R#rrr#R#rrR#....
  #rR#nxnxnxn#R#xxx#R#xxR#....
  ##R##########R###RRR###.....
  .#Rnnbnnbnnbn##xnx##........
  .##xnnnnnnnnxxx#x#..........
  ..###############...........
`)
const ramFace = plate(`
  .........#######.......
  ......###yooyyyo#......
  ...###yoffffooyoo#.....
  ..#yoforroffforfoo#....
  .#yofrrrfffrrrffroo#...
  .#ofrooyrofr######r#...
  ##fro#rrr##dyyaay#r#...
  #rrR######oyaaayyo##...
  #rR#bnxbn#drrrrooyyo#..
  #RR#nxnxn##RRR#droro#..
  .##R#####x###R#nxrnx#..
  ..#dR##R#obsb##xxdxx#..
  ...#R#xx#onnnx######...
  ...##x##rsbnxx#........
  ...#b#bn#nnxx#.........
  ..#bb#bn#bxx#..........
  .#sb#bn#bxx#...........
  #bbb#bn#xxx#...........
  ############...........
`)
const horn = plate(`
  ..........##.
  .........#a#.
  ........#aw#.
  .####..#aww#.
  #byay##aww#..
  #noyaaaaas#..
  #xroyyyys#...
  .##sooo#.....
  ...####......
`)
const axle = plate(`
  ...######...
  ..#yooooo#..
  .#orrrrrro#.
  #orR####Rro#
  #rR#bssb#Rr#
  ##R#noon#R##
  #nR#xrrx#Rn#
  .#n#xxxx#n#.
  ..#n####n#..
  ...######...
`)
function bull(c, t, aim, speed, wind, flash) {
  const bob = speed > 50 ? round(sin(t * 25)) : round(sin(t * 6) * 0.6)
  const lean = round(wind * 2)
  rect(c, '#', -14, 0, 22, 8)
  rect(c, 'n', -13, 0, 20, 6)
  tread(c, -4, 6, t, speed, flash)
  ramBody(c, -18 - lean, -12 + bob, flash)
  axle(c, -15, 3, flash)
  axle(c, -2, 3, flash)
  const x = -3 - lean
  const y = Math.min(-6, -8 + bob + lean)
  horn(c, x + 12, y - 5, flash)
  ramFace(c, x, y, flash)
  horn(c, x + 1, y - 3, flash)
  if (wind > 0.1) {
    const fire = sin(t * 35) > 0 ? 'w' : 'y'
    for (let i = 0; i < 2; i++) {
      const h = round((4 + 2 * sin(t * 32 + i)) * wind)
      rect(c, 'f', -12 - lean + 9 * i, -12 + bob - h, 4, h)
      rect(c, fire, -11 - lean + 9 * i, -11 + bob - h, 2, h)
    }
    charge(c, x + 14, y + 7, wind, t)
  }
}

const burrower = plate(`
  ..........###........
  ....#######y#........
  ...#ooyoyo##.........
  ..#yyaayyyyy#........
  .#yoyrrrrrooo#.......
  #yoror########.......
  #orR#rn#yaawyo#......
  #rrR#bx#oyayor#......
  #rRd#nx#######.......
  #dR##x#nxnxbx#.......
  .##nxbnbbsbx#........
  ...#########.........
`)
const saw = plate(`
  ....#####....
  ..##bsssb##..
  .#sbnnnnnbs#.
  .#bn#####nb#.
  #bn#rroya#nb#
  #sn#oyayo#ns#
  #sn#oayor#ns#
  #sn#ryroR#ns#
  #bn#drRdr#nb#
  .#bn#####nb#.
  .#sbnnnnnbs#.
  ..##bsssb##..
  ....#####....
`)
function mole(c, t, aim, speed, wind, flash) {
  const y = -8 + round(sin(t * 24)) + round(wind * 2)
  rect(c, '#', -11, -1, 17, 9)
  rect(c, 'x', -10, 0, 15, 7)
  for (const x of [-8, -2]) wheel(c, x - 3, 1, flash)
  burrower(c, -12, y, flash)
  const hubY = sin(t * 18) > 0.5 ? -2 : -1
  for (let i = 0; i < 7; i++) {
    const a = (i * PI * 2) / 7 + t * (speed > 5 ? 19 : 7)
    const x = round(6 + cos(a) * 7)
    const y = round(hubY + sin(a) * 7)
    rect(c, '#', x - 1, y - 1, 3, 3)
    rect(c, 'a', x, y, 1, 1)
    rect(c, 's', x - round(cos(a)), y - round(sin(a)), 1, 1)
  }
  saw(c, 0, hubY - 6, flash)
  charge(c, 6, hubY, wind, t)
}

const balloon = plate(`
  ..........######..........
  .......###yyaayy###.......
  .....##oyyyaaaayyyoo#.....
  ....#oyyaaoyoooyaaayo#....
  ...#oyaaoyoffffoyoaayo#...
  ..#rayaoyoffffrfoyoaayo#..
  .#royaoyoffffrrrfoyoayor#.
  .#ryaoyofffrrrrrrfoyoayr#.
  #royooorrrrRRRRRrfrrooyor#
  #roroorrRRRxxxxxRRRrrooor#
  .#rdrrRxxx#bsssb#xxxRrrd#.
  .#dRxx#bsbnbnbnbnbsb#xxd#.
  ..##bnxxxx##xxx##xxxnb##..
  ....######..###..#####....
`)
const gondola = plate(`
  ..##############..
  .#boooorooyyoyyo#.
  #bn###rr#########.
  #n#bsb#r#oyawayoy#
  #x#nbn#r#royayorx#
  .##xxx#d#########.
  ..##bxxnnnxxxbx#..
  ....###########...
`)
const bomb = plate(`
  ..####.
  .#nbbn#
  #bsbnx#
  #nnbxx#
  #xnnxx#
  .#xxx#.
  ..###..
`)
function kite(c, t, aim, speed, wind, flash) {
  const bob = round(sin(t * 4))
  const sway = round(2 * sin(t * 3))
  c.translate(0, bob)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const x = round((10 - i / 2) * side + (sway * i) / 8)
      rect(c, '#', x - 1, -3 + i, 2, 1)
      rect(c, 'b', x, -3 + i, 1, 1)
    }
  }
  balloon(c, -13, -14, flash)
  c.translate(sway, 0)
  const h = round(wind * 3)
  // Extend the bomb rack with the payload until release.
  rect(c, '#', -2, 8, 4, h + 1)
  rect(c, 's', -1, 8, 2, h + 1)
  bomb(c, -3, 8 + h, flash)
  gondola(c, -9, 2, flash)
  const v = round(4 * abs(sin(t * 27)))
  rect(c, '#', -11, 5 - v, 2, v * 2 + 1)
  rect(c, 'b', -10, 5 - v, 1, v * 2 + 1)
  rect(c, '#', -12, 4, 5, 3)
  rect(c, 'y', -11, 5, 3, 1)
  charge(c, 1, 11 + h, wind, t)
}

// One four-point flare synced to the attack wind-up, never the damage flash.
function charge(c, x, y, wind, t) {
  if (wind < 0.08) return
  const len = 1 + round(wind * (3 + sin(t * 28)))
  rect(c, 'f', x - 2, y - 2, 5, 5)
  rect(c, 'y', x - 1, y - 1, 3, 3)
  rect(c, 'w', x - len, y, len * 2 + 1, 1)
  rect(c, 'w', x, y - len, 1, len * 2 + 1)
}
const enemies = { wasp, hound, gunner, bull, mole, kite }
export function drawFoe(c, e, t) {
  const face = e.face === -1 ? -1 : 1
  const angle = e.angle ?? (face < 0 ? PI : 0)
  c.save()
  c.imageSmoothingEnabled = false
  c.scale(face, 1)
  enemies[e.kind]?.(
    c,
    e.awake ? (e.time ?? t) : t,
    localAim(angle, face),
    abs(e.vx),
    e.wind || 0,
    e.flash > 0,
    e,
  )
  c.restore()
}
