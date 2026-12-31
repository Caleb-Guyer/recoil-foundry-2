// The Conductor punches holes in the crew's route. The charge on a
// returned ticket is the crew's actual stored damage. Finish each pass
// on the same timing even if a gun deals enough to fill all six stamps.
import { markBacklash } from './backlash.js'
import { clamp, rect as r, line, disk, ring, mint, cream, gold, red, at } from './ink.js'
import { kickCorners, kickStamp, kickTint, pistol, risingRail } from './combat-ui.js'
const { hypot, min, max, ceil, round, sin, cos, PI } = Math
const ink = '#101126',
  shade = '#333354',
  brass = '#bb6139',
  velvet = '#9c2944',
  coral = '#ff8960'
const unit = (n) => clamp(n, 0, 1)
const blend = (x, y, t) => x + (y - x) * t
const alive = (g) => g.players.filter((p) => p.hp > 0)
const near = (p, q) => hypot(p.x - q.x, p.y - q.y) < 62
const readyFor = (p, q) => p.hp && p.springs > 0 && !p.dashCD && near(p, q)
function roll(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function setupConductor(g, e) {
  const s = (g.conductor = {
    seed: g.seed ^ 0xa731c6,
    round: 0,
    seals: 6,
    returned: 0,
    misses: 0,
    age: 0,
    returns: [],
    tempo: 0.93 + 0.041 * g.difficulty + min(0.07, 0.018 * (g.loop - 1)),
    uid: e.uid,
  })
  e.stored = 0
  begin(g, s, e)
}
function begin(g, s, e) {
  s.phase = s.seals <= 2 ? 2 : s.seals <= 4 ? 1 : 0
  s.last = s.returns
  s.returns = []
  s.t = 0
  s.tickets = []
  s.ink = []
  s.marked = false
  s.stamped = false
  s.called = false
  s.sweep = null
  s.direction = (s.round + g.seed) % 2 ? 1 : -1
  s.from = e.x
  s.dest = s.direction === 1 ? 416 : 96
  s.offset = roll(s) * PI * 2
  s.doubled = s.phase === 2 && roll(s) > 0.47
  s.ready = 1.83 + (s.phase === 2 ? 0.39 : 0)
  s.end = s.ready + 2.95
  s.lit = false
  s.trains = []
  s.flight = 0
  s.samples = 0
}
export function conductorDamage(g, e, dmg, p, src, a) {
  if (src === 'punch') return min(e.hp, dmg)
  if (e.stored < e.hp) {
    e.stored = min(e.hp, e.stored + dmg)
    e.flash = 1
    if (!(e.hitT > 0)) {
      a.sound(g, 'hit', e.x)
      e.hitT = 0.14
    }
  }
  return 0
}
// Use the same ownership tie-break for the return and its highlight.
function ticketTarget(s, p) {
  let first
  for (const q of s.tickets) {
    if (!q.live || q.sent || !near(p, q)) continue
    if (q.owner === p.id) return q
    first ??= q
  }
  return first
}
export function punchTicket(g, p, a) {
  const s = g.conductor
  if (!s || s.finished || !p.springs || p.dashCD > 0 || !p.hp) return false
  const q = ticketTarget(s, p)
  if (!q) return !p.directAim && s.tickets.some((q) => q.sent === s.t && near(p, q))
  q.sent = s.t
  q.live = false
  q.by = p.id
  q.from = p.x
  q.bottom = p.y
  s.returned++
  if (!s.returns.some((x) => Math.abs(p.x - x) < 76)) s.returns.push(p.x)
  p.springs--
  p.dashCD = 0.38
  p.inv = max(p.inv, 0.18)
  p.kickBuf = 0
  p.vx *= 0.34
  p.vy = min(p.vy, -92)
  a.counter(g, p)
  q.paired = a.teamReturn(g, s, p)
  a.mend(g, p, q.paired)
  a.sound(g, 'kick', q.x)
  a.burst(g, q.x, q.y, mint, 9)
  return true
}
function pay(g, s, e, q, a) {
  q.done = true
  const needed = min(s.tickets.length, max(1, alive(g).length))
  // Two pilots can cover each other's tickets. A survivor never needs
  // their fallen partner. A full charge pays half the lock per ticket.
  const chunk = e.max / 6
  const floor = ceil((e.max * (s.seals - 1)) / 6)
  const due = min(e.hp - floor, ceil(chunk / needed))
  if (due <= 0) return
  const spent = min(due, ceil(chunk * 0.16) + e.stored)
  e.stored = max(0, e.stored - spent)
  a.damage(g, e, spent, g.players[q.by], 'punch')
  e.stored = min(e.stored, max(0, e.hp))
  a.impact(g, 4, 0.055)
  a.ring(g, e.x, e.y, 38, gold)
  if (q.paired) g.fx.at(-1).paired = true
  a.sound(g, 'slam', e.x)
  if (e.hp <= 0) {
    s.seals = 0
    s.finished = true
    g.wreckAt = g.clock
  }
}
function issue(g, s, a) {
  s.called = true
  // In later rounds the punch remembers where the last ticket was
  // kicked. Move the next intercept up or down the platform.
  if (s.phase || (s.round && (g.loop > 1 || g.difficulty >= 2))) {
    for (const x of s.last) s.ink.push({ x, at: s.ready + 0.98, w: 44, delay: 1.46, repeat: true })
  }
  const crew = alive(g)
  for (const p of crew) {
    const side = (p.id ? -1 : 1) * s.direction
    const high = s.phase === 1 || (s.phase === 2 && (s.doubled || p.id === s.round % crew.length))
    s.tickets.push({
      owner: p.id,
      side,
      x: side > 0 ? 11 : 501,
      y: high ? 142 : 214,
      start: s.ready + 0.13 * p.id,
      high,
      live: false,
      done: false,
    })
  }
  a.sound(g, 'whistle', 256)
}
function advance(g, e, s, a) {
  for (const q of s.tickets) {
    if (q.done) continue
    if (q.sent) {
      const u = unit((s.t - q.sent) / 0.36)
      q.x = blend(q.from, e.x, u)
      q.y = blend(q.bottom, e.y, u) - sin(PI * u) * 32
      if (u === 1) pay(g, s, e, q, a)
      continue
    }
    if (s.t < q.start) continue
    const u = unit((s.t - q.start) / 2.22)
    q.live = u < 1
    q.x = blend(q.side > 0 ? 11 : 501, q.side > 0 ? 501 : 11, u)
    q.y = (q.high ? 141 : 213) + sin(PI * 2 * u + s.offset) * 13
    if (u === 1) {
      q.done = true
      s.misses++
    }
  }
}
// The risk of holding fire is a delayed punch at the recorded position.
// Only a real held trigger counts, never a drone or automatic mutation.
function stamp(g, s, a) {
  const t = s.t
  if (t >= 0.34 && !s.marked) {
    s.marked = true
    for (const p of alive(g)) {
      if (!s.ink.some((h) => Math.abs(h.x - p.x) < 57)) s.ink.push({ x: p.x, at: 1.55, w: 28 })
    }
    a.sound(g, 'warning', 256)
  }
  if (t >= 1.06 && t < 1.47)
    for (const p of alive(g)) {
      if (!p.fireHeld || s.ink.some((h) => h.pilot === p.id)) continue
      s.ink.push({ pilot: p.id, x: p.x, y: p.y, at: t + 1.12, w: 44 })
    }
  if (t >= 1.28 && s.phase && !s.sweep && !s.last.length) {
    // Keep the deck clear for the lower ticket, or lift the crew into
    // reach of the high one. No red stripe follows a moving player.
    const y = s.phase === 1 || s.doubled ? 224 : 111
    s.sweep = { y, at: s.ready + 0.88 }
    a.sound(g, 'warning', 256)
  }
  for (const h of s.ink) {
    if (t < h.at || h.spent) continue
    h.spent = true
    for (const p of alive(g)) {
      const d = h.y == null ? Math.abs(p.x - h.x) : hypot(p.x - h.x, p.y - h.y)
      if (d < h.w) {
        markBacklash(g, s, p, a)
        a.hurt(g, p, h.x, s.phase === 2 || h.repeat ? 2 : 1)
      }
    }
    a.sound(g, 'slam', h.x)
    a.burst(g, h.x, h.y ?? 230, red, 7)
  }
  const beam = s.sweep
  if (beam && t >= beam.at && !beam.spent) {
    beam.spent = true
    for (const p of alive(g))
      if (Math.abs(p.y - beam.y) < 22) {
        markBacklash(g, s, p, a)
        a.hurt(g, p, 256, 2)
      }
    a.sound(g, 'rail', 256)
  }
}
// A short train runs the track the crew favours. Commit to a height
// and direction before showing the signal. No retargeting after that.
function runExpress(g, s, a) {
  if (!s.round) return
  const t = s.t - s.ready
  if (t < 0.25) {
    for (const p of alive(g)) {
      s.samples++
      if (p.y < 186) s.flight++
    }
    return
  }
  if (!s.trains.length) {
    const high = s.phase > 0 && s.flight > s.samples * 0.55
    const dir = roll(s) > 0.5 ? 1 : -1
    const speed = 326 + 24 * s.phase
    const second =
      (s.phase === 2 && (g.difficulty >= 1 || g.loop > 1)) ||
      (s.phase === 1 && (g.loop > 2 || g.difficulty === 3))
    for (let i = 0; i <= (second ? 1 : 0); i++) {
      const raised = i ? !high : high
      const launch = s.ready + 1.49 + i * 1.04
      s.trains.push({
        dir,
        y: raised ? 155 : 222,
        launch,
        speed,
        x: dir > 0 ? -40 : 552,
        hit: 0,
        done: false,
      })
      s.end = launch + 592 / speed
    }
    a.sound(g, 'whistle', dir > 0 ? 16 : 496)
  }
  for (const train of s.trains) {
    const elapsed = s.t - train.launch
    if (elapsed < 0 || train.done) continue
    const u = train.speed * elapsed
    train.x = train.dir > 0 ? u - 40 : 552 - u
    if (u >= 592) {
      train.done = true
      continue
    }
    for (const p of alive(g)) {
      const seat = 1 << p.id
      if (train.hit & seat || Math.abs(train.x - p.x) > 37 || Math.abs(train.y - p.y) > 23) continue
      train.hit |= seat
      markBacklash(g, s, p, a)
      a.hurt(g, p, train.x, s.phase || g.difficulty >= 2 ? 2 : 1)
    }
  }
}
export function stepConductor(g, e, a) {
  const s = g.conductor
  if (!s || s.finished || !alive(g).length) return
  s.age += a.dt
  s.t += a.dt * s.tempo
  const u = unit(s.t / 0.87),
    x = blend(s.from, s.dest, u * u * (3 - 2 * u))
  e.x = x + 15 * sin(s.age * 2.5)
  e.y = 95 + 22 * sin(s.age * 3.2)
  e.face = e.x > 256 ? -1 : 1
  s.lit = s.t >= 0.78 && s.t < 1.47
  stamp(g, s, a)
  runExpress(g, s, a)
  if (s.t >= s.ready - 0.48 && !s.called) issue(g, s, a)
  advance(g, e, s, a)
  if (s.finished || !alive(g).length) return
  if (
    s.t < s.end &&
    !(!s.round && s.called && s.t >= s.ready + 1.58 && s.tickets.every((q) => q.done))
  )
    return
  if (e.hp <= ceil((e.max * (s.seals - 1)) / 6)) s.seals--
  s.round++
  begin(g, s, e)
}
export function conductorCue(g, shared = false) {
  const s = g.conductor
  if (s.finished) return ''
  if (s.lit) return 'RED LIGHT   /   RELEASE FIRE'
  // A ticket can be in reach of one pilot for only a couple of ticks.
  // Its own KICK marker handles that window while the crew reads the train.
  if (!shared && s.tickets.some((q) => q.live && g.players.some((p) => readyFor(p, q))))
    return 'KICK NOW'
  if (s.ink.some((h) => h.repeat && !h.spent) && s.t < s.ready + 0.55)
    return 'MOVE YOUR KICK OFF THE RED STAMP'
  // A train can still be on screen after clearing both pilots. Pass
  // the cue to the next car as soon as the trailing edge is clear.
  const train = s.trains.find(
    (tr) => !tr.done && g.players.some((p) =>
      p.hp > 0 && !(tr.hit & (1 << p.id)) && (p.x - tr.x) * tr.dir >= -37,
    ),
  )
  const returned = s.called && s.tickets.every((q) => q.done || q.sent)
  if (train && (s.t >= train.launch - 0.5 || returned))
    return train.y < 200 ? 'HIGH TRACK   /   STAY LOW' : 'LOW TRACK   /   JUMP THE EXPRESS'
  if (returned) return 'FIRE ON GREEN   /   STOP ON RED'
  if (s.t >= s.ready - 0.42)
    return s.tickets.some((q) => q.high && !q.sent && !q.done)
      ? 'JUMP + KICK THE HIGH TICKETS'
      : 'KICK THE MINT TICKETS BACK'
  return 'FIRE ON GREEN   /   STOP ON RED'
}

function ticket(c, q, t, ready) {
  const x = round(q.x),
    y = round(q.y),
    col = q.sent ? gold : mint
  const bob = round(2 * sin(t * 18))
  r(c, x - 17, y - 11, 35, 23, ink)
  r(c, x - 15, y - 9, 31, 19, col)
  r(c, x - 13, y - 7, 27, 15, seaBlue)
  r(c, x - 12, y - 6, 25, 13, col)
  for (let j = -6; j <= 6; j += 4) r(c, x + 6, y + j, 1, 2, ink)
  if (q.sent) {
    disk(c, x - 4, y, 5, ink)
    disk(c, x - 4, y, 3, cream)
  } else kickStamp(c, x - 4, y, t, ready)
  for (const side of [-1, 1]) disk(c, x + side * 16, y, 3, ink)
  for (let j = 0; j < 3; j++)
    r(
      c,
      x - q.side * (20 + (q.side === 1 ? 10 - j * 3 : 0)),
      y - 5 + 5 * j + bob,
      10 - j * 3,
      2,
      col,
    )
}
const seaBlue = '#247782'
function express(c, tr, t, tempo) {
  const { x, y, dir } = tr
  const until = tr.launch - t
  if (tr.done || until > 1.25) return
  // Leave the solid red band to the instantaneous sweep. Short,
  // moving sleepers track the train's actual direction and clearance.
  // They recede behind the engine instead of vanishing on launch.
  const front = x + dir * (37 - max(0, until) * tr.speed)
  const crest = front + dir * tr.speed * tempo * 0.65
  const low = y > 200
  for (let j = 0; j < 512; j += 20) {
    const u = j + (round(t * 48) % 20)
    const at = dir > 0 ? u : 512 - u
    const distance = (at - front) * dir
    if (distance < 3 || at < 5 || at > 506) continue
    for (const sign of [-1, 1]) {
      // The lower rail of the ground track was sliding along the
      // deck trim. Keep the useful edge bright against the sunset
      // and let the headlamp catch the nearest two sleepers.
      if (low && (sign > 0 || Math.abs(at - crest) < 27)) continue
      const edge = y + sign * 23 - (sign > 0 ? 1 : 0)
      r(c, at - 5, edge - 1, 11, 4, ink)
      r(c, at - 4, edge, 9, 2, distance < 43 ? cream : until > 0 ? coral : red)
    }
  }
  if (low) risingRail(c, crest, y - 23)
  if (until > 0) {
    // Match the incoming headlamp. Its cone widens toward launch.
    const lamp = dir > 0 ? 9 : 502
    const beam = unit(1 - until / 1.24)
    disk(c, lamp, y - 3, 9, ink)
    disk(c, lamp, y - 3, 7, red)
    disk(c, lamp, y - 3, 2 + round(3 * beam), cream)
    for (const d of [-1, 0, 1])
      line(c, lamp + dir * 11, y - 4, lamp + dir * (18 + 19 * beam), y - 4 + d * 8 * beam, cream, 2)
    return
  }
  at(c, x, y, 1, () => {
    c.scale(dir, 1)
    for (const yy of [-10, 0, 10]) r(c, -56, yy, 32, 2, coral)
    r(c, -33, -16, 44, 29, ink)
    r(c, -35, -23, 33, 9, ink)
    r(c, -33, -22, 29, 2, coral)
    r(c, -30, -13, 23, 18, velvet)
    for (let i = 0; i < 2; i++) r(c, -27 + 10 * i, -11, 7, 9, gold)
    r(c, -7, -9, 32, 21, ink)
    r(c, -4, -6, 28, 14, velvet)
    r(c, 5, -16, 9, 11, ink)
    r(c, 2, -19, 15, 5, ink)
    r(c, 4, -18, 11, 2, brass)
    for (let j = 0; j < 4; j++) r(c, -35, 9 + j * 2, 64 + j * 3, 3, j % 2 ? red : ink)
    for (const xx of [-22, -5, 12]) {
      disk(c, xx, 13, 9, ink)
      disk(c, xx, 13, 6, brass)
      disk(c, xx, 13, 4, ink)
      disk(c, xx + 3 * cos(t * 34), 13 + 3 * sin(t * 34), 2, cream)
    }
    disk(c, 25, -3, 11, ink)
    disk(c, 25, -3, 8, red)
    disk(c, 26, -3, 5, cream)
    r(c, 32, -4, 13, 2, cream)
  })
}
export function conductorField(c, g) {
  const s = g.conductor,
    t = s.t
  if (s.finished) return
  for (const h of s.ink) {
    const u = h.at - t
    if (u < -0.19) continue
    if (h.y != null) {
      ring(c, h.x, h.y, h.w, ink, 3)
      ring(c, h.x, h.y, h.w, u < 0 ? cream : red, 2)
      if (u < 0) disk(c, h.x, h.y, h.w, '#ff52379a')
      else ring(c, h.x, h.y, round(h.w * unit(u / 1.12)), coral)
      continue
    }
    if (h.repeat && u > 1.46) continue
    const x = round(h.x),
      z = round(41 + unit(1 - u / (h.delay || 1.21)) * 197)
    r(c, x - h.w, 38, h.w * 2, 206, u < 0 ? '#ff6348b5' : '#da093c42')
    for (const d of [-1, 1]) r(c, x + d * h.w, 38, 2, 206, red)
    r(c, x - h.w, z - 4, h.w * 2, 5, cream)
    for (let j = -2; j <= 2; j++) line(c, x + j * 10 - 3, z - 4, x + j * 10 + 2, z - 9, red, 3)
    r(c, x - 23, z - 15, 47, 5, velvet)
    r(c, x - 12, z - 22, 25, 7, ink)
  }
  const b = s.sweep
  if (b && t < b.at + 0.19) {
    const y = b.y,
      x = round(unit(1 - (b.at - t) / (b.at - 1.28)) * 256)
    r(c, 0, y - 22, 512, 44, t >= b.at ? '#ff624bb5' : '#ec0e432b')
    for (const d of [-1, 1]) {
      r(c, 0, y + d * 21, 512, 1, red)
      r(c, 0, y + d * 21, x, 1, cream)
      r(c, 512 - x, y + d * 21, x, 1, cream)
      for (let j = 0; j < 4; j++)
        line(c, 256 + (x - 270) * d - j * d, y - 6, 256 + (x - 264) * d - j * d, y, coral, 2)
    }
  }
  for (const tr of s.trains) express(c, tr, t, s.tempo)
  const target = (p) =>
    p && !s.finished && !p.kickHeld && p.hp && p.springs && p.dashCD <= 0 && ticketTarget(s, p)
  const first = target(g.players[0]), second = target(g.players[1])
  for (const q of s.tickets)
    if (!q.done) {
      if (!q.sent && !q.live) {
        // Feed the perforated stub into view at the real launch height.
        // Only a live ticket gets a boot and pilot-colored corners.
        const h = q.y - 1 + round(sin(s.offset) * 13)
        const x = (q.side > 0 ? 0 : 511) + q.side * round(9 * unit(1 - (q.start - t) / 0.48))
        r(c, x - 14, h - 9, 29, 19, ink)
        r(c, x - 12, h - 7, 25, 15, seaBlue)
        r(c, x - 11, h - 6, 23, 13, mint)
        for (let i = -6; i <= 6; i += 4) r(c, x + q.side * 4, h + i, 1, 2, ink)
        disk(c, x + q.side * 12, h, 3, ink)
        if (q.high) for (const d of [-1, 1]) {
          const u = x + q.side * 5
          line(c, u, h + 12, u + d * 5, h + 17, mint, 2)
        }
        continue
      }
      const ready = kickTint(g.players, q === first, q === second)
      ticket(c, q, t, ready)
      if (ready) {
        // The ticket's center crosses the wall before the bracket
        // fits. Tuck the corners in without shifting the ticket.
        const size = 18 + round(1.5 * sin(t * 8))
        kickCorners(c, clamp(q.x, size + 1, 508 - size), min(q.y, 241 - size), size, ready)
      }
    }
}
export function drawConductor(c, g, e, t) {
  const s = g.conductor
  at(c, e.x, e.y, 1, () => {
    c.scale(-e.face, 1)
    // The baton winds up before the red light. Grow the slash across
    // the pistol itself so the stop signal doesn't rely on hue alone.
    const amber = s.t >= 0.56 && s.t < 0.78
    const glow = s.lit ? red : amber ? gold : mint,
      accent = e.flash > 0.45 ? cream : gold
    // Torn tailcoat streamed out behind a floating stationmaster.
    for (let j = 0; j < 4; j++) {
      let x = 5,
        y = 14 + j * 5
      for (let k = 0; k < 16 - j * 2; k++) {
        const ny = round(19 + j * 5 + sin(t * 5 - j + k * 0.32) * k * 0.53)
        line(c, x, y, x + 3, ny, j % 2 ? shade : velvet, max(1, 6 - (k >> 1)))
        x += 3
        y = ny
      }
    }
    for (let i = 0; i < 15; i++) {
      r(c, -21 - i * 0.36, 9 + i * 2, 43 + i * 0.68, 2, ink)
      r(c, -18 - i * 0.36, 9 + i * 2, 36 + i * 0.68, 2, i < 3 ? velvet : shade)
      r(c, -6 + i * 0.29, 9 + i * 2, 11 - i * 0.45, 2, ink)
    }
    for (let j = 0; j < 4; j++) {
      line(c, -18, 13 + j * 6, -5, 18 + j * 6, brass, 2)
      disk(c, -5, 18 + j * 6, 2, accent)
    }
    disk(c, -3, -5, 23, ink)
    disk(c, -3, -5, 20, brass)
    disk(c, -3, -5, 17, ink)
    for (const x of [-13, 0]) {
      r(c, x, -8, 6, 7, glow)
      r(c, x + 1, -7, 2, 4, cream)
    }
    for (let j = 0; j < 5; j++) r(c, -14 + j * 4, 5, 3, 5 - Math.abs(j - 2), cream)
    for (let j = 0; j < 7; j++) r(c, -28 + j, -36 + j * 3, 56 - j * 2, 4, ink)
    r(c, -26, -34, 52, 5, shade)
    r(c, -22, -23, 44, 6, velvet)
    r(c, -28, -18, 47, 5, ink)
    r(c, -30, -18, 48, 2, accent)
    disk(c, -3, -26, 8, ink)
    disk(c, -3, -26, 6, gold)
    disk(c, -3, -26, 3, velvet)
    for (const d of [-1, 1])
      for (let j = 0; j < 3; j++) r(c, -3 + d * (6 + j * 3) - 3, -29 + j * 2, 6, 1, accent)
    const u = -31,
      v = 17 + round(7 * cos(t * 4))
    line(c, -15, 16, u, v, ink, 9)
    line(c, -13, 15, u, v, shade, 5)
    r(c, u - 6, v - 26, 5, 38, brass)
    disk(c, u - 4, v, 7, cream)
    disk(c, u - 4, v - 25, 15, ink)
    disk(c, u - 4, v - 25, 12, glow)
    disk(c, u - 4, v - 25, 9, ink)
    pistol(c, u - 4, v - 25, s.lit || amber ? cream : mint)
    if (s.lit || amber) {
      const inset = amber ? round(5 * unit((0.78 - s.t) / 0.22)) : 0
      line(c, u - 13 + inset, v - 34 + inset, u + 2 - inset, v - 19 - inset, ink, 5)
      line(c, u - 12 + inset, v - 33 + inset, u + 3 - inset, v - 18 - inset, glow, 3)
    }
  })
}
