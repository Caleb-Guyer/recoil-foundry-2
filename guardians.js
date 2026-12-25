import { remember, habits } from './guardian-habits.js'
import { beats, openBeat, warnBeat, strikeBeat } from './guardian-steps.js'
import { echoSpecial, openSpecial, playSpecial, windSpecial } from './guardian-specials.js'
import { clamp, mint, gold } from './ink.js'
import { pace } from './pursuit.js'

const { abs, min, max, cos, sin, PI, hypot, atan2, ceil, round } = Math

export const guardianNames = {
  loom: 'Seam Ripper',
  bells: 'Dead Ringer',
  mint: 'King Midas',
}
const roster = {
  loom: ['ripper', 27, 'snip', 'zip'],
  bells: ['ringer', 30, 'toll', 'clamor'],
  mint: ['midas', 27, 'stamp', 'strike'],
}
const tollPosition = (side) => ({ x: 256 + side * 36, y: 73 })

// Pick a pattern with a private stream. Shoot, kick and drop effects must
// not change the next warning, or the next upgrade offered after the fight.
function flip(h) {
  h.seed = (Math.imul(h.seed, 1664525) + 1013904223) >>> 0
  return h.seed >>> 31 === 1
}

export function startGuardian(g, a, addFoe) {
  if (g.guardian || !g.siding || g.done < g.total || g.finish) return
  const id = g.siding.id
  const [kind, r] = roster[id]
  // The entire side job is over. Neither its hazards nor a pending raid
  // can overlap the boss. Retain gear, earned pickups, and the raid bonus.
  delete g.siding.approach
  g.foes = []
  g.enemy = []
  g.traps = []
  g.flora = []
  g.drops = g.drops.filter((d) => !d.hoop && d.kind !== 'ore')
  g.blasts = g.blasts.filter((z) => z.p)
  g.fx = g.fx.filter((z) => z.type !== 'warn' && !z.patrol)
  g.incident = g.raidEvent = g.chase = g.pressure = null
  if (g.scout) g.scout.alert = g.scout.relay = null
  const crew = g.players.filter((p) => p.hp > 0)
  const right = crew.reduce((n, p) => n + p.x, 0) < 256 * crew.length
  const x = right ? 407 : 105
  // Commit to the number of moves at the transition. Crossing a danger
  // threshold mid-fight cannot add another segment to the life bar.
  const late = g.level >= (g.totalLegs === 10 ? 6 : 12) || pace(g) >= 6
  const gates = late ? 5 : 4
  const h = (g.guardian = {
    name: guardianNames[id],
    ...(g.difficulty === 0 ? { assist: true } : {}),
    ...(g.difficulty === 1 && { normal: true }),
    duo: g.players.length === 2,
    beatSeed: (g.seed ^ Math.imul(g.level, 0x174d169b)) >>> 0,
    phrase: null,
    sample: 0,
    seed: (g.seed ^ Math.imul(g.level, 0x654e83af)) >>> 0,
    round: 0,
    banked: 0,
    owner: 0,
    wind: 0,
    live: false,
    progress: 0,
    zones: [],
    counter: false,
    hint: 'Watch the windup / Kick on mint',
    late,
    cuts: Array.from({ length: gates }, (_, i) => (i + 1) / (gates + 1)),
  })
  // Use addFoe for its normal UID, animation and status fields. The
  // guardian has its own profile and never enters a regular rival's AI.
  const e = addFoe(g, 'wasp', x, 82)
  const maxHP = round(
    (925 + 22 * g.level) * (g.players.length === 2 ? 1.53 : 1),
  )
  Object.assign(e, {
    kind,
    guardian: id,
    r,
    hp: maxHP,
    max: maxHP,
    boss: true,
    awake: true,
    veteran: false,
    face: right ? -1 : 1,
  })
  prepare(g, e, h, crew, true)
  a.sound(g, 'boss', x)
  a.ring(g, x, e.y, 51, gold)
  return e
}

