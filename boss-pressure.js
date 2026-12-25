import { midbosses } from './catalog.js'

// The first solo fight teaches its pattern. Later stops begin with a tell
// instead of an idle timer. Never scale a fight to the parts a crew owns.
export const lateStop = (g) => g.level >= (g.totalLegs === 10 ? 7 : 12)
export const partner = (g, p) => g.players.find((w) => w !== p && w.hp > 0)
export function opening(g, p, normal) {
  if (g.difficulty === 0 && midbosses.includes(g.job)) return Math.max(1.1, normal)
  return lateStop(g) ? 0 : partner(g, p) ? 0.28 : normal
}
// Commit to the marked positions. Close partners share one lane, so stacked
// warnings never disguise two hits and each new lane has a real escape gap.
export function columns(g, p, stride) {
  const targets = [p, partner(g, p)].filter(Boolean)
  const x = Math.max(16, Math.min(496, p.x)),
    lanes = []
  const offer = (v) => {
    if (v >= 15 && v <= 497 && lanes.every((q) => Math.abs(q - v) >= 74)) lanes.push(v)
  }
  for (const w of targets) offer(Math.max(16, Math.min(496, w.x)))
  for (let i = -5; i <= 5; i++) offer(x + i * stride)
  return lanes.sort((a, b) => a - b)
}
// Steam jets rise under the old firing positions, with an open shaft all
// the way from the deck to the brake, including its full lateral swing.
export function brakeVents(g, p, a, phase) {
  const b = g.brake
  if (!b.jets && b.t >= (b.nextVent || 0)) {
    const gap = 45 + ({ queen: 76, oracle: 104, twins: 57 }[b.origin] || 0)
    const delay = phase === 2 ? 0.67 : 0.78
    b.jets = columns(g, p, phase === 2 ? 91 : 119).filter(
      (x) => Math.abs(x - b.anchor) >= gap && (!b.twin || Math.abs(x - b.twin.x) >= 45),
    )
    b.release = b.t + delay
    for (const x of b.jets) {
      const first = g.fx.length
      a.warn(g, x, 242, x, 32, delay)
      for (let i = first; i < g.fx.length; i++) g.fx[i].ventWarning = true
    }
    a.sound(g, 'warning', p.x)
  }
  if (b.jets && b.t >= b.release) {
    for (const x of b.jets) {
      a.shot(g, x, 242, -Math.PI / 2, 275, 6)
      a.burst(g, x, 242, '#ffbc47', 5)
    }
    a.sound(g, 'blast', p.x)
    b.nextVent = b.t + (phase === 2 ? 1.22 : 1.59)
    b.jets = null
  }
}
