import { rect as r, line as l, disk, ring, mint, cream, gold, red, dark, clamp, R } from './ink.js'
import { kickCorners } from './combat-ui.js'
import { mineArt, tideArt, novaArt, chordArt, plungeArt, diveY } from './reprisals.js'
const { abs, min, max, sin, cos, PI, round } = Math
const steel = '#7768a1',
  blue = '#54bdfe',
  ice = '#c8faff',
  rust = '#aa4253',
  amber = '#ed7a30',
  pink = '#ff75a4',
  purple = '#a765ef'
const waves = (x, t) => R(1.5 * sin(x * 0.09 + t * 3) + sin(x * 0.16 - t * 7))
function ray(c, q, angle, long = 475, col = gold) {
  const dx = cos(angle),
    dy = sin(angle)
  for (let i = 8; i < long; i += 12) {
    const x = q.x + i * dx,
      y = q.y + i * dy
    if (x < 2 || x > 510 || y < 34 || y > 241) break
    r(c, x - 2, y - 2, 5, 5, dark)
    r(c, x - 1, y - 1, 3, 3, col)
  }
}
function dart(c, x, y, d, col) {
  for (let j = 0; j < 5; j++) {
    r(c, x + j * d - 1, y - 5 + j, 4, 12 - 2 * j, dark)
    r(c, x + j * d, y - 4 + j, 2, 9 - 2 * j, col)
  }
}
function glint(c, x, y, k, col) {
  r(c, x - 1, y - k, 3, 2 * k + 1, col)
  r(c, x - k, y - 1, 2 * k + 1, 3, col)
  r(c, x - 2, y - 2, 5, 5, cream)
}
function gem(c, x, y, col) {
  for (let j = -6; j <= 6; j++) {
    const w = 6 - abs(j)
    r(c, x - w - 2, y + j, 2 * w + 5, 1, dark)
    r(c, x - w, y + j, w + 1, 1, col)
    r(c, x + 1, y + j, w, 1, j < 0 ? cream : steel)
  }
}

