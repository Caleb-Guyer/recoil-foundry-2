// The ride keeps a short memory per pilot. It is not a career stat.
// Sample completed movement rather than reading controls or loadouts.
const { abs, min, max, hypot, sign, imul } = Math
const fade = (value, next, weight) => value + (next - value) * weight
const finale = (g) => g.job === 'boss' || g.job === 'ghost'
function fresh() {
  return {
    n: 0,
    air: 0,
    deck: 0,
    stationary: 0,
    fire: 0,
    kicks: 0,
    direction: 0,
    drift: 0,
    stack: 0,
    spread: 0,
  }
}
// Departure snapshots keep tendencies, not old coordinates. The next
// car should never mistake a spawn or rescue for a flying dash.
export function clearTrails(g) {
  const s = g.scout
  if (!s) return
  for (const t of s.pilots)
    if (t) {
      t.trace = []
      t.age = t.dx = t.dy = t.slip = 0
    }
  s.alert = s.relay = null
  s.signals = []
  s.lastTick = -1
  s.point = 0
  s.next = 0
}
export function observeRun(g) {
  if (finale(g)) return
  const s = (g.scout ??= { pilots: [], pairs: 0, stack: 0, spread: 0, sequence: 0 })
  if (s.level !== g.level) {
    clearTrails(g)
    s.level = g.level
    s.turn = 0
  }
  s.turn++
  const [a, b] = g.players
  if (a.hp && b?.hp) {
    const w = 1 / min(++s.pairs, 78)
    s.stack = fade(s.stack, +(hypot(a.x - b.x, a.y - b.y) < 100), w)
    s.spread = fade(s.spread, +(abs(a.x - b.x) > 210), w)
  } else s.pairs = s.stack = s.spread = 0
  for (const p of g.players) {
    const t = (s.pilots[p.id] ??= { ...fresh(), age: 0, slip: 0, trace: [] })
    if (!p.hp) {
      t.age = t.slip = 0
      if (s.relay?.id === p.id) s.relay = null
      t.trace.length = 0
      continue
    }
    const w = 1 / min(++t.n, 86)
    const i = t.age % 27
    const prev = t.trace[i] || t.trace[0] || p
    t.dx = p.x - prev.x
    t.dy = p.y - prev.y
    const sample = (t.trace[i] ??= {})
    sample.x = p.x
    sample.y = p.y
    t.fire = fade(t.fire, t.age ? 60 * max(0, (p.shots || 0) - t.shots) : t.fire, w)
    t.kicks = fade(t.kicks, t.age ? 60 * max(0, (p.kicks || 0) - t.lastKick) : t.kicks, w)
    t.shots = p.shots || 0
    t.lastKick = p.kicks || 0
    t.age++
    t.air = fade(t.air, +(p.y < 145), w)
    t.deck = fade(t.deck, +(p.y >= 183), w)
    t.stationary = fade(t.stationary, +(abs(p.vx) < 36), w)
    t.drift = fade(t.drift, +(abs(p.vx) > 100), w)
    t.direction = fade(t.direction, abs(p.vx) > 70 ? sign(p.vx) : 0, w)
    t.stack = s.stack
    t.spread = s.spread
    // A second patrol can cover the escape that worked on the first.
    // Only a completed move leaves a direction, and the report expires.
    const mark = s.relay
    if (mark?.id === p.id && s.turn >= mark.at) {
      const d = p.x - mark.x
      if (abs(d) > 28 && p.hp >= mark.hp) {
        t.slip = sign(d)
        t.until = s.turn + 190
      }
      s.relay = null
    }
    if (s.turn > t.until) t.slip = 0
    t.habit =
      t.stack > 0.58
        ? 'STACK'
        : t.spread > 0.54
          ? 'SPLIT'
          : t.air > 0.52
            ? 'FLIGHT'
            : t.kicks > 0.68
              ? 'KICKS'
              : t.stationary > 0.58
                ? 'CAMP'
                : abs(t.direction) > 0.52
                  ? 'SPRINT'
                  : t.deck > 0.68
                    ? 'DECK'
                    : t.fire > 4
                      ? 'BURST'
                      : 'DRIFT'
  }
}
export function intel(g, p) {
  const t = g.scout?.pilots[p?.id]
  return t?.n >= 42 && !finale(g) && !(g.level === 1 && g.intro) ? t : null
}
// Distinct private streams prevent an extra check by one attacker
// from reshuffling a neighbour's tactics, a drop or a route ticket.
export function decide(g, e, tag) {
  let n = g.seed ^ imul(g.level, 0x9e3779b9) ^ imul(e.uid || 1, 0x1b873593)
  e.decision = (e.decision || 0) + 1
  n ^= imul(e.decision, 0x27d4eb2d)
  for (const letter of e.kind + tag) n = imul(n ^ letter.charCodeAt(0), 16777619)
  n = imul(n ^ (n >>> 16), 0x7feb352d)
  n = imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function adapt(g, e, p) {
  const t = intel(g, p),
    s = g.scout
  if (!t || e.object || s.turn < s.next || g.raidEvent || g.pressure?.event || g.pressure?.fuse)
    return null
  const late = (g.level || 1) / (g.totalLegs || 24)
  const chance =
    0.41 + 0.31 * late + (e.veteran || e.elite ? 0.16 : 0) + (g.players.length > 1 ? 0.06 : 0)
  if (decide(g, e, 'respond') >= chance && !(e.scoutUntil >= s.turn)) return null
  s.relay = { id: p.id, x: p.x, hp: p.hp, at: s.turn + 30 }
  s.next = s.turn + (g.players.length === 2 ? 30 : 39)
  return t
}
export function signal(g, e, cue) {
  const s = g.scout
  if (!s || finale(g)) return
  s.sequence++
  s.lastSeen = { kind: e.kind, cue, level: g.level }
  if (s.lastTick !== s.turn) s.signals = []
  s.lastTick = s.turn
  s.signals.push({ kind: e.kind, cue })
  e.tactic = cue
  e.flareUntil = s.turn + (e.boss ? 90 : 49)
  if (!e.boss && s.alert?.boss && s.alert.until > s.turn) return
  s.alert = { uid: e.uid, kind: e.kind, boss: e.boss, cue, until: s.turn + (e.boss ? 90 : 49) }
}
// One suited machine can take point as its car comes into view. A fast
// response shortens idle time only. Enemy count and windup are unchanged.
export function deploy(g, e, p) {
  const r = intel(g, p),
    s = g.scout
  if (
    !r ||
    e.boss ||
    e.elite ||
    e.veteran ||
    s.turn < s.point ||
    g.level < 2 ||
    e.x < g.cam + 8 ||
    g.pressure?.event ||
    g.raidEvent
  )
    return
  const suited =
    r.air > 0.43
      ? ['mole', 'wasp', 'wisp', 'gunner', 'jelly', 'kite']
      : r.stack > 0.45 || r.stationary > 0.52
        ? ['spore', 'bull', 'fox', 'geode', 'gunner', 'jelly']
        : r.drift > 0.39
          ? ['fox', 'mole', 'hound', 'rotor', 'kite', 'wisp']
          : ['hound', 'wasp', 'spore', 'stitch', 'bunker', 'bull']
  if (!suited.includes(e.kind) || decide(g, e, 'scout') > 0.64) return
  s.point = s.turn + 112
  e.scoutUntil = s.turn + 78
  e.cd = min(e.cd, 0.25)
}
