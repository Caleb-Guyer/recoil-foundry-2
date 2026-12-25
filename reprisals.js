// Follow-ups are chosen before the tell. Movement after the lock can
// evade a strike, never steer it. All coordinates are in arena space.
import { decide, intel } from './instinct.js'
import { clamp, rect, disk, ring, line, dark, red, cream, mint, gold } from './ink.js'

const { min, max, sin, cos, PI, abs, hypot, sign, round } = Math
const unit = (x) => clamp(x, 0, 1)
const violet = '#ad7bea',
  pink = '#ff87b7',
  steel = '#777c98',
  amber = '#fa992b'
export const advanced = (s) => !s.easyTier && s.index >= (s.normal ? 2 : 1)
const damage = (s) => (s.normal ? 1 : 2)

// Motherlode drives a fresh seam through the deck. The warning,
// kickable core and crystal all use the same pivot. Lean into the
// pilot's last dodge on a banked cut, not their live direction.
function stake(g, s, p, at, after) {
  const read = intel(g, p)
  const toward = p.x > 256 ? -1 : 1
  const side = read?.slip || sign(p.vx) || toward
  const x = clamp(p.x + (after ? 0 : clamp(p.vx * 0.28, -44, 44)), 28, 484)
  const skew = decide(g, s, 'seam') < 0.45 ? 0 : side * (after ? 90 : 64)
  const lean = clamp(x + skew, 36, 476) - x
  const length = read?.air > 0.44 || p.y < 165 ? 176 : 125
  return {
    x,
    y: 231,
    lean,
    length,
    at,
    due: at + (s.normal ? 1.18 : 0.94) + decide(g, s, 'grind') * 0.17,
    hits: 0,
  }
}
function drillTargets(g, s, after, a) {
  const b = s.bore
  b.cores = []
  for (const p of g.players)
    if (p.hp) {
      const k = stake(g, s, p, s.age, after)
      if (b.cores.some((q) => abs(q.x - k.x) < 110 || abs(q.x + q.lean - k.x - k.lean) < 95))
        continue
      b.cores.push(k)
    }
  if (b.cores.length) a.sound(g, 'warning', b.cores[0].x)
}
export function crackKick(g, s, p) {
  if (!p.springs || p.dashCD > 0) return false
  const k = s.bore.cores?.find((q) => !q.done && s.age < q.due && hypot(q.x - p.x, q.y - p.y) < 61)
  if (!k) return false
  k.kicker ??= p.id
  return true
}
export function coreHeight(k, t) {
  const v = t - k.due
  return unit(v / 0.17) * unit((0.52 - v) / 0.2)
}
const width = 32
export function mineTick(g, s, a) {
  const b = s.bore
  if (b.firstCut && !b.cut && s.age >= 0.18) {
    b.cut = true
    drillTargets(g, s, false, a)
  }
  if (b.stopped && !b.after && s.age >= b.impact + 0.72) {
    b.after = true
    drillTargets(g, s, true, a)
  }
  for (const k of b.cores || []) {
    if (k.done) continue
    if (k.kicker != null) {
      k.done = true
      const p = g.players[k.kicker]
      p.springs--
      p.kicks = (p.kicks || 0) + 1
      p.dashCD = 0.47
      p.vy = -217
      p.ground = false
      p.stand = null
      p.cut = true
      g.spent = (g.spent || 0) + 1
      a.ring(g, k.x, k.y, 34, mint)
      a.burst(g, k.x, k.y, mint, 10)
      a.sound(g, 'chain', k.x)
      continue
    }
    if (s.age < k.due) continue
    if (!k.popped) {
      k.popped = true
      a.sound(g, 'slam', k.x)
      a.burst(g, k.x, k.y, amber, 6)
    }
    const u = coreHeight(k, s.age)
    if (s.age >= k.due + 0.52) {
      k.done = true
      continue
    }
    for (const p of g.players) {
      const h = (244 - p.y) / k.length
      if (
        p.hp &&
        !(k.hits & (1 << p.id)) &&
        h >= 0 &&
        h <= u &&
        abs(p.x - k.x - k.lean * h) < width
      ) {
        k.hits |= 1 << p.id
        a.hurt(g, p, k.x, damage(s))
      }
    }
  }
}
export function mineArt(c, s) {
  for (const k of s.bore.cores || []) {
    if (k.done) continue
    const q = unit((s.age - k.at) / (k.due - k.at))
    if (q < 1) {
      for (let h = 0; h < k.length; h += 10) {
        const x = k.x + (k.lean * h) / k.length
        for (const d of [-1, 1]) {
          rect(c, x + d * width - 2, 241 - h, 5, 5, dark)
          rect(c, x + d * width - 1, 242 - h, 3, 3, q > 0.68 ? cream : red)
        }
      }
      rect(c, k.x - width, 241, 2 * width, 3, red)
      disk(c, k.x, 230, 14, dark)
      ring(c, k.x, 230, 14, mint, 2)
      for (let j = -9; j <= 9; j++) {
        const w = 10 - abs(j)
        rect(c, k.x - w, 230 + j, w * 2 + 1, 1, j < -4 ? cream : j < 1 ? gold : red)
      }
      rect(c, k.x - width, 241, 2 * width * q, 3, cream)
    } else {
      const u = coreHeight(k, s.age)
      for (let h = 0; h <= k.length * u; h += 2) {
        const x = k.x + (k.lean * h) / k.length,
          y = 243 - h
        const w = min(width, round((k.length * u - h) * 1.55) + 4)
        rect(c, x - w, y, 2 * w, 2, dark)
        rect(c, x - w + 2, y, 2 * w - 4, 2, red)
        rect(c, x - w * 0.66, y, w, 2, amber)
        rect(c, x - w * 0.48, y, w * 0.25, 2, cream)
      }
    }
  }
}

