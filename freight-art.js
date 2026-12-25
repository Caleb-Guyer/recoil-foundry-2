import { rect as box, line, dark, gold, mint, cream, R } from './ink.js'

const paint = {
  '#': dark,
  w: cream,
  y: gold,
  o: '#e47532',
  r: '#9c3840',
  f: '#ff5337',
  p: '#ff9d80',
  b: '#6985a1',
  s: '#b9d4dc',
  d: '#484664',
  m: mint,
  M: '#caffea',
  k: '#1b9686',
  c: '#67dcff',
  u: '#3974ce',
  B: '#344890',
  V: '#ffdaff',
  v: '#d782ff',
  h: '#9853da',
  l: '#603496',
  a: '#35235b',
  g: '#ccff71',
  G: '#65c055',
  t: '#30815e',
  q: '#ff5586',
  n: '#b74272',
}

// One pixel per cell. Compile the enamel stamps into horizontal runs once.
function stamp(source) {
  const rows = source.trim().split(/\s+/)
  const x0 = Math.floor(Math.max(...rows.map((row) => row.length)) / 2)
  const y0 = Math.floor(rows.length / 2)
  const runs = []
  for (const [j, row] of rows.entries()) {
    for (let i = 0, end; i < row.length; i = end) {
      end = i + 1
      while (row[end] === row[i]) end++
      if (row[i] !== '.') runs.push([i - x0, j - y0, end - i, paint[row[i]]])
    }
  }
  return (c, x, y) => {
    for (const [u, v, w, col] of runs) box(c, x + u, y + v, w, 1, col)
  }
}

