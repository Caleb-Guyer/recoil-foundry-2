// The boss remembers movement in this arena for three seconds. Sample
// only world-space motion: a missed dodge and a successful one are both
// information. Nothing reads commands, saves, equipment or remaining HP.
const { abs, sign } = Math
export function remember(h, p) {
  const book = (h.habits ??= {})
  const track = (book[p.id] ??= [])
  const slot = h.phrase?.slots.find((s) => s.pilot === p.id)
  let lead = 0,
    line
  if (slot?.slide && (h.live || h.wind > 0.72)) {
    const side = sign(slot.slide) * (slot.returning && h.live && slideProgress(h) > 0.5 ? -1 : 1)
    const offset = (p.x - slot.x - (slot.slope || 0) * (p.y - 160)) * side
    if (abs(offset) > 6) lead = sign(offset)
    // Record where the pilot actually rode the opening near the start.
    // A wall collision or a punt cannot put a target outside the opening.
    if (h.live && h.age <= 0.36) line = Math.max(-21, Math.min(21, offset))
  }
  track.push({ x: p.x, y: p.y, v: p.vx, lead, line })
  if (track.length > 30) track.shift()
}

export function habits(h, id) {
  const track = h.habits?.[id]
  if (!track || track.length < 10) return null
  let floor = 0,
    air = 0,
    left = 0,
    right = 0,
    run = 0,
    lead = 0,
    trail = 0,
    v = 0,
    sum = 0,
    count = 0
  for (const q of track) {
    if (q.y > 196) floor++
    if (q.y < 148) air++
    if (q.x < 131) left++
    if (q.x > 381) right++
    if (abs(q.v) > 115) run++
    v += q.v
    if (q.line != null) {
      sum += q.line
      count++
    }
    if (q.lead > 0) lead++
    if (q.lead < 0) trail++
  }
  const n = track.length
  const high = air / n >= 0.43
  const low = floor / n >= 0.51
  const wall = left / n >= 0.41 ? -1 : right / n >= 0.41 ? 1 : 0
  const drift = abs(v) > n * 44 ? sign(v) : 0
  const bias = lead >= 3 && lead > trail + 1 ? 1 : trail >= 3 && trail > lead + 1 ? -1 : 0
  return {
    low,
    high,
    wall,
    drift,
    bias,
    line: count ? sum / count : null,
    running: run / n >= 0.43,
  }
}

// Choose a response before the warning. Favor variety over repeats.
// The same observations can produce different replies. A pilot can shake
// off a read by changing their movement, with no need to take a hit.
export function answer(h, crew, index, roll) {
  if (h.round < 2) return null
  const p = crew[(h.round + index) % crew.length]
  const m = habits(h, p.id)
  if (!m) return null
  const choices = []
  if (m.low) choices.push('floor', 'floor')
  if (m.high) choices.push('air', 'air')
  if (m.wall) choices.push('wall', 'wall')
  if (m.bias) choices.push(m.bias > 0 ? 'lead' : 'trail')
  if (m.running) choices.push('run')
  if (m.drift) choices.push('drift')
  if (!choices.length || roll(h) < 0.17) return null
  const fresh = choices.filter((q) => q !== h.lastRead)
  const bag = fresh.length && roll(h) < 0.62 ? fresh : choices
  const reason = bag[Math.floor(roll(h) * bag.length)]
  const dir = m.wall || m.drift || Math.sign(p.x - 256) || 1
  const height = reason === 'floor' ? 1 : reason === 'air' ? -1 : 0
  const turn = reason === 'run' || reason === 'lead'
  const intercept =
    !h.duo &&
    (reason === 'lead' ||
      ((m.bias === 1 || m.running || m.low || m.line !== null) && roll(h) < 0.86))
  return { reason, pilot: p.id, height, turn, dir, intercept, line: m.line ?? m.bias * 14 }
}
export function slideProgress(h) {
  const rest = h.phrase?.rest || 0
  return rest ? Math.max(0, (h.progress * h.duration - rest) / (h.duration - rest)) : h.progress
}
