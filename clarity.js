import { clamp, rect, R, cream, red, line, ring, gold } from './ink.js'
import { seat } from './combat-ui.js'

// Rendering only. Keep this envelope off the save, and let it follow
// simulation time so pausing, hit stop and extra paints cannot pump it.
const meters = new WeakMap()
export function visualLoad(g, left, top, contrast = false) {
  let weight = 0
  for (const b of g.shots) {
    if (b.x < left - 28 || b.x > left + 540 || b.y < top - 24 || b.y > top + 284) continue
    weight += b.kind === 'saw' || b.kind === 'maul' ? 1.3 : 1
  }
  for (const f of g.fx) {
    if (f.type === 'ray' || f.type === 'warn') weight += 1.4
    else if (f.x >= left - 42 && f.x <= left + 554 && f.y >= top - 40 && f.y <= top + 310)
      weight += f.type === 'ring' ? 1 : 0.51
  }
  for (const b of g.enemy) {
    if (b.x > left - 10 && b.x < left + 522 && b.y > top && b.y < top + 261) weight += 3
  }
  const target = clamp((weight - 15) / 109, contrast ? 0.62 : 0, 1)
  const old = meters.get(g)
  const dt = g.clock - (old?.time ?? -1)
  if (!old || old.level !== g.level || dt < 0 || dt > 0.25 || old.contrast !== contrast) {
    meters.set(g, { time: g.clock, level: g.level, value: target, contrast })
    return target
  }
  if (dt > 0) {
    old.value += (target - old.value) * (1 - Math.exp(-dt * (target > old.value ? 16 : 3.8)))
    old.time = g.clock
  }
  return old.value
}

// Keep a colored horizon and the outline of the train when the sky is
// bright. The entire playable layer sits above this wash.
export function quietSky(c, load, boss, contrast) {
  const alpha = contrast ? 0.63 + 0.12 * load : boss ? 0.24 + 0.37 * load : 0.44 * load
  if (alpha < 0.005) return
  c.globalAlpha = alpha
  rect(c, 0, 0, 512, 261, '#100f28')
  c.globalAlpha = 1
}
export function platformEdge(c, x, y, w, load) {
  if (load < 0.04 || x > 512 || x + w < 0 || y > 270 || y < -10) return
  c.globalAlpha = load * 0.78
  rect(c, x - 1, y - 1, w + 2, 2, '#080a19')
  rect(c, x + 1, y, w - 2, 1, '#e3ddcb')
  rect(c, x + 1, y + 1, 4, 1, cream)
  rect(c, x + w - 5, y + 1, 4, 1, cream)
  c.globalAlpha = 1
}

// Repeated hits at one spot share an impact, even during a single
// frame's 40-pellet volley. Keep the first strike's position and grow
// the sparks with the size of the hit. A new volley gets its own beat.
function cluster(groups, f) {
  const age = f.dur - f.life
  for (let i = groups.length - 1; i >= 0; --i) {
    const m = groups[i]
    const a = m.first
    if (
      Math.abs(a.x - f.x) > 16 ||
      Math.abs(a.y - f.y) > 16 ||
      Math.abs(age - (a.dur - a.life)) > 0.087
    )
      continue
    m.count++
    if (f.n > m.big.n || (f.paired && f.n === m.big.n)) m.big = f
    return
  }
  groups.push({ first: f, big: f, count: 1 })
}
function star(c, f, count, load) {
  const life = clamp(f.life / f.dur, 0, 1)
  if (life < 0.52) return
  const x = R(f.x),
    y = R(f.y)
  const u = (life - 0.52) / 0.48
  const span = R((5 + Math.min(10, count)) * u)
  c.globalAlpha = 0.84 * u * (1 - 0.26 * load)
  const tint = f.col === cream ? gold : f.col
  for (const d of [-1, 1]) {
    line(c, x + d * 2, y - d, x + d * span, y - d * R(span * 0.46), tint, 2)
    rect(c, x - 1, y + (d < 0 ? -span : 1), 2, span, tint)
  }
  rect(c, x - span, y, span * 2 + 1, 1, cream)
  rect(c, x, y - span, 1, span * 2 + 1, cream)
  rect(c, x - 1, y - 1, 3, 3, cream)
}