const icons = new Map([
  [
    'scrap',
    stamp(`
    .........ww..
    ........wwww.
    ...yyyy..ww..
    ..wwwyyy..w..
    .ywwyyyyy....
    .yyy#yyyy....
    oyy###yyyo...
    .yyy#yyyo....
    .oyyyyyyo....
    ..oyyyyo.....
    ...oooo......`),
  ],
  [
    'fuse',
    stamp(`
    .........y...
    ......f.ww.f.
    .......ywy...
    ...ssso..o...
    ...bdb....f..
    ..wppffr.....
    .wpfffffr....
    .pfffwwfr....
    .ffwwyyfr....
    .fwyfffrr....
    ..ffrrrd.....
    ...rrrd......`),
  ],
  [
    'fork',
    stamp(`
    ......MMMM...
    .....Mmmm....
    ....Mmmm.....
    ...Mmmm......
    ..Mmmm.......
    .MmmmmMMMMMM.
    MmkkkMmmmmm..
    ...kMmm..mm..
    ..kMmm....mk.
    ..mmm.....mk.
    .mm........k.
    .m...........
    k............`),
  ],
  [
    'whistle',
    stamp(`
    ...w.....w...
    .w..s...s..w.
    ..s.......s..
    .....wwwyy...
    ....wwyyyoo..
    ....wyryyoo..
    ....yyyyyoo..
    wwwyyyy#yoo..
    yyyooyy#yoo..
    ooo.oyyyoo...
    .....oooo....
    ........oyy..
    .........oo..`),
  ],
  [
    'boot',
    stamp(`
    wwww.........
    .wwww...fff..
    ..sswwwpppff.
    .wwwss#fyyr..
    ..sssb#ffrr..
    ..wwb#fyyr...
    ...b#fffr....
    ....pfffr....
    ....fffrrryy.
    ....ffrpffyyo
    ....rrrroooo.
    ....ss.sssss.
    ....bb.bbbbb.`),
  ],
  [
    'moth',
    stamp(`
    ....w...w....
    .Mc..s.s..cM.
    cccu..s..uccc
    cwwcu.w.ucwwc
    cuuucuyucuuuc
    ucuuucwcuuucu
    .uBuuuouuuBu.
    ...BBByBBB...
    ..uccuouccu..
    ..cwuByBuwc..
    ..cuB.o.Buc..
    .uB.......Bu.
    .c.........c.`),
  ],
  [
    'wheel',
    stamp(`
    .....www.....
    .ws..ssb..ss.
    .swwsssssssb.
    ..ws..s..bb..
    ..s.b.b.b.b..
    wss..yyy..bbs
    wsssby#ybbbbb
    ssb..ooo..bbd
    ..b.b.b.b.b..
    ..bs..b..bs..
    .sbbssssbbbb.
    .bb..bbb..bd.
    .....bbd.....`),
  ],
  [
    'magnet',
    stamp(`
    .....y..w....
    ..y...w...o..
    .wss.....wss.
    .sbb..y..sbb.
    .ddd.....ddd.
    .pff.....pff.
    .pff.....pfr.
    .pff.....ffr.
    .pffr...fffr.
    .ffpfffffrrr.
    ..fffffffrr..
    ...frrrrrr...
    ....rrrrr....`),
  ],
  [
    'coin',
    stamp(`
    ....wwwwy....
    ..wwyyyyyo...
    .wyoorrroyo..
    .woyyyyyyoo..
    wyoyywwyyoyo.
    wyoywwwwyoyor
    wyoywwwwyoyor
    yyoyywwyyoyor
    .yoyyyyyooyor
    .yooyyyoooyor
    ..oyooooyoor.
    ...ooooorrr..
    ......rrr....`),
  ],
  [
    'kite',
    stamp(`
    .....w.......
    ....wwyy.....
    ...ppwyyy....
    ..ppfwwyyy...
    .ppffwwyyyo..
    .fwwwMwyyyyo.
    ..fyywMwwwww.
    ..oyyywffr...
    ...oyywfr....
    ....oywr...m.
    .....or..mmm.
    .......ww..k.
    ......m......`),
  ],
  [
    'anchor',
    stamp(`
    .....www.....
    ....ws..s....
    ....ws..s....
    .....sbs.....
    ...sssssss...
    ......sb.....
    ......sb.....
    .w....sb...w.
    wws...sb..wws
    sbs...sb..sbs
    ..sb..sb.sbs.
    ...ssbsbsbb..
    .....bdb.....`),
  ],
  [
    'needle',
    stamp(`
    .........sss.
    ........sw.bs
    .......sw..sb
    ...mmmww..sb.
    ..m...mmwsb..
    ..k.wsbmm..m.
    .m.wsb.....m.
    .mwsb..m..mk.
    .wsb.mmmmk...
    wsb.m........
    w....km...m..
    .......mmm...`),
  ],
  [
    'spool',
    stamp(`
    .wwyyyyyyyyo.
    ..oooooooor..
    ...ppffffrr..
    ..frrppppff..
    ..pffffrrrr..
    ..rrrppppff..
    ..pffffrrrf..
    ..rrrppppff..
    ..pffffrrro..
    ..rrrpppff.o.
    ..ffrrrfr..o.
    .wwyyyyyyyo.o
    ..ooooooorr.r`),
  ],
  [
    'drum',
    stamp(`
    .wy......ww..
    ..oy....yo...
    ...oy..yo....
    ....ooy......
    ...wwwwww....
    .wwssssssww..
    .yywwwwwwyy..
    .pfrffffpfr..
    .fyffffyfyr..
    .rryffyrryr..
    .rrryyrrryr..
    .oyyyyyyyyo..
    ...oooooo....`),
  ],
  [
    'clap',
    stamp(`
    .....o...w...
    ..w.oyo....w.
    ..wyyo...ww..
    ...wyyyo.....
    ....oyyyyo..w
    ......oooyyy.
    .........roy.
    .....ooo....y
    ....oyyyo....
    .wwwwwwwwwww.
    oyyyyyyyyyyyo
    ..oooooooorr.
    ......o......`),
  ],
  [
    'seed',
    stamp(`
    ..........gG.
    .........ggG.
    ..ggg...ggG..
    .gGggg.ggGt..
    ..GGgggGGt...
    ..ttGGGt.....
    ......G......
    ......G......
    ....ooyyo....
    ...oyyywyo...
    ...oyyyoor...
    ....ooorr....
    ......rr.....`),
  ],
  [
    'bloom',
    stamp(`
    ....ww.gg....
    ....wpqqg....
    .qqqppqq.qq..
    wpppqqqqqqqq.
    pqqqyyyyqqpqq
    .qqywwyyoqppq
    ...oyooyoqtq.
    ..qqoooqqq...
    .qqpqqqppqq..
    .ppqqtqqppq..
    ..qt..Gtqq...
    ....ggG..t...
    ....tGG......`),
  ],
  [
    'prism',
    stamp(`
    ......w......
    .....wMw.....
    .....wwM.....
    ....wccMu....
    ....wcccu....
    ...wcucvvooff
    ...wcuuvyyyyy
    wwwscuVvggggg
    ...cuvVvccccc
    ..ccuvvuuhhhh
    ..cuuhvvnnnnn
    .ccuuuhhhhl..
    .uuBBllllll..`),
  ],
  [
    'lens',
    stamp(`
    ....wwwww....
    ..wwmcccss...
    .wswwccuusb..
    .wcwcccuuub..
    .wcccccuuub..
    .wcccuuuBBb..
    .scuuuuBBsb..
    ..sbBBBBbsb..
    ...ssssbbsyo.
    .........yyo.
    ..........yyo
    ...........yr
    ............r`),
  ],
  [
    'wick',
    stamp(`
    .......o.....
    ......oy.....
    .....oyy.....
    .....ywyo....
    ....fywwyo...
    .....fyo.....
    ......d......
    ....wwws.....
    ....wsws.....
    ....wsbs.....
    ....wsbs.....
    ..yyyyyyyyy..
    ...oooooor...`),
  ],
  [
    'ice',
    stamp(`
    ......w......
    ...M..M..M...
    ...c..c..c...
    .Mccu.c.uccM.
    ....ucccu....
    .M..cMwMc..M.
    ..ccMwwwMcc..
    .M..cMwMc..M.
    ....ucccu....
    .Mccu.c.uccM.
    ...c..c..c...
    ...M..M..M...
    ......c......`),
  ],
  [
    'wasp',
    stamp(`
    ....cM..cM...
    ...cwwccwwc..
    ...cccwcccu..
    .w..ucucuu...
    ..oyyybyyby..
    .yyyyyByyByy.
    .yp#wyByyByyw
    .oyyyyooyByy.
    ..roooBooBo..
    ...o.o..o....
    ..o...o..o...
    .............`),
  ],
  [
    'hive',
    stamp(`
    .....oo......
    ...wyyyyy....
    ..oyyyyyyo...
    ...oooooo....
    ..wyyyyyyyo..
    .oyyyyyyyyyo.
    ..oooo##oor..
    .wyyy####yyo.
    oyyyy####yyyo
    .oooo####ooo.
    ...y......o..
    ...o.....yy..
    .........oo..`),
  ],
  [
    'shell',
    stamp(`
    .....ggg.....
    ...ggGGGgg...
    ..ggGtttGgG..
    .gggtgggtGGG.
    .gGttggGtGGG.
    gGtGGtttGtGGt
    gttgGtggGttGt
    tGGGttGGttGGt
    tyyyyyyyyyyyo
    .ywwyyyyyooo.
    ..oooooooorr.
    .....rrrr....
    .............`),
  ],
  [
    'mirror',
    stamp(`
    ....yyyyy....
    ...ywwVVyo...
    ..yVVwwvvyo..
    ..yVVVvvvyo..
    ..yVvvvhhyo..
    ..yvvvhhlyo..
    ...yhhhllyo..
    ....yyyyyo...
    .....oyo.....
    .....pff.....
    .....pfr.....
    .....pfr.....
    .....yyo.....`),
  ],
  [
    'comet',
    stamp(`
    ............w
    .........wwy.
    .....w.wwyy..
    ....w.wwy..o.
    ...wwywy.oo..
    ..wwyyy.yo...
    .wyywyyyo..o.
    .wywwwyo.oo..
    wywwwwwyo....
    ywwwwwyyo....
    yoywwwyo.....
    .oyyyyo......
    ..oooo.......`),
  ],
  [
    'planet',
    stamp(`
    .........cccc
    ....VVvhc...c
    ...Vvvvhhl.cc
    ..Vvhhvvhhcc.
    ..Vhhhvvcccl.
    ..vvhhcMMhl..
    ..hhcMMhhhl..
    ..cMMhlllhh..
    ccMhhhlllhh..
    c..hllllll...
    c...lllll....
    cccc.........
    .............`),
  ],
  [
    'claw',
    stamp(`
    ....rr..rr..r
    ...ro..ro..ro
    ..roy.roy.roy
    ..oy..oy..oy.
    .oyw.oyw.oyw.
    .yw..yw..yw..
    .yw..yw..yw..
    yw..yw..yw...
    yw..yw..yw...
    w...w...w....
    w...w...w....
    w...w...w....
    .............`),
  ],
  [
    'fang',
    stamp(`
    ..pfffffffpp.
    .pfrrfffrrrfr
    .fwwssbbwwsfr
    .wwsb..bwwws.
    .wwsb..bswws.
    .wwsb..bswws.
    ..wwb..bsww..
    ..wwb..bsww..
    ..ws....sww..
    ...ws...sw...
    ...ws...sw...
    ....w...w....
    .............`),
  ],
  [
    'ghost',
    stamp(`
    ....MMMMM....
    ...MwwwwMM...
    ..MwwwwwwMm..
    .MwwwwwwwwMm.
    .Mw##ww##wMm.
    .Mw##ww##wMm.
    .MwwwwwwwwMm.
    .Mwww##wwwwm.
    .Mwwwwwwwwwm.
    .MwwwMmwwMmm.
    MmMmm.Mm..mm.
    Mm....Mm...k.
    m......m.....`),
  ],
  [
    'lantern',
    stamp(`
    .....yyy.....
    ....y...o....
    ....y...o....
    ..oyyyyyyyo..
    .oooooyoooor.
    ..ddwwwwwdd..
    ..dwyyyyywd..
    ..dwywwwywd..
    ..dwywwwywd..
    ..ddyyyyydd..
    .ryoooooooyr.
    .rfppfffffrr.
    ..rrrrrrrrr..`),
  ],
])

