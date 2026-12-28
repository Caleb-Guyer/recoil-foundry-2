import { rect, line, disk, ring, clamp, cream, mint, red, dark, gold } from './ink.js'
import { choose } from './read.js'
import { expressTier, normalFirstTripPair } from './difficulty.js'

const { abs, min, max, floor, round, sin, cos, PI } = Math
const turn = PI * 2
const ice = '#a3fff1',
  ink = '#100c27',
  grape = '#664386',
  opal = '#cfaaf5',
  coral = '#ff7864'

// The airborne pattern drops the deck row on alternate beats of
// the last shield. A full stock jump
// from the floor reaches y157, inside both airborne rows at the apex.
const chords = [
  [
    [101, 256, 411],
    [37, 181, 331, 475],
  ],
  [
    [25, 180, 332, 487],
    [94, 256, 418],
  ],
  [
    [105, 407],
    [64, 256, 448],
  ],
  [[], [53, 186, 326, 459], 147],
  [[], [128, 256, 384], 134],
]
const score = [null, [0, 1, 0], [1, 0, 1, 2]]
const airPattern = [1, 3, 0, 4]
const measure = [0, 80, 75],
  strike = [0, 65, 62]
function nodes(g, s) {
  const lit = new Set()
  for (const f of g.foes) {
    if (!f.lamp || f.hp <= 0) continue
    const node = s.nodes[f.id]
    if (!node) continue
    node.x = f.x
    node.y = f.y
    lit.add(f.id)
  }
  for (const [j, node] of s.nodes.entries()) node.lit = lit.has(j)
  return lit.size
}
const halfSpan = (m, y) => m.w * (1 - abs(y - m.y) / m.h)
const findGem = (gems, p) => gems.findIndex((m) => abs(m.x - p.x) <= halfSpan(m, p.y))
export const bellTick = (phase, difficulty) =>
  strike[phase] + (difficulty === 0 ? 19 : difficulty === 1 ? 10 : 0)

// Use the same diamond, pilot center and sharing rule for the night
// escort and the Lantern itself. Never treat a nearby corner as inside.
export function occupyGems(s, players, assisted, clear = 0, normal = false) {
  for (const gem of s.gems) {
    gem.w = (s.risen ? 35 : s.phase === 1 ? 46 : 43) + round(10 * clear)
    gem.h = (gem.y === 220 ? 33 : s.risen ? 39 : 47) + round(5 * clear)
    if (assisted) {
      gem.w += 8
      gem.h += 6
    } else if (normal) {
      gem.w += 4
      gem.h += 3
    }
    gem.owners = []
  }
  const spaces = players.map((p) => findGem(s.gems, p))
  s.clash = !assisted && players.length === 2 && spaces[0] >= 0 && spaces[0] === spaces[1] ? spaces[0] : -1
  for (const [i, j] of spaces.entries()) if (j >= 0) s.gems[j].owners.push(players[i].id)
  return spaces
}

