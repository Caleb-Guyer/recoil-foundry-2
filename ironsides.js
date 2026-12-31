import { seat } from './combat-ui.js'
import { spotExit } from './spotter.js'
import { choose } from './read.js'
import { normalExpressPair } from './difficulty.js'
import { rect as box, clamp, disk, line, label, ring, dark, gold, cream, mint, red } from './ink.js'
const { abs, min, max, floor, round, sin, cos, PI, hypot } = Math
const unit = (x) => clamp(x, 0, 1)
const ease = (x) => x * x * (3 - 2 * x)
const steel = '#69778e',
  steelLight = '#b2c4cb',
  steelBlue = '#374268',
  coal = '#291e35',
  paint = '#cb4332',
  brass = '#ad5224'
const deck = 244,
  top = 31

// Use a single clock for the world art and the hit tests. Timing, not
// damage per contact, changes in co-op. Every mark is fixed at lock-on.
function cycle(s, period, warning, g) {
  // Only stretch the lead-in. The same local clock drives the artwork
  // and contacts, and the attack itself still travels at full speed.
  const normal = g.difficulty === 1 && !normalExpressPair(g)
  const extra = g.difficulty === 0 ? 0.36 : normal ? 0.18 : 0
  period += g.difficulty === 0 ? 0.56 : normal ? 0.28 : 0
  const n = floor((s.t + 1e-6) / period)
  const t = s.t - n * period
  s.local = extra ? (t < warning + extra ? (t * warning) / (warning + extra) : t - extra) : t
  const begin = s.n !== n
  s.n = n
  return begin
}
function strike(g, a, p, x) {
  if (p.hp > 0) a.hurt(g, p, x)
}
const pressing = (t) => t >= 0.78 && t < 1.13
function press(g, s, a) {
  const period = (s.duo ? 1.64 : 1.94) + (g.totalLegs === 10 ? 0.28 : 0)
  if (cycle(s, period, 0.78, g)) {
    const crew = g.players.filter((p) => p.hp > 0)
    const e = g.foes?.find((f) => f.kind === 'boss')
    const r = e?.read
    const target = crew[s.n % crew.length]
    const drift = r?.pilots.find((p) => p.id === target?.id)?.dx || 0
    const x = (target?.x ?? 256) + (r && s.n ? clamp(drift * 0.7, -41, 41) : 0)
    const stride = (g.difficulty === 0 ? 143 : s.duo ? 101 : 124) + (r ? floor(choose(g, e, 'pistons') * 13) - 6 : 0)
    const xs = []
    for (let i = -5; i <= 5; i++) {
      const v = x + i * stride
      if (v > -8 && v < 520) xs.push(clamp(v, 20, 492))
    }
    // If a second pilot is sitting in a gap, move the closest press
    // toward them, preserving at least a 30-pixel opening either side.
    if (crew.length > 1) {
      const q = crew[(s.n + 1) % crew.length]
      let i = 0
      for (let j = 1; j < xs.length; j++) if (abs(xs[j] - q.x) < abs(xs[i] - q.x)) i = j
      xs[i] = clamp(q.x, max(20, (xs[i - 1] ?? -120) + 89), min(492, (xs[i + 1] ?? 632) - 89))
    }
    s.xs = xs
    s.hit = false
    a.sound(g, 'warning', x)
  }
  const t = s.local
  s.hint = 'DODGE THE RED COLUMNS'
  s.progress = unit(t / 0.96)
  s.fall = unit((t - 0.78) / 0.18) ** 2 * (1 - ease(unit((t - 1.12) / 0.36)))
  s.tip = round(41 + 203 * s.fall)
  if (t >= 0.96 && !s.hit) {
    s.hit = true
    a.impact(g, 4)
    a.sound(g, 'slam', 256)
    for (const x of s.xs) a.burst(g, x, 236, gold, 6)
  }
  if (pressing(t))
    for (const p of g.players) {
      const x = s.xs.find((v) => abs(p.x - v) < 29)
      if (x != null && p.y < s.tip + 6) strike(g, a, p, x)
    }
}