// Star Reader leaves a nova on a recorded footstep. The centre stays
// anchored to that sample, even if the pilot jumps or turns around.
export function novaTick(g, s, r, p, a, i) {
  if (r.nova && i >= r.nova.due) {
    const n = r.nova
    if (!n.hit && hypot(n.x - p.x, n.y - p.y) <= n.radius) {
      n.hit = true
      a.hurt(g, p, n.x, damage(s))
    }
    if (i === n.due) {
      a.ring(g, n.x, n.y, n.radius, red)
      a.burst(g, n.x, n.y, pink, 9)
      a.sound(g, 'blast', n.x)
    }
    if (i >= n.due + (s.normal ? 0 : 25)) r.nova = null
  }
  // Stop scheduling before rewind so a departing warning can never
  // leave an invisible blast during the reverse replay.
  if (
    !p.hp ||
    r.nova ||
    i < r.nextNova ||
    i >= s.sky.length - 33 ||
    i + 89 >= s.sky.length + s.sky.delay
  )
    return
  const past = r.frames[max(0, r.frames.length - 1 - Math.floor(decide(g, s, 'print') * 15))]
  if (!past) return
  const due = i + (s.normal ? 68 : 55) + Math.floor(decide(g, s, 'starfall') * 10)
  r.nova = { x: past.x, y: past.y, start: i, due, radius: s.normal ? 62 : 94 }
  r.nextNova = s.normal ? Infinity : due + 17
  a.sound(g, 'warning', past.x)
}
export function novaArt(c, m, q) {
  const k = q.nova
  if (!k) return
  const { x, y, radius } = k
  const u = unit((m.frame - k.start) / (k.due - k.start))
  if (u === 1) disk(c, x, y, k.radius, '#dc293954')
  // A stationary outer rim for range, an inner rim for time.
  for (let i = 0; i < 40; i++) {
    const theta = (i * PI) / 20
    const X = x + cos(theta) * radius,
      Y = y + sin(theta) * radius
    if (Y > 244 || Y < 32) continue
    rect(c, X - 2, Y - 2, 5, 5, dark)
    rect(c, X - 1, Y - 1, 3, 3, u > 0.74 ? cream : red)
    const a = theta + u,
      r = radius * u
    if (i % 2 === 0 && y + sin(a) * r <= 244 && y + sin(a) * r >= 32)
      rect(c, x + cos(a) * r - 1, y + sin(a) * r - 1, 3, 3, u > 0.74 ? red : violet)
  }
  disk(c, x, y, 11, dark)
  for (let j = -9; j <= 9; j++) {
    const w = 1 + round(8 * (1 - abs(j) / 9) ** 2)
    rect(c, x - w, y + j, w * 2 + 1, 1, j % 3 ? red : pink)
  }
  rect(c, x - 6, y - 13, 13, 3, q.id ? gold : mint)
}