// Throw metal off the point where the round actually met the shell.
// The long pair skims the surface. The short pair flies back towards
// the barrel. A rail spike punches through, leaving the sparks edge-on.
function strike(c, f, sparks, load, tint) {
  const age = 1 - f.life / f.dur
  const dx = Math.cos(f.bearing), dy = Math.sin(f.bearing)
  let x = f.x2 - 3 * dx, y = f.y2 - 3 * dy
  const size = (f.strike === 'scatter' ? 1.17 : f.strike === 'swarm' ? 0.77 : 1) * (1 - 0.34 * load)
  const speed = size * (2 * age - age * age)
  const hot = age < 0.22
  let count = Math.ceil(sparks * (1 - 0.35 * load))
  if (f.pierced) {
    // Trade a spark for a thin puncture along the actual shot, even
    // when the spike clips the edge instead of passing through center.
    const depth = (f.x - x) * dx + (f.y - y) * dy
    const travel = clamp(2 * depth, 7, 28)
    const tail = travel * Math.min(1, age * 3)
    if (tail < travel)
      line(c, x + dx * tail, y + dy * tail, x + dx * travel, y + dy * travel, tint)
    x += travel * dx
    y += travel * dy
    count--
  }
  for (let i = 0; i < count; i++) {
    const side = (i & 1 ? -1 : 1) * (i & 2 ? 0.44 : 0.93)
    const recoil = f.pierced ? -0.45 : f.strike === 'rail' ? 0.13 : i & 2 ? 0.88 : 0.4
    const u = -dx * recoil - dy * side, v = -dy * recoil + dx * side
    const length = (i < 2 ? 24 : 17) - (i % 3) * 3
    const travel = speed * length
    const streak = (1 - age) * size * (i < 2 ? 7 : 5)
    const px = x + travel * u, py = y + travel * v + 12 * age * age
    const color = i === 0 || i === 3 ? tint : i === 1 ? cream : gold
    line(c, px, py, px + u * streak, py + v * streak, color, hot ? 2 : 1)
  }
  if (hot) rect(c, x - 1, y - 1, 3, 3, cream)
}

// Use ink's usual snapping and span joining. A wide line paints overlapping
// squares, and a canvas fill would flatten those overlaps. Split the squares
// by their position along the longer axis. Every width-th square is disjoint,
// and ink's joined spans already follow that same stride.
function pen(paths, width, group) {
  if (width === 1) {
    const path = paths[group]
    return { fillRect: (x, y, w, h) => path.rect(x, y, w, h) }
  }
  return {
    vertical: false,
    fillRect(x, y, w, h) {
      const start = this.vertical ? y : x
      const coat = width === 2 ? start & 1 : ((start % width) + width) % width
      paths[group + coat].rect(x, y, w, h)
    },
  }
}
function edge(p, x, y, X, Y, width) {
  if (width > 1) p.vertical = Math.abs(R(Y) - R(y)) > Math.abs(R(X) - R(x))
  line(p, x, y, X, Y, '', width)
}

// A fading strike stays in place. A moving beam may keep the same
// snapped endpoints for several ticks, and has a separate bright core.
const rays = new WeakMap()
export function drawRay(c, f, width) {
  beam(c, f, f.x, f.y, f.x2, f.y2, f.col, width)
}
export function beam(c, f, x, y, x2, y2, col, width = 1) {
  if (
    (width !== 1 && width !== 2 && width !== 3) ||
    Math.abs(x2 - x) < 10 ||
    Math.abs(y2 - y) < 10 ||
    typeof Path2D !== 'function' ||
    typeof c.fill !== 'function'
  )
    return line(c, x, y, x2, y2, col, width)
  x = R(x)
  y = R(y)
  x2 = R(x2)
  y2 = R(y2)
  let layers = rays.get(f)
  if (!layers) rays.set(f, (layers = []))
  let plate = layers[width]
  if (!plate || plate.x !== x || plate.y !== y || plate.x2 !== x2 || plate.y2 !== y2) {
    const paths = Array.from({ length: width }, () => new Path2D())
    edge(pen(paths, width, 0), x, y, x2, y2, width)
    layers[width] = plate = { x, y, x2, y2, paths }
  }
  c.fillStyle = col
  for (const path of plate.paths) c.fill(path)
}