// A high-output build can fill every damage gate in the opening, then
// focus entirely on dodging or timing its kicks.
// A lower-output build can deal uninterrupted damage once the lines open.
export function guardianDamage(g, e, dmg, p, src, a) {
  const h = g.guardian
  if (src === 'kick' && h.counter) {
    h.counter = false
    h.cut = true
    h.hint = 'Counter!'
    a.ring(g, e.x, e.y, e.r + 17, mint)
    a.pop(g, e.x, e.y - 31, 'COUNTER', mint)
    dmg += 72
  }
  const floor = ceil((e.max * max(0, h.cuts.length - h.round)) / (h.cuts.length + 1))
  const paid = min(max(0, e.hp - floor), dmg)
  const overflow = dmg - paid
  if (overflow > 0) {
    if (src !== 'detonate') h.owner = p.id
    h.banked = min(e.hp - paid, h.banked + overflow)
  }
  return paid
}

// Movements between attacks do not hurt. The final positions and all
// warning lines lock together before the player has to react.
function prepare(g, e, h, crew, intro = false) {
  e.mode = 'idle'
  e.phase = Number(h.round >= 2)
  e.mark = e.wind = 0
  h.wind = h.age = h.progress = 0
  h.live = h.counter = h.cut = h.interrupted = false
  h.phrase = null
  h.zones = []
  const right = e.x > 256
  h.encore = h.late && h.round === 4
  h.from = { x: e.x, y: e.y }
  if (h.encore) {
    h.braced = true
    h.hint = h.assist ? 'Reprise / Dodge only' : 'Reprise / Heavy hit costs 2 HP'
    h.attack = { loom: 'shuttle', bells: 'echo', mint: 'jackpot' }[e.guardian]
    h.travel = 0.94
    h.to = { x: e.guardian === 'loom' ? (right ? 438 : 74) : 256, y: 69 }
    return
  }
  const [, , first, second] = roster[e.guardian]
  // Give both pilots a turn and both attacks a chance. Prefer the
  // pattern that catches an established habit in the second phase.
  h.pilot = crew[(h.round >> 1) % crew.length].id
  if (h.round % 2 === 0) {
    h.reverse = flip(h)
    const memory = habits(h, h.pilot)
    if (h.round === 2 && memory && flip(h)) {
      if (memory.low || memory.high) h.reverse = e.guardian === 'bells' ? memory.low : memory.high
      else if (memory.running || memory.wall) h.reverse = e.guardian !== 'mint'
    }
  }
  h.attack = (h.round % 2 === 0) !== h.reverse ? first : second
  const p = g.players[h.pilot]
  const side = right ? 1 : -1
  h.to = { x: 256 + side * 167, y: clamp(p.y, 73, 180) }
  if (h.attack === 'snip') h.to = { x: 256 + side * 133, y: 83 }
  if (h.attack === 'clamor') h.to = { x: clamp(p.x + p.vx * 0.15, 52, 460), y: 66 }
  if (h.attack === 'toll') h.to = tollPosition(side)
  if (e.guardian === 'mint') h.to = { x: 256 - side * 103, y: h.attack === 'stamp' ? 104 : 72 }
  h.travel = intro
    ? 1.12
    : max(0.42, 0.82 - pace(g) * 0.016 - e.phase * 0.1 - (g.players.length === 2 ? 0.08 : 0))
  if (!intro) {
    const title = h.round === 2 ? 'Second phase' : 'Keep firing'
    h.hint = title + (h.braced ? ' / Next attack braced' : ' / Kick on mint')
  }
}

