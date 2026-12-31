import { guardianNames } from './guardians.js'
import { receipt } from './cosmetics.js'
import { counterTip } from './boss-build.js'
import { learning } from './onboarding.js'
import { pairHint } from './pairing.js'
import { pilotHelmet } from './actors.js'
import { sidingOffer } from './sidings.js'
import { evolutions } from './evolutions.js'
import { rect as r, cream, mint, gold, red, dark, disk, text, line as l, canvas } from './ink.js'
import {
  ink,
  sun,
  fog,
  panel,
  bound,
  type,
  measure,
  blade,
  heading,
  stopHeading,
  pauseButton,
  action,
  badge,
  partText,
} from './panels.js'
import {
  ticketStock as mods,
  total,
  compatible,
  familyName,
  fusions,
  allJobs as jobs,
  scenes,
  weather,
  toward,
} from './catalog.js'
import { drawDeck } from './train.js'
import { dispatchScreen } from './dispatch-art.js'
import { stories, rollCost, extraCost } from './signals.js'
import { raids } from './raids.js'
import { rebuildHP } from './run.js'
import { waybills, freightItems, linkFor, nextEvolution } from './freight.js'
import { freightIcon } from './freight-art.js'
import { drawTrophy } from './trophies.js'
import { drawLantern } from './lantern.js'
import { drawBoss } from './boss.js'
import { drawConductor } from './conductor.js'
import { at, cog } from './view.js'
import { still } from './world.js'

function semaphore(c, x, y, t) {
  r(c, x - 5, y - 40, 11, 92, ink)
  r(c, x - 3, y - 40, 5, 92, '#555774')
  r(c, x - 3, y - 40, 2, 92, fog)
  r(c, x - 7, y - 42, 15, 5, ink)
  r(c, x - 5, y - 41, 11, 2, fog)
  r(c, x - 13, y + 8, 27, 16, dark)
  for (let i = 0; i < 3; i++) l(c, x - 11 + 7 * i, y + 19, x - 5 + 7 * i, y + 10, gold, 3)
  for (let i = 0; i < 2; i++) {
    const q = i ? 1 : -1,
      h = y - 25 + i * 23
    const rise = Math.round(3 * Math.sin(2 * t + i) + 9)
    l(c, x - 5, h - 5, x + q * 32 - 5, h + rise - 5, dark, 11)
    // Paint the band on the moving arm so it never slips over the outline.
    for (let j = 0; j <= 35; j++) {
      const cy = h + Math.round((Math.min(j, 32) * rise) / 32)
      r(c, x + q * j, cy - 3, 1, 7, j >= 21 && j <= 27 ? cream : i ? mint : red)
    }
    enamel(c, x, h, 8, dark)
    enamel(c, x, h, 5, i ? mint : red)
    enamel(c, x - 1, h - 2, 2, cream)
  }
}

