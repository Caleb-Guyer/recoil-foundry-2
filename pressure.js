import { intel, decide } from './instinct.js'
import { openingCars } from './onboarding.js'
import { rect, ring, disk, line, clamp, dark, cream, mint, red, gold } from './ink.js'
const { abs, max, min, hypot, sin, cos, round } = Math
// Fixed progression. Nothing here reads equipment, DPS, rank or previous clears.
export function tier(g) {
  const long = g.totalLegs === 24,
    crew = g.players.length > 1
  const [first, middle, end] = long ? [crew ? 4 : 7, 13, 19] : [crew ? 3 : 5, 6, 8]
  const normal = g.level < first ? 0 : g.level >= end ? 3 : g.level >= middle ? 2 : 1
  return Math.min(3, normal + (g.loop || 0))
}
export function veteran(g, uid) {
  const n = tier(g)
  if (!n) return false
  const step = Math.max(1, 6 - n - Math.floor((g.loop || 0) / 2))
  return (uid + g.level + (g.seed >>> 3)) % step === 0
}
// A bridge KO can come from a shot in mid-air or a missed jump. The
// camera also pushes fallen pilots forward when the survivor moves on.
// Keep the marker on visible deck in all three cases.
export function rescueX(g, x) {
  x = max(x, g.left)
  if (!g.gaps?.length) return x
  for (const gap of g.gaps) {
    const end = gap.x + gap.w
    if (x <= gap.x || x >= end) continue
    if (end > g.right || (x < gap.x + gap.w * 0.4 && gap.x > g.left + 25))
      return max(g.left, gap.x - 13)
    return min(g.right, end + 14)
  }
  return x
}

// The marker and the hold timer share the exact range and cost checks.
export function rescueState(g, fallen, donor) {
  if (!donor?.hp || (g.rescues && donor.hp <= 1)) return 'blocked'
  if (hypot(donor.x - fallen.x, donor.y - fallen.y) >= 34) return 'far'
  if (donor.flash > 0 || (g.rescues && donor.fireHeld)) return 'blocked'
  return 'ready'
}

// A knocked-out pilot can still help close the gap.
// Stop walking on contact, even if a key stays down. On paid rescues
// the donor must take the last step to opt in to spending a heart.
const paidStop = 38
export function moveToPartner(g, p, partner, move, dt, speed = 80) {
  p.vx = 0
  // The fire can travel faster than an ordinary crawl. Let the fallen
  // pilot keep up by actively steering toward the runner.
  const chase = g.job === 'escape' && !g.rescues
  if (!move || !partner?.hp || (p.revive && !chase)) return
  const dx = partner.x - p.x
  const room = abs(dx) - (g.rescues ? paidStop : 18)
  if (room <= 0 || dx * move <= 0) return
  const dir = Math.sign(dx)
  let x = clamp(p.x + dir * min(room, (chase ? 220 : speed) * dt * min(1, abs(move))), g.left, g.right)
  // Never use the camera's relocation rule as a way across a gap.
  for (const hole of g.gaps) {
    if (p.x <= hole.x && x > hole.x) x = hole.x
    if (p.x >= hole.x + hole.w && x < hole.x + hole.w) x = hole.x + hole.w
  }
  p.vx = (x - p.x) / dt
  p.x = x
  p.face = dir
  p.angle = dir > 0 ? 0 : Math.PI
}