// Read the formation at the bell. A huddled crew has to fan out, snipers
// holding opposite walls get pulled in, and a moving pair may have to brake.
// No corrections in flight, even if the pilots trade places or one goes down.
function refraction(g, e, s, players) {
  const r = e.read
  const pair = [...players].sort((p, q) => p.x - q.x)
  const [l, h] = pair
  const roles = pair.map((p) => r.pilots.find((u) => u.id === p.id) || r)
  const drift = (roles[0].dx || 0) + (roles[1].dx || 0)
  const toss = choose(g, e, 'bend')
  const scatter = r.stack > 0.48 || h.x - l.x < 104
  const pinch = !scatter && (r.spread > 0.48 || h.x - l.x > 235)
  const wall = h.x < 215 ? 1 : l.x > 297 ? -1 : 0
  const flip = !wall && abs(drift) > 36 && toss < 0.75
  const dir = wall || (flip ? -Math.sign(drift) : toss < 0.5 ? -1 : 1)
  const reach = 95 + floor(choose(g, e, 'reach') * 30)
  const minGap = 116
  let x0 = l.x + (scatter ? -reach : pinch ? reach : dir * reach)
  let x1 = h.x + (scatter ? reach : pinch ? -reach : dir * reach)
  if (x1 - x0 < minGap) {
    x0 = (x0 + x1 - minGap) / 2
    x1 = x0 + minGap
  }
  // Reserve a route for both players, even stacked against the same wall.
  x0 = clamp(round(x0), 27, 485 - minGap)
  x1 = clamp(round(x1), x0 + minGap, 485)
  const campers = r.deck > 0.72 && !s.refracted
  const heights = roles.map((pilot, i) => {
    const roll = choose(g, e, i ? 'east' : 'west')
    if (campers) return 91
    if (pilot.air > 0.48) return roll < 0.75 ? 220 : 144
    if (pilot.deck > 0.6) return roll < 0.78 ? 91 : 144
    return roll < 0.48 ? 91 : roll < 0.88 ? 144 : 220
  })
  // At least one jump. When both spent the bell in flight, the higher
  // flier takes the landing and their partner gets the low jump.
  if (heights.every((y) => y === 220)) heights[roles[0].air > roles[1].air ? 1 : 0] = 144
  const [a, b] = heights
  s.gems = [
    { x: x0, y: a },
    { x: x1, y: b },
  ]
  s.air = !heights.includes(220)
  s.high = a === 91 && b === 91
  s.refracted = true
  s.mixed = a !== b
  if (s.mixed) {
    const cue = (y) => (y === 91 ? 'FIRE DOWN' : y === 144 ? 'JUMP' : 'LAND')
    s.split = 'L ' + cue(a) + ' / R ' + cue(b)
  }
  // The progress bar, insets and moving stars share the exact strike clock.
  const time = choose(g, e, 'bell')
  s.strike = !s.air || h.x < 55 || l.x > 457 ? 67 : 56 + floor(time * 12)
  r.cue = campers
    ? 'DECK'
    : !s.air
      ? 'FLIGHT'
      : scatter
        ? 'STACK'
        : pinch
          ? 'SPREAD'
          : wall
            ? 'WALL'
            : flip
              ? 'DRIFT'
              : 'SPLIT'
}

// A falling star turns a good jump into a portable ward for one pulse.
// Each path is fixed at the start of the beat. You can keep shooting,
// steer away from the next echo and still return the light at the bell.
function castStars(g, s, players, assisted, normal) {
  // On later bells the arc can rise or dip. Both stars get the same
  // displacement, so their two ribbons still separate at mid-car.
  const lift = s.afterglow ? round(choose(g, s, 'orbit') * 40) - 20 : 0
  s.stars = []
  s.comets = players.map((_, i) => ({
    dir: (s.beat + i) % 2 ? -1 : 1,
    r: assisted ? 20 : normal ? 17 : 15,
    high: s.risen && (s.high || (s.mixed && s.gems[i].y === 91)),
    bend: (s.beat + s.phase + i) % 2 ? 1 : -1,
    // Passing at different heights keeps two bright stars distinct.
    arc: lift + (players.length === 2 ? (i ? 18 : -18) : 0),
  }))
}

function drift(f, u) {
  f.x = round(256 + f.dir * 223 * (2 * u - 1))
  f.y = round((f.high ? 96 : 162) + f.bend * 18 * sin(2 * PI * u) + f.arc * sin(PI * u))
}

function catchStars(g, s, players, a) {
  if (s.age > s.strike) return
  const u = clamp((s.progress - 0.22) / 0.78, 0, 1)
  for (const f of s.comets) {
    if (f.caught) continue
    drift(f, u)
    if (s.progress < 0.22) continue
    let closest = null, best = f.r
    for (const p of players) {
      if (p.ground || s.stars[p.id]) continue
      const d = Math.hypot(p.x - f.x, p.y - f.y)
      if (d <= best) {
        closest = p
        best = d
      }
    }
    if (!closest) continue
    f.caught = true
    s.stars[closest.id] = { age: s.age, primed: false }
    a.ring(g, f.x, f.y, 22, mint)
    a.sound(g, 'pickup', f.x)
  }
  for (const p of players) {
    const star = s.stars[p.id]
    if (star && p.fireHeld) star.primed = true
  }
  // A ward is carried off the glass. Its pilot doesn't occupy a facet
  // their partner needs. A downed player can't provide protection.
  if (players.some(p => s.stars[p.id])) s.clash = -1
}

