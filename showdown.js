import { setRush, rushTick } from './rush.js'
import { rivalAct } from './rival-act.js'
// A mid-fight exchange. Pressure comes from the boss alone here. One
// geometry drives both the collision test and the painted warning.
import { clamp, mint, gold } from './ink.js'
import { decide, intel, signal } from './instinct.js'
import { midbosses } from './catalog.js'
import { lateStop } from './boss-pressure.js'

const { min, max, abs, round, ceil, sin, PI } = Math
const names = {
  baron: ['CARPET RUN', 'STRAFE'],
  twins: ['DOUBLE CROSS', 'SPLIT SAW'],
  marshal: ['RICOCHET', 'HIGH NOON'],
  kraken: ['HARPOON WALL', 'HIGH TIDE'],
  queen: ['COMB SHIFT', 'ROYAL SWARM'],
  oracle: ['STAR CHART', 'ECLIPSE'],
  digger: ['FAULT LINE', 'QUAKE'],
}
export const inBand = (s, p) =>
  s.bands.some((b) => p[s.axis] > b.lo && p[s.axis] < b.hi) || !!(s.cross && inBand(s.cross, p))
// The meter, cue and trigger all use the same window on the fixed clock.
export const chimeWindow = (s) => (s.easyTier ? 0.55 : s.normal ? 0.45 : 0.35)
const alive = (g) => g.players.filter((p) => p.hp > 0)
const foes = (g) => g.foes.filter((e) => e.boss && e.hp > 0)
const spend = (e, n, p) => {
  const take = min(n, e.hp - (e.stored || 0))
  if (take <= 0) return
  e.stored = (e.stored || 0) + take
  e.credit = p.id
}
// Damage keeps its original value including weak spots, burns and overkill
// through the phase boundary. Stripes are the part already paid by attacks.
export function bank(g, e, n, p) {
  if (g.showDone || !midbosses.includes(e.kind) || g.job !== e.kind) return n
  if (g.show || e.stored) {
    spend(e, n, p)
    return 0
  }
  // Let either wheel die outright. The surviving brother owns the response.
  if (e.kind === 'twins' && foes(g).length > 1) return n
  const line = ceil(e.max * 0.45)
  if (e.hp - n > line) return n
  const paid = max(0, e.hp - line)
  spend(e, min(n - paid, e.hp - paid), p)
  return paid
}
function lanes(holes) {
  const bands = []
  let x = 0
  for (const [a, b] of holes) {
    if (a > x) bands.push({ lo: x, hi: a })
    x = b
  }
  if (x < 512) bands.push({ lo: x, hi: 512 })
  return bands
}
// Three or four openings repeat across the roof. Clip narrow fragments
// at the edge instead of asking a pilot to balance on one pixel.
function rows(center, pitch, width) {
  const holes = []
  for (let i = -6; i <= 6; i++) {
    const x = round(center + i * pitch)
    const a = max(0, x - width),
      b = min(512, x + width)
    if (b - a >= 43) holes.push([a, b])
  }
  // An edge fragment that was too narrow to stand in must never leave
  // a pilot at the wall more than a short run from the next opening.
  if (holes[0][0] > 93) holes.unshift([0, 57])
  if (holes.at(-1)[1] < 419) holes.push([455, 512])
  return holes
}
function track(g, p) {
  const t = intel(g, p)
  return clamp(p.x + (t?.slip ? 50 * t.slip : clamp((t?.dx || 0) * 0.66, -43, 43)), 24, 488)
}
// The first solo rival opens with an ordinary chime. Lead the run once,
// when each gate lights up. Nothing follows the pilot after that.
const gateSpan = 101 / 60
const slideSpan = 2.7
const floorTime = 0.22
const lowBand = () => ({ axis: 'y', bands: [{ lo: 182, hi: 244 }] })
// The opening travels on a fixed rail. Both the live hit test and the
// painted brackets consume the same pair of edges on every frame.
function slideGate(k) {
  const { from, to } = k.slide
  const distance = min(1, k.age / (k.lead + k.duration))
  const x = round(from + (to - from) * distance)
  k.holes[0][0] = k.bands[0].hi = x - 42
  k.holes[0][1] = k.bands[1].lo = x + 42
}
function gateCount(s) {
  if (!s.soloOpener || !s.index) return 0
  // One stationary opening and one crossing before the longer sets.
  return s.index === 1 ? 2 : 4
}
// Read the pilot's completed movement, then commit one visible pattern.
// Gate rolls live on the exchange, away from the route and reward streams.
function gate(g, s, p, beat) {
  const last = s.gate
  const roll = decide(g, s, 'gate')
  const t = intel(g, p)
  const drift = clamp(t?.dx || 0, -64, 64)
  const side = Math.sign(drift) || (p.x < 256 ? 1 : -1)
  const k = {
    kind: s.kind, index: s.index, dir: beat % 2 ? -s.dir : s.dir,
    axis: 'x', beat, cross: lowBand(),
    age: 0, lead: 1.2, duration: floorTime, live: false, hit: false,
  }
  if (s.slides.includes(beat)) {
    // Always travel into the arena at a wall. The first crossing lets
    // the pilot learn to follow on foot before adding one low stripe.
    const dir = p.x < 224 ? 1 : p.x > 288 ? -1 : roll < 0.5 ? side : -side
    // Shorten the trip near either wall, where the whole opening has
    // to start in front of the pilot. Never outrun a stock walk.
    const span = min(199 + min(p.x, 512 - p.x), 252 + round(roll * 26))
    const from = clamp(round(p.x - dir * 58), dir > 0 ? 48 : 48 + span, dir > 0 ? 464 - span : 464)
    k.slide = { from, to: from + dir * span }
    k.center = k.slide.to
    k.first = beat ? last.first : k.center
    k.faultDir = dir
    if (s.index === 1) k.cross = null
    k.duration = 1.26
    k.holes = [[0, 0]]
    k.bands = [{ lo: 0, hi: 0 }, { lo: 0, hi: 512 }]
    slideGate(k)
    return k
  }
  const pitch = { queen: 184, oracle: 198, kraken: 196, digger: 208 }[s.kind] || 190
  const radius = s.kind === 'oracle' ? 42 : s.kind === 'queen' ? 38 : 39
  // Lead a run or close directly on a pilot who stopped. Each rival
  // has a second choice after the player commits to a lane.
  const x = clamp(p.x + drift * (roll < 0.4 ? 0.28 : 0.85), 10, 502)
  let center = x + pitch / 2
  if (beat) {
    if (s.kind === 'queen') {
      // Alternate the comb, or bank into the adjacent cell.
      center = last.center + pitch / 2 + (roll < 0.5 ? 0 : side * 31)
    } else if (s.kind === 'digger') {
      // Drill along a fault, then either continue or reverse it.
      const sign = (last.faultDir || side) * (roll < 0.55 ? -1 : 1)
      k.faultDir = sign
      center = last.center + sign * (roll < 0.5 ? 74 : 112)
    } else if (s.kind === 'oracle') {
      if (beat === 2 && roll < 0.65) center = last.first
      else center += side * (roll < 0.5 ? 27 : -27)
    } else if (s.kind === 'kraken') {
      center += side * (roll < 0.45 ? -28 : 22)
    }
  }
  k.first = beat ? last.first : center
  k.center = center
  k.holes = rows(center, pitch, radius)
  k.bands = lanes(k.holes)
  return k
}
function stepGates(g, s, p, a) {
  const k = s.gate
  k.age += a.dt
  if (k.slide) {
    slideGate(k)
    // The floor always clears in one jump, even on a long crossing.
    if (k.age >= k.lead + floorTime) k.cross = null
  }
  if (k.age < k.lead) return
  if (k.age < k.lead + k.duration) {
    if (!k.live) {
      k.live = true
      a.sound(g, 'press')
    }
    if (!k.hit && inBand(k, p)) {
      k.hit = true
      a.hurt(g, p, 256, 1)
    }
    return
  }
  k.live = false
  if (k.age + 1e-6 < (k.slide ? slideSpan : gateSpan)) return
  s.gateElapsed += k.slide ? slideSpan : gateSpan
  s.gate = k.beat + 1 < gateCount(s) ? gate(g, s, p, k.beat + 1) : null
  // Only aim when the gate leaves the screen and the line appears.
  if (!s.gate && !s.rush) fireLines(g, s, [p])
  a.sound(g, 'warning', p.x)
}
function vertical(g, s, p, roll) {
  const x = track(g, p),
    i = s.index
  const w = s.easyTier ? max(39, s.width + 10) : s.width + (s.normal ? 6 : 0)
  const aim = x + s.dir * 82
  switch (s.kind) {
    case 'baron': // Bombs fall along the projected run. The next pass shifts.
      return rows(s.lastX != null && s.previous === 'x' ? s.lastX + s.sign * 73 : aim, 173, w)
    case 'twins': {
      // Stack up and the wheels close the center. Split and they converge.
      const pair = alive(g)
      const split = pair.length > 1 && abs(pair[0].x - pair[1].x) > 143
      const gap = split ? 86 : 155
      const middle = split || i % 2 === 1
      s.name = middle ? 'CLOSE IN' : 'FORK SAW'
      return middle ? rows(256 + (roll - 0.5) * 52, 176, w) : rows(256 - gap / 2, gap, w + 2)
    }
    case 'marshal':
      return rows(aim, 179, w)
    case 'kraken':
      return rows(x - 74, 158, w + 1)
    case 'queen': {
      // Adjacent cells take turns opening. Staying in the last cell is risky.
      const center = s.lastX != null ? s.lastX + s.sign * 67 : x + 66
      return rows(center, 137, w - 3)
    }
    case 'oracle': {
      // On the return, the safe pockets point back along the constellation.
      if (s.chart && i >= 3) {
        s.name = 'RETRACE'
        return s.chart.map(([a, b]) => [a, b])
      }
      const holes = rows(aim, 167, w)
      if (!s.chart) s.chart = holes
      return holes
    }
    case 'digger': {
      s.dir = i % 2 ? 1 : -1
      s.name = s.dir > 0 ? 'CAVE IN' : 'UPTHRUST'
      const at = s.lastX != null ? s.lastX + 86 : aim
      return rows(at, 177, w + 2)
    }
  }
}
// Each rack is a per-pilot budget for one rival, ordered by stop.
export const rivalPlates = { 10: [3, 4], 24: [3, 6, 7] }