// A low wave lets you stand on either side deck. Tall crests require
// a jump or the central bridge. The brake carves a trough in either one.
function surface(g, s, x) {
  let y = s.height
  if (g.brake) {
    for (const b of [g.brake, g.brake.twin]) {
      if (!b) continue
      y = max(y, b.y + 24 - max(0, abs(b.x - x) - 32) * 0.87)
    }
  }
  return clamp(y, 144, deck)
}
function flood(g, s, a) {
  const period = (s.duo ? 2.09 : 2.36) + (g.totalLegs === 10 ? 0.26 : 0)
  if (cycle(s, period, 0.76, g)) {
    const e = g.foes?.find((f) => f.kind === 'boss')
    const tall =
      e?.read && g.totalLegs === 24
        ? choose(g, e, 'crest') < 0.28 + 0.52 * e.read.deck
        : s.n % 2 === 1
    s.crest = tall ? 152 : 188
    s.hit = false
    a.sound(g, 'whistle', 256)
  }
  const t = s.local
  s.hint = s.crest < 160 ? 'HIGH TIDE   /   CLIMB' : 'FURNACE   /   LEAVE THE DECK'
  s.progress = unit(t / 1.03)
  const strength = ease(unit((t - 0.76) / 0.27)) * (1 - ease(unit((t - 1.43) / 0.39)))
  s.height = deck - (deck - s.crest) * strength
  if (!s.hit && t >= 0.76) {
    s.hit = true
    a.impact(g, 2)
    a.sound(g, 'blast', 256)
    for (let x = 28; x < 512; x += 55) a.burst(g, x, 241, red, 3)
  }
  for (const p of g.players) {
    if (p.y + 5 > surface(g, s, p.x)) strike(g, a, p, p.x)
  }
}
function wheels(g, s, a) {
  const period = (s.duo ? 1.94 : 2.16) + (g.totalLegs === 10 ? 0.35 : 0)
  if (cycle(s, period, 0.7, g)) {
    const i = s.n % 4
    s.axis = i === 1 ? 91 : i === 3 ? 119 : 219
    const e = g.foes?.find((f) => f.kind === 'boss')
    if (e?.read && g.totalLegs === 24 && choose(g, e, 'wheel') < 0.8)
      s.axis = e.read.air > 0.45 ? (s.n % 2 ? 91 : 119) : 219
    // Aim low under the brake or run a high track above it. Keep a
    // distinct middle route open if the engine itself is about to ram.
    if (g.brake) s.axis = s.n % 2 === 0 ? 220 : 57
    s.dirs = s.duo && g.difficulty !== 0 ? [1, -1] : [s.n % 2 === 0 ? -1 : 1]
    s.fired = false
    a.sound(g, 'warning', s.dirs[0] > 0 ? 8 : 504)
  }
  s.hint = s.axis > 200 ? 'JUMP THE WHEELS' : 'CLEAR THE HOT RAIL'
  s.progress = unit(s.local / 0.7)
  s.travel = unit((s.local - 0.7) / 1.2)
  if (s.local < 0.7 || s.local > 1.9) return
  if (!s.fired) {
    s.fired = true
    a.sound(g, 'dash', 256)
    a.impact(g, 2)
  }
  for (const dir of s.dirs) {
    const x = wheelX(s, dir)
    for (const p of g.players) {
      if (hypot(p.x - x, p.y - s.axis) < 26 && !brakeShelter(g, x, s.axis)) strike(g, a, p, x)
    }
  }
}
const wheelX = (s, d) => 256 + d * (s.travel - 0.5) * 560
function brakeShelter(g, x, y) {
  const b = g.brake
  return b && [b, b.twin].some((v) => v && abs(x - v.x) < 57 && abs(y - v.y) < 52)
}

const slams = [1.95, 3.16, 4.37, 5.58, 6.79],
  duration = 7.15
