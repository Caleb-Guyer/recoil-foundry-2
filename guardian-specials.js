import { clamp, mint, gold } from './ink.js'
import { habits } from './guardian-habits.js'
import { choose } from './read.js'

const { abs, min, max, round, hypot, sin, PI } = Math

// A signature takes the place of an existing follow-through. It has no
// numbered shelters. Both pilots can answer it, including after a revive.
export function openSpecial(g, e, h, crew, a, index, total) {
  const p = crew.find((p) => p.id !== h.lastSpecialPilot) || crew[0]
  h.lastSpecialPilot = p.id
  const memory = habits(h, p.id)
  const hard = !h.assist && !h.normal && h.round >= 2
  const heavy = !h.assist && h.round >= 2 && (hard || index === 0 || index === total - 1)
  const q = (h.phrase = {
    signature: e.guardian,
    index,
    number: index + 1,
    total,
    heavy,
    shared: true,
    slots: [],
    key: h.round * 10 + index + 1,
  })
  h.zones = []
  h.wind = h.age = h.progress = h.struck = 0
  h.counter = h.live = false
  e.mark = e.wind = 0
  e.mode = 'wind'
  h.delay = h.assist ? 1.68 : h.normal ? 1.48 : heavy ? 1.28 : 1.14
  h.duration = 0.22
  // Only completed movement is read. Nothing homes once the gong sounds.
  const highPilot = memory?.high || (!memory?.low && p.y < 159)
  const toss = hard ? choose(g, h, e.guardian) : 0
  if (e.guardian === 'loom') {
    // The tension knot lies on the line of an ordinary auto-aimed shot.
    // Leave it clear of the body even when a pilot is at point-blank range.
    const length = hypot(p.x - e.x, p.y - e.y)
    const u = max(0.48, 57 / max(1, length))
    q.x = clamp(round(e.x + (p.x - e.x) * u), 21, 491)
    q.y = clamp(round(e.y + (p.y - e.y) * u), 50, 213)
    if (hypot(q.x - e.x, q.y - e.y) < 45) q.x = round(e.x + (e.x > 256 ? -59 : 59))
    q.r = h.assist ? 18 : 14
    q.low = !highPilot
    q.edge = q.low ? 190 : 158
    if (hard) {
      // Weave across the old firing line once. The warning trail shows
      // the whole vertical travel. The lethal edge stays fixed.
      q.start = q.y
      q.swing = (toss < 0.5 ? -1 : 1) * min(46, q.start - 47, 219 - q.start)
      q.y = q.start + q.swing
      // Pull the red edge taut near one point. Move away from the
      // tension, jump the teeth, or shoot the knot before they close.
      const side = memory?.drift || (toss < 0.5 ? 1 : -1)
      q.pin = clamp(round(p.x + side * (25 + toss * 60)), 28, 484)
    }
    h.hint = 'Shoot the knot'
    q.note = q.low ? 'Or jump the thread' : 'Or drop below'
    q.tip = 'Shoot the glowing knot to cut the thread, or dodge the red band.'
  } else if (e.guardian === 'bells') {
    // Travel across the car, never teleport a pulse onto a waiting pilot.
    const side = memory?.wall || memory?.drift
    q.dir = side ? -side : e.x > 256 ? -1 : 1
    q.low = !highPilot
    q.edge = q.low ? 189 : 163
    q.r = 15
    q.x = q.dir > 0 ? -q.r : 512 + q.r
    h.duration = h.assist ? 1.72 : h.normal ? 1.48 : hard && memory?.running ? 1.04 : 1.28
    q.speed = (512 + 2 * q.r) / h.duration
    h.hint = q.low ? 'Jump or kick' : 'Drop or kick'
    q.echo = hard && (h.encore || h.round === 3)
    // An opposed pair converges on the same rail. Kicking either end
    // silences both. Even if both touch a pilot they share one hit.
    if (hard && (toss < 0.56 || h.round === 3)) {
      h.duration = 1.36
      q.speed = (512 + 2 * q.r) / h.duration
      q.twin = { dir: -q.dir, x: 512 - q.x, low: q.low, edge: q.edge, r: q.r, speed: q.speed }
    }
    q.note = q.echo ? 'Kick on mint to stop the echo' : 'Kick on mint to send it back'
    q.tip = 'Jump a low pulse or drop under a high one. Kick on mint to return it.'
  } else {
    h.hint = 'Grab the gold'
    q.note = 'Steal the coin or clear the blast'
    q.tip = 'Touch gold before it bursts for bonus scrap. Outside the red circle is safe.'
    // The coin lands on the deck. A player already in the air can
    // deliberately stay outside its radius instead of chasing it.
    const sign = p.x < 143 ? 1 : p.x > 369 ? -1 : -(memory?.drift || (p.x > 256 ? 1 : -1))
    q.x = round(p.x + sign * (h.assist ? 74 : 88))
    q.y = 223
    q.r = h.assist ? 93 : 110
    q.grab = 22
    if (hard) {
      q.start = q.x
      q.roll = clamp(q.x + 54 * sign, 28, 484) - q.x
      if (toss < 0.65 || memory?.running) {
        // The loot bounces toward the last firing position, with a
        // stationary blast circle visible from the initial warning.
        q.roll = -sign * round(46 + toss * 32)
        q.landing = q.start + q.roll
        q.lift = 76 + round(toss * 31)
      }
    }
  }
  if (heavy) q.note += ' / 2 HP'
  q.left = h.delay
  a.sound(g, 'warning', e.x)
}

