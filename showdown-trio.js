// The three original rivals use different player actions. The moving prop
// is also the collision source, from the Baron's fuse to the Marshal's coin.
import { clamp, rect, disk, ring, line, dark, gold, cream, red, mint } from './ink.js'
import { kickCorners, kickStamp, kickTint, bullseye, seat } from './combat-ui.js'
import { decide, intel } from './instinct.js'
import { expressTier, mainLineTier } from './difficulty.js'
import { chainBlast, crushHub, stealCoin } from './boss-build.js'

const { min, max, abs, round, sin, cos, hypot, PI, atan2 } = Math
const unit = (n) => clamp(n, 0, 1)
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, u) => a + (b - a) * u
const crew = (g) => g.players.filter((p) => p.hp > 0)
const dist = (p, q) => hypot(p.x - q.x, p.y - q.y)
const side = (x) => (x < 256 ? 1 : -1)
const clock = (s) => s.age - s.trio.start
const orange = '#ff8738',
  shadow = '#493052'

function fly(e, x, y, dt) {
  e.vx = (x - e.x) / dt
  e.vy = (y - e.y) / dt
  e.x = x
  e.y = y
  e.time += dt
  e.speed = min(1, hypot(e.vx, e.vy) / 385)
}

function win(s, p) {
  const t = s.trio
  if (t.won) return
  t.won = true
  if (++t.points >= t.goal) s.winner = p
}

function open(g, s, e, a) {
  const t = s.trio
  const pilots = crew(g)
  const focus = pilots[(s.index + t.turn) % pilots.length]
  t.start = s.age
  t.won = false
  const roll = decide(g, s, 'duel')
  t.x = e.x
  t.y = e.y
  if (s.kind === 'baron') {
    // A forecast never changes after a fuse appears. Crossed pilots
    // see one bomb and can rescue one another with a single return.
    t.spike = t.turn === 1 && (s.index > 0 || t.moves === 3)
    t.fuse = t.spike
      ? max(0.94, (1.21 + 0.17 * roll) / t.pace)
      : (1.74 + (t.turn === 0 ? 0.15 : 0) + roll * 0.22) / t.pace
    t.roll = t.spike && (t.moves === 3 || s.index > 1)
    t.end = t.fuse + (t.roll ? 1.24 : 0.49)
    t.fragments = []
    t.burnt = 0
    t.to = e.x > 256 ? 90 + roll * 80 : 422 - roll * 80
    // The Baron carries a spiked weight through the bombing line. Its
    // chain is harmless. The swinging head can be cleared by jumping
    // outward to meet the falling gold charge before it lands.
    t.mines = []
    const pair = !s.easyTier && !t.spike && (s.normal ? s.index >= 2 && !t.turn : s.index > 0)
    if (pair) {
      const sweep = decide(g, s, 'keel')
      const cross = focus.x < 256 ? -1 : 1
      const dir = focus.x < 100 || focus.x > 412 || sweep < 0.55 ? cross : -cross
      const high = focus.y < 205 && (focus.stand || (intel(g, focus)?.air || 0) > 0.4)
      const y = high ? clamp(focus.y, 96, 187) : 220
      const speed = 428 + 82 * sweep
      const from = dir > 0 ? -23 : 535
      // The forecast includes travel before contact, even for a pilot
      // right against the launch wall. A high mine sweeps above the deck.
      const first = min(...pilots.map((q) => abs(q.x - from)))
      const start = max(
        0,
        (s.normal ? 1.04 : 0.85) - (first - 24) / speed,
        t.fuse * (0.53 + 0.17 * sweep) - abs(focus.x - from) / speed,
      )
      const rise = high || s.normal ? 0 : sweep < 0.27 ? 64 : sweep < 0.68 ? 9 : 0
      t.mines.push({ from, dir, speed, start, y, x: from, base: y, rise })
      if (!s.normal) {
        const lag = 0.53 + 0.15 * roll
        const line = high ? y : 211
        t.mines.push({
          from,
          dir,
          speed,
          start: start + lag,
          y: line,
          x: from,
          base: line,
          rise: 0,
          tail: true,
        })
        t.end = max(t.end, start + lag + (abs(focus.x - from) + 80) / speed)
        // A brass spool on the rear mine telegraphs a return. The last
        // mine brakes against the far wall before it reverses direction.
        if (s.index >= 2 && !t.turn && (s.index === 2 || decide(g, s, 'winch') < 0.76)) {
          const m = t.mines[1]
          m.winch = true
          m.riseBack = decide(g, s, 'winch arc') < 0.5 ? 71 : 0
          m.seat = focus.id
          t.end = max(t.end, m.start + 558 / speed + 0.96 + 558 / 525 + 0.08)
        }
      }
    }
    t.bombs = []
    for (const p of pilots) {
      const read = intel(g, p)
      const lead = clamp((read?.dx || 0) * (roll < 0.5 ? 0.86 : 0.4), -53, 53)
      const x = clamp(p.x + (t.spike && (p.x < 105 || p.x > 407) ? 0 : lead), 16, 496)
      const y =
        pair && !s.normal && roll < 0.6
          ? 160
          : !t.spike && p.y < 175 && (p.stand || s.index + t.turn > 0)
            ? clamp(p.y, 110, 165)
            : 230
      if (t.bombs.some((b) => dist(b, { x, y }) < (t.spike ? 182 : 126))) continue
      t.bombs.push({
        x,
        y,
        px: e.x,
        py: e.y + 26,
        r: t.spike ? 84 : s.last ? 75 : 67,
        spike: t.spike,
      })
      if (t.roll)
        for (const dir of [-1, 1]) {
          t.fragments.push({ from: x, x, y, dir, speed: 253 + 40 * roll, start: t.fuse })
        }
      // In the last yard, a gold charge arrives with a low sidecar
      // shell. A jump clears it and meets the bomb on its way down.
      // A double sweep already covers both pilots' low escape route.
      // Save the escort for a lighter pass. Express alternates throughout.
      const doubleSweep = s.team && mainLineTier(g) && t.mines.length === 2
      const escort = (s.last || (!s.early && s.team)) && !doubleSweep && !(pair && expressTier(g))
      if (!t.spike && s.index > 0 && escort) {
        const dir = x > 256 ? 1 : -1
        const from = dir > 0 ? 0 : 512
        const speed = abs(x - from) / (t.fuse * 0.86)
        // A second pilot might be hard against the launch wall.
        const first = min(...pilots.map((q) => abs(q.x - from)))
        const start = max(0, 0.85 - first / speed)
        t.fragments.push({ from, x: from, y: 230, dir, speed, escort: true, start })
      }
    }
  } else if (s.kind === 'twins') {
    // Alternate the stompable wheel. Only a later co-op pass can
    // uncouple the other saw from its rack above the jump.
    const wheels = g.foes.filter((w) => w.kind === 'twins' && w.hp > 0)
    const active = wheels[(s.index + t.turn) % wheels.length]
    t.uid = active.uid
    t.x = active.x
    t.y = active.y
    t.dir = t.turn ? -t.dir : focus.x > 256 ? 1 : -1
    t.rail = focus.y < 181 && (focus.stand || s.index + t.turn) ? 155 : 216
    t.origin = t.dir > 0 ? 30 : 482
    t.hop = s.index + t.turn > 0 && t.rail > 200 && roll < 0.6 ? (s.last ? 25 : 18) : 0
    // Later wheels rebound off the upper rail or arc over the center.
    // The drawn track, collision and jump prompt use the same curve.
    if (s.index && !s.easyTier && (s.last || s.hot || t.turn) && roll < 0.72) {
      t.hop = t.rail < 200 ? -64 : 76
    }
    t.wind = (1.16 + roll * 0.29) / t.pace
    t.run = (1.47 + decide(g, s, 'speed') * 0.37) / t.pace
    t.end = t.wind + t.run + 0.19
    t.crash = null
    t.touched = 0
    t.park = g.foes
      .filter((w) => w.kind === 'twins' && w !== active)
      .map((w) => ({ uid: w.uid, x: w.x, y: w.y }))
    t.aux = null
    t.rim = null
    t.tandem = null
    t.curve = 0
    // Teach the axle first. Higher gears lower cutters from the gantry,
    // even after the second wheel is disabled. Their guides do not track.
    if (!s.easyTier && (s.normal ? s.index >= 2 && t.turn : s.index || t.turn)) {
      const fromBelow = !s.normal && roll > 0.56
      const lead = s.normal ? 1.22 : 0.91 + decide(g, s, 'clutch') * 0.25
      t.wind = max(t.wind, lead + (s.normal ? 0.52 : 0.13))
      t.end = t.wind + t.run + 0.19
      t.aux = pressCut(pilots, fromBelow, lead)
      if (!s.normal) {
        // Bite down at a ledge, then scoop up at the far side of the car.
        const high = focus.stand && focus.y < 171
        t.rail = high ? clamp(focus.y + 16, 99, 170) : 216
        const bend = decide(g, s, 'rail bend')
        t.hop = bend < 0.42 ? 0 : high ? -55 : 57
        t.curve = bend > 0.69 ? 1 : 0
        if (s.team && !s.early && s.index) couple(g, s, t, pilots, active, bend)
        // Red spokes show the exact return angles in advance.
        // Buckling the low hub cancels both bumpers.
        t.rim = {
          x: 512 - t.origin,
          y: t.rail,
          at: t.wind + t.run,
          rays: [],
          heavy: s.index > 0,
          speed: roll < 0.42 ? 391 : 477,
        }
        t.end = t.rim.at + 513 / t.rim.speed
      }
    }
  } else {
    // The coin travels across the arena, stalls at the glint and
    // banks the shot down the committed line. A trigger edge can break
    // the coin even while a heavy weapon is cooling down.
    t.to = focus.x > 256 ? 57 : 455
    t.dir = side(t.to)
    // A double draw forces a dodge first. The first shot comes off
    // a red coin. It never takes away the following mint window.
    t.redAt =
      (t.turn === 1 && s.index > 0) || (t.moves === 3 && s.index > 1 && (s.last || t.turn === 0))
        ? max(0.74, (0.96 + roll * 0.29) / t.pace)
        : 0
    const bank = !s.easyTier && (s.normal ? s.index >= 2 && t.turn === 1 : s.index > 0)
    if (bank && !t.redAt && decide(g, s, 'fan') < 0.55) t.redAt = 0.89 + 0.16 * roll
    t.toss = t.redAt ? t.redAt + 0.64 : (1.26 + roll * 0.68) / t.pace
    t.glint = (s.easyTier ? 0.62 : s.normal ? 0.56 : 0.5) / t.pace
    t.fire = t.toss + t.glint
    t.end = t.fire + 0.44
    t.coin = {
      x: t.to + t.dir * (roll < 0.5 ? 106 : 172),
      y: s.index + t.turn && roll < 0.5 ? 161 : 103,
    }
    e.face = t.dir
    e.angle = atan2(t.coin.y - e.y - 7, t.coin.x - e.x - 8 * e.face)
    sights(t, pilots)
    t.online = false
    t.fired = false
    t.fanned = false
    t.relocked = false
    t.scatter = s.last ? 27 : s.team && s.index > 1 ? 22 : 14
    t.hit = 0
    t.banks = []
    t.rollCoin = null
    // Only the leading coin can skip. It rejoins the same hit budget.
    t.skip = bank && !s.normal && s.index >= 2 && (t.turn === 1 || decide(g, s, 'skip') < 0.56)
    if (bank) {
      // A second coin banks off the track ahead of the glint. It
      // stays live even if the other coin is shot out of the air.
      for (const p of s.normal ? [focus] : pilots) {
        const lifted = p.y < 180 && (intel(g, p)?.air || 0) > 0.25
        const x = clamp(p.x + clamp((intel(g, p)?.dx || 0) * 0.55, -45, 45), 12, 500)
        const y = lifted ? clamp(p.y, 96, 160) : 223
        const impact = t.toss + decide(g, s, 'rebound') * (t.glint + 0.16)
        if (!t.banks.some((b) => dist(b, { x, y }) < 100))
          t.banks.push({
            x,
            y,
            impact,
            radius: s.normal ? 39 : 65,
            from: t.coin.x,
            top: t.coin.y,
            height: min(t.coin.y - 52, 52 + roll * 37),
          })
      }
    }
  }
  if (t.turn) a.sound(g, 'warning', focus.x)
}
function sights(t, pilots) {
  t.lines = []
  for (const p of pilots) {
    const dx = p.x - t.coin.x
    const dy = p.y - t.coin.y
    const theta = atan2(dy, dx)
    const same = t.lines.find((l) => cos(l.theta - theta) > 0.976)
    if (same) {
      same.seats |= 1 << p.id
      continue
    }
    // The ray ends exactly at the first wall, ceiling or floor.
    const u = cos(theta),
      v = sin(theta)
    const d = min(
      (u > 0 ? 511 - t.coin.x : -t.coin.x) / u,
      v ? (v > 0 ? 244 - t.coin.y : 34 - t.coin.y) / v : Infinity,
    )
    t.lines.push({ seats: 1 << p.id, theta, u, v, d, cut: false })
  }
}

