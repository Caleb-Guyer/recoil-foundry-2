import { answer, slideProgress } from './guardian-habits.js'
import { specialCall } from './guardian-specials.js'
import { clamp } from './ink.js'
const { min, max, abs, round, sign } = Math

// The follow-through belongs to the same attack, including its damage
// gate. No new targets, no extra HP and no use of the run's loot stream.
function roll(h) {
  h.beatSeed = (Math.imul(h.beatSeed, 1664525) + 1013904223) >>> 0
  return h.beatSeed / 4294967296
}
export function beats(h) {
  if (h.assist) return h.encore ? 1 : [0, 1, 1, 2][h.round] || 0
  if (h.normal) return h.encore ? 2 : [Number(h.duo || h.late), 2, 3, 3][h.round] || 0
  if (h.encore) return 3
  if (h.round >= 4) return 0
  const count = h.duo ? [1, 2, 4, 5] : [0, 2, 4, 5]
  return count[h.round] + Number(h.late && h.round < 2)
}

function instruction(id, slots, index) {
  const [first, second] = slots
  if (id === 'loom') {
    if (first.bottom < 244) return 'Jump the cut'
    if (first.top > 30) return 'Duck the cut'
    return index % 2 ? 'Change seam' : 'Thread the loom'
  }
  if (id === 'mint' && first.top > 30) return 'Low press'
  if (id === 'mint')
    return first.returning
      ? 'Reverse press'
      : first.bottom < 244
        ? 'Jump the press'
        : 'Dodge the press'
  if (!second) return first.top > 30 ? 'Drop below' : 'Jump the toll'
  if (first.top !== second.top) return 'High + low'
  return first.top > 30 ? 'Both low' : 'Both jump'
}

// Head toward a nearby opening, not across the entire car. Sort by estimated
// stopping point so airborne pilots can cross. Riding the wall pushes the
// next opening inward. A pair in one corner gets extra time to spread out.
function plan(h, id, crew, beat, read) {
  const brake = (p) => p.x + p.vx * min(p.ground ? 0.14 : 0.3, abs(p.vx) / (p.ground ? 3000 : 1450))
  const ordered = [...crew].sort((a, b) => brake(a) - brake(b) || a.id - b.id)
  const pair = crew.length > 1
  const loom = id === 'loom',
    bells = id === 'bells'
  const later = h.round >= 2
  const half = h.assist
    ? 56
    : (loom ? 44 : 41) - (later ? 10 : h.round === 1 ? 7 : 0) - (h.late ? 3 : 0) +
      (h.duo ? 0 : 3) + (h.normal ? 6 : 0)
  const slope = loom ? (beat % 2 ? -1 : 1) * h.slant * (h.assist ? 0.14 : later ? 0.54 : 0.36) : 0
  const width = 2 * half + 14
  const margin = loom ? 76 : half + 12
  const edge = 512 - margin
  let jump = beat % 2 === 0 ? h.high : !h.high
  if (bells && read?.height) {
    const sendUp = read.height > 0
    jump = pair && read.pilot === 1 ? !sendUp : sendUp
  }
  const together = bells && pair && later && (beat === 1 || beat === 2) && h.unison
  const slots = ordered.map((p) => {
    const going = p.vx > 65 ? 1 : p.vx < -65 ? -1 : 0
    let dir = going || (roll(h) < 0.5 ? -1 : 1)
    if (p.x < 135) dir = 1
    if (p.x > 377) dir = -1
    if (!loom && beat && p.x > 150 && p.x < 362) dir = sign(256 - p.x) || dir
    if (read && p.id === read.pilot && ['drift', 'wall'].includes(read.reason)) dir = -read.dir
    const step = h.assist ? 72 : bells ? 58 : 75 + round(roll(h) * 48)
    const want = p.x + step * dir
    const x = clamp(round(want), margin, edge)
    // The bells answer each other until the unison call. Midas closes the
    // bottom on the last press and once mid-combination in longer sets.
    let raised = bells
      ? together
        ? beat === 2
        : pair && p.id
          ? !jump
          : jump
      : !loom && later && (beat === beats(h) - 1 || (beat === 1 && beats(h) >= 4))
    let low = bells && !raised
    // Pin a deck rider above a fresh cut. Air riders can drop or
    // fire upward. Crew openings keep their paired vertical spacing.
    if (!h.duo && read?.height && !bells) {
      raised = read.height > 0
      low = read.height < 0
    }
    return {
      pilot: p.id,
      x,
      half,
      slope: raised ? slope * 0.38 : slope,
      top: low ? 165 : 30,
      bottom: raised ? 185 : 244,
    }
  })
  if (pair && slots[1].x - slots[0].x < width) {
    const mid = clamp(round((slots[0].x + slots[1].x) / 2), margin + width / 2, edge - width / 2)
    slots[0].x = mid - width / 2
    slots[1].x = mid + width / 2
  }
  return slots
}