function returnStar(g, e, p, star, a) {
  if (!star.primed) return
  const lamps = g.foes.filter((f) => f.lamp && f.hp > 0 && !(f.warn > 0))
  const dist = (f) => Math.hypot(f.x - p.x, f.y - p.y)
  const target = lamps.length
    ? lamps.reduce((a, b) => dist(a) <= dist(b) ? a : b)
    : !e.shroud && !e.loaded && e.duel ? e : null
  if (!target) return
  a.ray(g, p.x, p.y, target.x, target.y, mint)
  a.burst(g, target.x, target.y, ice, 11)
  // Go through the normal damage resolver. No direct HP writes, no
  // shortcut past a shroud, segment boundary, Backfire or twin stars.
  a.damage(g, target, target.lamp ? Math.ceil(target.max / 2) : e.max * 0.025, p, 'star')
  if (lamps.length > 1 && (g.cargo?.prism || g.cargo?.comet || g.oddities?.includes('turntable'))) {
    const next = lamps.find((f) => f !== target && f.hp > 0)
    if (!next) return
    a.ray(g, target.x, target.y, next.x, next.y, ice)
    a.ring(g, next.x, next.y, 25, mint)
    a.damage(g, next, Math.ceil(next.max / 4), p, 'star')
  }
}

export function parallax(g, e, a) {
  const phase = e.phase
  // Carry the whole first shield at Normal tempo. The second uses
  // Hard's jump timing and its matching star and diamond geometry.
  const lastPair = phase === 2 && normalFirstTripPair(g)
  const tier = lastPair ? 2 : g.difficulty
  const airborne = g.totalLegs === 24 || expressTier(g) >= 2 || lastPair
  const pattern = airborne && phase === 2 ? airPattern : score[phase]
  const s = (e.prism ??= {
    frame: 0,
    phase,
    done: false,
    progress: 0,
    nodes: Array.from({ length: phase + 1 }, (_, j) => ({
      x: 82 + (342 * j) / phase,
      y: j % 2 ? 84 : 185,
      lit: true,
    })),
  })
  if (s.done) return true
  const assisted = g.difficulty === 0
  const normal = tier === 1
  const duration = measure[phase] + (assisted ? 24 : normal ? 12 : 0)
  const beat = floor(s.frame / duration)
  const age = (s.frame % duration) + 1
  const count = nodes(g, s)
  const players = g.players.filter((p) => p.hp > 0)
  if (age === 1) {
    s.beat = beat
    s.gems = []
    const [floorRow, skyRow, height = 130] = chords[pattern[beat]]
    // The second shield remembers a first overload. It marks the pilots'
    // positions at the opening bell, then only the spots of successful
    // shelters. Never retarget while a pilot is lining up a jump.
    // Keep the jump-only chords, but don't add a second echo deadline
    // or lift the gems beyond stock jump height while learning.
    s.risen = !assisted && (!!e.loaded || e.overloads > 0) && g.totalLegs === 24 && players.length === 2
    s.air = s.risen || floorRow.length === 0
    s.high = s.risen && beat % 2 === 1
    s.mixed = false
    s.strike = bellTick(phase, tier)
    s.echoes =
      e.read && s.risen
        ? s.safe || (e.overloads > 0 ? players.map(({ x, y }) => ({ x, y })) : [])
        : []
    s.flash = 38
    s.radius = 64
    // A star that escaped at the far side flares there on the next
    // bell. A catch extinguishes its flare. Never stack this warning
    // with an existing charged echo or widen the previous danger ring.
    s.afterglow = !!e.read && !assisted && !normal && g.totalLegs === 24 && phase === 2 && beat > 0
    if (e.read && s.risen) refraction(g, e, s, players)
    else {
      // Every ordinary layout still has stock-jump routes. Move the seams
      // against a repeated sidestep without changing the jump cadence.
      let shift = s.risen ? ((g.seed >>> (4 + beat + phase)) & 1 ? 17 : -17) : 0
      if (e.read) {
        const drift = e.read.pilots.reduce((v, p) => v + p.dx, 0)
        const angle = choose(g, e, 'seam')
        const brake = abs(drift) > 36 && angle < 0.75
        shift =
          (brake ? -Math.sign(drift) : angle < 0.5 ? 1 : -1) *
          (7 + floor(choose(g, e, 'shift') * 10))
        e.read.cue = brake ? 'DRIFT' : ''
      }
      if (!s.risen) for (const x of floorRow) s.gems.push({ x: clamp(x + shift, 25, 487), y: 220 })
      for (const x of skyRow)
        s.gems.push({ x: clamp(x + shift, 37, 475), y: s.risen ? (s.high ? 91 : 144) : height })
    }
    if (s.afterglow && !s.echoes.length && !s.air) {
      // Only flare on a landing beat, keeping every stock jump clear.
      s.echoes = s.comets.filter(f => !f.caught).map(({x, y}) => ({x, y}))
      s.radius = 48
    }
    s.surge = false
    s.clash = -1
    castStars(g, s, players, assisted, normal)
    a.sound(g, 'warning', 256)
  }
  // The lattice remembers the charge from destroyed lamps. Breaking them
  // widens every surviving seam immediately, but never cancels a beat.
  const clear = 1 - count / s.nodes.length
  const spaces = occupyGems(s, players, assisted, clear, normal)
  s.age = age
  s.progress = min(1, age / s.strike)
  catchStars(g, s, players, a)
  const clash = s.clash
  if (s.echoes.length && age < s.flash)
    s.hint = 'DODGE RED / ' + (s.mixed ? s.split : s.high ? 'BOTH FIRE DOWN'
      : !s.risen ? s.air ? 'JUMP TO MINT' : 'ENTER A DIAMOND' : 'BOTH JUMP')
  else if (clash >= 0) s.hint = 'SPLIT UP   /   GEM OVERLOAD'
  else if (s.mixed) s.hint = s.split
  else if (s.high) s.hint = 'FIRE DOWN / ONE HIGH DIAMOND EACH'
  else if (s.air)
    s.hint = !assisted && players.length > 1 ? 'JUMP / ONE MINT DIAMOND EACH' : 'JUMP INTO A MINT DIAMOND'
  else s.hint = !assisted && players.length > 1 ? 'ONE MINT DIAMOND EACH' : 'ENTER A MINT DIAMOND'
  s.surge = age >= s.strike && age < s.strike + 8
  // A loaded bell can shatter the exact spot of a successful save. The
  // red flash precedes the diamond test by 18+ frames, inside hit immunity.
  if (s.echoes.length && age === s.flash) {
    a.sound(g, 'blast', 256)
    for (const p of players) {
      const echo = s.echoes.find((m) => Math.hypot(m.x - p.x, m.y - p.y) <= s.radius)
      if (echo) a.hurt(g, p, echo.x, 2)
    }
  }
  if (age === s.strike) {
    a.sound(g, 'rail', 256)
    a.impact(g, 4)
    for (const node of s.nodes) a.burst(g, node.x, node.y, ice, 6)
    s.safe = []
    for (const [i, p] of players.entries()) {
      const star = s.stars[p.id]
      if (!star && (spaces[i] === -1 || clash >= 0)) a.hurt(g, p, p.x < 256 ? 0 : 512, 2)
      else {
        s.safe.push({ x: p.x, y: p.y })
        a.ring(g, p.x, p.y, 17, mint)
        if (star) returnStar(g, e, p, star, a)
      }
    }
  }
  s.frame++
  if (s.frame >= duration * pattern.length) {
    s.progress = 1
    s.done = true
    s.hint = 'BREAK THE REMAINING LAMPS'
  }
  return s.done
}