export function trioStart(g, s, e, a) {
  const late = !s.early || s.last
  const extra = (late || (s.team && s.index > 1)) && s.kind !== 'twins'
  s.trio = {
    start: 0,
    points: 0,
    turn: 0,
    moves: extra ? 3 : 2,
    goal: extra || (s.team && s.index > 1) ? 2 : 1,
    pace: s.scale * (late ? 1.1 : 1) * (s.team && s.index > 1 ? 1.05 : 1),
    force: !s.easyTier && (s.last || (s.team && s.index > 1)) ? 2 : 1,
  }
  s.name = { baron: 'RETURN TO SENDER', twins: 'RAIL GRINDER', marshal: 'QUICK DRAW' }[s.kind]
  open(g, s, e, a)
}

// Baron. A bomb comes into kick range as it descends. Its double ring
// marks the entire blast, including the height of a hanging charge.
function nearBomb(t, p) {
  if (t.spike || !p.hp || !p.springs || p.dashCD > 0.075) return
  let near,
    d = 67
  for (const b of t.bombs) {
    if (b.back || b.spent) continue
    const gap = hypot(b.px - p.x, b.py - p.y)
    if (gap <= d) {
      near = b
      d = gap
    }
  }
  return near
}
export function trioKick(g, s, p) {
  if (!s?.trio || s.kind !== 'baron') return false
  const b = nearBomb(s.trio, p)
  if (!b) return false
  // Reserve the visible bomb before player physics changes the distance.
  // A second kick on this same frame never consumes a second spring.
  b.seat ??= p.id
  return true
}
function mineY(m, x) {
  return m.base - m.rise * sin(PI * unit(x / 512))
}
function bombing(g, s, e, a) {
  const t = s.trio,
    at = clock(s)
  const pass = unit(at / t.end)
  fly(e, mix(t.x, t.to, ease(pass)), mix(t.y, 81, ease(unit(pass * 3))) + sin(PI * pass) * 12, a.dt)
  e.wind = unit(at / t.fuse)
  e.open = 0
  for (const m of t.mines) {
    if (at < m.start || m.gone) continue
    m.x = m.from + (at - m.start) * m.speed * m.dir
    m.y = mineY(m, m.x)
    if (m.x < -23 || m.x > 535) {
      if (m.winch) {
        m.winch = false
        m.returning = true
        m.dir *= -1
        m.x = m.from = m.dir > 0 ? -23 : 535
        m.start = at + 0.96
        m.speed = 525
        m.y = m.base = 219
        m.rise = m.riseBack
        // The return snaps the chain where its target last stood.
        // Anchor the blast to the preview until the head reaches it.
        const pilot = g.players[m.seat]
        const x = clamp(pilot.x + clamp(pilot.vx * 0.32, -50, 50), 60, 452)
        m.snap = { x, y: mineY(m, x), r: 76 }
        m.tail = false
        a.sound(g, 'warning', m.from)
        continue
      }
      m.gone = true
    }
    if (m.snap && (m.x - m.snap.x) * m.dir >= 0) {
      const q = m.snap
      m.gone = true
      a.ring(g, q.x, q.y, q.r, red)
      a.burst(g, q.x, q.y, gold, 14)
      a.sound(g, 'blast', q.x)
      for (const p of crew(g))
        if (!(t.burnt & (1 << p.id)) && dist(p, q) < q.r) {
          t.burnt |= 1 << p.id
          a.hurt(g, p, q.x, 2)
        }
      t.end = min(t.end, at + 0.33)
      continue
    }
    for (const p of crew(g))
      if (!(t.burnt & (1 << p.id)) && dist(p, m) < 24) {
        t.burnt |= 1 << p.id
        a.hurt(g, p, m.x, s.normal ? 1 : 2)
      }
  }
  for (const b of t.bombs) {
    if (b.spent) continue
    if (b.seat != null && !b.back) {
      const p = g.players[b.seat]
      p.kickBuf = p.target = 0
      p.springs--
      p.dashCD = 0.48
      g.spent = (g.spent || 0) + 1
      b.back = { x: b.px, y: b.py, start: at }
      chainBlast(g, t, b, e, p, a)
      if (t.bombs.every((q) => q.seat != null)) win(s, p)
      a.sound(g, 'chain', p.x)
      a.ring(g, b.px, b.py, 23, mint)
    }
    if (b.back) {
      const u = unit((at - b.back.start) / 0.45)
      b.px = mix(b.back.x, e.x, u)
      b.py = mix(b.back.y, e.y + 21, u) - 42 * sin(PI * u)
      if (u === 1) {
        b.spent = true
        e.flash = 1
        a.sound(g, 'blast', e.x)
        a.burst(g, b.px, b.py, mint, 17)
        a.ring(g, b.px, b.py, 35, mint)
      }
      continue
    }
    const u = unit(at / (t.fuse * 0.62))
    b.px = mix(t.x, b.x, ease(u))
    b.py = mix(t.y + 24, b.y, u * u)
    if (at >= t.fuse) {
      b.spent = true
      a.sound(g, 'blast', b.x)
      a.burst(g, b.x, b.y, gold, 19)
      a.ring(g, b.x, b.y, b.r, red)
      for (const p of crew(g))
        if (!(t.burnt & (1 << p.id)) && dist(p, b) <= b.r) {
          t.burnt |= 1 << p.id
          a.hurt(g, p, b.x, t.force)
        }
    }
  }
  // Split casings actually roll along the track. The visible fragments
  // pass through teammates already caught by the initial explosion.
  for (const f of t.fragments) {
    if (at < f.start || f.gone) continue
    f.x = f.from + f.dir * (at - f.start) * f.speed
    if (f.x < 0 || f.x > 512 || at > t.end - 0.09) {
      f.gone = true
      a.burst(g, f.x, f.y, orange, 4)
      continue
    }
    for (const p of crew(g))
      if (!(t.burnt & (1 << p.id)) && dist(f, p) < 18) {
        t.burnt |= 1 << p.id
        a.hurt(g, p, f.x, 1)
      }
  }
}

