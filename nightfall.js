import { choose } from './read.js'
import { normalExpressPair } from './difficulty.js'
import { spotExit } from './spotter.js'
import { rect, line, disk, ring, clamp, cream, dark, red, gold, mint } from './ink.js'
const { abs, round, floor, PI, sin, cos, hypot, min, max, sqrt } = Math
const turn = 2 * PI
const violet = '#9556bb',
  sky = '#aaefff',
  ember = '#ff7962',
  ink = '#100f29',
  lilac = '#d2adff'
const hints = {
  echo: 'KEEP AHEAD OF YOUR ECHO',
  blades: 'STEP OFF BOTH DOTTED LINES',
  moon: 'FLEE THE DARK MOONS',
  dawn: 'RUN FROM THE LAST ECLIPSE',
}
const order = [
  ['echo'],
  ['blades', 'blades', 'echo'],
  ['moon', 'blades', 'moon', 'echo'],
  ['echo', 'blades', 'moon', 'echo', 'blades', 'dawn'],
]
// Five clearly separated warnings in the same seven-second escape.
const assistedDawn = ['echo', 'blades', 'moon', 'echo', 'dawn']
const strike = { echo: 44, blades: 50, moon: 52, dawn: 55 }
const span = { echo: 6, blades: 7, moon: 10, dawn: 11 }
const period = [107, 95, 84, 70]
const breakDistance = 95
const close = (ps) => ps.length === 2 && hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) < breakDistance

function plant(s, pilots, time) {
  const { kind, cycle } = s
  const pair = pilots.length === 2 && !s.assisted
  const flip = cycle % 2 ? -1 : 1
  const target = (p, extra) => s.marks.push({ x: p.x, y: p.y, at: s.lead + time, ...extra })
  if (kind === 'blades') {
    // Two fixed sight lines. One pilot can bait both in a solo fight.
    const width = pair ? 29 : 19
    target(pilots[0], { slope: 0.59 * flip, width })
    target(pilots[1] || pilots[0], { slope: -0.59 * flip, width })
  } else {
    for (const p of pilots) {
      const r =
        kind === 'echo'
          ? pair
            ? 38
            : 27
          : (kind === 'moon' ? 54 : 68) + (pair ? (s.bound ? 29 : 15) : 0)
      // Coalesce stacked imprints. An overlapping pair never deals two hits.
      if (s.marks.some((m) => hypot(m.x - p.x, m.y - p.y) < r * 0.74)) continue
      target(p, { r, face: p.face || 1, owner: p.id })
    }
  }
}
function inside(m, p) {
  if (m.slope) return abs(p.x - m.x - (p.y - m.y) * m.slope) <= m.width
  return hypot(m.x - p.x, m.y - p.y) <= m.r
}