// Anchored ironwork on the end-stops. Ore fractures along the same
// seam that is lost on impact, then arcs down to its new platform.
export function quarry(c, g, s, e) {
  const b = s.bore,
    t = s.age
  for (const d of [-1, 1]) {
    const layers = s.piers[+(d > 0)]
    const x = d < 0 ? 0 : 487,
      active = b.dir === d && !b.stopped
    const cap = 244 - 44 * layers
    r(c, x, cap, 25, 244 - cap, dark)
    for (let j = 0; j < layers; j++) {
      const y = 202 - j * 44
      r(c, x + 2, y, 21, 40, '#703745')
      for (let k = 0; k < 4; k++) {
        r(c, x + 4, y + 2 + k * 9, 17, 7, k % 2 ? '#c26e49' : '#ad5848')
        r(c, x + 5, y + 2 + k * 9, 10, 2, '#e99360')
      }
      r(c, x + 2, y + 2, 3, 36, steel)
      r(c, x + 20, y + 2, 3, 36, steel)
      r(c, x, y, 25, 3, cream)
      for (const h of [5, 17]) r(c, x + h, y + 35, 3, 3, gold)
      gem(c, x + 12, y + 18, active ? mint : gold)
    }
    if (!active || !layers) continue
    const edge = d > 0 ? 482 : 29
    const col = b.baited ? mint : gold
    r(c, edge - 2, cap, 5, 244 - cap, dark)
    r(c, edge - 1, cap + 1, 3, 242 - cap, col)
    if (!b.locked)
      for (let j = 0; j < 3; j++)
        dart(c, edge - d * (35 - 6 * sin(t * 8) + j * 10), cap - 9, d, col)
  }
  if (b.plume && !b.fired) {
    for (const n of s.hot || b.plume.wide ? [-0.45, -0.23, 0, 0.23, 0.45] : [-0.28, 0, 0.28])
      ray(c, b.plume, b.plume.theta + n, 355)
    glint(c, b.plume.x, b.plume.y, 9, red)
  }
  if (!b.stopped) {
    const y = 226,
      d = b.dir
    const a = clamp(b.from + d * 35, 24, 488),
      end = clamp(b.end + d * 36, 24, 488)
    const lo = min(a, end),
      hi = max(a, end)
    const frozen = t < b.thaw
    r(c, lo, 218, hi - lo, 25, frozen ? '#54bdfe67' : b.locked ? '#f8424b70' : '#eba63442')
    r(c, lo, 241, hi - lo, 3, frozen ? blue : b.locked ? red : gold)
    const shift = frozen ? 0 : ((R(t * 54 * d) % 25) + 25) % 25
    for (let x = lo + shift; x < hi - 4; x += 25)
      dart(c, x, y, d, b.locked ? cream : gold)
    r(c, end - 2, 184, 5, 59, dark)
    r(c, end - 1, 185, 3, 58, b.baited ? mint : gold)
    if (frozen) {
      for (let j = 0; j < 5; j++) {
        const x = a + d * (j * 6 + 3)
        const top = 180 + j * 3
        const height = 10 + (j % 2) * 6
        for (let k = 0; k < height; k++) {
          const w = R(3 * (1 - k / height))
          r(c, x - w - 1, top + k, 3 + w * 2, 1, dark)
          r(c, x - w, top + k, 1 + w * 2, 1, k < 3 ? ice : blue)
        }
      }
      glint(c, a + 15 * d, 187, R(5 + 2 * sin(21 * t)), ice)
    } else if (b.locked) glint(c, end, 186, 8, red)
  } else {
    const since = t - b.impact
    plungeArt(c, s)
    if (b.crash && since < 0.65) {
      const u = since / 0.65
      for (let i = 0; i < 5; i++) {
        const x = (256 + 238 * b.dir) * (1 - u) + (b.crash.x + (i - 2) * 9) * u
        const y = 203 + (b.crash.y - 203) * u - (88 + i * 6) * sin(PI * u)
        r(c, x - 5, y - 5, 12, 11, dark)
        r(c, x - 3, y - 4, 8, 8, steel)
        r(c, x - 3, y - 4, 8, 2, gold)
      }
    }
    if (b.baited && (s.index > 0 || !s.early) && since < 1.27) {
      const x = b.dir > 0 ? 471 : 41
      for (let j = 0; j < 3; j++) dart(c, x - b.dir * (j * 11 + R(since * 24)), 219, -b.dir, mint)
    }
    if (b.crack != null)
      for (let j = 0; j < 7; j++) {
        const x = b.crack + b.dir * j * 9,
          h = 30 - j * 4
        for (let i = 0; i < h; i += 2) {
          const w = R((i / h) * 6) + 1
          r(c, x - w - 1, 244 - h + i, w * 2 + 2, 2, dark)
          r(c, x - w, 244 - h + i, w * 2, 2, j === 0 ? cream : i < h * 0.5 ? gold : red)
        }
      }
    for (const k of b.stones)
      if (!k.done) {
        r(c, k.x - 31, 238, 62, 6, dark)
        r(c, k.x - 30, 240, 60, 3, red)
        for (let y = k.y + 16; y < 232; y += 11) r(c, k.x - 1, y, 2, 5, gold)
        disk(c, k.x, k.y, 13, dark)
        disk(c, k.x, k.y, 11, rust)
        gem(c, k.x, k.y, gold)
      }
  }
  mineArt(c, s)
}