function doors(g, s, a) {
  if (s.left == null) {
    if (g.difficulty === 0) s.shared = true
    s.left = !s.duo || g.players[0].x <= g.players[1].x ? 0 : 1
    s.mirror = g.seed & 1 ? 1 : -1
  }
  const n = slams.findIndex((t) => s.t <= t + 0.17)
  s.remaining = max(0, duration - s.t)
  s.progress = unit(s.t / duration)
  if (n < 0) {
    s.hint = 'TRACK CLEAR'
    s.n = 5
    return s.t + 1e-6 >= duration
  }
  // A rescue cannot reassign a door that is about to close. Keep both
  // gaps usable by either pilot through the rest of a shorthanded escape.
  if (g.players.some((p) => !p.hp)) s.shared = true
  const paired = s.duo && !s.shared
  s.hint = paired ? 'RUN TO YOUR NUMBER' : 'RUN TO A GREEN GAP'
  if (s.n !== n) {
    s.n = n
    s.hit = false
    if (!s.duo) {
      s.gaps = [{ x: 256 + s.mirror * [0, 133, 11, -137, 4][n], half: [75, 52, 46, 43, 40][n] }]
    } else {
      const d = [68, 183, 68, 191, 59][n],
        half = [60, 49, 47, 43, 41][n]
      s.gaps = [0, 1].map((id) => ({ x: 256 + d * (id === s.left ? -1 : 1), half }))
    }
    // Either crew member can take either door. Leave the shutter
    // between them and the two edge strips intact when widening gaps.
    const extra = g.difficulty === 0 ? 20 : g.difficulty === 1 ? 10 : 0
    if (extra)
      for (const gap of s.gaps)
        gap.half = min(gap.half + extra, s.duo ? abs(gap.x - 256) - 6 : 100, gap.x - 6, 506 - gap.x)
    s.gapX = s.gaps[0].x
    s.gapHalf = s.gaps[0].half
    a.sound(g, 'whistle', 256)
  }
  s.until = slams[n] - s.t
  s.close = unit(1 - s.until / 0.24) ** 2 * (1 - ease(unit((-s.until - 0.08) / 0.09)))
  if (s.until <= 1e-6 && !s.hit) {
    s.hit = true
    a.impact(g, 6)
    a.sound(g, 'slam', 256)
    for (const gap of s.gaps) {
      for (const d of [-1, 1]) a.burst(g, gap.x + d * gap.half, 234, gold, 8)
    }
    for (const p of g.players) {
      if (s.gaps.some((gap, i) => (!paired || i === p.id) && abs(p.x - gap.x) <= gap.half)) continue
      strike(g, a, p, p.x)
    }
    const mark = g.spotter
    if (mark && s.gaps.some(({ x, half }) =>
      abs(mark.x - x) <= half && abs(g.players[1 - mark.id].x - x) <= half))
      spotExit(g, 'door')
  }
  return false
}
export function engineAct(g, s, a) {
  if (s.phase === 0) press(g, s, a)
  if (s.phase === 1) flood(g, s, a)
  if (s.phase === 2) wheels(g, s, a)
  if (s.phase === 3) return doors(g, s, a)
  return false
}
export function drawEngineAct(c, g, s) {
  if (!s || s.n == null) return
  if (s.phase === 0) drawPress(c, s)
  if (s.phase === 1) drawFlood(c, g, s)
  if (s.phase === 2) drawWheels(c, g, s)
  if (s.phase === 3) drawDoors(c, g, s)
}
const flash = (t) => (floor(t * 11) % 2 ? gold : cream)
function bolt(c, x, y) {
  box(c, x - 2, y - 2, 5, 5, dark)
  box(c, x - 1, y - 1, 3, 3, steel)
  box(c, x - 1, y - 1, 2, 1, steelLight)
}
function band(c, x, y, w) {
  box(c, x, y, w, 8, dark)
  for (let j = 0; j <= w - 14; j += 12) {
    line(c, x + j, y + 6, x + j + 6, y, gold, 3)
    line(c, x + j + 3, y + 6, x + j + 9, y, gold, 2)
  }
}
function piston(c, x, y, light) {
  if (y > 63) {
    // Two polished rails, a hydraulic cylinder and the red return spring.
    for (const d of [-1, 1]) {
      box(c, x + d * 17 - 3, top, 7, y - top - 24, dark)
      box(c, x + d * 17 - 1, top, 3, y - top - 25, steel)
      box(c, x + d * 17 - 2, top, 1, y - top - 25, steelLight)
    }
    box(c, x - 10, top, 21, y - top - 19, dark)
    box(c, x - 7, top, 15, y - top - 19, steel)
    box(c, x - 5, top, 4, y - top - 19, steelLight)
    box(c, x - 5, top, 1, y - top - 19, cream)
    box(c, x + 4, top, 4, y - top - 19, steelBlue)
    for (let i = y - 35; i >= top + 7; i -= 16) {
      line(c, x - 12, i, x + 8, i - 6, coal, 6)
      line(c, x - 12, i, x + 8, i - 6, paint, 4)
      line(c, x - 10, i, x - 2, i - 2, red)
    }
  }
  const h = max(top, y - 24)
  box(c, x - 25, h, 51, y - h, dark)
  if (y >= top + 22) {
    box(c, x - 21, y - 27, 43, 6, coal)
    box(c, x - 22, y - 22, 45, 8, brass)
    box(c, x - 22, y - 22, 45, 2, gold)
    for (let j = -18; j <= 18; j += 12) bolt(c, x + j, y - 18)
  }
  band(c, x - 23, y - 12, 47)
  box(c, x - 26, y - 5, 53, 5, dark)
  box(c, x - 24, y - 4, 49, 2, light)
}
function drawPress(c, s) {
  const live = pressing(s.local)
  const light = live || s.local < 0.96 ? flash(s.t) : steel
  for (const x of s.xs) {
    if (s.local < 0.96) {
      box(c, x - 28, top, 57, deck - top, '#ff341d3d')
      // The two shoes meet on the deck on impact, even on the longer
      // difficulty lead-ins. Airborne pilots see the descending face.
      const gap = round(27 * (1 - s.progress))
      box(c, x - 28, deck - 4, 57, 4, dark)
      box(c, x - 27, deck - 3, 28 - gap, 2, light)
      box(c, x + gap, deck - 3, 28 - gap, 2, light)
      // Keep the warning inside the collision width. A bright inner edge
      // separates the two dashed guides from red brickwork at sunset.
      for (const d of [-1, 1])
        for (let y = top; y < deck; y += 13) {
          const rail = x + (d < 0 ? -28 : 27)
          box(c, rail - 1, y - 1, 4, 9, dark)
          box(c, rail, y, 2, 7, s.local > 0.56 ? cream : red)
          if (s.local <= 0.56) box(c, x + d * 27, y, 1, 7, gold)
        }
      for (let i = 0; i < 4; i++) {
        const y = 50 + i * 45 + ((s.local * 94) % 45)
        if (y > 226) continue
        for (const d of [-1, 1]) {
          line(c, x + d * 7 - 2, y - 2, x - 2, y + 5, dark, 5)
          line(c, x + d * 7 - 1, y - 1, x - 1, y + 6, s.local > 0.5 ? flash(s.t) : red, 3)
        }
      }
    }
    piston(c, x, s.tip, light)
    // Solid rails cover only the live part of the stroke. They stay lit
    // while the piston rests on the deck and go dark on the return.
    if (live) {
      const end = min(deck, s.tip + 6)
      for (const d of [-1, 1]) {
        box(c, x + d * 28 - 1, top, 3, end - top, dark)
        box(c, x + d * 28, top, 1, end - top, red)
      }
      box(c, x - 28, end - 3, 57, 3, red)
      box(c, x - 27, end - 2, 55, 1, cream)
    }
    if (s.local >= 0.96 && s.local < 1.28) {
      const q = s.local - 0.96
      for (let i = 0; i < 8; i++) {
        const d = i % 2 === 0 ? 1 : -1
        const u = x + d * (21 + q * (58 + 13 * i)),
          v = 239 - (132 + 17 * i) * q + 540 * q * q
        line(c, u, v, u + d * 4, v - 2, i % 3 ? gold : cream, 2)
      }
    }
  }
}
function drawFlood(c, g, s) {
  const t = s.t
  if (s.local < 0.76) {
    for (let x = 0; x < 512; x += 16) {
      const y = surface(g, { height: s.crest }, x)
      box(c, x, y - 2, 12, 5, dark)
      box(c, x + 1, y - 1, 10, 3, s.local > 0.52 ? flash(t) : red)
      if (x % 64 === 0)
        for (const d of [-1, 1]) {
          const h = deck - 6 - ((s.local * 80) % max(1, deck - y - 6))
          line(c, x + 23, h, x + 23 + d * 5, h + 5, dark, 4)
          line(c, x + 24, h + 1, x + 24 + d * 5, h + 6, gold, 2)
        }
      const h = 3 + sin(t * 22 + x) * 2
      box(c, x + 3, deck - h, 10, h, red)
      box(c, x + 5, deck - h, 6, 2, cream)
    }
  }
  // Molten eddies. The crest is within two pixels of the impact surface.
  if (s.height < 243) {
    for (let x = 0; x < 512; x += 4) {
      const y = round(surface(g, s, x) + sin(x * 0.17 + 9 * t) + sin(x * 0.36 - 14 * t))
      const f = sin(x * 0.052 + t * 3) + cos(x * 0.091 - t * 5)
      box(c, x, y, 4, deck - y, '#721c36')
      box(c, x, y, 4, min(deck - y, 34 + f * 9), paint)
      box(c, x, y, 4, min(deck - y, 19 + f * 6), red)
      box(c, x, y, 4, min(deck - y, 7 + f * 2), gold)
      box(c, x, y - 2, 4, 3, cream)
    }
    for (let i = 0; i < 25; i++) {
      const x = (i * 103 + 48 * t) % 512
      const y = surface(g, s, x) + 12 + ((i * 29) % 51) + sin(t * 7 + i) * 4
      if (y < 239) box(c, x, y, 5 + (i % 7), 2, i % 4 ? '#f37a20' : gold)
      const life = (i * 0.32 + t * 1.49) % 1
      const u = i * 21 + sin(i + t * 6) * 6,
        v = surface(g, s, u) - life * 29
      box(c, u, v, 2, 4, life < 0.65 ? gold : red)
    }
  }
}
function wheel(c, x, y, t, d, off) {
  const angle = t * d * 7.7
  for (let i = 0; i < 10; i++) {
    const r = angle + (i * PI) / 5
    const u = x + cos(r) * 18 - 2,
      v = y + sin(r) * 18 - 2
    const X = x + cos(r + d * 0.18) * 22 - 2,
      Y = y + sin(r + d * 0.18) * 22 - 2
    line(c, u - 1, v - 1, X - 1, Y - 1, dark, 7)
    line(c, u, v, X, Y, off ? steelBlue : paint, 5)
    line(c, u + 1, v + 1, X + 1, Y + 1, off ? steelLight : gold, 2)
  }
  disk(c, x, y, 20, dark)
  disk(c, x, y, 18, off ? steel : brass)
  ring(c, x, y, 16, off ? steelLight : gold, 2)
  disk(c, x, y, 14, coal)
  for (let i = 0; i < 5; i++) {
    const r = angle + i * PI * 0.4
    const u = x + cos(r) * 13 - 2,
      v = y + sin(r) * 13 - 2
    line(c, x - 2, y - 2, u, v, off ? steel : paint, 5)
    line(c, x - 1, y - 1, u + 1, v + 1, off ? steelLight : gold, 2)
  }
  disk(c, x, y, 8, dark)
  disk(c, x, y, 6, off ? mint : red)
  disk(c, x, y, 3, cream)
}
function drawWheels(c, g, s) {
  if (s.local >= 1.9) return
  const y = s.axis
  const warm = s.local < 0.7
  if (warm) box(c, 0, y - 26, 512, 52, '#ff291a36')
  for (let x = 0; x < 512; x += 15) {
    const safe = brakeShelter(g, x, y)
    if (warm)
      for (const d of [-1, 1]) {
        box(c, x, y + d * 26 - 1, 10, 3, dark)
        box(c, x + 1, y + d * 26, 9, 1, safe ? mint : red)
      }
    box(c, x, y, 8, 1, safe ? mint : warm ? gold : steelBlue)
  }
  for (const d of s.dirs) {
    if (warm) {
      for (let i = 0; i < (s.dirs.length === 2 ? 5 : 10); i++) {
        const x = d * (23 + i * 52 + ((s.t * 132) % 52)) + (d === 1 ? 0 : 512)
        for (const v of [-1, 1]) {
          line(c, x - 2, y - 2, x - d * 7 - 2, y + v * 7 - 2, dark, 5)
          line(c, x - 1, y - 1, x - d * 7 - 1, y + v * 7 - 1, flash(s.t), 3)
        }
      }
    }
    const x = warm ? (d > 0 ? 0 : 512) : wheelX(s, d)
    const safe = brakeShelter(g, x, y)
    if (!warm)
      for (let i = 0; i < 6; i++) {
        const u = x - d * (24 + ((i * 8 + s.t * 204) % 33)),
          v = y + sin(i + s.t * 27) * 16
        line(c, u, v, u - d * 9, v + 1, safe ? mint : i % 2 ? red : gold, 2)
      }
    wheel(c, x, y, s.t, d, safe)
  }
}
function shutter(c, x, w, y) {
  if (w <= 0) return
  box(c, x, top, w, y - top, dark)
  box(c, x + 3, top, w - 6, y - top - 16, steelBlue)
  for (let j = y - 49; j >= top - 31; j -= 33) {
    if (j >= top) {
      box(c, x + 4, j, w - 8, 2, steelLight)
      box(c, x + 4, j + 2, w - 8, 3, steel)
      box(c, x + 4, j + 24, w - 8, 6, coal)
      box(c, x + 4, j + 30, w - 8, 3, dark)
      for (let i = 13; i < w - 8; i += 20) bolt(c, x + i, j + 12)
    }
  }
  for (let i = x + 4; i < x + w - 8; i += 50) {
    box(c, i, top, 7, y - top - 14, dark)
    box(c, i + 1, top, 4, y - top - 14, brass)
    box(c, i + 1, top, 1, y - top - 14, gold)
  }
  box(c, x, y - 16, w, 16, dark)
  box(c, x + 1, y - 15, w - 2, 2, steelLight)
  band(c, x + 1, y - 12, w - 2)
  box(c, x + 2, y - 4, w - 4, 2, red)
}
function drawDoors(c, g, s) {
  const t = s.t
  if (s.n === 5) {
    const q = unit((duration - t) / 0.19)
    for (let i = 0; i < 24; i++) {
      const dir = i % 2 ? 1 : -1,
        x = ((i * 173) % 512) + dir * (1 - q) * 97,
        y = deck - 12 - ((i * 29) % 190) - (1 - q) * 22
      line(c, x, y, x + dir * 12 * q, y - 3, i % 3 ? gold : cream, 2)
    }
    return
  }
  const paired = s.duo && !s.shared
  const y = round(47 + (deck - 47) * s.close)
  // Bring up the stage tint as the boiler falls. The door edges,
  // numbers and countdown remain solid throughout the handover.
  const opacity = c.globalAlpha ?? 1
  c.globalAlpha = opacity * unit(t / 0.72)
  box(c, 0, top, 512, deck - top, s.until < 0.29 ? '#a4021365' : '#2c001a57')
  c.globalAlpha = opacity
  let left = 0
  for (const gap of [...s.gaps].sort((a, b) => a.x - b.x)) {
    const x = gap.x - gap.half
    shutter(c, left, x - left, y)
    const id = s.gaps.indexOf(gap)
    const fill = paired ? seat({id}) : mint
    box(c, x, top, 2 * gap.half, deck - top, paired ? fill + '40' : '#50ffcc3a')
    for (const d of [-1, 1]) {
      const u = gap.x + d * gap.half
      box(c, u - 2, top, 5, deck - top, dark)
      box(c, u - 1, top, 2, deck - top, fill)
      for (let i = 0; i < 5; i++) box(c, u - 1, top + (i * 42 + ((t * 80) % 42)), 2, 6, cream)
      // The old chevrons travelled away from the doorway, sometimes
      // right across a partner's opening. Sweep into this gap and settle
      // before the shutter lands, even on the narrow central partition.
      for (let i = 0; i < 3 && !s.hit; i++) {
        const v = 112 + i * 45,
          z = u - d * (10 + ((t * 37) % 12))
        for (const f of [-1, 1]) {
          line(c, z - 2, v - 2, z + 7 * d - 2, v + 7 * f - 2, dark, 5)
          line(c, z - 1, v - 1, z + 7 * d - 1, v + 7 * f - 1, fill, 3)
        }
      }
    }
    if (paired) {
      box(c, gap.x - 27, 51, 54, 24, dark)
      box(c, gap.x - 25, 53, 50, 20, fill)
      label(c, 'P' + (id + 1), gap.x, 56, dark, 2)
    }
    box(c, x + 2, 240, 2 * gap.half - 4, 4, fill)
    const ticks = round(9 * unit(s.until / (s.n === 0 ? 1.95 : 1.04)))
    const rail = paired ? 78 : 46
    box(c, gap.x - 28, rail - 2, 56, 8, dark)
    for (let i = 0; i < 9; i++) box(c, gap.x - 26 + i * 6, rail, 5, 4, i < ticks ? fill : coal)
    left = gap.x + gap.half
  }
  shutter(c, left, 512 - left, y)
  // Hot rivets streak past the escaping crew, outside the live exits.
  for (let i = 0; i < 30; i++) {
    const x = (i * 191 + t * 29) % 512,
      v = ((i * 51 + t * 182) % 205) + top
    if (!s.gaps.some((r) => abs(r.x - x) < r.half + 6)) line(c, x, v, x + 1, v + 4, gold, 2)
  }
}