// Frame numbers keep every pulse identical through hit stops and checkpoint
// reloads. No reference to an actor is held beyond the instant of a mark.
export function nightAct(g, s, a) {
  const frame = max(1, round(s.t * 60)),
    final = s.phase === 3
  // Express crews have far fewer parts. Space out repeat attacks on the
  // short route, while preserving the actual tells and the seven-second coda.
  const assisted = g.difficulty === 0
  const normal = g.difficulty === 1 && (final || !normalExpressPair(g))
  const interval = period[s.phase] + (!final && g.totalLegs === 10 ? 22 : 0) +
    (assisted ? (final ? 14 : 26) : normal && !final ? 13 : 0)
  const cycle = floor((frame - 1) / interval)
  const age = ((frame - 1) % interval) + 1
  const pilots = g.players.filter((p) => p.hp > 0)
  if (final) s.remaining = max(0, 7 - s.t)
  if (final && frame >= 420) {
    if (!s.done) {
      a.sound(g, 'whistle', 256)
      a.impact(g, 6)
      a.burst(g, 256, 137, cream, 32)
      a.ring(g, 256, 137, 94, mint)
    }
    s.done = true
    s.hint = 'DAYBREAK'
    s.progress = 1
    s.remaining = 0
    s.marks = []
    return true
  }
  if (!pilots.length) return false
  if (s.cycle !== cycle) {
    s.cycle = cycle
    if (assisted) s.assisted = true
    s.kind = final && assisted ? assistedDawn[cycle] : order[s.phase][cycle % order[s.phase].length]
    const e = !final && g.foes?.find((f) => f.kind === 'ghost')
    if (e?.read && g.totalLegs === 24 && (s.phase || cycle)) {
      const r = e.read
      if (choose(g, e, 'eclipse') < 0.78)
        s.kind =
          r.stack > 0.36 || r.stationary > 0.6
            ? 'moon'
            : r.air > 0.36 || r.spread > 0.4
              ? 'blades'
              : 'echo'
    }
    s.hint = hints[s.kind]
    s.marks = []
    s.lead = strike[s.kind] + (assisted ? 17 : normal ? (final ? 3 : 9) : 0)
    s.bound = !assisted && close(pilots)
    a.sound(g, s.kind === 'echo' ? 'select' : 'warning', 256)
    plant(s, pilots, 0)
  }
  const kind = s.kind
  s.age = age
  s.progress = final ? frame / 420 : min(1, age / s.lead)
  // Only a pair already clustered at lock-on is cursed. Get far enough
  // apart once to snap the strand. It cannot reconnect until a fresh tell.
  if (s.bound && !close(pilots)) {
    s.bound = false
    if (pilots.length === 2) {
      a.sound(g, 'select', 256)
      for (const p of pilots) a.ring(g, p.x, p.y, 19, mint)
    }
  }
  s.hint = s.bound ? 'SPLIT UP TO BREAK THE CURSE' : hints[kind]
  if (kind === 'echo' && (assisted ? age === 13 : age === 7 || age === 13 || (!normal && age === 19)))
    plant(s, pilots, age - 1)
  if (age === s.lead) {
    a.sound(g, kind === 'blades' ? 'rail' : kind === 'echo' ? 'dash' : 'blast', 256)
    if (kind !== 'echo') a.impact(g, kind === 'dawn' ? 5 : 2)
  }
  for (const m of s.marks)
    if (age === m.at) {
      a.burst(g, m.x, m.y, kind === 'echo' ? lilac : gold, kind === 'echo' ? 5 : 10)
    }
  // Pilots can parry with an invulnerable dash or kick. Damage goes through
  // the regular hurt path, including shields and co-op rescue protection.
  for (const p of pilots) {
    const m = s.marks.find((m) => age >= m.at && age < m.at + span[kind] && inside(m, p))
    if (m) a.hurt(g, p, m.x)
    else if (s.bound && age === s.lead) a.hurt(g, p, p.x + (p.id ? -1 : 1))
  }
  if (final && g.spotter && age === s.lead) {
    const mark = g.spotter, mate = pilots[0]
    if (hypot(mark.x - mate.x, mark.y - mate.y) < 44 &&
        !s.marks.some(m => m.at === age && (inside(m, mark) || inside(m, mate))))
      spotExit(g, 'dawn')
  }
  if (age >= s.lead) s.bound = false
  return false
}

export function drawNightAct(c, g, s) {
  if (!s?.marks || s.done) return
  if (s.phase === 3) {
    // Let the dragon's lanterns form the clock. The escape marks below
    // still appear at full contrast from the very first frame.
    const opacity = c.globalAlpha ?? 1
    c.globalAlpha = opacity * clamp((s.t - 0.32) / 0.45, 0, 1)
    clock(c, s)
    c.globalAlpha = opacity
  }
  for (const m of s.marks) {
    const left = m.at - s.age
    if (left <= -span[s.kind]) continue
    const k = clamp(1 - left / s.lead, 0, 1)
    if (s.kind === 'blades') blade(c, m, s.t, k)
    else if (s.kind === 'echo') echo(c, m, s.t, k)
    else moon(c, m, s.t, k)
  }
  if (s.bound) curse(c, g.players, s)
}