// One cropped landscape per destination. Keeping it still makes the three
// choices easy to compare and avoids rendering several worlds each frame.
const landscape = (s) => still(s, 'ticket')
function windowView(c, scene, x, y, w, h) {
  const shift = [385, 123, 385, 365, 238, 316, 80, 319, 318, 177, 283, 273, 218, 238][scene] || 256
  c.drawImage(landscape(scene), Math.max(0, Math.min(252, shift - 130)), 0, 260, 119, x, y, w, h)
}
function pair(g, id) {
  return fusions.find(([m, n]) => (m === id && g.m[n]) || (n === id && g.m[m]))
}
// A short cue leaves room for the destination and any warning on
// neighbouring tickets. The active card uses the full equipment copy
// from partText(), including its exact stats and tradeoffs.
const cues = {
  split: '2 shots at half power',
  bounce: 'Bounce twice',
  impact: 'Explosive rounds',
  pierce: 'Pierce 3 more targets',
  ice: 'Chill on hit',
  ember: 'Burn foes for 2s',
  chain: 'Zap the next target',
  orbit: 'Two orbiting saws',
  echo: 'Repeat each shot',
  return: 'Shots curve back',
  swarm: 'Kills release seekers',
  burst: 'Fan every third shot',
  big: '40% more damage',
  mirror: 'Fire both ways',
  smart: 'Homing shots',
  flak: 'Hits scatter shards',
  clock: 'Fire 35% faster',
  cloud: 'Slow fall, more recoil',
  stomp: 'Land hard to blast',
  jet: 'Air shots drop bombs',
  skip: 'Double jump',
  skate: 'Sprint and ram foes',
  wings: 'Midair damage +70%',
  shock: 'Jump to fire sparks',
  dive: 'Tap down to slam',
  charge: 'Move fast for 3x fire',
  bat: 'Kick to deflect shots',
  hook: 'Double zip range',
  hot: 'Explosive kicks',
  pool: 'Wrecks bounce',
  heal: 'Heal every 4 kicks',
  mine: 'Kicks leave mines',
  twin: 'Two wrecks per kick',
  stun: 'Kick unmarked foes',
  shell: 'Heal and gain 2 slots',
  shield: 'Block a hit every 12s',
  steal: 'Heal every 12 kills',
  rage: 'Triple damage at 2 HP',
  clutch: 'One extra life',
  cash: 'Double kill payouts',
  thorns: 'Blast back when hit',
  wp_link: 'Hits make live fences',
  wp_link2: 'Fences fire at foes',
  wp_salute: 'Pierce every 6th shot',
  wp_salute2: 'Slugs fire sideways',
  wp_brass: 'Jump to fire casings',
  wp_brass2: 'Casings rain as darts',
  wp_choke: 'Stand still for a slug',
  wp_choke2: 'Slugs fire sonic waves',
  wp_mine: 'Air shots set traps',
  wp_mine2: 'Traps burst together',
  wp_breach: 'Close hits reload',
  wp_breach2: 'Double blast up close',
  wp_tap: 'Pause for a laser shot',
  wp_tap2: 'Aimed shots burn paths',
  wp_post: 'Hits plant live spikes',
  wp_post2: 'Spikes fire sideways',
  wp_print: 'Land to echo a shot',
  wp_print2: 'Two more echo shots',
  wp_catch: 'Catch for a free shot',
  wp_catch2: 'Caught saws orbit',
  wp_tree: 'Hits leave saw teeth',
  wp_tree2: 'Teeth hunt targets',
  wp_grind: 'Fire down for deck saws',
  wp_grind2: 'Deck saws climb walls',
  wp_hive: 'Hold to bank bees',
  wp_hive2: '6 bees make a giant',
  wp_wing: 'Kills grant escorts',
  wp_wing2: 'Escorts block shots',
  wp_coil: 'Weaving missiles',
  wp_coil2: 'Weaving hits arc',
  wp_pool: 'Shots leave hot pools',
  wp_pool2: 'Pools erupt in flames',
  wp_fuse: 'Release to detonate',
  wp_fuse2: 'Airbursts drop bombs',
  wp_well: 'Hits pull foes in',
  wp_well2: 'Wells return bullets',
  wp_edge: 'Hold to sweep a blade',
  wp_edge2: 'Spin for twin twisters',
  wp_drop: 'Swing midfall to slam',
  wp_drop2: 'Slams send floor saws',
  wp_guard: 'Rest to parry',
  wp_guard2: 'Parry to hurl blades',
  wp_cross: 'Reverse to cross rays',
  wp_cross2: 'Cross for a third ray',
  wp_sign: 'Release to burn trails',
  wp_sign2: 'Deck fires spread',
  wp_fork: 'Land to place a gun',
  wp_fork2: 'Two guns fire both ways',
  cr_carpet: 'Bombs split sideways',
  cr_tail: 'Fire at pursuers',
  cr_skids: 'First landing blasts',
  cr_flare: 'Split bombs drop flares',
  cr_burner: 'Bombs leave fire',
  cr_escort: 'Add an anti-air gun',
  cr_skip: 'Hop to extend bombing',
  cr_wake: 'Swings send waves',
  cr_guard: 'Parry in all directions',
  cr_combo: 'Spin every third slash',
  cr_return: 'Waves cut twice',
  cr_duel: 'First parry fires twice',
  cr_counter: 'Parry for blade rings',
  cr_storm: 'Spin for lightning',
  cr_tread: 'Cannon follows you',
  cr_blind: 'Cannon blocks 3 shots',
  cr_battery: 'Burst fire near cannon',
  cr_mortar: 'Cannon marks targets',
  cr_ram: 'Cannon runs over foes',
  cr_scrap: 'Blocked shots pay',
  cr_grid: 'Live wire to cannon',
  cr_patch: 'Rewind one wound',
  cr_reverse: 'Add a reverse ghost',
  cr_print: 'Echo ghost shots',
  cr_phase: 'Rewind stops bullets',
  cr_debt: 'Blast when healed',
  cr_splice: 'Cut foes between ghosts',
  cr_final: 'One last ghost volley',
  cr_brood: 'Kills add drones',
  cr_dive: 'Drones dive at marks',
  cr_screen: 'Crew blocks shots',
  cr_junk: 'Crew kills pay more',
  cr_queen: '4 drones summon a gun',
  cr_hive: 'Dives plant bombs',
  cr_stars: 'Block to fire back',
  cr_halo: 'Catch shots for saws',
  cr_tide: 'Vortex follows you',
  cr_frost: 'Outer ring chills',
  cr_nova: 'Return caught shots',
  cr_disk: 'Add saws near the well',
  cr_boost: 'Jump near well for lift',
  cr_comet: 'Cold kills shed shards',
  rl_acid: 'Stack acid on hit',
  rl_tar: 'Slicks slow bullets',
  rl_sac: 'Fire twice for poison',
  rl_dart: 'Dart foes as they aim',
  rl_spores: 'Kills spread acid',
  rl_flare: 'Land to ignite slicks',
  rl_fangs: 'Sacs spray needles',
  rl_mist: 'Kills make bullet traps',
  rl_pit: 'Slicks burn for 2s',
  rl_glide: 'Hold jump to glide',
  rl_wall: 'Wall jump',
  rl_spring: 'Bounce on landing',
  rl_turn: 'Turn to fling shrapnel',
  rl_talons: 'Glide to vault off foes',
  rl_ledge: 'Wall hops fire lances',
  rl_springGun: 'Bounce for heavy fire',
  rl_catch: 'Glide to catch bullets',
  rl_drums: 'Bounce for floor waves',
  rl_graze: 'Graze to charge shots',
  rl_draw: 'Pause, fire to parry',
  rl_brace: 'Stand to catch a shot',
  rl_toss: 'Jump to return shots',
  rl_weave: 'Grazes chill foes',
  rl_answer: 'Parry for a lance',
  rl_bubble: 'Bracing slows shots',
  rl_loom: 'Grazes hit chilled foes',
  rl_bell: 'Quick guard halts shots',
  rl_bet: 'Chain kills pay more',
  rl_purse: 'Spend 3 scrap when hit',
  rl_broke: 'Steal under 8 scrap',
  rl_bounty: 'Hunt a gold target',
  rl_gilt: 'Chain for overdrive',
  rl_refund: 'Heal on kill after fan',
  rl_prize: 'Fast bounties heal',
  rl_mint: 'Chain for coin blasts',
  rl_poster: 'Earn another bounty',
  rl_patch: 'Stay unhurt to heal',
  rl_rescue: 'Pull hearts and boosts',
  rl_panic: 'Low HP hits chill foes',
  rl_wire: 'Pickups zap foes',
  rl_stitch: 'Triage recharges',
  rl_pack: 'Hearts shield you',
  rl_rush: 'Flares give overdrive',
  rl_dose: 'Triage readies core',
  rl_reserve: 'Store a spare heart',
  rl_hail: 'Hail every 2 seconds',
  rl_static: 'Move to call lightning',
  rl_fog: 'Kills leave slowing fog',
  rl_gust: 'Sprint to divert shots',
  rl_comet: 'Hail bursts to shards',
  rl_thunder: 'Lightning makes clouds',
  rl_sight: 'Fog guides your shots',
  rl_blizzard: 'Ice freezes bullets',
  rl_monsoon: 'Clouds zap nearby foes',
  tr_pearl: 'Trap shots in bubbles',
  tr_tide: 'Land hard for waves',
  tr_honey: 'Kill for healing pollen',
  tr_sting: 'Shots plant stings',
  tr_fate: 'Block and warp away',
  tr_sky: 'Double jump links stars',
  tr_drill: 'Drill on dash or kick',
  tr_ore: 'Every 4th shot is a gem',
  tr_bay: 'Tap down in air to bomb',
  tr_rails: 'Jump and fire for rails',
  tr_eye: 'Fly over foes to mark',
  tr_coin: 'Jump for a trick coin',
  tr_saw: 'A saw trails you',
  tr_twin: 'A twin copies your fire',
  patchKit: 'Heal each pilot by 2',
  strongbox: 'Take 18 scrap',
  bountyBox: 'Bank 1500 points',
}
export function ticketCue(g, id) {
  const all = (gun) => g.players.every((p) => p.gun === gun)
  if (id === 'return' && all('saw')) return 'Returning saws +65%'
  if (id === 'return' && all('maul')) return 'Swing hits twice'
  if ((id === 'smart' && all('swarm')) || (id === 'mirror' && all('twin')))
    return '40% more gun damage'
  return cues[id] || partText(g, id)
}
// Keep both lines reasonably even. All stock effects fit a 24-character line pair.
function splitLine(s) {
  if (s.length <= 24) return [s]
  const spaces = Array.from(s.matchAll(/ /g), (m) => m.index)
  const br = spaces.sort((a, b) => Math.abs(s.length / 2 - a) - Math.abs(s.length / 2 - b))[0]
  return [s.slice(0, br), s.slice(br + 1)]
}