function wheelY(t, x) {
  const u = PI * unit((x - 30) / 452)
  return t.rail - t.hop * (t.curve ? sin(2 * u) ** 2 : sin(u))
}

// The upper rack unlocks in response to height or sustained flight. Commit both
// rails before the windup. A lost brother leaves a spare cutter in his
// rack, never a second health bar. No steering or loadout checks.
function couple(g, s, t, pilots, active, bend) {
  // The double rail is reserved for Hard and Overtime even when an
  // Express crew has reached the last set of attacks on Normal.
  if (g.difficulty < 2) return
  const height = pilots.length > 1 ? min(pilots[0].y, pilots[1].y) : pilots[0].y
  if (height >= 98 && !pilots.some((p) => intel(g, p)?.air > 0.46)) return
  const other = g.foes.find((w) => w !== active && w.boss && w.kind === 'twins' && w.hp > 0)
  // Leave the center open even where both curves turn inward. Clear
  // the vertical cutters before either horizontal collision goes live.
  t.rail = 216
  t.hop = bend < 0.42 ? 0 : 32
  t.wind = max(t.wind, t.aux.start + 0.54)
  const x = 512 - t.origin
  const y = height <= 74 ? 57 : 79
  const bank = s.index >= 2 && (t.turn === 1 || bend > 0.59 || s.index >= 4)
  t.tandem = { uid: other?.uid, x, y, rail: y, bend: y === 57 ? 6 : -21, bank }
}

function upperY(t, x) {
  const b = t.tandem
  return b.rail + b.bend * sin(PI * unit((x - 30) / 452))
}

function pressCut(pilots, rising, start) {
  const blades = []
  for (const p of pilots) {
    const x = clamp(p.x + clamp(p.vx * 0.25, -38, 38), 28, 484)
    // A pair starting close together gets a single, escapable cut.
    if (blades.every((b) => abs(b.x - x) > 142)) blades.push({ x, y: rising ? 235 : 42 })
  }
  return { blades, start, rising, hit: 0 }
}

function pressStep(g, t, at, a) {
  const q = t.aux
  if (at < q.start) return
  if (!q.started) {
    q.started = true
    a.sound(g, 'dash', q.blades[0].x)
  }
  for (const b of q.blades) {
    b.y = (q.rising ? 235 : 42) + (q.rising ? -1 : 1) * (at - q.start) * 438
    if (b.y < 32 || b.y > 244) continue
    for (const p of crew(g)) {
      if (q.hit & (1 << p.id) || dist(p, b) > 28) continue
      q.hit |= 1 << p.id
      a.hurt(g, p, b.x, t.force)
    }
  }
  if (at >= q.start + 0.49) t.aux = null
}

function rimStep(g, t, at, a) {
  const r = t.rim
  if (!r.rays.length && at >= r.at - 1.01) {
    // A broken rim sheds one tooth down the length of the rail. The
    // others leave along the sight lines to the pilots and their ledges.
    const register = (theta, x = r.x, y = r.y) => {
      const dx = cos(theta),
        dy = sin(theta)
      if (r.rays.some((v) => v.ox === x && v.dx * dx + v.dy * dy > 0.994)) return
      r.rays.push({ dx, dy, x, y, ox: x, oy: y })
    }
    register(t.dir > 0 ? PI : 0)
    // A split trades the fan for one ceiling return. Both bumpers
    // light up a second early. All teeth share one hit per seat.
    const split = t.tandem?.bank
    if (split) register(t.dir > 0 ? 0 : PI, t.origin, 46)
    for (const p of crew(g)) {
      // Cross the two marked trajectories. Give a cornered pilot
      // the longer approach from the opposite bumper.
      if (split && (p.x - 256) * t.dir > 0) {
        register(atan2(p.y - 46, p.x - t.origin), t.origin, 46)
        continue
      }
      const theta = atan2(p.y - r.y, p.x - r.x)
      register(theta)
      if (split) continue
      register(atan2((p.stand ? p.y : 232) - r.y, p.x - r.x))
      register(theta + t.dir * 0.21)
      if (g.players.length === 1) register(theta - t.dir * 0.21)
    }
    a.sound(g, 'warning', r.x)
  }
  if (at < r.at) return
  if (!r.shattered) {
    r.shattered = true
    r.hit = 0
    a.sound(g, 'slam', r.x)
    a.burst(g, r.x, r.y, gold, 10)
    if (t.tandem?.bank) a.burst(g, t.origin, 46, red, 6)
  }
  for (const v of r.rays) {
    v.x = v.ox + v.dx * (at - r.at) * r.speed
    v.y = v.oy + v.dy * (at - r.at) * r.speed
    if (v.x < 0 || v.x > 512 || v.y < 31 || v.y > 244) continue
    for (const p of crew(g)) {
      if (r.hit & (1 << p.id) || dist(p, v) > 20) continue
      r.hit |= 1 << p.id
      a.hurt(g, p, v.x, r.heavy ? 2 : 1)
    }
  }
}

// Buzz Brothers. The top is a springboard. A pilot descending through
// the mint crown buckles the axle and sends the wheel skidding away.
function cut(g, s, e, a) {
  const t = s.trio,
    at = clock(s)
  const wheel = g.foes.find((w) => w.uid === t.uid)
  const lead = ease(unit(at / (t.wind * 0.75)))
  const u = unit((at - t.wind) / t.run)
  const twin = t.tandem
  if (twin && !twin.jammed) {
    twin.x = 512 - t.origin - t.dir * 452 * u
    twin.y = upperY(t, twin.x)
  }
  for (const b of t.park) {
    const q = g.foes.find((w) => w.uid === b.uid)
    // Hoist the disabled wheel once. Its wreck should neither cover
    // the live saw nor cross the arena on each change of direction.
    const rack = q.hp > 0 ? 512 - t.origin : b.x < 256 ? 32 : 480
    if (twin && twin.uid === q.uid)
      fly(q, mix(b.x, twin.x, lead), mix(b.y, twin.y, lead), a.dt)
    else fly(q, mix(b.x, rack, lead), mix(b.y, 69, lead), a.dt)
    q.wind = 0
  }
  if (t.aux) pressStep(g, t, at, a)
  if (t.rim) rimStep(g, t, at, a)
  if (t.crash) {
    const j = unit((at - t.crash.at) / 0.58)
    fly(
      wheel,
      mix(t.crash.x, 512 - t.origin, ease(j)),
      mix(t.crash.y, 216, j) - 34 * sin(PI * j),
      a.dt,
    )
    wheel.wind = 0
    wheel.open = 1
    return
  }
  const x = mix(t.x, t.origin, lead) + t.dir * 452 * u
  fly(wheel, x, mix(t.y, wheelY(t, x), lead), a.dt)
  wheel.wind = unit(at / t.wind)
  if (at < t.wind || u >= 1) return
  if (at - a.dt < t.wind) a.sound(g, 'dash', wheel.x)
  let jumper
  for (const p of crew(g)) {
    if (p.ground || p.vy < 0 || t.touched & (1 << p.id)) continue
    const top = wheel.y - p.y
    if (abs(p.x - wheel.x) <= 40 && top >= 22 && top <= 65) {
      jumper ??= p
      p.vy = -223
      p.cut = true
      p.slam = false
      p.airJump = 0
    }
  }
  if (jumper) {
    win(s, jumper)
    crushHub(g, t, wheel, jumper, a)
    if (twin) {
      a.burst(g, twin.x, twin.y, mint, 9)
      a.ring(g, twin.x, twin.y, 33, mint)
      twin.jammed = true
    }
    t.rim = null
    if (t.aux) {
      for (const b of t.aux.blades) a.burst(g, b.x, b.y, mint, 6)
      t.aux = null
    }
    t.crash = { at, x: wheel.x, y: wheel.y }
    t.end = at + 0.7
    wheel.flash = 1
    a.ring(g, wheel.x, wheel.y, 35, mint)
    a.burst(g, wheel.x, wheel.y, gold, 16)
    a.sound(g, 'slam', wheel.x)
    return
  }
  for (const p of crew(g)) {
    if (t.touched & (1 << p.id)) continue
    if (hypot(p.x - wheel.x, p.y - wheel.y) < (s.last ? 38 : 33)) {
      t.touched |= 1 << p.id
      a.hurt(g, p, wheel.x, t.force)
    } else if (twin && dist(p, twin) < 34) {
      t.touched |= 1 << p.id
      a.hurt(g, p, twin.x, t.force)
    }
  }
}