// Alternate ring edges between independent pens so joints blend twice.
// Nonadjacent edges at radius 8 are at least 1.56 px apart, more than
// the diagonal of one pixel. Double-width rings need twice that clearance,
// so the small ones put three intervening edges between reused pens.
const ripples = new WeakMap()
const directions = Array.from({ length: 32 }, (_, i) => {
  const a = ((i + 1) * Math.PI) / 16
  return [Math.cos(a), Math.sin(a)]
})
export function drawRipple(c, f, radius, width) {
  const { x, y, col } = f
  if (f.paired) {
    // Replace the knockout ring with two halves in the pilots' colors.
    // Use a small notch at each join so the split reads in monochrome.
    for (let i = 0; i < 32; i++) {
      if (i === 7 || i === 23) continue
      const a = directions[(i + 31) % 32], b = directions[i]
      line(c, x + a[0] * radius, y + a[1] * radius, x + b[0] * radius, y + b[1] * radius,
        i > 7 && i < 23 ? '#53e3fc' : '#ff9c3c', width)
    }
    return
  }
  if (
    (width !== 1 && width !== 2) ||
    radius < 8 ||
    typeof Path2D !== 'function' ||
    typeof c.fill !== 'function'
  )
    return ring(c, x, y, radius, col, width)
  let plate = ripples.get(f)
  if (
    !plate ||
    plate.radius !== radius ||
    plate.width !== width ||
    plate.x !== x ||
    plate.y !== y
  ) {
    const groups = width === 2 && radius < 16 ? 4 : 2
    const paths = Array.from({ length: groups * width }, () => new Path2D())
    const pens = Array.from({ length: groups }, (_, i) => pen(paths, width, i * width))
    let px = x + radius,
      py = y
    for (let i = 0; i < directions.length; i++) {
      const X = x + radius * directions[i][0],
        Y = y + radius * directions[i][1]
      edge(pens[i % groups], px, py, X, Y, width)
      px = X
      py = Y
    }
    plate = { x, y, radius, width, paths }
    ripples.set(f, plate)
  }
  c.fillStyle = col
  for (const path of plate.paths) c.fill(path)
}

export function impactPass(c, g, left, top, boss, load, draw) {
  const bursts = [],
    rings = []
  let guns = 0
  for (let i = g.fx.length - 1; i >= 0; i--) {
    const f = g.fx[i]
    if (f.type === 'warn' || f.type === 'msg' || (f.type === 'zip' && f.col === red)) continue
    if (f.type === 'burst' || f.type === 'ring') {
      const reach = f.type === 'burst' ? 54 : f.n + 3
      if (
        f.x < left - reach ||
        f.x > left + 512 + reach ||
        f.y < top - reach ||
        f.y > top + 261 + reach
      )
        continue
      cluster(f.type === 'burst' ? bursts : rings, f)
      continue
    }
    if (f.type === 'muzzle' && f.shooter != null) {
      const bit = 1 << f.shooter
      if (guns & bit) continue
      guns |= bit
      c.globalAlpha = 1
    } else if (f.type === 'muzzle') {
      // Only free-standing flashes use the stored position. A pilot's
      // flash follows the current barrel, even after a recoil kick.
      if (f.x < left - 20 || f.x > left + 532 || f.y < top - 20 || f.y > top + 308) continue
      c.globalAlpha = 1 - 0.72 * load
    } else if (f.type === 'zip') {
      c.globalAlpha = 1 - 0.34 * load
    } else if (f.type === 'ray') {
      if (
        (f.x < left - 3 && f.x2 < left - 3) ||
        (f.x > left + 513 && f.x2 > left + 513) ||
        (f.y < top - 3 && f.y2 < top - 3) ||
        (f.y > top + 289 && f.y2 > top + 289)
      )
        continue
      c.globalAlpha = (boss ? 0.76 : 1) * (1 - 0.79 * load) * Math.min(1, (f.life * 2) / f.dur)
    } else c.globalAlpha = 1 - 0.38 * load
    draw(c, f, g, load)
  }
  for (const { big: f, count } of rings) {
    c.globalAlpha = Math.min(1, (3 * f.life) / f.dur) * (boss ? 0.47 : 0.82) * (1 - 0.64 * load)
    if (count > 2) c.globalAlpha *= 1.18
    draw(c, f, g, load)
  }
  for (const { first: f, big, count } of bursts) {
    const u = f.life / f.dur
    c.globalAlpha = Math.min(1, 2.4 * u) * (1 - load * (count >= 3 ? 0.31 : 0.63))
    const sparks = Math.min(16, big.n + Math.floor(Math.sqrt(count - 1)))
    // Use the existing burst and its particle budget. Larger explosions,
    // including knockouts, still have their own radial breakup.
    if (f.strike && big.n === f.n) strike(c, f, sparks, load, seat(g.players[f.shooter]))
    else draw(c, f, g, load, sparks)
    if (count >= 3) star(c, f, count, load)
  }
  c.globalAlpha = 1
  // A red zip is an attack. It must survive the same storm of sparks
  // that made us quiet the decorative effects.
  for (const f of g.fx) if (f.type === 'warn' || (f.type === 'zip' && f.col === red)) draw(c, f, g)
}
