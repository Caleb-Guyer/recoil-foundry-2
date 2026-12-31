import {
  rect,
  line,
  disk,
  roundSprite,
  ring,
  canvas,
  R,
  clamp,
  dark,
  cream,
  mint,
  gold,
} from './ink.js'
import { spriteSheet, stamp } from './sprite-sheet.js'
import { primeFlashes } from './signature-fx.js'
import { moth } from './freight-view.js'

const { sin, cos, PI } = Math
const blades = new Map()
const cyan = '#53e3fc',
  amber = '#ff9c3c'

// All shape numbers are positive. Use their sign for the two common
// pilot colors so hundreds of rounds can hit the cache without building
// strings or temporary arrays. Special paint keeps its exact color.
function spriteKey(tint, shape) {
  return tint === cyan ? shape : tint === amber ? -shape : tint + ':' + shape
}

// Pixel teeth rotate about the hit centre. Prepaint a short cycle so a full
// spread of returning blades doesn't rebuild dozens of circles per frame.
function blade(c, b, x, y, radius, tint, reduced) {
  const heavy = b.kind === 'maul'
  const phase = Math.floor(b.t * (heavy ? 24 : 32)) % 8
  const tiny = reduced && radius < 5 && !heavy
  const variant = tiny ? 2 : heavy ? 1 : 0
  const key = spriteKey(tint, (radius * 3 + variant) * 8 + phase)
  const half = radius + 2
  let sprite = blades.get(key)
  if (!sprite) {
    sprite = canvas(half * 2 + 1, half * 2 + 1, (s) => {
      // Extra saws still spin when a Guillotine build fills the sky.
      // Keep three glints and a hub instead of a jittering solid disc.
      if (tiny) {
        for (let i = 0; i < 3; i++) {
          const a = (i + phase / 8) * ((2 * PI) / 3)
          const x = half + R(radius * cos(a)),
            y = half + R(radius * sin(a))
          line(s, half + cos(a), half + sin(a), x, y, tint)
          rect(s, x, y, 1, 1, cream)
        }
        rect(s, half - 1, half - 1, 3, 3, tint)
        rect(s, half, half, 1, 1, cream)
        return
      }
      const teeth = heavy ? 4 : 6
      const rim = Math.max(3, radius - (heavy ? 3 : 2))
      ring(s, half, half, rim, tint)
      for (let i = 0; i < teeth; i++) {
        const angle = (i + phase / 8) * ((2 * PI) / teeth)
        const point = (offset, r) => [
          half + R(r * cos(angle + offset)),
          half + R(r * sin(angle + offset)),
        ]
        const u = point(0, radius)
        const v = point(0.46, rim)
        line(s, ...point(0, rim - 1), ...u, tint)
        line(s, ...u, ...v, i % 2 ? tint : cream)
        if (heavy) {
          line(s, ...point(0.38, 3), ...v, tint, 2)
          line(s, ...point(0.3, radius), ...u, cream)
        }
      }
      disk(s, half, half, Math.min(4, rim - 1), dark)
      disk(s, half, half, Math.min(2, rim - 2), tint)
      rect(s, half, half - 1, 1, 2, cream)
    })
    blades.set(key, sprite)
  }
  c.drawImage(sprite, x - half, y - half)
}

// Round the direction only for painting. At the end of a 21px wake the
// maximum deviation is one pixel. Limit the cache across builds and runs.
const bolts = spriteSheet(45, 45, 512)
function bolt(c, b, x, y, radius, tint, trim) {
  const rail = b.kind === 'rail'
  const len = rail ? 21 - 4 * R(trim * 3) : 8 + R(sin(44 * b.t)) - R(trim * 2)
  const dir = (R((Math.atan2(b.vy, b.vx) * 32) / PI) + 64) % 64
  // Wake lengths are 5–21 pixels, with 64 discrete directions.
  const key = spriteKey(tint, ((radius * 2 + Number(rail)) * 32 + len) * 64 + dir)
  const half = Math.max(len + 1, radius + 7)
  let sprite = bolts.get(key)
  if (!sprite) {
    const a = (dir * PI) / 32
    sprite = bolts.make(key, 2 * half + 1, 2 * half + 1, (s) =>
      paintBolt(s, half, half, cos(a), sin(a), rail, len, radius, tint),
    )
  }
  stamp(c, sprite, x - half, y - half)
}