export function openBeat(g, e, h, crew, a, index = 0) {
  if (index === 0 || (index === 1 && h.phrase?.signature)) {
    h.slant = roll(h) < 0.5 ? 1 : -1
    h.high = roll(h) < 0.5
    h.unison = h.round === 3 || h.encore
  }
  const id = e.guardian
  const read = answer(h, crew, index, roll)
  h.lastRead = read?.reason
  const slots = plan(h, id, crew, index, read)
  const number = index + 1
  // Teach the heavy warning at the end of the first moving sequence.
  const close = number === beats(h)
  const accent = index === 2 && (h.round === 3 || (h.duo && id !== 'loom'))
  const heavy =
    (close && (h.round >= 2 || (h.duo && h.round === 1))) ||
    (h.round >= 2 && !h.encore && (index === 0 || accent))
  h.phrase = {
    slots,
    read,
    index,
    number,
    total: beats(h),
    heavy,
    shared: !!h.assist || crew.length === 1,
    key: h.round * 10 + number,
  }

  h.zones = []
  h.wind = h.age = h.progress = h.struck = 0
  h.counter = h.live = false
  h.duration = id === 'mint' ? 0.26 : id === 'bells' ? 0.18 : 0.2
  e.mark = e.wind = 0
  e.mode = 'wind'
  sweep(g, h, id, crew)
  h.hint = instruction(id, slots, index) + (h.phrase.heavy ? ' / 2 HP' : '')
  a.sound(g, 'warning', e.x)
}

