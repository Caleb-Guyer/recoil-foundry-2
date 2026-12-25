import { addFoe, sound, burst, impact, deck } from './run.js'
import { intel, decide, signal } from './instinct.js'
import { clamp } from './ink.js'
import { brakeVents, columns, lateStop, opening, partner } from './boss-pressure.js'

const pi = Math.PI
const angle = (x, y, p) => Math.atan2(p.y - y, p.x - x)
const approach = (x, target, d) => x + clamp(target - x, -d, d)
function enter(e, mode, duration) {
  e.mode = mode
  e.cd = e.duration = duration
  e.wind = 0
}
function progress(e) {
  return clamp(1 - e.cd / e.duration, 0, 1)
}
function warning(g, attack, x, y, a, duration, length = 510) {
  const dx = Math.cos(a),
    dy = Math.sin(a)
  const stop = Math.min(
    length,
    dx > 0 ? (512 - x) / dx : dx < 0 ? -x / dx : Infinity,
    dy > 0 ? (deck - y) / dy : dy < 0 ? (16 - y) / dy : Infinity,
  )
  attack.warn(g, x, y, x + stop * dx, y + stop * dy, duration)
}
function volley(g, attack, x, y, a, n, gap, speed, r = 4) {
  for (let k = 0; k < n; k++) attack.shot(g, x, y, a + gap * (k - (n - 1) / 2), speed, r)
}
function crew(g, e, dt, period) {
  // One recruiter per encounter. Place a kick target on the side away from
  // the player, independent of where the boss is in its choreography.
  e.callIn -= dt
  if (e.callIn > 0) return
  const count = g.foes.filter((f) => !f.boss && !f.object && f.hp > 0).length
  if (count >= 2) {
    e.callIn = 0.65
    return
  }
  const index = e.boarders++
  const kind = index % 3 === 1 ? 'hound' : 'wasp'
  const y = kind === 'hound' ? 235 : index % 2 === 0 ? 137 : 76
  let x = 26,
    best = -Infinity
  for (const at of [26, 486, 108, 327, 197]) {
    const space = Math.min(
      ...g.players.filter((p) => p.hp > 0).map((p) => Math.hypot(p.x - at, p.y - y)),
    )
    const dist = Math.hypot(e.x - at, e.y - y)
    const merit = Math.min(space, 198) - Math.abs(dist - 159) * 0.45 - (dist < 95 ? 185 : 0)
    if (merit > best) {
      best = merit
      x = at
    }
  }
  const f = addFoe(g, kind, x, y)
  f.warn = 0.63
  f.cd += 0.6
  e.callIn = period
  burst(g, x, y, '#fff5d4', 5)
}
function contact(g, e, attack, w, h) {
  for (const who of g.players) {
    if (who.hp > 0 && ((who.x - e.x) / w) ** 2 + ((who.y - e.y) / h) ** 2 < 1)
      attack.hurt(g, who, e.x)
  }
}
// Secondary batteries use the same frozen segment for telegraph and
// release. The main fight transition clears both jet and its warnings.
function battery(g, e, attack, lines, sec, speed, source) {
  if (!lines.length) return
  e.jet = { lines, t: sec, speed, source }
  const mark = g.fx.length
  for (const ray of lines) attack.warn(g, ...ray, sec)
  for (let i = mark; i < g.fx.length; i++) g.fx[i].battery = e.uid
  sound(g, 'warning', lines[0][0])
}
function release(g, e, dt, attack) {
  const w = e.jet
  if (!w) return
  const lost = w.source && !g.foes.some((f) => f.uid === w.source && f.hp > 0)
  if (!lost && (w.t -= dt) > 0) return
  g.fx = g.fx.filter((f) => f.battery !== e.uid)
  e.jet = null
  if (lost) return
  for (const [x, y, X, Y] of w.lines) {
    attack.shot(g, x, y, Math.atan2(Y - y, X - x), w.speed, 6)
    burst(g, x, y, '#ffbc47', 4)
  }
  sound(g, 'enemy', w.lines[0][0])
}