function paintBolt(c, x, y, dx, dy, rail, len, radius, tint) {
  const point = (d, side = 0) => [x + R(d * dx - side * dy), y + R(d * dy + side * dx)]
  // The spike leaves a long straight wake. A Hornet has a brass nozzle
  // and two swept fins, with a short pulse of exhaust between them.
  line(c, ...point(-len), x, y, tint)
  const width = Math.max(1, R(radius * 0.6))
  const tail = rail ? Math.min(len - 2, 10) : 4
  line(c, ...point(-tail), ...point(1), tint, 2)
  for (let i = 1; i <= width; i++) {
    for (const sign of [-1, 1]) {
      const edge = point(rail ? -tail + i : -tail, i * sign)
      line(c, ...edge, ...point(rail ? radius - i : 1, (i - 1) * sign), tint)
    }
  }
  if (!rail) {
    for (const sign of [-1, 1]) line(c, ...point(-6, radius * sign), ...point(-1, sign), tint)
    line(c, ...point(-4), ...point(-2), dark, 2)
    line(c, ...point(-len + 2), ...point(-5), gold)
  }
  line(c, ...point(rail ? -Math.min(len - 1, 13) : -1), ...point(radius), cream)
  rect(c, x - 1, y - 1, 3, 3, cream)
}

const pellets = spriteSheet(26, 26, 512)
// Preserve the original page dimensions for translucent ricochets.
export function primeRounds(target) {
  bolts.prime(target)
  pellets.prime(target)
  primeFlashes(target)
}
const moths = []
function drawMoth(c, b) {
  // Only the upper wings change. Keep the overlap on the original
  // per-stroke path if the round itself is translucent.
  if (c.globalAlpha !== 1) return moth(c, b)
  const frame = R(2 * Math.abs(sin(b.t * 32)))
  const sprite = (moths[frame] ??= canvas(9, 6, (s) => moth(s, { x: 4, y: 4, t: b.t })))
  c.drawImage(sprite, R(b.x) - 4, R(b.y) - 4)
}

