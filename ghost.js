import { drawLantern } from './lantern.js'
import { opening, partner } from './boss-pressure.js'
import { rect, line, disk, ring, dark, mint, cream, gold, red, clamp } from './ink.js'
const { min, max, abs, sin, cos, atan2, hypot, PI } = Math
const enter = (e, mode, t) => {
  e.mode = mode
  e.cd = e.span = t
}
const pale = '#94eafe'
// Warn for the full center-to-center collision distance, including the pilot.
const trackRadius = 44
// The curved stops of the sweep form a continuous rim. Detached dots
// here used to merge with the two echo countdowns on a crowded deck.
// Precompute the two half-rings as horizontal runs. Each row needs just
// one fill per layer, even on a moving or translucent train.
const cap = [2, 1].map(width => {
  const rows = []
  for (let y = -trackRadius - width; y <= trackRadius + width; y++) {
    const inner = Math.ceil(Math.sqrt(max(0, (trackRadius - width - 0.5) ** 2 - y * y)))
    const outer = Math.floor(Math.sqrt((trackRadius + width + 0.5) ** 2 - y * y))
    rows.push({ y, inner, outer })
  }
  return rows
})
function trackEnd(c, x, y, d, edge) {
  for (let i = 0; i < cap.length; i++) {
    c.fillStyle = i ? edge : dark
    for (const row of cap[i])
      c.fillRect(x + (d < 0 ? -row.outer : row.inner), Math.round(y) + row.y, row.outer - row.inner + 1, 1)
  }
}
export function ghostDamage(g, e, dmg, p, a) {
  if (e.shroud) return 0
  const wall = [0.69, 0.34][e.phase]
  if (!wall || e.hp - dmg > Math.ceil(e.max * wall)) return dmg
  e.phase++
  e.shroud = true
  e.mark = 0
  e.x = clamp(e.x, 98, 410)
  e.y = 110
  enter(e, 'lanterns', 0.74)
  g.enemy.length = 0
  g.fx = g.fx.filter((f) => f.type !== 'warn')
  e.duel = {}
  e.prism = null
  e.reflections = null
  for (let i = 0; i < e.phase + 1; i++) {
    const lamp = a.addFoe(g, 'coil', 82 + (342 * i) / e.phase, i % 2 ? 84 : 185)
    lamp.lamp = true
    lamp.id = i
    lamp.hp = lamp.max = Math.round(130 + e.max * 0.009)
    lamp.warn = 0.52
  }
  a.impact(g, 6, 0.07)
  a.sound(g, 'whistle')
  return max(0, e.hp - Math.ceil(e.max * wall))
}
export function ghostStep(g, e, p, dt, a) {
  const assisted = g.difficulty === 0
  const phase = e.phase,
    aim = (o) => atan2(p.y - o.y, p.x - o.x)
  if (!e.cued) {
    e.cued = true
    if (e.mode === 'idle') e.cd = opening(g, p, e.cd)
  }
  e.time += dt
  e.cd -= dt
  e.turn ??= 0
  if (e.shroud || e.duel) {
    e.y = 111 + sin(e.time * 2) * 26
    e.face = p.x < e.x ? -1 : 1
    if (!e.shroud) return
    const lamps = g.foes.filter((f) => f.lamp && f.hp > 0)
    if (!lamps.length) {
      e.shroud = false
      e.reflections = null
      g.fx = g.fx.filter((f) => !f.reflection)
      e.flash = 1
      enter(e, 'sleep', 0.32)
      g.enemy = []
      a.impact(g, 4, 0.08)
      a.sound(g, 'slam', e.x)
      a.pop(g, e.x, e.y - 40, 'OPEN', mint)
      return
    }
    for (const f of lamps) {
      f.x = f.home + sin(g.clock * 1.68 + f.id) * 38
      f.y = f.base + sin(g.clock * 2.5 + f.id) * 24
    }
    if (e.duel) return
    if (e.cd <= 0) {
      if (e.reflections) {
        for (const y of e.reflections) {
          a.shot(g, 0, y, 0, 223 + phase * 16, 6)
          a.shot(g, 512, y, PI, 223 + phase * 16, 6)
        }
        e.reflections = null
        e.cd = 1.05
        a.sound(g, 'rail', e.x)
        return
      }
      for (const f of lamps) {
        const target = f.id % 2 ? partner(g, p) || p : p
        if (hypot(f.x - target.x, f.y - target.y) > 54)
          a.shot(g, f.x, f.y, atan2(target.y - f.y, target.x - f.x), 99 + phase * 12, 4)
      }
      e.cd = 1.82
    }
    return
  }
  if (e.mode === 'sleep' && e.cd <= 0) enter(e, 'idle', 0.08)
  if (e.mode === 'idle') {
    e.y = clamp(e.y + sin(e.time * 3.5) * dt * 55, 77, 195)
    e.face = p.x < e.x ? -1 : 1
    if (e.cd < 0) {
      if (e.turn++ % 3 === 1) {
        enter(e, 'bloom', 1.2)
        e.spin = 0
        a.sound(g, 'warning', e.x)
      } else {
        e.to = e.x > 256 ? 69 : 443
        e.lane = clamp(p.y, 80, 205)
        e.face = e.to < e.x ? -1 : 1
        e.startY = e.y
        e.startX = e.x
        enter(e, 'aim', assisted ? 1.52 : 1.24 - phase * 0.13)
        a.sound(g, 'whistle')
      }
    }
  } else if (e.mode === 'aim') {
    e.y = e.lane + (e.startY - e.lane) * max(0, e.cd / e.span) ** 3
    if (e.cd < 0) {
      enter(e, 'dash', 0.8 - phase * 0.11)
      a.impact(g, 4)
      a.sound(g, 'dash', e.x)
      e.trace = []
    }
  } else if (e.mode === 'dash') {
    const q = clamp(1 - e.cd / e.span, 0, 1)
    e.x = e.startX + (e.to - e.startX) * q
    e.y = e.lane
    for (const p of g.players)
      if (p.hp > 0 && hypot(p.x - e.x, p.y - e.y) < trackRadius) a.hurt(g, p, e.x)
    if (q >= (e.trace.length + 1) / 5 && e.trace.length < 4) e.trace.push({ x: e.x, y: e.y })
    if (e.cd <= 0) {
      enter(e, 'embers', assisted ? 1.22 : 0.88)
      e.face *= -1
    }
  } else if (e.mode === 'embers' && e.cd <= 0) {
    for (const f of e.trace) {
      a.shot(g, f.x, f.y, -PI / 2, 157, 5)
      if (phase && !assisted) a.shot(g, f.x, f.y, PI / 2, 155, 4)
    }
    e.trace = []
    enter(e, 'idle', 0.91)
    a.sound(g, 'blast', e.x)
  } else if (e.mode === 'bloom') {
    const n = Math.floor((1.2 - e.cd) * (assisted ? 1.8 : 3.1))
    if (n > e.spin) {
      e.spin++
      const half = assisted ? 1 : 2
      for (let j = -half; j <= half; j++)
        a.shot(g, e.x, e.y, aim(e) + j * 0.31 + sin(n * 2) * 0.12, 136 + phase * 19, 4)
      a.sound(g, 'rail', e.x)
    }
    if (e.cd <= 0) enter(e, 'idle', 0.94)
  }
}
export function drawGhost(c, g, e, t) {
  if (e.shroud)
    for (const y of e.reflections || []) {
      for (const side of [1, -1]) {
        const x = (side > 0 ? 0 : 512) + side * (8 + ((t * 34) % 9))
        for (let i = 0; i < 3; i++) {
          const xx = x + side * i * 11
          for (const d of [-1, 1]) {
            line(c, xx, y + d * 5, xx + side * 6, y, dark, 5)
            line(c, xx, y + d * 5, xx + side * 6, y, e.cd > 0.22 ? gold : cream, 2)
          }
        }
      }
    }
  if (e.mode === 'aim' || e.mode === 'dash') {
    const y = e.lane
    const moving = e.mode === 'dash'
    // The collision disk sweeps from here to the last stop. Round off
    // the warning at both ends to leave the two corner refuges visible.
    const left = Math.round(min(e.x, e.to)), right = Math.round(max(e.x, e.to))
    const edge = moving ? gold : e.cd < 0.28 ? cream : red
    const tint = '#790e3560'
    rect(c, left, y - trackRadius, right - left + 1, 2 * trackRadius + 1, tint)
    for (let i = 1; i <= trackRadius; i++) {
      const h = Math.round(Math.sqrt(trackRadius ** 2 - i ** 2))
      rect(c, left - i, y - h, 1, 2 * h + 1, tint)
      rect(c, right + i, y - h, 1, 2 * h + 1, tint)
    }
    trackEnd(c, left, y, -1, edge)
    trackEnd(c, right, y, 1, edge)
    for (const d of [-trackRadius, trackRadius]) {
      for (let x = left; x < right; x += 18) {
        const w = min(13, right - x)
        rect(c, x, y + d - 2, w, 5, dark)
        rect(c, x + 1, y + d - 1, w - 2, 3, edge)
      }
    }
    // Fade each pair at the edge of the remaining route.
    c.save()
    const opacity = c.globalAlpha
    for (let x = e.face * ((t * 84) % 44); x < right - 6; x += 44) {
      if (x <= left + 6) continue
      c.globalAlpha = opacity * min(1, (x - left - 6) / 14, (right - 6 - x) / 14)
      for (const off of [-3, 3])
        for (let j = -3; j <= 3; j++) {
          const u = x + off + e.face * (1 - abs(j))
          rect(c, u - 1, y + j + 1, 3, 1, dark)
          rect(c, u - 1, y + j, 2, 1, gold)
        }
    }
    c.restore()
  }
  if (e.mode === 'embers' || e.mode === 'dash')
    for (let f of e.trace || []) {
      ring(c, f.x, f.y, 10, gold)
      disk(c, f.x, f.y, 6, red)
      if (e.mode === 'embers') {
        const bottom = e.phase && g.difficulty !== 0 ? 244 : f.y
        for (let i = 39; i < bottom - 4; i += 8) rect(c, f.x, i, 2, 4, gold)
      }
    }
  if (e.shroud && !e.duel)
    for (let f of g.foes)
      if (f.lamp && f.hp > 0) {
        line(c, e.x, e.y, f.x, f.y, dark, 3)
        line(c, e.x + 1, e.y + 1, f.x + 1, f.y + 1, pale)
        // Light travels from each surviving lamp into the shield.
        const u = (t * 1.4) % 1
        const x = f.x + (e.x - f.x) * u, y = f.y + (e.y - f.y) * u
        disk(c, x, y, 4, dark)
        disk(c, x, y, 3, mint)
        disk(c, x, y, 1, cream)
      }
  c.save()
  c.translate(Math.round(e.x), Math.round(e.y))
  drawLantern(c, e, t)
  c.restore()
  if (e.shroud) ring(c, e.x, e.y, 48, pale, 2)
}
export function drawLamp(c, t) {
  rect(c, -10, -14, 21, 29, dark)
  rect(c, -8, -10, 17, 22, red)
  rect(c, -6, -7, 13, 16, gold)
  disk(c, 0, 0, 4 + Math.round(sin(t * 9)), cream)
  for (let y of [-14, -10, 10, 14]) rect(c, -13, y, 27, 3, dark)
  for (let j of [-1, 0, 1]) rect(c, j * 4 - 1, 17, 2, 6, gold)
  // Inward gunsight ticks distinguish destructible lamps from the
  // round mint shelters and stars in the same encounter.
  const r = 20 + Math.round(sin(t * 8) * 2)
  for (const d of [-1, 1]) {
    rect(c, d * r - 5, -2, 11, 5, dark)
    rect(c, d * r - 4, -1, 9, 3, gold)
    rect(c, d * (r - 3) - 1, -1, 3, 3, cream)
    rect(c, -2, d * (r + 6) - 4, 5, 9, dark)
    rect(c, -1, d * (r + 6) - 3, 3, 7, gold)
    rect(c, -1, d * (r + 4) - 1, 3, 3, cream)
  }
}
