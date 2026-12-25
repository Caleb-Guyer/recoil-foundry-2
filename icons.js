// Inventory miniatures. Each enamel cell is two screen pixels, edged in
// one pixel of dark ink so the same stamp can sit on either menu colour.
const paint = {
  '#': '#17132c',
  d: '#454162',
  b: '#6883a0',
  s: '#aac9d0',
  w: '#fff5d4',
  y: '#ffbe47',
  o: '#ed7732',
  r: '#ac3d46',
  f: '#ff4c39',
  p: '#ff9690',
  k: '#14847f',
  m: '#39e7b8',
  M: '#caffea',
  c: '#54c7ff',
  u: '#3972bd',
  v: '#b078ed',
  V: '#edbaff',
}

const art = {
  split: `
  .........wy
  ........wyyo
  .......wyyor
  ......wyyor
  .....syyor
  wwwwss
  yyyybs
  oooood
  .....syyor
  ......wyyor
  .......wyyor
  ........wyyo
  .........wy`,
  bounce: `
  ........wyyo
  ........wyyyo
  .......wywyy
  w.....wyoyo
  wy...wyo
  .wy.wyo
  ..ywyo..w
  ...yo..y
  .o..y....o
  sssssssssssss
  bbbddbbbbddbb`,
  impact: `
  .....f....y
  .....fo..yf
  .f..fyf.yyf
  .of.oyyoyo
  .fyoywyyo..f
  ..yywwwyyyof
  .fyywwwyyof
  fyoyywyyo
  ..oyfyyoyf
  .ff..oyo.of
  .....fy...f
  ......f`,
  pierce: `
  .....sb..sb
  .....bd..bd
  .....bd..bd
  ...wwwssww
  ssbyyyyyyywo
  bbboooooooyor
  ...rrrddrrr
  .....sb..sb
  .....bd..bd
  .....bd..bd`,
  ice: `
  .....w
  ...w.w.w
  .w..wcw..w
  .c..cwc..c
  ..wc.w.cc
  wwcwwwcccww
  ..wc.w.cc
  .c..cwc..c
  .w..wcw..w
  ...c.w.c
  .....c`,
  ember: `
  .....f
  .....of
  ....fyof
  ..f.fyyo..f
  ..ofyyyof.f
  .foyyoyyofo
  .fyoywyyoyo
  fyoowwwyyof
  fyyowwwyyof
  .oyywwwyof
  ..oyyyyof
  ...foof`,
  chain: `
  ......wwyyo
  .....wwyyo
  ....wwyyo
  ...wwyyo
  ..wwyyo
  .wwyyyyyyyo
  .ooooowwyo
  .....wwyo
  ....wwyo
  ....wyo
  ...wyo
  ...yo
  ..o`,
  orbit: `
  ..ssss..c
  .sb..bscwc
  sb....scyc
  s......oc.s
  b...yyy...b
  ...ywwwy
  b...yyy...b
  s.co......s
  .cycs....bs
  .cwcsb..bs
  ..c..ssss`,
  echo: `
  ......swwwwy
  ......syyyyyo
  ..www.byyyyyo
  ......booorr
  ......brrr
  .....sVVVVv
  .....sVvvvvv
  .VVV.bvvvvvv
  .....buuuuu
  .....duuu`,
  return: `
  ....wwwwww
  ...wyyyyyyo
  ..wyo....oyr
  ..yo......yo
  .oo.......yo
  .....y....yo
  ....wy....yo
  ...wyywwwwyo
  ..wyyyyyyyyo
  ...oyyooooo
  ....oy
  .....o`,
  swarm: `
  ........mw
  .......mywwm
  ......myyyy
  .....kkooo
  ..ww.k
  .myww....ww
  myyym...myww
  kooo...myyym
  kk....kooo
  k....kk
  ....k`,
  burst: `
  .....ww
  ....wyyw
  ww..wyyo..ww
  wyw.oyyo.wyw
  yyyw.oo.wyyy
  .yyo....oyy
  ..o..yy..o
  ...o.yy.o
  ....oyyo
  ....soos
  ....bbbb`,
  big: `
  .....www
  ....wyyyo
  ...wyyyyoor
  ..wyyyyyyoor
  .wyyyyyyyyoor
  .wyyyyyyyyoor
  .wyyyyyyyyoor
  .wyyyyyyyyoor
  .ssbbbbbssbbd
  .bbbbbbbbbbbd
  ..oooooooor
  .yyyyyyyyyyo
  .oooooooooor`,
  mirror: `
  .....ss
  .....bb
  ..w..bd..w
  .wwy.bd.yww
  wyyy.bd.yyyw
  .oyo.bd.oyo
  ..o..bd..o
  .....bd
  .....bd`,
  smart: `
  .....f
  ...fffff
  ..fp.f..f
  .fp..r...f
  .f...w...f
  fffrwywrfff
  .f...w...f
  .f...r...f
  ..r..f..f
  ...fffff
  .....f`,
  flak: `
  .......wwwww
  ......wssbb
  .....wssb
  .....bb
  wwy...yw
  yyo...yyyyyy
  oor...oooo
  ....s
  ....wss
  .....wssb
  ......wssbb
  .......sbbbd`,
  clock: `
  ....yyyo
  ....ooo
  ...wwww..wy
  ..wyyyyyoor
  .wy####yyo
  wy###w###yo
  wy###w###yo
  wy###www#yo
  wy#######yo
  .oy#####yo
  ..oyyyyyo
  ...ooooo`,

  cloud: `
  ........Mwww
  ......Mwwwwc
  .....Mwwwccu
  .....Mwwcccu
  ...M.wwccuu
  ...Mwccc
  ..Mwwcccuu
  ..Mwc.uu
  ..Mc...
  .Mc
  .c
  u`,
  stomp: `
  ...wwwwm
  ...mmmkk
  ...dsmkd
  ...bdmmk
  ...bdmkkww
  ..sbdkkkkmm
  ..sbwwwwwws
  ..ddddddddd
  w...y..y....w
  .y..o..o...y
  .oyoooooooyo
  yyo.......oyy`,
  jet: `
  .....ww
  ....wmmw
  ...wmmmkb
  ...wmddmk
  ...wmcsmk
  ...wmdduk
  ..wmmmmmkk
  .wwwkkkksbb
  .wm.ywyo.bs
  .mk.owyo.bd
  .....wy
  .....yo
  .....o`,
  skip: `
  .....wm
  ....wmmm
  ...wmmmmm
  ..wmkkkmmm
  .wmk....kmm
  .kk..wm..kk
  ....wmmm
  ...wmmmmm
  ..wmmkkmmm
  .wmkk..kkmm
  .kk......kk`,
  skate: `
  ....wwwww
  ....kmmmk
  .ss..bssb
  ....mmssk
  www.mmkwws
  ...mmmkmmms
  ss.ssssssssb
  ...ddddddddd
  ...wy....wy
  ...yo....yo`,
  wings: `
  w...........w
  ww.........ww
  wmm..yy...mmw
  .wmmwyyo.mmw
  wmmkoyyommmkw
  .wmmoyyommkw
  ..wksbbskmw
  ...ksbbskk
  ....oyyo
  ....oooo`,
  shock: `
  .......wwc
  ...mc.wmc
  ..m..wmc..m
  .k..wmc....k
  .m.wmmmmm..m
  .k...mwc...k
  .k..wmc....k
  ..m.mc....m
  ...mc.kmmk
  ..mc`,
  dive: `
  .....mm
  ...k.mm.k
  ...m.mm.m
  .w...mm...w
  .ww..mm..ww
  ..wmmmmmmw
  ...wmmmmw
  ....kmmk
  o....kk....o
  .yy...y...y
  ..ooyyyooo
  ooo.......oo`,
  charge: `
  ..w..w..w
  .mmw.mw.mw
  ..mmw.mm.mm
  ...mmw.mm.mm
  ..mmk.mm.mm
  .mmk.mk.mk
  ..k..k..k`,

  bat: `
  .........ww
  ........wyyo
  .......wyyyo
  ..w...wyyyo
  .wms.wyyyo
  .skkwyyyo
  ...wyyyo
  ..wyyyo
  ..soo
  .sb
  sbd
  bbd`,
  hook: `
  ......sss
  .....sbbbs
  .....sb.bs
  .....sssss
  .......sb
  .......yo
  .w.....yo
  .wy....yo
  .wyo...yo
  .oy..wyyo
  ..oyyyyo
  ...oooo`,
  hot: `
  .....wwwww
  ..f..oyyyo
  ..of.bwffd
  .foy.bwffd
  .oyy.bbffr
  .oyw.bbfrrww
  foyw.bbfrrffo
  .oyyyssssssss
  ..fooobbbbbbd
  ...rrr`,
  pool: `
  .wwww...
  wssbsb...wy
  wsbbbd..wyo
  sbbbdd.wyo
  .bbdd.wyo
  .....wyo
  ....wyo
  ...wyowwww
  ..wyowssbsb
  .wyowsbbbd
  .yoo.sbbbd
  ......bbd`,
  heal: `
  .....ww
  ...wwyyww
  ...yyyyyy
  .....yy
  ..rr....rr
  .fppf..ffff
  fpwwpfffffff
  fppfffffffrf
  .ffrfffffrf
  ..frffffrf
  ...frffrf
  ....frrf
  .....rr`,
  mine: `
  .....y..y
  ..y..yyoo
  ...yoow..y
  ....o..yo
  ....sssb
  ...bssbbd
  .sbbbbbbbd
  swsbbbbbbbd
  sssbddddbbd
  bbddffffddbd
  .dddfpyfddd
  ..ddffffdd
  ....dddd`,
  twin: `
  ..wwww
  .wywoyo
  wywyyyor
  wyoyyyor
  yoooyoor
  .ooooo.wwww
  ..rrr.wywoyo
  .....wywyyyor
  .....wyoyyyor
  .....yoooyoor
  ......oooooo
  .......rrr`,
  stun: `
  .....w
  ....wyw
  ....wyyo
  .wwwyyyowww
  wyyyyyyyyyyo
  .oyyyyyyyyo
  ..oyyyyyyo
  ...oyyyoo
  ..wyoyoyo
  ..woo.oyyo
  .yo.....oo`,

  shell: `
  .......pp.pp
  ......pwfpfff
  ......pfffffr
  .......ffffr
  ........ffr
  .........r
  .pp.pp
  pwfpfff
  pfffffr
  .ffffr
  ..ffr
  ...r`,
  shield: `
  ....www
  ..wwmmmww
  wwmmkkkmmww
  wmkmkkkkkmw
  wmkkkmkkkmw
  wmkkwmwkkmw
  wmkkkmkkkmw
  .wmkkkkkmw
  .wmkkkkkmw
  ..wmkkkmw
  ...wmkmw
  ....wmw
  .....k`,
  steal: `
  ......c
  .....scu
  ....scuuu
  ....ccuuu
  ...wccuubd
  ..wsccuubdd
  ..scuuffddf
  .wsuufppfff
  .ssuufffffr
  .bbudrfffr
  ..dddrffr
  ....ddrr`,
  rage: `
  .f.........f
  .of..f....fo
  .oyfoof..fyo
  .oyyyyyyyyo
  .fffpppffff
  rpffffffffff
  rffddffddffr
  .ffwwddwwfr
  ..ffffffff
  ...ffrrff
  ....frrf
  .....rr`,
  clutch: `
  ..mm....mm
  .mmMm..mmmM
  mMMmmmMmmmmm
  mMmmmwwmmmmm
  kmmmmwwmmmmk
  .kmwwwwwwmk
  .kmwwwwwwmk
  ..kmmwwmmk
  ...kmwwmk
  ....kmmk
  .....kk`,
  cash: `
  .....wwy
  .ww..wyy..yy
  .wywwyyyyyyo
  ..wwyyyyyyo
  ..wyyoooyyo
  wwyyy###yyooo
  wyyyy###yyooo
  yyyyy###yyooo
  ..oyyyyyyoo
  ..oyyyyyyoo
  .oyooooooooo
  .oo..ooo..oo
  .....ooo`,
  thorns: `
  .....w
  ..s..s..s
  ..bb.s.bb
  .bbff.ffbb
  ..fpfffff
  wsfwfffffsw
  ..ffpfffr
  .bbfffffbb
  ..bbfrfbb
  ..s..s..s
  .....w`,
}