// Use a pilot-centred falloff, independent of the world camera. Keep
// full-length rail streaks out in clear space even in a crowded fight.
function proximity(b, players) {
  let nearest = 64 * 64
  for (const p of players) {
    if (!p.hp) continue
    const dx = b.x - p.x,
      dy = b.y - p.y
    nearest = Math.min(nearest, dx * dx + dy * dy)
  }
  return Math.min(1, (64 * 64 - nearest) / (64 * 64 - 22 * 22))
}
function shot(c, b, players, density, split) {
  if (b.kind === 'moth') return drawMoth(c, b)
  const x = R(b.x),
    y = R(b.y)
  const tint = !b.tint || b.tint === mint || b.tint === gold ? (b.p.id ? amber : cyan) : b.tint
  // The Flywheel parry rim and primary blades never shrink.
  if (b.kind === 'maul' || (!split && b.kind === 'saw'))
    return blade(c, b, x, y, Math.max(1, R(b.r)), tint, false)
  // Fragments flare on launch, then settle into a moving spray. This
  // uses shot age, never array order, so a despawn can't flicker its peers.
  // Once the fragment reaches full trim, proximity cannot increase it.
  let trim = density
  if (density && !(split && b.t >= 0.24)) {
    const near = proximity(b, players)
    trim *= split ? Math.max(near, 0.6 + 0.4 * clamp((b.t || 0) / 0.24, 0, 1)) : near
  }
  const scale = split ? 1 - 0.57 * trim : 1
  const radius = Math.max(1, R(b.r * scale))
  if (b.kind === 'saw') return blade(c, b, x, y, radius, tint, radius < R(b.r))
  if (b.kind === 'rail' || b.kind === 'swarm') return bolt(c, b, x, y, radius, tint, trim)
  if (b.kind === 'forge') {
    const speed = Math.hypot(b.vx, b.vy) || 1
    const dx = b.vx / speed,
      dy = b.vy / speed
    const wake = 14 - 8 * trim
    line(c, x, y, x - wake * dx, y - wake * dy, tint, 2)
    if (!split && radius >= 4) {
      // A pilot-colored jacket follows the arc, exposing the hot nose.
      // The dark seam keeps both pilots' shells legible over a sunset.
      roundSprite(c, x, y, radius, tint)
      roundSprite(c, x + dx, y + dy, radius - 1, dark)
      roundSprite(c, x + 2 * dx, y + 2 * dy, radius - 2, '#ee722e')
      roundSprite(c, x + 2 * dx, y + 2 * dy, R(radius * 0.46), cream)
      return
    }
    roundSprite(c, x, y, radius, '#ee722e')
    roundSprite(c, x, y, Math.max(1, radius - 2), gold)
    roundSprite(c, x + dx, y + dy, Math.max(1, R(radius * 0.46)), cream)
    line(c, x - radius * dx, y - radius * dy, x - (radius + 4) * dx, y - (radius + 4) * dy, tint)
    return
  }
  // Trails end on an integer pixel. Reuse that exact offset, with no
  // velocity or angle quantization. Outliers keep the direct draw path.
  const wake = 0.018 - trim * 0.012
  let dx = R(x - b.vx * wake) - x,
    dy = R(y - b.vy * wake) - y
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
    line(c, x, y, x + dx, y + dy, tint)
    dx = dy = 0
  }
  // A Service round travels over twelve pixels per tick. Join its hot
  // nose to a brass collar so the eye can follow that flight. Keep the
  // simpler pellet for fragments and shortened wakes beside the pilots.
  const span = Math.max(Math.abs(dx), Math.abs(dy))
  const rivet = b.kind === 'rivet' && !split && span >= 7
  const twin = b.kind === 'twin' && !split && span >= 5
  const style = twin ? 2 : rivet ? 1 : 0
  const key = spriteKey(tint, ((radius * 37 + dx + 18) * 37 + dy + 18) * 3 + style)
  const pad = twin ? 1 : 0
  const left = Math.max(radius, -dx) + pad,
    top = Math.max(radius, -dy) + pad
  let sprite = pellets.get(key)
  if (!sprite) {
    sprite = pellets.make(
      key,
      left + Math.max(radius, dx) + 1 + pad,
      top + Math.max(radius, dy) + 1 + pad,
      (s) => {
        if (twin) {
          // Two swept streaks follow each pistol, including the rear
          // shot. Leave the middle open instead of doubling the wake.
          const length = Math.hypot(dx, dy)
          const u = dx / length, v = dy / length
          const reach = Math.min(length, 8)
          for (const side of [-1, 1])
            line(s, left, top, left + u * reach - v * side, top + v * reach + u * side, tint)
          line(s, left, top, left + u * 4, top + v * 4, cream)
        } else line(s, left, top, left + dx, top + dy, tint)
        if (rivet) {
          const length = Math.hypot(dx, dy)
          const u = dx / length, v = dy / length
          const x = left + R(u * 5), y = top + R(v * 5)
          line(s, left - 1, top - 1, x - 1, y - 1, tint, 3)
          line(s, left, top, x, y, cream)
          line(s, x - v, y + u, x + v, y - u, dark)
          line(s, x + u - v, y + v + u, x + u + v, y + v - u, gold)
        }
        disk(s, left, top, radius, tint)
        disk(s, left, top, Math.min(radius - 1, R(radius * 0.55)), cream)
      },
    )
  }
  stamp(c, sprite, x - left, y - top)
}

// Composite each pass once. Even a hundred overlapping split shots cannot
// turn into a solid wall of light. Full-strength rounds remain on top.
// The main volley can be painted before Chrome has consumed the
// transparent fragments. Give each pass its own reusable backing store.
const volleys = []
function volley(c, shots, left, top, opacity, players, density, primary) {
  if (!shots.length) return
  if (opacity >= 1) {
    for (const b of shots) shot(c, b, players, density, !primary)
    return
  }
  const layer = (volleys[primary ? 1 : 0] ??= canvas(512, 288, () => {}).getContext('2d'))
  layer.clearRect(0, 0, 512, 288)
  layer.save()
  layer.translate(-left, -top)
  let applied = 1
  for (const b of shots) {
    if (primary) {
      // Weight old ricochets by *their own* pilot's volley. A spray of
      // Twins shouldn't dim the partner's one travelling rail shot.
      const fade = primary[b.p.id]
      const alpha = fade && b.t > 0.32 ? 1 - fade * Math.min(1, (b.t - 0.32) * 1.8) : 1
      if (applied !== alpha) layer.globalAlpha = applied = alpha
    }
    shot(layer, b, players, density, !primary)
  }
  layer.restore()
  const previous = c.globalAlpha
  c.globalAlpha = previous * opacity
  c.drawImage(layer.canvas, left, top)
  c.globalAlpha = previous
}