// Sample at the outside of the pixel ring to remove spurs at the poles.
function enamel(c, x, y, radius, color) {
  for (let dy = -radius; dy <= radius; dy++) {
    const dx = Math.floor(Math.sqrt((radius + 0.5) ** 2 - dy * dy))
    r(c, x - dx, y + dy, 2 * dx + 1, 1, color)
  }
}
export function medalFace(c, x, y, radius, col, thickness, inset = 1) {
  enamel(c, x, y, radius, ink)
  enamel(c, x, y, radius - inset, col)
  enamel(c, x, y, radius - inset - thickness, ink)
}
// Rasterize on the native grid before resizing. Scaling individual strokes
// leaves hairline gaps between neighboring colors at non-integer sizes.
let tile
export function medalArt(c, draw, id, x, y, t, scale) {
  tile ??= canvas(40, 40, () => {}).getContext('2d')
  tile.clearRect(0, 0, 40, 40)
  draw(tile, id, 20, 20, t)
  const half = Math.round(20 * scale)
  c.drawImage(tile.canvas, x - half, y - half, 2 * half, 2 * half)
}

// An enamel badge on a pair of winged rails. Only the ticket or trophy in
// focus gets the wings. The silhouette still reads without the color.
function medal(c, x, y, radius, hot) {
  if (hot) {
    for (let k = 0; k < 3; k++) {
      const reach = radius + 14 - k * 4
      const top = y - 6 + k * 5
      r(c, x - reach - 2, top - 1, reach * 2 + 5, 6, ink)
      r(c, x - reach, top, reach * 2 + 1, 3, sun)
      r(c, x - reach, top, reach * 2 + 1, 1, cream)
    }
  }
  medalFace(c, x, y, radius, hot ? sun : '#454767', hot ? 2 : 1)
}

