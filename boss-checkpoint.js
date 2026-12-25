import { allBosses as bosses } from './catalog.js'
import { rulesFor } from './difficulty.js'

// Secret jobs become boss fights only once their objective is complete.
export const bossFight = (g) => !!g.guardian || bosses.includes(g.job)

export function readyCrew(g) {
  const { hearts } = rulesFor(g)
  if (!hearts || g.rule === 2) return
  for (const p of g.players) {
    if (!p.hp) {
      p.vx = p.vy = p.revive = 0
      p.inv = 1.15
    }
    p.hp = Math.min(p.max, Math.max(hearts, p.hp))
  }
}

// A failed attempt can legitimately unlock something. Count repeated
// actions from the same checkpoint once, without undoing those unlocks.
const counters = ['kills', 'air', 'kicks', 'bosses']
export function fightTotals(profile) {
  return {
    ...Object.fromEntries(counters.map((key) => [key, profile[key]])),
    defeated: { ...profile.defeated },
  }
}

export function reconcileAttempt(g, career) {
  const earned = { ...g.profile, defeated: { ...career.defeated } }
  for (const key of counters) earned[key] = Math.max(career[key], earned[key])
  for (const [id, count] of Object.entries(g.profile.defeated))
    earned.defeated[id] = Math.max(earned.defeated[id] || 0, count)
  Object.assign(career, earned)
  if (g.mode !== 'play') g.profile = career
}
