import { rect, line, roundSprite as disk, ring, label, clamp, gold, cream, mint, dark, random } from './ink.js'
import { allBosses } from './catalog.js'
const { cos, sin, round, abs, hypot, max, min, PI } = Math
const coral = '#ff8760',
  lilac = '#cfacff',
  grape = '#533667',
  blue = '#2f7fbd',
  sea = '#147c89'
export const nightEvents = {
  freight: 'Ghost freight / Catch the cars',
  mirror: 'Mirror gate / Shoot through the glass',
  vault: 'Skyhook / Kick the gold lock',
  relay: 'Star relay / Chase the sparks',
}

// One of each before any repeats. These occupy the normal incident
// slot, with no extra damage source competing for a dodge window.
export function startNightShift(g) {
  g.shift = null
  if (
    !g.loop ||
    g.practice ||
    g.siding ||
    g.approach ||
    g.guardian ||
    allBosses.includes(g.job) ||
    ['duel', 'escape', 'salvo', 'pulse', 'bridge'].includes(g.job)
  )
    return
  const n = g.nightAt || 0
  g.nightAt = n + 1
  if (n % 3 === 2) return
  if (!g.nightDeck?.length) {
    const deck = Object.keys(nightEvents),
      rng = random(g.seed ^ Math.imul(n + 1, 0x7f4a7c15))
    for (let j = deck.length - 1; j > 0; j--) {
      const k = Math.floor(rng() * (j + 1))
      ;[deck[j], deck[k]] = [deck[k], deck[j]]
    }
    if (g.lastShift === deck.at(-1)) deck.push(deck.shift())
    g.nightDeck = deck
  }
  const id = (g.lastShift = g.nightDeck.pop())
  g.incident = null
  g.shift = { id, wait: 1.65, t: 0, parts: [], count: 0, ready: 0 }
}
function collect(g, s, a, p, x, y) {
  a.ring(g, x, y, 21, mint)
  a.sound(g, 'pickup', x)
  s.count++
  g.scrap += 8
  if (s.count === 3) {
    if (g.line?.union) g.scrap += 24
    else g.freeRoll++
    a.pop(g, x, y - 18, g.line?.union ? '+24 SCRAP' : 'REDRAW +1', gold)
  } else a.pop(g, x, y - 18, '+8', gold)
  p.springs = min(2, p.springs + 1)
  if (p.springs === 2) p.chargeTime = 0
}
function carPoint(g, s, i) {
  const x = g.cam + 548 - 144 * s.t + 54 * i
  return { x, y: 146 - g.lift + sin((x - g.cam) * 0.012 + s.t) * 29 }
}
function freight(g, s, a) {
  for (let i = 1; i <= 3; i++) {
    if (s.parts[i]) continue
    const { x, y } = carPoint(g, s, i)
    const p = g.players.find((p) => p.hp > 0 && abs(p.x - x) < 29 && abs(p.y - y) < 25)
    if (!p) continue
    s.parts[i] = true
    collect(g, s, a, p, x, y)
  }
  return s.t > 5.15
}
function mirror(g, s, a) {
  const u = s.t / 5.8
  s.x = clamp(g.cam + 256 + 134 * cos(u * 2 * PI), g.left + 14, g.right - 14)
  if (s.t >= s.ready) {
    for (const b of g.shots) {
      if (!b.main || !b.p?.hp || b.mirrored || b.y + g.lift < 36 || b.y + g.lift > 244) continue
      // Count the segment actually traveled this frame, including a rail
      // spike that crosses the complete width of the glass in one step.
      const last = b.x - b.vx * a.dt
      if (min(last, b.x) > s.x + 10 || max(last, b.x) < s.x - 10) continue
      s.ready = s.t + 0.13
      b.mirrored = true
      // Dense builds keep earning the reward without evicting a pilot's
      // rounds. Reflections are secondary shots and cannot self-replicate.
      if (g.shots.length < 144) {
        const x = clamp(g.cam + 512 - (b.p.x - g.cam), g.left, g.right)
        const y = clamp(258 - b.y - g.lift * 2, 43 - g.lift, 227 - g.lift)
        a.round(g, b.p, x, y, Math.atan2(-b.vy, -b.vx), 580, min(85, b.d), 'spark', {
          source: 'glass',
          tint: lilac,
          smart: true,
          through: 2,
        })
        a.ray(g, b.x, b.y, x, y, lilac)
      }
      s.count++
      if (s.count === 9) {
        g.scrap += 24
        a.pop(g, s.x, 95 - g.lift, '+24 SCRAP', gold)
      }
      break
    }
  }
  return s.t >= 5.8
}
function skyhook(g, s, a) {
  s.x = clamp(g.cam + 258 + 139 * sin(s.t * 1.55), g.left + 14, g.right - 14)
  s.y = 160 - g.lift + 39 * cos(s.t * 2.12)
  for (const p of g.players) {
    if (!p.hp) {
      s.parts[p.id] = null
      continue
    }
    // Auto-targeting can pull a kick away from the lock instantly. Honor
    // the prompt visible when the kick began as well as a dash into it.
    const q = (s.parts[p.id] ??= { kicks: p.kicks, near: false })
    const near = hypot(p.x - s.x, p.y - s.y) < 51
    const hit = (q.kicks !== p.kicks && (q.near || near)) || (p.dash > 0 && near)
    q.kicks = p.kicks
    q.near = near
    if (hit) {
      g.freeSale = true
      a.pop(g, s.x, s.y - 19, 'FREE PART', mint)
      a.burst(g, s.x, s.y, gold, 16)
      a.sound(g, 'slam', p.x)
      return true
    }
  }
  return s.t > 6.6
}
function relaySpot(g, s) {
  s.x = clamp(g.cam + [158, 327, 211][s.count], g.left + 16, g.right - 16)
  s.y = [178, 91, 153][s.count] - g.lift + 10 * sin(s.t * 4)
}
function relay(g, s, a) {
  if (s.count >= 3) return true
  relaySpot(g, s)
  const { x, y } = s
  const p = g.players.find((p) => p.hp && hypot(p.x - x, p.y - y) < 34)
  if (p) {
    collect(g, s, a, p, x, y)
    p.boost = max(p.boost, 3)
    if (s.count === 3) {
      for (const pilot of g.players) a.heal(g, pilot, 2)
      return true
    }
    relaySpot(g, s)
  }
  return s.t > 6.5
}
const handlers = { freight, mirror, vault: skyhook, relay }
export function tickNightShift(g, a) {
  const s = g.shift
  if (!s || g.finish || g.guardian) return
  if (g.clock < s.wait) return
  if (!s.t) {
    if (g.rivalStrike || g.foremanId || g.right - g.left < 145) return
    g.toast = nightEvents[s.id]
    g.toastT = 2.35
    a.sound(g, 'whistle', g.cam + 256)
  }
  s.t += a.dt
  if (handlers[s.id](g, s, a)) g.shift = null
}
function star(c, x, y, col, d) {
  rect(c, x - d, y, 2 * d + 1, 1, col)
  rect(c, x, y - d, 1, 2 * d + 1, col)
  rect(c, x - 1, y - 1, 3, 3, cream)
}
export function drawNightShift(c, g, prompts) {
  const s = g.shift
  if (!s?.t || g.finish || g.guardian) return
  const { t, x, y } = s
  if (s.id === 'freight') {
    for (let i = 3; i >= 0; i--) {
      const v = carPoint(g, s, i),
        u = round(v.x),
        z = round(v.y)
      if (i) {
        const to = carPoint(g, s, i - 1)
        line(c, u, z + 4, to.x, to.y + 4, sea, 2)
      }
      rect(c, u - 22, z - 6, 45, 15, dark)
      rect(c, u - 20, z - 4, 41, 6, sea)
      rect(c, u - 21, z + 4, 43, 2, mint)
      for (const k of [-13, 13]) {
        disk(c, u + k, z + 8, 6, dark)
        ring(c, u + k, z + 8, 4, mint)
        disk(c, u + k, z + 8, 1, cream)
      }
      if (!i) {
        rect(c, u + 5, z - 21, 14, 19, dark)
        rect(c, u + 7, z - 19, 10, 8, mint)
        rect(c, u - 17, z - 15, 6, 9, blue)
        rect(c, u - 19, z - 18, 10, 4, mint)
        for (let k = 0; k < 5; k++)
          disk(c, u - 13 + k * 5, z - 22 - k * 2 + sin(k + t * 6) * 3, 4 - k * 0.5, '#a1fff366')
        disk(c, u - 21, z, 4, gold)
      } else if (!s.parts[i]) {
        disk(c, u, z - 9, 10, dark)
        ring(c, u, z - 9, 8, gold)
        star(c, u, z - 9, gold, 5)
      }
    }
  } else if (s.id === 'mirror') {
    const top = 38 - g.lift
    rect(c, x - 10, top, 21, 206, s.ready > t + 0.05 ? '#c583ff57' : '#c583ff27')
    for (const d of [-1, 1]) {
      for (let i = 0; i < 10; i++)
        rect(c, x + (d < 0 ? -10 : 9), top + ((i * 20 + t * 29) % 200), 2, 10, lilac)
      line(c, x + 9 * d, top + 6, x, top - 2, cream)
      line(c, x + 9 * d, top + 197, x, top + 205, cream)
    }
    for (let i = 0; i < 6; i++)
      line(c, x - 5, top + i * 32 + 26, x + 5, top + i * 32 + 15, '#ffffff88')
    for (let i = 0; i < 9; i++) {
      rect(c, x - 13 + i * 3, top + 8, 3, 4, dark)
      rect(c, x - 13 + i * 3, top + 9, 2, 2, i < s.count ? gold : grape)
    }
  } else if (s.id === 'vault') {
    line(c, x, 31 - g.lift, x, y - 8, grape, 3)
    line(c, x, 31 - g.lift, x, y - 8, lilac)
    const hot = g.players.some((p) => p.hp && hypot(p.x - x, p.y - y) < 51)
    ring(c, x, y - 7, 8, dark, 4)
    ring(c, x, y - 7, 7, cream, 2)
    rect(c, x - 14, y - 6, 29, 20, dark)
    rect(c, x - 12, y - 4, 25, 15, hot ? mint : gold)
    disk(c, x, y + 1, 3, dark)
    rect(c, x - 1, y + 2, 3, 6, dark)
    if (hot) {
      const draw = (u, v) => {
        rect(c, u - 14, v - 2, 29, 11, dark)
        label(c, 'KICK', u, v, mint)
      }
      if (prompts) prompts.push({ word: 'KICK', x, y: y - 30, other: x, row: y + 21, draw })
      else draw(x, y - 30)
    }
  } else {
    const next = s.count
    ring(c, x, y, 17 + 2 * sin(g.clock * 7), mint)
    disk(c, x, y, 9, dark)
    star(c, x, y, mint, 6)
    for (let i = 0; i < 3; i++)
      rect(c, x - 8 + i * 6, y + 23, 4, 2, i < next ? mint : i === next ? cream : grape)
  }
}
// A painted midnight sky behind platforms and projectiles, never a
// full-screen filter over action. Shift the eclipse with each lap.
export function nightSky(c, g, calm) {
  const t = calm ? 0 : g.clock,
    phase = (g.seed + g.loop) % 3
  const hue = [mint, lilac, coral][phase],
    rim = ['#096976', '#7845ab', '#bc4759'][phase]
  rect(c, 0, 0, 512, 262, '#16113961')
  for (let i = 0; i < 6; i++)
    rect(c, 0, 24 + i * 17, 512, 17, '#140c30' + (113 - i * 20).toString(16).padStart(2, '0'))
  const cx = round(340 + 99 * sin(g.level * 1.3 + g.loop) - g.cam * 0.029),
    cy = 74
  for (let i = 0; i < 25; i++) {
    const x = (i * 217 + 8272 - round(g.cam * (0.04 + (i % 4) * 0.01))) % 512
    const y = 31 + ((i * 43) % 113)
    if (i % 6 === 1) star(c, x, y, hue, 2)
    else rect(c, x, y, 1, 1, cos(i + t * 2) > 0.1 ? cream : rim)
  }
  disk(c, cx, cy, 32, rim + '55')
  disk(c, cx, cy, 27, rim)
  disk(c, cx, cy, 25, hue)
  disk(c, cx + 3, cy - 1, 24, '#211936')
  for (let i = 0; i < 3; i++) {
    const a = t * 0.26 + 2.094 * i
    const x = cx + 43 * cos(a),
      y = cy + 30 * sin(a)
    rect(c, x - 2, y - 2, 5, 5, rim)
    rect(c, x - 1, y - 1, 3, 3, hue)
  }
  for (let i = -3; i <= 3; i++)
    rect(c, cx - 52 + i * 6, cy + 13 - i * 3, 55, 2, i === 0 ? hue + '99' : rim + '95')
}
