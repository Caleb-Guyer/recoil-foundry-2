import { rect, line, disk, gold, mint, cream, dark, clamp } from './ink.js'

export const stockItems = {
  magnet: ['Lodestone', 'Pull loose scrap closer.'],
  coin: ['Lucky penny', 'Scrap fires bank shots.'],
  kite: ['Paper kite', 'Airtime launches gun kites.'],
  anchor: ['Keel', 'Land to smash nearby foes.'],
  needle: ['Hatpin', 'Hits leave ticking needles.'],
  spool: ['Red thread', 'Hits link two machines.'],
  drum: ['Bass drum', 'Every 4th shot pulses.'],
  clap: ['Handclaps', 'Every 2nd shot adds a fan.'],
  seed: ['Burr', 'Kills plant thorn turrets.'],
  bloom: ['Aster', 'Every 2nd kill fires petals.'],
  prism: ['Sun glass', 'Hits scatter glass shards.'],
  lens: ['Bullseye', 'Every 5th shot fires a ray.'],
}

export const stockPairs = [
  ['magnet', 'coin', 'Pocket orbit', 'Scrap orbits you and cuts foes.'],
  ['kite', 'anchor', 'Crash landing', 'Landing pulls kites through foes.'],
  ['needle', 'spool', 'Cross stitch', 'Thread cuts foes between the ends.'],
  ['drum', 'clap', 'Bass line', 'A blast rolls down your firing line.'],
  ['seed', 'bloom', 'Wild garden', 'Petals wake all your turrets.'],
  ['prism', 'lens', 'Sundog', 'The lance splits into three beams.'],
]

const { cos, sin, PI, hypot, min, max, abs } = Math
const rose = '#ff9cca',
  blue = '#83ddff',
  leaf = '#bfeb68',
  lilac = '#d7acff'
const purse = (d) => d.kind === 'coin' || d.kind === 'bag'
const target = (e) => !e.object && !e.shroud && e.warn <= 0 && e.hp > 0
const point = (o) => ({ x: o.x, y: o.y })
const offset = (o, a, r) => ({ x: o.x + cos(a) * r, y: o.y + sin(a) * r })

// State is per pilot, including proc timing. Never retain live objects in
// the checkpoint: stitches refer to machine IDs, shots keep their origin.
export function setupStock(g) {
  g.stock = []
}
function rack(g, p) {
  return ((g.stock ??= [])[p.id] ??= {
    air: 0,
    turn: 0,
    kills: 0,
    clocks: [],
    kites: [],
    beds: [],
    orbit: [],
    pins: [],
    links: [],
    lastLand: -1,
    nextGlass: 0,
    nextPin: 0,
    nextLink: 0,
    nextKite: 0,
  })
}
function push(list, o, limit) {
  if (list.length >= limit) list.shift()
  list.push(o)
}
function area(g, p, o, r, d, col, a) {
  a.ring(g, o.x, o.y, r, col)
  for (const e of g.foes) {
    if (target(e) && a.inside(g, e) && a.dist(e, o) < e.r + r) a.damage(g, e, d, p, 'pulse')
  }
}
function beam(g, p, from, to, d, col, a, exclude = []) {
  a.ray(g, from.x, from.y, to.x, to.y, col)
  const dx = to.x - from.x,
    dy = to.y - from.y,
    length = dx * dx + dy * dy || 1
  for (const e of g.foes) {
    if (!target(e) || !a.inside(g, e) || exclude.includes(e.uid)) continue
    const q = clamp(((e.x - from.x) * dx + (e.y - from.y) * dy) / length, 0, 1)
    if (hypot(e.x - from.x - q * dx, e.y - from.y - q * dy) < e.r + 3) a.damage(g, e, d, p, 'beam')
  }
}
function fan(g, p, o, angle, n, spread, d, a, props = {}) {
  for (let i = 0; i < n; i++) {
    const dir = angle + (i - (n - 1) / 2) * spread
    // Use the ordinary secondary shot cap. No main flag means no new
    // volley hooks, even when a shot doubles back through the same crowd.
    a.round(g, p, o.x, o.y, dir, 408, d, 'spark', { life: 1.14, ...props })
  }
}

function collect(g, p, d, a) {
  const m = g.cargo
  if (!m?.coin || !purse(d)) return
  const e = a.nearest(g, p, 360, target)
  fan(g, p, p, e ? a.angle(p, e) : p.angle, m.coin + 1, 0.44, 17, a, { banks: 2 })
  if (!m.magnet) return
  const r = rack(g, p)
  push(r.orbit, { life: 2.6, angle: r.orbit.length * 2.4, seen: [] }, min(6, 2 + m.coin))
}