export function freightIcon(c, id, x, y) {
  icons.get(id)?.(c, x, y)
}

const lid = stamp(`
  ...#######################...
  ..#VVVVVVVVVVVVVVVVVVVVVVv#..
  .#Vvvsbvvvvvvvvvvvvvvvvbsvh#.
  #vvhhbbhhhhhhhhhhhhhhhhbbhlh#
  #hhllddllhhhhhhhhhhhhhllddll#
  #############################`)
const chest = stamp(`
  #aa##dd###############dd##aa#
  #vh#sb#hhhhhhhhhhhhhhh#bs#hv#
  #vh#sb#vvlhhhhhhhhhlvv#bs#hh#
  #hl#bd#hvlhhhhhhhhhlvh#db#lh#
  #hl#bd#lllllllllllllll#db#lh#
  #aa#bd#################db#aa#
  #ll#sb#################bs#ll#
  #vh#bb#################bb#hv#
  .#ll##lllllllllllllllll##ll#.
  ..#########################..`)
const lock = stamp(`
  ..#####..
  .#wwwyo#.
  .#w###y#.
  .#y###o#.
  #########
  #wwwwyyy#
  #wyy#yyo#
  #yy###yo#
  #yyy#yyo#
  #ooooooo#
  .#######.`)

// The flying winch and case move as one, but only the rotor rises when
// the third catch trips. Its lifting cables pull the lid clear.
function winch(c, x, y, t, hot) {
  for (const side of [-1, 1]) {
    line(c, x + side * 2 - 1, y + 1, x + side * 9 - 1, y + 6, dark, 3)
    line(c, x + side * 2, y + 2, x + side * 9, y + 7, paint.s)
  }
  const span = 5 + R(11 * Math.abs(Math.cos(t * 21)))
  box(c, x - span, y - 1, 2 * span + 1, 3, dark)
  box(c, x - span + 1, y, 2 * span - 1, 1, paint.s)
  for (const u of [-span + 1, span - 2]) box(c, x + u, y, 2, 1, gold)
  box(c, x - 4, y - 2, 9, 7, dark)
  box(c, x - 3, y - 1, 7, 1, cream)
  box(c, x - 3, y, 7, 2, gold)
  box(c, x - 2, y + 2, 5, 1, paint.o)
  if (!hot) return
  for (let i = 0; i < 3; i++) {
    const f = (t * 1.9 + i / 3) % 1
    box(c, x - 5 - 14 * f, y + 3 - 5 * f * f, 3 - 2 * f, 2 - f, f < 0.5 ? cream : paint.s)
  }
}