// Marshal. Counter or dodge. Sight lines are locked at the toss and the
// hit test uses their exact lengths, including the short end near a wall.
function inSight(t, l, p) {
  const dx = p.x - t.coin.x,
    dy = p.y - t.coin.y
  const u = clamp(dx * l.u + dy * l.v, 0, l.d)
  return hypot(dx - u * l.u, dy - u * l.v) < (t.redAt && !t.relocked ? t.scatter : 14)
}
function drawGun(g, s, e, a) {
  const t = s.trio,
    at = clock(s)
  const u = unit(at / ((t.redAt || t.toss) * 0.72))
  fly(e, mix(t.x, t.to, ease(u)), mix(t.y, 212, u) - 67 * sin(PI * u), a.dt)
  e.face = t.dir
  e.angle = atan2(t.coin.y - e.y - 7, t.coin.x - e.x - 8 * e.face)
  e.wind = unit(at / t.toss)
  for (const b of t.banks)
    if (!b.done && at >= b.impact) {
      b.done = true
      a.sound(g, 'rail', b.x)
      a.burst(g, b.x, b.y, red, 9)
      a.ring(g, b.x, b.y, b.radius, red)
      if (t.skip && b === t.banks[0]) {
        const pilots = crew(g)
        const p = pilots[(s.index + t.turn) % pilots.length]
        if (p) {
          // Once the pilot has left the first mark, the coin can bank
          // beyond that dodge and roll back. The dotted path and the
          // arrows are fixed together for the whole flight.
          const drift = Math.sign(p.x - b.x) || side(p.x)
          const bankSide = p.x < 148 ? 1 : p.x > 364 ? -1 : drift
          const cross = abs(p.x - b.x) > 40 || decide(g, s, 'bank side') < 0.38
          const x = clamp(
            p.x +
              (cross
                ? bankSide * (89 + decide(g, s, 'bank lead') * 28)
                : clamp(p.vx * 0.21, -37, 37)),
            32,
            480,
          )
          const y = p.stand ? clamp(p.y, 105, 221) : 218
          const impact = at + 0.94 + decide(g, s, 'hang') * 0.18
          const roll = cross ? -bankSide : x < 155 ? 1 : x > 357 ? -1 : Math.sign(p.vx) || side(x)
          const skip = {
            x,
            y,
            impact,
            radius: 64,
            from: b.x,
            top: b.y,
            height: min(98, b.y - 45),
            start: at,
            roll,
          }
          t.banks.push(skip)
          t.rollCoin = skip
          t.end = max(t.end, impact + 0.62)
          a.sound(g, 'warning', x)
        }
      }
      for (const p of crew(g))
        if (!(t.hit & (1 << p.id)) && dist(b, p) <= b.radius) {
          t.hit |= 1 << p.id
          a.hurt(g, p, b.x, s.normal ? 1 : 2)
        }
    }
  if (t.rollCoin?.done) {
    const k = t.rollCoin
    const age = at - k.impact
    if (age < 0.54) {
      const x = k.x + k.roll * age * 328
      for (const p of crew(g))
        if (!(t.hit & (1 << p.id)) && hypot(x - p.x, k.y - p.y) < 23) {
          t.hit |= 1 << p.id
          a.hurt(g, p, x, 2)
        }
    }
  }
  if (t.redAt && !t.fanned && at >= t.redAt) {
    t.fanned = true
    a.sound(g, 'rail', e.x)
    a.burst(g, t.coin.x, t.coin.y, red, 8)
    for (const p of crew(g))
      if (t.lines.some((l) => inSight(t, l, p))) {
        t.hit |= 1 << p.id
        a.hurt(g, p, t.coin.x, t.force)
      }
  }
  if (t.fanned && !t.relocked && at >= t.redAt + 0.16) {
    t.relocked = true
    sights(t, crew(g))
  }
  if (at < t.toss) return
  if (!t.online) {
    t.online = true
    a.sound(g, 'select', t.coin.x)
    // The rendered mint frame must precede any qualifying press.
    return
  }
  if (t.fired) return
  for (const p of crew(g))
    if (s.taps & (1 << p.id)) {
      const line = t.lines.find((l) => l.seats & (1 << p.id))
      if (line && !line.cut) {
        line.cut = true
        line.shot = { at, x: p.x, y: p.y }
        stealCoin(g, t, e, p, a)
        a.burst(g, t.coin.x, t.coin.y, mint, 11)
        a.sound(g, 'chain', p.x)
      }
      if (line && t.lines.every((l) => l.cut)) {
        win(s, p)
        e.flash = 1
        e.open = 1
      }
    }
  if (at < t.fire) return
  t.fired = true
  if (t.won) return
  a.sound(g, 'rail', e.x)
  a.burst(g, t.coin.x, t.coin.y, gold, 9)
  for (const p of crew(g))
    if (!(t.hit & (1 << p.id)) && t.lines.some((l) => !l.cut && inSight(t, l, p))) {
      t.hit |= 1 << p.id
      a.hurt(g, p, t.coin.x, t.force)
    }
}

export function trioTick(g, s, e, a) {
  if (!crew(g).length) return
  if (s.kind === 'baron') bombing(g, s, e, a)
  else if (s.kind === 'twins') cut(g, s, e, a)
  else drawGun(g, s, e, a)
  const t = s.trio
  if (clock(s) < t.end || !crew(g).length) return
  if (++t.turn < t.moves) open(g, s, e, a)
  else return s.winner || false
}