function flight(g, p, m, s, a) {
  s.air = p.ground ? 0 : s.air + a.dt
  if (!m.kite || !s.air) return
  if (s.air > 0.24 && s.kites.length < m.kite && g.clock >= s.nextKite) {
    s.nextKite = g.clock + 0.19
    s.kites.push({ x: p.x, y: p.y, ready: g.clock })
  }
  for (const [i, k] of s.kites.entries()) {
    k.x += 0.12 * (p.x + (i % 2 ? 1 : -1) * (35 + 13 * i) - k.x)
    k.y += 0.12 * (max(g.ceiling + 5, p.y - 30 + 9 * sin(g.clock * 6 + i)) - k.y)
    if (k.ready > g.clock) continue
    const enemy = a.nearest(g, k, 260, target)
    if (!enemy) continue
    k.ready = g.clock + 0.65
    fan(g, p, k, a.angle(k, enemy), 1, 0, 14, a)
  }
}
function land(g, p, vy, a) {
  const m = g.cargo
  if (!m?.anchor && !m?.kite) return
  const s = rack(g, p)
  if (m.anchor && s.air > 0.16 && g.clock >= s.lastLand + 0.44) {
    s.lastLand = g.clock
    area(g, p, p, 31 + 14 * m.anchor, 22 + 10 * m.anchor, blue, a)
    for (const k of s.kites) beam(g, p, k, p, 22, blue, a)
  }
  s.air = 0
  s.kites = []
}

function fire(g, p, info, a) {
  const m = g.cargo
  if (info.echo || !(m?.drum || m?.clap || m?.lens)) return
  const s = rack(g, p)
  const turn = ++s.turn
  if (m.clap && turn % 2 === 0) {
    push(s.clocks, { ...point(p), angle: info.a, at: g.clock + 0.14, fan: true }, 8)
  }
  if (m.drum && turn % 4 === 0) {
    area(g, p, p, 50 + 18 * m.drum, 26 + 7 * m.drum, lilac, a)
    if (m.clap) {
      for (let i = 1; i <= 3; i++) {
        push(s.clocks, { ...offset(p, info.a, i * 68), at: g.clock + i * 0.11 }, 8)
      }
    }
  }
  if (m.lens && turn % 5 === 0) {
    const strength = 23 + m.lens * 9
    beam(g, p, p, offset(p, info.a, 450), strength, cream, a)
    if (m.prism)
      for (const side of [-1, 1]) {
        beam(
          g,
          p,
          p,
          offset(p, info.a + side * 0.26, 326),
          strength * 0.51,
          side > 0 ? blue : rose,
          a,
        )
      }
  }
}
function hit(g, b, e, a) {
  const m = g.cargo
  if (!(m?.prism || m?.needle || m?.spool) || b.extra || !b.volley || b.volley.stock || e.object)
    return
  // Buckshot, ricochets and mirrored shots share a single activation.
  b.volley.stock = true
  const p = b.p,
    s = rack(g, p),
    t = g.clock
  if (m.prism && t >= s.nextGlass) {
    s.nextGlass = t + 0.47
    const dir = Math.atan2(b.vy, b.vx)
    for (let i = 0; i < m.prism + 2; i++) {
      a.round(g, p, b.x, b.y, dir + (i - (m.prism + 1) / 2) * 0.42, 394, 14, 'spark', {
        hits: [e.uid],
        through: 1,
        life: 0.81,
      })
    }
  }
  if (!target(e)) return
  if (m.needle && t >= s.nextPin) {
    s.nextPin = t + 0.28
    push(s.pins, { uid: e.uid, at: t + 0.16, charges: m.needle }, 6)
  }
  if (m.spool && t >= s.nextLink) {
    const other = a.nearest(g, e, 105 + 35 * m.spool, (q) => q !== e && target(q))
    if (!other) return
    s.nextLink = t + 0.34
    push(s.links, { a: e.uid, b: other.uid, at: t + 0.14 }, 3)
  }
}

function kill(g, p, e, src, a) {
  const m = g.cargo
  if (e.boss || e.object || !(m?.seed || m?.bloom)) return
  const s = rack(g, p)
  if (m.seed) push(s.beds, { ...point(e), end: g.clock + 2.65, ready: g.clock + 0.13 }, 1 + m.seed)
  if (m.bloom && ++s.kills % 2 === 0) {
    fan(g, p, e, -PI / 2, m.bloom + 2, 0.8, 13, a, { smart: true })
    for (const flower of s.beds) {
      flower.ready = g.clock
      flower.end = g.clock + 2.65
    }
  }
}

export const stockHooks = { collect, fire, hit, land, kill }

