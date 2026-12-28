import { rect as box, clamp, disk, line, label, dark, red, gold, cream, mint } from './ink.js'
import { choose } from './read.js'
import { expressTier, normalFirstTripPair } from './difficulty.js'
import { kickStamp } from './combat-ui.js'
const { abs, sin, cos, PI, max, min, round, floor } = Math
const unit = (x) => clamp(x, 0, 1)
const ease = (t) => t * t * (3 - 2 * t)
const livery = '#8b2a34',
  brass = '#b85826',
  coal = '#302138',
  iron = '#405079',
  steel = '#93a1b6'
// Each pass: horn, launch, arrival, height of the hot cutting edge.
// The low plow is taller than a stock jump. Shoot down for a second lift.
const first = [
  [0, 0.86, 1.67, 143],
  [1.67, 2.74, 3.46, 151],
]
const second = [
  [0, 0.78, 1.32, 141],
  [1.32, 2.15, 2.69, 155],
  [2.69, 3.37, 3.91, 132],
  [3.91, 4.74, 5.18, 155],
]
// Extra horn time keeps the charging speed intact. The assisted vent
// volley waits until the last pass has completely left the track.
const longerHorn = (passes) =>
  passes.map(([cue, start, end, edge], i) => [
    cue + i * 0.32,
    start + (i + 1) * 0.32,
    end + (i + 1) * 0.32,
    edge,
  ])
const firstAssisted = longerHorn(first),
  secondAssisted = longerHorn(second)
const right = 449,
  left = 56