const lilac = '#e1aeff',
  coral = '#ff9877'
function stamp(c, label, x, y, color) {
  const w = 6 * label.length + 8
  r(c, x, y, w, 13, color)
  text(c, label, x + 4, y + 3, ink)
}

function pairLine(c, hint, y, t, starter) {
  text(c, starter ? 'Starter' : 'Your', 18, y, fog)
  let x = starter ? 66 : 48
  for (const id of [hint.owned, hint.id]) {
    medalArt(c, badge, id, x + 8, y + 3, t, 0.5)
    const name = mods[id][0]
    text(c, name, x + 20, y, id === hint.id ? lilac : cream)
    x += 25 + name.length * 6
    text(c, id === hint.id ? '>' : '+', x, y, lilac)
    x += 12
  }
  text(c, hint.payoff, x, y, cream)
}

// The perforation always falls at the same height, even when a bonus
// replaces the family label. Extra picks do not also grant that bonus.
function seam(c, g, x, hot, bg, status, bonus) {
  const cx = x + 78
  for (let dx = 8; dx < 150; dx += 6) r(c, x + dx, 150, 3, 1, hot ? '#978262' : '#555774')
  for (const dx of [0, 155]) disk(c, x + dx, 150, 4, ink)
  if (bonus) {
    const label =
      bonus === 'scrap' ? '+6 scrap' : freightItems[bonus][0] + ' x' + ((g.cargo?.[bonus] || 0) + 1)
    const left = cx - Math.round((label.length * 6 + 18) / 2)
    const color = nextEvolution(g, bonus) >= 0 ? sun : linkFor(g, bonus) ? mint : lilac
    r(c, left - 5, 142, label.length * 6 + 28, 16, bg)
    freightIcon(c, bonus, left + 6, 150)
    text(c, label, left + 18, 147, color)
  } else if (hot && !learning(g)) {
    const w = status.length * 6 + 12
    r(c, cx - w / 2, 145, w, 11, bg)
    text(c, status, cx, 147, sun, 1, 'center')
  }
}

// Use the deal's compatibility rules for both guns and cores, including
// Double Shift. Shared upgrades and solo tickets need no seat marker.
export function ticketPilot(g, id) {
  if (g.players.length !== 2 || !mods[id][3]) return
  const pilots = g.players.filter(p => compatible({ players: [p] }, id))
  if (pilots.length === 1) return pilots[0]
}

