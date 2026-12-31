import { canStamp, canvas } from './ink.js'

// The chassis keep the grip and muzzle of each original gun. The moving
// ornaments sit on top of these rails, never in front of the live barrel.
const bodies = {
  rivet: [
    '..#######....###.',
    '.#WLLLMM#####LWV#',
    '##MSSSS#MLLLLMSM#',
    '#STTTTT#V#S###SB#',
    '#BDDDDD#T#BSBSDS#',
    '##SSSSSB#####SSS#',
    '..######.....###.',
  ],
  scatter: [
    '...########..###.',
    '..#WLVVVVL###MWL#',
    '.#LMMMMMMMSSLSMS#',
    '#MMSSTTSS#BBBBBT#',
    '#BBSSDDDS#######.',
    '#LMSBSSSS#LMLMLM#',
    '#BB#SSSSSSBBBBBT#',
    '.##.######.#####.',
  ],
  rail: [
    '....###.##.......##.',
    '..##WLV#WL######LWL#',
    '##LT#M#M#MTVVVVVVVL#',
    '#MSD#M#M#MDDDDDDDSM#',
    '#BBS#S#S#S######SSS#',
    '.#######.#......###.',
  ],
  saw: [
    '...##########...',
    '.##WLVLVLVLLL##.',
    '#LMMMMMMMMMMMMM#',
    '#BSSSDDDBBB##SS#',
    '#STTTTTTTTTTTTT#',
    '#BBMLMLMLMLMLM##',
    '.#############..',
  ],
  swarm: [
    '......####......',
    '....##WLVL####..',
    '.###LMMML#MLVV#.',
    '#LMSSSSSM#SMMMT#',
    '#STTTTTS########',
    '#B#BB#MLS#MLVV##',
    '#BDTT#SSB#SMMMT#',
    '.##BD#SB########',
    '...#####........',
  ],
  forge: [
    '............####..',
    '....####...#LWWW#.',
    '...#WLLM###MLLLLM#',
    '..#MLMMMLMM#SMSSS#',
    '##MMSSSMSMS#DT#BB#',
    '#SSBLMLSSSS#TV#BS#',
    '#BBSTTTBBBS#VW#SS#',
    '#SSSDDDSBBS#TV#SS#',
    '.##BBBBSSBB#SMSSS#',
    '...#SSSB###MBBSBB#',
    '....####...######.',
  ],
  maul: [
    '..####......###..',
    '.#WLLV######LWL#.',
    '#LMMSSMMLMLMMSMM#',
    '#SSSSSBBBSBBSBBS#',
    '.#####STTTTS###..',
    '......######.....',
  ],
  twin: [
    '...######...###.',
    '.##WLLLVL###LWL#',
    '#MBTTBMM#LMLMSM#',
    '#SBDDBSS#SSSBBT#',
    '#B####BB####SMB#',
    '.#....##....###.',
  ],
}
const buzz = [
  '...##...##...',
  '...#L###W#...',
  '.###MVMLM#...',
  '#WLLMSBSM###.',
  '.#MSB##BMLVW#',
  '.#MB#VT#BML#.',
  '.#LM#TV#BMM#.',
  '.#VLM##BSMS#.',
  '#WVMMBBSLM##.',
  '.###LMLMLV#..',
  '...#W###L#...',
  '...##...#....',
]
const flywheel = [
  '.......######..',
  '.....##WVVVL#..',
  '....#WVMLSS##..',
  '...#VMLB###....',
  '..#VLS#S#......',
  '..#LS#SMS#.....',
  '...##M#V#M##...',
  '....#LVTTVM#...',
  '...##S#V#M##...',
  '.....#SMS#SL#..',
  '......#S#SLV#..',
  '....###BLMV#...',
  '..##SSLMVW#....',
  '..#LVVVW##.....',
  '..######.......',
]