function curse(c, [a, b], s) {
  const hot = s.age / s.lead
  const inkColor = hot > 0.72 ? cream : gold
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2
  // Point away from the partner, including when stacked on two decks.
  const vertical = abs(a.y - b.y) > abs(a.x - b.x)
  const first = vertical ? a.y <= b.y : a.x <= b.x
  for (const p of [a, b]) {
    ring(c, p.x - 1, p.y - 1, 19, dark, 4)
    ring(c, p.x, p.y, 19, red, 2)
    const d = p === (first ? a : b) ? -1 : 1
    for (const k of [0, 7]) {
      const u = (25 + k + floor((s.t * 35) % 6)) * d
      const X = p.x + (vertical ? 0 : u), Y = p.y + (vertical ? u : 0)
      for (const j of [-1, 1]) {
        const U = X + (vertical ? j : -d) * 5, V = Y + (vertical ? -d : j) * 5
        line(c, U - 2, V - 2, X - 2, Y - 2, dark, 5)
        line(c, U - 1, V - 1, X - 1, Y - 1, inkColor, 3)
      }
    }
  }
  const n = max(1, floor(hypot(a.x - b.x, a.y - b.y) / 6))
  for (let j = 0; j <= n; j++) {
    const q = j / n,
      u = a.x + (b.x - a.x) * q,
      v = a.y + (b.y - a.y) * q + sin(q * PI) * sin(s.t * 12 + q * 9) * 4
    rect(c, u - 3, v - 3, 7, 7, dark)
    rect(c, u - 2, v - 2, 5, 5, j % 2 ? red : inkColor)
    rect(c, u - 1, v - 1, 3, 3, dark)
  }
  flare(c, x, y, 6 + round(hot * 5), inkColor)
}

function flare(c, x, y, n, col = cream) {
  rect(c, x - 1, y - n, 3, 2 * n + 1, dark)
  rect(c, x - n, y - 1, 2 * n + 1, 3, dark)
  rect(c, x, y - n, 1, n * 2 + 1, col)
  rect(c, x - n, y, n * 2 + 1, 1, col)
  rect(c, x - 1, y - 1, 3, 3, cream)
}
function beads(c, x, y, r, n, t, col, progress = 0) {
  for (let j = 0; j < n; j++) {
    const a = t + (j * turn) / n,
      u = x + cos(a) * r,
      v = y + sin(a) * r
    rect(c, u - 2, v - 2, 5, 4, dark)
    rect(c, u - 1, v - 1, 3, 2, j < n * progress ? gold : col)
  }
}
const hood = [
  '     #######     ',
  '   ##VLLLLLV##   ',
  '  #VLWWLLLLLLV#  ',
  ' #VLWWLLVVVVLLV# ',
  ' #VLWLVV####VLL# ',
  '#VLLV###NNNN##LV#',
  '#VLV#NNNNNNNNN#V#',
  '#VV#NRRNNNNRRN#V#',
  '#VV#NWWRNNRWWN#V#',
  ' #VV#NRRNNRRN#V# ',
  ' #LVV##NNNN##VL# ',
  '  ##VLV####VLV#  ',
  '   #RVVLLLLVR#   ',
  '  #WGRRRRRRGW#   ',
  '  ###GGGWGGG##   ',
]
const hue = { '#': ink, N: '#381844', V: '#784498', L: lilac, W: cream, R: red, G: gold }
function echo(c, m, t, k) {
  const { x, y, r, face } = m
  const hot = k === 1
  if (hot) {
    disk(c, x, y, r, '#eb3c5f8a')
    ring(c, x, y, r, ink, 3)
    ring(c, x + 1, y + 1, r, cream)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + 0.29
      line(c, x, y, x + r * cos(a), y + r * sin(a), gold, 2)
    }
  } else {
    // The afterimage stays fixed. Flood its footprint as the replay
    // approaches so its reach is visible behind a pilot or another echo.
    disk(c, x, y, r, '#c3184040')
    // A merged echo can be entirely behind two helmets near the deck.
    // Keep a bright, continuous rim between the countdown beads.
    ring(c, x, y, r, ink, 4)
    ring(c, x, y, r, red, 2)
    beads(c, x, y, r, 12, -PI / 2, red, k)
  }
  // A ghost in a pilot's helmet. The trail stays behind even when the
  // player crosses over it, so neither the mark nor the cut can turn.
  const yc = y + 2 * sin(t * 8 + m.x * 0.03)
  for (let j = 0; j < 3; j++) {
    let a = x + face * (j - 1) * 5,
      b = yc + 4
    for (let i = 1; i <= 6; i++) {
      const u = a - face * (1.8 + 0.92 * sin(t * 14 + j + i)),
        v = b + 1 + (j + 0.1) * 0.93
      line(c, a - 1, b - 1, u - 1, v - 1, dark, 5)
      line(c, a, b, u, v, hot ? gold : j === 0 ? sky : violet, 3)
      a = u
      b = v
    }
  }
  for (const [v, row] of hood.entries())
    for (let i = 0; i < row.length; i++) {
      const col = hue[row[i]]
      if (col) rect(c, x + i - 8, yc + v - 10, 1, 1, hot && row[i] === 'L' ? gold : col)
    }
  const a = k * turn - PI / 2
  flare(c, x + cos(a) * r, y + sin(a) * r, 4, k > 0.7 ? cream : ember)
}

