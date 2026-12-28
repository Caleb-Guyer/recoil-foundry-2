import { choose } from './read.js'
import { normalFirstTripPair } from './difficulty.js'
import { kickStamp } from './combat-ui.js'
import { rect, ring, disk, line, cream, gold, red, mint, dark } from './ink.js'
const { min, max, abs, round, sin, cos, PI, hypot } = Math
// Green is guaranteed once in each pair. When both pilots stay wide,
// the boss can ground the next charge between decks instead of cars.
function prepare(g, e, h, s, crew) {
  const r = e.read,
    pair = crew.length === 2 && s.duo,
    beat = h.beat
  const active = r && r.frames >= 27
  if (beat % 2 === 0) h.redFirst = h.sealed
  if (active && s.duo) {
    if (pair && beat % 2 === 0) h.redFirst = choose(g, e, 'lamp') < (r.fire > 6 ? 0.75 : 0.48)
    h.sealed = beat === 4 || (beat % 2 === 0) === h.redFirst
  }
  const varied = active && pair
  h.lead = varied ? (h.sealed ? 47 : 52) + Math.floor(choose(g, e, 'fuse') * 10) : 56
  h.period = varied ? h.lead + 18 + Math.floor(choose(g, e, 'rest') * 8) : 76
  if (g.difficulty === 0) {
    h.lead += 19
    h.period += 27
  } else if (g.difficulty === 1 && !(s.phase === 2 && normalFirstTripPair(g))) {
    h.lead += 10
    h.period += 14
  }
  h.highLow = !!(
    g.difficulty !== 0 &&
    varied &&
    !h.sealed &&
    (r.spread > 0.32 || r.deck > 0.68 || h.linkType === 'wide') &&
    choose(g, e, 'link') < 0.8 &&
    h.linkType !== 'tall'
  )
  if (!h.sealed) h.linkType = h.highLow ? 'tall' : 'wide'
  // Leave a safe eye in a blast aimed at crews that usually flee
  // the stars. Keep both eyes clear of the other ring.
  h.eye = 0
  h.radius = 105
  if (!active) return
  const night = e.kind === 'ghost'
  r.cue = !h.sealed
    ? h.highLow
      ? 'HIGH / LOW'
      : pair && g.difficulty !== 0
        ? 'LEFT RIGHT'
        : 'GREEN'
    : ''
  if (!h.sealed) return
  if (night && (r.spread > 0.38 || r.air > 0.47 || choose(g, e, 'iris') < 0.34)) {
    h.eye = 46
    h.radius = 153
    if (
      h.marks.length > 1 &&
      hypot(h.marks[0].x - h.marks[1].x, h.marks[0].y - h.marks[1].y) < 205
    ) {
      const [a, b] = h.marks
      h.marks = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }]
    }
    r.cue = 'SAFE EYE'
    return
  }
  // A short projection can be baited. If they dodged a previous
  // backfire, sometimes cut back into that escape route instead.
  const repeat = !!h.escape && choose(g, e, 'echo') < 0.66
  const lead = choose(g, e, 'lead') < 0.8
  for (const m of h.marks) {
    const pilot = r.pilots.find((p) => p.id === m.id)
    const v = (repeat && h.escape[m.id]) || (lead && pilot)
    if (!v) continue
    const cap = (d, b) => max(-b, min(b, d * 0.56))
    m.x = max(30, min(482, m.x + cap(v.dx, night ? 65 : 38)))
    m.y = max(52, min(221, m.y + cap(v.dy, night ? 40 : 26)))
  }
  r.cue = repeat ? 'LAST DODGE' : lead ? 'LEADING' : night ? 'NOVA' : h.kind.toUpperCase()
}
function column(h, m, y) {
  return m.x + (h.slope || 0) * (y - m.y)
}
function danger(h, m, p) {
  if (h.kind === 'cross')
    return (
      abs(column(h, m, p.y) - p.x) < 48 ||
      abs(m.y - p.y) < 32 ||
      (!!h.extra && abs(h.extra - p.y) < 32)
    )
  if (h.kind === 'rail') return abs(m.y - p.y) < 44
  if (h.kind === 'stack') return abs(m.x - p.x) < 66
  const d = hypot(m.x - p.x, m.y - p.y)
  return d >= h.eye && d < h.radius
}
// A red stroke that misses can rebound once. Aim at where the pilots
// actually landed, never where they were told to go. The train drops a
// comb of presses. Lantern inverts its stars, closing the previous eye.
function rebound(g, e, h, crew, a) {
  const dodgers = crew.filter((p) => !h.hits[p.id])
  if (!dodgers.length || h.beat === 4) return false
  const p = dodgers[Math.floor(choose(g, e, 'reply') * dodgers.length)]
  h.reply = true
  h.hits = []
  h.live = false
  h.age = 0
  h.lead = 44 + Math.floor(choose(g, e, 'return stroke') * 7)
  h.period = h.lead + 17
  h.marks = []
  h.origin = crew.map((p) => ({ id: p.id, x: p.x, y: p.y }))
  if (e.kind === 'boss') {
    const pitch = 144 + Math.floor(choose(g, e, 'teeth') * 13)
    // Rake the return toward the side they dodged to. Every column
    // leans together, keeping a continuous 48+ pixel gap on each row.
    const dx = h.escape?.[p.id]?.dx || 0
    const d = Math.sign(dx) || (p.x < 256 ? 1 : -1)
    h.slope = (p.y > 140 ? -1 : 1) * d * (abs(dx) > 45 ? 0.66 : 0.42)
    for (let i = -5; i <= 5; i++) {
      const m = { x: p.x + pitch * i, y: p.y }
      const a = column(h, m, 36),
        b = column(h, m, 244)
      if (max(a, b) >= -48 && min(a, b) <= 560) h.marks.push(m)
    }
    // A large change of deck can draw the return across both heights.
    // Never squeeze the middle opening below 44 pixels.
    const dy = h.escape?.[p.id]?.dy || 0
    if (abs(dy) > 65) {
      const old = p.y - dy
      const other = dy > 0 ? min(old, p.y - 108) : max(old, p.y + 108)
      if (other >= 36 && other <= 244) h.extra = other
    }
    e.read.cue = h.extra ? 'TWO RAILS' : 'BANK SHOT'
  } else {
    const d = hypot(crew[0].x - crew[1].x, crew[0].y - crew[1].y)
    // If the pilots used the eyes, the next strike burns the centers.
    // After they scatter, the centers are safe again.
    h.eye = !h.eye && d > 205 ? 42 : 0
    h.radius = h.eye ? 155 : 121
    for (const q of d > 80 ? crew : [p]) h.marks.push({ x: q.x, y: q.y })
    e.read.cue = h.eye ? 'SAFE EYE' : 'COLLAPSE'
  }
  a.sound(g, 'warning', p.x)
  return true
}
// Kicking on green cancels the incoming blast. A pair can trade
// successful counters to shut down the rest of the volley early.
export function backfire(g, e, s, a) {
  const h = (e.backfire ??= { tick: 0 })
  if (h.broken) return true
  let age = (h.age = h.tick && h.age + 1 < h.period ? h.age + 1 : 0)
  const beat = age ? h.beat : (h.beat ?? -1) + 1
  if (beat >= (s.duo ? 5 : 3)) return true
  h.tick++
  const crew = g.players.filter((p) => p.hp > 0)
  if (!crew.length) return false
  if (h.first != null && crew.length === 1) return true
  if (!age) {
    h.extra = 0
    h.slope = 0
    h.reply = false
    h.cancelled = false
    // One green vent per pair of shots. Read the lamp before spending a spring.
    const order = (g.seed >>> (s.phase * 3 + Math.floor(beat / 2))) & 1
    h.sealed = s.duo && (beat === 4 || beat % 2 === order)
    h.kind =
      e.kind === 'ghost'
        ? 'nova'
        : s.duo && g.difficulty !== 0
          ? 'cross'
          : (beat + s.phase + (g.seed % 2)) % 2
            ? 'rail'
            : 'stack'
    e.mark = 1.3
    h.marks = []
    h.hits = []
    for (const p of crew) {
      const same = h.marks.some((m) =>
        h.kind === 'rail'
          ? abs(m.y - p.y) < 54
          : h.kind === 'stack'
            ? abs(m.x - p.x) < 52
            : hypot(m.x - p.x, m.y - p.y) < 70,
      )
      if (!same) h.marks.push({ id: p.id, x: p.x, y: p.y })
    }
    h.beat = beat
    h.origin = crew.map((p) => ({ id: p.id, x: p.x, y: p.y }))
    prepare(g, e, h, s, crew)
    h.open = false
    a.sound(g, 'warning', e.x)
  }
  if (
    h.sealed &&
    g.difficulty !== 0 &&
    !h.reply &&
    age === h.lead + 9 &&
    e.read &&
    s.duo &&
    crew.length === 2 &&
    rebound(g, e, h, crew, a)
  )
    age = 0
  const lead = h.lead
  if (h.cancelled) {
    s.hint = 'COUNTER / P' + (2 - h.first) + ' NEXT'
    s.progress = 0
    return false
  }
  // To earth a co-op blast, stretch a lead between the two cars.
  // Once stretched it stays armed, even if a kick pulls the crew together.
  if (!age) h.linked = false
  if (
    !h.sealed &&
    (g.difficulty === 0 ||
      crew.length === 1 ||
      (h.highLow
        ? crew.some((p) => p.y <= 162) && crew.some((p) => p.y >= 186)
        : min(...crew.map((p) => p.x)) < 215 && max(...crew.map((p) => p.x)) > 297))
  )
    h.linked = true
  h.split = !h.sealed && !h.linked
  if (!h.sealed && !h.split && age >= lead - 17 && age < lead && !h.open && !(e.kickHeat > 0)) {
    e.mark = 0.38
    a.sound(g, 'select', e.x)
    a.ring(g, e.x, e.y, e.r + 9, mint)
  }
  h.open = !h.sealed && !h.split && age >= lead - 17 && age < lead && !(e.kickHeat > 0)
  h.live = age >= lead && age < lead + 9
  s.progress = min(1, age / lead)
  s.hint = h.open
    ? 'KICK THE ENGINE NOW'
    : h.kind === 'cross'
      ? h.reply
        ? h.extra
          ? 'BANK SHOT / MIND BOTH RAILS'
          : 'BANK SHOT / FOLLOW THE GAPS'
        : 'GET CLEAR OF BOTH AXES'
      : h.kind === 'rail'
        ? 'LEAVE THE RED RAILS'
        : h.kind === 'stack'
          ? 'STEP OFF THE RED STRIPES'
          : h.eye
            ? 'SAFE IN THE EYE OR OUTSIDE'
            : h.reply
              ? 'COLLAPSE / FLEE THE CENTERS'
              : 'CLEAR THE BLAST CIRCLES'
  if (h.split && age < lead)
    s.hint = h.highLow ? 'ONE HIGH + ONE LOW TO ARM KICK' : 'ONE PILOT EACH SIDE TO ARM KICK'
  if (age === lead) {
    if (h.sealed) {
      h.escape = {}
      for (const old of h.origin) {
        const p = crew.find((p) => p.id === old.id)
        if (p) h.escape[p.id] = { dx: p.x - old.x, dy: p.y - old.y }
      }
    }
    a.sound(g, e.kind === 'boss' ? 'blast' : 'rail', e.x)
    a.impact(g, 5)
    for (const m of h.marks) a.burst(g, m.x, m.y, gold, 10)
  }
  if (h.live)
    for (const p of crew) {
      const m = h.marks.find((m) => danger(h, m, p))
      if (!m || h.hits[p.id]) continue
      h.hits[p.id] = true
      a.hurt(g, p, m.x, 2)
    }
  return false
}
// An angled return holds its slope and origin from lock to impact. Paint
// each column in its own order so crossing rails still overlap correctly.
// Only the two gold lines and the central lights move between frames.
const stripes = new WeakMap()
function angled(c, h, m, band, color) {
  let art = stripes.get(m)
  if (!art || art.x !== m.x || art.y !== m.y || art.slope !== h.slope) {
    const edge = new Path2D(),
      dash = new Path2D(),
      sweep = new Path2D(),
      rows = []
    for (let y = 36; y < 244; y += 2) {
      const x = round(column(h, m, y))
      rows.push(x)
      for (const d of [-1, 1]) {
        edge.rect(x + 48 * d - 2, y, 5, 2)
        if (y % 18 < 12) dash.rect(x + 48 * d - 1, y, 3, 2)
      }
      sweep.rect(x, y, 2, 2)
    }
    art = { x: m.x, y: m.y, slope: h.slope, rows, edge, dash, sweep }
    stripes.set(m, art)
  }
  c.fillStyle = band
  for (let i = 0; i < art.rows.length; i++) c.fillRect(art.rows[i] - 48, 36 + i * 2, 96, 2)
  c.fillStyle = dark
  c.fill(art.edge)
  c.fillStyle = color
  c.fill(art.dash)
  c.fillStyle = gold
  const distance = 48 * min(1, h.age / h.lead)
  for (const d of [-1, 1]) {
    c.save()
    c.translate(round(distance * d), 0)
    c.fill(art.sweep)
    c.restore()
  }
  c.fillStyle = color
  for (let i = 0; i < art.rows.length; i++) {
    const y = 36 + i * 2
    if ((y + h.tick) % 24 < 11) c.fillRect(art.rows[i] - 3, y, 6, 2)
  }
}

