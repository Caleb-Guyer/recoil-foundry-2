import { canStamp, canvas, dark } from './ink.js'

// Fit the moving parts around the original grip, Mythic inlay and rotor.
// Each plate is drawn from the grip out, including the rear Twin pistol.
const brass = ['#853f31', '#e68829'], ember = ['#832238', '#ed4031']
const ice = ['#354079', '#359cdd'], leaf = ['#2b594d', '#5bb448']
const rose = ['#762452', '#e44572'], violet = ['#412b72', '#8757d8']
const mint = ['#135463', '#159d89']

const parts = {
  // High hammer, rotating cylinder and brass lever.
  quickdraw: [brass, (put, i, fire) => {
    put(fire ? 4 : 2, -5, '### #wm## .#hh#')
    put(8, -4, '.#####..# #wlllm##l #lmmmhlml #mhxhhlhh #mhhhx### #hmmmx# .#####')
    put(5, 2, '#m#...#h# #hl###lm# .#hmllh# ..#####')
    put(10, -2 + (i >> 1), fire ? 'ww' : 'll')
  }],
  // Three barrels revolve inside the collar. Shells feed from below.
  redshift: [ember, (put, i, fire) => {
    put(8, -4, '..####### .#wbnnnb# .#bxxxxb# .#snnnnn# .#bxxxxn# .#bnxxxx# .#nxxxnn# ..#######')
    for (let j = 0; j < 3; j++) {
      const y = -3 + 2 * j + (i & 1)
      put(11, y, (i >> 1) % 3 === j ? (fire ? 'lwwll' : 'mlwll') : 'hmmmh')
    }
    put(9, -3, '#s# #b# #n# #n# #x# #n# #x#')
    put(6, 2, '##### #lmlm# #mhmh# .#hxh# ..###')
    put(7 + i % 3, 3, 'w')
  }],
  // Radio mast and a pair of folding feet.
  relay: [ice, (put, i, fire, lift) => {
    put(9, -7, '.### #mlm# .#n# .#b### #wslsn# #nhmhx#')
    put(10, -6, i < 3 || fire ? 'lwl' : 'hmh')
    put(13, -3, '.### #sw# #hl# #hm# #hl# #nb# .###')
    put(8, 1, '.#### #slmb# #nhhn# .####')
    const open = fire || lift
    put(5, 4, open ? '..#b##.#b# .#s#...#n# #lm#...#ml# ###.....###' : '...#b##b# ..#s#.#n# .#lm#.#ml# .###...###')
  }],

  // Accretion ring with a moon that crosses in front of the core.
  supernova: [violet, (put, i, fire) => {
    put(8, -6, '...### .##wlm## .#lmhhm# #lmhxxhm# #lhx##xhl #mh####hm #mh####hm #lhx##xhl #mmhxxhm# .#lmhhl# ..##mm# ....##')
    const y = [0, 0, -1, -1, 0, 0, 1, 1][i]
    put(6, y, '...hmmmlllw lmlllmmh')
    put(12 + Math.round(4 * Math.cos(i * Math.PI / 4)), y - 1, fire ? 'ww wl' : 'wl lm')
  }],
  dragon: [ember, (put, i, fire, lift) => {
    const gape = fire ? 2 : lift
    put(6, -6, '###..### #lm###l# .#mlmlmm## ..#hmmlllm# ...#xwxhlmh ...#hhmhhh# ....#w#w#s#')
    put(8, 1, '#hmhhhhh# #hmh #mh# .#mh')
    put(9, 2 + gape, '.#s#w#w# #mmllllm #hhmmhh# .######')
    put(12, 1, fire ? 'lwwll' : i < 4 ? 'hmmlm' : 'hmmhm')
  }],
  aftershock: [mint, (put, i, fire, lift) => {
    put(5, -5, '.####### #ssbnbsb# #l#l#l#n# #m#m#m#x#')
    put(8, 0, '.###### #bnhmhbn# #xnbbbnx# .#lsbnm# .#mnbnh#')
    put(7, 2 + (fire ? 2 : lift), '..#sbsb# .##nnnn## #bllmllmn# #nnxxnnxx# .########')
    put(5 + 2 * (i % 3) + 1, -3, fire ? 'w' : 'l')
  }],

  // The front pair of bevelled mirrors tilt towards the rail on recoil.
  bankrobber: [violet, (put, i, fire, lift) => {
    const d = fire ? 1 : lift
    put(10, -6 + d, '....#### .###wll# #wllmm# #lmhh# .#xx#')
    put(10, 1 - d, '.#xx# #lmhh# #wllmm# .###wll# ....####')
    put(15, -4, '..## .#wl# #wlml #lmhm #mhhm #hlml .#hm# ..##')
    put(10 + i, -1, fire ? 'ww' : 'wl')
  }],
  stormloom: [mint, (put, i, fire) => {
    put(8, 1, '#nhhhhhhhh# #mlmmmmmlm# .#h#####h# ..hmmllmh')
    for (let j = 0; j < 3; j++) {
      const x = 9 + 3 * j
      put(x, -5, '.## #sn# #ln# #mn# #ln# #mn# #hn# .##')
      const charge = (i + j) % 3
      put(x + 1, -4 + charge * 2, fire ? 'ww' : 'wl')
      if (j && (fire || charge)) put(x - 1, -6 + (charge & 1), 'lw ml')
    }
  }],
  railrain: [ice, (put, i, fire) => {
    put(7, -6, '#### #wll### .#smlml### ..#nhmmllml# ...#########')
    put(8, 0, '##nnnnnnnnn# #lsbsbsbsbm#')
    for (let j = 0; j < 3; j++) {
      const out = (i >> 1) === j
      put(9 + 3 * j, 2 + (out ? 1 : 0), '#lm# #mn# #lh# .m#')
      if (fire || out) put(10 + 3 * j, 5, 'w')
    }
  }],

  tetherwheel: [brass, (put, i, fire, lift) => {
    put(5, -3, '..### .#wll# #lmhmm# #mhxxl# #lmhhm# .#hml# ..###')
    put(7 + (i & 1), -1, 'wl mh')
    put(6, 3, '#bh#......#n# #mlm#....#lm# .#hh######h#')
    put(8, 5 - (fire ? 1 : lift), '##h#####h# #mlmmmlmh# .###h####')
    put(9 + i, 6 - (fire ? 1 : lift), 'w')
  }],
  hitchhiker: [leaf, (put, i, fire, lift) => {
    const jaw = fire ? 0 : 1 - lift
    put(6, -5, '.#### #lmmm# #hxxhx# #mwwxmx #hhmhh# ##xxx# #mhlh# .#mh# ..##')
    put(9, -7 - jaw, '..##### .#wlmlm## #lmh##hlm# #hh#..#h#l# ..#....#.#')
    put(9, 3 + jaw, '##..#....# #mh#m##hl# .#lmlllm# ..#hhmh# ....###')
    put(8, -2, i === 5 ? 'hh' : fire ? 'wwl' : 'lw')
  }],
  scissorlift: [rose, (put, i, fire, lift) => {
    const gap = fire ? 0 : lift + 1
    put(8, -6 - gap, '.........### .....####wl# ...##wwllm# ..#slmmhh# .#mmhh### #mh### #h#')
    put(8, gap, '#h# #mh### .#mmhh### ..#slmmhh# ...##wwllm# .....####wl# .........###')
    put(6, -2, '.### #wlmb# #mwxh# #hlmh# .###')
    put(10 + i, -3 - gap - (i >> 2), 'w')
  }],

  swarmhalo: [brass, (put, i, fire, lift) => {
    put(4, -7 - lift, lift ? '..### ..#ws# ..#swb# ###bsb# #wsnbn# .#bsnn# ..####' : '#### #wsb## .#bsws# .##nbs# #wssbn# .###nn#')
    put(9, -4, '.###### #wlxllx# #lmxmlxh #mhxmhx# .###### #wlxllx# #lmxmlxh #mhxmhx# .######')
    put(10 + (i % 5), fire ? 1 : -3, 'w')
  }],
  ripcord: [rose, (put, i, fire) => {
    put(6, -5, '.### #wlm# #hmh# #mxm# #mxm# #hhh# #mxm# #mxm# #hmh# #mlm# .###')
    const x = fire ? 12 : 11
    for (const y of [-3, 3]) {
      put(10, y, 'mmmm')
      put(x, y - 2, '## #w## #slm# #h## ##')
      put(7 + (i % 5), y, 'l')
    }
  }],
  airraid: [ice, (put, i, fire, lift) => {
    put(5, -7, '### #wl## #mlsl## .#nmmlm## ..###nhhl## .....##nnn#')
    put(10, -2, '#lllsl# #mhhnn# ####### #lllsl# #mhhnn#')
    put(5, 3 + lift, '.### #lmh###### #nnsllblml# #mhhnnnnh# .########')
    put(7 + i, 5 + lift, fire ? 'ww' : 'w')
  }],

  sunskip: [leaf, (put, i, fire, lift) => {
    put(9, -6, '...### #.#wlm#.# #lmhhhml# .#m###m# .#h...h#')
    put(9, 2, '#h#...#h# #lm###ml# .#mlllmm# ..##nn##')
    put(6, 4 + (fire ? 0 : lift), '...#m#.#m#.# ###ln##ln##l# #wlllllllmmh# .##########')
    put(7 + i, 6 + (fire ? 0 : lift), 'w')
  }],
  glasshouse: [violet, (put, i, fire, lift) => {
    put(6, -7 - lift, '.....## #...#wl# #l##wlm# #wl#lmh# .#lmhm# ..#mmh# ...###')
    put(9, 1, '##......# #mh#..#l# .#mm##lm# ..#lmlmh# ..#wlmh# ...#lm# ....##')
    put(15, -3, '.## #wl #lm #mh #hm .##')
    put(12 - (i >> 1), -6 + i % 4 - lift, fire ? 'wl' : 'w')
  }],
  demolition: [ember, (put, i, fire, lift) => {
    put(6, 1, '####..#### #lml##lmlm# #mhhhmhmmm# #nnnbnnnbn# #hmmhhmhhm# .#########')
    put(11, -6, '.### #wmh# #hmm# #nbs# #mhx#')
    put(6, -5, '.### .#lm## #m##mh#')
    put(6, -7 + lift, i & 2 ? '.l lwl .l' : 'w. .l')
    put(10, 3, fire || i < 3 ? 'w' : 'h')
  }],

  chainbreaker: [ice, (put, i, fire, lift) => {
    put(6, -4, '.#### #slmb# #mnnh# #lmhm# #hnnh# #lmhm# .####')
    put(12, -7 + lift, '....### ..##wl# .#wmm# #lm## #mh#')
    put(3, 3, '...#sn# .##ln## #slm# #hn##')
    put(11, 3 - lift, '...#m# ..#ls# .#mn# #lmn# #hh# .##')
    put(7 + (i >> 1), fire ? -3 : 1, 'w')
  }],
  stampede: [brass, (put, i, fire, lift) => {
    put(7, -8 + lift, '..........### .........#wl# .......##ll# .######llmh# #wllllmmhh# #mmhhhhh## #hh#####')
    put(6, -2, '.#### #mmlm# #xhxw# #mhhh# .#hmm## .#wlmlm# .#mxmxm# ..#####')
    put(10, 3, i === 5 || fire ? 'wl' : 'll')
  }],
  skyforge: [violet, (put, i, fire, lift) => {
    put(3, -7 - lift, '#### #wll### .#smmll## #wllhhmml# .#slmllmm# ..##hhhmh# ....#####')
    put(7, 2, '##h#.#h## #mll#llm# #hhh#hhh# .##...##')
    put(9, 6 - lift, fire ? 'wl...lw' : 'lm...ml')
    put(4 + i, -6 - lift + (i >> 1), 'w')
  }],

  pincer: [rose, (put, i, fire, lift) => {
    const d = fire ? 2 : lift
    put(7, -7 + d, '...##### .##wlllm# #slmmhhl# #mh##.#m# #h#....##')
    put(7, 2 - d, '#h#....## #mh##.#m# #slmmhhl# .##wlllm# ...#####')
    put(7, -2, '### #lm# #hh# ###')
    put(8, -(i >> 1), 'w')
  }],
  bankheist: [brass, (put, i, fire) => {
    const face = i % 4
    put(8, i < 4 ? -8 : -7, face === 2 ? '..### ..#l# ..#m# ..#m# ..###'
      : face % 2 ? '..## .#wl# .#lm# .#mh# ..##' : '.### #wlm# #lwm# #mlh# .###')
    put(8, -2, '###### #lllml# #hmmhh# #hhxh# .###')
    put(13, -3, '### #wl #ml #hm #mh ###')
    put(9 + (i >> 1), -1, fire ? 'ww' : 'w')
  }],
  hotstreak: [ember, (put, i, fire, lift) => {
    put(6, -6 - lift, '#...## #m#.#m## .#mm#llm## ..#lmwllmh ...##mhh#')
    put(8, 1, '....#ml# .###mlh# #llmlmh# .#lmhh# #mh## .##')
    put(9, -3, '..### .#lml# #mhmlm# #hxlmh# .#hmh# ..###')
    const c = Math.round(Math.cos(i * Math.PI / 4))
    const s = Math.round(Math.sin(i * Math.PI / 4))
    put(12 + c, -1 + s, fire ? 'ww' : 'w')
    put(12 - c, -1 - s, 'l')
  }],
}