const stamps = new Map()
for (const [id, shape] of Object.entries(art)) {
  const rows = shape.trim().split(/\s+/)
  const width = Math.max(...rows.map((line) => line.length))
  const cells = []
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '.') cells.push([i * 2 - width, j * 2 - rows.length, paint[row[i]]])
    }
  }
  // Pick a bright enamel cell away from the edge for the glint.
  cells.glint = cells.find(
    ([u, v, col]) =>
      Math.abs(u) < 9 &&
      Math.abs(v) < 9 &&
      (col === paint.w || col === paint.M || col === paint.y || col === paint.s),
  )
  cells.phase = (stamps.size * 37) % 112
  stamps.set(id, cells)
}
export function partIcon(c, id, x, y, t = 0) {
  const cells = stamps.get(id)
  if (!cells) return
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.fillStyle = paint['#']
  for (const [u, v] of cells) c.fillRect(u - 1, v - 1, 4, 4)
  for (const [u, v, col] of cells) {
    c.fillStyle = col
    c.fillRect(u, v, 2, 2)
  }
  if (t > 0 && cells.glint) {
    const n = (Math.floor(t * 32) + cells.phase) % 112
    if (n < 9) {
      const [u, v] = cells.glint
      const a = 3 - Math.floor(Math.abs(n - 4) * 0.65)
      c.fillStyle = '#fff'
      c.globalAlpha *= 0.92 - 0.16 * Math.abs(n - 4)
      c.fillRect(u - a, v, 1 + a * 2, 1)
      c.fillRect(u, v - a, 1, 1 + a * 2)
    }
  }
  c.restore()
}