export function drawBackfire(c, e) {
  const h = e.backfire
  if (h.cancelled) return
  const color = h.live ? cream : red
  // Keep P2's orange armor distinct when both axes light up. The
  // moving center marks and lit edges still tell the exact hit frame.
  const band = h.live ? '#f5324fa6' : '#e0144054'
  if (h.age < h.lead + 9)
    for (const m of h.marks) {
      if (h.kind === 'nova') {
        const col = h.live ? '#ffb9bda1' : '#f823575c'
        if (h.eye) {
          for (let j = -h.radius; j <= h.radius; j++) {
            const outer = round(Math.sqrt(h.radius ** 2 - j * j))
            const gap = round(Math.sqrt(max(0, h.eye ** 2 - j * j)))
            rect(c, m.x - outer, m.y + j, outer - gap, 1, col)
            rect(c, m.x + gap, m.y + j, outer - gap, 1, col)
          }
          ring(c, m.x, m.y, h.eye, dark, 5)
          ring(c, m.x, m.y, h.eye, mint, 3)
        } else disk(c, m.x, m.y, h.radius - 1, col)
        ring(c, m.x, m.y, h.radius, dark, 4)
        ring(c, m.x, m.y, h.radius, color, 2)
        ring(c, m.x, m.y, round(h.radius * min(1, h.age / h.lead)), gold, 2)
        for (let i = 0; i < 8; i++) {
          const t = (i * PI) / 4 + h.tick * 0.02
          line(
            c,
            m.x + cos(t) * (h.radius - 30),
            m.y + sin(t) * (h.radius - 30),
            m.x + cos(t) * (h.radius - 4),
            m.y + sin(t) * (h.radius - 4),
            cream,
            2,
          )
        }
        disk(c, m.x, m.y, 12, dark)
        ring(c, m.x, m.y, 11, h.eye ? mint : color, 2)
        disk(c, m.x, m.y, 5, cream)
      } else {
        for (const tall of h.kind === 'cross'
          ? h.reply && m !== h.marks[0]
            ? [true]
            : [true, false]
          : [h.kind === 'stack']) {
          if (tall && h.slope) {
            if (
              typeof Path2D === 'function' &&
              typeof c.fill === 'function' &&
              c.globalAlpha === 1
            ) {
              angled(c, h, m, band, color)
              continue
            }
            const q = min(1, h.age / h.lead)
            for (let y = 36; y < 244; y += 2) {
              const x = round(column(h, m, y))
              rect(c, x - 48, y, 96, 2, band)
              for (const d of [-1, 1]) {
                rect(c, x + 48 * d - 2, y, 5, 2, dark)
                if (y % 18 < 12) rect(c, x + 48 * d - 1, y, 3, 2, color)
                rect(c, x + 48 * d * q, y, 2, 2, gold)
              }
              if ((y + h.tick) % 24 < 11) rect(c, x - 3, y, 6, 2, h.live ? cream : red)
            }
            continue
          }
          const w = h.kind === 'cross' ? (tall ? 48 : 32) : tall ? 66 : 44
          const pos = tall ? m.x : m.y
          const span = tall ? 244 : 512
          const block = (j, k, u, v, color) =>
            tall ? rect(c, j, k, u, v, color) : rect(c, k, j, v, u, color)
          block(pos - w, 0, w * 2, span, band)
          for (let d of [-1, 1]) {
            block(pos + d * w - 2, 0, 4, span, dark)
            for (let z = 0; z < span; z += 19) block(pos + d * w - 1, z, 2, 13, color)
            block(pos + d * (w * min(1, h.age / h.lead)), 0, 2, span, gold)
          }
          for (let k = h.tick % 23; k < span; k += 23) block(pos - 3, k, 6, 9, h.live ? cream : red)
        }
      }
    }
  if (h.extra && h.age < h.lead + 9) {
    const y = h.extra
    rect(c, 0, y - 32, 512, 64, band)
    for (const d of [-1, 1]) {
      rect(c, 0, y + d * 32 - 2, 512, 4, dark)
      for (let x = 0; x < 512; x += 19) rect(c, x, y + d * 32 - 1, 13, 2, color)
      rect(c, 0, y + d * 32 * min(1, h.age / h.lead), 512, 2, gold)
    }
    for (let x = h.tick % 23; x < 512; x += 23) rect(c, x, y - 3, 9, 6, h.live ? cream : red)
  }
  if (h.split && h.age < h.lead && h.highLow) {
    for (const d of [-1, 1]) {
      const y = d > 0 ? 186 : 162
      for (let x = 0; x < 512; x += 10) rect(c, x, y, 7, 2, mint)
      for (const x of [72, 440])
        for (let i = 1; i < 4; i++) {
          const Y = y + d * i * 10
          for (const side of [-1, 1]) line(c, x + side * 7, Y, x, Y + 6 * d, mint, 3)
        }
    }
  } else if (h.split && h.age < h.lead) {
    for (const d of [-1, 1]) {
      const x = d === 1 ? 297 : 215
      for (let y = 36; y < 244; y += 9) rect(c, x, y, 2, 6, mint)
      for (let i = 1; i <= 3; i++) {
        const X = x + d * (i * 11 + 6)
        line(c, X, 96, X + d * 9, 103, mint, 3)
        line(c, X, 110, X + d * 9, 103, mint, 3)
      }
    }
  }
  const { x, y } = e,
    r = e.r + 8
  ring(c, x, y, r, dark, 4)
  ring(c, x, y, r, h.open ? mint : h.sealed ? red : gold, h.open ? 4 : 2)
  // Replace one lamp with the return boot. Draw it back before the
  // 17-frame counter, without turning a sealed or cooling beat mint.
  const w = 48
  const yy = y > 135 ? y - r - 11 : y + r + 11
  const left = h.lead - h.age
  const raised = !h.sealed && !h.split && left <= 28 && left > 17 &&
    !(e.kickHeat > (left - 17) / 60)
  rect(c, x - w / 2 - 4, yy - 4, w + 8, 9, dark)
  for (const d of [-1, 1]) {
    const lamp = x + d * (w / 2 + 5)
    if (d === -1 && (raised || h.open)) {
      kickStamp(c, lamp - 4, yy - (raised ? 3 : 0), h.tick / 60, h.open, 1, cream)
      continue
    }
    disk(c, lamp, yy, 6, dark)
    disk(c, lamp, yy, 4, h.open ? mint : h.sealed ? red : gold)
    if (h.open) disk(c, lamp, yy, 2, cream)
  }
  rect(c, x - w / 2, yy - 2, w, 5, '#864151')
  if (!h.sealed && !h.split && e.kickHeat <= (h.lead - 1 - h.age) / 60)
    rect(c, x + w / 2 - (w * 17) / h.lead, yy - 2, (w * 17) / h.lead, 5, mint)
  rect(c, x - w / 2 + min(1, h.age / h.lead) * w - 1, yy - 3, 3, 7, cream)
}