export function drawParallax(c, g, e) {
  const s = e.prism
  if (!s || s.done) return
  const t = s.frame / 60
  // Once everyone is shielded, clear the stationary glass. Keep the
  // incoming echo visible even then, since it hits before the bell.
  const safe = g.players.every(p => !p.hp || s.stars[p.id])
  if (!safe) {
    field(c, s, t)
    for (const m of s.gems) jewel(c, m, s, t)
  }
  for (const n of s.nodes) mirror(c, n, s, t)
  if (s.age < s.strike) {
    if (!safe) for (const f of s.comets) if (!f.caught) comet(c, f, s)
    for (const p of g.players) {
      const ward = s.stars[p.id]
      if (!p.hp || !ward) continue
      const angle = ((s.age - ward.age) / 38) * turn
      disk(c, p.x, p.y, 19, '#41dfbb42')
      ring(c, p.x - 1, p.y - 1, 19, ink, 4)
      ring(c, p.x, p.y, 19, mint, 2)
      for (let j = 0; j < 3; j++) {
        const d = angle + (turn * j) / 3
        star(c, p.x + 19*cos(d), p.y + 19*sin(d), j ? 3 : 7, ward.primed ? gold : ice)
      }
    }
  }
  if (s.age <= s.flash + 3) for (const m of s.echoes) echo(c, s, m)
}