// One heavy reprise on the late route combines the two moves the crew
// has already seen. Both mechanisms use the original collision shapes.
function reprise(e, h, p) {
  h.delay = 1.4
  if (e.guardian === 'loom') {
    h.hint = h.assist ? 'Clear the cross' : 'Clear the cross / 2 HP'
    h.duration = 0.69
    if (!h.assist) h.zones.push(rail(e, 512 - e.x, 219))
    const center = { x: clamp(p.x, 112, 400), y: clamp(p.y, 90, 180) }
    h.zones.push(wire(center, 0.38), wire(center, -0.38))
  } else if (e.guardian === 'bells') {
    h.hint = h.assist ? 'Find the gap' : 'Use either side of gap / 2 HP'
    h.duration = 1.58
    h.zones.push({ type: 'ring', x: e.x, y: e.y, r: 0, gap: PI / 2, arc: 0.84 })
    if (!h.assist) h.zones.push(rail(e, e.x, 217))
  } else {
    h.hint = h.assist ? 'Step between columns' : 'Dodge rain and coins / 2 HP'
    h.duration = 0.99
    for (let x = p.x % 84; x < 512; x += 84) h.zones.push({ type: 'rain', x, y: 29, r: 12 })
    if (!h.assist)
      for (const x of [90, 256, 422]) h.zones.push({ type: 'mine', x, y: clamp(p.y, 68, 219), r: 52 })
  }
}

function wire(p, slope) {
  const left = clamp(p.y - p.x * slope, 34, 234),
    right = clamp(p.y + (512 - p.x) * slope, 34, 234)
  return { type: 'wire', x: 0, y: left, X: 512, Y: right }
}
const rail = (e, X, Y) => ({ type: 'rail', x: e.x, y: e.y, X, Y, r: 23 })

function weave(e, h, p, other) {
  const dir = e.x > 256 ? -1 : 1
  if (h.attack === 'snip') {
    h.hint = 'Change height / Kick on mint'
    h.duration = 0.21
    h.zones.push(wire(p, 0))
    if (!h.assist && (e.phase || other)) {
      const tilt = dir * (p.y > 130 ? -0.28 : 0.28)
      const q =
        other && abs(other.y - p.y) > 35 ? other : { x: p.x, y: p.y + (p.y > 130 ? -76 : 76) }
      h.zones.push(wire(q, tilt))
    }
    if (!h.assist && e.phase && (other || h.late)) h.zones.push(wire(p, p.y > 130 ? 0.34 : -0.34))
  } else {
    h.hint = 'Clear the charge / Kick on mint'
    h.duration = 0.52
    const X = 256 + 206 * dir
    const Y = e.y + ((p.y - e.y) * (X - e.x)) / (dir * max(132, abs(p.x - e.x)))
    h.zones.push(rail(e, X, clamp(Y, 51, 225)))
    if (!h.assist && e.phase) h.zones.push(wire(other || p, 0))
  }
}

function toll(e, h, p, other) {
  if (h.attack === 'toll') {
    h.hint = 'Find the gap / Kick on mint'
    h.duration = e.phase ? 1.65 : 1.95
    // Aim the opening towards the car's center. A pilot on either
    // edge can run into it, and a dash across the wave also works.
    const gap = PI / 2 + (e.x > 256 ? 0.23 : -0.23)
    const arc = h.assist ? 1.04 : e.phase ? 0.66 : 0.84
    h.zones.push({ type: 'ring', x: e.x, y: e.y, r: 0, gap, arc })
    if (!h.assist && e.phase) h.zones.push(wire({ x: 256, y: clamp((other || p).y, 102, 228) }, 0))
  } else {
    h.hint = h.assist ? 'Move aside / Kick on mint' : 'Move aside then jump / Kick on mint'
    h.duration = 0.36
    h.zones.push(rail(e, e.x, 215))
    if (!h.assist && e.phase) h.zones.push(wire({ x: 256, y: 149 }, 0))
  }
}

function stamp(e, h, p, other) {
  if (h.attack === 'stamp') {
    h.hint = 'Leave the coins / Kick on mint'
    h.duration = 0.28
    const r = e.phase ? 53 : 43
    const mine = (x, y) =>
      h.zones.push({ type: 'mine', x: clamp(x, 35, 477), y: clamp(y, 57, 221), r })
    mine(p.x, p.y)
    if (other && hypot(other.x - p.x, other.y - p.y) > r * 1.5) mine(other.x, other.y)
    if (h.assist) return
    const dir = p.x < 256 ? 1 : -1
    mine(p.x + dir * 145, p.y > 135 ? 102 : 184)
    if (e.phase) mine(p.x + dir * 218, p.y)
  } else {
    h.hint = 'Step between columns / Kick on mint'
    h.duration = 0.83
    const pitch = h.assist ? 115 : e.phase ? 79 : 101
    for (let i = -7; i <= 7; i++) {
      const x = p.x + i * pitch
      if (x > 0 && x < 512) h.zones.push({ type: 'rain', x, y: 29, r: 12 })
    }
    const q = other || p
    if (!h.assist && e.phase) h.zones.push({ type: 'mine', x: q.x, y: q.y, r: 44 })
  }
}
const patterns = { loom: weave, bells: toll, mint: stamp }