function bombCue(g, s) {
  const t = s.trio
  const calls = []
  const at = clock(s)
  for (const p of crew(g)) {
    const atRisk = t.bombs.find((b) => !b.back && !b.spent && dist(b, p) <= b.r + 8)
    if (nearBomb(t, p) && !p.kickHeld) calls[p.id] = 'KICK'
    else if (!atRisk) calls[p.id] = 'CLEAR'
    else if (!t.spike && p.springs && p.dashCD < max(0.07, t.fuse - at - 0.23)) calls[p.id] = 'WAIT'
    else {
      // Run towards unoccupied track, away from the other seat's charge.
      let best = Infinity,
        dir = side(p.x)
      for (const b of t.bombs)
        for (const sign of [-1, 1]) {
          const x = b.x + sign * (b.r + 10)
          if (
            x < 8 ||
            x > 504 ||
            t.bombs.some((q) => !q.back && hypot(q.x - x, q.y - p.y) <= q.r + 4)
          )
            continue
          const score = abs(p.x - x)
          if (score < best) {
            best = score
            dir = Math.sign(x - p.x)
          }
        }
      calls[p.id] = dir < 0 ? 'GO LEFT' : 'GO RIGHT'
    }
  }
  let rolling = false
  for (const p of crew(g)) {
    if (!(calls[p.id] === 'CLEAR' || calls[p.id] === 'WAIT') || p.y < 210 || t.burnt & (1 << p.id))
      continue
    for (const f of t.fragments) {
      const eta = f.start - at + ((p.x - f.from) * f.dir) / f.speed
      if (
        !f.gone &&
        (p.x - f.from) * f.dir > 0 &&
        eta > 0 &&
        eta < 0.72 &&
        at + eta < t.end - 0.09
      ) {
        calls[p.id] = 'JUMP'
        rolling = true
      }
    }
  }
  const back = t.bombs.every((b) => b.back)
  const spent = t.bombs.every((b) => b.spent || b.back)
  const mines = t.mines.filter((m) => !m.gone)
  for (const m of mines) {
    for (const p of crew(g)) {
      const eta = m.start - at + ((p.x - m.from) * m.dir) / m.speed
      if (m.snap && dist(p, m.snap) < m.snap.r + 10) {
        calls[p.id] =
          p.x < 110 ? 'GO RIGHT' : p.x > 402 ? 'GO LEFT' : p.x < m.snap.x ? 'GO LEFT' : 'GO RIGHT'
        continue
      }
      if (eta > 0 && eta < 0.55 && abs(p.y - mineY(m, p.x)) < 29 && calls[p.id] !== 'KICK')
        calls[p.id] = p.stand ? 'DROP' : 'JUMP'
    }
  }
  if (mines.length && at < t.end - 0.12)
    return {
      action: mines[0].returning
        ? 'RETURNING MINE'
        : mines[0].base < 200
          ? 'DROP UNDER MINES'
          : mines[0].rise > 35
            ? 'WATCH THE ARC'
            : mines.length > 1
              ? 'JUMP TOWARD MINES'
              : 'MIND THE MINE',
      calls,
      progress: mines[0].returning ? unit(1 - (mines[0].start - at) / 0.96) : unit(at / t.fuse),
      tone: calls.includes('KICK') ? mint : cream,
    }
  return {
    action: rolling
      ? 'JUMP THE SHELLS'
      : back
        ? 'DIRECT HIT'
        : spent && t.roll
          ? 'SPLIT SHELL'
          : spent
            ? 'OPEN FIRE'
            : t.spike
              ? 'DODGE THE SPIKES'
              : calls.includes('KICK')
                ? 'KICK NOW'
                : 'KICK OR DODGE',
    calls,
    progress: unit(at / t.fuse),
    tone: back || calls.includes('KICK') ? mint : cream,
  }
}
function sawCue(g, s) {
  const t = s.trio,
    at = clock(s)
  const calls = []
  for (const p of crew(g)) {
    const eta = t.wind - at + ((p.x - t.origin) * t.dir * t.run) / 452
    const blade = t.aux?.blades.find(
      (b) => abs(p.x - b.x) < 48 && (p.y - b.y) * (t.aux.rising ? -1 : 1) >= -30,
    )
    if (blade) {
      const dx = p.x - blade.x
      const dir = p.x < 94 ? 1 : p.x > 418 ? -1 : abs(dx) > 8 ? Math.sign(dx) : t.dir
      calls[p.id] = dir < 0 ? 'GO LEFT' : 'GO RIGHT'
      continue
    }
    const upper = t.wind - at + ((512 - t.origin - p.x) * t.dir * t.run) / 452
    const back = t.tandem?.bank && t.rim?.rays.length
      ? t.rim.at - at + ((p.x - t.origin) * t.dir) / t.rim.speed : -1
    if (t.crash) calls[p.id] = 'FIRE'
    else if (back >= 0 && back <= 0.85 && p.y < 70) calls[p.id] = 'DROP'
    else if (t.tandem && upper >= 0 && p.y < upperY(t, p.x) + 40)
      calls[p.id] = upper <= 0.98 ? 'DROP' : 'WAIT'
    else if (t.rim?.rays.length && (eta < 0 || t.rim.shattered)) {
      // Movement and recoil both let the pilot slip between the spokes.
      // Leave their local marker free so the flight path stays visible.
      calls[p.id] = ''
    } else if (eta < 0 || abs(wheelY(t, p.x) - p.y) > 40)
      calls[p.id] = t.tandem && t.rim?.rays.length ? '' : 'CLEAR'
    else if (eta > 0.85) calls[p.id] = 'WAIT'
    else if (p.ground) calls[p.id] = 'JUMP'
  }
  // A single landing can put JUMP on one pilot for just a frame.
  // Keep the shared instruction and countdown on the active hazard.
  const shatter = t.rim?.rays.length
  return {
    action: t.crash
      ? 'AXLE JAMMED'
      : shatter
        ? 'DODGE THE SHARDS'
        : t.aux
          ? 'DODGE THE CUTTERS'
          : t.tandem ? 'STOMP THE LOW SAW' : 'STOMP THE SAW',
    calls,
    progress: shatter ? unit(1 - (t.rim.at - at) / 1.01) : unit(at / (t.aux?.start || t.wind)),
    tone: t.crash ? mint : shatter && t.rim.heavy ? red : cream,
  }
}
function coinCue(g, s) {
  const t = s.trio
  const calls = []
  if (t.redAt && !t.fanned) {
    for (const p of crew(g)) {
      const l = t.lines.find((l) => inSight(t, l, p))
      if (!l) calls[p.id] = 'CLEAR'
      else if (abs(l.u) > 0.6 && p.ground) calls[p.id] = t.redAt - clock(s) > 0.66 ? 'WAIT' : 'JUMP'
      else calls[p.id] = p.x < 256 ? 'GO RIGHT' : 'GO LEFT'
    }
    return { action: 'DODGE THE RED SHOT', calls, progress: unit(clock(s) / t.redAt), tone: cream }
  }
  for (const p of crew(g)) {
    const beam = t.lines.find((l) => l.seats & (1 << p.id))
    if (t.fired || beam?.cut || !beam) calls[p.id] = 'CLEAR'
    else if (p.fireHeld) calls[p.id] = 'RELEASE'
    else calls[p.id] = t.online ? 'TAP FIRE' : 'WAIT'
  }
  const rolling = t.rollCoin
  if (rolling?.done && clock(s) - rolling.impact < 0.54) {
    for (const p of crew(g)) {
      const dx = (p.x - rolling.x) * rolling.roll
      if (dx > 0 && dx < 200 && abs(p.y - rolling.y) < 29) calls[p.id] = p.stand ? 'DROP' : 'JUMP'
    }
    return {
      action: 'ROLLING COIN',
      calls,
      progress: unit((clock(s) - rolling.impact) / 0.54),
      tone: cream,
    }
  }
  const live = t.banks.find((b) => !b.done)
  if (live) {
    for (const p of crew(g))
      if (
        t.banks.some((b) => !b.done && dist(p, b) < b.radius + 13) &&
        calls[p.id] !== 'TAP FIRE'
      ) {
        calls[p.id] = p.stand ? 'DROP' : p.ground && live.impact - clock(s) < 0.67 ? 'JUMP' : 'MOVE'
      }
    return {
      action: live.start
        ? 'SECOND BOUNCE'
        : t.online && !t.won
          ? 'DODGE AND TAP'
          : 'DODGE THE COIN',
      calls,
      progress: unit((clock(s) - (live.start || 0)) / (live.impact - (live.start || 0))),
      tone: t.online && !t.won ? mint : cream,
    }
  }
  // The meter follows the toss, then drains over the actual counter window.
  return {
    action: t.won ? 'DISARMED' : t.fired ? 'RICOCHET' : 'TAP FIRE ON MINT',
    calls,
    progress: t.online ? unit((t.fire - clock(s)) / t.glint) : unit(clock(s) / t.toss),
    tone: (t.online && !t.fired) || t.won ? mint : cream,
  }
}
export function trioCue(g, s, e) {
  if (s.kind === 'baron') return bombCue(g, s)
  if (s.kind === 'twins') return sawCue(g, s)
  return coinCue(g, s)
}

// The fuse and flash change every tick, but each bomb's blast outline
// stays fixed. Store its visible scanlines separately from the colors.
const warnings = new WeakMap()
// Near the top and bottom of a blast the edge can move twelve pixels
// between rows. Bridge that distance along the inside of the circle.
function rimStart(r, j, w) {
  const y = abs(j)
  return y < w ? w : round(Math.sqrt(max(0, r * r - (y + 1) ** 2)))
}
function blastOutline(c, b, r, lo, hi, charged) {
  const { x, y } = b
  let shape = warnings.get(b)
  if (!shape || x !== shape.x || y !== shape.y || r !== shape.r) {
    const rim = new Path2D(),
      light = new Path2D(),
      spans = []
    for (let j = lo; j <= hi; j++) {
      const w = round(Math.sqrt(r * r - j * j))
      const start = rimStart(r, j, w)
      spans.push(w)
      for (const sign of [-1, 1]) {
        const u = round(x) + (sign < 0 ? -w : start)
        rim.rect(u - 1, round(y + j), w - start + 3, 1)
        light.rect(u, round(y + j), w - start + 1, 1)
      }
    }
    shape = { x, y, r, spans, rim, light }
    warnings.set(b, shape)
  }
  c.fillStyle = charged ? '#f3215254' : '#bc144b38'
  for (let j = lo; j <= hi; j++) {
    const w = shape.spans[j - lo]
    c.fillRect(round(x - w), round(y + j), w * 2 + 1, 1)
  }
  c.fillStyle = dark
  c.fill(shape.rim)
  c.fillStyle = charged ? cream : red
  c.fill(shape.light)
}

