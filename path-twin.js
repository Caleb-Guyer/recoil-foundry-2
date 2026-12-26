import { hasMutation, reflection } from './mutations.js'
import { clamp, cream, dark, disk, line, rect, ring } from './ink.js'

const { PI, abs, sin, cos, hypot, min, max } = Math
const tide = '#80e4ff', brass = '#ffb660', violet = '#ceadff'
const pink = '#ff92bc', honey = '#ffe585', hot = '#ff9658'
const ready = e => e.hp > 0 && !e.shroud && !e.vault && !(e.warn > 0)
const left = g => max(g.left, g.cam + 4)
const right = g => min(g.right, g.cam + 508)
const light = p => p.id ? '#ff9c3c' : '#53e3fc'

// These payloads are secondary shots. They can't feed another trigger,
// coin, winding, or hammer even when the crew has every echo and pod.
function spark(g, p, a, o, angle, damage, options) {
  a.pathRound(g, p, o.x, o.y, angle, 465, damage, 'spark', options)
}
function cutCable(g, p, o, a, width, damage) {
  const dx = o.x - p.x, dy = o.y - p.y, len = dx * dx + dy * dy || 1
  for (const e of g.foes) {
    if (!ready(e) || !a.inside(g, e)) continue
    const d = clamp(((e.x - p.x) * dx + (e.y - p.y) * dy) / len, 0, 1)
    if (hypot(p.x + d * dx - e.x, p.y + d * dy - e.y) <= width + e.r)
      a.damage(g, e, damage, p, 'weapon')
  }
}

const chainbreaker = {
  id: 'chainbreaker', name: 'Chainbreaker', color: tide,
  desc: 'Pin a hit. Drag the chain. Let go.',
  gene: 'heart', cargo: 'spool', combo: ['Pin your gravity field in place', 'Fork the snap to a second target'],
  shot(g, p, b, a, s) {
    // Give the first swing room to plant the anchor even if it misses.
    if (s.pin || b.extra || b.side) return
    b.life = max(b.life, 0.34)
    s.pin = {
      x: clamp(b.x + b.vx * 0.29, left(g), right(g)),
      y: clamp(b.y + b.vy * 0.29, g.ceiling, 236),
      start: g.clock, pulse: g.clock + 0.24,
    }
    b.pinTime = g.clock
  },
  hit(g, p, b, e, a, s) {
    const o = s.pin
    if (!o || o.set || b.pinTime !== o.start) return
    o.x = b.x
    o.y = b.y
    o.set = true
    o.pulse = g.clock
  },
  after(g, p, u, a, s) {
    const o = s.pin
    if (!o) return
    const d = a.dist(p, o), age = g.clock - o.start
    if (!o.set && age < 0.24) return
    // Move the actual gravity field. Its own movement guards still protect
    // bosses, gates, charging enemies and either pilot's landing space.
    if (hasMutation(p, 'heart') && p.graft?.hole) {
      p.graft.hole.x = o.x
      p.graft.hole.y = o.y
    }
    if (!u.fire || d > 220 || age > 2.6) {
      // A tap can still cut a cable, but dragging it for a full swing
      // makes the return considerably stronger.
      cutCable(g, p, o, a, 12, 12 + min(14, age * 21) + min(29, d * 0.16))
      a.ray(g, o.x, o.y, p.x, p.y, tide)
      if (g.cargo?.spool) {
        const extra = a.nearest(g, o, 200, e => ready(e) && a.dist(e, o) > e.r + 8)
        if (extra) {
          a.ray(g, o.x, o.y, extra.x, extra.y, pink)
          a.pathRound(g, p, o.x, o.y, a.angle(o, extra), 714, 20 + 6 * g.cargo.spool,
            'rail', { through: 5, life: 0.42 })
        }
      }
      delete s.pin
    } else if (g.clock >= o.pulse) {
      o.pulse = g.clock + 0.23
      cutCable(g, p, o, a, 4, 11)
    }
  },
  draw(c, g, p, s, load) {
    const o = s.pin
    if (!o) return
    const dx = o.x - p.x, dy = o.y - p.y
    const reach = o.set ? 1 : min(1, (g.clock - o.start) / 0.24)
    const x = p.x + dx * reach, y = p.y + dy * reach
    const n = hypot(dx, dy) / (load > 0.5 ? 14 : 9)
    line(c, p.x, p.y, x, y, dark, 2)
    for (let i = 1; i < n * reach; i++)
      line(c, p.x + dx * (i - 0.55) / n, p.y + dy * (i - 0.55) / n,
        p.x + dx * i / n, p.y + dy * i / n, i % 2 ? light(p) : tide)
    disk(c, x, y, 6, dark)
    ring(c, x, y, 4, light(p))
    rect(c, x - 1, y - 2, 3, 5, cream)
  },
}