const ticks = Array.from({ length: 48 }, (_, i) => {
  const a = (i * Math.PI) / 24
  return [Math.sin(a), -Math.cos(a)]
})

function range(c, f) {
  const filled = Math.floor(48 * f.charge)
  for (const [i, [dx, dy]] of ticks.entries()) {
    if (!f.active && !f.near && i % 2) continue
    const lit = i < filled
    const x = R(f.x + dx * 74),
      y = R(f.y + dy * 74)
    const d = i % 12 === 0 ? 3 : lit ? 2 : 1
    const u = R(dy * d),
      v = R(dx * d)
    line(c, x - u - 1, y + v - 1, x + u - 1, y - v - 1, 'rgba(23,19,44,.7)', 3)
    line(c, x - u, y + v, x + u, y - v, lit ? cream : f.near ? paint.v : paint.V)
  }
}

export function drawFreight(c, g) {
  const f = g.freight
  if (!f || f.x < g.cam - 80 || f.x > g.cam + 592) return
  const t = g.clock,
    x = R(f.x),
    y = R(f.y + 1.4 * Math.sin(t * 3))
  const open = f.phase === 3
  if (!open) range(c, f)
  const lift = open ? 4 : f.flash > 0 ? 2 : 0
  winch(c, x, y - 12 - lift, t, !open && f.active)
  if (lift) {
    box(c, x - 13, y - 1 - lift, 27, 2 + lift, dark)
    if (f.flash > 0) box(c, x - 11, y - lift, 23, lift, cream)
    else {
      box(c, x - 11, y - lift, 23, 1, paint.l)
      box(c, x - 12, y - 1, 24, 1, paint.h)
      for (const u of [-11, 10]) box(c, x + u, y - lift, 2, lift - 1, paint.b)
    }
  }
  lid(c, x, y - 3 - lift)
  chest(c, x, y + 6)
  if (!open) lock(c, x, y)
  for (let i = 0; i < 3; i++) {
    const col = i < f.phase ? mint : f.active && i === f.phase ? cream : paint.b
    box(c, x - 6 + i * 5, y + 7, 3, 2, col)
  }
}