// The gold ring reaches the red boundary on the damaging frame.
function echo(c, s, { x, y }) {
  const hit = s.age >= s.flash
  const r = s.radius
  disk(c, x, y, r, hit ? '#ffa960b3' : '#fa154c55')
  ring(c, x, y, r, dark, 5)
  ring(c, x, y, r, hit ? cream : red, 3)
  const progress = min(1, s.age / s.flash)
  ring(c, x, y, round(r * progress), gold, 2)
  const t = round(8 * progress)
  for (let i = -8; i <= 8; i++) {
    const w = abs(i)
    rect(c, x - w - 2, y + i, w * 2 + 5, 1, ink)
    rect(c, x - w, y + i, w * 2 + 1, 1, (i < 0 && i >= t - 8) || (i > 0 && i > 8 - t) ? gold : red)
  }
  for (const d of [-1, 1]) rect(c, x - 10, y + 9 * d - 1, 21, 2, cream)
}

function star(c, x, y, r, col) {
  rect(c, x - r, y - 1, 2 * r + 1, 3, ink)
  rect(c, x - 1, y - r, 3, 2 * r + 1, ink)
  rect(c, x - r, y, 2 * r + 1, 1, col)
  rect(c, x, y - r, 1, 2 * r + 1, col)
  rect(c, x - 1, y - 1, 3, 3, cream)
}
function comet(c, f, s) {
  const point = { dir: f.dir, high: f.high, bend: f.bend, arc: f.arc }
  const u = clamp((s.progress - 0.22) / 0.78, 0, 1)
  for (let j = -6; j <= 6; j++) {
    const v = u + j * 0.021
    if (v < 0 || v > 1 || !j) continue
    drift(point, v)
    if (j < 0) disk(c, point.x, point.y, 7 + j, j < -2 ? grape : ice)
    else rect(c, point.x - 1, point.y - 1, 3, 3, mint)
  }
  const { x, y, r } = f
  disk(c, x, y, r, ink)
  ring(c, x, y, r, s.progress < 0.22 ? gold : mint, 2)
  for (let j = -10; j <= 10; j++) {
    const w = round(10 * (1 - abs(j) / 10) ** 3)
    rect(c, x - w, y + j, 2 * w + 1, 1, mint)
  }
  star(c, x, y, 6, cream)
}
function mirror(c, n, s, t) {
  const { x, y, lit } = n
  const color = lit ? gold : ice
  const r = lit ? 27 : 14
  if (!lit) {
    // A shattered lantern retains its outline and the tiny flame inside it.
    disk(c, x, y, 12, ink)
    rect(c, x - 8, y - 9, 16, 2, grape)
    rect(c, x - 9, y + 7, 18, 2, grape)
    rect(c, x - 6, y - 7, 1, 9, opal)
    rect(c, x + 5, y + 1, 1, 7, opal)
    for (let j = -3; j <= 3; j++) {
      const h = 8 - abs(j) * 2
      rect(c, x + j, y + 4 - h + sin(t * 17 + j), 1, h, mint)
    }
    rect(c, x - 1, y - 1, 3, 4, cream)
  }
  for (let i = 0; i < 6; i++) {
    const a = t * (lit ? 1.7 : -1.7) + (turn * i) / 6
    const u = x + r * cos(a),
      v = y + r * sin(a)
    for (let b = -3; b <= 3; b++) {
      const d = 4 - abs(b)
      rect(c, u - d, v + b, 2 * d + 1, 1, ink)
      if (d > 1) rect(c, u - d + 2, v + b, 2 * d - 3, 1, color)
    }
  }
}