const stampede = {
  id: 'stampede', name: 'Stampede', color: brass,
  desc: 'Wind up on swings. Kick to ram.',
  gene: 'scrap', cargo: 'claw', combo: ['Spray nails as you charge', 'Ram with a pair of flanking saws'],
  fire(g, p, f, a, s) {
    if (!f.echo) s.wind = min(4, (s.wind || 0) + 1)
  },
  hit(g, p, b, e, a, s) {
    if (b.extra || b.side || s.bonus > g.clock) return
    s.bonus = g.clock + 0.2
    s.wind = min(4, (s.wind || 0) + 1)
  },
  kick(g, p, target, a, s) {
    const wind = s.wind
    if (!wind) return
    s.wind = 0
    // A punt has already moved the pilot to the wreck. Carry the ram
    // forward to the next live machine instead of firing into the floor.
    const follow = target?.hp > 0 ? target : a.nearest(g, p, 328,
      e => ready(e) && cos(a.angle(p, e) - p.angle) > 0.55)
    const aim = follow ? a.angle(p, follow) : p.angle
    a.pathRound(g, p, p.x, p.y, aim, 545, 40 + 26 * wind, 'maul',
      { r: 12 + wind * 2, through: 7, life: 0.24 + wind * 0.095 })
    if (g.cargo?.claw)
      for (const side of [-1, 1])
        a.pathRound(g, p, p.x, p.y, aim + side * 0.37, 397, 18 + 4 * g.cargo.claw, 'saw',
          { r: 5, through: 2, boomer: true, life: 0.64 })
    if (hasMutation(p, 'scrap'))
      for (let i = 0; i < wind; i++)
        spark(g, p, a, p, aim + (i - (wind - 1) / 2) * 0.36, 16, { banks: 2, smart: true })
    a.ring(g, p.x, p.y, 14 + wind * 3, brass)
  },
  draw(c, g, p, s) {
    for (let i = 0; i < s.wind; i++) {
      const x = p.x - p.face * (13 + i * 4)
      rect(c, x - 1, p.y + 3, 4, 6, dark)
      rect(c, x, p.y + 4, 2, 4, s.wind === 4 ? cream : light(p))
    }
  },
}

const skyforge = {
  id: 'skyforge', name: 'Sky Forge', color: violet,
  desc: 'Bank hammers. Jump to rain them.',
  gene: 'wraith', cargo: 'moth', combo: ['Falling hammers rebound', 'Hammers hatch seeking moths'],
  fire(g, p, f, a, s) {
    if (!f.echo) s.hammers = min(3, (s.hammers || 0) + 1)
  },
  jump(g, p, a, s) {
    if (!s.hammers) return
    const seen = new Set()
    const queue = (s.falls ??= [])
    for (let i = 0; i < s.hammers && queue.length < 6; i++) {
      const e = a.nearest(g, p, 346, foe => ready(foe) && !seen.has(foe.uid))
      if (e) seen.add(e.uid)
      const first = queue[0]
      const x = e?.x ?? (first ? first.x + (i === 1 ? -20 : 20) : p.x + 52 * p.face)
      queue.push({ x: clamp(x, left(g), right(g)), at: g.clock + i * 0.095 })
    }
    s.hammers = 0
  },
  after(g, p, u, a, s) {
    if (!s.falls?.length) return
    for (let i = s.falls.length - 1; i >= 0; i--) {
      const h = s.falls[i]
      if (g.clock < h.at) continue
      const y = max(g.ceiling, 6 - g.lift)
      if (!h.up) {
        a.pathRound(g, p, h.x, y, PI / 2, 690, 46, 'maul', { r: 12, through: 5, life: 0.65 })
        if (g.cargo?.moth)
          a.pathRound(g, p, h.x, y, PI / 2, 323, 10 + 4 * g.cargo.moth, 'moth',
            { source: 'moth', smart: true, life: 1.4 })
        if (hasMutation(p, 'wraith')) {
          h.up = true
          h.at = g.clock + (240 - y) / 690
          continue
        }
      } else {
        a.pathRound(g, p, h.x, 239, -PI / 2, 599, 23, 'saw', { r: 8, through: 3, life: 0.65 })
      }
      s.falls.splice(i, 1)
    }
  },
  draw(c, g, p, s) {
    for (let i = 0; i < s.hammers; i++) {
      const x = p.x - p.face * (15 + 7 * i), y = p.y + 5 - i
      rect(c, x - 3, y - 3, 7, 5, dark)
      rect(c, x - 2, y - 2, 5, 3, violet)
      rect(c, x, y + 1, 1, 3, light(p))
    }
  },
}

