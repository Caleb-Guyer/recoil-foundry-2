import { workerInk, rect as r, text, clamp, cream, mint, red, canvas, canStamp, R } from './ink.js'
import { seat, ink, rule, fog, callout } from './combat-ui.js'

// Echo the silhouettes on the field. The dome and the square twin
// exhausts also work in monochrome or in the middle of a damage flash.
export function helmet(c, p, x, y) {
  const color = seat(p)
  if (p.id) {
    for (const dx of [1, 11]) {
      r(c, x + dx, y - 2, 4, 5, color)
      r(c, x + dx + 1, y - 1, 2, 2, ink)
    }
    r(c, x + 1, y + 2, 14, 8, color)
    r(c, x + 3, y + 10, 10, 1, color)
    r(c, x + 2, y + 4, 12, 4, ink)
    for (const d of [0, 1]) {
      r(c, x + 3 + d * 7, y + 5, 3, 1, cream)
      r(c, x + 5 + d * 4, y + 6, 2, 1, cream)
    }
  } else {
    r(c, x + 5, y, 6, 1, color)
    r(c, x + 3, y + 1, 10, 10, color)
    r(c, x + 1, y + 3, 14, 6, color)
    r(c, x + 3, y + 3, 10, 5, ink)
    r(c, x + 4, y + 4, 8, 2, cream)
    r(c, x + 4, y + 6, 4, 1, color)
    r(c, x + 4, y + 1, 3, 1, cream)
  }
}
const icons = {
  cr_saber: [
    '       ##',
    '      ###',
    '     ### ',
    '    ###  ',
    '#  ###   ',
    ' ####    ',
    '  ##     ',
    ' #  #    ',
    '#        ',
  ],
  cr_turret: [
    '   ###   ',
    '  #####  ',
    '  ## ### ',
    '  #######',
    '  #####  ',
    '   ###   ',
    '  #####  ',
    ' ##   ## ',
    '###   ###',
  ],
  cr_pack: [
    '  #   #  ',
    ' ##   ## ',
    '  #####  ',
    '### # ###',
    '# ##### #',
    '  #####  ',
    ' #     # ',
    ' ##   ## ',
    '         ',
  ],
  cr_echo: [
    '   ####  ',
    ' #    ## ',
    ' ##    ##',
    ' ###   ##',
    '       ##',
    ' #     ##',
    ' ##   ## ',
    '  #####  ',
    '         ',
  ],
  cr_void: [
    '  #####  ',
    ' ##   ## ',
    '##       ',
    '#   ### #',
    '#  #  # #',
    '# ###   #',
    '       ##',
    ' ##   ## ',
    '  #####  ',
  ],
  cr_wing: [
    '    #    ',
    '    #    ',
    '   ###   ',
    ' ### ### ',
    '#########',
    '#  ###  #',
    '   ###   ',
    '  ## ##  ',
    '  #   #  ',
  ],
}
const coreImages = new Map()
function paintCore(c, rows, x, cy, color) {
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 9; j++) if (rows[i][j] === '#') r(c, x + j, cy + i, 1, 1, color)
}
function core(c, id, x, cy, color) {
  // Six silhouettes in two seat colors plus the charging color.
  if (!icons[id]) id = 'cr_void'
  if (workerInk || !canStamp(c)) return paintCore(c, icons[id], x, cy, color)
  const key = id + color
  let image = coreImages.get(key)
  if (!image) {
    image = canvas(9, 9, (b) => paintCore(b, icons[id], 0, 0, color))
    coreImages.set(key, image)
  }
  c.drawImage(image, R(x), R(cy))
}
function key(c, k, x, dry = false) {
  r(c, x, 14, 11, 11, dry ? red : rule)
  text(c, k, x + 3, 16, dry ? ink : cream)
}

// Continuous progress reads well through subsecond cooldowns. Keep
// the two inputs in fixed positions even with a fused second core.
export function charges(c, p, x, pad, recovery) {
  const tone = seat(p),
    springs = p.springs ?? 2
  key(c, pad ? 'B' : p.id ? 'L' : 'E', x + 5, p.dry > 0)
  for (let j = 0; j < 2; j++) {
    const start = x + 19 + j * 14,
      full = j < springs
    const v = full ? 1 : j === springs ? clamp((p.chargeTime || 0) / recovery, 0, 1) : 0
    const filled = R(11 * v)
    // Each slash steps one pixel left after each three-row band.
    for (let i = 0; i < 3; i++) {
      const left = start + 2 - i,
        top = 16 + 3 * i,
        height = i === 2 ? 1 : 3
      r(c, left, top, 11, height, p.dry > 0 ? red : '#43445f')
      r(c, left, top, filled, height, full && !p.dashCD ? tone : fog)
    }
  }
  key(c, pad ? 'Y' : p.id ? 'J' : 'Q', x + 54)
  const ready = !(p.coreCD > 0)
  const color = ready ? tone : fog
  core(c, p.core, x + 69, 15, color)
  if (p.second) core(c, p.second, x + 80, 15, color)
  const start = x + (p.second ? 93 : 82)
  const width = x + 126 - start
  const progress = ready ? 1 : clamp(1 - p.coreCD / (p.coreMax || 1), 0, 1)
  const w = Math.round(width * progress)
  r(c, start, 18, width, 4, rule)
  r(c, start, 18, w, 4, ready ? tone : fog)
  if (!ready && w) r(c, start + w - 1, 17, 1, 6, cream)
  for (let i = 1; i < 4; i++) r(c, start + Math.round((width * i) / 4), 18, 1, 4, ink)
}

// The return bosses use the same center lane as the other rivals.
// Put the verb there. The matching objects and colors live in the arena.
const brief = {
  'DODGE THE HOOK OR KICK IT BACK': 'DODGE OR KICK HOOK',
  'DODGE OR KICK THE FEATHERS BACK': 'DODGE OR KICK',
  'JUMP OR KICK THE DIVE': 'JUMP OR KICK',
  'JUMP THE WAVE / KICK THE INGOT': 'JUMP THEN KICK',
  'KICK OR STOMP THE MINT INGOT': 'KICK OR STOMP',
  'JUMP THE ROLLING IRON': 'JUMP THE ROLLER',
  'JUMP THE MOLTEN FLOOR': 'JUMP THE LAVA',
  'MOVE AWAY FROM THE POUR': 'DODGE THE POUR',
  'RED LIGHT   /   RELEASE FIRE': 'RELEASE FIRE',
  'MOVE YOUR KICK OFF THE RED STAMP': 'LEAVE THE STAMP',
  'HIGH TRACK   /   STAY LOW': 'STAY LOW',
  'LOW TRACK   /   JUMP THE EXPRESS': 'JUMP THE EXPRESS',
  'JUMP + KICK THE HIGH TICKETS': 'JUMP + KICK',
  'KICK THE MINT TICKETS BACK': 'KICK THE TICKETS',
  'FIRE ON GREEN   /   STOP ON RED': 'FIRE ON GREEN',
  'LEAVE THE BURNING RING': 'LEAVE THE RING',
  'KICK NOW   /   LEAVE THE RING': 'KICK + MOVE',
}
export function returnCall(c, g, cue) {
  const action = g.finish ? 'LINE CLEAR' : brief[cue] || cue
  const cooling = action === 'KICK OR STOMP MINT' && g.loopBoss.t < g.loopBoss.cool
  const color =
    cooling ? cream : g.finish || action.startsWith('KICK') || action === 'JUMP + KICK'
      ? mint
      : g.conductor?.lit || action.startsWith('LEAVE')
        ? '#ff876e'
        : cream
  callout(c, action, color)
}
