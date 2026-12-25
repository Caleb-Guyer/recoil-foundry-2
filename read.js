// Boss tactics use their own stream. No roll here changes a draft or stage.
// The same attempt and the same inputs still make a reproducible replay.
export function choose(g, e, tag) {
  let n =
    g.seed ^
    Math.imul((g.attempt || 0) + 1, 0x9e3779b9) ^
    (e.kind === 'ghost' ? 0x1b873593 : 0x85ebca6b)
  e.roll = (e.roll || 0) + 1
  n ^= Math.imul(e.roll, 0x27d4eb2d)
  for (const ch of tag) n = Math.imul(n ^ ch.charCodeAt(0), 16777619)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const { abs, hypot, min, sign } = Math
const span = 96
// One sample per simulation frame. Track visible motion, never the command
// buffer. A revive starts a fresh trail, not a dash from the downed spot.
export function observe(g, e) {
  const r = (e.read ??= { tracks: [], pilots: [], frames: 0, pairs: 0, stack: 0, spread: 0 })
  r.frames++
  r.pilots = []
  r.air = r.deck = r.stationary = r.fire = 0
  for (const p of g.players) {
    const { id, x, y, vx, vy } = p
    if (!p.hp) {
      r.tracks[id] = null
      continue
    }
    const t = (r.tracks[id] ??= {
      samples: [],
      n: 0,
      shots: 0,
      dashes: 0,
      air: 0,
      deck: 0,
      stationary: 0,
    })
    const i = t.n % span,
      old = t.samples[i],
      last = t.samples[(i + span - 1) % span]
    const past = t.samples[(i + span - 27) % span] || t.samples[0] || p
    const sample = {
      x,
      y,
      flying: p.dash > 0,
      count: p.shots || 0,
      air: +(y < 145),
      deck: +(y >= 183),
      stationary: +(abs(vx) < 40),
    }
    sample.shots = last ? Math.max(0, sample.count - last.count) : 0
    sample.dashes = +(sample.flying && !last?.flying)
    for (const k of ['air', 'deck', 'stationary', 'shots', 'dashes'])
      t[k] += sample[k] - (old?.[k] || 0)
    t.samples[i] = sample
    const len = min(++t.n, span)
    const pilot = {
      id,
      x,
      y,
      vx,
      vy,
      side: sign(x - 256),
      dx: x - past.x,
      dy: y - past.y,
      air: t.air / len,
      deck: t.deck / len,
      shots: t.shots,
      dashes: t.dashes,
    }
    r.pilots.push(pilot)
    r.air += pilot.air
    r.deck += pilot.deck
    r.stationary += t.stationary / len
    r.fire += (t.shots * 60) / len
  }
  const count = r.pilots.length || 1
  for (const k of ['air', 'deck', 'stationary', 'fire']) r[k] /= count
  if (count === 2) {
    const [p, q] = r.pilots,
      dx = abs(p.x - q.x)
    const weight = 1 / min(++r.pairs, 60)
    r.stack += (+(hypot(dx, p.y - q.y) < 100) - r.stack) * weight
    r.spread += (+(dx > 210) - r.spread) * weight
  } else r.stack = r.spread = r.pairs = 0
}
