import { rect, text, cream, mint, gold, red, clamp } from './ink.js'
import { rulesFor } from './difficulty.js'

// Count active simulation steps, independent of menu time, wall time, hit
// stops, the number of players and the camera. Old runs have only g.time.
const cadence = (g) => Math.round((g.totalLegs === 10 ? 21 : 32) * 60 * rulesFor(g).dangerScale)
export const pace = (g) =>
  g.fixedDrill ? 0 : Math.min(12, Math.floor((g.rideTicks || 0) / cadence(g)))
export function startPursuit(g, boss) {
  g.rideTicks ??= Math.round((g.time || 0) * 60)
  // Timed gauntlets already have their own reinforcement schedules.
  g.chase =
    boss || ['salvo', 'pulse', 'escape', 'siege', 'duel'].includes(g.job)
      ? null
      : { next: 0, waves: 0 }
}
export function rideTick(g) {
  if (g.fixedDrill) return
  g.rideTicks = (g.rideTicks ?? Math.round((g.time || 0) * 60)) + 1
}
// Only the rest between decisions changes. Never shorten a telegraph,
// reload an armed attack, or touch a brake, guard, chime or escape.
export function closeIn(g, e, dt) {
  if (
    e.mode !== 'idle' ||
    e.wind > 0 ||
    e.cd < 0.24 ||
    e.duel ||
    e.stored ||
    g.show ||
    g.brake ||
    g.finale?.duel
  )
    return
  const n = pace(g)
  if (!n) return
  const speed = e.boss ? 0.024 : 0.047
  e.cd -= dt * speed * n
}
const strikes = ['hound', 'wasp', 'kite', 'gunner', 'mole', 'bull']
export function dispatch(g, a, spawn) {
  const s = g.chase,
    n = pace(g)
  if (!s || !n || g.finish || g.practice ||
      s.waves >= Math.min(4, 1 + Math.floor(n / 3)) + Math.min(3, g.loop || 0)) return
  const now = g.clock
  if (
    now < Math.max(2.4, 8.2 - n * 0.52) ||
    s.next > now ||
    g.raidEvent ||
    g.pressure?.event ||
    g.pressure?.fuse ||
    g.freight?.active ||
    g.freight?.cable ||
    (g.freight?.near && g.freight.phase === 0 && g.freight.charge > 0.35) ||
    g.blasts.some((b) => !b.p) ||
    (g.raid && g.raidAt < now + 1.5) ||
    (g.mod === 'storm' && g.mortar < 1.35) ||
    (g.incident?.t > 0 && g.incident.t < 1.25) ||
    g.enemy.length > 7 ||
    (g.arena && g.total && g.done >= g.total)
  )
    return
  const living = g.players.filter((p) => p.hp > 0)
  if (!living.length || (!g.arena && living.some((p) => p.x >= g.width - 164))) return
  const threats = g.foes.filter((e) => e.hp > 0 && !e.object && a.inside(g, e))
  const room = (living.length === 1 ? 5 : 6) - threats.length
  if (room < 1 || threats.some((e) => e.warn > 0) || threats.filter((e) => e.wind > 0).length >= 2)
    return
  const count = Math.min(room, 1 + (n >= 4 ? 1 : 0) + (n >= 9 && living.length > 1 ? 1 : 0))
  const slots = []
  for (let x = g.left + 24; x < g.right - 24; x += 20) {
    const d = Math.min(...living.map((p) => Math.abs(p.x - x)))
    if (d >= 111 && !g.gaps.some((t) => x > t.x && x < t.x + t.w)) slots.push({ x, d })
  }
  if (!slots.length) return
  // Reinforcement types and flanks have a separate, repeatable sequence.
  const seed = (g.seed ^ Math.imul(g.level, 69061) ^ Math.imul(s.waves + 1, 13219)) >>> 0
  const rng = g.rng
  g.rng = seed
  let x
  for (let i = 0; i < count && slots.length; i++) {
    const side = (i + (seed >>> 5)) % 2
    const score = (t) => t.d + (t.x > living[0].x === !!side ? 280 : 0)
    x = slots.reduce((u, v) => (score(u) > score(v) ? u : v)).x
    const pool =
      g.job === 'bridge'
        ? ['wasp', 'kite', 'wisp', 'jelly']
        : strikes.slice(0, n < 3 ? 3 : n < 6 ? 4 : 6)
    const kind = pool[((seed >>> (i * 5)) + 3 * i) % pool.length]
    const e = spawn(g, kind, x)
    e.pursuer = true
    e.warn = 1.05 + i * 0.32
    e.cd = 0.6 + i * 0.16
    if (n >= 6 && i === 0) e.veteran = true
    for (let j = slots.length - 1; j >= 0; j--)
      if (Math.abs(slots[j].x - x) < 67) slots.splice(j, 1)
  }
  g.rng = rng
  s.waves++
  s.next = now + Math.max(4.8, 12 - 0.62 * n)
  if (g.pressure) g.pressure.at = Math.max(g.pressure.at, now + 1.45)
  a.sound(g, 'warning', x)
}
export function pursuitMeter(c, g) {
  const ticks = g.rideTicks || 0
  const rank = pace(g),
    period = cadence(g)
  const color = rank >= 9 ? red : rank >= 5 ? gold : rank >= 1 ? cream : mint
  const secs = Math.min(5999, Math.floor(ticks / 60))
  const time = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
  const pulse = rank && ticks % period < 90 && rank * period + 90 > ticks
  const fill = rank === 12 ? 1 : (ticks % period) / period
  text(c, time, 162, 7, cream, 1, 'right')
  text(c, 'DANGER ' + rank, 168, 7, pulse ? mint : color)
  rect(c, 135, 16, 85, 2, '#46445e')
  rect(c, 135, 16, 85 * clamp(fill, 0, 1), 2, color)
}