// Clip the warning at the deck. It remains the actual circular blast,
// even when a hanging bomb is almost up against a wall.
function radius(c, b, charged, r = b.r) {
  const lo = max(-r, 35 - round(b.y)),
    hi = min(r, 244 - round(b.y))
  if (typeof Path2D === 'function' && typeof c.fill === 'function' && c.globalAlpha === 1) {
    blastOutline(c, b, r, lo, hi, charged)
  } else
    for (let y = lo; y <= hi; y++) {
      const w = round(Math.sqrt(r * r - y * y))
      const start = rimStart(r, y, w)
      rect(c, b.x - w, b.y + y, w * 2 + 1, 1, charged ? '#f3215254' : '#bc144b38')
      const left = b.x - w, right = b.x + start, width = w - start + 1
      rect(c, left - 1, b.y + y, width + 2, 1, dark)
      rect(c, right - 1, b.y + y, width + 2, 1, dark)
      rect(c, left, b.y + y, width, 1, charged ? cream : red)
      rect(c, right, b.y + y, width, 1, charged ? cream : red)
    }
  for (let i = 0; i < 28; i++) {
    const a = (i * PI) / 14
    const x = round(b.x + (r - 5) * cos(a)),
      y = round(b.y + (r - 5) * sin(a))
    if (y > 35 && y < 243) rect(c, x - 1, y - 1, 3, 3, charged ? gold : orange)
  }
}
// A pilot can land squarely over a bomb, hiding its whole face. Swing
// the live boot out on a short arm. Keep the corners on the real charge.
function bombBoot(c, x, y, at, ready, players) {
  const covered = (u, v) => players.some((p) => p.hp && abs(p.x - u) < 26 && abs(p.y - v) < 19)
  if (ready && covered(x, y)) {
    for (const d of [side(x), -side(x)]) {
      const u = x + d * 27, v = y - 18
      if (u < 11 || u > 500 || covered(u, v)) continue
      line(c, x - 2, y - 2, u - 2, v - 2, dark, 5)
      line(c, x, y, u, v, ready)
      disk(c, u, v, 10, dark)
      disk(c, u, v, 8, ready)
      disk(c, u, v, 7, shadow)
      kickStamp(c, u, v, at, ready)
      return
    }
  }
  kickStamp(c, x, y, at, ready)
}
function canister(c, b, at, fuse, ready, players) {
  const x = round(b.px),
    y = round(b.py)
  if (b.back) {
    for (const d of [-1, 1])
      line(c, x + d * 3, y + 6, x + d * 6, y + 15 + sin(at * 17) * 3, mint, 2)
  } else {
    const held = b.y < 200
    if (held) {
      for (const d of [-1, 1]) line(c, x + d * 11, y - 20, x + d * 4, y - 6, cream)
      for (let h = -12; h <= 12; h++) {
        const hgt = round(3 + 6 * Math.sqrt(1 - (h / 12) ** 2))
        rect(c, x + h, y - 18 - hgt, 1, hgt, dark)
        if (abs(h) < 12) rect(c, x + h, y - 17 - hgt, 1, hgt - 2, abs(h) < 5 ? cream : orange)
      }
    }
    // Leave enough wick to watch it burn once the charge reaches the deck.
    const left = unit(1 - at / fuse)
    const f = round(2 + 11 * unit(left / 0.55))
    rect(c, x - 2, y - 9 - f, 5, f + 5, dark)
    rect(c, x - 1, y - 8 - f, 3, f + 4, left < 0.2 ? red : orange)
    rect(c, x, y - 8 - f, 1, f + 4, gold)
    const h = 3 + round(sin(at * 38))
    rect(c, x - h, y - 9 - f, h * 2 + 1, 2, cream)
    rect(c, x - 1, y - 9 - f - h, 3, h * 2 + 1, gold)
  }
  if (b.spike) {
    for (let i = 0; i < 8; i++) {
      const dx = cos((i * PI) / 4 + at),
        dy = sin((i * PI) / 4 + at)
      line(c, x + dx * 10 - 2, y + dy * 10 - 2, x + dx * 15 - 1, y + dy * 15 - 1, dark, 4)
      line(c, x + dx * 10 - 1, y + dy * 10 - 1, x + dx * 15, y + dy * 15, red, 2)
    }
    disk(c, x, y, 12, dark)
    disk(c, x, y, 10, red)
    disk(c, x, y, 8, '#7b1c46')
    for (const d of [-1, 1]) line(c, x - 5, y - 1 + d * 4, x + 3, y - 1 - d * 4, cream, 3)
    return
  }
  disk(c, x, y, 11, dark)
  disk(c, x, y, 9, b.back ? mint : fuse - at < 0.42 ? red : gold)
  disk(c, x, y, 7, b.back ? '#14738c' : shadow)
  if (!b.back) {
    bombBoot(c, x, y, at, ready, players)
    if (ready) kickCorners(c, x, y, 14 + round(1.5 * sin(at * 8)), ready)
    return
  }
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 4; j++) rect(c, x - 6 + i * 5 + j, y + 2 - j, 3, 2, cream)
  rect(c, x - 5, y - 6, 5, 2, cream)
  rect(c, x + 6, y - 2, 2, 4, cream)
}
// The red rail has no landing pad. Use separate chevrons for the
// moving blade and dots for the return, even when both are armed.
function upperMarks(c, t, at) {
  const w = t.tandem
  const moving = at >= t.wind
  if (!t.crash && !t.rim?.shattered) {
    for (let i = 0; i < 25; i++) {
      const x = 6 + ((i * 21 - round(at * 42) * t.dir + 525) % 525)
      if ((w.x - x) * t.dir < 25) continue
      const y = upperY(t, x)
      for (const d of [-1, 1]) {
        line(c, x - t.dir * 3, y, x + t.dir * 2, y + 4 * d, dark, 4)
        line(c, x - t.dir * 2, y + 1, x + t.dir * 3, y + 1 + 4 * d, moving ? cream : red, 2)
      }
    }
    if (w.bank && t.rim?.rays.length) {
      const size = round((t.rim.at - at) * 10)
      ring(c, t.origin, 46, 9 + size, red, 2)
      ring(c, t.origin, 46, 5 + size, gold, 2)
    }
  }
  if (w.jammed) {
    if (w.uid != null) {
      const j = unit((at - t.crash.at) / 0.6)
      for (const d of [-1, 1])
        line(c, w.x + d * 24, w.y - 19, w.x + d * 24, w.y + 19 - j * 36, mint, 3)
    }
    return
  }
  if (w.uid != null) return
  // Only one brother left. The empty rack feeds a smaller red cutter.
  for (let j = 0; j < 10; j++) {
    const theta = (j * PI) / 5 - at * 12 * t.dir
    const x = w.x + 21 * cos(theta),
      y = w.y + 21 * sin(theta)
    rect(c, x - 4, y - 4, 9, 9, dark)
    rect(c, x - 3, y - 3, 6, 6, cream)
  }
  disk(c, w.x, w.y, 21, dark)
  ring(c, w.x, w.y, 17, red, 3)
  ring(c, w.x, w.y, 12, orange, 2)
  disk(c, w.x, w.y, 6, cream)
  disk(c, w.x, w.y, 3, shadow)
}
function sawMarks(c, t, at, e) {
  const rim = t.rim
  if (t.tandem) upperMarks(c, t, at)
  if (rim?.rays.length) {
    for (const v of rim.rays) {
      if (!rim.shattered) {
        for (let d = 24; d < 534; d += rim.speed === 391 ? 17 : 13) {
          const x = v.ox + v.dx * d,
            y = v.oy + v.dy * d
          if (x < 2 || x > 510 || y < 33 || y > 240) break
          rect(c, x - 2, y - 2, 5, 5, dark)
          rect(c, x - 1, y - 1, 3, 3, red)
        }
      } else if (v.y >= 31 && v.y <= 244) {
        const theta = at * 15
        for (let k = 0; k < 4; k++) {
          const x = v.x + 8 * cos(theta + (PI * k) / 2),
            y = v.y + 8 * sin(theta + (PI * k) / 2)
          rect(c, x - 3, y - 3, 7, 7, dark)
          rect(c, x - 2, y - 2, 5, 5, cream)
        }
        disk(c, v.x, v.y, 9, dark)
        disk(c, v.x, v.y, 7, red)
        disk(c, v.x, v.y, 3, gold)
      }
    }
    if (!rim.shattered) {
      ring(c, rim.x, rim.y, 9 + round((rim.at - at) * 16), red, 2)
      if (rim.heavy) ring(c, rim.x, rim.y, 5 + round((rim.at - at) * 16), gold, 2)
    }
  }
  if (t.aux) {
    const q = t.aux
    const dir = q.rising ? -1 : 1
    for (const b of q.blades) {
      const x = b.x,
        y = b.y
      for (let h = y + dir * 22; h > 33 && h < 240; h += dir * 18) {
        for (const d of [-1, 1]) line(c, x, h + 5 * dir, x + d * 6, h - dir, dark, 5)
        for (const d of [-1, 1]) line(c, x, h + 5 * dir, x + d * 6, h - dir, red, 2)
      }
      if (y < 33 || y > 243) continue
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4 + at * 9 * dir
        const u = x + 17 * cos(a),
          v = y + 17 * sin(a)
        rect(c, u - 4, v - 4, 9, 9, dark)
        rect(c, u - 3, v - 3, 6, 6, cream)
      }
      disk(c, x, y, 17, dark)
      ring(c, x, y, 14, red, 3)
      disk(c, x, y, 6, orange)
      disk(c, x, y, 3, dark)
    }
  }
  if (t.crash) {
    const dir = -t.dir
    const x = e.x + dir * 24
    for (let i = 0; i < 8; i++) {
      const d = (i * 13 + at * 96) % 68
      rect(c, x + dir * d, e.y + 23 - (i % 4) * d * 0.11, 5, 2, i % 2 ? gold : cream)
    }
    return
  }
  if (rim?.shattered) return
  const from = at < t.wind ? t.origin : e.x
  // A ripple runs up the tread before a low pass or shallow hop, including
  // before launch for a partner standing by the rack. It's tied to the
  // same speed as the axle so there's no guessed distance or player lock.
  const crest = t.rail === 216 ? treadLift(t, at) : null
  const overhead = t.rail === 155 && !t.hop && !t.tandem
  for (let i = 0; i < 38; i++) {
    const x = 6 + ((i * 14 + round(at * 42) * t.dir + 14 * 64) % 532)
    if ((x - from) * t.dir < 17) continue
    const track = wheelY(t, x)
    if (crest != null && abs(x - crest) < 35) continue
    if (overhead && i % 2) {
      // The high pass clears a grounded pilot. Use half of the existing
      // track marks to trace the bottom teeth and leave the deck empty.
      const y = track + 33
      rect(c, x - 2, y - 3, 11, 5, dark)
      rect(c, x, y - 2, 7, 2, red)
      rect(c, x + 2, y, 3, 1, cream)
      continue
    }
    rect(c, x - 1, track - 4, 8, 11, dark)
    for (let d = -4; d <= 4; d++)
      rect(c, x + 2 + t.dir * (2 - abs(d)), track + d, 3, 1, at >= t.wind ? cream : orange)
  }
}