const pincer = {
  id: 'pincer', name: 'Pincer', color: pink,
  desc: 'Rear fire folds behind your prey.',
  gene: 'echo', cargo: 'lens', combo: ['Your twin cuts across the trap', 'Fire sideways from the target'],
  shot(g, p, b, a, s) {
    if (b.extra || !b.volley) return
    if (!b.side) {
      // A later shot can change direction before both jaws reach this target.
      b.volley.jawAim = Math.atan2(b.vy, b.vx)
      b.jaw = 1
      return
    }
    // Fold only the natural rear shot. A split or a fan still leaves the
    // normal muzzle. Both jaws keep the same boss volley and hit limit.
    const dx = cos(b.volley.jawAim), dy = sin(b.volley.jawAim)
    if (!(dx * b.vx + dy * b.vy < 0)) return
    const e = a.nearest(g, b, 455, foe => {
      const x = foe.x - b.x, y = foe.y - b.y
      return ready(foe) && x * dx + y * dy > 0 && abs(x * dy - y * dx) < foe.r + 13
    })
    const d = e ? a.dist(b, e) + e.r + 48 : 190
    b.x = clamp(b.x + dx * d, left(g), right(g))
    b.y = clamp(b.y + dy * d, g.ceiling, 240)
    b.d *= 0.58
    b.jaw = 2
    if (!(s.gate > g.clock)) {
      a.ring(g, b.x, b.y, 9, pink)
      s.gate = g.clock + 0.19
    }
  },
  hit(g, p, b, e, a, s) {
    if (!b.jaw || !b.volley || s.until > g.clock) return
    const key = 'jaw' + e.uid
    b.volley[key] = (b.volley[key] || 0) | b.jaw
    if (b.volley[key] !== 3) return
    s.until = g.clock + 0.15
    a.ring(g, e.x, e.y, 14, pink)
    if (g.cargo?.lens)
      for (const side of [-1, 1])
        a.pathRound(g, p, e.x, e.y, b.volley.jawAim + side * PI / 2, 804, 13 + 4 * g.cargo.lens,
          'rail', { hits: [e.uid], through: 4 })
    if (hasMutation(p, 'echo')) {
      const twin = reflection(g, p)
      a.pathRound(g, p, twin.x, twin.y, a.angle(twin, e), 790, 21, 'rail', { through: 4 })
    }
  },
}

