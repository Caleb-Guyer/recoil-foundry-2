// Career progress outlives early wipes and Continue. Old winning careers
// can predate the furthest-leg counter. Practice has its own instructions.
export const newcomer = profile => !!profile && !profile.wins && !profile.difficultyClears &&
  (profile.furthest || 0) < 3 && (profile.xp || 0) < 90
export const simpleRide = g => !g.practice && (g.firstStops || newcomer(g.profile))
export const learning = g => g.level <= 3 && simpleRide(g)
// Part of Easy's route layout. A retry or a different loadout gets the
// same platforms and hazards, regardless of who took damage.
export const openingCars = g => g.level < (g.totalLegs === 10 ? 4 : 6)
export const earlyTrack = g => g.difficulty === 0 && !g.practice && !g.loop &&
  g.level < (g.totalLegs === 10 ? 7 : 12)

// A shared career says nothing about a guest's experience. Only extend
// the opening cues, not the career's gear, mission or reward rules.
export const pairedOpening = g => g.level === 1 && earlyTrack(g) && g.players.length === 2 &&
  !g.siding && !g.guardian

export function atDeparture(g, commands) {
  if (g.clock || g.level !== 1 || g.finish || g.kills || g.mode !== 'play' ||
      g.difficulty !== 0 || !simpleRide(g)) return false
  // Only an untouched boarding platform can wait. A crew already
  // moving or in contact with loot must get its normal simulation tick.
  return g.players.every(p => {
    const u = commands[p.id]
    return p.hp > 0 && p.x === 70 + p.id * 27 && p.y === 234 && !p.vx && !p.vy &&
      !(u && (u.move || u.jump || u.fire || u.kick || u.special)) &&
      !g.drops.some(d => Math.hypot(p.x - d.x, p.y - d.y) <= 16)
  })
}

export const highGoal = g => ['convoy', 'airlift', 'heist', 'relay', 'tower', 'bridge'].includes(g.job)
export const needsLift = (g, p) => !p.recoilLift && highGoal(g) &&
  (g.job === 'bridge' ? g.gaps?.some(q => p.x < q.x + q.w) : g.done < g.total)

function betweenCars(g) {
  if (!g.done || g.arena || !g.gates?.length) return false
  const next = g.gates.find(gate => !gate.open)
  return !next || next.target.x - g.cam >= 512
}

// The top strip tracks the job and count. Input cues stay near the
// player or in the control strip at the bottom.
const goals = {
  locks: 'Red locks',
  bounty: 'Crowned machines',
  power: 'Coils',
  escape: 'Fuse lit',
  siege: 'Waves',
  heist: 'Mint cogs',
  bridge: 'Bridge out',
  vault: 'Marked lock',
  relay: 'Moving cogs',
  duel: 'Crowned machines',
  salvo: 'Shells',
  tower: 'Striped pads',
  rescue: 'Cages',
  airlift: 'Mint cogs',
  rookery: 'Nests',
  pulse: 'Waves',
  convoy: 'Hoops',
  quarry: 'Gold nuggets',
}
export function objective(g) {
  if ((g.total && g.done >= g.total && !g.arena) || betweenCars(g)) return 'Next car  >'
  if (g.job === 'vault') {
    const lock = g.gates?.find(gate => !gate.open)?.target
    if (lock && !(lock.mark > 0)) return goals.locks
  }
  return goals[g.job]
}

const powers = {
  cr_wing: 'Bombs', cr_saber: 'Blade', cr_turret: 'Turret',
  cr_echo: 'Rewind', cr_pack: 'Drones', cr_void: 'Vortex',
}
export const powerName = p => (p.second ? 'Dual' : powers[p.core] || 'Power')

// Point one pilot at a wreck. The other can take the next one, even if
// both pilots have the same automatic target.
export function kickOwner(g, e) {
  if (!e || e.boss || e.shroud || e.kickHeat || e.warn > 0 || g.contract === 'boots') return
  if (e.hp <= 0 && !(e.hot > 0.14)) return
  let owner, nearest
  for (const p of g.players) {
    if (!p.hp || p.target !== e.uid || p.dashCD || !p.springs) continue
    if (!e.vault && (p.kicks || (!p.shots && g.level === 1))) continue
    const range = Math.hypot(p.x - e.x, p.y - e.y)
    if (range - e.r > (g.m?.hook ? 320 : 160)) continue
    if (!owner || range < nearest) { owner = p; nearest = range }
  }
  if (owner && (e.vault || (!atRamp(g, owner) && !needsLift(g, owner)))) return owner
}

// The first arc leads to a bag, the second chance is the air mail.
// Neither requires waiting for the other pilot to do anything.
const atRamp = (g, p) => g.level === 1 && !p.recoilLift &&
  ((p.x >= 184 && p.x <= 402) || (p.x >= 570 && p.x <= 800))

export function technique(g, p, mark) {
  if (p.coast?.stalled) return 'coast'
  if (g.lift > 48 && !p.ground && p.y < 80) return 'dive'
  if (g.level === 1 && !p.shots) return 'start'
  if (betweenCars(g) && (g.done === g.total || p.x < g.cam + 120)) return 'forward'
  if (g.job === 'vault') {
    const gate = g.gates?.find(gate => !gate.open)?.target
    if (gate && !(gate.mark > 0)) return 'mark'
    return mark?.vault && !p.dashCD && p.springs ? 'vault' : 'move'
  }
  if (needsLift(g, p)) return 'lift'
  if (mark && kickOwner(g, mark) === p) return 'kick'
  if (!p.recoilLift && (atRamp(g, p) || (g.level === 1 && (p.kicks || g.done)) ||
      g.level === 2 || ['bridge', 'heist', 'convoy', 'airlift'].includes(g.job))) return 'lift'
  if (g.level === 1 && !p.recoilLift && (!p.jumps || !g.done)) return 'start'
  if (!p.usedCore && !p.coreCD && (g.done > 1 || g.level > 1)) return 'power'
  return 'move'
}

export function controls(g, p, pad, action = technique(g, p)) {
  const move = pad ? 'Stick' : p.id ? '< >' : 'A/D'
  const jump = pad ? 'A' : p.id ? 'Up' : 'W'
  const fire = pad ? 'RT' : p.id ? 'K' : 'F'
  const kick = pad ? 'B' : p.id ? 'L' : 'E'
  const power = pad ? 'Y' : p.id ? 'J' : 'Q'
  const down = pad || p.id ? 'Down' : 'S'
  if (action === 'dive') return [[down, 'Dive after releasing fire']]
  if (action === 'start') return [[move, 'Move'], [jump, 'Jump'], [fire, 'Hold to fire']]
  if (action === 'forward') return [[pad ? 'Stick' : p.id ? '>' : 'D', 'Move right']]
  if (action === 'coast') return [[fire, 'Release fire']]
  if (action === 'mark') return [[fire, 'Shoot the lock']]
  if (action === 'vault' || action === 'kick')
    return [[kick, p.kickHeld ? 'Release and tap' : 'Tap to kick']]
  if (action === 'lift') {
    // A kick can also throw the pilot into the air. Once airborne,
    // point straight to the second half of the maneuver.
    const boost = [down + '+' + fire, 'Hold to rise']
    if (p.ground === false && !p.coyote) return [boost]
    return [[jump, 'Jump'], [down + '+' + fire, 'Fire down']]
  }
  if (action === 'power') return [[power, 'Use ' + powerName(p)]]
  return [[move, 'Move'], [jump, 'Jump'], [fire, 'Fire']]
}