// Use the first hazard of the keeper's signature move, without its
// additional targets or follow-through. Only Toll needs a point of origin.
export function guardianCue(id, p, assist) {
  const h = { attack: roster[id][2], assist, zones: [] }
  patterns[id](tollPosition(-1), h, p)
  return { zones: [h.zones[0]], duration: h.duration }
}

function lock(g, e, h, crew, a) {
  h.age = 0
  e.mode = 'wind'
  const p = g.players[h.pilot]?.hp ? g.players[h.pilot] : crew[0]
  const other = crew.find((q) => q !== p)
  h.delay = h.attack === 'toll' ? 1.17 : 1.02
  if (h.encore) reprise(e, h, p)
  else {
    patterns[e.guardian](e, h, p, other)
    if (h.braced) h.hint = h.hint.split(' / ')[0] + ' / Braced'
  }
  // Extend only the locked warning. The pilot, projectiles and counter
  // animations still run on the ordinary clock.
  if (h.assist) h.delay += 0.48
  else if (h.normal) h.delay += 0.24
  a.sound(g, 'warning', e.x)
}

// Check only the geometry painted this frame. Each hazard set can hit
// a pilot once. Dash and other existing protections go through normal hurt.
export function touches(e, p, z) {
  if (z.type === 'rail') return hypot(e.x - p.x, e.y - p.y) < z.r
  if (z.type === 'wire') {
    const dx = z.X - z.x,
      dy = z.Y - z.y
    const u = clamp(((p.x - z.x) * dx + (p.y - z.y) * dy) / (dx * dx + dy * dy), 0, 1)
    return hypot(p.x - z.x - u * dx, p.y - z.y - u * dy) < 11
  }
  const d = hypot(p.x - z.x, p.y - z.y)
  if (z.type === 'ring')
    return abs(d - z.r) < 11 && cos(atan2(p.y - z.y, p.x - z.x) - z.gap) < cos(z.arc)
  return d < z.r
}
export function advanceZones(h, e) {
  h.progress = min(1, h.age / h.duration)
  for (const z of h.zones) {
    if (z.type === 'rail') {
      e.x = z.x + (z.X - z.x) * h.progress
      e.y = z.y + (z.Y - z.y) * h.progress
    }
    if (z.type === 'rain') z.y = 29 + 232 * h.progress
    if (z.type === 'ring') z.r = 530 * h.progress
  }
}
function attack(g, e, h, crew, a) {
  advanceZones(h, e)
  for (const p of crew) {
    if (h.struck & (1 << p.id) || p.inv || p.dash > 0) continue
    const hit = h.zones.find((z) => touches(e, p, z))
    if (hit) {
      h.struck |= 1 << p.id
      a.hurt(g, p, hit.x, h.encore && !h.assist ? 2 : 1)
    }
  }
}
function endAttack(g, e, h, crew, a) {
  const live = crew.filter((p) => p.hp > 0)
  if (!live.length) return
  if (h.phrase?.echo && !h.phrase.returned) return echoSpecial(g, e, h, a)
  if (!h.phrase && !h.cut && h.attack === 'clamor') {
    a.sound(g, 'slam', e.x)
    a.impact(g, 3)
    a.ring(g, e.x, 223, 34, gold)
    if (!h.assist)
      for (const v of [-1, 1]) {
        const angle = v < 0 ? PI : 0
        a.shot(g, e.x, 230, angle, 191, 7)
        if (e.phase || crew.length > 1) a.shot(g, e.x, 217, angle, 191, 6)
      }
  }
  if (h.cut) h.interrupted = true
  const index = h.phrase ? h.phrase.index + 1 : 0
  // A clean opening counter cancels the first follow-through as well.
  // A counter later cancels the main strike, never the entire combination.
  if (index < beats(h) && !(h.cut && h.round === 0)) {
    h.cut = false
    // Easy teaches the interaction alone. Normal alternates it with
    // sweeps. Split longer Hard chains in two, so a pilot never faces
    // more than two numbered openings before the next distinct move.
    const total = beats(h)
    const signature = h.normal ? index % 2 === 0 : index === Math.floor((total - 1) / 2)
    if (h.assist || signature)
      return openSpecial(g, e, h, live, a, index, total)
    return openBeat(g, e, h, live, a, index)
  }
  h.phrase = null
  // A perfect counter forces the next move to play out. It is still
  // safe to kick for damage, but two pilots can't stun-lock the fight.
  h.braced = !!h.interrupted
  h.round++
  h.counter = h.live = false
  h.zones = []
  if (h.banked) {
    const payout = h.banked
    h.banked = 0
    // Ice already affected the original hit. Use detonate to suppress
    // the double dip. Any remainder waits behind the next line.
    a.damage(g, e, payout, g.players[h.owner], 'detonate')
  }
  if (e.hp <= 0 || !crew.some((p) => p.hp > 0)) return
  if (h.round === 2 || (h.round === 4 && h.late)) {
    a.sound(g, 'whistle', e.x)
    a.ring(g, e.x, e.y, 58, mint)
  }
  prepare(
    g,
    e,
    h,
    crew.filter((p) => p.hp > 0),
  )
}

