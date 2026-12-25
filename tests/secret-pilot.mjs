// A learned, input-only controller for secret-boss playtests. Instantiate once
// per fight. The pilot reacts to marks that are already on screen. It never
// steps a second simulation, consults the seed or reads the next pattern.
import { control } from './campaign.mjs'
import { blank, guns } from '../catalog.js'
import { hasMutation } from '../mutations.js'
import { direction, opening } from '../guardian-steps.js'

const { abs, min, max, hypot, sign, cos, atan2, PI } = Math
const clamp = (n, a, b) => min(b, max(a, n))

// A candidate spot must clear the entire painted path, even for a charge or
// falling coins. The estimate deliberately prefers standing on solid ground.
function room(z, x, y) {
  const dx = x - z.x,
    dy = y - z.y
  if (z.type === 'rain') return abs(dx) - z.r
  if (z.type === 'mine') return hypot(dx, dy) - z.r
  if (z.type === 'ring') return 72 * (cos(atan2(dy, dx) - z.gap) - cos(z.arc))
  const w = z.X - z.x,
    h = z.Y - z.y
  const u = clamp((dx * w + dy * h) / max(w * w + h * h, 1), 0, 1)
  return hypot(dx - w * u, dy - h * u) - (z.type === 'wire' ? 11 : z.r)
}

function refuge(p, h) {
  let best = Infinity,
    place
  for (const y of [234, 147]) {
    for (let x = 16; x <= 496; x += 8) {
      const margin = min(...h.zones.map((z) => room(z, x, y)))
      const move = abs(x - p.x)
      const cost = move + max(0, move - 110) * 3 + max(0, 14 - margin) * 6 + (y === 234 ? 0 : 44)
      if (cost >= best) continue
      best = cost
      place = { x, half: 20, slope: 0, top: y === 234 ? 200 : 32, bottom: y === 234 ? 234 : 180 }
    }
  }
  return place
}

// Brake earlier in flight. Estimate runout from current velocity and a
// generous correction margin for a coarse controller cadence.
function steer(p, x) {
  const v = p.vx
  const stop = p.x + v * (p.ground ? 0.054 : min(0.39, 0.028 + abs(v) / 1320))
  const d = x - stop
  if (abs(d) > 4) return sign(d)
  return !p.ground && abs(v) > 30 ? -sign(v) : 0
}

// Follow the arrows through the turn instead of aiming for a fixed center.
// Look ahead by the time needed to change direction, with a little extra
// margin in the air. There is no lookup of any subsequent instruction.
function ahead(h, slot, p, until) {
  if (!slot.slide) return slot.x
  const lead = p.ground ? 0.13 : 0.2
  const u = clamp((h.live ? h.progress : 0) + (lead - until) / h.duration, 0, 1)
  const fraction = slot.returning ? 1 - abs(2 * u - 1) : u
  return slot.start + slot.slide * fraction
}

function canDash(p) {
  return p.springs && !p.kickHeld && !p.dashCD && !hasMutation(p, 'echo')
}

// Cross to the leading side before the marked bolt falls. In a slanted
// opening the deck may be behind the coin, so stay inside that edge
// until the lane can carry the pilot through. Dash through at contact.
function evade(g, p, h, slot, until, center, cmd) {
  let x = center
  if (slot.boltX != null && !h.live) {
    const side = sign(slot.slide) || sign(center - slot.boltX) || 1
    x = center + side * clamp(23 + (slot.boltX - center) * side, 0, slot.half * 0.76)
  }
  for (const b of g.enemy) {
    if (b.remove || b.vy < 100) continue
    const dx = b.x - p.x,
      dy = p.y - b.y
    if (dy < 0 || dy > 130 || abs(dx) > 115) continue
    const eta = dy / max(60, b.vy - p.vy)
    const reach = g.m.bat ? 72 : 22
    if (canDash(p) && hypot(dx, dy) < reach && abs(dx - p.vx * eta) < 19) {
      cmd.kick = true
      cmd.angle = slot.bottom < 222 ? -PI / 2 : PI / 2
      cmd.fire = false
      return center
    }
    const side = sign(slot.slide) || sign(center - b.x) || 1
    if (abs(center - b.x) < slot.half && eta < 0.5) {
      const slack = slot.half * (until > 0.22 ? 0.83 : 0.76)
      x = center + side * clamp(23 + (b.x - center) * side, 0, slack)
    }
  }
  return x
}
function seek(g, p, slot, until) {
  const cmd = blank()
  const high = slot.bottom < 222
  const low = slot.top > 100
  // Jump at the last useful beat. Let go of fire when descending, or
  // aim up to bring a floating pilot down sooner.
  if (high) {
    cmd.jump = p.ground && p.y > slot.bottom - 8 && until < 0.42
    cmd.hold = cmd.jump || !p.ground
    const look = clamp(until + 0.24, 0.05, 0.4)
    if (
      !p.ground &&
      p.vy > -80 &&
      until < 0.55 &&
      p.y + look * (p.vy + 180 * look) > slot.bottom - 8
    ) {
      if (g.m.skip && !p.airJump) cmd.jump = true
      else if (
        g.guardian.phrase &&
        canDash(p) &&
        p.y + p.vy * 0.1 > slot.bottom + 5 &&
        until < 0.31
      ) {
        cmd.kick = true
        cmd.angle = -PI / 2
        return cmd
      } else cmd.fire = true
      cmd.angle = PI / 2
      cmd.down = true
    }
  } else if (low || p.y < 145) {
    cmd.drop = (!!p.stand && p.y < slot.top) || (!p.ground && (p.y < 35 || g.m.dive))
    if (!p.ground && !cmd.drop && p.y < slot.top && p.vy < 125) {
      cmd.fire = true
      cmd.angle = -PI / 2
    }
  }
  const look = clamp(until + 0.12, 0, 0.3)
  const height = clamp(
    p.y + p.vy * look + (p.ground ? 0 : 160 * look * look),
    slot.top,
    slot.bottom,
  )
  const h = g.guardian
  const center = ahead(h, slot, p, until) + slot.slope * (height - 160)
  const x = h.phrase ? evade(g, p, h, slot, until, center, cmd) : center
  cmd.move = steer(p, x)
  // A shot opposite the required motion can catch a missed turn. Avoid
  // firing while lined up, especially with a high-recoil gun.
  if (
    !cmd.fire &&
    !cmd.kick &&
    !p.ground &&
    abs(x - p.x) > slot.half &&
    cmd.move === sign(x - p.x)
  ) {
    const speed = (abs(x - p.x) - slot.half * 0.65) / max(0.14, until)
    const kick = guns[p.gun][3]
    if (speed > 155 && p.vx * cmd.move + kick * 0.67 < speed) {
      cmd.angle = cmd.move > 0 ? PI : 0
      cmd.fire = true
    }
  }
  return cmd
}

