import { hasMutation, pods, reflection, ventPoint } from './mutations.js'
import { drawWeapon } from './actors.js'
import { pathFor } from './gun-paths.js'
import { accent } from './signature-fx.js'
import { finishId } from './looks.js'
import { fieldOffset, seat, ink, rule } from './combat-ui.js'
import { leftSeat } from './pilot-hud.js'
import { R, rect as r, line, disk, roundSprite, clamp, cream, gold } from './ink.js'

const { sin, cos, abs, min } = Math
const violet = '#da96ff',
  green = '#ccff7b',
  fire = '#ff7143'

// The orbit, firing direction and pivot belong to the simulation. Only
// the ink gets lighter as equipment passes a pilot's helmet or boots.
function clearance(g, x, y) {
  let light = 1
  for (const pilot of g.players) {
    if (!pilot.hp) continue
    const dx = x - pilot.x
    const dy = y - pilot.y + 2
    light = min(light, clamp((dx * dx + dy * dy) / 1024, 0.19, 1))
  }
  return light
}

// Small profiles still have the muzzle at the end of the gun. They
// crossfade with the main sprite instead of flickering between two sizes.
function profile(c, p, kick, t, path) {
  const gun = p.gun
  const x = -kick
  const end = gun === 'rail' ? 20 : 17
  const tone = seat(p)
  r(c, x, -1, end, 3, ink)
  r(c, x, 0, end - 1, 1, tone)
  if (gun === 'twin') {
    r(c, -12 + kick, -1, 13, 3, ink)
    r(c, -11 + kick, 0, 11, 1, violet)
  } else if (gun === 'saw' || gun === 'maul') {
    const a = t * (gun === 'maul' ? 12 : 7)
    disk(c, x + 14, 0, 4, ink)
    disk(c, x + 14, 0, 3, tone)
    disk(c, x + 14, 0, 2, ink)
    r(c, x + 14 + 2 * cos(a), 2 * sin(a), 1, 1, cream)
  } else if (gun === 'swarm' || gun === 'scatter') {
    r(c, x + 7, -2, 9, 5, ink)
    for (const dy of [-1, 1]) r(c, x + 8, dy, 7, 1, tone)
  } else if (gun === 'forge') {
    r(c, x + 10, -3, 7, 7, ink)
    r(c, x + 11, -2, 5, 5, tone)
    r(c, x + 12, -1, 3, 3, ink)
  } else if (gun === 'rivet') {
    r(c, x + 12, -2, 4, 5, ink)
    r(c, x + 13, -1, 2, 3, tone)
  }
  // In a dense volley the muzzle keeps its enamel on the narrow profile.
  if (path) r(c, x + 5, 0, 4, 1, path.color)
  r(c, x + end - 2, 0, 2, 1, accent(finishId(p.look, 'weapon')) || cream)
}

function arsenal(c, g, p, t, pressure) {
  const z = hasMutation(p, 'echo') && reflection(g, p)
  const path = pathFor(p)
  const alpha = c.globalAlpha
  const kick = R((p.fireAnim || 0) * 3)
  const tone = seat(p)
  // Keep all guns on the same profile as auto-aim changes direction.
  const fade = 1 - (1 - pressure) ** 2
  for (const o of pods(g, p)) {
    const dx = cos(o.a),
      dy = sin(o.a),
      y = R(o.y)
    if (z) {
      const x = R(clamp(z.x + p.x - o.x, g.left, g.right))
      c.globalAlpha = alpha * clearance(g, x, y) * (0.9 - 0.65 * pressure)
      line(c, x, y, x - 9 * dx, y + 9 * dy, ink, 4)
      line(c, x, y + 1, x - 9 * dx, y + 1 + 9 * dy, tone, 2)
      roundSprite(c, x, y, 3, ink)
      roundSprite(c, x, y, 2, violet)
    }
    const x = R(o.x)
    const d = dx < 0 ? -1 : 1
    const space = min(clearance(g, x, y), clearance(g, x + 9 * dx, y + 9 * dy))
    c.save()
    c.translate(x, y)
    c.scale(d, 1)
    c.rotate(Math.atan2(dy, d * dx))
    if (fade < 0.96) {
      c.globalAlpha = alpha * space * (1 - fade)
      drawWeapon(c, p.gun, t, kick, false, finishId(p.look, 'weapon'), path)
    }
    if (fade > 0.04) {
      c.globalAlpha = alpha * fade * (0.22 + 0.55 * space)
      profile(c, p, kick, t, path)
    }
    c.restore()
    c.globalAlpha = alpha * (1 - 0.72 * (1 - space)) * (1 - pressure * 0.32)
    // Cache the individual disks only. Their translucent overlaps and
    // the entire rotating barrel above keep the original blend order.
    roundSprite(c, x, y, 3, ink)
    roundSprite(c, x, y, 2, tone)
    r(c, x, y, 1, 1, ink)
  }
  c.globalAlpha = alpha
}

