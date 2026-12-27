import { aimReturn, stepReturn, drawReturn } from './returnfire.js'
import { bullseye } from './combat-ui.js'
import { choose } from './read.js'
import {
  rect,
  line,
  ring,
  disk,
  dark,
  gold,
  mint,
  cream,
  red,
  canStamp,
  canvas,
  roundSprite,
} from './ink.js'
const { abs, min, max, floor, sin, cos, PI, atan2, round } = Math
const steel = '#6481aa',
  purple = '#aa8fe6',
  hot = '#fc693a'
const labels = [
  ['HIGH', 'LOW'],
  ['LEFT', 'RIGHT'],
]
const axis = (e) => (e.kind === 'ghost' ? 1 : 0)
export const reserve = (g, e) => (g.totalLegs === 24 ? Math.ceil(e.max * 0.14) : 0)
// The high assisted firing zone includes the apex of a stock jump.
const hardEdges = [
  [110, 185],
  [166, 346],
]
const normalEdges = [
  [161, 185],
  [181, 331],
]
const assistedEdges = [
  [169, 185],
  [196, 316],
]
export const circuitEdges = (night, difficulty) =>
  (difficulty === 0 ? assistedEdges : difficulty === 1 ? normalEdges : hardEdges)[Number(night)]
const edges = (e) => circuitEdges(axis(e), e.heart?.assisted ? 0 : e.heart?.normal ? 1 : 2)
export function firingBand(bounds, night, p) {
  const pos = night ? p.x : p.y
  return pos <= bounds[0] ? 0 : pos >= bounds[1] ? 1 : -1
}
export function circuit(e, p) {
  return firingBand(edges(e), axis(e), p)
}
// A returning Flywheel can reverse before it reaches the central engine.
// Let it connect with the actual coil, which protrudes from the body.
export function touchesCoil(e, b) {
  const j = circuit(e, b.p)
  if (j < 0) return false
  const d = j ? 1 : -1
  return (
    Math.hypot(b.x - e.x - (axis(e) ? 39 * d : 0), b.y - e.y - (axis(e) ? 0 : 36 * d)) <= b.r + 14
  )
}
// The two coils divide the remaining engine HP. All weapon and core
// damage is routed by the pilot's position at impact, even delayed shots.
export function strikeHeart(g, e, p, dmg, a) {
  const h = e.heart
  const j = circuit(e, p)
  // A glowing red coil vents for ten frames. Its first live opening
  // starts when the hazard goes out and the band turns mint.
  if (j < 0 || (h.live && (h.twin || h.vent === j)) || !h.ready[j] || !h.hp[j] || !p.hp) {
    if (!e.hitT) {
      a.ring(g, e.x, e.y, 44, steel)
      e.hitT = 0.23
    }
    return 0
  }
  const floor = h.overdrive && !h.unlatched[j] ? h.max[j] / 2 : 0
  const dealt = min(dmg, h.hp[j] - floor)
  if (!dealt) return 0
  h.hp[j] -= dealt
  h.flash[j] = 0.16
  if (h.hp[j] === floor && floor) {
    a.sound(g, 'slam', e.x)
    a.burst(g, e.x, e.y, gold, 8)
    h.ready[j] = false
  }
  if (!h.hp[j]) {
    a.sound(g, 'slam', e.x)
    a.impact(g, 5, 0.06)
    a.burst(g, e.x, e.y, mint, 14)
    if (h.hp[1 - j]) a.pop(g, e.x, e.y - 46, labels[axis(e)][j] + ' OUT', mint)
  }
  return h.hp[0] + h.hp[1] === 0 ? e.hp : dealt
}
export function splitHeart(g, e, a) {
  const side = floor(e.hp / 2)
  e.heart = {
    frame: 0,
    assisted: g.difficulty === 0,
    ...(g.difficulty === 1 && { normal: true }),
    targets: [],
    unlatched: [false, false],
    overdrive: e.overloads === 2 && g.players.length === 2,
    ready: [false, false],
    first:
      e.read && g.players.length === 2 && e.overloads
        ? axis(e)
          ? Number(e.read.pilots.reduce((n, p) => n + p.side, 0) > 0)
          : Number(e.read.deck >= e.read.air)
        : (g.seed >>> 3) & 1,
    hp: [side, e.hp - side],
    max: [side, e.hp - side],
    flash: [0, 0],
    fromX: e.x,
    fromY: e.y,
  }
  e.mode = 'heart'
  e.vx = e.vy = e.speed = e.wind = 0
  e.open = 1
  e.mark = 0
  e.trace = []
  g.enemy = []
  g.raidEvent = null
  g.fx = g.fx.filter((f) => f.type !== 'warn')
  g.blasts = g.blasts.filter((f) => f.p)
  g.foes = [e]
  a.impact(g, 6, 0.08)
  a.sound(g, 'boss', 256)
  a.burst(g, e.x, e.y, cream, 18)
}
function lock(g, e, h, a, paired) {
  const ps = g.players.filter((p) => p.hp > 0)
  if (!ps.length) return
  h.cut = null
  h.targets = []
  // The explosive train vents through the next coil just before opening
  // it. Overloads happen in the fight, never from a gear or DPS check.
  h.vent = e.overloads && ((paired && ps.length === 2) || h.overdrive) ? (h.first + h.turn) % 2 : -1
  const r = e.read
  // Overdrive keeps both damage gates. While learning, dodge one
  // vent and the marked attack, then get a clean firing window.
  const assisted = g.difficulty === 0
  const drive = h.overdrive && ps.length === 2 && !assisted
  // The two hot strokes in each pair are different. Following a high
  // dodge, the next left/right vent can also burn off the ceiling.
  if (drive && h.turn % 2 === 0)
    h.doubleFirst =
      r &&
      choose(g, e, 'squeeze') <
        (axis(e) ? (r.spread > 0.45 ? 0.92 : 0.45) : r.deck > 0.5 ? 0.87 : 0.56)
  h.twin = drive && (h.turn % 2 === 0) === !!h.doubleFirst
  h.flare = drive && axis(e) && !h.twin
  h.ceiling = !!(h.flare && r && r.air > 0.45)
  if (r) {
    r.cue = h.twin ? 'PINCH' : h.flare ? (h.ceiling ? 'HIGH BURN' : 'LOW BURN') : ''
    if (drive && !h.twin && !axis(e)) r.cue = 'CUT BACK'
  }
  const drift = r && choose(g, e, 'forecast') < (r.stationary > 0.6 ? 0.15 : 0.74)
  const aim = ps.map((p) => {
    const v = r?.pilots.find((b) => b.id === p.id)
    const past = h.dodges?.[p.id]
    if (!v || !drift) return p
    // Sometimes use the last successful sidestep, sometimes the actual
    // flight path. Neither can change an attack that was already drawn.
    const usePast = past && choose(g, e, 'memory') < 0.76
    const delta = usePast ? past : v
    const project = (d) => max(-44, min(44, d * 0.58))
    return {
      x: max(18, min(494, p.x + project(delta.dx))),
      y: max(46, min(232, p.y + project(delta.dy))),
    }
  })
  h.origin = ps.map((p) => ({ id: p.id, x: p.x, y: p.y }))
  if (r && !r.cue) r.cue = drift ? 'LEADING' : axis(e) ? 'MIRROR' : 'SAWS'
  h.hits = []
  h.live = false
  if (!axis(e)) {
    // Each hot crank has two blades. The second cuts the inward escape,
    // so step to the outside or stop short in the space between them.
    const add = (x) => {
      if (x >= -6 && x <= 518 && h.targets.every((t) => abs(x - t) > 104)) h.targets.push(x)
    }
    for (const p of aim) add(round(p.x))
    if (drive && r) {
      // An overdriven crank has teeth on both sides of each column.
      // The spacing always leaves an open lane, including at the ends.
      const pitch = 108 + floor(choose(g, e, 'pitch') * 18)
      for (const p of aim) for (const dir of [-1, 1]) add(round(p.x) + pitch * dir)
      for (const x of [256, 145, 367, 34, 478]) add(x)
    } else if (!assisted) for (const p of aim) add(round(p.x) + (p.x > 256 ? -122 : 122))
    h.hint = 'STEP BETWEEN THE SAWS'
  } else {
    // A full diameter glows before firing. Two separate pilots can
    // bait the mirrors onto one diameter, keeping the other angles free.
    for (const p of aim) {
      const v = atan2(p.y - 140, p.x - 256)
      if (h.targets.every((t) => abs(sin(v - t)) > 0.5)) h.targets.push(v)
    }
    if (h.overdrive && !assisted) {
      const first =
        h.targets[h.turn % h.targets.length] +
        (r && drive ? (choose(g, e, 'prism') - 0.5) * 0.6 : 0)
      h.targets = [first, first + PI / 3, first + (2 * PI) / 3]
    } else if (!assisted && h.targets.length === 1) h.targets.push(h.targets[0] + PI / 2)
    h.hint = 'DODGE THE MIRROR BEAMS'
  }
  a.sound(g, 'warning', 256)
}
export function heartStep(g, e, s, a) {
  const h = e.heart
  const t = min(1, h.frame / 20),
    k = t * t * (3 - 2 * t)
  e.x = h.fromX + (256 - h.fromX) * k
  e.y = h.fromY + (140 - h.fromY) * k
  e.time += a.dt
  e.open = 0.9
  h.frame++
  for (let i = 0; i < 2; i++) h.flash[i] = max(0, h.flash[i] - a.dt)
  if (h.frame === 1 || h.age + 1 >= h.period) {
    h.turn = (h.turn ?? -1) + 1
    h.age = 0
    const pair = g.players.length === 2 && g.players.every((p) => p.hp)
    h.lead = pair ? 47 : 56
    if (pair && e.read && h.turn) h.lead = 44 + floor(choose(g, e, 'bell') * 10)
    if (g.difficulty === 0) h.lead += 20
    else if (h.normal) h.lead += 10
    h.period = h.lead + (g.difficulty === 0 ? 51 : h.normal ? 40 : pair ? 26 : 30)
    lock(g, e, h, a, pair)
  } else h.age++
  const { age, lead } = h
  s.hint = h.flare
    ? h.ceiling
      ? 'DROP / CLEAR THE RED WING'
      : 'JUMP / CLEAR THE RED WING'
    : h.twin
      ? 'BOTH VENTS / DODGE IN THE MIDDLE'
      : h.vent >= 0
        ? 'LEAVE ' + labels[axis(e)][h.vent] + ' RED ZONE + DODGE'
        : h.hint
  s.progress = min(1, age / lead)
  h.live = age >= lead && age < lead + 10
  if (age === lead) {
    const idx = (h.first + h.turn) % 2
    if (h.turn >= 2) h.unlatched[idx] = true
    if (!h.ready[idx]) {
      h.ready[idx] = true
      a.sound(g, 'pickup', e.x)
      a.ring(g, e.x, e.y, 62, mint)
    }
    a.sound(g, axis(e) ? 'rail' : 'blast', 256)
    a.impact(g, 3)
  }
  if (age === lead + 10) {
    h.dodges = {}
    for (const m of h.origin || []) {
      const p = g.players[m.id]
      if (p?.hp && !h.hits[m.id]) h.dodges[m.id] = { dx: p.x - m.x, dy: p.y - m.y }
    }
    if (g.difficulty !== 0 && (!h.normal || h.turn % 2 === 1)) aimReturn(g, e, h, a)
  }
  if (h.cut) return stepReturn(g, h, s, a)
  if (age >= lead + 10) {
    const open = h.ready.flatMap((v, i) => (v && h.hp[i] ? [labels[axis(e)][i]] : []))
    s.hint = open.length > 0 ? 'FIRE FROM ' + open.join(' OR ') : 'WAIT FOR THE NEXT OPENING'
  }
  if (!h.live) return
  for (const p of g.players) {
    if (!p.hp || h.hits[p.id]) continue
    const hit = h.targets.find((v) =>
      axis(e) ? abs((p.x - 256) * sin(v) - (p.y - 140) * cos(v)) < 25 : abs(p.x - v) < 38,
    )
    const zone = circuit(e, p)
    if (
      hit == null &&
      !(h.flare && (h.ceiling ? p.y <= 85 : p.y >= 195)) &&
      (zone < 0 || (!h.twin && zone !== h.vent))
    )
      continue
    h.hits[p.id] = true
    a.hurt(g, p, axis(e) ? 256 : (hit ?? 256), 2)
  }
}
function blade(c, x, y, t) {
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6 + t
    line(
      c,
      x + 23 * cos(a),
      y + 23 * sin(a),
      x + 35 * cos(a + 0.13),
      y + 35 * sin(a + 0.13),
      dark,
      6,
    )
    line(
      c,
      x + 23 * cos(a),
      y + 23 * sin(a),
      x + 34 * cos(a + 0.13),
      y + 34 * sin(a + 0.13),
      gold,
      3,
    )
  }
  roundSprite(c, x, y, 28, dark)
  roundSprite(c, x, y, 25, red)
  roundSprite(c, x, y, 21, '#873045')
  ring(c, x, y, 15, gold, 2)
  roundSprite(c, x, y, 10, dark)
  roundSprite(c, x, y, 6, cream)
}
// All upper saws move in unison, as do the lower ones. Rasterize the
// actual subpixel position and spin once per row on every frame. The
// largest tooth extends 35 pixels plus a six-pixel outline.
const sawRows = []
function saws(c, h) {
  const share = h.targets.length > 1 && c.globalAlpha === 1 && canStamp(c)
  for (const x of h.targets) {
    const late = h.age > h.lead + 9
    const q = h.live
      ? 1
      : late
        ? max(0, 1 - (h.age - h.lead - 9) / 12)
        : min(1, h.age / h.lead) ** 7
    rect(c, x - 38, 36, 76, 208, h.live ? '#f4374b95' : late ? '#e3442e12' : '#fc341a49')
    if (!late)
      for (const d of [-1, 1]) {
        const xx = x + d * 38
        for (let y = 38; y < 244; y += 13) rect(c, xx, y, 2, 9, h.live ? cream : hot)
        const y = 140 + d * 51
        line(c, x - 8, y + d * 9, x, y, cream, 2)
        line(c, x + 8, y + d * 9, x, y, cream, 2)
      }
    for (const d of [-1, 1]) {
      const y = 140 + d * (108 - 88 * q)
      const yy = d < 0 ? 36 : y
      rect(c, x - 17, yy, 35, abs(y - (140 + d * 104)), dark)
      rect(c, x - 12, yy, 25, abs(y - (140 + d * 104)), h.live ? hot : steel)
      rect(c, x - 6, yy, 7, abs(y - (140 + d * 104)), h.live ? cream : '#9fb1c7')
      const t = d * h.frame * 0.144
      if (share) {
        const row = (sawRows[d + 1] ??= canvas(84, 84, () => {}).getContext('2d'))
        const top = round(y) - 42
        if (x === h.targets[0]) {
          row.clearRect(0, 0, 84, 84)
          row.save()
          row.translate(42 - x, -top)
          blade(row, x, y, t)
          row.restore()
        }
        c.drawImage(row.canvas, x - 42, top)
      } else blade(c, x, y, t)
    }
  }
}
function mirrors(c, h) {
  if (h.age >= h.lead + 10) return
  for (const t of h.targets) {
    const dx = cos(t),
      dy = sin(t)
    for (const d of [-1, 1]) {
      const bound = min(253 / (abs(dx) || 0.001), 104 / (abs(dy) || 0.001))
      const x = 256 + dx * d * bound,
        y = 140 + dy * d * bound
      for (let z = 5; z < bound; z += 3) {
        const X = round(256 + dx * d * z),
          Y = round(140 + dy * d * z)
        const stripe = (z + floor(h.age / 2)) % 15 < 6
        line(
          c,
          X - 24 * dy,
          Y + 24 * dx,
          X + 24 * dy,
          Y - 24 * dx,
          h.live ? '#f8befb' : '#ff34405a',
          3,
        )
        if (stripe || h.live)
          for (const j of [-24, 24]) rect(c, X + j * dy, Y - j * dx, 3, 3, h.live ? cream : hot)
      }
      line(c, 256, 140, x, y, h.live ? cream : purple, h.live ? 7 : 2)
      disk(c, x, y, 9, dark)
      ring(c, x, y, 8, purple, 2)
      disk(c, x, y, h.live ? 6 : 3, cream)
    }
  }
}
export function drawFiringBand(c, night, j, edge, color, tint) {
  if (night) {
    rect(c, j ? edge : 0, 36, j ? 512 - edge : edge, 208, tint)
    for (let y = 40; y < 244; y += 9) rect(c, edge, y, 2, 6, color)
  } else {
    rect(c, 0, j ? edge : 36, 512, j ? 244 - edge : edge - 36, tint)
    for (let x = 0; x < 512; x += 10) rect(c, x, edge, 7, 2, color)
  }
}