function ticket(c, a, i, t, shared, bonus, hint) {
  const g = a.g,
    b = g.choices[i],
    mod = mods[b.id],
    hot = i === a.cursor
  const taken = g.m[b.id],
    pinned = !taken && toward(g, g.pin) === b.id,
    link = !taken && pair(g, b.id),
    growth = !taken && bonus && nextEvolution(g, bonus) >= 0
  const x = 12 + i * 166,
    cx = x + 78,
    family = mod[3] ? familyName(mod[3]) : mod[2]
  const bg = hot ? '#2b2f4f' : panel
  r(c, x, 90, 156, 72, bg)
  if (!shared) windowView(c, b.scene, x, 38, 156, 52)
  if (!hot) r(c, x, 38, 156, 52, '#12132750')
  medal(c, cx, 64, 24, hot)
  // Leave space in the roundel for the plus on advanced parts.
  const compact = !mod[4] && ['rivet', 'scatter', 'swarm'].includes(mod[3])
  const scale = mod[3] === 'twin' || mod[4] ? 1.1 : compact ? 2 : mod[3] ? 1.35 : 1.1
  medalArt(c, badge, b.id, cx, 64, hot && !taken ? t : 0, scale)
  if (hint || link) stamp(c, hint ? 'Pair' : 'Fuse', x + 5, 42, hint ? lilac : mint)
  if (pinned) stamp(c, 'Pin', x + 5, hint || link ? 69 : 42, mint)
  if (growth) stamp(c, 'Evolve', x + 107, 42, sun)
  const pilot = !taken && ticketPilot(g, b.id)
  if (pilot) pilotHelmet(c, pilot.id, x + 140, growth ? 73 : 52, pilot.look)
  if (hot && !taken) blade(c, x, 90, 156, 24)
  // Leave the selection stripe clear without moving the title on hover.
  const shift = Math.max(0, Math.ceil((measure(mod[0]) - 116) / 2))
  type(c, mod[0], cx - shift, 97, hot && !taken ? ink : cream, 'center')
  const lines = splitLine(hot ? partText(g, b.id) : ticketCue(g, b.id))
  lines.forEach((line, j) =>
    text(c, line, cx, 119 + (lines.length === 1 ? 6 : 0) + j * 11, hot ? cream : '#cdd3e8', 1, 'center'),
  )
  seam(c, g, x, hot, bg, family, !taken && bonus)
  const end = shared ? 162 : 206
  if (!shared) {
    const alert = b.raid ? raids[b.raid][0] : ''
    const conditions = weather[b.mod] || ''
    const label = jobs[b.job][0]
    const paper = hot ? cream : '#262943'
    const color = hot ? ink : '#dfe0f4'
    const metal = hot ? '#85522d' : sun
    r(c, x, 161, 156, 45, paper)
    const simple = learning(g)
    const full = hot && !simple && (alert || conditions)
    const region = hot && !simple
    type(c, label, cx, full ? 166 : alert || conditions || region ? 171 : 178, color, 'center')
    if (region) text(c, scenes[b.scene], cx, full ? 182 : 189, '#494462', 1, 'center')
    const warning = hot ? '#a53126' : coral
    const row = full ? 194 : 189
    if (alert && conditions) {
      const left = cx - 3 * (alert.length + conditions.length + 2)
      text(c, conditions, left, row, metal)
      text(c, '/', left + conditions.length * 6 + 3, row, color)
      text(c, alert, left + (conditions.length + 2) * 6, row, warning)
    } else if (alert || conditions)
      text(c, alert || conditions, cx, row, alert ? warning : metal, 1, 'center')
  }

  // Keep the perforated stubs and focus outline within their hit targets.
  if (hot) {
    for (const edge of [x, x + 154]) {
      r(c, edge, 38, 2, 52, sun)
      r(c, edge, 114, 2, 32, sun)
      r(c, edge, 155, 2, end - 155, sun)
    }
    r(c, x, 38, 156, 2, sun)
    r(c, x, end - 2, 156, 2, sun)
  }
  if (taken) {
    r(c, x + 2, 40, 152, end - 42, '#12132794')
    stamp(c, 'Fitted', cx - 22, 58, mint)
  }
  for (let j = 0; j < 4; j++)
    for (const y of [38 + j, end - 1 - j]) {
      r(c, x, y, 4 - j, 1, ink)
      r(c, x + 152 + j, y, 4 - j, 1, ink)
    }
  bound(a, i, x, 38, 156, end - 38)
}

function ticketHeader(c, a, offer, route) {
  const g = a.g
  heading(c, learning(g) || g.quickStop ? 'Upgrade' : 'Tickets', g.scrap + ' scrap', '', a, pauseButton)
  cog(c, 486 - (String(g.scrap).length + 6) * 6, 18)
  if (g.loop) text(c, 'Loop ' + g.loop, 397, 8, sun, 1, 'right')
  text(c, 'Leg ' + (g.level + 1) + '/' + total(g), 397, g.loop ? 22 : 15, cream, 1, 'right')
  if (offer) {
    action(c, a, 'ArrowUp', route ? 'Main route' : 'Secret / ' + offer.name, 122, 7, 135, 23, 'active')
  } else if (receipt(a) && a.age < 3) {
    const note = receipt(a)
    if (note.length <= 23) text(c, note, 189, 15, mint, 1, 'center')
    else {
      const end = note.lastIndexOf(' ')
      text(c, note.slice(0, end), 189, 8, mint, 1, 'center')
      text(c, note.slice(end + 1), 189, 22, mint, 1, 'center')
    }
  }
  const cost = rollCost(g)
  if (g.freeRoll || g.scrap >= cost)
    action(c, a, 'KeyQ', g.freeRoll ? 'Redraw free' : 'Redraw  ' + cost, 261, 7, 78, 23)
}