// A striped little shade with no legs, scarf or pilot tag. Its face and
// emitter point where the second volley will leave, even when stationary.
function phantom(c, g, p, t, pressure) {
  const { x, y, a } = reflection(g, p)
  const tone = seat(p)
  c.save()
  c.globalAlpha *= clearance(g, x, y) * (0.8 - 0.43 * pressure)
  c.save()
  c.translate(R(x), R(y))
  c.scale(cos(a) < 0 ? -1 : 1, 1)
  r(c, -6, -5, 12, 9, ink)
  r(c, -5, -6, 10, 11, ink)
  r(c, -4, -7, 8, 4, ink)
  r(c, -4, -6, 8, 9, tone)
  r(c, -5, -5, 10, 7, tone)
  if (p.id) {
    for (const u of [-5, 2]) {
      r(c, u - 1, -9, 5, 4, ink)
      r(c, u, -8, 3, 3, tone)
    }
  }
  r(c, -2, -4, 8, 5, ink)
  r(c, -1, -2, 6, 1, cream)
  r(c, -5, 1, 10, 1, ink)
  for (let i = 0; i < 3; i++) {
    const v = R(sin(t * 7 + i))
    r(c, -4 + i * 3, 4, 2, 3 + v, tone)
  }
  c.restore()
  const u = R(x + cos(a) * 10),
    v = R(y + sin(a) * 10)
  line(c, x, y + 2, u, v, ink, 3)
  line(c, x + 1, y + 3, u + 1, v + 1, tone)
  c.restore()
}

function singularity(c, o, t, color, pressure) {
  const x = R(o.x),
    y = R(o.y)
  const mass = min(o.charge, 1),
    size = 3 + R(4 * mass)
  c.save()
  const alpha = c.globalAlpha
  c.globalAlpha = alpha * (0.76 - 0.22 * pressure)
  roundSprite(c, x, y, size + 1, violet)
  roundSprite(c, x, y, size, ink)
  for (const side of [-1, 1]) {
    const u = x + side * (size + 4)
    line(c, u, y - side * 4, x + side * 3, y - side, violet, 2)
    line(c, u, y - side * 4, x + side * size, y - side * 3, cream)
  }
  for (let i = 0; i < 6; i++) {
    const f = (t * 1.6 + i / 6) % 1
    const a = t * 3 + i * 2.4
    const radius = size + 2 + f * 17
    c.globalAlpha = alpha * (1 - f) * (1 - pressure * 0.7)
    r(c, x + cos(a) * radius, y + sin(a) * radius, 2, 2, i % 2 ? violet : color)
  }
  c.restore()
}

function possession(c, p, t) {
  const x = R(p.x),
    y = R(p.y)
  if (p.hostFly) {
    for (const d of [-1, 1]) {
      const wing = R(3 * sin(t * 17))
      for (let i = 0; i < 3; i++) {
        const u = x + d * (18 - i * 3),
          v = y - 8 + i * 6 + wing
        line(c, x + d * 6 - 1, y + 2 * i, u - 1, v, ink, 3)
        line(c, x + d * 6, y + 2 * i + 1, u, v + 1, i === 0 ? cream : green, 2)
      }
    }
  } else {
    const d = (p.vx || p.face || 1) < 0 ? 1 : -1
    const length = R(7 + min(9, abs(p.vx) * 0.05) + sin(t * 27) * 2)
    r(c, x + d * 8 - 3, y + 1, 7, 7, ink)
    r(c, x + d * 8 - 2, y + 2, 5, 5, '#697a97')
    line(c, x + 10 * d - 1, y + 3, x + d * (10 + length) - 1, y + 3, green, 3)
    line(c, x + 10 * d, y + 4, x + d * (10 + length * 0.7), y + 4, cream)
  }
}

