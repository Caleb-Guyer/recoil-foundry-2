// Only act on the painting in the arena. A marked pilot can leave
// via either edge. Keep a kick if already within reach.
export function leaveRing(g, p, b) {
  const s = g.loopBoss || g.conductor
  if (!p.hp || !s?.prints?.length || b.kick) return b
  const danger = s.prints.filter(
    (h) => h.due - g.clock < 0.8 && Math.hypot(h.x - p.x, h.y - p.y) < 81,
  )
  if (!danger.length) return b
  let best = Infinity,
    x = p.x
  for (let i = 16; i < 502; i += 8) {
    if (s.prints.some((h) => Math.abs(i - h.x) < 78)) continue
    const cost = Math.abs(i - p.x) + Math.abs(i - 256) * 0.13
    if (cost < best) {
      best = cost
      x = i
    }
  }
  if (!Number.isFinite(best)) return b
  b.move = Math.sign(x - p.x)
  return b
}