export function drawShots(c, g, left, top, contrast, pressure) {
  const main = [],
    split = [],
    primary = [0, 0]
  for (const b of g.shots) {
    if (b.x < left - 40 || b.x > left + 552 || b.y < top - 40 || b.y > top + 298) continue
    if (b.main && !b.extra && (!b.side || b.kind === 'twin')) {
      primary[b.p.id]++
      main.push(b)
    } else split.push(b)
  }
  const density = clamp(pressure ?? (main.length + split.length - 10) / 62, contrast ? 0.6 : 0, 1)
  const boss = g.show || g.finale || g.guardian || g.loopBoss || g.conductor
  const fading = g.wreckAt != null
  const players = g.players || []
  const embers = (fading ? 0.35 : boss ? 0.72 : 1) * (1 - density * 0.73)
  const rounds = (fading ? 0.45 : boss ? 0.97 : 1) * (1 - density * 0.09)
  for (let i = 0; i < primary.length; i++)
    primary[i] = 0.54 * density * clamp((primary[i] - 5) / 10, 0, 1)
  volley(c, split, left, top, embers, players, density)
  volley(c, main, left, top, rounds, players, density, primary)
  return density
}

// Hostile shot bodies stay opaque. The outer stroke follows the pixel
// boundary rather than touching the circle at a single pixel on each pole.
function orb(c, x, y, r, color) {
  const radius = R(r)
  for (let v = -radius; v <= radius; v++) {
    const half = Math.floor(Math.sqrt((radius + 0.5) ** 2 - v * v))
    rect(c, x - half, y + v, half * 2 + 1, 1, color)
  }
}

const hostiles = spriteSheet(32, 32, 32, 8)
function paintCore(c, x, y, r) {
  orb(c, x, y, r + 2, dark)
  orb(c, x, y, r + 1, '#fe1744')
  if (r >= 6) {
    orb(c, x, y, r - 1, '#ff8d44')
    orb(c, x, y - 1, r - 2, cream)
    rect(c, x - 2, y - r + 1, 5, 1, '#fff')
    rect(c, x - 2, y + r - 2, 5, 1, '#ffcc6a')
  } else orb(c, x, y, r - 1, cream)
}

// Paint the tails behind the entire volley. Crossing fins never erase
// the centre of another round. Rings mark rival shots, fins mark returns.
export function drawHostiles(c, bullets) {
  for (const b of bullets) {
    const { x, y, r } = b
    if (b.piercing) {
      const speed = Math.hypot(b.vx, b.vy) || 1
      const dx = b.vx / speed,
        dy = b.vy / speed
      for (const d of [-1, 1]) {
        const u = x - dx * (r + 6) + dy * d * (r - 2)
        const v = y - dy * (r + 6) - dx * d * (r - 2)
        line(c, u - 2, v - 2, x - 2, y - 2, dark, 5)
        line(c, u - 1, v - 1, x - 1, y - 1, '#ff9246', 3)
      }
    } else if (b.reply) {
      const half = R(r) + 4
      let sprite = hostiles.get(-half)
      if (!sprite) {
        sprite = hostiles.make(-half, 2 * half + 1, 2 * half + 1, (s) => {
          orb(s, half, half, half, dark)
          orb(s, half, half, half - 1, gold)
        })
      }
      stamp(c, sprite, R(x) - half, R(y) - half)
    }
  }
  for (const b of bullets) {
    const { r, x, y } = b
    if (b.piercing) {
      const speed = Math.hypot(b.vx, b.vy) || 1
      const dx = b.vx / speed,
        dy = b.vy / speed
      orb(c, x, y, r + 2, dark)
      orb(c, x, y, r + 1, '#ff9246')
      orb(c, x, y, r - 2, '#8b2138')
      orb(c, x + dx * 2, y + dy * 2, r - 4, '#ff5a32')
      orb(c, x + dx * 3, y + dy * 3, r - 5, cream)
    } else {
      const radius = R(r)
      const half = radius + 2
      let sprite = hostiles.get(radius)
      if (!sprite) {
        sprite = hostiles.make(radius, half * 2 + 1, half * 2 + 1, (s) =>
          paintCore(s, half, half, radius),
        )
      }
      stamp(c, sprite, R(x) - half, R(y) - half)
    }
  }
}