// Bell Diver trades its falling net for a pair of chained buoys.
// Their rail is set relative to the full tide. Turning the wheel
// before they cross the arena drops both of them.
export function tideLine(g, s, v) {
  const p = g.players.find((p) => p.hp && p.y < 150) || g.players.find((p) => p.hp)
  const dir = (p.x > 256 ? 1 : -1) * (decide(g, s, 'haul') < 0.68 ? 1 : -1)
  const high = p.y < 160
  const y = high ? v.top - 14 : v.top + 53
  const target = high ? v.top + 42 : v.top - 14
  // Send the mines through the crest as the jets launch. On a
  // second sweep the two mines can arrive a half-wave apart.
  const at = v.rise + (s.normal ? 0.17 : -0.47)
  // Leave one side open for the first handoff.
  v.buoys = {
    dir,
    y,
    target,
    at,
    launch: at + (s.normal ? 1.15 : 0.96),
    span: 1.24 / s.scale,
    hits: 0,
    split: !s.normal && (s.index >= 2 || decide(g, s, 'crest') < 0.54),
  }
}
export function floatHeight(q, u, j = 0) {
  const base = q.y + (q.target - q.y) * u + 18 * sin(2 * PI * u)
  return j && q.split ? clamp(base + (q.target > q.y ? 59 : -59), 66, 217) : base
}
export function tideTick(g, s, v, a) {
  const q = v.buoys
  if (!q || s.age < q.at) return
  if (v.drain != null) {
    q.done = true
    q.vents = []
    return
  }
  // At high pressure the departing chain tears open the floor.
  // Vent markers lock when the wheel opens. A kick shuts all of them.
  if (!s.normal && v.open && !q.vents) {
    q.vents = []
    for (const p of g.players)
      if (p.hp && q.vents.every((k) => abs(k.x - p.x) > 114)) {
        q.vents.push({ x: clamp(p.x, 36, 476), at: s.age, due: s.age + 1.03, hits: 0 })
      }
    a.sound(g, 'warning', v.x)
  }
  for (const k of q.vents || []) {
    if (s.age < k.due) continue
    const u = (s.age - k.due) / 0.55
    if (u > 1) continue
    for (const p of g.players)
      if (p.hp && !(k.hits & (1 << p.id)) && abs(p.x - k.x) < 37 && p.y > 244 - ventHeight(u)) {
        k.hits |= 1 << p.id
        a.hurt(g, p, k.x, damage(s))
      }
  }
  if (q.done) return
  if (!q.warned) {
    q.warned = true
    a.sound(g, 'warning', q.dir > 0 ? 20 : 492)
  }
  const u = (s.age - q.launch) / q.span
  if (u < 0) return
  for (let j = 0; j < 2; j++) {
    const progress = u - j * 0.18
    if (progress < 0 || progress > 1) continue
    const x = 256 + q.dir * (progress - 0.5) * 480,
      y = floatHeight(q, progress, j)
    for (const p of g.players)
      if (p.hp && !(q.hits & (1 << p.id)) && hypot(p.x - x, p.y - y) < 22) {
        q.hits |= 1 << p.id
        a.hurt(g, p, x, damage(s))
      }
  }
  if (u > 1.18) q.done = true
}
const ventHeight = (u) => 148 * unit(u * 2.9) * unit(3 - 3 * u)
export function tideArt(c, s, v) {
  const q = v.buoys
  if (!q || s.age < q.at) return
  for (const k of q.vents || []) {
    const u = (s.age - k.due) / 0.55
    if (u > 1) continue
    if (u < 0) {
      for (let i = 0; i < 11; i++) {
        const t = ((s.age - k.at) * 1.2 + i / 11) % 1
        ring(c, k.x + round(29 * sin(i * 17)), 236 - 103 * t, 2 + (i % 4), '#c3ffff')
      }
      rect(c, k.x - 37, 236, 74, 8, dark)
      rect(c, k.x - 37, 238, 74, 3, red)
      rect(c, k.x - 37, 238, 74 * unit((s.age - k.at) / 1.03), 3, cream)
    } else {
      const h = ventHeight(u)
      rect(c, k.x - 37, 244 - h, 74, h, '#3fdbffe0')
      for (let j = -3; j <= 3; j++) {
        const y = 244 - h
        rect(c, k.x + 10 * j - 3, y, 5, h, '#bbfcff')
        disk(c, k.x + 10 * j, y, 6, j % 2 ? cream : red)
      }
    }
  }
  if (q.done) return
  const u = (s.age - q.launch) / q.span
  for (let j = 1; j >= 0; j--) {
    const t = u - j * 0.18
    if (t > 1 || (j && t < 0 && !q.split)) continue
    if (q.split || !j)
      for (let i = 0; i <= 40; i++) {
        if (i / 40 < t - (q.split ? 0 : 0.18)) continue
        const x = 256 + q.dir * (i / 40 - 0.5) * 480,
          y = floatHeight(q, i / 40, j)
        for (const d of [-1, 1]) {
          rect(c, x - 2, y + d * 22 - 2, 4, 4, dark)
          rect(c, x - 1, y + d * 22 - 1, 2, 2, d < 0 ? red : cream)
        }
      }
    const k = max(0, t),
      x = 256 + q.dir * (k - 0.5) * 480,
      y = floatHeight(q, k, j)
    for (let m = 0; m < 8; m++) {
      const a = (m * PI) / 4 + 5 * s.age
      line(c, x, y, x + cos(a) * 17, y + sin(a) * 17, steel, 5)
      disk(c, x + cos(a) * 17, y + sin(a) * 17, 2, red)
    }
    disk(c, x, y, 13, dark)
    ring(c, x, y, 10, red, 2)
    disk(c, x, y, 5, amber)
    rect(c, x - 3, y - 2, 7, 2, cream)
  }
}