// Keep both actions attached to their own ticket. Crossing another
// card before a purchase must never change what the player is buying.
function ticketStub(c, a, i, y, price) {
  const x = 12 + 166 * i
  const hot = a.cursor === i
  const buying = hot && a.hoverKey === 'KeyX'
  r(c, x, y, 68, 22, hot && !buying ? sun : panel)
  text(c, 'Take free', x + 34, y + 7, hot && !buying ? ink : cream, 1, 'center')
  bound(a, i, x, y, 68, 22)
  r(c, x + 70, y, 86, 22, buying ? mint : '#243743')
  const label = price ? 'Extra    ' + price : 'Free extra'
  text(c, label, x + 113, y + 7, buying ? ink : mint, 1, 'center')
  if (price) cog(c, x + 125 - 3 * String(price).length, y + 10)
  bound(a, i, x + 70, y, 86, 22, 'KeyX')
}

function commonStop(c, b, route) {
  r(c, 12, 167, 488, 39, panel)
  r(c, 12, 167, 3, 39, route ? mint : sun)
  if (route) {
    type(c, route.name, 24, 173, mint)
    text(c, 'Boss / ' + guardianNames[route.siding], 24, 191, sun)
    text(c, 'Bonus / ' + route.hint, 488, 191, cream, 1, 'right')
  } else {
    type(c, jobs[b.job][0], 67, 181, cream)
    stamp(c, 'Boss', 24, 180, sun)
  }
  text(
    c,
    [
      route ? jobs[b.job][0] : null,
      scenes[b.scene],
      weather[b.mod],
      route && b.raid ? raids[b.raid][0] : null,
    ]
      .filter(Boolean)
      .join(' / '),
    488,
    route ? 175 : 183,
    fog,
    1,
    'right',
  )
}
export function draft(c, a) {
  const g = a.g,
    offer = sidingOffer(g),
    route = g.boardSiding && offer,
    b = route ? { ...g.choices[a.cursor], ...route } : g.choices[a.cursor],
    id = b.id,
    taken = g.m[id],
    link = pair(g, id)
  const finale = g.level + 1 === total(g),
    risk = b.raid,
    patch = rebuildHP(g, b.job)
  const t = a.opts.calm ? 0 : a.t
  r(c, 0, 0, 512, 288, ink)
  ticketHeader(c, a, offer, route)
  const shared =
    route ||
    g.choices.every((q) => q.job === b.job && q.scene === b.scene && q.mod === b.mod && !q.raid)
  if (shared) {
    c.drawImage(landscape(b.scene), 12, 23, 488, 52, 12, 38, 488, 52)
  }
  const bonuses = waybills(g)
  const hints = learning(g) && !risk ? g.choices.map(c => pairHint(g, c.id)) : []
  // A full freight rack pays the same cash on every ticket. Show it
  // once below the choices when the free ticket can be boarded.
  const fullRack = bonuses.length && bonuses.every((id) => id === 'scrap')
  for (let i = 0; i < 3; i++) ticket(c, a, i, t, shared, !fullRack && bonuses[i], hints[i])
  const price = extraCost(g)
  const extra = !g.bonus && g.scrap >= price
  if (extra) {
    for (let i = 0; i < 3; i++) {
      if (!g.m[g.choices[i].id]) ticketStub(c, a, i, shared ? 164 : 208, price)
    }
  }
  c.save()
  if (extra) c.translate(0, 24)
  if (shared) commonStop(c, b, route)
  const reward = g.daily && (!g.bonus || g.raid)
    ? 'Daily   /   ' + g.scrap + ' scrap'
    : g.raid
    ? 'Earned +' + (g.lastJob ? 24 : 15) + ' scrap   +' + g.earned + ' XP'
    : g.bonus
      ? 'Next extra  ' + extraCost(g)
      : (g.lastJob ? 'Bonus +9   ' : '') + '+' + g.earned + ' XP'
  const next = Object.keys(mods).find((k) => mods[k][4] === id)
  const news =
    g.awards?.length && a.age % 5 < 2.5
      ? g.awards[Math.floor(a.age / 5) % g.awards.length]
      : next
        ? 'Opens  ' + mods[next][0]
        : g.pin
          ? (g.nextPin > g.level ? 'Leg ' + g.nextPin + '  ' : 'Pin  ') + mods[g.pin][0]
          : ''

  const haul = !taken && bonuses[a.cursor]
  const combo = haul && linkFor(g, haul)
  const rows = [
    [taken ? 'Fitted' : learning(g) ? 'Next' : 'Job', taken ? 'Pick another ticket to board.' : jobs[b.job][1], cream],
  ]
  if (link && !taken && !hints[a.cursor]) rows.push(['Fuse', link[2] + ' / ' + link[3], mint])
  if (haul) {
    const upgrade = evolutions[nextEvolution(g, haul)]
    rows.push(
      upgrade
        ? ['Evolve', upgrade[0] + ' / ' + upgrade[1], sun]
        : combo
          ? ['Link', combo[2] + ' / ' + combo[3], mint]
          : ['Cargo', haul === 'scrap' ? 'Full rack   +6 scrap' : freightItems[haul][1], lilac],
    )
  }
  const step = rows.length === 3 ? 11 : 14
  const start = rows.length === 1 ? 220 : 213
  for (const [i, [label, msg, color]] of rows.entries()) {
    text(c, label, 18, start + step * i, color === cream ? fog : color)
    text(c, msg, 65, start + step * i, cream)
  }
  if (patch && !taken && id !== 'shell' && g.players.some(p => p.hp < p.max)) {
    const full = g.players.every(p => p.hp + patch >= p.max)
    text(c, full ? 'Full repair' : 'Crew repair', 494, start, mint, 1, 'right')
  }
  const infoY = rows.length === 3 ? 246 : 242
  if (learning(g) || g.quickStop) {
    const note = extra ? 'You can take an extra before your free pick.'
      : 'Pick one for free. Keep it for this run.'
    const hint = hints[a.cursor]
    if (hint) pairLine(c, hint, infoY, t, hint.owned === g.starter)
    else if (!risk && !taken && g.level === 1 && g.firstStops && mods[g.starter]) {
      // Ride now rolled the starter without a gear screen. Reuse the
      // same space and badge position as its highlighted combination.
      text(c, 'Starter', 18, infoY, fog)
      medalArt(c, badge, g.starter, 74, infoY + 3, t, 0.5)
      const name = mods[g.starter][0]
      text(c, name, 86, infoY, cream)
      text(c, partText(g, g.starter), 98 + 6 * name.length, infoY, fog)
    } else if (learning(g)) text(c, note, 18, infoY, fog)
    else {
      const notice = g.quickStop.bonus || g.awards?.[0]
      if (notice) text(c, notice, 18, infoY, mint)
    }
    if (risk) text(c, 'Raid  +15 scrap', 494, infoY, sun, 1, 'right')
    c.restore()
    return
  }
  text(c, reward, 18, infoY, sun)
  const counter = !route && counterTip(g, b.job, id, haul)
  const note = b.job === 'conductor'
    ? 'Kick tickets   /   Stop firing on red'
    : finale
    ? (total(g) === 24 ? 'Break both coils' : '3 phases + escape') +
      (g.difficulty === 0 ? '   /   Escape hits cost 1 HP' : '   /   Escape hits cost 2 HP')
    : risk
      ? 'Next raid  +15 scrap' + (g.daily ? '' : '   +10 XP')
      : counter && (!g.awards?.length || a.age % 5 >= 2.5) ? counter : news
  text(c, note, 494, infoY, finale || risk ? sun : note === counter ? mint : fog, 1, 'right')
  c.restore()
}