// The foam is attached to the waterline, not the camera. Bubbles trace
// each jet up from its nozzle and the wheel is tethered to the bell.
export function ocean(c, g, s, e, ready) {
  const v = s.tide,
    y = R(v.water),
    t = s.age
  if (y < 244) {
    r(c, 0, y + 3, 512, max(0, 241 - y), '#1056a08a')
    for (let x = 0; x < 512; x += 4) {
      const h = y + waves(x, t)
      r(c, x, h, 4, 4, blue)
      r(c, x, h, 4, 2, ice)
      if ((x >> 2) % 5 < 3) r(c, x, h + 5, 4, 2, '#349ede')
    }
    for (let j = 0; j < 37; j++) {
      const x = (j * 131 + R(7 * t)) % 510,
        h = y + 12 + ((j * 17 + R(-9 * t) + 4080) % max(2, 240 - y))
      if (h < 242) r(c, x, h, 3 + (j % 12), 1, '#9fefed59')
    }
  }
  for (const jet of v.jets) {
    const x = jet.x
    if (jet.cd === 0 && !v.drain) {
      const bottom = min(241, y + 3)
      for (let j = 0; j < 3; j++) {
        const u = (t * 1.34 + j / 3) % 1,
          h = bottom - 44 * u
        for (const d of [-1, 1]) l(c, x - 1, h, x + d * 8 - 1, h + 6, dark, 4)
        for (const d of [-1, 1]) l(c, x, h, x + d * 8, h + 6, mint, 2)
      }
      for (let j = 0; j < 7; j++) {
        const h = 237 - ((t * 0.74 + j / 7) % 1) * (246 - bottom)
        ring(c, x + R(10 * sin(j * 42 + t * 3)), h, 2 + (j % 3), ice)
      }
    }
    r(c, x - 18, 233, 36, 11, dark)
    r(c, x - 16, 235, 32, 3, jet.cd > 0 ? steel : mint)
    for (let i = -2; i <= 2; i++) r(c, x + i * 6 - 2, 239, 4, 4, steel)
  }
  if (v.net)
    for (const k of v.net) {
      if (k.y > 240 || k.hit) continue
      for (let h = k.y + 12; h < 236; h += 12) r(c, k.x - 1, h, 3, 6, gold)
      r(c, k.x - 25, k.y - 5, 50, 10, dark)
      for (let dx = -20; dx <= 20; dx += 10)
        for (let i = 0; i <= 4; i++)
          r(c, k.x + dx - 4 + i, k.y + 3 + 2 * i, 9 - i * 2, 2, i > 2 ? cream : red)
      r(c, k.x - 23, k.y - 3, 46, 4, red)
    }
  if (v.hooks)
    for (const k of v.hooks) {
      if (k.y < 18) continue
      for (let h = 40; h < k.y - 10; h += 10) r(c, k.x - 1, h, 3, 5, gold)
      r(c, k.x - 2, k.y, 5, 246 - k.y, dark)
      r(c, k.x, k.y, 2, 246 - k.y, steel)
      for (const d of [-1, 1]) {
        l(c, k.x - 2, k.y - 11, k.x + 14 * d - 2, k.y + 6, dark, 5)
        l(c, k.x, k.y - 11, k.x + 14 * d, k.y + 6, red, 2)
        r(c, k.x + 13 * d - 2, k.y, 5, 7, cream)
      }
    }
  if (v.spray && !v.fired && !v.drain)
    for (const q of v.spray) {
      ray(c, q, q.theta)
      if (s.hot || s.index) for (const d of [-1, 1]) ray(c, q, q.theta + d * 0.36, 400, red)
      glint(c, q.x, q.y, 7, red)
    }
  tideArt(c, s, v)
  if (v.drain == null) {
    const x = v.x,
      h = v.y
    for (let j = 0; j <= 20; j++) {
      const u = j / 20,
        xx = e.x + (x - e.x) * u,
        yy = e.y + (h - e.y) * u + 50 * sin(u * PI)
      disk(c, xx, yy, 5, dark)
      disk(c, xx, yy, 3, j % 2 ? blue : steel)
    }
    const col = v.open ? mint : gold
    disk(c, x, h, 23, dark)
    ring(c, x, h, 20, col, 2)
    for (let j = 0; j < 6; j++) {
      const w = t * 0.83 + (j * PI) / 3,
        xx = x + cos(w) * 17,
        yy = h + sin(w) * 17
      l(c, x - 1, h - 1, xx - 1, yy - 1, steel, 4)
      disk(c, xx, yy, 4, col)
    }
    disk(c, x, h, 9, dark)
    gem(c, x, h, col)
    if (ready) kickCorners(c, x, h, 19 + R(1.5 * sin(t * 8)))
  }
  for (const p of g.players)
    if (p.hp && v.air[p.id] > 0.02) {
      const x = clamp(p.x, 14, 498),
        yy = min(240, p.y + 15)
      r(c, x - 13, yy - 2, 26, 5, dark)
      r(c, x - 11, yy, 22 * (1 - v.air[p.id]), 2, v.air[p.id] > 0.62 ? red : ice)
    }
}