// A normal full jump clears a low band. Dropping through platforms or
// releasing fire clears the upper band. No recoil upgrade is required.
function plan(g, s, a) {
  const e = foes(g)[0],
    crew = alive(g)
  if (!e || !crew.length) return
  // Rally is scheduled by the encounter. A hit, missed counter or
  // downed partner cannot delay it or reduce the number of strikes.
  if (s.team && s.index === 2) {
    // The whole crew picked this before departure. Load the racks once
    // per rival, even when a seat is down. Revives never refill a rack.
    if (g.rivalArmor) {
      const rack = rivalPlates[g.totalLegs === 10 ? 10 : 24]
      s.plateMax = rack[s.intro ? 0 : s.last ? 2 : 1]
      s.plates = [s.plateMax, s.plateMax]
    }
    s.rally = true
    s.early = false
    a.sound(g, 'whistle')
  }
  // A partner's play can grant cover. It never selects a harder attack.
  if (s.rally) {
    s.hot = true
    s.intense = true
    s.width = s.intro ? 32 : 25
  }
  const p = crew[s.index % crew.length],
    r = intel(g, p)
  const roll = decide(g, e, 'show')
  const i = s.index
  s.previous = s.axis
  let y = false
  switch (s.kind) {
    case 'baron':
      y = i % 3 === 1 || (i === 2 && r?.air > 0.47)
      break
    case 'twins':
      y = i % 3 === 2
      break
    case 'marshal':
      y = i % 3 === 0 || i === 1
      break
    case 'kraken':
      y = i % 3 === 0
      break
    case 'queen':
      y = i % 4 === 3
      break
    case 'oracle':
      y = i === 1 || (i === 2 && roll < 0.5)
      break
    case 'digger':
      y = i % 4 === 2
      break
  }
  s.axis = y ? 'y' : 'x'
  s.name = names[s.kind][+y]
  s.dir = (i % 2 === 0 ? 1 : -1) * s.sign
  s.cross = null
  if (!y) {
    if (s.kind === 'baron') s.dir = 1
    if (s.kind === 'kraken') s.dir = -1
    s.holes = vertical(g, s, p, roll)
    s.bands = lanes(s.holes)
    s.lastX = s.holes[0].reduce((a, b) => a + b) / 2
    s.hint = 'MOVE BETWEEN THE STRIPES'
    // The broadside and the columns are one attack, with one lock,
    // one countdown and one possible hit. No layered damage.
    if (s.soloOpener && i > 0) {
      s.cross = lowBand()
      s.hint = 'FIND A GAP AND JUMP'
    } else if (i > (s.easyTier ? 1 : 0) && (!s.early || crew.length === 2 || i === s.count - 1)) {
      const key = {
        baron: i % 3 === 2,
        twins: i % 3 === 1,
        marshal: true,
        kraken: i % 3 === 2,
        queen: i % 2 === 0,
        oracle: !!(i % 2),
        digger: i % 2 === 1,
      }[s.kind]
      if (key || (!s.early && (s.countered || s.intense || i % 2 === 1))) {
        const low =
          s.kind === 'kraken' || (s.kind === 'digger' ? s.dir === -1 : p.y > 171 || r?.deck > 0.55)
        s.cross = { axis: 'y', bands: low ? [{ lo: 182, hi: 244 }] : [{ lo: 30, hi: 187 }] }
        s.hint = low ? 'FIND A GAP AND JUMP' : 'DROP INTO A GAP'
      }
    }
  } else {
    let low = p.y > 178 || r?.deck > 0.59
    if (s.kind === 'kraken' || s.kind === 'digger') low = true
    else if (s.previous === 'y' && roll < 0.73) low = !s.low
    else if (roll < 0.2) low = !low
    s.low = low
    s.bands = low ? [{ lo: 182, hi: 244 }] : [{ lo: 30, hi: 187 }]
    s.holes = low ? [[30, 182]] : [[187, 244]]
    s.hint = low ? 'JUMP OVER THE RED BAND' : 'DROP BELOW THE RED BAND'
  }
  s.age = 0
  if (gateCount(s)) {
    // Deal one of each for the introduction, then two of each.
    // All six orders are possible on the longer exchanges.
    const order = i === 1 ? [[0], [1]] : [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
    s.slides = order[Math.floor(decide(g, s, 'walk') * order.length)]
    s.gateElapsed = 0
    s.gate = gate(g, s, p, 0)
  }
  s.live = false
  s.hit = 0
  s.flags = 0
  s.chimed = false
  s.missed = false
  // Shared by all guns aimed during this warning, including re-aims.
  // A new stripe resets each pilot's protection independently.
  s.lost = [0, 0]
  s.parried = 0
  s.split = crew.length === 2 && s.axis === 'x' && !s.cross
  s.duration = y ? 0.18 : 0.19
  const base = s.cross ? 1.59 : y ? 1.4 : 1.21
  const speed = crew.reduce((v, q) => max(v, abs(q.vx)), 0)
  s.lead =
    base + (i ? 0 : 0.24) + (s.early ? 0.12 : 0) + (y ? 0 : clamp((speed - 200) / 600, 0, 0.51))
  if (s.easyTier) s.lead += 0.36
  else if (s.normal) s.lead += 0.18
  const teaching = (s.easy || s.intro) && i === 0
  s.force = teaching ? 1 : 2
  s.rearmed = false
  s.locks = 0
  s.volley = 0
  s.rounds = 0
  setRush(g, s, crew, roll)
  if (!s.rush) fireLines(g, s, crew)
  slant(g, s, crew)
  // A lowered roof and the columns close together. The crossing stripe
  // belongs to the later flash. Both impacts are locked at first warning.
  s.press = null
  if (s.hot && s.axis === 'x') {
    let at
    if (s.rush) {
      const [first, back] = s.rush.waves
      at = (first.start + first.span + back.start) / 2
    } else {
      // Help gives a full gun warning after the press.
      at = s.easyTier ? 1.58 : s.normal ? 1.48 : 1.38
      const delay = s.easyTier || s.normal ? at : 1.32
      s.fireAt += delay
      s.lead += delay
    }
    s.press = { at, done: false, warned: false, force: s.intro ? 1 : 2 }
    // Keep the first Express press open overhead. On a Main Line
    // sweep the roof stops higher up so a pilot can finish the jump.
    if (g.totalLegs === 24 || !s.intro) s.press.cut = g.totalLegs === 24 && s.rush ? 125 : 145
  }
  // Teach the press with full-duration plus shields at the first stop.
  // Later, give a grace period on the re-aim. A third aim never restarts it.
  s.foldAt =
    !s.easyTier && s.hot && !s.intro && s.axis === 'x' && s.wide
      ? s.fireAt + (s.rounds - 1) * s.cadence + 0.48
      : null
  if (deckOnly(s)) {
    // Both players can catch a low shield even if an earlier hit cost
    // them the team counter. Parrying never replaces either chime here.
    s.cover = s.bothSafe ? 3 : 0
    s.wide = 0
    s.foldAt = null
    a.sound(g, 'cutout')
  }
  s.goals = foes(g).map((b) => {
    const right = (s.dir === 1) !== !!b.id
    const X = right ? 390 : 122
    const Y = {
      marshal: 212,
      digger: 201,
      kraken: 136,
      baron: 76,
      twins: b.id ? 174 : 95,
      queen: 95,
      oracle: 108,
    }[s.kind]
    return { id: b.uid, x: b.x, y: b.y, X: s.kind === 'oracle' ? (i % 2 ? 256 : X) : X, Y }
  })
  signal(g, e, s.name)
  a.sound(g, i ? 'warning' : 'whistle', p.x)
}
function start(g, a, act) {
  const enemies = foes(g)
  const e = enemies[0]
  const early = !lateStop(g)
  const easy = early && g.players.length === 1
  const soloOpener = easy && g.level === (g.totalLegs === 10 ? 4 : 6)
  const pair = alive(g).length === 2
  const last = g.totalLegs === 24 && g.level >= 18
  const team = g.players.length === 2
  // An early rematch can arrive before the first scheduled stop.
  const first = early && team && g.level <= (g.totalLegs === 10 ? 4 : 6)
  const count = (team ? 6 : early ? 4 : 5) + (last ? 1 : 0)
  g.show = {
    kind: g.job,
    ...(g.difficulty === 0 && { easyTier: true }),
    ...(g.difficulty === 1 && { normal: true }),
    age: 0,
    index: 0,
    early,
    easy,
    soloOpener,
    intro: first,
    express: g.totalLegs === 10,
    rally: false,
    intense: last,
    team,
    cover: 0,
    wide: 0,
    hot: false,
    count,
    last,
    sign: decide(g, e, 'side') < 0.5 ? 1 : -1,
    width: easy ? 42 : early ? 36 : pair ? 25 : 29,
    returned: 0,
    need: team ? 4 : last || soloOpener ? 3 : 2,
  }
  if (!act && soloOpener) g.show.sweepAt = decide(g, g.show, 'sweep') < 0.5 ? 1 : 2
  // Recall support and clear old tells before the boss claims the track.
  g.enemy = []
  g.raidEvent = null
  g.fx = g.fx.filter((f) => f.type !== 'warn')
  g.blasts = g.blasts.filter((b) => b.p)
  g.foes = g.foes.filter((f) => f.boss)
  for (const b of enemies) {
    Object.assign(b, {
      mode: 'show',
      wind: 0,
      loop: null,
      coin: null,
      drawFrom: null,
      hives: [],
      charts: [],
      bombs: [],
      lanes: [],
      jet: null,
      field: null,
      forks: [],
      opener: false,
      clockFirst: false,
      intercept: false,
    })
    b.mark = 1
  }
  if (act) act.start(g, g.show, e, a)
  else plan(g, g.show, a)
}
function end(g, s, a, kill) {
  g.show = null
  g.showDone = true
  if (s.intro && s.rally && g.level === (g.totalLegs === 10 ? 4 : 6))
    g.rally = s.returned >= s.need ? 'break' : 'clear'
  g.raidAt = g.clock + 1.25
  g.scout.alert = null
  const targets = foes(g)
  for (const b of targets) {
    const left = max(0, b.hp - (b.stored || 0))
    b.stored = 0
    b.wind = 0
    b.open = 1
    b.mode = 'idle'
    b.cd = 0.77
    b.duration = b.span = 0.77
    b.vx = b.vy = 0
    b.turn = b === targets[0]
    b.callIn = 1.7
    b.phase = 1
    b.mark = 1.4
    b.hp = left
    if (!left) kill(g, b, g.players[b.credit ?? 0], 'show')
    else a.burst(g, b.x, b.y, gold, 14)
  }
  a.sound(g, 'slam')
}
function drive(g, s, a) {
  const intro = (gateCount(s) / 2) * (gateSpan + slideSpan)
  const age = s.gate ? s.gateElapsed + s.gate.age : intro + s.age
  for (const e of foes(g)) {
    const goal = s.goals.find((b) => b.id === e.uid)
    const t = min(1, age / ((intro + s.lead) * 0.77))
    const q = t * t * (3 - 2 * t)
    const x = e.x,
      y = e.y
    e.x = goal.x + (goal.X - goal.x) * q
    const arch = s.kind === 'marshal' ? 84 : s.kind === 'digger' ? 42 : 24
    e.y = clamp(goal.y + (goal.Y - goal.y) * q - arch * sin(PI * t), 48, 224)
    e.vx = (e.x - x) / a.dt
    e.vy = (e.y - y) / a.dt
    e.face = e.x > 256 ? -1 : 1
    e.angle = e.face === 1 ? 0 : PI
    e.wind = min(1, age / (intro + s.lead))
    e.time = (e.time || 0) + a.dt
  }
}
// Clean taps and parries pass cover to the other seat.
const partnerBits = (mask) => ((mask & 1) << 1) | ((mask & 2) >> 1)

export const inColumn = (s, p) => s.axis === 'x' && s.bands.some((b) => p.x > b.lo && p.x < b.hi)
export const inPress = (s, p) => inColumn(s, p) || (s.press?.cut != null && p.y < s.press.cut)

// The wire marks the top edge of cover. Recoil can still carry a pilot
// anywhere above it. One rule drives the damage check and both shield icons.
export const deckEdge = 213
export const railHeight = 156
// First rivals introduce piercing re-aims near the end of the exchange.
// The first orange warning is on strike four on both routes.
export const liveReturn = (s) =>
  !!(s?.hot && (!s.intro || s.index >= 3))
export const piercing = (s) => liveReturn(s) && s.rearmed
export function wire(s) {
  if (deckOnly(s)) return deckEdge - 1
  if (s.intro && !liveReturn(s)) return 54
  return s.hot && (s.intro || s.express) ? 103 : railHeight - 1
}
export const deckOnly = (s, index = s.index) =>
  !!(s.team && !s.intro && index >= s.count - (s.last ? 3 : s.express ? 1 : 2))

export function wideCover(s, p) {
  return !!(
    s.wide & (1 << p.id) &&
    (s.intro || !s.lost[p.id]) &&
    (!s.rearmed || s.foldAt == null || s.age < s.foldAt)
  )
}

export function hasShield(s, p) {
  if (!s?.team || s.act || s.chimed) return false
  if (!s.hot && !s.intro) return true
  return !!(s.cover & (1 << p.id))
}

export function inCover(s, p) {
  if (!hasShield(s, p)) return false
  if (!s.hot && !s.intro) return p.y >= railHeight
  if (deckOnly(s)) return p.y >= deckEdge && !inColumn(s, p)
  if (s.hot && p.y <= wire(s) && !(s.intro && wideCover(s, p))) return false
  return !s.index || wideCover(s, p) || !inColumn(s, p)
}

// The lead-ins are safe below the wire at later stops. During Max,
// ordinary cover limits repeats. A press and the final flash have
// separate hit tests and always use their own marked area.
export function rallyDamage(s, p, force, source = 'gold') {
  if (!s.team || s.chimed) return force
  const guarded = inCover(s, p)
  const lost = s.lost[p.id]
  if (s.intro) {
    // A joint parry at the opening stop protects both pilots from the
    // orange return. Sweeps, presses and the flash still need a dodge.
    if (source === 'return' && s.parried === 3) return 0
    if (!guarded || source === 'press') return force
    if (liveReturn(s) && source === 'return') return s.express && lost >= 2 ? 0 : 1
    if (!s.hot || lost) return 0
    return s.express ? 1 : force
  }
  if (!s.hot) return p.y >= railHeight ? 0 : force
  // At later stops the shield catches the wave and repeated gold hits.
  // Every return pierces, even on the deck. Avoid it or use a spring.
  if (!guarded || source === 'press' || source === 'return') return force
  return source === 'wave' || lost ? 0 : force
}

// A rescue must not turn a solo answer into a two-pilot requirement after
// the chime. Record the seats that had the whole window to respond.
// Captured stripe encounters keep their original timing. New fights
// always go through the individual rival's rules, including practice.
export const stripeExchange = (g,a,kill) => exchange(g,a,kill,null)
export function exchange(g, a, kill, act = rivalAct) {
  if (!g.show) {
    if (g.showDone || !midbosses.includes(g.job) || g.clock < 1.7 || !alive(g).length) return
    const team = foes(g)
    if (!team.length || !team.some((e) => e.hp <= ceil(e.max * 0.45) || e.stored)) return
    start(g, a, act)
    return
  }
  const s = g.show
  if (s.act) {
    const e = foes(g)[0]
    if (e && alive(g).length && act.tick(g, s, e, a, spend)) end(g, s, a, kill)
    return
  }
  if (s.gate) {
    drive(g, s, a)
    if (g.players[0].hp) stepGates(g, s, g.players[0], a)
    return
  }
  s.age += a.dt
  drive(g, s, a)
  const crew = alive(g)
  if (!crew.length) return
  // Keep the ceiling response, which trades an existing lane for a high one.
  if (s.team && s.age >= 0.8 && (s.guns.length || s.rush) && crew.some((p) => p.y < 78))
    s.roof = true
  const press = s.press
  if (press && !press.done) {
    if (s.age >= press.at) {
      press.done = true
      a.sound(g, 'press')
      for (const p of crew) if (inPress(s, p)) a.hurt(g, p, 256, press.force, 'press')
    } else if (!press.warned && s.age >= press.at - 0.8) {
      press.warned = true
      a.sound(g, 'ratchet')
    }
  }
  rushTick(g, s, crew, a)
  fireTick(g, s, a)
  if (!s.chimed && s.age >= s.lead - chimeWindow(s)) {
    s.chimed = true
    s.chimeMask = crew.reduce((mask, p) => mask | (1 << p.id), 0)
    a.sound(g, 'select')
  }
  if (s.age < s.lead) return
  if (!s.live) {
    s.live = true
    a.impact(g, 2)
    a.sound(g, 'blast')
  }
  if (s.age < s.lead + s.duration) {
    for (const p of crew)
      if (inBand(s, p) && !(s.hit & (1 << p.id))) {
        s.hit |= 1 << p.id
        a.hurt(g, p, p.x < s.bands[0].hi ? 0 : 512, s.force)
      }
    return
  }
  const safe = s.flags & ~s.hit
  const participants = g.players.filter((p) => s.chimeMask & (1 << p.id))
  const clean = !s.missed && (safe & s.chimeMask) === s.chimeMask && !sharing(s, participants)
  if (s.team) {
    // A returning pilot can still earn cover. A deck shield always needs
    // two real taps and two clean dodges, even with one required answer.
    s.bothSafe = safe === 3 && crew.length === 2
    s.wide = partnerBits(s.parried)
    // Surviving the flash in a gap earns personal cover even on a
    // missed tap. A late revive cannot earn it for sitting out the flash.
    const dodged = s.chimeMask & ~s.hit
    s.cover = dodged | s.wide | (crew.length === 2 ? partnerBits(safe) : 0)
  }
  s.misses = clean ? 0 : (s.misses || 0) + 1
  s.countered = clean
  if (clean) {
    s.returned++
    for (const b of foes(g)) {
      spend(b, b.max * 0.055, participants[0])
      a.pop(g, b.x, b.y - 34, s.returned >= s.need ? 'BREAK!' : 'COUNTER', mint)
      a.burst(g, b.x, b.y, mint, 8)
    }
    a.sound(g, 'chain')
  }
  if (++s.index >= s.count || s.returned >= s.need) return end(g, s, a, kill)
  s.chimeMask = 0
  plan(g, s, a)
}

export function sharing(s, players) {
  return (
    s.split &&
    players.length === 2 &&
    s.holes.some(([lo, hi]) => players.every((p) => p.x >= lo && p.x <= hi))
  )
}
// Use the trigger edge, not the cooldown of an individual weapon. Even
// a reloading Rail spike can answer the bell. Holding fire cannot do it.
export function answer(g, p) {
  answerChime(g.show, p)
}
export function answerChime(s, p) {
  if (!s.chimed || inBand(s, p) || s.flags & (1 << p.id)) return
  s.flags |= 1 << p.id
}
// Side guns attack where a pilot finished the previous exchange. Their
// projectiles travel normally and can be parried. They expire before the
// last chime, so a marked pocket really is safe for the entire impact.
function fireLines(g, s, crew) {
  s.guns = []
  s.shot = false
  s.volley = 0
  if (s.rally) s.rounds = 3
  else s.rounds = s.early ? crew.length : s.intense ? 3 : 2
  if (s.index === 0 && (s.early || s.easyTier)) return
  // After a counter the side guns can cover the approach to a nearby
  // shelter. Leave room on either side for a sidestep. The shots are
  // gone before the shelter is needed and the crew can change lanes.
  const leadLane = !s.easyTier && (s.countered || s.intense) && s.axis === 'x'
  const vertical =
    leadLane ||
    (s.kind === 'digger' && (!s.soloOpener || s.index === 3)) ||
    s.kind === 'baron' ||
    ((s.kind === 'oracle' || s.kind === 'twins') && s.index % 2 === 0)
  const axis = vertical ? 'x' : 'y'
  for (const p of crew) {
    const from = track(g, p)
    const opening = leadLane
      ? s.holes.map(([l, r]) => (l + r) / 2).sort((a, b) => abs(a - from) - abs(b - from))[0]
      : null
    const k = leadLane ? opening : vertical ? clamp(p.x, 17, 495) : clamp(p.y, 43, 231)
    if (s.guns.some((b) => abs(b.at - k) < (vertical ? 80 : 59))) continue
    const dir = vertical ? (p.y > 135 ? 1 : -1) : p.x > 256 ? 1 : -1
    s.guns.push({ axis, dir, at: k })
  }
  if (s.easyTier) {
    // A single axis, one marked line per pilot at most. Even a shot
    // crossing the whole field clears before the longer mint window.
    s.rounds = s.hot || s.last || s.soloOpener ? 2 : 1
    s.fireAt = 1.05
    s.cadence = 0.28
    s.lead = max(s.lead, s.fireAt + (s.rounds - 1) * s.cadence + 1.85)
    return
  }
  // A second barrel covers a different height or a flank. Keep a full
  // jump-sized space between rows and leave a gap between columns.
  if (!s.early) {
    const q = s.guns[0]
    const mid = vertical ? 256 : 138
    const at = q.at + (q.at > mid ? -1 : 1) * (vertical ? 103 : 83)
    if (s.guns.every((b) => abs(b.at - at) > (vertical ? 72 : 64)))
      s.guns.push({ axis, at, dir: -q.dir })
  }
  const crossfire = !s.early || (crew.length > 1 && (s.countered || (s.intro && s.index === 1)))
  if (crossfire) {
    // Set the first two lanes from the pilots' previous positions.
    // The second battery turns through a quarter turn.
    s.guns.length = min(2, s.guns.length)
    for (const p of crew) {
      const k = vertical ? clamp(p.y, 43, 231) : clamp(p.x, 17, 495)
      if (s.guns.some((b) => b.axis !== axis && abs(b.at - k) < (vertical ? 64 : 75))) continue
      const dir = vertical ? (p.x > 256 ? 1 : -1) : p.y > 135 ? 1 : -1
      s.guns.push({ axis: vertical ? 'y' : 'x', dir, at: k })
    }
    for (const axis of ['x', 'y']) {
      const lane = s.guns.find((b) => b.axis === axis)
      if (lane) s.guns.push({ ...lane, dir: -lane.dir })
    }
  } else if (crew.length > 1) {
    for (const q of s.guns.slice()) s.guns.push({ ...q, dir: -q.dir })
  }
  // Normal introduces crossfire, with one fixed set of targets per chime.
  if (s.normal) {
    // A solo pilot sees one horizontal and one vertical line at most.
    if (!s.team)
      s.guns = s.guns.filter((gun, i, guns) => guns.findIndex(q => q.axis === gun.axis) === i)
    s.rounds = s.early ? 1 : 2
    s.fireAt = 0.93
    s.cadence = 0.26
    s.lead = max(s.lead, s.fireAt + (s.rounds - 1) * s.cadence + 1.68)
    return
  }
  s.fireAt = crossfire ? 0.81 : 0.74
  s.cadence = s.early ? 0.14 : 0.24
  s.lead = max(
    s.lead,
    s.fireAt + (s.rounds - 1) * s.cadence + (vertical && !crossfire ? 1.22 : 1.46),
  )
  // Every additional aim needs a full fuse plus time for its final
  // rounds to travel. Even the third volley clears before the chime.
  if (!s.early) s.lead = max(s.lead, s.hot ? (s.last ? 5.08 : 3.9) : 2.86)
}
function slant(g, s, crew) {
  // All shots in a volley lean together. The gap along one marked
  // diagonal remains clear along its full length.
  if (s.easyTier || s.normal || !s.guns.length || (s.early && s.easy)) return
  // Fire in pairs from the rail. An open band separates the muzzles.
  if (
    (!s.rush || (s.rearmed && s.rush.waves.length === 1 && (s.intense || crew.length > 1))) &&
    (!s.early || crew.length > 1)
  ) {
    const gate = s.kind === 'digger' || s.kind === 'twins' || s.kind === 'kraken'
    const row = crew.some((p) => p.y > 180) || gate ? 226 : 171
    const high = row === 226 ? 165 : 96
    const dir = s.locks === 1 ? -s.dir : s.dir
    const extras = s.guns.filter((q) => q.axis === 'x')
    s.guns = extras.concat([
      { axis: 'y', at: row, dir },
      { axis: 'y', at: high, dir: -dir },
    ])
    if (!s.rush && (!s.early || crew.length === 2)) {
      s.guns.push({ axis: 'y', at: row, dir: -dir })
      if (crew.length > 1 || s.intense) s.guns.push({ axis: 'y', at: high, dir })
      if (!s.early && (s.rearmed || s.intense)) {
        for (const q of s.guns)
          if (q.axis === 'y' && q.at === high) {
            // Trade one whole row for the ceiling. A lower corridor
            // opens even when both players were riding recoil.
            if (s.rally && (s.roof || crew.some((p) => p.y < 87)) && q.dir === dir) q.at = 44
            else {
              q.at = row === 226 ? 150 : 95
              q.slope = dir * (s.rearmed ? -0.13 : 0.13)
            }
          }
      }
    }
  }
  if (s.early && s.index < 2) return
  const direction = s.sign * (s.index % 3 === 0 ? -1 : 1) * (s.locks === 1 ? -1 : 1)
  const slope = (s.early ? 0.3 : s.intense ? 0.59 : 0.38) * direction
  const tracks = []
  const ys = s.guns.filter((q) => q.axis === 'y')
  for (const q of s.guns.filter((q) => q.axis === 'x')) {
    const p = crew.slice().sort((a, b) => abs(q.at - a.x) - abs(q.at - b.x))[0]
    const at = clamp(
      q.at - slope * (clamp(p.y, 48, 225) - 138),
      abs(slope) * 102 + 7,
      505 - abs(slope) * 102,
    )
    if (tracks.some((t) => abs(t.at - at) < 77 && t.dir === q.dir)) continue
    const same = tracks.find((t) => abs(t.at - at) < 77)
    tracks.push({ ...q, at: same?.at ?? at, slope })
  }
  if ((s.intense || (crew.length === 2 && !s.rally)) && !s.early) {
    for (const q of tracks.slice())
      for (const k of [-1, 1]) {
        const at = q.at + k * 82
        if (
          at < abs(slope) * 103 + 8 ||
          at > 504 - abs(slope) * 103 ||
          tracks.some((t) => abs(t.at - at) < 76)
        )
          continue
        if (new Set(tracks.map((t) => t.at)).size >= 4) break
        tracks.push({ ...q, at, dir: -q.dir })
      }
  }
  // Answer the wave from the opposite rail, at the SAME height.
  // A drop under the comet or a jump over the saw clears the row.
  // A wave parry leaves the marked bullets in play.
  if (s.rally && s.rush) {
    const w = s.rush.waves[s.rearmed ? 1 : 0]
    const at = w.low ? 228 : 106
    ys.push({ axis: 'y', at, dir: -w.from })
    if (s.rearmed || s.last) ys.push({ axis: 'y', at, dir: w.from })
  } else if (s.rush?.waves.length === 2 && s.rearmed && !s.rally) {
    const w = s.rush.waves[1]
    ys.push({ axis: 'y', at: w.low ? 228 : 110, dir: w.from })
  }
  // Sweep attacks keep their full jump arc. Gun batteries trade the high
  // barrel for a middle lane on the second of three aims, unless the
  // existing ceiling response already put a shot there.
  if (s.hot && !s.rush) {
    const dir = s.locks % 2 ? -s.dir : s.dir
    if ((!s.last || s.locks !== 1) && !ys.some((q) => q.at < 70))
      ys.push({ axis: 'y', at: 49, dir })
    if (!s.rearmed && !s.last) ys.push({ axis: 'y', at: 102, dir: -dir })
  }
  s.guns = [...ys, ...tracks]
}
// Only re-aim after firing the last shot. Existing shots never bend.
function reload(g, s, a) {
  const ceiling = !!s.rush,
    players = alive(g)
  const guns = []
  function target(axis, at, dir) {
    const v = axis === 'x'
    at = v ? clamp(at, 18, 494) : clamp(at, 45, 229)
    if (guns.some((b) => b.axis === axis && abs(b.at - at) < (v ? 73 : 62))) return
    guns.push({ axis, dir, at })
  }
  for (const p of players) {
    target('x', p.x, p.y > 132 ? -1 : 1)
    if (!ceiling) target('y', p.y, p.x > 256 ? -1 : 1)
  }
  if (!guns.length) return
  if (ceiling) {
    for (const q of guns.slice()) target('x', q.at + (q.at > 256 ? -88 : 88), -q.dir)
  }
  for (const axis of ceiling ? ['x'] : ['x', 'y']) {
    const gun = guns.find((b) => b.axis === axis)
    if (gun) guns.push({ ...gun, dir: -gun.dir })
  }
  s.guns = guns
  s.fireAt =
    ceiling && s.rush.waves.length === 2
      ? max(s.age + 0.75, s.rush.waves[1].start + 0.03)
      : s.age + 0.74
  s.cadence = ceiling ? 0.15 : 0.22
  s.rounds = !ceiling && s.intense ? 3 : 2
  if (s.rally && s.express && !s.intro && s.index < 4) s.rounds = 1
  if (s.rally && s.intro && players.length === 1) s.rounds = 1
  s.volley = 0
  s.rearmed = true
  s.locks++
  s.shot = false

  slant(g, s, players)
  a.sound(g, 'warning')
}
// One ray per muzzle, shared by the dotted line and the live round.
export function barrel({ axis, dir, at, slope = 0 }) {
  const v = axis === 'x'
  const y = v ? (dir === 1 ? 37 : 238) : at - 249 * dir * slope
  return {
    x: v ? at + (y - 138) * slope : dir === 1 ? 7 : 505,
    y,
    dx: v ? dir * slope : dir,
    dy: v ? dir : dir * slope,
  }
}
function fireTick(g, s, a) {
  if (!s.guns.length) return
  const clearAt = s.lead - (s.easyTier || s.normal ? chimeWindow(s) + 0.05 : 0.4)
  if (s.volley < s.rounds && s.age >= s.fireAt + s.volley * s.cadence && s.age < clearAt) {
    s.volley++
    s.shot = true
    for (const gun of s.guns) {
      const v = gun.axis === 'x'
      const { x, y, dx, dy } = barrel(gun)
      a.burst(g, x, y, gold, 5)
      const speed = v ? 325 : s.rush?.waves.length === 2 ? 595 : 488
      g.enemy.push({
        x,
        y,
        vx: dx * speed,
        vy: dy * speed,
        t: 0,
        r: s.early ? 7 : s.intense ? 11 : 9,
        reply: true,
        // A new aim cannot upgrade a round that is already in flight.
        ...(piercing(s) && { piercing: true }),
      })
    }
    a.sound(g, 'rail')
    const opening = !s.index && !s.last && (g.totalLegs === 10 || alive(g).length === 1)
    const returnFire = s.early
      ? !s.easy && !s.intro && s.index === 3
      : s.rally || !(s.misses >= 2 && s.rush && s.index % 4 === 0)
    // A late battery finishes its schedule even after a rescue or knockout.
    const turnAgain = !s.rearmed || (s.hot && s.last && s.locks === 1 && !s.rush)
    if (
      !s.easyTier &&
      !s.normal &&
      returnFire &&
      !opening &&
      turnAgain &&
      s.volley === s.rounds &&
      s.lead - s.age > 1.36
    )
      reload(g, s, a)
  }
  if (s.age >= clearAt) {
    g.enemy = g.enemy.filter((b) => !b.reply)
    s.guns = []
  }
}