// Follow vertical raids with a low strafe. A flak opener instead
// brings down shells at the two old positions. Keep generous spacing
// between parallel lines and let the first solo encounter stand alone.
function escort(g, e, p, dt, attack) {
  release(g, e, dt, attack)
  if (e.jet || e.time < (e.nextEscort || 0.31) || g.raidEvent || g.showDone) return
  const other = partner(g, p)
  if (!other && !lateStop(g)) return
  if (!intel(g, p)) return
  const vertical = e.mode === 'airdrop' && e.dropLines?.[0][1] === e.dropLines?.[0][3]
  const marks = []
  const offer = (v) => {
    if (marks.every((n) => Math.abs(n - v) >= 72)) marks.push(v)
  }
  for (const q of [other, p]) {
    if (!q) continue
    const t = intel(g, q)
    offer(vertical ? clamp(q.x + clamp((t?.dx || 0) * 0.6, -41, 41), 16, 496) : clamp(q.y, 44, 231))
  }
  if (other && marks.length < 2) {
    if (vertical) offer(marks[0] + (marks[0] > 256 ? -108 : 108))
    else offer(marks[0] < 152 ? 231 : 72)
  }
  const side = (other || p).x < 256 ? 7 : 505
  const lines = marks.map((v) => (vertical ? [v, 29, v, 244] : [side, v, 512 - side, v]))
  battery(g, e, attack, lines, 0.77, 301)
  e.nextEscort = e.time + 2.83
}