// Distinct centerpieces turn with the original saw teeth and hammer heads.
// A pitch-black spindle, a split dragon eye, a sunburst and a fox mask.
const hubs = [
  ['.VLTVTT..', 'VW#####T.', 'T##SS##TV', 'T#S###S#T', 'LVT###TVL', 'T#S###S#T', 'VT##SS##T', '.T#####WV', '..TTVTLV.'],
  ['..BBBSB..', '.BMLLSSB.', 'SMVV#VTLB', 'BVWW#WVV#', '#LWV#VWL#', '#MVV#VMB#', '.STL#SSB.', '..BMSMB..', '...###...'],
  ['....W....', '.W.#L#.W.', '..LWWWL..', '.#WTVTW#.', 'WLVVWTVLW', '.#WTVTW#.', '..LWWWL..', '.W.#L#.W.', '....W....'],
  ['#.......#', 'ML#...#LM', 'LWMLLLMWL', '.MWVWVWM.', '.LBMWMBL.', '.MTBWBTV.', '..SW#WS..', '...#M#...', '....#....'],
]

// Ink, dark metal, shadow, body, edge, recessed light, glow, hot edge, white.
const palettes = [
  '100d28 27183f 453280 7550cf ae84ff 183567 329cc8 43faff ebffff',
  '1b1029 46172c 8b2032 d73731 ff7438 8c270d f8840b ffcb37 fff4c5',
  '21152c 553139 a46325 f7ad36 ffd96a 205885 36c3ee a4fbff fffbe0',
  '1b102e 42185a 882174 f4428d ffa6ce 224d70 17c8ad 77ffda fff9e9',
].map(row => Object.fromEntries(row.split(' ').map((hex, i) => ['#BSMLDTVW'[i], '#' + hex])))