function backdrop(c, scene, w) {
  r(c, 0, 0, 512, 288, ink)
  c.drawImage(still(scene, 'event'), 0, 28)
  drawDeck(c, 30, 0, scene)
  r(c, 0, 244, w, 44, '#11122570')
  for (let j = 0; j < 288; j++) {
    const x = w - Math.floor(j / 6)
    r(c, x, j, 512 - x, 1, ink)
    r(c, x - 4, j, 4, 1, '#16152896')
  }
}

export function salvage(c, a) {
  const g = a.g,
    t = a.opts.calm ? 0 : a.t
  backdrop(c, g.scene, 173)
  if (g.loop) stopHeading(c, g, 'Boss salvage', jobs[g.job][0], a)
  else heading(c, 'Boss salvage', jobs[g.job][0] + '   /   Cleared', '', a, pauseButton)
  const spares = g.prize.filter(k => g.m[k]).length
  const note = spares === g.prize.length ? 'Sell one spare for 24 scrap'
    : spares ? 'Keep a new trophy or sell the spare'
    : 'Keep one trophy for the crew this ride'
  text(c, note, 181, 51, fog)
  for (const [i, k] of g.prize.entries()) {
    const hot = i === a.cursor,
      y = 80 + i * 101,
      [name, desc, , , , tip] = mods[k]
    const x = 82 - i * 15
    medal(c, x, y + 33, 38, hot)
    medalArt(c, drawTrophy, k, x, y + 33, hot ? t : 0, 2.25)
    r(c, 165, y, 331, 86, hot ? '#282b48' : panel)
    if (hot) blade(c, 165, y, 331, 26)
    type(c, name, 181, y + 7, hot ? ink : cream)
    text(c, g.m[k] ? 'Sell spare' : 'Keep', 468, y + 9, hot ? ink : mint, 1, 'right')
    text(c, g.m[k] ? 'Already fitted' : desc, 181, y + 42, cream)
    text(c, g.m[k] ? 'Sell the spare for 24 scrap' : tip, 181, y + 59, hot ? mint : fog)
    bound(a, i, 11, y - 6, 485, 92)
  }
}