// Baron. On a late stop a pilot's usual height and drift already matter
// at the opening whistle. Keep the entire formation parallel and freeze
// both ends of every shot until release.
function drop(g, e, p, attack, t) {
  enter(e, 'airdrop', 0.68)
  const flak = t && t.air > 0.5 && decide(g, e, 'flak') < 0.86
  const lines = (e.dropLines = [])
  if (flak) {
    const high = clamp(p.y, 46, 138)
    const rows = [high]
    const other = partner(g, p)
    for (const y of [other?.y, high - 72, high + 72, 214]) {
      if (y >= 38 && y <= 234 && rows.every((v) => Math.abs(v - y) >= 67)) rows.push(y)
    }
    const left = t.direction < -0.4 || (Math.abs(t.direction) < 0.4 && p.x > 256)
    for (const y of rows) lines.push([left ? 8 : 504, y, left ? 512 : 0, y])
    signal(g, e, left ? 'FLAK LEFT' : 'FLAK RIGHT')
  } else {
    const moving = t && (t.drift > 0.48 || Math.abs(t.dx) > 41)
    const lean = moving
      ? (Math.sign(t.dx || t.direction) || 1) * (42 + Math.floor(decide(g, e, 'drift') * 32))
      : 0
    const stride = t
      ? (t.stationary > 0.6 ? 103 : 117) + Math.floor(decide(g, e, 'pitch') * 16)
      : 132
    e.columns = columns(g, p, stride)
    // If shifted lanes meet an edge, stop each line at that edge.
    for (const x of e.columns) {
      const shift = clamp(x + lean, 0, 512) - x
      lines.push([x, 24, x + shift, lean ? 24 + ((deck - 24) * shift) / lean : deck])
    }
    if (t) signal(g, e, lean ? 'WIND SHEAR' : 'AIR DROP')
  }
  for (const line of lines) attack.warn(g, ...line, e.cd)
  sound(g, 'warning', e.x)
}
function dive(g, e, p, attack, t, opening = false) {
  // Approaching from high right gives the deck a slanted dive. A pilot
  // flying above the deck can bait it into a climb. Every dive starts
  // at the position shown at the whistle and follows that exact line.
  e.exitY = e.y
  if (t) {
    const y =
      t.air > 0.53
        ? clamp(p.y + t.dy * 0.42, 54, 128)
        : t.deck > 0.61
          ? 211
          : clamp(p.y + t.dy * 0.52, 52, 211)
    const bank = opening || decide(g, e, 'bank') < 0.76
    if (bank) e.exitY = clamp(e.y + (y - e.y) * 1.2, 50, 212)
    signal(g, e, e.exitY > e.y + 20 ? 'NOSEDIVE' : e.exitY < e.y - 20 ? 'PULL UP' : 'LOW PASS')
  }
  enter(e, 'dive', opening ? 0.8 : e.phase ? 0.63 : 0.76)
  attack.warn(g, e.x, e.y, 33, e.exitY, e.cd)
  sound(g, 'warning', e.x)
}
// A broadside is best against a runner whose course is predictable.
// Include the two outer lines of the fan in the telegraph.
function broadside(g, e, p, attack, t) {
  const x = e.x - 38,
    y = e.y + 22
  const lead = t && t.stationary < 0.58 && decide(g, e, 'lead') < 0.77
  e.angle = angle(
    x,
    y,
    lead ? { x: p.x + clamp(t.dx, -64, 64), y: clamp(p.y + t.dy * 0.55, 42, 234) } : p,
  )
  enter(e, 'lock', e.phase ? 0.52 : 0.68)
  e.pattern = e.phase ? [0, 0.12, 0.24, -0.12, -0.24] : [0, 0.11, -0.11]
  warning(g, attack, x, y, e.angle, e.cd)
  if (t) {
    const spread = e.pattern.at(-1)
    for (const d of [-1, 1]) warning(g, attack, x, y, e.angle + d * spread, e.cd)
    signal(g, e, lead ? 'LEAD FIRE' : 'BROADSIDE')
  }
  sound(g, 'warning', x)
}
function sortie(g, e, p, attack, t, opener) {
  if (!t) {
    if (opener) drop(g, e, p, attack, null)
    else broadside(g, e, p, attack, null)
    return
  }
  const roll = decide(g, e, 'sortie')
  let move =
    t.air > 0.5 || t.stationary > 0.6 || t.stack > 0.53
      ? roll < 0.72
        ? 'drop'
        : roll < 0.86
          ? 'dive'
          : 'lock'
      : t.deck > 0.57 || t.drift > 0.52
        ? roll < 0.5
          ? 'dive'
          : roll < 0.82
            ? 'drop'
            : 'lock'
        : roll < 0.56
          ? 'lock'
          : roll < 0.83
            ? 'drop'
            : 'dive'
  if (move === e.lastSortie) move = move === 'drop' ? 'lock' : 'drop'
  e.lastSortie = move
  if (move === 'dive') dive(g, e, p, attack, t, true)
  else if (move === 'drop') drop(g, e, p, attack, t)
  else broadside(g, e, p, attack, t)
}
function baron(g, e, p, dt, attack) {
  const late = e.phase > 0
  const x = e.x - 38,
    y = e.y + 22
  crew(g, e, dt, late ? 3.9 : 4.8)
  escort(g, e, p, dt, attack)
  switch (e.mode) {
    case 'airdrop':
      e.wind = progress(e)
      if (e.cd <= 0) {
        for (const [a, b, u, v] of e.dropLines)
          attack.shot(g, a, b, Math.atan2(v - b, u - a), 266, 6)
        sound(g, 'blast', e.x)
        enter(e, 'lineup', 0.63)
      }
      break
    case 'idle':
      e.x = approach(e.x, 397 + 32 * Math.sin(e.time * 2.4), 98 * dt)
      e.y = approach(e.y, 91 + 28 * Math.sin(e.time * 3.7), 94 * dt)
      if (e.cd <= 0) {
        sortie(g, e, p, attack, intel(g, p), false)
      }
      break
    case 'lock':
      e.wind = progress(e)
      if (e.cd <= 0) {
        enter(e, 'rattle', 0.001)
        e.round = 0
      }
      break
    case 'rattle':
      if (e.cd <= 0) {
        const offset = e.pattern
        const a = e.angle + offset[e.round]
        attack.shot(g, x, y, a, 209 + e.round * 7, 4)
        e.open = 1
        burst(g, x, y, '#ffbc47', 3)
        sound(g, 'enemy', x)
        if (++e.round >= offset.length) enter(e, 'lineup', 0.7)
        else e.cd = 0.13
      }
      break
    case 'lineup':
      e.y = approach(e.y, clamp(p.y, 65, 206), 208 * dt)
      e.x = approach(e.x, 450, 130 * dt)
      if (e.cd <= 0) {
        dive(g, e, p, attack, intel(g, p))
      }
      break
    case 'dive':
      e.wind = progress(e)
      if (e.cd <= 0) {
        enter(e, 'sweep', 1)
        sound(g, 'dash', e.x)
        burst(g, e.x + 41, e.y, '#ffbc47', 13)
      }
      break
    case 'sweep':
      e.wind = 1
      const distance = Math.hypot(e.x - 33, e.y - e.exitY)
      const stride = Math.min(1, (dt * (late ? 514 : 439)) / Math.max(0.001, distance))
      e.x += (33 - e.x) * stride
      e.y += (e.exitY - e.y) * stride
      contact(g, e, attack, 49, 34)
      if (e.x <= 33) {
        enter(e, 'rise', 0.75)
        sound(g, 'slam', e.x)
        impact(g, 2)
        burst(g, e.x - 30, e.y, '#ffbb45', 9)
      }
      break
    case 'rise':
      e.x = approach(e.x, 61, dt * 90)
      e.y = approach(e.y, 60, dt * 237)
      if (e.cd <= 0) {
        enter(e, 'bombing', 2.6)
        e.stripe = 0
        e.bombs = []
      }
      break
    case 'bombing': {
      const stride = late ? 63 : 87
      e.x = approach(e.x, 428, (late ? 234 : 203) * dt)
      e.y = 60 + Math.round(Math.sin((e.duration - e.cd) * 5) * 9)
      const column = 17 + e.stripe * stride
      if (e.x >= column) {
        e.bombs.push({ x: column, y: e.y + 22, t: 0.42 })
        attack.warn(g, column, e.y + 22, column, deck, 0.42)
        e.stripe++
      }
      for (let i = e.bombs.length - 1; i >= 0; i--) {
        const drop = e.bombs[i]
        drop.t -= dt
        if (drop.t <= 0) {
          attack.shot(g, drop.x, drop.y, pi / 2, 206, 6)
          burst(g, drop.x, drop.y, '#ffbc47', 5)
          e.bombs.splice(i, 1)
        }
      }
      if (e.x === 428 && !e.bombs.length) {
        enter(e, 'idle', late ? 0.32 : 0.55)
      }
      break
    }
  }
}