const bankheist = {
  id: 'bankheist', name: 'Silver Dollar', color: honey,
  desc: 'Jump tosses coins. Fire to bank.',
  gene: 'scrap', cargo: 'coin', combo: ['Toss two coins per jump', 'Bank through extra targets'],
  jump(g, p, a, s) {
    const coins = (s.coins ??= [])
    const count = hasMutation(p, 'scrap') ? 2 : 1
    const power = min(1, (g.clock - (s.tossed ?? -1)) / 0.85)
    s.tossed = g.clock
    for (let i = 0; i < count; i++) {
      if (coins.length >= 4) coins.shift()
      coins.push({ x: p.x, y: p.y, vx: p.face * (i ? -115 : 115), vy: -331, power, until: g.clock + 1.3 })
    }
  },
  tick(g, p, u, a, s) {
    if (!s.coins?.length) return
    for (let i = s.coins.length - 1; i >= 0; i--) {
      const coin = s.coins[i]
      coin.x = clamp(coin.x + a.dt * coin.vx, left(g), right(g))
      coin.vy += 532 * a.dt
      coin.y = max(g.ceiling, coin.y + a.dt * coin.vy)
      if (coin.y > 241 || g.clock >= coin.until) s.coins.splice(i, 1)
    }
  },
  fire(g, p, f, a, s) {
    if (f.echo || !s.coins?.length) return
    const coin = s.coins[0]
    const seen = new Set()
    const chains = g.cargo?.coin ? 1 + min(3, g.cargo.coin) : 1
    let from = coin
    for (let i = 0; i < chains; i++) {
      const e = a.nearest(g, from, i ? 183 : 457, foe => ready(foe) && !seen.has(foe.uid))
      if (!e) break
      if (!i) {
        s.coins.shift()
        a.ray(g, p.x, p.y, coin.x, coin.y, light(p))
        a.ring(g, coin.x, coin.y, 12, honey)
      }
      seen.add(e.uid)
      a.ray(g, from.x, from.y, e.x, e.y, honey)
      // Delaying a bank until the coin clears the pilot earns a trick shot.
      const high = coin.y < p.y - 24
      a.damage(g, e, (i ? 32 : high ? 102 : 74) * coin.power, p, 'weapon')
      from = e
    }
  },
  draw(c, g, p, s) {
    if (!s.coins?.length) return
    const w = 1 + Math.round(abs(cos(g.clock * 12)) * 2)
    for (const v of s.coins) {
      if (v.y < p.y - 24) {
        rect(c, v.x - 6, v.y, 13, 1, cream)
        rect(c, v.x, v.y - 7, 1, 15, cream)
      }
      rect(c, v.x - w - 1, v.y - 5, w * 2 + 3, 11, dark)
      rect(c, v.x - w, v.y - 4, w * 2 + 1, 9, honey)
      rect(c, v.x, v.y - 3, 1, 7, brass)
      rect(c, v.x - w, v.y - 4, w, 1, cream)
    }
  },
}

function discharge(g, p, a, s, vent) {
  if (s.spin >= 2) {
    const n = s.spin * 2
    for (let i = 0; i < n; i++)
      spark(g, p, a, p, s.phase + i * PI * 2 / n, vent ? 20 : 16,
        { through: 1, banks: 1, source: vent ? 'vent' : 'spark' })
    a.ring(g, p.x, p.y, 22, hot)
  }
  s.spin = 0
}
const hotstreak = {
  id: 'hotstreak', name: 'Hot Streak', color: hot,
  desc: 'Hold to spin. Release a nova.',
  gene: 'boiler', cargo: 'drum', combo: ['Vent to ignite the nova', 'Add spokes every fourth shot'],
  fire(g, p, f, a, s) {
    if (f.echo) return
    s.spin = min(5, (s.spin || 0) + 1)
    s.phase ??= f.a
    s.autoUntil = f.auto ? g.clock + 0.29 : 0
    // A boosted cadence can put every drum beat between two regular pulses.
    const beat = g.cargo?.drum && p.shots % 4 === 3
    if (!beat && (s.spin < 2 || s.next > g.clock)) return
    s.next = g.clock + 0.14
    const n = beat ? 4 : 2
    for (let i = 0; i < n; i++)
      spark(g, p, a, p, s.phase + i * PI * 2 / n, beat ? 14 + g.cargo.drum * 2 : 12,
        { banks: 1, through: 1 })
  },
  jump(g, p, a, s) {
    if (s.spin && hasMutation(p, 'boiler') && p.graft?.heat === 0) discharge(g, p, a, s, true)
  },
  after(g, p, u, a, s) {
    if (!s.spin) return
    s.phase += a.dt * (3 + s.spin * 1.3)
    if (hasMutation(p, 'boiler') && p.graft?.lock) discharge(g, p, a, s, true)
    else if (!u.fire && g.clock >= s.autoUntil) discharge(g, p, a, s, false)
  },
  draw(c, g, p, s, load) {
    if (!s.spin) return
    for (const sign of [-1, 1]) {
      const r = sign * (15 + s.spin * 1.5)
      const x = p.x + r * cos(s.phase), y = p.y + r * sin(s.phase)
      if (load < 0.45)
        line(c, x, y, p.x + r * cos(s.phase - 0.27), p.y + r * sin(s.phase - 0.27), hot)
      rect(c, x - 2, y - 2, 5, 5, dark)
      rect(c, x - 1, y - 1, 3, 3, light(p))
      rect(c, x, y, 1, 1, cream)
    }
  },
}

export const twinPaths = {
  maul: [chainbreaker, stampede, skyforge],
  twin: [pincer, bankheist, hotstreak],
}