// The queen banks between heights on later passes.
// Both the dotted preview and her body sample this one curve.
export function diveY(q, u) {
  if (!q.bank) return (q.high ? 113 : 199) + (q.high ? 26 : 17) * sin(PI * u)
  const turn = unit((u - q.bank + 0.29) / 0.58)
  return (q.high ? 111 : 210) + (q.high ? 99 : -99) * turn * turn * (3 - 2 * turn)
}

// The spinning head detaches at the wall. Its landing column freezes
// before the plunge, and the core of that column keeps doing damage as
// it passes through the ledges. A side step works from every height.
export function plungeTick(g, s, b, a, t) {
  if (!b.borers && t > 0.98) {
    b.borers = []
    for (const p of g.players)
      if (p.hp) {
        const read = intel(g, p)
        const x = clamp(p.x + clamp((read?.dx || 0) * 0.5, -26, 26), 30, 482)
        if (b.borers.some((q) => abs(q.x - x) < 102)) continue
        const lean = (x > 256 ? -1 : 1) * (decide(g, s, 'hook') < 0.5 ? 53 : 0)
        b.borers.push({
          x,
          y: 43,
          lean,
          at: s.age,
          due: s.age + 0.88 + decide(g, s, 'drilltime') * 0.16,
        })
      }
    a.sound(g, 'warning', b.end)
  }
  for (const q of b.borers || []) {
    if (q.done || s.age < q.due) continue
    const u = unit((s.age - q.due) / 0.38)
    q.y = 43 + 190 * u
    for (const p of g.players) {
      if (!p.hp || b.fallen & (1 << p.id)) continue
      const x = q.x + q.lean * (1 - u)
      if (abs(p.x - x) < 38 && abs(p.y - q.y) < 28) {
        b.fallen = (b.fallen || 0) | (1 << p.id)
        a.hurt(g, p, x, damage(s))
      }
    }
    if (u === 1) {
      q.done = true
      a.burst(g, q.x, 234, gold, 10)
      a.impact(g, 3, 0.03)
    }
  }
}
export function plungeArt(c, s) {
  for (const q of s.bore.borers || []) {
    if (q.done) continue
    const x = q.x + (q.lean * (233 - q.y)) / 190
    const t = unit((s.age - q.at) / (q.due - q.at))
    for (let y = q.y + 28; y < 242; y += 9) {
      const X = q.x + (q.lean * (233 - y)) / 190
      for (const d of [-1, 1]) {
        rect(c, X + 38 * d - 2, y - 1, 5, 4, dark)
        rect(c, X + 38 * d - 1, y, 3, 2, t > 0.78 ? cream : red)
      }
    }
    rect(c, q.x - 38, 238, 76, 6, dark)
    rect(c, q.x - 38, 240, 76, 3, red)
    rect(c, q.x - 38 * t, 240, 76 * t, 3, cream)
    rect(c, x - 26, q.y - 13, 52, 12, dark)
    rect(c, x - 24, q.y - 11, 48, 6, red)
    for (let i = 0; i < 9; i++) {
      const w = 23 - 2 * i,
        y = q.y - 3 + 3 * i
      rect(c, x - w - 1, y - 1, 2 * w + 2, 5, dark)
      rect(c, x - w, y, 2 * w, 3, (round(24 * s.age) + i) % 3 ? amber : cream)
    }
  }
}