// Each brother can hand off the escape direction after a completed cut.
// A single route is chosen and drawn at the bell. No tracking in motion.
function sawRoute(g, e, p, t, side) {
  const { abs, sign } = Math
  const end = 256 - side * 190
  const roll = decide(g, e, 'saw')
  const cross = partner(g, p)
  const lead = clamp(t.dx * 0.68 + t.direction * 22, -68, 68)
  const x = clamp(p.x + lead, 36, 476)
  const y = clamp(p.y + t.dy * 0.45, 49, 216)
  const bail = e.handoff?.[p.id]
  let shape = t.air > 0.52 ? 'rafter' : t.deck > 0.63 ? 'scrape' : 'heel'
  if (bail && abs(bail.x) > 52 && roll < 0.64) shape = 'return'
  else if (cross && t.spread > 0.51 && roll < 0.79) shape = 'scissor'
  else if (t.stack > 0.51 && roll < 0.73) shape = 'fork'
  else if (t.drift > 0.47 && roll < 0.84) shape = 'heel'
  else if (roll > 0.79) shape = shape === 'heel' ? 'fork' : 'heel'
  if (shape === e.lastShape) shape = shape === 'fork' ? 'heel' : 'fork'
  e.lastShape = shape
  e.lockCrew = g.players.map((p) => (p.hp ? { x: p.x, y: p.y } : null))
  let route
  switch (shape) {
    case 'return': {
      // Cut toward the old escape first, then reverse through the lane.
      const behind = clamp(p.x + sign(bail.x) * 96, 34, 478)
      route = [
        [behind, clamp(p.y + bail.y * 0.55, 48, 216)],
        [p.x, y],
        [end, y > 148 ? 83 : 203],
      ]
      break
    }
    case 'scissor':
      route = [
        [clamp(cross.x, 35, 477), clamp(cross.y, 53, 214)],
        [x, y],
      ]
      break
    case 'fork':
      route = [
        [x, y],
        [clamp(x + (x < 256 ? 153 : -153), 38, 474), y < 126 ? 207 : 61],
      ]
      break
    case 'rafter':
      route = [
        [x, clamp(y, 47, 120)],
        [end, 85],
      ]
      break
    case 'scrape':
      route = [
        [x, 216],
        [end, 208],
      ]
      break
    default:
      route = [
        [x, y],
        [end, clamp(262 - y, 68, 203)],
      ]
  }
  signal(
    g,
    e,
    {
      return: 'CUT BACK',
      scissor: 'SCISSORS',
      fork: 'V CUT',
      rafter: 'HIGH CUT',
      scrape: 'LOW CUT',
      heel: 'LEAD CUT',
    }[shape],
  )
  return route
}
// The spare wheel stops while aiming. The pilot on the far side can
// jump the resulting pair, parry, or take down either wheel to cancel.
function coverCut(g, e, mate, p, attack) {
  if (!mate || e.jet || e.duration - e.cd < 0.19 || e.cd <= 0.34 || g.raidEvent || !intel(g, p))
    return
  const other = partner(g, p)
  if (!other && !lateStop(g)) return
  const { x, y } = mate,
    q = other || p
  if (Math.hypot(x - q.x, y - q.y) <= 70) return
  const center = angle(x, y, q),
    a = other ? angle(x, y, p) : center
  const rays = [center]
  if (other && Math.cos(a - center) < 0.945) rays.push(a)
  else {
    // Catch a jump above the low wheel or its landing after a high cut.
    const edge = angle(x, y, { x: q.x, y: q.y > 147 ? 68 : 227 })
    if (Math.cos(edge - center) < 0.972) rays.push(edge)
  }
  const lines = rays.map((a) => {
    const dx = Math.cos(a),
      dy = Math.sin(a)
    const d = Math.min(
      dx > 0 ? (512 - x) / dx : dx < 0 ? -x / dx : Infinity,
      dy > 0 ? (deck - y) / dy : dy < 0 ? (30 - y) / dy : Infinity,
    )
    return [x, y, x + dx * d, y + dy * d]
  })
  battery(g, e, attack, lines, 0.62, 347, mate.uid)
}
// The brothers pass the attack to each other. The off-duty wheel keeps
// shooting, but only one can perform a contact run at any given time.
function saw(g, e, p, dt, attack) {
  const mate = g.foes.find((f) => f.kind === 'twins' && f !== e && f.hp > 0)
  release(g, e, dt, attack)
  const solo = !mate,
    late = e.phase > 0 || solo
  if (solo || e.id === 0) crew(g, e, dt, solo ? 4.6 : 5)
  if (solo && !e.furious) {
    g.fx = g.fx.filter((f) => !f.battery || f.battery === e.uid)
    e.furious = true
    e.turn = true
    e.callIn = Math.max(e.callIn, 1.25)
    if (e.mode === 'idle') e.cd = 0.46
    burst(g, e.x, e.y, e.id ? '#dc99ff' : '#ff6d30', 16)
    sound(g, 'whistle', e.x)
  }
  if (e.mode === 'idle') {
    if (mate?.jet?.source === e.uid) return
    const side = e.x > 256 ? 1 : -1
    e.x = approach(e.x, 256 + side * 190, dt * 91)
    e.y = approach(e.y, (e.id ? 156 : 91) + 41 * Math.sin(2.1 * e.time + e.id), 108 * dt)
    if (!e.turn || e.cd > 0) return
    const end = 256 - side * 190
    const laneY = clamp(p.y, 44, 217)
    const pointX = clamp(p.x, 29, 483)
    const move = (e.round + (e.id ? 1 : 0)) % 3
    const t = intel(g, p)
    const path = t
      ? sawRoute(g, e, p, t, side)
      : move === 0
        ? [
            [pointX, 217],
            [end, 85],
          ]
        : move === 1
          ? [
              [256, 38],
              [end, laneY],
            ]
          : [
              [pointX, laneY],
              [end, laneY],
            ]
    if (solo && e.round % 2 === 1 && path.length < 3) path.push([256, laneY > 141 ? 67 : 214])
    e.route = path
    e.round++
    enter(e, 'wind', path.length > 2 ? 0.78 : solo ? 0.6 : 0.71)
    let x = e.x,
      y = e.y
    for (const [u, v] of path) {
      attack.warn(g, x, y, u, v, e.cd)
      x = u
      y = v
    }
    sound(g, 'warning', e.x)
    const other = partner(g, p) || p
    // A trained crew draws a fan from the other wheel during the cut.
    // Delay its aim so that the saw's route is visible on its own first.
    if (t && (lateStop(g) || other !== p)) return
    if (mate && Math.hypot(mate.x - other.x, mate.y - other.y) > 82) {
      // A slow projectile from the other wheel discourages camping at
      // the safe end of the cut. It never chases after launch.
      const old = e.handoff?.[other.id]
      const target =
        t && old && e.lastShape !== 'return'
          ? { x: other.x + clamp(old.x * 0.4, -46, 46), y: clamp(other.y + old.y * 0.4, 42, 234) }
          : other
      const a = angle(mate.x, mate.y, target)
      volley(g, attack, mate.x, mate.y, a, late ? 2 : 1, 0.5, 122)
      sound(g, 'enemy', mate.x)
    }
  } else if (e.mode === 'wind') {
    e.wind = progress(e)
    e.open = e.wind
    coverCut(g, e, mate, p, attack)
    if (e.cd <= 0) {
      enter(e, 'carve', 3)
      sound(g, 'dash', e.x)
    }
  } else if (e.mode === 'carve') {
    e.open = 1
    const [u, v] = e.route[0]
    const d = Math.hypot(u - e.x, v - e.y),
      step = dt * (solo ? 359 : late ? 324 : 292)
    const t = Math.min(1, step / Math.max(0.00001, d))
    e.x += (u - e.x) * t
    e.y += (v - e.y) * t
    contact(g, e, attack, 29, 31)
    if (d <= step) {
      e.route.shift()
      sound(g, 'slam', e.x)
      impact(g, 2)
      burst(g, e.x, e.y, e.id ? '#dc99ff' : '#ff6d30', 10)
      if (!e.route.length) {
        if (e.lockCrew) {
          const next = mate || e
          next.handoff = e.lockCrew.map((start, id) => {
            const pilot = g.players[id]
            return start && pilot?.hp ? { x: pilot.x - start.x, y: pilot.y - start.y } : null
          })
        }
        if (solo) {
          for (let i = 0; i < 6; i++) attack.shot(g, e.x, e.y, e.time + (i * pi) / 3, 106, 3)
        }
        enter(e, 'idle', 0.55)
        e.turn = solo
        if (mate) {
          mate.turn = true
          mate.cd = late ? 0.21 : 0.36
        }
      }
    }
  }
}

