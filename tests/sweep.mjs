// Strongest 09 controller plus a response to the marked moving walls.
// A warning is read after ten frames. Only visible paths, pose, spring
// gauges and the HUD clock feed this routine. All changes are inputs.
import { react as cover } from './cover.mjs'

const distance = (w, p) => (w.from === 1 ? p.x : 512 - p.x)
const speed = (w) => (512 + 2 * w.r) / w.span
const approach = (w, p, s) => w.start - s.age + distance(w, p) / speed(w)
const inPath = (w, p) => (w.low ? p.y > 182 : p.y < 187)

// The first eligible teammate spends one spring to protect the whole crew.
// Arriving together, prefer the fuller gauge, then player one.
function guard(g, s, w) {
  if (!w.parry) return
  const eligible = g.players.filter((p) => {
    if (!p.hp || !p.springs || w.hit & (1 << p.id) || p.dashCD || p.kickHeld || !inPath(w, p))
      return false
    const eta = approach(w, p, s)
    return eta > (-2 * w.r) / speed(w) && eta < 0.128
  })
  return eligible.sort((p, q) => q.springs - p.springs || p.id - q.id)[0]
}

export function react(g, p, frame, u) {
  const cmd = cover(g, p, frame, u)
  const s = g.show
  if (!p.hp || !s?.rush || s.age < 10 / 60) return cmd
  const w = s.rush.waves.find(
    (w) => !w.cancelled && !(w.hit & (1 << p.id)) && approach(w, p, s) > (-2 * w.r) / speed(w),
  )
  if (!w) return cmd
  // Keep moving toward the marked opening. For the sweep, staying low
  // ducks a high strike and puts the pilot in position to parry a low one.
  const base = {
    ...cmd,
    jump: false,
    hold: false,
    fire: false,
    angle: null,
    kick: false,
    drop: false,
    down: false,
  }
  if (guard(g, s, w) === p) return { ...base, kick: true }
  const eta = approach(w, p, s)
  const ready = w.parry && p.springs && p.dashCD <= Math.max(0, eta - 0.08)
  const launch = g.m.cloud || g.mod === 'light' ? 0.62 : 0.52
  if (!w.low || ready || eta > launch) {
    const drop = !!p.stand || p.y < 35
    const dive = !p.ground && p.y > 35 && p.y < 220 && p.vy < 240 && eta > 0.19
    return { ...base, drop, down: drop, fire: dive, angle: dive ? -Math.PI / 2 : null }
  }
  // With no spring left, cross the sweep using a full jump. A downward
  // shot can hold altitude if the pilot's already coming down.
  const boost = !p.ground && p.vy > -40 && p.y + p.vy * 0.36 > 145 && (p.y < 183 || eta < 0.23)
  return { ...base, jump: p.ground, hold: true, fire: boost, angle: boost ? Math.PI / 2 : null }
}
