// The order is also the save format. Each clear opens just the next tier.
export const difficulties = [
  {
    name: 'Easy',
    lines: ['Danger builds more slowly.', 'Retry any boss with your build.'],
    dangerScale: 1.6, hearts: 5, recovery: 1.55, retries: Infinity,
  },
  {
    name: 'Normal',
    lines: ['Crossfire and two-heart hits.', 'One retry per boss.'],
    dangerScale: 1.25, hearts: 4, recovery: 1.2, retries: 1,
  },
  {
    name: 'Hard',
    lines: ['Faster boss attacks.', 'One attempt per boss.'],
    dangerScale: 1, hearts: 3, recovery: 1.03, retries: 0,
  },
  {
    name: 'Overtime',
    lines: ['Faster crews. Fewer repairs.', 'One attempt per boss.'],
    dangerScale: 0.85, hearts: 0, recovery: 0.82, retries: 0,
  },
]
export const validDifficulty = (i) => Number.isInteger(i) && i >= 0 && i < difficulties.length
export function clearCount(profile) {
  const n = profile?.difficultyClears
  if (n === undefined) return Number(Number.isSafeInteger(profile?.wins) && profile.wins > 0)
  return Number.isInteger(n) && n >= 0 && n <= difficulties.length ? n : 0
}
export const highestUnlocked = (profile) => Math.min(clearCount(profile), difficulties.length - 1)
export const rulesFor = (g) => difficulties[g.difficulty] || difficulties[g.challenge ? 3 : 2]

export function finishDifficulty(g) {
  if (g.practice || !validDifficulty(g.difficulty)) return
  const n = clearCount(g.profile)
  if (g.difficulty !== n) return
  g.profile.difficultyClears = n + 1
  g.clearedTier = n
}