const ramTop = 163
const ramReach = 53
function engine(g, e, p, dt, attack) {
  const phase = e.phase
  const x = e.x - 26,
    y = e.y - 11
  // Let the pilot finish the brake puzzle while the engine's main
  // hazard continues. The train's own steam volley has already fired.
  const assisted = g.difficulty === 0
  if (!assisted) crew(g, e, dt, 3.7 - 0.45 * phase)
  if (g.brake) {
    if (!assisted) brakeVents(g, p, attack, e.brakes)
    return
  }
  switch (e.mode) {
    case 'idle': {
      const move = ['salvo', 'run', 'rain', 'salvo', 'waves', 'run'][e.round % 6]
      if (e.cd > 0) break
      e.round++
      if (move === 'salvo') {
        e.angle = angle(x, y, p)
        enter(e, 'aim', assisted ? 1.05 : 0.68 - 0.065 * phase)
        warning(g, attack, x, y, e.angle, e.cd)
        sound(g, 'warning', x)
      } else if (move === 'run') {
        enter(e, 'rev', assisted ? 1.15 : 0.86 - 0.055 * phase)
        // Both edges of the ram lane are marked. A full jump clears the
        // front, and a downward shot provides room to cross the stack.
        e.end = phase === 0 ? 92 : 56
        attack.warn(g, e.x + ramReach, ramTop, e.end - ramReach, ramTop, e.cd)
        attack.warn(g, e.x + ramReach, deck, e.end - ramReach, deck, e.cd)
        sound(g, 'whistle', e.x)
      } else if (move === 'rain') {
        enter(e, 'rain', assisted ? 1.1 : 0.72)
        const origin = clamp(p.x, 8, 504)
        e.columns = []
        const space = assisted ? 124 : [104, 86, 70][phase]
        for (let i = -7; i <= 7; i++) {
          const pos = origin + i * space
          if (pos < 8 || pos > 504) continue
          e.columns.push(pos)
          attack.warn(g, pos, 16, pos, deck, e.cd)
        }
        sound(g, 'blast', e.x)
        burst(g, e.x - 9, 118, '#fff5d4', 17)
      } else {
        e.wave = 0
        enter(e, 'flame', assisted ? 1 : 0.55)
        attack.warn(g, e.x - 50, 233, 0, 233, e.cd)
        sound(g, 'warning', e.x)
      }
      break
    }
    case 'aim':
      e.wind = progress(e)
      e.open = e.wind * 0.55
      if (e.cd <= 0) {
        volley(g, attack, x, y, e.angle, assisted || phase === 0 ? 3 : 5, 0.286, 165 + phase * 15, 5)
        sound(g, 'blast', x)
        impact(g, 2)
        burst(g, x, y, '#ffbc47', 11)
        if (phase === 2 && !assisted) {
          enter(e, 'snap', 0.54)
          e.angle = angle(x, y, p)
          warning(g, attack, x, y, e.angle, e.cd)
        } else enter(e, 'idle', 0.68)
      }
      break
    case 'snap':
      e.wind = progress(e)
      if (e.cd <= 0) {
        attack.shot(g, x, y, e.angle, 298, 7)
        sound(g, 'enemy', x)
        burst(g, x, y, '#fff5d4', 9)
        enter(e, 'idle', 0.46)
      }
      break
    case 'rev':
      e.wind = progress(e)
      e.open = e.wind
      if (e.cd <= 0) {
        enter(e, 'ram', 1)
        sound(g, 'dash', x)
        impact(g, 3)
      }
      break
    case 'ram':
      e.wind = 1
      e.open = 1
      e.x = approach(e.x, e.end, (508 + phase * 41) * dt)
      for (const who of g.players) {
        if (who.hp > 0 && Math.abs(who.x - e.x) < ramReach && who.y > ramTop)
          attack.hurt(g, who, e.x)
      }
      if (e.x === e.end) {
        enter(e, 'stuck', 0.64 - 0.08 * phase)
        impact(g, 5, 0.045)
        sound(g, 'slam', e.x)
        burst(g, e.x - 43, 232, '#ffbc47', 23)
        if (phase > 0 && !assisted) {
          attack.shot(g, e.x - 37, 233, pi, 168, 5)
          attack.shot(g, e.x + 41, 233, 0, 168, 5)
        }
      }
      break
    case 'stuck':
      if (e.cd <= 0) enter(e, 'reverse', 2)
      break
    case 'reverse':
      e.x = approach(e.x, 449, (214 + phase * 31) * dt)
      if (e.x === 449) enter(e, 'idle', 0.34)
      break
    case 'rain':
      e.wind = progress(e)
      if (e.cd <= 0) {
        for (const [i, col] of e.columns.entries()) {
          attack.shot(g, col, 16, pi / 2, 166 + phase * 19 + (i % 2) * 36, 6)
        }
        sound(g, 'enemy', p.x)
        enter(e, 'idle', 1.06 - 0.14 * phase)
      }
      break
    case 'flame':
      e.open = progress(e)
      e.wind = e.open
      if (e.cd <= 0) {
        const yy = e.wave % 2 === 0 ? 233 : 168
        attack.shot(g, e.x - 51, yy, pi, 228 + phase * 12, 8)
        burst(g, e.x - 50, yy, '#ffbc47', 7)
        sound(g, 'enemy', x)
        e.wave++
        if (e.wave === (assisted ? 3 : 3 + phase)) {
          enter(e, 'idle', 0.65)
        } else {
          enter(e, 'flame', assisted ? 0.9 : 0.56 - 0.04 * phase)
          const next = e.wave % 2 === 0 ? 233 : 168
          attack.warn(g, e.x - 51, next, 0, next, e.cd)
        }
      }
      break
  }
}