// Combined heat and plating get five pixels below the soles. This is
// all the clearance at the deck during the strongest impact shake.
function meter(c, g, p) {
  const s = p.graft
  const armor = hasMutation(p, 'scrap') && p.plating
  const boiler = hasMutation(p, 'boiler') && (s.heat || s.lock)
  if (!armor && !boiler) return
  const both = armor && boiler
  const below = p.y + g.lift + fieldOffset(g) < (g.pressure?.event || g.pressure?.fuse ? 84 : 76)
  const gap = below ? 5 : 1
  const half = 10 + gap
  const other = g.players[1 - p.id]
  let x = R(clamp(p.x, g.cam + half, g.cam + 512 - half))
  const y = R(p.y) + 10
  const tall = both ? 5 : 4
  if (other?.hp && abs(other.y - p.y) < 5 && abs(other.x - p.x) < 2 * half + 2) {
    const mid = R(clamp((p.x + other.x) / 2, g.cam + 2 * half + 1, g.cam + 511 - 2 * half))
    x = mid + (p.id === leftSeat(g) ? -1 : 1) * (half + 1)
  }
  const cool = s.lock > 0
  const fill = cool ? s.lock / 1.12 : s.heat
  for (let i = 0; i < 2; i++) {
    const u = i ? x + gap + 1 : x - gap - 9
    r(c, u - 1, y, 10, tall, ink)
    if (boiler) {
      const w = clamp(R(16 * fill) - i * 8, 0, 8)
      r(c, u, y + 1, 8, both ? 1 : 2, rule)
      r(c, u, y + 1, w, both ? 1 : 2, cool ? '#8ecfff' : i ? fire : gold)
    }
    if (armor) {
      const row = y + (both ? 3 : 1)
      for (let j = 0; j < 3; j++) {
        const on = i * 3 + j < armor
        r(c, u + 3 * j, row, 2, both ? 1 : 2, on ? gold : rule)
        if (armor >= 6) r(c, u + 3 * j, row, 2, 1, cream)
      }
    }
  }
  if (!below) {
    r(c, x - 1, y, 2, tall, ink)
    r(c, x - 1, y + 1, 2, tall - 2, seat(p))
  }
  if (boiler && !cool && fill >= ventPoint(p)) {
    const stop = x - gap - 10 + R(16 * ventPoint(p))
    r(c, stop, y, 1, 3, cream)
    r(c, stop - 1, y + 1, 3, 1, cream)
  }
}

export function drawMutants(c, g, t, pressure = 0) {
  for (const p of g.players) {
    if (!p.hp || !p.graft) continue
    if (hasMutation(p, 'arsenal')) arsenal(c, g, p, t, pressure)
    if (hasMutation(p, 'echo')) phantom(c, g, p, t, pressure)
    if (p.graft.hole) singularity(c, p.graft.hole, t, seat(p), pressure)
    const alpha = c.globalAlpha
    c.globalAlpha *= 1 - pressure * 0.42
    if (p.host) possession(c, p, t)
    const q = p.graft.turret
    if (q) {
      const { x, y } = q
      c.globalAlpha *= clearance(g, x, y)
      roundSprite(c, x, y, 7, ink)
      roundSprite(c, x, y, 5, gold)
      for (const d of [-1, 1]) line(c, x + 4 * d, y - 2, x + 9 * d, y - 5, ink, 3)
      r(c, x - 4, y - 3, 9, 5, ink)
      r(c, x - 2, y - 2, 5, 2, seat(p))
    }
    c.globalAlpha = alpha
  }
  // Keep active vent and armor indicators above both sets of drones.
  for (const p of g.players) {
    if (!p.hp || !p.graft) continue
    meter(c, g, p)
  }
}