// Each honey cell empties from the bottom. The same pair of eyes
// hatches into the stinger that flies down the dotted line.
function wasp(c, x, y, t, friendly) {
  const coat = friendly ? mint : gold
  const stripe = friendly ? steel : rust
  for (const d of [-1, 1]) {
    const wingX = x + d * 10,
      wingY = y - 8 + R(3 * cos(t * 54))
    disk(c, wingX, wingY, 6, dark)
    disk(c, wingX, wingY, 4, friendly ? mint : ice)
    if (friendly) r(c, wingX - 2, wingY - 2, 4, 2, cream)
    r(c, x + d * 9, y, 2, 5, coat)
  }
  disk(c, x, y, 11, dark)
  disk(c, x, y, 8, coat)
  r(c, x - 8, y, 16, 3, stripe)
  r(c, x - 6, y + 6, 12, 2, stripe)
  disk(c, x, y - 1, 8, dark)
  if (friendly) {
    // Joined visor and forked contrail keep it distinct without color.
    r(c, x - 6, y - 4, 12, 4, mint)
    r(c, x - 3, y - 4, 6, 2, cream)
    for (const d of [-1, 1]) {
      l(c, x + d * 3, y + 8, x + d * 6, y + 17, dark, 4)
      l(c, x + d * 3, y + 8, x + d * 6, y + 17, mint, 2)
    }
  } else for (const d of [-1, 1]) r(c, x + d * 4 - 1, y - 4, 3, 5, red)
}
function honeyCell(c, n, age, hatch) {
  const { x, y } = n
  const left = 1 - clamp(age / hatch, 0, 1)
  const urgent = left < 0.3
  const rim = n.flash ? cream : n.ready ? gold : amber
  for (let j = -19; j <= 19; j++) {
    const w = 16 - max(0, abs(j) - 9)
    r(c, x - w - 2, y + j, 2 * w + 5, 1, dark)
    if (abs(j) < 18)
      r(c, x - w, y + j, 2 * w + 1, 1, n.flash || abs(j) > 15 ? rim : amber)
  }
  for (let j = -12; j <= 12; j += 6) {
    const w = 15 - max(0, abs(j) - 6)
    r(c, x - w, y + j, w * 2, 4, rust)
    r(c, x - w, y + j - 2, w * 2, 2, rim)
    if (n.ready) r(c, x - w + 2, y + j - 2, 5, 2, cream)
  }
  // Broken wax records damage. The strip below measures time to hatch.
  if (n.hp * 3 <= n.max * 2) {
    l(c, x + 12, y - 14, x + 8, y - 10, dark, 2)
    l(c, x + 8, y - 10, x + 11, y - 7, dark, 2)
    l(c, x + 11, y - 7, x + 6, y - 2, dark, 2)
  }
  if (n.hp * 3 <= n.max) {
    l(c, x - 10, y + 16, x - 6, y + 12, dark, 2)
    l(c, x - 6, y + 12, x - 10, y + 8, dark, 2)
    l(c, x - 10, y + 8, x - 5, y + 3, dark, 2)
  }
  r(c, x - 15, y + 21, 30, 5, dark)
  r(c, x - 13, y + 22, max(1, R(26 * left)), 3, urgent ? red : gold)
  if (!n.ready) {
    r(c, x - 7, y - 2, 15, 3, dark)
    return
  }
  // The eyes open on the first hittable frame. A single blink turns
  // them into the red eyes of the wasp just before it emerges.
  disk(c, x, y - 1, 8, dark)
  const blink = urgent && left > 0.27
  for (const d of [-1, 1]) {
    r(c, x + d * 4 - 1, y - (blink ? 2 : 4), 3, blink ? 1 : 5, urgent ? red : cream)
    if (age < 0.84) {
      const dx = R(9 + 10 * (0.84 - age))
      for (let j = -3; j <= 3; j++) r(c, x + d * (dx + abs(j)) - 1, y + j - 1, 3, 1, cream)
    }
  }
}
export function colony(c, g, s, e) {
  const h = s.hive,
    t = s.age
  if (h.sting) {
    const q = h.sting,
      u = t - q.at
    if (q.spokes && (!q.sent || (!q.twist && s.index))) {
      for (const angle of q.spokes)
        ray(
          c,
          { x: q.from + q.side * 412, y: 146 },
          angle + (q.sent ? q.side * (s.hot ? 0.12 : 0.145) : 0),
          184,
          q.sent ? red : gold,
        )
    }
    for (const k of q.brood || []) {
      if (k.x < 0 || k.y < 28 || k.x > 512 || k.y > 244) continue
      if (t < k.at) {
        ray(c, k, k.angle, 456, red)
        ring(c, k.x, k.y, 15 + R(12 * (k.at - t)), red, 2)
      }
      for (const d of [-1, 1]) {
        const y = k.y - 10 + R(4 * cos(t * 44))
        disk(c, k.x + d * 12, y, 6, dark)
        disk(c, k.x + d * 12, y, 4, ice)
      }
      disk(c, k.x, k.y, 14, dark)
      disk(c, k.x, k.y, 11, red)
      r(c, k.x - 11, k.y, 23, 4, dark)
      for (const d of [-1, 1]) r(c, k.x + 4 * d - 1, k.y - 5, 3, 6, cream)
    }
    if (u < q.lead + q.span) {
      for (let j = 0; j <= 34; j++) {
        const v = j / 34,
          x = q.from + 412 * q.side * v
        const y = diveY(q, v)
        if (v * q.span + q.lead < u) continue
        if (j % 4 === 1) dart(c, x, y, q.side, red)
        else {
          r(c, x - 2, y - 2, 5, 5, dark)
          r(c, x - 1, y - 1, 3, 3, gold)
        }
        for (const d of [-1, 1]) {
          const edge = y + d * (q.high ? 48 : 45)
          r(c, x - 3, edge - 1, 7, 3, dark)
          r(c, x - 2, edge, 5, 1, red)
        }
      }
    }
  }
  if (h.aim && !h.shot)
    for (const q of h.aim) {
      ray(c, q, q.theta)
      const spread = s.hot || !s.early ? 3 : s.index ? 2 : 1
      for (let i = 1; i <= spread; i++)
        for (const d of [-1, 1]) ray(c, q, q.theta + 0.37 * d * i, 205, red)
      glint(c, q.x, q.y, 7, red)
    }
  const ally = h.ally
  if (ally && !ally.stung) {
    wasp(c, ally.x, ally.y, t, true)
  }
  for (const n of h.nests) {
    const { x, y } = n
    if (n.gone || n.friendly || t < n.delay) continue
    if (!n.hp) {
      const u = clamp((t - n.popped) / 0.48, 0, 1)
      if (u < 1) glint(c, x + (e.x - x) * u, y + (e.y - y) * u - sin(u * PI) * 28, 5, mint)
      continue
    }
    if (n.hatched) {
      if (t < h.at + n.delay + 0.86) ray(c, n.aim, n.aim.angle, 418, red)
      wasp(c, x, y, t, false)
      continue
    }
    if (n.swing) {
      l(c, n.anchor, 30, x, y, dark, 3)
      l(c, n.anchor, 30, x, y, amber, 1)
    } else {
      r(c, x - 1, 30, 3, max(0, y - 36), dark)
      r(c, x, 30, 1, max(0, y - 36), amber)
    }
    honeyCell(c, n, t - n.delay, h.at)
  }
}