function blade(c, m, t, k) {
  const { x, y, slope, width } = m
  const at = (h) => x + (h - y) * slope
  const hot = k === 1
  // The two engraved borders are exactly the edges of the damaging strip.
  for (let v = 28; v <= 245; v++) {
    const u = at(v)
    if (u < -width || u > 512 + width) continue
    rect(c, u - width, v, width * 2 + 1, 1, hot ? '#ff3749b8' : '#df294a3b')
    if (hot) {
      rect(c, u - 9, v, 19, 1, red)
      rect(c, u - 5, v, 11, 1, gold)
      rect(c, u - 2, v, 5, 1, cream)
    } else if ((v + floor(t * 28)) % 11 < 6) {
      rect(c, u - 2, v, 5, 1, dark)
      rect(c, u - 1, v, 3, 1, k > 0.75 ? cream : red)
    }
  }
  for (const d of [-width, width]) {
    line(c, at(28) + d - 1, 28, at(245) + d - 1, 245, ink, 3)
    line(c, at(28) + d, 28, at(245) + d, 245, hot ? cream : k > 0.75 ? gold : ember)
  }
  for (const sign of [-1, 1]) {
    const v = y + sign * (1 - k) * min(114, sign < 0 ? y - 32 : 244 - y),
      u = at(v)
    // Faceted, comet-tailed knives close on the last recorded position.
    for (let i = 0; i < 33; i++) {
      const h = v + i * sign
      const w = round(i < 21 ? i * 0.36 : (33 - i) * 0.6)
      rect(c, at(h) - w - 1, h, 2 * w + 3, 1, ink)
      rect(c, at(h) - w, h, w + 1, 1, violet)
      rect(c, at(h), h, w + 1, 1, k > 0.75 ? gold : sky)
      rect(c, at(h), h, 1, 1, cream)
    }
    flare(c, at(v + 21 * sign), v + 21 * sign, 6)
  }
  flare(c, x, y, hot ? 13 : 6, gold)
}

function eye(c, x, y, w, open) {
  const h = max(1, round(w * 0.55 * open))
  for (let u = -w; u <= w; u++) {
    const v = round(h * (1 - abs(u / w) ** 1.5))
    rect(c, x + u, y - v - 2, 1, 2 * v + 5, violet)
    rect(c, x + u, y - v, 1, 2 * v + 1, cream)
  }
  disk(c, x, y, h, red)
  disk(c, x, y, round(0.71 * h), ink)
  rect(c, x - 1, y - h, 3, h * 2 + 1, gold)
  rect(c, x - 3, y - 2, 2, 2, cream)
}
function moon(c, m, t, k) {
  const { x, y, r } = m,
    hot = k === 1
  const core = round(12 + (r - 14) * k * k)
  // Keep the lethal radius legible against the clock face. The eye
  // expands to meet this fixed rim, even when the pilot has moved away.
  disk(c, x, y, r, hot ? '#ff4683bf' : '#ad18455a')
  if (!hot) {
    // Separate the fixed blast edge from the rotating clock behind it.
    // The red rim stays on the hit radius while the pupil opens inside.
    ring(c, x - 2, y - 2, r, ink, 5)
    ring(c, x - 1, y - 1, r, red, 3)
  }
  beads(c, x, y, r, 20, -PI / 2, hot ? cream : red, hot ? 0 : k)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6 + t * 0.55
    const u = x + r * cos(a),
      v = y + r * sin(a)
    const l = i % 3 ? 4 : 11
    line(c, u, v, u + l * cos(a), v + l * sin(a), ink, 3)
    line(c, u + 1, v + 1, u + 1 + l * cos(a), v + 1 + l * sin(a), i % 3 ? lilac : gold)
    if (i % 3 === 0) flare(c, u, v, 5)
  }
  disk(c, x, y, core + 2, dark)
  disk(c, x, y, core, hot ? cream : gold)
  disk(c, x - 1, y + 1, core - 3, ember)
  disk(c, x - 3, y + 2, core - 5, ink)
  if (core > 22) ring(c, x, y, core - 8, violet)
  for (const d of [-1, 1]) {
    const j = x + d * (core - 6)
    rect(c, j - 1, y - 2, 3, 5, lilac)
    rect(c, j - 2, y, 5, 1, cream)
  }
  eye(c, x, y, round(core * 0.58), k)
  if (hot) {
    ring(c, x, y, r, red, 3)
    ring(c, x, y, r - 1, cream)
  }
}