export function threadEdge(q, x) {
  if (q.pin == null) return q.edge
  const offset = abs(Math.floor(x / 4) * 4 + 2 - q.pin)
  return q.edge + (q.low ? -1 : 1) * round(clamp(24 - offset * 0.23, -14, 24))
}
const inPath = (q, p) => (q.low ? p.y > threadEdge(q, p.x) : p.y < threadEdge(q, p.x))
const range = (q, p) => hypot(p.x - q.x, p.y - q.y)
const approaching = (q, p) => (p.x - q.x) * q.dir

export function canRing(q, p) {
  const d = approaching(q, p)
  return q.live && !q.returned && inPath(q, p) && d >= -q.r && d <= q.r + 0.19 * q.speed
}

// Use the existing pilot marker. The arrow points to an available
// action, never to an imaginary safe column.
export function specialCall(q, p) {
  if (q.returned) return 'CLEAR'
  if (q.signature === 'mint') {
    if (q.lift && !q.live) {
      const delta = q.landing - p.x
      if (abs(delta) >= q.r) return 'CLEAR'
      const room = delta > 0 ? q.landing - 8 : 504 - q.landing
      if (room > q.r && abs(delta) - q.grab > q.left * 140)
        return delta > 0 ? 'GO LEFT' : 'GO RIGHT'
      if (p.ground && abs(q.x - p.x) < 63 && q.left > 0.66) return 'JUMP'
      if (abs(delta) < 15) return p.y < 195 && p.ground ? 'DROP' : 'WAIT'
      return delta > 0 ? 'GO RIGHT' : 'GO LEFT'
    }
    const d = range(q, p)
    if (q.live) {
      if (d >= q.r) return 'CLEAR'
      return p.x > q.x ? 'GO RIGHT' : 'GO LEFT'
    }
    if (d > q.r && q.left < d / 175) return 'CLEAR'
    if (d > q.grab && d - q.grab > q.left * 155) return p.x > q.x ? 'GO RIGHT' : 'GO LEFT'
    if (abs(p.x - q.x) < 16) return p.y < q.y - 18 ? 'DROP' : 'WAIT'
    return p.x > q.x ? 'GO LEFT' : 'GO RIGHT'
  }
  if (q.signature === 'loom') {
    if (!q.live && q.left > (q.pin != null && q.low ? 0.5 : 0.68)) return 'FIRE'
    if (!inPath(q, p)) return 'CLEAR'
    return q.low ? 'JUMP' : 'DROP'
  }
  const lead = q.left
  if (q.twin) {
    const twin = approaching(q.twin, p)
    const single = approaching(q, p)
    if (twin >= -q.r && (single < -q.r || twin < single)) q = q.twin
  }
  const ahead = approaching(q, p)
  if (!inPath(q, p) || ahead < -q.r) return 'CLEAR'
  if (canRing(q, p) && p.springs && !p.dashCD && !p.kickHeld) return 'KICK'
  if (max(0, lead) + (ahead - q.r) / q.speed > (q.low ? 0.57 : 1)) return 'WAIT'
  return q.low ? 'JUMP' : 'DROP'
}