// A delayed, mirrored visor distinguishes the copy from both real
// players. The trail ends precisely at the last recorded footprint.
function shade(c, v, t, id) {
  const x = v.x,
    y = v.y
  const stride = v.ground ? (v.run ? R(sin(t * 19) * 3) : 0) : 3
  for (const d of [-1, 1]) {
    r(c, x + 4 * d - 2 + stride * d, y + 4, 6, 7, dark)
    r(c, x + 4 * d - 1 + stride * d, y + 7, 4, 2, purple)
  }
  r(c, x - 8, y - 4, 16, 11, dark)
  r(c, x - 6, y - 3, 12, 8, '#6f355e')
  r(c, x - 9, y - 10, 18, 11, dark)
  r(c, x - 6, y - 13, 12, 3, id ? gold : mint)
  r(c, x - 8, y - 10, 16, 4, purple)
  r(c, x + v.face * 3 - 6, y - 6, 12, 4, pink)
  r(c, x + v.face * 5 - 2, y - 6, 3, 3, cream)
  const dx = cos(v.angle),
    dy = sin(v.angle)
  l(c, x - 1, y - 1, x + dx * 15 - 1, y + dy * 15 - 1, dark, 5)
  l(c, x, y, x + dx * 15, y + dy * 15, pink, 2)
  l(c, x - 5 * v.face, y, x - 18 * v.face, y + R(3 * sin(t * 19)) - 3, purple, 2)
}
export function constellation(c, g, s, e) {
  const m = s.sky,
    t = s.age
  if (m.rewind) {
    for (const q of m.rewind) {
      if (q.safe) {
        const u = clamp((m.frame - m.back) / 55, 0, 1)
        for (let j = 0; j < q.trail.length; j += 8) {
          const f = q.trail[j]
          const a = clamp(1.46 * u - (0.46 * j) / q.trail.length, 0, 1)
          glint(c, mix(f.x, e.x, a), mix(f.y, e.y, a) - 32 * sin(PI * a), 3, mint)
        }
        continue
      }
      if (!q.shade) continue
      const v = q.shade
      for (let j = max(0, q.at); j < q.trail.length; j += 7) {
        const u = q.trail[j]
        r(c, u.x - 2, u.y - 2, 5, 5, dark)
        r(c, u.x - 1, u.y - 1, 3, 3, j % 2 ? red : pink)
      }
      if (q.at < 0) ring(c, v.x, v.y, 18 + R(5 * sin(t * 12)), red, 2)
      shade(c, v, t, q.id)
    }
    return
  }
  for (const q of m.tracks) {
    if (q.out) continue
    const { x, y } = q
    const col = q.id ? gold : mint
    novaArt(c, m, q)
    chordArt(c, m, q)
    for (const k of [q.firstFlare, q.flare])
      if (k) {
        for (const theta of k.angles) ray(c, k, theta, s.sky.goal === 3 ? 100 : 256, red)
        ring(c, k.x, k.y, 9 + R((12 * (k.at - m.frame)) / m.delay), red, 2)
        glint(c, k.x, k.y, 8, pink)
      }
    if (q.caught) {
      const u = clamp((m.frame - q.tag - m.delay) / 28, 0, 1)
      if (u < 1) glint(c, mix(x, e.x, u), mix(y, e.y, u) - 45 * sin(PI * u), 6, col)
      continue
    }
    if (m.frame == null || m.frame < m.length || q.tag != null) {
      ring(c, x, y, 17 + R(1.5 * sin(t * 7)), dark, 3)
      ring(c, x, y, 17 + R(1.5 * sin(t * 7)), col)
      for (let d = 0; d < 4; d++) {
        const a = (PI * d) / 2 + t * 2
        disk(c, x + cos(a) * 17, y + sin(a) * 17, 2, cream)
      }
      if (q.tag != null) {
        ring(c, x, y, 12, col, 2)
        r(c, x - 4, y - 5, 3, 11, col)
        r(c, x + 2, y - 5, 3, 11, col)
      } else {
        disk(c, x, y, 10, dark)
        glint(c, x, y, 10, col)
      }
    }
    const j = max(0, (m.frame || 0) - m.delay)
    for (let i = j; i < q.frames.length; i += 5) {
      const f = q.frames[i]
      r(c, f.x - 2, f.y - 2, 5, 5, dark)
      r(c, f.x - 1, f.y - 1, 3, 3, i % 3 === 0 ? col : pink)
    }
    if (q.shade) shade(c, q.shade, t, q.id)
    else if (q.frames.length) {
      const v = q.frames[0]
      ring(c, v.x, v.y, 14 + R(9 * (1 - m.frame / m.delay)), pink)
    }
    if (q.spark) {
      if (q.spark.returnFire) {
        const { x, y, when } = q.spark
        const u = clamp(1 - (when - t) / 0.27, 0, 1)
        const dx = e.x - x, dy = e.y - y
        const tipX = x + dx * u, tipY = y + dy * u
        ray(c, { x: tipX, y: tipY }, Math.atan2(dy, dx), Math.hypot(dx, dy) * (1 - u), mint)
        for (let j = 3; j > 0; j--) {
          const v = max(0, u - j * 0.045)
          disk(c, x + dx * v, y + dy * v, 5 - j, j === 1 ? gold : amber)
        }
        disk(c, tipX, tipY, 8, dark)
        disk(c, tipX, tipY, 6, mint)
        glint(c, tipX, tipY, 4, cream)
      } else {
        ray(c, q.spark, q.spark.angle, 112, pink)
        glint(c, q.spark.x, q.spark.y, 5, red)
      }
    }
  }
}
const mix = (a, b, t) => a + (b - a) * t