// Pick a path when the warning appears. Both endpoints fit on the car,
// and the two openings cannot cross even during a reversal. If the crew
// starts far apart, bring them in; otherwise peel toward opposite walls.
function sweep(g, h, id, crew) {
  const { slots, index, heavy, read } = h.phrase
  const [first, second] = slots
  const late = h.round >= 2
  const intro = h.round === 0 || (!h.duo && h.round === 1 && !index)
  const bell = id === 'bells'
  const reach = bell ? 115 : id === 'loom' ? 122 : 124
  const raised = slots.some((s) => s.bottom < 244)
  // A short sweep and a delayed launch are mutually exclusive. Show
  // the pause on the clock and keep the whole jump under 0.7s.
  const short = !!read?.intercept && roll(h) < 0.48
  h.phrase.short = short
  const pause = read?.intercept && !short && roll(h) < (bell ? 0.54 : 0.4)
  const rest = pause ? (raised ? 0.22 : { loom: 0.27, bells: 0.35, mint: 0.31 }[id]) : 0
  h.phrase.rest = rest
  let travel = late ? reach : reach - 24
  if (short) travel = 64
  else if (rest && raised) travel = 91
  else if (read && !h.duo)
    travel = (id === 'loom' && raised ? 103 : reach) - Math.floor(roll(h) * 21)
  let returning =
    late &&
    !raised &&
    (id === 'mint' ? !index || index === 2 : index === 1 || (heavy && roll(h) > 0.5))
  if (read && !h.duo && !raised) {
    // Pursue pilots who back off, then reverse on habitual leaders.
    if (read.turn) returning = true
    else if (read.reason === 'trail') returning = false
    else returning = roll(h) < (id === 'mint' ? 0.74 : 0.44)
  }
  const gap = first.half * 2 + 14
  const bound = id === 'loom' ? 76 : first.half + 8
  // Maximize the shorter of the two runs. Never swap a pilot's color.
  let best = -Infinity
  for (const l of [-1, 1])
    for (const r of [-1, 1]) {
      const room = (s, d) => (d === 1 ? 512 - s.x : s.x) - bound
      let dist = min(travel, room(first, l))
      if (second) {
        dist = min(dist, room(second, r))
        if (l > r) dist = min(dist, (second.x - first.x - gap) / 2)
      }
      const d = second && read?.pilot === second.pilot ? r : l
      const prefer = read && d === -read.dir && ['drift', 'wall'].includes(read.reason)
      const score = dist + (l !== r ? 3 : 0) + roll(h) * 5 + (prefer && dist >= travel - 8 ? 20 : 0)
      if (score <= best) continue
      best = score
      first.slide = l * max(0, dist)
      if (second) second.slide = r * max(0, dist)
    }
  if (read && id === 'loom') {
    const target = slots.find((s) => s.pilot === read.pilot)
    const tilt = (read.reason === 'trail' ? 1 : -1) * sign(target.slide)
    for (const s of slots) s.slope = abs(s.slope) * tilt
  }
  // Allow a reaction, braking, and an ordinary ground run. Starting
  // momentum matters most when both pilots come out of a kick together.
  h.delay = h.round < 2 ? 1.25 : 1.03
  for (const p of crew) {
    const slot = slots.find((s) => s.pilot === p.id)
    const speed = abs(p.vx)
    const braking = speed / (p.ground ? 1512 : 720)
    const stop = clamp(p.x + p.vx * (0.16 + braking * 0.5), g.left, g.right)
    const target = slot.x + slot.slope * 74
    const travel = max(0, abs(target - stop) - slot.half * 0.6)
    h.delay = max(h.delay, 0.39 + travel / 170 + braking)
    if (slot.bottom < 244) {
      const distance = slot.x - p.x
      if (!h.duo && (!p.ground || abs(distance) > 86)) h.delay = max(h.delay, 1.46)
      else if (distance * slot.slide < 0 && abs(distance) > 86) h.delay = max(h.delay, 1.36)
    }
    if (p.y < 103 && slot.top > 30) h.delay = max(h.delay, 1.36)
  }
  // Keep the calculated braking allowance. Teach one motion at a time:
  // jump through a stationary opening or follow a short slide, never both.
  // Neither opening is crossed by bolts or a sudden return sweep.
  if (h.assist) {
    h.delay = max(1.6, h.delay + 0.35)
    h.phrase.heavy = h.phrase.short = false
    h.phrase.rest = 0
    const stationary = !late || raised || slots.some((s) => s.top > 30)
    for (const s of slots) {
      s.start = s.x
      s.returning = false
      s.slide = stationary ? 0 : clamp(s.slide, -52, 52)
    }
    if (first.slide) h.duration = 0.48
    return
  }
  // The low unison bell on the way back is an accented note. Keep
  // the diagonal loom returns at their usual cost.
  if (bell && returning && h.duo) h.phrase.heavy = true
  if (h.phrase.heavy) h.delay = max(h.delay, 1.24)
  if (h.normal) h.delay += 0.2
  for (const s of slots) {
    s.start = s.x
    if (intro) s.slide = 0
    s.returning = returning
    if (!intro) {
      const side = sign(s.slide) || 1
      const aim =
        s.slope * side < 0 && returning
          ? 53 + roll(h) * 7
          : read?.reason === 'lead'
            ? 49 + roll(h) * 5
            : read?.reason === 'trail'
              ? 36 + roll(h) * 5
              : 36 + roll(h) * 18
      const range = !h.duo && s.bottom < 244 ? min(44, aim) : aim
      s.boltX = clamp(s.x + side * round(min(abs(s.slide), range)), 18, 494)
      s.boltTime = max(0.6, h.delay - (s.bottom === 185 ? 0.17 : bell ? 0.54 : 0.51))
      s.bolts = !h.normal && (late || h.duo) ? 2 : 1
      if (read?.intercept && !h.duo) {
        // One marked shot crosses the pilot's old line. Commit to the
        // point AND the time before the warning. Never chase a dodge.
        const y = s.bottom === 244 ? 234 : id === 'loom' ? 139 : 155
        const flight = (y - 32) / 248
        const t = 0.13 + roll(h) * 0.11
        s.boltTime = max(0.6, h.delay - flight + t)
        const meet = s.boltTime + flight - h.delay
        const offset = max(0, meet - rest) * (short ? 115 : 210) + read.line
        s.boltX = clamp(round(s.x + s.slope * (y - 160) + side * offset), 18, 494)
        s.boltY = y
        s.bolts = 1
      }
      s.fired = 0
    }
  }
  if (!intro) {
    // Allow time to brake when a sloping lane turns back over a pilot.
    const speed = short
      ? 115
      : id === 'loom' && returning && (h.duo || read)
        ? 206
        : late
          ? h.duo
            ? 219
            : 210
          : h.duo
            ? 193
            : 178
    h.duration = rest + max(0.4, abs(first.slide) / speed) * (returning ? 2 : 1)
  }
}