export function jewel(c, m, s, t) {
  const { x, y, w, h, owners } = m
  const clash = owners.length === 2 && s.clash >= 0,
    full = owners.length > 0
  const quiet = s.comets && !full && s.progress < 0.72
  const color = clash ? red : full ? cream : quiet ? '#75ccbc' : mint
  const shade = clash ? '#831941' : '#12676e'
  // Scanline edges use the same equation as the shelter test. Keep the
  // wings on the red side of the line and the pilot's center unobscured.
  for (let Y = max(30, y - h); Y <= min(244, y + h); Y++) {
    const d = floor(halfSpan(m, Y) + 1e-6)
    rect(c, x - d, Y, d * 2 + 1, 1, clash ? '#df233b99' : full ? '#0cae9588' : quiet ? '#0f57694a' : '#0f5769a6')
    for (const dir of [-1, 1]) {
      const X = x + d * dir
      rect(c, X - 3, Y, 7, 1, ink)
      rect(c, X - 2, Y, 5, 1, shade)
      rect(c, X - 1, Y, 3, 1, color)
    }
  }
  for (const sign of [-1, 1]) {
    const X = x + sign * w
    const Y = y + sign * h
    if (quiet) continue
    if (Y <= 243) star(c, x, Y, 6, color)
    star(c, X, y, 5, color)
    // Insets shrink toward a charged shelter on each chime.
    const t0 = 0.24 * (1 - s.progress) + 0.06
    const u = x + (1 - t0) * w * sign
    for (const d of [-1, 1]) line(c, u, y, u - sign * 5, y + d * 5, color, 2)
  }
  if (clash) {
    for (let d of [-1, 1]) {
      line(c, x - 10, y + d * 9 - 1, x + 8, y - d * 9 - 1, dark, 5)
      line(c, x - 9, y + d * 9, x + 9, y - d * 9, cream, 3)
    }
  } else if (!full) {
    if ((s.air || (s.mixed && y < 220)) && !s.surge) {
      // The chevrons rise off the deck, cresting on the stock jump cue.
      const lift = (s.age + 65 - s.strike) % 30
      for (const offset of y === 91 ? [-7, 0, 7] : [0, 7]) {
        const v = 225 - lift + offset
        for (const dir of [-1, 1]) {
          line(c, x, v, x + 6 * dir, v + 5, ink, 5)
          line(c, x, v, x + 6 * dir, v + 5, lift > 20 ? cream : mint, 2)
        }
      }
    }
    // Hollow gem inside an unclaimed shelter.
    const yc = round(y + 2 * sin(t * 7 + x))
    for (let j = -8; j <= 8; j++) {
      const d = round((8 - abs(j)) * 0.72)
      rect(c, x - d - 1, yc + j, 2 * d + 3, 1, ink)
      rect(c, x - d, yc + j, 2 * d + 1, 1, mint)
      if (d > 1) rect(c, x - d + 2, yc + j, 2 * d - 3, 1, '#097c7b')
    }
    rect(c, x - 1, yc - 3, 2, 3, cream)
  }
}

function field(c, s, t) {
  const hot = s.surge
  const strong = s.progress > 0.75
  const color = hot ? '#ea4733b3' : strong ? '#85154192' : '#33102771'
  rect(c, 0, 28, 512, 217, color)
  const offset = floor(40 * t) % 64
  // A second, fainter lattice colours only the dangerous glass.
  for (let y = 29; y < 245; y += hot ? 1 : 3) {
    const a = (y + offset) % 64
    for (let x = -64; x < 512; x += 64) {
      rect(c, x + a, y, hot ? 3 : 2, hot ? 1 : 2, hot ? '#ffa456a8' : '#ff716070')
      rect(c, x + 63 - a, y, hot ? 3 : 2, hot ? 1 : 2, hot ? '#fffbad8e' : '#ff716070')
    }
  }
  // The danger edge glows toward the center as the pulse approaches.
  const n = round(256 * s.progress)
  for (const y of [38, 242]) {
    rect(c, 0, y, n, 2, hot ? cream : coral)
    rect(c, 512 - n, y, n, 2, hot ? cream : coral)
  }
}