// A solar chord runs from the Reader's eye through an earlier footprint.
// The light traces the exact strike in advance. Keep moving across it,
// or trap the echo to cancel the beam before it goes live.
export function chordTick(g, s, e, r, p, i, a) {
  if (i >= r.rayAt && !r.chord && i < s.sky.length && i + 69 < s.sky.length + s.sky.delay) {
    const pt = r.frames[max(0, r.frames.length - 3)]
    const x = clamp(e.x + (p.x > e.x ? -55 : 55), 45, 467),
      y = 58
    const theta = Math.atan2(pt.y - y, pt.x - x)
    r.chord = { x, y, cos: cos(theta), sin: sin(theta), start: i, due: i + 55 }
    a.sound(g, 'warning', x)
  }
  const q = r.chord
  if (!q || i < q.due) return
  if (i > q.due + 13) {
    r.chord = null
    r.rayAt = i + 15
    return
  }
  const u = (p.x - q.x) * q.cos + (p.y - q.y) * q.sin
  if (!q.hit && u >= 0 && abs((p.x - q.x) * q.sin - (p.y - q.y) * q.cos) < 28) {
    q.hit = true
    a.hurt(g, p, q.x, damage(s))
  }
  if (i === q.due) a.sound(g, 'rail', q.x)
}
export function chordArt(c, m, r) {
  const q = r.chord
  if (!q) return
  const u = unit((m.frame - q.start) / (q.due - q.start))
  for (let i = 1; i <= 540; i += u === 1 ? 5 : 12) {
    const x = q.x + i * q.cos,
      y = q.y + i * q.sin
    if (y > 248 || y < 28 || x < 0 || x > 512) break
    if (u < 1) {
      for (const d of [-1, 1]) {
        const xx = x + d * q.sin * 28,
          yy = y - d * q.cos * 28
        rect(c, xx - 2, yy - 2, 5, 5, dark)
        rect(c, xx - 1, yy - 1, 3, 3, u < 0.75 ? pink : cream)
      }
    } else {
      for (const [width, col] of [
        [28, '#ff355735'],
        [17, '#fe62ad65'],
        [6, cream],
      ]) {
        line(c, x - q.sin * width, y + q.cos * width, x + q.sin * width, y - q.cos * width, col, 6)
      }
    }
  }
  disk(c, q.x, q.y, 13, dark)
  ring(c, q.x, q.y, 12, r.id ? gold : mint, 2)
  disk(c, q.x, q.y, round(3 + 6 * u), pink)
  rect(c, q.x - 2, q.y - 6, 5, 13, cream)
}