function treadLift(t, at) {
  if (t.tandem || t.crash) return null
  if (t.rail === 155 ? t.hop : t.rail !== 216 || t.hop > 25) return null
  return t.origin + t.dir * 452 * (at - t.wind + 0.89) / t.run
}

// A little mint projection springs off the first tread once. Its visor
// and scarf follow the fall and rebound. It never rides the live saw.
function bouncePreview(c, x, top, lead, load, dir) {
  const u = (lead - 0.73) / (lead < 0.73 ? 0.33 : 0.24)
  if (abs(u) >= 1) return
  const feet = top - 3 - round(21 * abs(u) * (2 - abs(u)))
  if (feet < 50) return
  const face = -dir, X = x + round(16 * u * face)
  const head = feet - 13 + round(3 * load)
  // Fade out before the saw moves.
  const light = unit((1 - abs(u)) * 5)
  const before = c.globalAlpha
  c.globalAlpha = (before ?? 1) * light * 0.85
  rect(c, X - 6, head - 5, 13, 10, dark)
  rect(c, X - 8, head - 3, 17, 6, dark)
  rect(c, X - 4, head + 4, 9, feet - head - 5, dark)
  rect(c, X - 5, head - 4, 11, 8, mint)
  rect(c, X - 7, head - 2, 15, 4, mint)
  rect(c, X - 5 + face * 2, head - 2, 11, 5, shadow)
  rect(c, X - 3 + face * 3, head - 1, 7, 2, cream)
  rect(c, X - 4, head + 4, 9, 2, cream)
  const tail = head + 5 + round(u * 4)
  line(c, X - face * 4, head + 4, X - face * 12, tail, mint, 2)
  for (const d of [-1, 1]) {
    const shoe = X + d * (3 + round(2 * load))
    rect(c, shoe - 1, head + 6, 3, feet - head - 6, mint)
    rect(c, shoe - 2, feet - 2, 5, 2, cream)
  }
  c.globalAlpha = before ?? 1
}