export function stepGuardian(g, e, living, a) {
  const h = g.guardian
  const crew = living.filter((p) => p.hp > 0)
  if (!crew.length || !h || e.hp <= 0) return
  // The heavy reprise is dodge-only. Keep a fresh dash from locking
  // onto the guardian just because a friendly round struck it.
  if (h.encore || h.phrase) e.mark = 0
  if (h.phrase && crew.length === 1) h.phrase.shared = true
  h.sample = (h.sample + 1) % 6
  if (h.sample === 0) for (const p of crew) remember(h, p)
  h.age += a.dt
  if (h.cut) return endAttack(g, e, h, crew, a)
  if (e.mode === 'idle') {
    const u = min(1, h.age / h.travel)
    const k = u * u * (3 - 2 * u)
    e.x = h.from.x + (h.to.x - h.from.x) * k
    e.y = h.from.y + (h.to.y - h.from.y) * k - 12 * sin(PI * u)
    e.face = e.x > 256 ? -1 : 1
    if (u >= 1) lock(g, e, h, crew, a)
  } else if (e.mode === 'wind') {
    e.wind = h.wind = min(1, h.age / h.delay)
    if (h.phrase?.signature) windSpecial(g, e, h, crew, a)
    else if (h.phrase) warnBeat(g, h, a)
    if (!h.phrase && !h.braced && !e.kickHeat && h.wind >= 0.49 && !h.counter) {
      h.counter = true
      e.mark = h.delay * 0.51
      a.sound(g, 'ratchet', e.x)
    }
    if (h.wind >= 1) {
      e.mode = 'strike'
      if (!h.phrase) h.struck = 0
      h.age = h.wind = e.wind = 0
      e.mark = 0
      h.live = true
      if (h.phrase?.signature) {
        h.phrase.live = true
        if (h.phrase.signature === 'mint') h.hint = 'Clear the blast'
        if (h.phrase.signature === 'loom') h.hint = h.phrase.low ? 'Jump' : 'Drop'
      }
      h.counter = false
      if (!h.encore && !h.phrase) h.hint = h.hint.split(' / ')[0]
      a.sound(g, h.attack === 'toll' ? 'whistle' : 'slam', e.x)
    }
  } else {
    if (h.phrase) {
      h.progress = min(1, h.age / h.duration)
      if (h.phrase.signature) playSpecial(g, e, h, crew, a)
      else strikeBeat(g, h, crew, a)
    } else attack(g, e, h, crew, a)
    if (h.progress >= 1) endAttack(g, e, h, crew, a)
  }
}