// Compose the plates in memory. A point on an animated ornament replaces
// the underlying color, so a translucent Rewind ghost is still a single pass.
const width = 20, height = 13, baseline = 6
function frame(rows, top, gun, skin, step, firing, flash) {
  const pixels = Array(width * height).fill('.')
  const w = rows[0].length
  const dot = (x, y, key) => { pixels[(baseline + y) * width + x] = key }
  function strip(x, y, colors) {
    for (let i = 0; i < colors.length; i++) if (colors[i] !== '.') dot(x + i, y, colors[i])
  }
  rows.forEach((row, i) => strip(0, i + top, row))
  const end = w - 1
  const rotor = gun === 'maul' || gun === 'saw'
  const wave = [0, 1, 1, 1, 0, 0, 0, 0][step]
  if (skin === 0) {
    // A crescent rolls round the event horizon. One node travels behind
    // the dark center while its opposite passes in front of the barrel.
    const x = rotor ? 5 : 6
    strip(x - 2, -3, '#####')
    strip(x - 3, -2, '#MLVLS#')
    strip(x - 3, -1, '#V###M#')
    strip(x - 3, 0, '#T###T#')
    strip(x - 3, 1, '#M###V#')
    strip(x - 3, 2, '#SLVLM#')
    strip(x - 2, 3, '#####')
    const dy = firing ? 0 : wave
    for (let j = -5; j <= 5; j++) {
      const y = Math.round((-j * (1 + dy)) / 5)
      dot(x + j, y, j < -2 || j > 2 ? 'L' : firing ? 'W' : 'T')
    }
    const orbit = [[5,-1],[3,0],[0,1],[-3,2],[-5,1],[-3,0],[0,-1],[3,-2]][step]
    dot(x + orbit[0], orbit[1], 'W')
    dot(x - orbit[0], -orbit[1], 'V')
    if (!rotor) {
      const rail = gun === 'rail' ? -1 : gun === 'swarm' ? -2 : 0
      strip(end - 3, rail, firing ? 'WWV' : 'TVT')
      dot(end - 3 + (step % 3), rail, 'W')
      if (gun === 'scatter' || gun === 'swarm') strip(end - 4, 2, firing ? 'WWV' : 'TVT')
    }
  } else if (skin === 1) {
    // A backwards horn, an eye with a rolling lid, and a lower jaw that
    // hinges open as the gun recoils.
    const x = rotor ? 6 : end - 6
    const y = gun === 'forge' ? -1 : 0
    const jaw = firing ? 1 : 0
    strip(x - 4, y - 4, '###')
    strip(x - 4, y - 3, '#LMLM##')
    strip(x - 3, y - 2, '#SMMLLLM#')
    strip(x - 3, y - 1, '#B#VV#VMM#')
    strip(x - 2, y, 'SS##BTTT#')
    strip(x - 1, y + 1, 'B#W#L#W#')
    strip(x, y + 2, jaw ? 'S#VTVT#' : 'SMMMLM#')
    strip(x, y + 3, jaw ? '#MMLLM#' : '#######')
    if (jaw) strip(x + 1, y + 4, '#####')
    dot(x + 1, y - 1, step === 6 && !firing ? 'D' : 'W')
    dot(x + 2 + (step % 4), y, firing ? 'W' : 'V')
    if (gun === 'swarm' || gun === 'scatter') strip(end - 3, -2, firing ? 'WVV#' : 'LMT#')
    if (x >= 9) {
      strip(2, 0, '#TTTT#')
      dot(3 + (step % 4), 0, firing ? 'W' : 'V')
    }
  } else if (skin === 2) {
    // Nested feathers fold up beside a blue glass sun. The leading row
    // lights from root to tip without adding a free-floating spark.
    const x = rotor ? 6 : 8
    const rise = wave || +firing
    strip(x - 6, -4 - rise, '####')
    strip(x - 6, -3 - rise, '#WWLL#')
    strip(x - 5, -2 - rise, '#MWWLLM#')
    strip(x - 6, -2, '##SMLWW#')
    strip(x - 6, -1, '#WWLMSL#')
    strip(x - 5, 0, '#MWLLS#')
    strip(x - 4, 1, '#SWLML#')
    strip(x - 2, -2, '##L##')
    strip(x - 2, -1, '#LWMS#')
    strip(x - 2, 0, 'LVWTL#')
    strip(x - 2, 1, '#MTLS#')
    strip(x - 2, 2, '##M##')
    if (!rotor) {
      strip(x + 3, -1, 'WWL')
      dot(x + 3 + (step % (end - x - 3)), -1, firing ? 'V' : 'W')
      dot(end - 1, 0, firing ? 'W' : 'L')
    }
    dot(x + 2, 0, step === 0 || firing ? 'W' : 'L')
    dot(x - 3 - (step % 3), -2, firing ? 'V' : 'W')
  } else {
    // Two pointed ears and a half-mask sit on the stock. The pink and
    // mint streamers curl along the muzzle instead of trailing shots.
    const x = rotor ? 5 : 6
    const y = -4 - (firing ? 1 : wave)
    strip(x - 3, y, '##...##')
    strip(x - 3, y + 1, '#L#.#L#')
    strip(x - 3, y + 2, '#MLWLM#')
    strip(x - 3, -2, '#WWLWW#')
    strip(x - 3, -1, '#MWLWM#')
    strip(x - 3, 0, '#V#T#V#')
    strip(x - 3, 1, '#SMWMS#')
    strip(x - 2, 2, '#W#W#')
    strip(x - 1, 3, '###')
    const tail = rotor ? 3 : end - x - 3
    for (let i = 0; i < tail; i++) {
      const bend = i === 0 ? 0 : Math.round(Math.sin((step - i) * Math.PI / 4))
      dot(x + 3 + i, bend - 1, firing ? 'W' : 'L')
      dot(x + 3 + i, bend, i === step % tail ? 'W' : 'M')
      dot(x + 3 + i, bend + 1, firing ? 'V' : 'T')
      if (gun === 'forge' || gun === 'swarm') dot(x + 3 + i, 3, i % 3 ? 'L' : 'S')
    }
    dot(x, 0, step === 6 && !firing ? 'M' : 'W')
  }
  const colors = palettes[skin]
  const runs = []
  for (let y = 0; y < height; y++) {
    for (let i = 0, j; i < width; i = j) {
      const key = pixels[y * width + i]
      j = i + 1
      while (j < width && pixels[y * width + j] === key) j++
      if (key !== '.') runs.push([i, y, j - i, flash && key !== '#' ? '#fff8db' : colors[key]])
    }
  }
  return runs
}