export function warnBeat(g, h, a) {
  for (const s of h.phrase.slots) {
    if (s.bolts && s.fired < s.bolts && h.age >= s.boltTime + 0.14 * s.fired) {
      const i = g.enemy.length
      a.shot(g, s.boltX, 32, Math.PI / 2, 248, 6)
      const shot = g.enemy[i]
      if (shot) shot.beat = h.phrase.key
      s.fired++
      a.sound(g, 'ratchet', s.boltX)
    }
  }
}

export function direction(s, p) {
  if (s.signature) return specialCall(s, p)
  const dx = s.x + s.slope * (p.y - 160) - p.x
  if (abs(dx) > s.half) return dx > 0 ? 'GO RIGHT' : 'GO LEFT'
  if (p.y < s.top) return 'DROP'
  if (p.y > s.bottom) return 'JUMP'
  return 'CLEAR'
}

// When a pilot falls (or revives) mid-warning keep all displayed cover
// valid. Resolve everyone against the same pre-impact state.
export function opening(g, p, slots = g.guardian.phrase.slots) {
  if (g.guardian.phrase.signature) return g.guardian.phrase
  const own = slots.find((s) => s.pilot === p.id)
  if (!g.guardian.phrase.shared && slots.length > 1 && g.players.every((q) => q.hp > 0)) return own
  const cost = (s) =>
    max(0, abs(p.x - s.x - s.slope * (p.y - 160)) - s.half) + max(0, p.y - s.bottom, s.top - p.y)
  return slots.length === 1 || cost(slots[0]) <= cost(slots[1]) ? slots[0] : slots[1]
}
export function strikeBeat(g, h, crew, a) {
  const phase = slideProgress(h)
  if (h.phrase.rest && !h.phrase.released && phase > 0) {
    h.phrase.released = true
    a.sound(g, 'ratchet', h.phrase.slots[0].x)
  }
  for (const s of h.phrase.slots) {
    const u = s.returning ? 1 - abs(2 * phase - 1) : phase
    s.x = s.start + u * s.slide
  }
  const victims = []
  for (const p of crew) {
    const mask = 1 << p.id
    if (h.struck & mask || p.inv || p.dash > 0) continue
    const s = opening(g, p)
    if (direction(s, p) !== 'CLEAR') victims.push([p, s])
  }
  for (const [p, s] of victims) {
    h.struck |= 1 << p.id
    a.hurt(g, p, 2 * p.x - s.x, h.phrase.heavy ? 2 : 1)
  }
}