function clock(c, s) {
  const t = s.t,
    x = 256,
    y = 137
  const f = clamp(t / 7, 0, 1),
    r = 72 + round(sin(t * 2) * 2)
  const twilight = clamp(1 - f, 0, 1)
  rect(c, 0, 26, 512, 220, '#14092d55')
  for (let i = 0; i < 48; i++) {
    const u = (i * 73 + 23 * sin(i + t)) % 512,
      v = 242 - ((i * 41 + t * (21 + (i % 8))) % 210)
    if (i % 7) rect(c, u, v, 2, 2, i % 3 ? sky : gold)
    else flare(c, u, v, 3, lilac)
  }
  disk(c, x, y, r + 1, '#160f38c9')
  ring(c, x, y, r + 5, dark, 3)
  ring(c, x, y, r + 5, gold)
  ring(c, x, y, r + 1, lilac)
  ring(c, x, y, r - 15, violet)
  // Brass chapter ring, chiming one tooth at a time on the way to midnight.
  for (let i = 0; i < 60; i++) {
    const theta = (i * turn) / 60 - PI / 2
    const l = i % 5 ? 4 : 10
    const col = i >= 60 * (1 - twilight) ? gold : '#653575'
    line(
      c,
      x + cos(theta) * (r - l),
      y + sin(theta) * (r - l),
      x + cos(theta) * r,
      y + sin(theta) * r,
      col,
      i % 5 ? 1 : 2,
    )
    if (i % 5 === 0) {
      const u = x + cos(theta) * (r + 5),
        v = y + sin(theta) * (r + 5)
      disk(c, u, v, 5, ink)
      disk(c, u, v, 3, col)
      if (i >= 60 * f) flare(c, u, v, 4)
    }
  }
  for (let d of [-1, 1]) {
    const a = -PI / 2 + turn * (d < 0 ? f : (t * 6) / 7)
    const X = x + cos(a) * (d < 0 ? r - 8 : r - 24),
      Y = y + sin(a) * (d < 0 ? r - 8 : r - 24)
    line(c, x - 3, y - 3, X - 3, Y - 3, dark, 7)
    line(c, x - 1, y - 1, X - 1, Y - 1, d < 0 ? gold : lilac, 3)
    line(c, x, y, X, Y, cream)
    flare(c, X, Y, d < 0 ? 6 : 4)
  }
  disk(c, x, y, 19, ink)
  ring(c, x, y, 18, gold)
  eye(c, x, y, 14, 1 - f * 0.7)
  // Cracks persist from one stroke to the next.
  for (let j = 0; j < s.cycle; j++) {
    const a = 0.4 + 2.4 * j
    let u = x + r * cos(a),
      v = y + r * sin(a)
    for (let i = 0; i < 6; i++) {
      const angle = a + (i % 2 ? 0.11 : -0.06)
      const X = x + (r - 9 * i) * cos(angle),
        Y = y + (r - 9 * i) * sin(angle)
      line(c, u - 1, v - 1, X - 1, Y - 1, ink, 4)
      line(c, u, v, X, Y, sky)
      u = X
      v = Y
    }
  }
}
