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
// 1 boarded a return trip, 2 cleared it, 3 cleared it on Overtime.
// A Hard loop win plus a separate Overtime clear is still only rank 2.
export function loopRank(profile, ride) {
  const n = profile?.loopRank
  let rank = Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0
  // Only legacy careers need reconstruction from the return-only bosses.
  // New careers wait until the crew survives the entire final encounter.
  if (n === undefined) {
    const log = profile?.defeated
    const defeated = key => Number.isSafeInteger(log?.[key]) && log[key] > 0
    if (defeated('conductor')) rank = 2
    else if (defeated('kestrel') || defeated('kiln')) rank = 1
  }
  if (!ride?.practice && Number.isSafeInteger(ride?.loop) && ride.loop > 0)
    rank = Math.max(rank, ride.loop === 1 ? 1 : ride.difficulty === 3 ? 3 : 2)
  return rank === 3 && clearCount(profile) !== 4 ? 2 : rank
}
export const rulesFor = (g) => difficulties[g.difficulty] || difficulties[g.challenge ? 3 : 2]
// Each route has its own first-trip ramp above Easy. A return trip
// keeps the loop's rules regardless of which route unlocked it.
export const expressTier = (g) => g.totalLegs === 10 && !g.loop ? (g.difficulty ?? 0) : 0
export const mainLineTier = (g) => g.totalLegs === 24 && !g.loop ? (g.difficulty ?? 0) : 0
// Use the original seats throughout a fight. Losing or reviving a
// partner must never move a warning or change the next hit's timing.
export const normalExpressPair = (g) => expressTier(g) === 1 && g.players.length === 2
export const normalFirstTripPair = (g) =>
  (expressTier(g) === 1 || mainLineTier(g) === 1) && g.players.length === 2

export function bossRecovery(g) {
  const combined = g.show?.act && !g.show.normal
  const engine = g.finale && g.finale.phase < 3
  // Main Line crews keep Normal recovery through the first shield.
  // Match Hard from the second brake until the escape starts.
  const fast = ((combined || g.finale?.phase === 2) && normalFirstTripPair(g)) ||
    (engine && normalExpressPair(g))
  return fast ? difficulties[2].recovery : rulesFor(g).recovery
}

export function finishDifficulty(g) {
  if (g.practice || !validDifficulty(g.difficulty)) return
  const n = clearCount(g.profile)
  if (g.difficulty !== n) return
  g.profile.difficultyClears = n + 1
  g.clearedTier = n
}