export function stepBoss(g, e, p, dt, attack) {
  if (!p || p.hp <= 0 || e.hp <= 0 || dt <= 0) return
  if (!e.cued) {
    e.cued = true
    e.time = 0
    e.round = 0
    e.boarders = 0
    e.turn = !e.id
    e.callIn = e.kind === 'boss' ? 0.58 : 1.18
    if (!g.brake && e.mode === 'idle') {
      e.cd = opening(g, p, e.cd)
      if (e.kind === 'baron' && lateStop(g)) {
        sortie(g, e, p, attack, intel(g, p), true)
      }
    }
  }
  const x = e.x,
    y = e.y
  e.cd -= dt
  e.time += dt
  const ratio = e.hp / e.max
  const phase = e.kind === 'boss' ? (ratio < 0.33 ? 2 : ratio < 0.67 ? 1 : 0) : ratio < 0.52 ? 1 : 0
  if (phase > e.phase) {
    e.phase = phase
    burst(g, x, y, '#ffbc47', 14)
    sound(g, 'blast', x)
    impact(g, 3)
  }
  e.open = Math.max(0, e.open - 5 * dt)
  if (e.kind === 'baron') baron(g, e, p, dt, attack)
  else if (e.kind === 'twins') saw(g, e, p, dt, attack)
  else engine(g, e, p, dt, attack)
  e.vx = (e.x - x) / dt
  e.vy = (e.y - y) / dt
  e.speed = clamp(Math.hypot(e.vx, e.vy) / 460, 0, 1)
}