// Enamel signs identify an event before the crew reads the two offers.
const signs = {
  shop: 'heal',
  hunt: 'smart',
  debt: 'cash',
  time: 'clock',
  cannon: 'mirror',
  weather: 'rl_static',
  duel: 'tr_eye',
  cross: 'tr_ore',
}
function sign(c, id, t) {
  if (id === 'night') {
    at(c, 43, 137, 0.75, () =>
      drawLantern(c, { hp: 1, max: 1, face: -1, mode: 'idle', phase: 0 }, t),
    )
    return
  }
  const x = 59
  r(c, x - 5, 98, 11, 190, ink)
  r(c, x - 3, 100, 5, 188, '#555774')
  r(c, x - 3, 100, 2, 188, fog)
  semaphore(c, x, 98, t)
  medal(c, x, 158, 33, true)
  const mark = signs[id]
  if (mark) medalArt(c, badge, mark, x, 158, t, id === 'debt' ? 1.65 : 2)
  else if (id === 'stow') {
    // The loose repair bot peeks up out of the mailbag.
    r(c, x - 1, 138, 3, 10, fog)
    disk(c, x, 137, 3, red)
    disk(c, x - 1, 136, 1, cream)
    r(c, x - 17, 149, 35, 20, '#6291af')
    r(c, x - 14, 146, 29, 23, '#c8e6e4')
    r(c, x - 13, 149, 27, 17, ink)
    for (const dx of [-5, 5]) {
      r(c, x + dx - 2, 153, 5, Math.sin(t * 3) > 0.94 ? 2 : 8, mint)
      r(c, x + dx - 2, 153, 5, 2, cream)
    }
    r(c, x - 16, 169, 33, 4, '#cb4f39')
    r(c, x - 14, 173, 29, 5, '#973749')
    r(c, x - 16, 169, 33, 1, sun)
  } else if (id === 'mail') {
    r(c, x - 19, 145, 39, 27, cream)
    for (const d of [-1, 1]) {
      l(c, x - 1 + d * 18, 169, x - 1, 154, '#d4a060', 2)
      l(c, x - 1 + d * 18, 146, x - 1, 159, '#97464b', 2)
    }
    disk(c, x, 158, 5, '#97464b')
    disk(c, x, 157, 4, red)
    disk(c, x - 1, 156, 1, cream)
  } else {
    cog(c, x - 8, 155, gold, true)
    cog(c, x + 9, 164, mint, true)
  }
  for (let y = 201; y <= 279; y += 13) {
    r(c, x - 9, y, 19, 5, ink)
    r(c, x - 7, y + 1, 15, 2, fog)
  }
}
export function radio(c, a) {
  const g = a.g,
    s = g.signal,
    t = a.opts.calm ? 0 : a.t
  if (s.id === 'cache' || s.id === 'current' || s.id === 'outlaw') return dispatchScreen(c, a)
  const [name, prompt, scene] = stories[s.id]
  backdrop(c, scene, 146)
  stopHeading(c, g, name, g.scrap + ' scrap', a)
  const junction = g.loop && s.id === 'night'
  if (junction && a.cursor === 1) {
    at(c, 64, 141 + Math.sin(t * 2.3) * 5, 1.12, () =>
      drawConductor(c, { conductor: { lit: Math.sin(t * 2.6) < -0.42 } },
        { x: 0, y: 0, face: 1, flash: 0 }, t))
  } else if (junction && a.cursor === 2) {
    at(c, 14, 184, 0.86, () =>
      drawBoss(c, { preview: true, health: 1, wind: 0, flash: 0, open: 0.15, speed: 1 }, t))
  } else sign(c, s.id, t)
  text(c, junction ? 'Three tracks lead out of the station.' : prompt, 159, 53, cream)
  for (const [i, b] of s.choices.entries()) {
    const y = 76 + i * 82,
      hot = a.cursor === i
    r(c, 144, y, 354, 72, hot ? '#282b48' : panel)
    if (hot) blade(c, 144, y, 354, 25)
    type(c, b.name, 159, y + 7, hot ? ink : cream)
    text(c, b.line, 159, y + 33, cream)
    text(c, b.detail, 159, y + 48, hot ? mint : '#c5c7df')
    bound(a, i, 144, y, 354, 72)
  }
  const pass = a.cursor === 2
  if (pass) blade(c, 144, 240, 354, 33)
  else r(c, 144, 240, 354, 33, panel)
  type(c, 'Pass', 159, 251, pass ? ink : cream)
  text(c, junction ? 'Old Ironsides' : 'Keep my route', 232, 253, pass ? ink : fog)
  bound(a, 2, 144, 240, 354, 33)
}
