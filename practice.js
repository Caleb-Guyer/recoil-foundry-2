import { start, fit, stage } from './run.js'
import { fresh, home, midbosses, mods } from './catalog.js'
import { observeRun } from './instinct.js'

export const practiceBosses = ['boss', 'ghost', ...midbosses]
export const practiceLegs = [18, 4, 6, 7, 12]
export const practiceLevel = (job, leg = 18) => (midbosses.includes(job) ? leg : 24)

// Fixtures are separate rides. Never use the career profile or the live checkpoint.
const common = [
  'split',
  'bounce',
  'big',
  'clock',
  'smart',
  'shield',
  'skip',
  'impact',
  'ice',
  'ember',
  'pierce',
  'burst',
  'hook',
  'echo',
  'chain',
  'bat',
]
export const drills = [
  {
    guns: ['rivet', 'swarm'],
    cores: ['cr_wing', 'cr_saber'],
    opening: ['skip', 'wings', 'shock', 'shield', 'jet', 'flak', 'clock', 'smart', 'split'],
    parts: ['shock', 'flak', 'wings', 'jet', 'shell', 'heal', 'wp_salute', 'cr_carpet'],
  },
  {
    guns: ['rail', 'rail'],
    cores: ['cr_echo', 'cr_turret'],
    opening: ['bounce', 'return', 'mirror', 'shield', 'skip', 'big', 'ice', 'flak', 'bat'],
    parts: [
      'mirror',
      'return',
      'charge',
      'flak',
      'wings',
      'rage',
      'mine',
      'stun',
      'orbit',
      'thorns',
      'swarm',
      'skate',
    ],
  },
  {
    guns: ['scatter', 'saw'],
    cores: ['cr_void', 'cr_pack'],
    opening: ['hook', 'hot', 'stun', 'heal', 'orbit', 'bat', 'dive', 'shock', 'shell'],
    parts: [
      'stun',
      'heal',
      'dive',
      'shock',
      'hot',
      'wings',
      'thorns',
      'orbit',
      'shell',
      'pool',
      'stomp',
      'skate',
      'mine',
      'jet',
    ],
  },
]
// Same equipment as the full Rail pair used in the stress replay.
drills.push({
  ...drills[1],
  opening: ['wp_tap', 'charge', 'skate', 'big', 'split', 'wp_post', 'wp_print', 'echo', 'clock'],
  parts: [
    ...drills[1].parts,
    ...Object.keys(mods).filter((key) => mods[key][3] === 'rail'),
    'heal',
    'jet',
    'shell',
    'shock',
  ],
})
// The first five parts cover Express. Main Line has four more picks by its first stop.
function partsFor(kit, level) {
  if (level === 4) return kit.opening.slice(0, 5)
  if (level === 6) return kit.opening
  // Build on the first kit and keep duplicates out of the part count.
  if (level === 7 || level === 12)
    return [...new Set([...kit.opening, ...kit.parts, ...common])].slice(0, level === 7 ? 11 : 18)
  return [...common, ...kit.parts]
}
export const kitSize = (kit, level) => partsFor(kit, level).length
export function practiceFight(job, duo, index, leg, difficulty = 2) {
  const kit = drills[index],
    level = practiceLevel(job, leg),
    profile = fresh()
  const g = start(351071 + 17 * index, kit.guns.slice(0, duo ? 2 : 1), profile, false, false, {
    difficulty, cores: kit.cores,
    totalLegs: level === 4 || level === 7 ? 10 : 24,
  })
  for (const key of partsFor(kit, level)) fit(g, key)
  g.level = level - 1
  let previous = [g.firstBoss, g.secondBoss, g.thirdBoss]
  if (midbosses.includes(job)) {
    // A standing approach gives the boss an observed opening posture.
    // Keep the selected rival out of its own reinforcements.
    for (let n = 0; n < 42; n++) observeRun(g)
    previous = previous.filter((id) => id !== job).slice(0, 2)
    if (level === 18) {
      ;[g.firstBoss, g.secondBoss] = previous
      g.thirdBoss = job
    } else if (level === 7 || level === 12) {
      g.firstBoss = previous[0]
      g.secondBoss = job
      g.thirdBoss = previous[1]
      previous = [g.firstBoss]
    } else {
      g.firstBoss = job
      ;[g.secondBoss, g.thirdBoss] = previous
      previous = []
    }
  }
  g.path = previous.map((job) => ({ job, scene: home[job] }))
  g.line.ghost = job === 'ghost'
  g.sounds = []
  stage(g, { scene: home[job], job, mod: 'normal' })
  g.practice = true
  // Preset drills are fixed. Replays of a real departure keep its danger clock.
  g.fixedDrill = true
  return g
}