// The spring rides on the axle, including the approach and the crash.
// Paint after both wheels so a hanging brother can't hide a high tread.
export function springboard(c, g) {
  const s = g.show, t = s.trio, at = clock(s)
  if (t.rim?.shattered || (!t.crash && at >= t.wind + t.run)) return
  const e = g.foes.find(q => q.uid === t.uid)
  if (!e || e.hp <= 0) return
  // Fold the tread up in front of the wheel. The first and last
  // ripples also cover the corners outside the ends of the rail.
  const crest = treadLift(t, at)
  if (crest != null && crest >= 24 && crest <= 488) {
    for (let i = -2; i <= 2; i++) {
      const X = round(crest) + 14 * i
      if (X < 6 || X > 505) continue
      // On a high pass only the side ledges are in the saw's way.
      // Leave the safe lane below it and the top platform alone.
      if (t.rail === 155 && !g.tiles.some(tile => abs(tile.y - t.rail) < 32 &&
          X >= tile.x && X <= tile.x + tile.w)) continue
      const lift = t.rail === 155 ? 19 : 13 + round(8 * unit((55 - min(X, 512 - X)) / 30))
      const Y = round(wheelY(t, X)) - lift + abs(i) * 4
      for (let d = -5; d <= 5; d++) rect(c, X + d, Y + abs(d) - 2, 3, 7, dark)
      for (let d = -5; d <= 5; d++) rect(c, X + d + 1, Y + abs(d), 1, 3, mint)
    }
  }
  const jam = t.crash ? (at - t.crash.at) / 0.3 : 0
  const lead = unit(at / t.wind)
  const spread = t.crash ? 1 - unit(jam) : ease(unit((lead - 0.25) * 3))
  if (!spread) return
  const x = round(e.x), y = round(e.y)
  const running = at >= t.wind && !t.crash
  const eligible = running && g.players.some(p => p.hp && !(t.touched & (1 << p.id)))
  const color = eligible ? mint : running || t.crash ? '#827a9a' : gold
  const width = round(8 + 19 * spread)
  // On approach the springs take a load and throw it straight back up.
  // The landing surface stays still relative to the teeth during the pass.
  const load = unit(1 - abs(lead - 0.73) / 0.13)
  const lift = t.crash ? unit(jam * 4) * spread : spread * (1 - load * load)
  const top = max(33, y - 30 - round(11 * lift))
  // A metal cowl covers the top teeth. The sides stay exposed.
  const cap = round(spread * 21)
  rect(c, x - cap, y - 29, cap * 2 + 1, 13, dark)
  rect(c, x - cap, y - 18, cap * 2 + 1, 3, shadow)
  rect(c, x - cap + 2, y - 21, cap * 2 - 3, 3, color)
  for (const sign of [-1, 1]) {
    const spring = x + sign * round(width * 0.55)
    rect(c, spring - 4, top + 5, 9, y - 14 - top, dark)
    rect(c, spring - 2, top + 5, 5, y - 16 - top, '#696584')
    for (let k = 0; k < 3; k++) {
      const h = top + 8 + round(k * (2 + 2 * lift))
      line(c, spring - 3, h + 1, spring + 3, h - 1, k === 2 ? color : cream, 2)
    }
    rect(c, spring - 5, y - 22, 11, 5, dark)
    rect(c, spring - 4, y - 21, 9, 2, color)
  }
  rect(c, x - width - 2, top - 2, width * 2 + 5, 10, dark)
  rect(c, x - width, top, width * 2 + 1, 2, color)
  rect(c, x - width, top + 2, width * 2 + 1, 4, eligible ? '#217f83' : shadow)
  rect(c, x - width + 2, top, width - 4, 1, cream)
  for (const sign of [-1, 1]) {
    rect(c, x + sign * (width - 2) - 1, top + 2, 3, 3, color)
    line(c, x + sign * 6, top + 2, x, top + 5, cream, 2)
  }
  if (!running && !t.crash && !s.index && !t.turn &&
      !g.players.some(p => p.hp && abs(p.x - x) < 42 && abs(p.y - top) < 54))
    bouncePreview(c, x, top, lead, load, t.dir)
  if (load > 0.32 || (t.crash && jam < 0.4)) for (const sign of [-1, 1])
    line(c, x + sign * 13, top - 4, x + sign * 18, top - 9, cream, 2)
}
function ray(c, x, y, X, Y, col) {
  const d = hypot(X - x, Y - y)
  for (let j = 0; j < d; j += 10) {
    const u = mix(x, X, j / d),
      v = mix(y, Y, j / d)
    rect(c, u - 2, v - 2, 5, 5, dark)
    rect(c, u - 1, v - 1, 3, 3, col)
  }
}
function coinMarks(c, t, at, e, players) {
  const { x, y } = t.coin
  for (const b of t.banks)
    if (!b.done) {
      const u = unit((at - (b.start || 0)) / (b.impact - (b.start || 0)))
      const spot = (i) => [mix(b.from, b.x, i), mix(b.top, b.y, i) - b.height * sin(i * PI)]
      const [cx, cy] = spot(u)
      for (let j = u; j < 1; j += 0.06) {
        const [X, Y] = spot(j)
        rect(c, X - 2, Y - 2, 5, 5, dark)
        rect(c, X - 1, Y - 1, 3, 3, orange)
      }
      radius(c, b, b.impact - at < 0.36, b.radius)
      disk(c, cx, cy, 11, dark)
      disk(c, cx, cy, 9, red)
      if (t.skip && b === t.banks[0]) ring(c, cx, cy, 12, cream, 1)
      ring(c, cx, cy, 6, gold, 2)
      const dx = 4 * cos(at * 12),
        dy = 4 * sin(at * 12)
      line(c, cx - dx, cy - dy, cx + dx, cy + dy, cream, 2)
    }
  const k = t.rollCoin
  if (k && at - k.impact < 0.54) {
    const roll = max(0, at - k.impact) * 328
    for (let i = max(roll, 59); i < 178; i += 15) {
      const X = k.x + i * k.roll
      for (let j = -4; j <= 4; j++) rect(c, X - k.roll * abs(j), k.y + j, 3, 1, gold)
    }
    if (k.done) {
      const X = k.x + roll * k.roll
      disk(c, X, k.y, 15, dark)
      disk(c, X, k.y, 12, red)
      ring(c, X, k.y, 9, gold, 2)
      const dx = 6 * sin(roll * 0.1),
        dy = 6 * cos(roll * 0.1)
      line(c, X - dx, k.y - dy, X + dx, k.y + dy, cream, 3)
    }
  }
  const fired = (t.fired && at < t.fire + 0.16) || (t.fanned && !t.relocked)
  if (!t.won && (!t.fired || fired)) {
    const mx = e.x + 8 * e.face + 29 * cos(e.angle),
      my = e.y + 7 + 29 * sin(e.angle)
    if (fired) line(c, mx, my, x, y, gold, 2)
    else ray(c, mx, my, x, y, gold)
  }
  for (const l of t.lines) {
    if (l.cut) {
      if (at < l.shot.at + 0.16) line(c, l.shot.x, l.shot.y, x, y, mint, 2)
    } else {
      const X = x + l.u * l.d,
        Y = y + l.v * l.d
      if (fired) {
        line(c, x - 2, y - 2, X - 2, Y - 2, red, 5)
        line(c, x - 1, y - 1, X - 1, Y - 1, cream, 2)
      } else if (!t.fired) ray(c, x, y, X, Y, t.online ? cream : red)
      if (t.redAt && !t.relocked && t.scatter > 14) {
        // The outer pellets mark the full width of a late double draw.
        for (const sign of [-1, 1]) {
          const u = l.v * t.scatter * sign,
            v = -l.u * t.scatter * sign
          // A translucent red hairline disappears over the mesas. Keep
          // the hot edge on the exact pellet boundary until the relock.
          line(c, x + u - 1, y + v - 1, X + u - 1, Y + v - 1, fired ? cream : dark, 3)
          if (!fired) line(c, x + u, y + v, X + u, Y + v, red)
        }
        ring(c, x, y, t.scatter, red)
      }
    }
  }
  if (t.fired || t.won) return
  const u = unit(at / (t.redAt || t.toss))
  const cx = mix(t.x, x, u),
    cy = mix(t.y, y, u) - 77 * sin(PI * u)
  const w = t.online ? 9 : 2 + round(7 * abs(cos(PI * 3 * u)))
  const col = t.redAt && !t.fanned ? red : t.online ? mint : gold
  ring(c, x, y, 14, dark, 3)
  ring(c, x, y, 14, col)
  // The coin is edge-on three times before the full-face glint.
  for (let i = -9; i <= 9; i++) {
    const d = round(w * Math.sqrt(1 - (i * i) / 81))
    rect(c, cx - d - 2, cy + i, d * 2 + 5, 2, dark)
    rect(c, cx - d, cy + i, d * 2 + 1, 1, i > 5 ? orange : col)
  }
  if (t.online) {
    // Uncut traces flow toward the target. Its shutter opens on release.
    let cocked = false
    for (const p of players) {
      const ray = t.lines.find(l => !l.cut && (l.seats & (1 << p.id)))
      if (!ray || !p.hp) continue
      const ready = !p.fireHeld
      cocked ||= ready
      // A held shot bumps into the shutter and springs back. On release
      // the round travels in one direction with a bright nose.
      const beat = ((at - t.toss) * 3) % 1
      const d = 47 - round((ready ? beat : 1 - abs(beat * 2 - 1)) * 20)
      const offset = ray.seats === 3 ? (p.id ? 3 : -3) : 0
      const px = x + ray.u * d + ray.v * offset, py = y + ray.v * d - ray.u * offset
      line(c, px - 2, py - 2, px + ray.u * 7 - 2, py + ray.v * 7 - 2, dark, 5)
      line(c, px - 1, py - 1, px + ray.u * 7 - 1, py + ray.v * 7 - 1, seat(p), 3)
      if (ready) rect(c, px - 1, py - 1, 3, 3, cream)
    }
    bullseye(c, cx, cy, cocked)
    if (!cocked) {
      const gap = 1 + round(2 * abs(sin((at - t.toss) * PI * 3)))
      for (const side of [-1, 1]) {
        rect(c, cx + side * (gap + 2) - 1, cy - 1, 3, 3, orange)
        rect(c, cx + side * (gap + 1), cy - 1, 1, 3, cream)
      }
    }
  } else if (w >= 6) {
    for (let j = -5; j <= 5; j++) rect(c, cx - 3 + abs(j) * 0.6, cy + j, 7 - abs(j) * 1.2, 1, dark)
    rect(c, cx - 1, cy - 3, 3, 6, cream)
  }
  // The latch draws back during the toss, then closes around the
  // coin over the real counter window. A red fake never arms it.
  if (col === red || at < t.toss - 0.28) return
  const gap = t.online
    ? 10 + round(9 * unit((t.fire - at) / t.glint))
    : 16 + round(5 * unit(1 - (t.toss - at) / 0.28))
  for (const sign of [-1, 1]) {
    const dx = sign * (gap + 3)
    rect(c, x + dx - 4, y - 2, 9, 5, dark)
    rect(c, x - 2, y + dx - 4, 5, 9, dark)
    rect(c, x + dx - 3, y - 1, 7, 3, col)
    rect(c, x - 1, y + dx - 3, 3, 7, col)
    if (t.online) {
      rect(c, x + sign * gap - 1, y - 2, 2, 5, cream)
      rect(c, x - 2, y + sign * gap - 1, 5, 2, cream)
    }
  }
}
export function trioDraw(c, g, s, e) {
  const t = s.trio,
    at = clock(s)
  if (s.kind === 'baron') {
    for (const b of t.bombs) if (!b.spent && !b.back) radius(c, b, t.fuse - at < 0.42)
    const [a, b] = g.players
    const first = !a.kickHeld && nearBomb(t, a)
    const second = b && !b.kickHeld && nearBomb(t, b)
    for (const bomb of t.bombs)
      if (!bomb.spent) canister(c, bomb, at, t.fuse, kickTint(g.players, bomb === first, bomb === second), g.players)
    for (const m of t.mines)
      if (!m.gone) {
        const x = m.x + m.dir * 35 * ease(unit((m.start - at) / 0.21))
        // Stack the second mine over the first while both are reeled
        // in at the same wall. Both heads are visible before the drop.
        const y = m.tail ? m.y - 36 * unit((m.start - at) / 0.21) : m.y
        for (let i = 18; i < 512; i += 18)
          if ((i - x) * m.dir > 0 && (!m.snap || (i - m.snap.x) * m.dir < 0)) {
            for (let h = -3; h <= 3; h++) rect(c, i - m.dir * abs(h), mineY(m, i) + h, 3, 1, orange)
          }
        if (m.snap) radius(c, m.snap, abs(x - m.snap.x) < 195)
        const d = hypot(e.x - x, e.y - y)
        for (let i = 0; i < d; i += 8) {
          const U = i / d
          disk(c, mix(x, e.x, U), mix(y, e.y + 14, U), 3, dark)
          disk(c, mix(x, e.x, U), mix(y, e.y + 14, U), 2, shadow)
        }
        canister(c, { px: x, py: y, y: 221, spike: true }, at, t.end)
        if (m.winch || m.returning) ring(c, x, y, 16, m.returning ? red : gold, 2)
      }
    for (const f of t.fragments)
      if (!f.gone) {
        if (at < f.start) {
          for (const edge of [1, 0])
            for (let j = 0; j < 2; j++)
              for (let d = -4; d <= 4; d++) {
                const x = f.from + f.dir * (31 + 9 * j - abs(d))
                rect(c, x - edge, f.y + d - edge, 3 + edge * 2, 1 + edge * 2, edge ? dark : gold)
              }
        } else {
          for (let j = 0; j < 2; j++)
            for (let d = -3; d <= 3; d++)
              rect(c, f.x + f.dir * (19 + j * 8 - abs(d)), f.y + d, 3, 1, gold)
          disk(c, f.x, f.y, 9, dark)
          disk(c, f.x, f.y, 7, red)
          for (let k = 0; k < 3; k++) {
            const a = (k * PI * 2) / 3 + f.dir * at * 14
            line(c, f.x - 1, f.y - 1, f.x + 5 * cos(a), f.y + 5 * sin(a), cream, 2)
          }
        }
      }
  } else if (s.kind === 'twins') {
    for (const b of t.park) {
      if (t.tandem && t.tandem.uid === b.uid && at >= t.wind && !t.crash) continue
      const w = g.foes.find((q) => q.uid === b.uid)
      for (let y = 32; y < w.y - 20; y += 6) {
        rect(c, w.x - 3, y, 7, 6, dark)
        rect(c, w.x - 2, y, 5, 2, '#8794bd')
        rect(c, w.x - 1, y + 2, 3, 3, '#585478')
      }
    }
    sawMarks(
      c,
      t,
      at,
      g.foes.find((q) => q.uid === t.uid),
    )
  } else coinMarks(c, t, at, e, g.players)
}