const cache = Array.from({ length: 4 }, () => new Map())
function paint(c, runs, x, y) {
  for (const [u, v, len, color] of runs) {
    c.fillStyle = color
    c.fillRect(x + u, y + v, len, 1)
  }
}

// One atlas per equipped gun and theme, containing the idle loop, the
// open mechanism and its damage flash. Camera angle and recoil remain
// continuous transforms, including the two independently spinning heads.
function makeGun(gun, skin) {
  const rows = bodies[gun]
  const top = gun === 'forge' ? -5 : gun === 'scatter' || gun === 'swarm' ? -4 : -3
  const frames = Array.from({ length: 17 }, (_, n) =>
    frame(rows, top, gun, skin, n & 7, n >= 8 && n < 16, n === 16))
  const rotor = gun === 'maul' ? flywheel : gun === 'saw' ? buzz : null
  if (rotor) {
    for (const flash of [false, true]) {
      const wheel = []
      const gap = (rotor.length - 9) / 2
      rotor.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const jewel = hubs[skin][y - gap]?.[x - gap]
          const key = jewel && jewel !== '.' && row[x] !== '.' ? jewel : row[x]
          if (key !== '.') wheel.push([x, y, 1, flash && key !== '#' ? '#fff8db' : palettes[skin][key]])
        }
      })
      frames.push(wheel)
    }
  }
  let sheet
  return (c, n, x, y) => {
    if (!canStamp(c)) return paint(c, frames[n], x, y)
    // Transparent gutters keep nearest-neighbor sampling from catching a
    // pixel of the adjacent pose as either barrel turns between grid lines.
    sheet ??= canvas(22 * 5, 17 * 4, ctx => {
      frames.forEach((runs, i) => paint(ctx, runs, i % 5 * 22 + 1, Math.floor(i / 5) * 17 + 1))
    })
    c.drawImage(sheet, n % 5 * 22 + 1, Math.floor(n / 5) * 17 + 1, width, 15, x, y, width, 15)
  }
}

export function drawMythic(c, gun, t, kick, flash, hat, rear = null) {
  const skin = hat - 13
  if (!Object.hasOwn(bodies, gun)) gun = 'rivet'
  let draw = cache[skin].get(gun)
  if (!draw) {
    draw = makeGun(gun, skin)
    cache[skin].set(gun, draw)
  }
  const n = flash ? 16 : (Math.floor(t * 10) & 7) + (kick > 0 ? 8 : 0)
  c.save()
  c.imageSmoothingEnabled = false
  if (gun === 'twin') {
    c.fillStyle = '#17132c'
    c.fillRect(-4, -2, 8, 5)
    c.fillStyle = flash ? '#fff8db' : palettes[skin].T
    c.fillRect(-4, 0, 8, 1)
    c.save()
    if (rear) {
      c.translate(-rear.reach, 0)
      c.rotate(rear.turn)
    }
    c.scale(-1, 1)
    draw(c, n, 1 - kick, 1 - baseline)
    c.restore()
  }
  draw(c, n, -kick, -baseline)
  if (gun === 'saw' || gun === 'maul') {
    const close = gun === 'maul'
    c.translate(14 - kick, 0)
    c.rotate(t * (close ? 12 : 7) + kick * 0.4)
    const pivot = close ? -7 : -6
    draw(c, flash ? 18 : 17, pivot, pivot)
  }
  c.restore()
}