// Free rescue once per leg. Another rescue is a deliberate transfer, never a source of new health.
export const reviveTime = 1.05
export function rescue(g, fallen, living, dt, a) {
  const donor = living.find((q) => q !== fallen && q.hp > 0)
  const transfer = g.rescues > 0
  const x = rescueX(g, fallen.x)
  // If the camera carries a marker across a hole, don't land on the
  // survivor and spend their heart. A direct fall keeps its own bank.
  if (transfer && donor && fallen.x < g.left && x > g.left && abs(x - donor.x) < paidStop)
    fallen.x = rescueX(g, min(g.right, donor.x + paidStop))
  else fallen.x = x
  if (rescueState(g, fallen, donor) !== 'ready') {
    fallen.revive = 0
    return
  }
  fallen.revive += dt
  if (fallen.revive + 1e-7 < reviveTime) return
  if (transfer) {
    donor.hp--
    a.pop(g, donor.x, donor.y - 32, '-1 HP', gold)
  }
  g.rescues = (g.rescues || 0) + 1
  donor.savesMade = (donor.savesMade || 0) + 1
  fallen.hp = min(fallen.max, transfer ? 1 : 2)
  delete fallen.downAt
  fallen.revive = 0
  fallen.inv = 1.15
  fallen.vy = fallen.vx = 0
  fallen.flash = 0
  a.sound(g, 'heal', fallen.x)
  a.ring(g, fallen.x, fallen.y, 24, mint)
}
// Keep attack ownership stable while an enemy commits. A distant charge is
// useless against a backliner, so melee still pursues the closer pilot.
export function markPilot(g, e, living) {
  if (living.length === 1) return living[0]
  const [a, b] = living
  if (!a.hp) return b
  if (!b.hp) return a
  const da = hypot(a.x - e.x, a.y - e.y),
    db = hypot(b.x - e.x, b.y - e.y)
  const near = da < db ? a : b
  if (g.level === 1) return near
  if (e.boss) {
    if (e.mode === 'idle' && e.lastMode !== 'idle') e.turnOwner = ((e.turnOwner ?? e.uid) + 1) % 2
    e.lastMode = e.mode
    return living[e.turnOwner ?? e.uid % 2]
  }
  const ranged = e.fly || e.kind === 'gunner' || e.kind === 'spore'
  if (ranged && e.mode === 'idle' && abs(da - db) < 228 && (e.fly || e.kind === 'gunner')) {
    const r = intel(g, a),
      q = intel(g, b)
    if (r && q && r.spread > 0.29) {
      // A stationary shooter behind a mobile partner can draw the next
      // ranged lock. Stagger the readers so the entire car never swaps.
      const cycle = e.turn || 0
      if (e.peek !== cycle) {
        e.peek = cycle
        const delta = r.fire - q.fire + (r.stationary - q.stationary) * 2.4
        e.focus = abs(delta) > 1.75 && decide(g, e, 'cover') < 0.66 ? (delta > 0 ? a.id : b.id) : -1
      }
      const owner = e.focus === a.id ? a : e.focus === b.id ? b : null
      if (owner && hypot(owner.x - e.x, owner.y - e.y) < 285) return owner
    }
  }
  if (ranged && abs(da - db) < 220) {
    const mark = living[(e.uid + g.level) % 2]
    if (hypot(mark.x - e.x, mark.y - e.y) < 315) return mark
  }
  return near
}
export function resolveBullet(g, b, living, a) {
  // Each marked volley and its moving walls share a single hit budget.
  const h = b.beat && g.guardian
  if (b.beat && b.beat !== h?.phrase?.key) {
    b.remove = true
    return
  }
  let victim = null,
    range = b.r + 7
  for (const p of living) {
    if (!p.hp || p.inv || p.dash > 0 || (h && h.struck & (1 << p.id))) continue
    // All side guns share the current rival warning. After a hit a pilot
    // cannot take more chip damage or intercept shots for a teammate.
    if (b.reply && g.show?.lost?.[p.id]) continue
    // Star Reader copies a single seat, including that pilot's shots.
    if (b.echoOf != null && b.echoOf !== p.id) continue
    const d = a.dist(p, b)
    if (d < range) {
      victim = p
      range = d
    }
  }
  if (victim) {
    if (h) h.struck |= 1 << victim.id
    a.hurt(
      g,
      victim,
      b.x,
      h?.phrase?.heavy ? 2 : 1,
      b.piercing ? 'return' : 'gold',
    )
    b.remove = true
  }
}
// A late veteran's core vents once. A kick spends a normal charge and
// converts it into a weapon. Staying clear or parrying works without charges.
export function armWreck(g, e, a) {
  const s = g.pressure
  if (
    !e.veteran ||
    !s ||
    s.tier < 2 ||
    s.fuse ||
    g.freight?.cable ||
    s.event ||
    s.cool > g.clock ||
    g.raidEvent ||
    g.mod === 'storm' ||
    g.job === 'vault' ||
    g.enemy.length > 5 ||
    e.x < g.left + 8 ||
    e.x > g.right - 10
  )
    return
  if (g.raid && g.raidAt - g.clock < 1.6) return
  if (g.incident?.t > 0 && g.incident.t < 1) return
  const dir = e.y >= 155 ? -1 : 1
  s.fuse = { uid: e.uid, x: e.x, y: e.y, dir, t: 0 }
  s.cool = g.clock + (s.tier === 3 ? 3.9 : 6.3)
  a.sound(g, 'warning', e.x)
}
function wreckTick(g, s, a) {
  const f = s.fuse
  if (!f) return
  const e = g.foes.find((e) => e.uid === f.uid)
  if (!e || !e.hot || e.x < g.left - 12 || e.x > g.right + 12) {
    s.fuse = null
    return
  }
  f.t += a.dt
  if (f.t < 1.1) return
  s.fuse = null
  s.at = max(s.at, g.clock + 0.5)
  e.hot = e.mark = 0
  a.burst(g, f.x, f.y, red, 12)
  a.sound(g, 'blast', f.x)
  for (let j = 0; j <= 4; j++) {
    const angle = (j * Math.PI) / 4
    g.enemy.push({ x: f.x, y: f.y, vx: cos(angle) * 174, vy: f.dir * sin(angle) * 174, r: 4, t: 0 })
  }
}
const cycles = [
  ['beam', 'charge', 'cannon'],
  ['cannon', 'beam', 'charge'],
  ['charge', 'cannon', 'beam'],
]
export function preparePressure(g, isBoss) {
  g.rescues = 0
  const n = tier(g)
  // Leave scripted set pieces in charge of their own rhythms.
  if (!n || isBoss || ['salvo', 'pulse', 'escape'].includes(g.job)) return null
  const rush = ['siege', 'duel', 'quarry'].includes(g.job)
  return {
    kind: 'patrol',
    tier: n,
    count: 0,
    overlap: 0,
    event: null,
    cycle: (g.seed + g.level + g.scene) % 3,
    at: rush ? 0.58 : 1.92 + (g.seed % 5) * 0.12,
  }
}
const targetY = (g, p) => clamp(p.y, 50 - g.lift, 229)
export const separation = 84
function signal(g, state, pilots, a, link) {
  // Introduce splitting once per early Easy room. Return to regular
  // patrol attacks that partners can dodge together after the first tell.
  const opening = g.difficulty === 0 && !g.practice && openingCars(g)
  if (opening && link) {
    link = !state.linked
    state.linked = true
  }
  const n = state.tier
  const lead = pilots[state.count % pilots.length]
  const r = intel(g, lead)
  let type = link ? 'link' : cycles[state.cycle][state.count % 3]
  if (r && !link) {
    // Pilots sprinting along the deck see a leading charge or have to
    // change stride. Campers and hovering pilots draw a lane attack.
    // The old cycle remains in the mix so baiting is never automatic.
    const roll = decide(g, state, 'reinforcement')
    if (roll < 0.78) {
      if (r.drift > 0.45 || r.slip) type = n >= 2 && roll < 0.48 ? 'posts' : 'charge'
      else if (r.air > 0.48) type = roll < 0.47 ? 'beam' : 'cannon'
      else if (r.stationary > 0.52 || r.fire > 5) type = roll < 0.48 ? 'charge' : 'beam'
      else if (r.spread > 0.4) type = roll < 0.34 ? 'posts' : 'cannon'
    }
    if (type === state.last) {
      const options = (n >= 2 ? ['beam', 'cannon', 'charge', 'posts'] : cycles[0]).filter(
        (k) => k !== type,
      )
      type = options[Math.floor(decide(g, state, 'switch') * options.length)]
    }
  }
  state.last = type
  const span = link ? (opening ? 1.7 : 1.35) : type === 'charge' ? 1.03 : type === 'cannon' ? 0.83 : 1.0
  const event = { type, t: 0, span, live: 0 }
  if (type === 'posts') {
    event.posts = []
    // Merge overlapping cutoffs rather than walling off a partner.
    const left = g.left + 25,
      right = g.right - 25
    for (const p of pilots) {
      const v = intel(g, p)
      const x = clamp(
        p.x + (v?.slip ? 54 * v.slip : clamp((v?.dx || 0) * 0.73, -64, 64)),
        left,
        right,
      )
      if (event.posts.every((a) => abs(a - x) > 113)) event.posts.push(x)
    }
    const first = event.posts[0]
    if (event.posts.length === 1 && n >= 2) {
      const sign = r.direction < 0 ? -1 : 1
      const x = first + 138 * sign
      const target = x < left || x > right ? first - 138 * sign : x
      if (target >= left && target <= right) event.posts.push(target)
    }
  } else if (type === 'beam') {
    event.lanes = [targetY(g, lead)]
    if (n >= 2) {
      const other = pilots.find((p) => p !== lead)
      let target = other ? targetY(g, other) : 0
      if (!other || abs(target - event.lanes[0]) < 88)
        target = event.lanes[0] > 140 - g.lift ? 89 - g.lift : 219 - g.lift
      if (abs(target - event.lanes[0]) > 75) event.lanes.push(target)
    }
  } else if (type === 'charge') {
    event.circles = pilots.map((p) => ({
      x: clamp(p.x + clamp(p.vx * 0.26, -55, 55), g.left + 4, g.right - 4),
      y: targetY(g, p),
      r: 42 + n * 5,
    }))
    if (event.circles.length === 2 && a.dist(...event.circles) < 64) event.circles.length = 1
  } else if (type === 'cannon') {
    const side = lead.x - g.left > g.right - lead.x ? 1 : -1
    event.side =
      r && abs(r.direction) > 0.47 && decide(g, state, 'intercept') < 0.8
        ? -Math.sign(r.direction)
        : side
    event.y = targetY(g, lead)
    event.rows = [event.y]
    if (n === 3) {
      const peer = pilots.find((p) => p !== lead)
      const other =
        peer && abs(peer.y - event.y) >= 80
          ? targetY(g, peer)
          : event.y > 140 - g.lift
            ? event.y - 94
            : event.y + 94
      if (abs(other - event.y) >= 78) event.rows.push(other)
    }
  }
  state.event = event
  state.count++
  a.sound(g, 'warning', lead.x)
}
export function tickPressure(g, living, a) {
  const s = g.pressure
  if (!s || g.finish) return
  wreckTick(g, s, a)
  if (s.fuse) return
  const players = living.filter((p) => p.hp > 0)
  if (!players.length) return
  const pair = players.length === 2
  const close = pair && a.dist(...players) < separation
  const dt = a.dt
  s.overlap = close ? s.overlap + dt : 0
  if (!s.event) {
    if (
      g.clock < s.at ||
      g.freight?.cable ||
      g.raidEvent ||
      (g.raid && g.raidAt < g.clock + 1.4) ||
      g.blasts.some((b) => !b.p) ||
      (g.mortar < 1.35 && g.mod === 'storm')
    )
      return
    if (g.incident?.t > 0 && g.incident.t < 1) return
    if (g.arena && g.total && g.done >= g.total) return
    if (players.some((p) => p.inv > 1) || g.players.some((p) => p.revive > 0)) return
    // Skip warning pileups. Cleared screens are where a new threat matters most.
    if (g.enemy.length > 7 || g.fx.filter((f) => f.type === 'warn').length >= 3) return
    signal(g, s, players, a, s.overlap > 0.58 && pair)
  }
  const f = s.event
  f.t += dt
  const end = () => {
    s.event = null
    s.overlap = 0
    s.at =
      g.clock +
      max(1.25, 4.76 - 0.96 * s.tier - (pair ? 0.8 : 0) - (g.challenge ? 0.32 : 0)) +
      (g.raid || g.mod === 'storm' || g.job === 'vault' ? 1.12 : 0)
  }
  if (f.type === 'link' && !close) {
    if (pair) {
      for (const p of players) a.ring(g, p.x, p.y, 16, mint)
      a.sound(g, 'select')
    }
    end()
    return
  }
  if (f.t < f.span) return
  if (!f.live) {
    a.sound(g, f.type === 'cannon' ? 'enemy' : 'slam')
    if (f.type === 'link') {
      for (const p of players) a.hurt(g, p, p.x + (p.id ? -1 : 1), 1, f.type)
      end()
      return
    }
    if (f.type === 'cannon') {
      const dir = f.side
      const x = dir > 0 ? g.left - 5 : g.right + 4
      for (const y of f.rows)
        for (let i = 0; i < (s.tier === 2 && pair ? 3 : 2); i++) {
          const speed = 264 + 23 * s.tier - 41 * i
          g.enemy.push({ x, y, vx: dir * speed, vy: 0, r: 5, t: 0 })
        }
      end()
      return
    }
  }
  f.live += dt
  for (const p of players) {
    const contact =
      f.type === 'posts'
        ? f.posts.some((x) => abs(p.x - x) < 25)
        : f.type === 'beam'
          ? f.lanes.some((y) => abs(p.y - y) < 17)
          : f.circles.some((c) => a.dist(p, c) < c.r)
    if (contact) a.hurt(g, p, p.x + (p.id ? -1 : 1), 1, f.type)
  }
  if (f.live > 0.17) end()
}
function reticle(c, x, y, r, q) {
  const col = q >= 0.75 ? red : gold
  ring(c, x, y, r, dark, 3)
  ring(c, x, y, r, col, 1)
  ring(c, x, y, max(3, r * (1 - q)), cream)
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2
    line(
      c,
      x + cos(t) * (r - 4),
      y + sin(t) * (r - 4),
      x + cos(t) * (r + 5),
      y + sin(t) * (r + 5),
      col,
      3,
    )
  }
}
export function drawPressure(c, g) {
  const core = g.pressure?.fuse
  if (core && !g.finish) {
    const { x, y, dir, t } = core
    const radius = round(27 - (14 * t) / 1.1)
    ring(c, x, y, radius, dark, 4)
    ring(c, x, y, radius, t > 0.74 ? red : gold, 2)
    disk(c, x, y, 6, red)
    disk(c, x, y, 3, cream)
    for (let j = 0; j <= 4; j++) {
      const a = (j * Math.PI) / 4
      line(
        c,
        x + cos(a) * (radius + 2),
        y + dir * sin(a) * (radius + 2),
        x + cos(a) * (radius + 9),
        y + dir * sin(a) * (radius + 9),
        dark,
        4,
      )
      line(
        c,
        x + cos(a) * (radius + 2),
        y + dir * sin(a) * (radius + 2),
        x + cos(a) * (radius + 9),
        y + dir * sin(a) * (radius + 9),
        red,
        2,
      )
    }
  }
  const f = g.pressure?.event
  if (!f || g.finish) return
  const q = min(1, f.t / f.span),
    col = q < 0.7 ? gold : red
  if (f.type === 'link') {
    const [a, b] = g.players
    line(c, a.x, a.y, b.x, b.y, dark, 4)
    line(c, a.x, a.y, b.x, b.y, col, 2)
    for (const p of g.players) reticle(c, p.x, p.y, 24, q)
  } else if (f.type === 'charge') {
    for (const { x, y, r } of f.circles) {
      disk(c, x, y, r, f.live ? '#ff3234a1' : '#f22a4b30')
      reticle(c, x, y, r, q)
      if (f.live) ring(c, x, y, r * min(1, f.live * 8), cream, 3)
    }
  } else if (f.type === 'posts') {
    for (const x of f.posts) {
      const top = g.ceiling
      rect(c, x - 25, top, 50, 244 - top, f.live ? '#ff362dbf' : '#ff173542')
      if (f.live) rect(c, x - 4, top, 8, 244 - top, cream)
      for (const d of [-1, 1]) {
        for (let y = 240; y > top; y -= 15) {
          rect(c, x + d * 25 - 2, y - 10, 4, 10, dark)
          rect(c, x + d * 25 - 1, y - 9, 2, 8, col)
        }
        const edge = x + d * 25 * q
        rect(c, edge, top, 2, 244 - top, cream)
        for (let y = 211; y > top + 13; y -= 45) {
          for (const v of [-1, 1]) {
            line(c, x + d * 8, y + v * 5, x + d * 14, y, dark, 5)
            line(c, x + d * 8, y + v * 5, x + d * 14, y, gold, 2)
          }
        }
      }
    }
  } else if (f.type === 'beam') {
    for (const y of f.lanes) {
      rect(c, g.cam, y - 17, 512, 34, f.live ? '#ff2e3bb5' : '#d0173630')
      if (f.live) rect(c, g.cam, y - 3, 512, 6, cream)
      for (let x = g.cam + 2; x < g.cam + 512; x += 22)
        for (let d of [-1, 1]) {
          const yy = y + d * 17
          rect(c, x, yy - 1, 14, 3, dark)
          rect(c, x + 1, yy, 12, 1, col)
          line(c, x, yy, x + 4, yy + d * 4, col, 1)
        }
    }
  } else
    for (const y of f.rows) {
      const dir = f.side,
        x = dir > 0 ? g.left + 10 : g.right - 10
      for (let i = 0; i < 500; i += 22) rect(c, x + dir * i - 4, y, 8, 2, col)
      disk(c, x, y, 11, dark)
      ring(c, x, y, 9, col, 2)
      rect(c, x + dir * 10 - 8, y - 5, 16, 11, dark)
      rect(c, x + dir * 10 - 6, y - 3, 12, 7, col)
      disk(c, x, y, 5, cream)
    }
}