export function drawCoil(c, x, y, color, center) {
  disk(c, x, y, 12, dark)
  ring(c, x, y, 10, color, 2)
  disk(c, x, y, 6, center)
}

// When the firing band is empty, the dashed seam opens toward it.
// Once a pilot enters, light the seam and open the matching sight.
function openSeam(c, night, d, edge, frame, on) {
  const travel = 4 + floor(frame / 3) % 11
  for (let i = 0; i < (night ? 3 : 6); i++) {
    const u = night ? 70 + 70 * i : 46 + 84 * i
    if (on) {
      if (night) rect(c, edge - 1, u - 5, 4, 10, cream)
      else rect(c, u - 5, edge - 1, 10, 4, cream)
      continue
    }
    const x = night ? edge + d * travel : u
    const y = night ? u : edge + d * travel
    for (const side of [-1, 1]) {
      const a = x + (night ? -5 * d : 5 * side)
      const b = y + (night ? 5 * side : -5 * d)
      line(c, x - 2, y - 2, a - 2, b - 2, dark, 4)
      line(c, x - 1, y - 1, a - 1, b - 1, mint, 2)
    }
  }
}

export function drawHeart(c, g, e, prompts) {
  const h = e.heart
  const night = axis(e)
  if (h.flare && h.age < h.lead + 10) {
    const d = h.ceiling ? -1 : 1
    rect(c, 0, h.ceiling ? 36 : 195, 512, 49, h.live ? '#ef284dad' : '#ff354963')
    for (let x = 0; x < 512; x += 20) {
      rect(c, x, h.ceiling ? 85 : 195, 14, 2, cream)
      const y = (h.ceiling ? 44 : 236) - d * (Math.floor(h.age * 0.7) % 26)
      line(c, x, y, x + 5, y - 5 * d, dark, 4)
      line(c, x + 5, y - 5 * d, x + 10, y, dark, 4)
      line(c, x, y, x + 5, y - 5 * d, gold, 2)
      line(c, x + 5, y - 5 * d, x + 10, y, gold, 2)
    }
  }
  if (h.cut) drawReturn(c, h)
  else if (night) mirrors(c, h)
  else saws(c, h)
  for (let j = 0; j < 2; j++) {
    const d = j ? 1 : -1,
      labelX = night ? 256 + d * 147 : 256,
      labelY = night ? 54 : 136 + d * 61
    const next = !h.ready[j] && j === (h.first + h.turn) % 2
    const vent = (h.twin || h.vent === j) && h.age < h.lead + 10
    const color = vent ? red : h.hp[j] ? (h.ready[j] ? mint : next ? gold : steel) : steel
    const on = g.players.some((p) => p.hp > 0 && circuit(e, p) === j)
    const edge = edges(e)[j]
    if (vent || (h.hp[j] && (h.ready[j] || next))) {
      const tint = vent
        ? h.live
          ? '#e92349a1'
          : '#fa29336b'
        : !h.ready[j]
          ? '#ffc75917'
          : on
            ? '#4bffda26'
            : '#4bffda0e'
      drawFiringBand(c, night, j, edge, color, tint)
    }
    if (vent) {
      for (let k = 0; k < (night ? 5 : 12); k++) {
        const x = night ? edge : 22 + 42 * k,
          y = night ? 49 + 43 * k : edge
        for (const n of [-1, 1]) {
          const xx = night ? x + 7 * d : x + 6 * n,
            yy = night ? y + 6 * n : y + 7 * d
          line(c, xx, yy, x, y, dark, 4)
          line(c, xx, yy, x, y, cream, 2)
        }
      }
    }
    const open = h.hp[j] && h.ready[j] && !vent
    if (open) openSeam(c, night, d, edge, h.frame, on)
    if (h.hp[j]) {
      const draw = (u, v) => {
        const width = 54
        rect(c, u - width / 2 - 2, v, width + 4, 8, dark)
        rect(c, u - width / 2, v + 2, width, 4, '#493650')
        rect(c, u - width / 2, v + 2, (width * h.hp[j]) / h.max[j], 4, h.flash[j] ? cream : color)
        if (h.overdrive && !h.unlatched[j]) rect(c, u - 1, v + 1, 2, 6, dark)
      }
      if (prompts) prompts.unshift({ x: labelX, y: labelY, coil: j, draw })
      else draw(labelX, labelY)
    }
    const x = e.x + (night ? d * 39 : 0),
      y = e.y + (night ? 0 : d * 36)
    drawCoil(c, x, y, h.flash[j] ? cream : color, dark)
    if (open) bullseye(c, x, y, on)
    else if (vent) {
      for (let row = -4; row <= 4; row += 4)
        rect(c, x - 5, y + row - 1, 11, 2, h.live ? cream : red)
    } else if (h.hp[j]) {
      // The shackle lifts on the next coil to open.
      const lift = next ? round(4 * min(1, h.age / h.lead)) : 0
      rect(c, x - 3, y - 5 - lift, 7, 6 + lift, color)
      rect(c, x - 1, y - 3 - lift, 3, 4 + lift, dark)
      if (lift) rect(c, x + 2, y - lift, 2, lift, dark)
      rect(c, x - 5, y, 11, 6, color)
      rect(c, x - 1, y + 1, 3, 3, dark)
    } else line(c, x - 7, y + 6, x + 7, y - 6, steel, 2)
  }
}