function returnStrike(g, e, h, q, p, a) {
  q.returned = true
  q.live = false
  q.y ??= q.low ? 215 : 98
  q.source = { x: q.x, y: q.y }
  h.live = true
  h.wind = e.wind = h.age = h.progress = 0
  e.mode = 'strike'
  h.duration = 0.34
  if (q.signature === 'mint') {
    const bonus = g.cargo?.magnet || g.cargo?.coin || g.oddities?.includes('loan')
    const scrap = (g.mod === 'jackpot' ? 6 : 3) + (bonus ? 2 : 0)
    g.scrap += scrap
    h.hint = '+' + scrap + ' scrap'
    q.note = 'Gold stolen'
  } else {
    h.hint = q.signature === 'bells' ? 'Return chime' : 'Thread cut'
    q.note = 'Counter'
    if (q.signature === 'loom' && (g.m.pierce || g.cargo?.needle || g.oddities?.includes('guillotine'))) {
      q.slice = true
      h.hint = 'Double cut'
    }
    if (q.signature === 'bells' && (g.cargo?.fork || g.cargo?.drum || g.oddities?.includes('loom'))) {
      p.springs = min(2, p.springs + 1)
      h.hint = 'Spring reloaded'
      a.ring(g, p.x, p.y, 24, mint)
    }
  }
  q.owner = p.id
  a.burst(g, q.source.x, q.source.y, q.signature === 'mint' ? gold : mint, 9)
  a.sound(g, 'ratchet', p.x)
}

// Don't consume the projectile. It can still reach the guardian and
// proc its original weapon effects, even if another pilot cut the knot.
export function windSpecial(g, e, h, crew, a) {
  const q = h.phrase
  q.left = max(0, h.delay - h.age)
  if (q.signature === 'loom') {
    if (q.swing) q.y = round(q.start + q.swing * Math.cos(PI * h.wind))
    const hit = g.shots.find((b) => !b.remove && b.p && range(q, b) <= q.r + b.r)
    if (hit) returnStrike(g, e, h, q, hit.p, a)
  } else if (q.signature === 'mint') {
    if (q.roll) q.x = round(q.start + q.roll * h.wind)
    if (q.lift) q.y = round(223 - q.lift * sin(PI * h.wind))
    const thief = crew.find((p) => range(q, p) <= q.grab)
    if (thief) returnStrike(g, e, h, q, thief, a)
  }
}

// A second toll reflects off the far wall only if nobody kicked it.
// The warning is shown from scratch. The pair shares a single hit mask.
export function echoSpecial(g, e, h, a) {
  const q = h.phrase
  q.echo = false
  q.twin = null
  q.dir *= -1
  q.low = !q.low
  q.edge = q.low ? 189 : 163
  q.live = h.live = false
  h.wind = h.age = h.progress = 0
  e.mode = 'wind'
  q.left = h.delay
  h.hint = q.low ? 'Jump the echo' : 'Drop below'
  q.note = 'Kick on mint / 2 HP'
  a.sound(g, 'warning', q.x)
}

export function playSpecial(g, e, h, crew, a) {
  const q = h.phrase
  if (q.returned) {
    const u = h.progress
    q.x = q.source.x + u * (e.x - q.source.x)
    q.y = q.source.y + u * (e.y - q.source.y) - 72 * u * (1 - u)
    if (q.slice && u >= 0.48) {
      q.slice = false
      a.ray(g, q.x, q.y, e.x, e.y, mint)
      a.burst(g, e.x, e.y, gold, 7)
      a.damage(g, e, 38, g.players[q.owner], 'return')
    }
    if (u === 1) {
      a.damage(g, e, 78, g.players[q.owner], 'return')
      a.ring(g, e.x, e.y, 32, mint)
      a.sound(g, 'slam', e.x)
    }
    return
  }
  if (q.signature === 'bells') {
    const distance = (512 + q.r * 2) * h.progress
    q.x = q.dir === 1 ? distance - q.r : 512 + q.r - distance
    if (q.twin) {
      q.twin.live = true
      q.twin.x = 512 - q.x
    }
    const kicker = crew.find((p) => p.dash > 0 && (canRing(q, p) || (q.twin && canRing(q.twin, p))))
    if (kicker) {
      if (!canRing(q, kicker)) q.x = q.twin.x
      return returnStrike(g, e, h, q, kicker, a)
    }
  }
  for (const p of crew) {
    const bit = 1 << p.id
    if (h.struck & bit || p.inv || p.dash > 0) continue
    const hit =
      q.signature === 'mint'
        ? range(q, p) < q.r
        : inPath(q, p) &&
          (q.signature === 'loom' || abs(q.x - p.x) < q.r || (q.twin && abs(q.twin.x - p.x) < q.r))
    if (!hit) continue
    h.struck |= bit
    const x = q.twin && abs(q.twin.x - p.x) < q.r ? q.twin.x : q.x
    a.hurt(g, p, x, q.heavy ? 2 : 1)
  }
}