// Collapse overlapping pieces before stamping so the gears don't double
// in opacity during a fade. The idle and recoil loops share one tiny atlas.
const w = 22, h = 17, stride = w + 2, row = h + 2
const cache = new Map()
function paint(c, path, frame, x, y) {
  const [[shade, body], draw] = parts[path.id]
  const colors = {
    '#': dark, x: '#302340', n: '#445072', b: '#7095a8', s: '#bbdbe1',
    h: shade, m: body, l: path.color, w: '#fff8db',
  }
  const pixels = Array(w * h).fill('.')
  function put(u, v, pattern) {
    for (const strip of pattern.split(' ')) {
      const start = (8 + v++) * w + u
      for (let i = 0; i < strip.length; i++) if (strip[i] !== '.') pixels[start + i] = strip[i]
    }
  }
  const i = frame >= 16 ? 0 : frame & 7
  draw(put, i, !!(frame & 8) || frame === 17, +(i > 1 && i < 6))
  for (let v = 0; v < h; v++) {
    for (let u = 0, j; u < w; u = j) {
      const key = pixels[v * w + u]
      j = u + 1
      while (j < w && pixels[v * w + j] === key) j++
      if (key === '.') continue
      c.fillStyle = frame >= 16 && key !== '#' ? colors.w : colors[key]
      c.fillRect(x + u, y + v, j - u, 1)
    }
  }
}
function fit(c, path, n, x, y) {
  if (!canStamp(c)) return paint(c, path, n, x, y)
  let sheet = cache.get(path.id)
  if (!sheet) {
    sheet = canvas(6 * stride, 3 * row, ctx => {
      for (let j = 0; j < 18; j++)
        paint(ctx, path, j, j % 6 * stride + 1, Math.floor(j / 6) * row + 1)
    })
    cache.set(path.id, sheet)
  }
  c.drawImage(sheet, n % 6 * stride + 1, Math.floor(n / 6) * row + 1, w, h, x, y, w, h)
}
export function drawFittings(c, path, t, kick, flash, rear = null) {
  if (!Object.hasOwn(parts, path.id)) return
  const n = flash ? 16 + +(kick > 0) : (Math.floor(t * 10) & 7) + (kick > 0 ? 8 : 0)
  c.save()
  c.imageSmoothingEnabled = false
  fit(c, path, n, -kick, -8)
  if (path.gun === 'twin') {
    if (rear) {
      c.translate(-rear.reach, 0)
      c.rotate(rear.turn)
    }
    c.scale(-1, 1)
    fit(c, path, n, 1 - kick, -7)
  }
  c.restore()
}