function find(g, id) {
  return g.foes.find((e) => e.uid === id && target(e))
}
function stitch(g, p, m, s, a) {
  for (const pin of s.pins) {
    if (pin.at > g.clock) continue
    const e = find(g, pin.uid)
    if (e && a.inside(g, e)) {
      a.damage(g, e, 12, p, 'pin')
      a.ray(g, e.x - 10, e.y - 10, e.x + 10, e.y + 10, rose)
    }
    pin.charges--
    pin.at += 0.11
  }
  if (s.pins.length) s.pins = s.pins.filter((z) => z.charges > 0)
  for (const link of s.links) {
    if (link.at > g.clock) continue
    const start = find(g, link.a),
      end = find(g, link.b)
    if (!start || !end || !a.inside(g, start) || !a.inside(g, end)) continue
    if (m.needle) beam(g, p, start, end, 32, rose, a, [start.uid, end.uid])
    else a.ray(g, start.x, start.y, end.x, end.y, rose)
    for (const e of [start, end]) a.damage(g, e, 8 + m.spool * 5, p, 'stitch')
  }
  if (s.links.length) s.links = s.links.filter((z) => z.at > g.clock)
}
function pickupPull(g, m, a) {
  // A contested coin follows the closest living pilot once per frame.
  for (const d of g.drops) {
    if (!purse(d) || d.x > g.right || d.x < g.left) continue
    let dist = 60 + 31 * m.magnet,
      owner
    for (const p of g.players) {
      if (!p.hp) continue
      const need = a.dist(d, p)
      if (need < dist) {
        owner = p
        dist = need
      }
    }
    if (owner) {
      d.x += (owner.x - d.x) * 0.12
      d.y += (owner.y - d.y) * 0.12
    }
  }
}
export function tickStock(g, a) {
  const m = g.cargo
  if (!m) return
  if (m.magnet) pickupPull(g, m, a)
  for (const p of g.players) {
    if (!p.hp) continue
    if (m.kite || m.anchor) flight(g, p, m, rack(g, p), a)
    const s = g.stock?.[p.id]
    if (!s) continue
    if (s.pins.length || s.links.length) stitch(g, p, m, s, a)
    for (const z of s.clocks) {
      if (z.at > g.clock) continue
      if (z.fan) fan(g, p, z, z.angle, m.clap + 1, 0.27, 11, a)
      else area(g, p, z, 40, 21, lilac, a)
    }
    if (s.clocks.length) s.clocks = s.clocks.filter((z) => z.at > g.clock)
    for (const d of s.orbit) {
      d.angle += a.dt * 7
      d.life -= a.dt
      const o = offset(p, d.angle, 35)
      for (const e of g.foes) {
        if (!target(e) || !a.inside(g, e) || d.seen.includes(e.uid) || a.dist(e, o) > e.r + 4)
          continue
        d.seen.push(e.uid)
        a.damage(g, e, 29, p, 'coin')
      }
    }
    if (s.orbit.length) s.orbit = s.orbit.filter((z) => z.life > 0)
    if (s.beds.length) s.beds = s.beds.filter((b) => b.end > g.clock && b.x > g.cam - 8)
    for (const b of s.beds) {
      if (b.ready > g.clock) continue
      const e = a.nearest(g, b, 256, target)
      if (!e) continue
      fan(g, p, b, a.angle(b, e), 1, 0, 16, a)
      b.ready = g.clock + 0.67
    }
  }
}

export function drawStock(c, g) {
  if (!g.stock?.length) return
  for (const p of g.players) {
    const s = g.stock[p.id]
    if (!p.hp || !s) continue
    for (const d of s.orbit) {
      const o = offset(p, d.angle, 35)
      disk(c, o.x, o.y, 4, dark)
      disk(c, o.x, o.y, 3, gold)
      rect(c, o.x - 1, o.y - 2, 2, 4, cream)
    }
    for (const { x, y } of s.kites) {
      for (let i = -5; i <= 5; i++) {
        const w = 4 - Math.floor(abs(i) * 0.8)
        rect(c, x - w - 1, y + i, w * 2 + 3, 1, dark)
        rect(c, x - w, y + i, w * 2 + 1, 1, i < 0 ? cream : blue)
      }
      rect(c, x, y - 4, 1, 8, mint)
      rect(c, x - 2, y + 6, 3, 2, blue)
    }
    for (const b of s.beds) {
      const { x, y } = b
      rect(c, x - 1, y - 4, 3, 7, dark)
      rect(c, x - 5, y, 4, 2, leaf)
      rect(c, x + 1, y - 1, 4, 2, leaf)
      disk(c, x, y - 5, 4, dark)
      disk(c, x, y - 5, 3, b.ready > g.clock + 0.44 ? cream : leaf)
      rect(c, x - 1, y - 7, 2, 4, '#297858')
    }
    for (const link of s.links) {
      const u = find(g, link.a),
        v = find(g, link.b)
      if (u && v) line(c, u.x, u.y, v.x, v.y, rose)
    }
  }
}