function horn(g, e, s, a, pass, i) {
  let [cue, start, end, edge] = pass
  const outbound = i % 2 === 0
  const fromRight = outbound !== !!s.reversed
  let low = outbound
  const adaptive = g.totalLegs === 24 || expressTier(g) > 0
  if (e.read && adaptive && (s.hard || s.paired)) {
    // Heights are independent of direction. A crew living on the roof
    // draws the upper track. Change the beat only at the whistle.
    const odds = clamp(0.53 + 0.49 * (e.read.deck - e.read.air), 0.08, 0.94)
    low = choose(g, e, 'track') < odds
    if (s.streak === 2 || (!s.hard && i === 1)) low = !s.low
    e.read.cue = low && odds > 0.6 ? 'DECK' : !low && odds < 0.45 ? 'AIR' : 'SWITCH'
    edge = low ? (s.heavy ? 130 : 141) : 155
    if (s.paired) {
      const delay = choose(g, e, 'whistle')
      start += min(0.12, end - start - 0.4) * delay
    }
  }
  s.streak = s.low === low ? s.streak + 1 : 1
  // A runaway handcar leaves the opposite siding on one or two later
  // passes. Keep it on the *same* hot rail and use the plow's hit list.
  // Reversing the engine cuts the tow line before the car can hit.
  const towing = (g.difficulty ?? 2) >= 2 || normalFirstTripPair(g)
  if (e.read && adaptive && towing && s.hard && i === 1)
    s.towPass = 1 + floor(choose(g, s, 'tow') * 3)
  Object.assign(s, {
    pass: i,
    cue,
    start,
    end,
    edge,
    low,
    dir: fromRight ? -1 : 1,
    origin: fromRight ? right : left,
    dest: fromRight ? left : right,
    fromX: e.x,
    fromY: e.y,
    lane: low ? 202 : 93,
    running: false,
    recoil: null,
    struck: [],
  })
  const coupled = i === s.towPass || (i === 3 && s.towPass < 3 && !s.reversed)
  s.cart = coupled ? { x: s.dest, y: s.lane } : null
  e.rushDir = s.dir
  a.sound(g, 'whistle', s.origin)
  a.ring(g, s.origin, s.lane, 36, gold)
}
// After the brakes release, one real spring kick can shear the drive
// pin. The train rolls back to its launch rail. All remaining horns
// keep their full warning time but depart from the opposite end.
export function kickCoupler(g, e, p, a) {
  const s = e.duel?.wave
  if (g.brake || !s?.coupler || s.done || s.reversed || (p.x - e.x) * s.dir <= 0) return
  s.reversed = true
  if (s.cart) {
    a.burst(g, s.cart.x, s.cart.y, mint, 8)
    s.cart = null
  }
  s.coupler = false
  s.recoil = { x: e.x, at: s.t }
  s.dest = s.origin
  s.running = false
  s.hint = 'REVERSE'
  e.wind = 0
  e.rushDir = -s.dir
  const x = e.x + s.dir * 64
  a.burst(g, x, e.y, mint, 16)
  a.ring(g, x, e.y, 38, cream)
  a.sound(g, 'slam', x)
  if (!e.patched && p.hp < p.max && (g.m.heal || g.cargo?.boot || g.oddities?.includes('thorn'))) {
    e.patched = true
    a.heal(g, p, 1)
  }
}
export function canKickPin(g, e, p) {
  const s = e.duel?.wave
  return !!s?.coupler && p.hp && p.target === e.uid && p.springs > 0 &&
    !p.kickHeld && !p.dashCD && (p.x - e.x) * s.dir > 0 &&
    Math.hypot(p.x - e.x, p.y - e.y) - e.r <= (g.m?.hook ? 320 : 160)
}
function hit(g, a, p, x, register, power) {
  if (!p.hp || p.inv || p.dash > 0 || register[p.id]) return
  register[p.id] = true
  a.hurt(g, p, x, power)
}
function charge(g, e, s, a) {
  if (s.recoil) {
    const k = unit((s.t - s.recoil.at) / (s.end - s.recoil.at))
    const jolt = sin(PI * k) * (1 - k)
    e.x = s.recoil.x + (s.origin - s.recoil.x) * ease(k) - s.dir * 27 * jolt
    e.y = s.lane - 12 * jolt
    e.open = 1
    s.progress = k
    s.hint = 'REVERSE'
    return
  }
  const progress = unit((s.t - s.cue) / (s.start - s.cue))
  s.progress = progress
  s.hint = s.low ? 'FIRE DOWN TO CLEAR THE PLOW' : 'DROP UNDER THE TRAIN'
  const departing = !s.running
  if (!s.running && s.t + 1e-6 >= s.start) {
    s.running = true
    a.sound(g, 'dash', e.x)
    a.impact(g, 4)
    a.burst(g, e.x - s.dir * 45, e.y + 31, gold, 10)
  }
  if (!s.running) {
    // Bring the locomotive back to its launch rail, even if a shield
    // came up in the middle of a normal ram. This motion is harmless.
    const t = ease(unit(progress * 1.71))
    e.x = s.fromX + (s.origin - s.fromX) * t - s.dir * 5 * t * sin(progress * PI)
    e.y = s.fromY + (s.lane - s.fromY) * t
    e.wind = progress
    e.open = progress * 0.75
    return
  }
  const q = departing ? 0 : unit((s.t - s.start) / (s.end - s.start))
  e.x = s.origin + (s.dest - s.origin) * q
  if (s.cart) s.cart.x = s.dest + (s.origin - s.dest) * ease(q)
  e.y = s.lane
  e.wind = e.open = 1
  for (const p of g.players) {
    const dx = (p.x - e.x) * s.dir
    if (s.low ? p.y < s.edge : p.y > s.edge) continue
    if (dx >= -56 && dx <= 80) hit(g, a, p, e.x, s.struck, 2)
    else if (s.cart && abs(p.x - s.cart.x) <= 29) hit(g, a, p, s.cart.x, s.struck, 2)
  }
}
function armVents(g, e, s, a) {
  const xs = []
  const add = (x) => {
    x = clamp(x, 17, 495)
    if (!xs.every((v) => abs(v - x) > 78)) return false
    xs.push(x)
    return true
  }
  const crew = g.players.filter((p) => p.hp > 0)
  if (s.cross && e.read) {
    s.lockX = g.players.map((p) => p.x)
    for (const p of crew) {
      const dx = e.read.pilots.find((q) => q.id === p.id)?.dx ?? 0
      const x = clamp(p.x + clamp(dx * 0.4, -18, 18), 17, 495)
      if (!add(x)) continue
      // On the second brake, open the adjoining nozzle on the side
      // this pilot dodged last time. Both mouths share a hit register.
      if (!s.heavy) continue
      const side = e.slip?.[p.id] || Math.sign(dx) || (p.x < 256 ? 1 : -1)
      const next = x + 34 * side
      if (next >= 17 && next <= 495 && xs.every((v) => v === x || abs(next - v) > 78)) {
        xs.push(next)
        if (e.slip?.[p.id]) e.read.cue = 'SIDESTEP'
      }
    }
  } else {
    if (crew.length === 2 && abs(crew[0].x - crew[1].x) <= 42) {
      add((crew[0].x + crew[1].x) / 2)
    } else for (const p of crew) xs.push(clamp(p.x, 17, 495))
    const anchor = crew[0]?.x ?? 256
    if (!s.assisted && (crew.length > 1 || s.hard))
      for (const d of [1, -1]) add(anchor + d * 125)
  }
  s.vents = xs.map((x) => ({ x, top: 244 }))
  s.ventHits = []
  s.vented = false
  a.sound(g, 'warning', xs[0] ?? 256)
}
// Crossfire attacks the gap above or below the train. The first brake
// teaches the sidestep, then the second brake punishes repeating it.
const crossfire = [1.02, 2.53, 3.62, 5.02]
const normalCrossfire = [2.53, 5.02]
const opening = [1.16, 2.74]
function steam(g, e, b, s, a, land) {
  const late = g.difficulty === 1 && !normalFirstTripPair(g) ? normalCrossfire : crossfire
  const jets = s.assisted ? null : s.heavy ? late : s.paired && !s.hard ? opening : null
  const volley = jets?.find((time) => s.t <= time + 0.25)
  s.cross = volley != null
  const at = s.assisted
    ? land + 1.08
    : s.cross || s.heavy ? volley : !s.hard ? 3.83 : s.t < 3.33 ? 2.53 : 5.02
  const length = s.cross ? 0.25 : 0.36
  const rel = s.t - at
  if (at == null || rel < (s.assisted ? -1.08 : -0.81) || rel > length) {
    s.vents = null
    s.pressure = 0
    return
  }
  if (!s.vents || s.ventAt !== at) {
    armVents(g, e, s, a)
    s.ventAt = at
    s.ventDown = s.cross && s.low
    s.ventEdge = s.edge
    // A second steam front gets deeper if the crew hugs that surface.
    // The height freezes with the nozzles, leaving a visible flight lane.
    s.pressure = 0
    if (s.cross && s.paired && g.players.every((p) => p.hp > 0)) {
      s.pressure = s.low ? round(60 + 14 * e.read.air) : round(210 - 15 * e.read.deck)
    }
  }
  if (s.cross && s.pass >= 0 && s.ventDown === s.low) {
    if (s.pressure) s.hint = s.low ? 'FIRE DOWN / MIND THE CEILING' : 'SHORT HOP / SIDESTEP JETS'
    else s.hint = s.low ? 'FIRE DOWN / SIDESTEP JETS' : 'DROP / SIDESTEP JETS'
  }
  s.ventTime = rel
  const origin = s.ventDown ? 33 : 244
  if (rel >= 0 && !s.vented) {
    s.vented = true
    if (s.cross && s.lockX) {
      e.slip = g.players.map((p) => {
        const travel = p.x - s.lockX[p.id]
        return p.hp && abs(travel) > 14 ? Math.sign(travel) : 0
      })
    }
    a.impact(g, 2)
    a.sound(g, 'blast', 256)
    for (const v of s.vents) a.burst(g, v.x, s.ventDown ? 40 : 237, gold, 5)
  }
  const reach = ease(
    unit(min(rel / (s.cross ? 0.055 : 0.075), (length - rel) / (s.cross ? 0.09 : 0.15))),
  )
  if (s.pressure) {
    s.front = origin + (s.pressure - origin) * reach
    if (reach > 0)
      for (const p of g.players) {
        if (s.ventDown ? p.y <= s.front : p.y >= s.front)
          hit(g, a, p, p.x, s.ventHits, s.heavy ? 2 : 1)
      }
  }
  for (const v of s.vents) {
    v.top = s.cross ? s.ventEdge : 124
    if (!s.cross) {
      // Leave unbanked brakes accessible during the longer ground vents.
      for (const lock of [!b.mainSet && b, !b.twinSet && b.twin]) {
        if (lock && abs(lock.x - v.x) < 52) v.top = max(v.top, min(239, lock.y + 27))
      }
    }
    v.y = origin + (v.top - origin) * reach
    if (rel >= 0)
      for (const p of g.players) {
        if (abs(v.x - p.x) <= 21 && (s.ventDown ? p.y - 4 <= v.y : p.y + 4 >= v.y))
          hit(g, a, p, v.x, s.ventHits, s.heavy ? 2 : 1)
      }
  }
}
export function runaway(g, e, b, a) {
  const s = (b.wave ??= {
    t: 0,
    hard: e.brakes === 2,
    assisted: g.difficulty === 0,
    paired:
      !!e.read && g.totalLegs === 24 && g.players.every((p) => p.hp > 0) && g.players.length === 2,
    heavy: e.brakes === 2 && g.totalLegs === 24 && g.players.filter((p) => p.hp > 0).length === 2,
    pass: -1,
    done: false,
  })
  if (s.done) return
  const prevX = e.x,
    prevY = e.y
  const list = s.assisted ? (s.hard ? secondAssisted : firstAssisted) : s.hard ? second : first
  const land = list.at(-1)[2]
  const baseFinish = s.assisted ? land + 1.5 : s.hard ? 5.32 : 4.22
  const finish = s.reversed ? max(baseFinish, land + 0.68) : baseFinish
  s.t += a.dt
  const i = list.findIndex((pass) => s.t < pass[2] - 1e-6)
  if (s.pass !== i) {
    if (s.pass >= 0) {
      e.x = s.dest
      a.burst(g, e.x + s.dir * 38, e.y, gold, 9)
      a.impact(g, 3)
      a.sound(g, 'slam', e.x)
    }
    if (i >= 0) horn(g, e, s, a, list[i], i)
    else {
      s.pass = -1
      s.cart = null
      s.recoil = null
      s.running = false
      e.rushDir = -1
    }
  }
  if (i >= 0) charge(g, e, s, a)
  else {
    e.x = s.reversed ? left + (right - left) * ease(unit((s.t - land) / 0.68)) : right
    e.y = s.lane + (202 - s.lane) * ease(unit((s.t - land) / min(0.39, finish - land)))
    e.wind = e.open = 0
    s.progress = unit(1 - (finish - s.t) / (finish - land))
    s.hint = 'DODGE THE STEAM VENTS'
  }
  steam(g, e, b, s, a, land)
  if (s.recoil && s.vents) s.hint = 'DODGE THE STEAM VENTS'
  // Expose the pin only after the harmless approach to the launch rail.
  // Keep the steam vents independent. A counter cancels one plow only.
  s.coupler = i >= 0 && !s.reversed && !g.brake && !(e.kickHeat > 0) &&
    s.progress >= 0.6 && s.end - s.t >= 0.2
  if (s.coupler) {
    e.mark = max(e.mark || 0, a.dt * 2)
    if (!s.vents && g.players.some(p => canKickPin(g, e, p)))
      s.hint = s.low ? 'KICK OR FIRE DOWN' : 'KICK OR DROP'
  }
  e.vx = (e.x - prevX) / a.dt
  e.vy = (e.y - prevY) / a.dt
  e.speed = s.running ? 1 : s.progress * 0.44
  if (s.t + 1e-6 >= finish) {
    e.x = right
    e.y = 202
    e.vx = e.vy = e.wind = e.open = e.speed = 0
    e.rushDir = -1
    s.done = true
    s.progress = 1
    s.hint = 'BRAKES READY'
  }
}
export function drawRunaway(c, g, e, b, prompts) {
  const s = b?.wave
  if (!s || s.done) return
  if (s.recoil) {
    // Skids stay on the wheels even when a horn ran along the high rail.
    for (let j = 0; j < 12; j++) {
      const k = (s.t * 3 + j / 12) % 1
      const x = e.x + s.dir * (28 + k * 37)
      const y = e.y + 29 - 16 * k + 5 * sin(j)
      line(c, x, y, x + s.dir * 9, y - k * 6, j % 2 ? mint : gold, 2)
    }
  } else if (s.pass >= 0) {
    route(c, s)
    if (s.cart) handcar(c, s)
    plow(c, e, s, prompts, s.coupler && g.players.some(p => canKickPin(g, e, p)))
  }
  if (s.pressure) drawFront(c, s)
  if (s.vents) for (const v of s.vents) drawVent(c, v, s, prompts)
}
function handcar(c, s) {
  const x = round(s.cart.x), y = s.cart.y
  const top = s.low ? s.edge : 35
  const bottom = s.low ? 244 : s.edge
  // A pair of striped outriggers spans the entire contact face. The
  // orange arrows on the siding point into the engine's charge.
  const tone = s.running ? gold : floor(s.t * 10) % 2 ? red : cream
  for (const d of [-1, 1]) {
    const u = x + 26 * d
    box(c, u - 3, top, 7, bottom - top, dark)
    box(c, u - 2, top + 2, 5, bottom - top - 4, livery)
    for (let j = top + 5; j < bottom - 3; j += 9) line(c, u - 2, j, u + 2, j - 3, tone, 2)
    disk(c, x + d * 14, y + 14, 10, dark)
    disk(c, x + d * 14, y + 14, 7, iron)
    disk(c, x + d * 14, y + 14, 3, steel)
  }
  box(c, x - 28, y - 13, 57, 24, dark)
  box(c, x - 25, y - 10, 51, 17, brass)
  for (const j of [-15, 0, 15]) {
    const u = x + j
    for (const d of [-1, 1])
      line(c, u - s.dir * 4, y - 2, u + s.dir * 3, y - 2 + d * 6, cream, 3)
  }
}
function drawFront(c, s) {
  const warning = s.ventTime < 0
  const edge = warning ? s.pressure : s.front
  const d = s.ventDown ? 1 : -1
  const origin = s.ventDown ? 33 : 244
  const ink = warning ? (s.ventTime < -0.25 ? red : cream) : gold
  const height = abs(edge - origin)
  box(c, 0, min(edge, origin), 512, height, warning ? '#7617338e' : '#ef4c28d2')
  for (let x = 0; x < 512; x += 16) {
    box(c, x, edge - 2, 13, 5, dark)
    box(c, x + 1, edge - 1, 11, 3, ink)
    if (warning) {
      line(c, x - 5, edge - 4 * d, x + 5, edge - 14 * d, brass, 3)
    } else {
      disk(c, x + 8, edge - d * min(8, height / 2), min(8, floor(height / 2)), red)
      disk(c, x + 6, edge - d * min(7, height / 2), min(4, floor(height / 2)), gold)
    }
  }
}
function route(c, s) {
  const edge = s.edge,
    side = s.low ? 1 : -1,
    d = s.dir
  const x0 = d < 0 ? 0 : 512,
    y0 = s.low ? edge : 35,
    h = s.low ? 244 - edge : edge - 35
  const beat = floor(s.t * 12) % 2 ? gold : cream
  // The dotted edge stays at the collision height, including during
  // acceleration. Arrowheads on the other side show the open space.
  box(c, 0, y0, 512, h, s.running ? '#ed170d32' : '#d5131852')
  for (let x = 0; x < 512; x += 16) {
    box(c, x, edge - 2, 12, 5, dark)
    box(c, x + 1, edge - 1, 10, 3, s.progress > 0.72 ? beat : red)
  }
  for (let i = 0; i < 8; i++) {
    const x = round((i * 64 + 1024 + s.t * d * (s.running ? 220 : 91)) % 512)
    // The raised track occupies rows 134–146. Clear the sleepers with
    // the entire arrow, including during the faster return pass.
    const y = s.low ? edge + 20 : 120
    for (const v of [-1, 1]) line(c, x - 2, y - 2, x - 10 * d - 2, y + v * 8 - 2, dark, 5)
    for (const v of [-1, 1]) line(c, x - 1, y - 1, x - 10 * d - 1, y + v * 8 - 1, gold, 3)
    if (!s.running) {
      const u = x0 - d * (i * 64 + 31),
        w = edge - side * (17 + ((s.t * 61) % 15))
      if (s.cross && s.vents?.some((v) => abs(u - v.x) < 30)) continue
      line(c, u - 2, w - 2, u - 2, w + side * 14 - 2, dark, 6)
      line(c, u - 1, w - 1, u - 1, w + side * 14 - 1, mint, 3)
      for (const v of [-1, 1]) {
        line(c, u - 2, w - 2, u + v * 6 - 2, w + side * 6 - 2, dark, 5)
        line(c, u - 1, w - 1, u + v * 6 - 1, w + side * 6 - 1, mint, 3)
      }
    }
  }
  if (!s.low) {
    // The raised rail unfolds under the wheelbase on the return trip.
    for (let x = 0; x < 512; x += 25) {
      box(c, x, 134, 22, 5, dark)
      box(c, x + 1, 135, 19, 2, steel)
      line(c, x + 1, 139, x + 9, 145, iron, 2)
      line(c, x + 10, 145, x + 19, 139, iron, 2)
    }
  }
}
function plow(c, e, s, prompts, ready) {
  const d = s.dir,
    x = round(e.x),
    y = round(e.y)
  const side = s.low ? 1 : -1
  const X = (n) => round(x + d * n)
  const yy = round(y + (s.edge - y) * ease(unit(s.progress * 1.7)))
  const span = s.low ? yy + 5 : yy - 5,
    tail = s.low ? y + 35 : y - 43
  const begin = min(span, tail),
    end = max(span, tail)
  const flicker = floor(s.t * 14) % 2 ? cream : gold
  // Two tension arms with brass pins and counter-rotating toothed rollers.
  for (let j = 0; j < 2; j++) {
    const u = X(33),
      v = y + (j ? 20 : -17)
    const U = X(61),
      V = j ? end - 12 : begin + 12
    line(c, u - 4, v - 4, U - 4, V - 4, dark, 9)
    line(c, u - 2, v - 2, U - 2, V - 2, steel, 5)
    line(c, u, v, U, V, iron, 2)
    disk(c, u, v, 6, dark)
    disk(c, u, v, 4, brass)
    disk(c, u - 1, v - 1, 2, gold)
  }
  const fore = X(64)
  box(c, fore - 9, begin, 19, end - begin, dark)
  box(c, fore - 7, begin + 1, 15, end - begin - 2, livery)
  box(c, fore - 6, begin + 2, 12, end - begin - 4, brass)
  for (let top = begin + 9; top < end - 9; top += 11) {
    line(c, fore - 5, top, fore + 3, top - 6, dark, 4)
    line(c, fore - 5, top + 3, fore + 3, top - 3, gold, 3)
  }
  for (let j = 0; j < 2; j++) {
    const cy = j ? end - 10 : begin + 10
    const angle = (j ? 1 : -1) * d * s.t * (s.running ? 10 : 4)
    for (let i = 0; i < 9; i++) {
      const a = angle + (2 * PI * i) / 9,
        l = fore + cos(a) * 13,
        m = cy + sin(a) * 13
      box(c, l - 3, m - 3, 6, 6, dark)
      box(c, l - 2, m - 2, 4, 4, flicker)
    }
    disk(c, fore, cy, 13, dark)
    disk(c, fore, cy, 11, red)
    disk(c, fore, cy, 9, coal)
    for (let i = 0; i < 3; i++) {
      const a = angle + (2 * PI * i) / 3
      line(c, fore - 1, cy - 1, fore + cos(a) * 8 - 1, cy + sin(a) * 8 - 1, steel, 3)
    }
    disk(c, fore, cy, 5, dark)
    disk(c, fore, cy, 3, gold)
  }
  const warn = clamp(X(87), 23, 489)
  const wy = clamp(y - 9, 45, 220)
  // The point of the headlight and the sparks always face in opposite
  // directions, so the wind-up is legible even at the edges of the arena.
  if (s.running) {
    for (let i = 0; i < 20; i++) {
      const q = (s.t * 5 + i * 0.249) % 1
      const u = X(-44 - 71 * q),
        v = y + 28 + sin(i * 2.6) * 12 - q * (i % 4 === 0 ? 65 : 20)
      line(c, u, v, u - d * (17 - 12 * q), v - 1, i % 2 ? red : gold, 2)
    }
  } else {
    const reach = 120 * s.progress
    for (let i = -2; i <= 2; i++) {
      line(c, X(75), y + 4 + i * 2, X(75 + reach), y + 4 + i * 8, i === 0 ? cream : '#ffda7660', 2)
    }
  }
  if (s.coupler) {
    // A removable pin sits between the two toothed rollers.
    const cy = round((begin + end) / 2)
    box(c, fore - 13, cy - 6, 27, 13, dark)
    box(c, fore - 11, cy - 4, 23, 9, mint)
    disk(c, fore, cy, 10, dark)
    disk(c, fore, cy, 8, mint)
    disk(c, fore, cy, 5, '#216963')
    kickStamp(c, fore, cy, s.t, ready)
    return
  }
  hazardPlate(c, s, warn, wy, prompts)
}
function hazardPlate(c, s, x, y, prompts) {
  const word = s.assisted ? '!1' : '!2'
  const draw = (u, v) => {
    box(c, u - 12, v - 5, 24, 17, dark)
    box(c, u - 10, v - 3, 20, 13, red)
    label(c, word, u, v, cream)
  }
  if (prompts)
    prompts.unshift({ word, x, y: y + 5, other: x, row: y + (y > 132 ? -19 : 29), draw })
  else draw(x, y + 5)
}
function drawVent(c, v, s, prompts) {
  const t = s.ventTime,
    x = v.x
  const down = s.ventDown
  // Mirror the floor vents across the 33..244 playable height.
  const Y = (y) => (down ? 277 - y : y)
  const top = Y(v.top)
  if (s.cross) {
    const reach = t < 0 ? top : Y(v.y)
    const height = 244 - reach
    const start = down ? 33 : reach
    box(c, x - 21, start, 42, height, t < 0 ? '#58172fb0' : '#ff532881')
    for (const d of [-1, 1]) {
      box(c, x + 20 * d - 2, start, 5, height, dark)
      box(c, x + 20 * d - 1, start, 3, height, t < 0 ? livery : gold)
    }
  }
  if (t < 0) {
    if (!s.cross) box(c, x - 21, v.top, 42, 244 - top, '#ff142345')
    for (let d of [-1, 1]) {
      for (let y = 241; y > top; y -= 12)
        box(c, x + 20 * d - 1, Y(y), 3, 5, t > -0.3 ? cream : s.cross ? gold : red)
      for (let j = 0; j < 3; j++) {
        const y = 225 - ((j * 36 + (t + 1) * 117) % 102)
        if (y < top + 6) continue
        line(c, x - 2, Y(y) - 2, x + d * 7 - 2, Y(y + 7) - 2, dark, 5)
        line(c, x - 1, Y(y) - 1, x + d * 7 - 1, Y(y + 7) - 1, red, 3)
      }
    }
  } else {
    for (let j = 0; j < 7; j++) {
      const dy = ((244 - Y(v.y)) * (j + 1)) / 8,
        r = round(min(dy, 17 - j))
      if (r < 1) continue
      const u = x + sin(j + s.t * 64) * 3,
        y = Y(244 - dy)
      disk(c, u, y, r, red)
      disk(c, u - 1, y + 1, r - 1, gold)
      disk(c, u, y + 1, floor(0.56 * r), cream)
    }
  }
  const y = down ? 33 : 236
  box(c, x - 20, y, 40, 9, dark)
  box(c, x - 18, y + 1, 36, 7, iron)
  for (let j = -15; j <= 15; j += 6) box(c, x + j - 1, y + 2, 3, 5, t > -0.24 ? cream : gold)
  if (s.heavy) {
    const sign = down ? 43 : 218
    hazardPlate(c, s, x, sign, prompts)
  }
}