function distance(p, e) {
  return hypot(e.x - p.x, e.y - p.y) - e.r
}

function react(g, p, e, tactic, frame) {
  const h = g.guardian
  const eta = h.live ? 0 : (h.delay || 1) * (1 - h.wind)
  if (h.phrase?.signature) {
    // Follow only the public marker above the pilot, at this seat's
    // normal reaction rate. A kick never repeats while the key is held.
    const order = direction(opening(g, p), p)
    return {
      ...blank(),
      move: order === 'GO LEFT' ? -1 : order === 'GO RIGHT' ? 1 : 0,
      jump: order === 'JUMP' && p.ground,
      hold: order === 'JUMP' || !p.ground,
      drop: order === 'DROP',
      kick: order === 'KICK' && !p.kickHeld,
      fire: order === 'FIRE',
    }
  }
  if (h.phrase) {
    const lane = h.phrase.slots.find((q) => q.pilot === p.id) || h.phrase.slots[0]
    if (lane) return seek(g, p, lane, eta)
  }
  const mate = g.players[1 - p.id]
  if (
    mate &&
    !mate.hp &&
    (!g.rescues || p.hp > 2) &&
    (mate.revive > 0 || e.mode === 'idle' || (h.wind && eta > 0.63))
  ) {
    return seek(g, p, { x: mate.x, half: 21, top: 221, bottom: 234, slope: 0 }, eta)
  }
  if (!h.zones.length) {
    const cmd = control(g, p, 'tech', frame)
    cmd.move = steer(p, e.x)
    cmd.kick = false
    cmd.jump = false
    cmd.hold = false
    if (e.hp <= h.banked) cmd.fire = cmd.special = false
    return cmd
  }
  // One crew member closes for an interrupt. The other keeps clear so
  // a miss or a spent spring never causes two preventable hits.
  if (!h.live && !h.braced && p.id === tactic.striker) {
    if (
      h.counter &&
      tactic.mint >= tactic.delay &&
      p.springs &&
      p.dashCD <= 0 &&
      distance(p, e) < (g.m.hook ? 317 : 157)
    )
      return { ...blank(), kick: true }
    if (eta > 0.23)
      return seek(g, p, { x: e.x, half: 88, slope: 0, top: 32, bottom: e.y < 110 ? 185 : 234 }, eta)
  }
  if (!tactic.place) tactic.place = refuge(p, h)
  const cmd = seek(g, p, tactic.place, eta)
  // Leave the ground before the bell hits the deck and sends its low wave.
  if (p.ground && h.attack === 'clamor' && h.live && h.progress > 0.51 && abs(p.x - e.x) < 166) {
    cmd.hold = cmd.jump = true
  }
  return cmd
}

// At 60 Hz fast pilots take 10 frames (~167 ms) to respond to fresh
// telegraphs and correct their steering every 3 frames. Slow pilots take
// 20 frames (~333 ms) and steer every 6. A pair can use separate profiles.
export function createPilot(profile = 'fast') {
  const seats = [0, 1].map((i) => {
    const slow = (Array.isArray(profile) ? profile[i] : profile) === 'slow'
    return { delay: slow ? 20 : 10, interval: slow ? 6 : 3, cmd: blank(), mint: 0 }
  })
  return (g, frame) => {
    const h = g.guardian,
      e = g.foes.find((q) => q.guardian && q.hp > 0)
    return g.players.map((p, i) => {
      if (!p.hp || g.finish) return blank()
      if (!e || !h) return control(g, p, 'tech', frame)
      const s = seats[i]
      const warning = h.phrase || (h.zones.length ? h.zones : null)
      if (warning !== s.warning) {
        s.warning = warning
        s.place = null
        s.next = frame + (warning ? s.delay : 0)
        s.mint = 0
        s.striker = g.players
          .filter((q) => q.hp && q.springs && q.dashCD < 0.5)
          .sort((a, b) => distance(a, e) - distance(b, e))[0]?.id
      }
      s.mint = h.counter ? s.mint + 1 : 0
      if (frame >= s.next) {
        s.cmd = react(g, p, e, s, frame)
        s.next = frame + s.interval
        return s.cmd
      }
      return { ...s.cmd, jump: false, kick: false, special: false, drop: false }
    })
  }
}
