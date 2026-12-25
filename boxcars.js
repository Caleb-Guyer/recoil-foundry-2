import { rect, roundSprite as disk, line, mint, cream, gold, dark } from './ink.js'

export const boxItems = {
  wick: ['Hot wick', 'Hits leave burning cinders.'],
  ice: ['Ice pick', 'Shot three chills a target.'],
  wasp: ['Yellowjack', 'Fire to launch hunters.'],
  hive: ['Wax cells', 'Kills raise a gun nest.'],
  shell: ['Carapace', 'Swat a bullet on landing.'],
  mirror: ['Hand mirror', 'Grazes fire a return shot.'],
  comet: ['Skyfall', 'Aerial shots drop meteors.'],
  planet: ['Saturn', 'Moons orbit and hit foes.'],
  claw: ['Razor spur', 'Kicks slash a wide arc.'],
  fang: ['Wolf tooth', 'Hit a foe twice to bite.'],
  ghost: ['Stowaway', 'Jump to leave a gunner.'],
  lantern: ['Lamplight', 'Shots plant a pulsing lamp.'],
}
export const boxPairs = [
  ['wick', 'ice', 'Flash boil', 'Icy embers burst into hot shards.'],
  ['wasp', 'hive', 'Brood flight', 'Nests hatch more hunters.'],
  ['shell', 'mirror', 'Backspin', 'A swat reflects a sweeping fan.'],
  ['comet', 'planet', 'Eclipse', 'Each moon calls an extra meteor.'],
  ['claw', 'fang', 'Blood moon', 'Bitten foes echo your kick slash.'],
  ['ghost', 'lantern', 'Wake', 'Your ghost fires from the lamp too.'],
]
const { cos, sin, PI, max } = Math
const orange = '#ff9c5d',
  violet = '#ecafff',
  blue = '#72cafa'
const eligible = (e) => e.hp > 0 && !e.object && !e.shroud && e.warn <= 0
const point = (o) => ({ x: o.x, y: o.y })
function kit(g, p) {
  return ((g.boxcars ??= [])[p.id] ??= {
    marks: [],
    moons: [],
    meteors: [],
    slits: [],
    shots: 0,
    sting: 0,
    swat: 0,
    mirror: 0,
    star: 0,
    spook: 0,
    light: 0,
    comb: 0,
  })
}

function sparks(g, p, o, count, angle, sweep, damage, color, a) {
  for (let i = 0; i < count; i++) {
    const alpha = angle + (i - (count - 1) / 2) * sweep
    a.round(g, p, o.x, o.y, alpha, 388, damage, 'spark', {
      source: 'cargo',
      life: 1.18,
      smart: true,
      tint: color,
    })
  }
}
function cut(g, p, o, s, range, dmg, a) {
  if (s.slits.length < 8) s.slits.push({ ...point(o), t: 0.17, range, dir: p.face })
  for (const e of g.foes) {
    if (eligible(e) && a.inside(g, e) && a.dist(o, e) < range + e.r) a.damage(g, e, dmg, p, 'slash')
  }
}

export const boxHooks = {
  kill(g, p, e, src, a) {
    if (!g.cargo?.hive || e.object || e.boss) return
    const s = kit(g, p)
    if (g.clock < s.comb) return
    s.comb = g.clock + 2
    s.nest = { ...point(e), shots: 2 + g.cargo.hive, next: 0.13 }
  },
  jump(g, p, a) {
    if (!g.cargo?.ghost) return
    const s = kit(g, p)
    if (g.clock < s.spook) return
    s.spook = g.clock + 1.3
    s.ghost = { x: p.x, y: p.y - 10, shots: 1 + g.cargo.ghost, next: 0.1 }
  },
  land(g, p, vy, a) {
    const m = g.cargo
    if (!m?.shell || vy < 75 || g.show || g.brake || g.finale) return
    const s = kit(g, p)
    if (g.clock < s.swat) return
    const radius = 48 + m.shell * 13
    const b = g.enemy.find(
      (b) => !b.remove && !b.reply && !b.piercing && !b.heavy && a.dist(b, p) < radius,
    )
    if (!b) return
    b.remove = true
    s.swat = g.clock + 1.48 - m.shell * 0.16
    a.ring(g, p.x, p.y, radius, mint)
    if (m.mirror) sparks(g, p, p, 3 + m.mirror, p.angle, 0.48, 14, mint, a)
  },
  kick(g, p, a) {
    const m = g.cargo
    if (!m?.claw) return
    const s = kit(g, p)
    const bitten = s.marks
      .filter((q) => q.bite > g.clock)
      .map((q) => g.foes.find((e) => e.uid === q.uid && eligible(e) && a.inside(g, e)))
    cut(g, p, p, s, 46 + 10 * m.claw, 24 + 10 * m.claw, a)
    if (m.fang) for (const e of bitten) if (e) cut(g, p, e, s, 50, 16 + 6 * m.fang, a)
  },
  fire(g, p, info, a) {
    const m = g.cargo
    if (!m || info.echo || !(m.wasp || m.comet || m.ice)) return
    const s = kit(g, p)
    s.shots++
    if (m.wasp && g.clock >= s.sting) {
      s.sting = g.clock + 1.17 - 0.095 * m.wasp
      sparks(g, p, p, m.wasp, info.a, 0.46, 16, gold, a)
    }
    if (m.comet && !p.ground && g.clock >= s.star) {
      const target = a.nearest(g, p, 360, eligible)
      if (!target) return
      s.star = g.clock + 1.35 - 0.1 * m.comet
      const targets = g.foes.filter((e) => eligible(e) && e !== target && a.inside(g, e))
      for (let i = 0; i <= (m.planet || 0); i++) {
        const dest = i === 0 ? target : targets[i - 1] || target
        const x = dest.x + (i && !targets[i - 1] ? (i % 2 ? 1 : -1) * i * 7 : 0)
        s.meteors.push({ x, y: dest.y, t: -i * 0.085, main: !i })
      }
    }
  },
  shot(g, p, b) {
    if (g.cargo?.ice && b.volley && b.main && !b.extra && kit(g, p).shots % 3 === 0) b.cold = true
  },
  hit(g, b, e, a) {
    const m = g.cargo
    if (!m || e.object || b.extra || !b.volley || !(m.wick || m.ice || m.lantern || m.fang)) return
    // A volley carries its own target set, even when pellets arrive late.
    const struck = (b.volley.branded ??= [])
    if (struck.includes(e.uid)) return
    struck.push(e.uid)
    const p = b.p,
      s = kit(g, p)
    if (m.lantern && g.clock >= s.light) {
      s.light = g.clock + 2.6
      s.lamp = { ...point(e), shots: 2 + m.lantern, next: 0.1 }
    }
    if (e.hp <= 0 || !(m.wick || m.ice || m.fang)) return
    let q = s.marks.find((v) => v.uid === e.uid)
    if (!q) {
      if (s.marks.length >= 12) s.marks.shift()
      q = { uid: e.uid, fire: 0, next: g.clock + 0.25, hits: 0, bite: 0, boil: 0 }
      s.marks.push(q)
    }
    q.expires = g.clock + 1.5
    if (m.wick) q.fire = g.clock + 1.03
    if (m.ice && b.cold) e.ice = max(e.ice, 0.34 + 0.115 * m.ice)
    if (m.wick && m.ice && e.ice > 0 && g.clock >= q.boil) {
      q.boil = g.clock + 1.2
      a.ring(g, e.x, e.y, 25, blue)
      sparks(g, p, e, 3 + m.wick, Math.atan2(b.vy, b.vx), 1.3, 10 + m.ice, orange, a)
    }
    if (m.fang && ++q.hits % 2 === 0) {
      q.bite = g.clock + 1.15
      a.burst(g, e.x, e.y, violet, 4)
      a.damage(g, e, 7 + 5 * m.fang, p, 'bite')
    }
  },
}

function volley(g, p, o, n, dmg, a) {
  const e = a.nearest(g, o, 325, eligible)
  if (!e) return
  const ang = a.angle(o, e)
  for (let i = 0; i < n; i++)
    a.round(g, p, o.x, o.y, ang + (i - (n - 1) * 0.5) * 0.14, 425, dmg, 'spark', {
      source: 'specter',
      tint: violet,
      life: 1.08,
      through: 1,
    })
}
function pulse(g, p, s, key, interval, a) {
  const o = s[key]
  if (!o) return
  if (o.x < g.cam - 46) {
    s[key] = null
    return
  }
  o.next -= a.dt
  if (o.next > 0) return
  const m = g.cargo
  o.next = interval
  if (key === 'nest') {
    volley(g, p, o, 1, 16 + m.hive * 3, a)
    if (m.wasp) sparks(g, p, o, 1, -PI / 2, 0, 12 + m.wasp * 3, gold, a)
  } else if (key === 'ghost') {
    volley(g, p, o, 1, 18, a)
    if (m.lantern && s.lamp) volley(g, p, s.lamp, 2, 12, a)
  } else {
    const range = 44 + 6 * m.lantern
    a.ring(g, o.x, o.y, range, gold)
    for (const e of g.foes)
      if (eligible(e) && a.inside(g, e) && a.dist(o, e) < range + e.r) a.damage(g, e, 12, p, 'lamp')
  }
  if (--o.shots === 0) s[key] = null
}

export function tickBoxes(g, a) {
  const m = g.cargo
  if (!m) return
  for (const p of g.players) {
    if (!p.hp) continue
    if (!g.boxcars?.[p.id] && !(m.planet || m.mirror)) continue
    const s = kit(g, p)
    if (m.mirror && g.clock >= s.mirror && !g.show && !g.finale) {
      const incoming = g.enemy.find((b) => {
        if (b.remove || b.reply || b.reflected || b.piercing || b.heavy) return false
        const d = a.dist(p, b)
        return d > b.r + 8 && d < 29 && (b.x - p.x) * b.vx + (b.y - p.y) * b.vy > 0
      })
      if (incoming) {
        incoming.reflected = true
        s.mirror = g.clock + 0.65
        sparks(g, p, p, m.mirror, Math.atan2(-incoming.vy, -incoming.vx), 0.28, 20, mint, a)
      }
    }
    if (m.planet)
      for (let i = 0; i < m.planet; i++) {
        const o = (s.moons[i] ??= { next: 0 }),
          angle = g.clock * 4 + (2 * PI * i) / m.planet
        o.x = p.x + cos(angle) * 44
        o.y = p.y + sin(angle) * 32
        if (g.clock < o.next) continue
        const e = a.nearest(g, o, 6, eligible)
        if (!e) continue
        a.damage(g, e, 18, p, 'moon')
        o.next = g.clock + 0.42
      }
    for (const q of s.marks) {
      if (q.fire <= g.clock || g.clock < q.next) continue
      const e = g.foes.find((e) => e.uid === q.uid && eligible(e) && a.inside(g, e))
      q.next += 0.25
      if (e) a.damage(g, e, 3 + 2 * m.wick, p, 'burn')
    }
    s.marks = s.marks.filter((q) => q.expires > g.clock)
    for (const z of s.meteors) {
      z.t += a.dt
      if (z.t < 0.34) continue
      const radius = z.main ? 29 + 7 * m.comet : 27
      a.ring(g, z.x, z.y, radius, orange)
      for (const e of g.foes)
        if (eligible(e) && a.inside(g, e) && a.dist(z, e) < radius + e.r)
          a.damage(g, e, z.main ? 25 + 11 * m.comet : 12, p, 'star')
    }
    s.meteors = s.meteors.filter((q) => q.t < 0.34)
    s.slits = s.slits.filter((q) => (q.t -= a.dt) > 0)
    pulse(g, p, s, 'nest', 0.31, a)
    pulse(g, p, s, 'ghost', 0.215, a)
    pulse(g, p, s, 'lamp', 0.41, a)
  }
}

export function drawBoxes(c, g) {
  if (!g.boxcars?.length) return
  for (const p of g.players) {
    const s = g.boxcars[p.id]
    if (!s || !p.hp) continue
    for (const q of s.slits) {
      for (let i = 0; i < 3; i++)
        for (let j = -4; j < 4; j++) {
          const a = (j + 0.5) * 0.24
          const r = q.range * (1 - q.t * 1.8) - i * 4
          line(
            c,
            q.x + cos(a) * q.dir * r,
            q.y + sin(a) * r,
            q.x + cos(a + 0.24) * q.dir * r,
            q.y + sin(a + 0.24) * r,
            i === 0 ? cream : violet,
          )
        }
    }
    for (const z of s.meteors) {
      if (z.t < 0) continue
      const y = z.y - (1 - z.t / 0.34) * 145
      line(c, z.x, y, z.x, y - 28, orange, z.main ? 3 : 1)
      disk(c, z.x, y, z.main ? 4 : 2, cream)
    }
    for (const o of s.moons) {
      disk(c, o.x, o.y, 4, dark)
      disk(c, o.x, o.y, 3, blue)
      line(c, o.x - 5, o.y + 2, o.x + 5, o.y - 2, cream)
    }
    const n = s.nest,
      l = s.lamp,
      h = s.ghost
    if (n) {
      for (const [dx, dy] of [
        [-4, 0],
        [4, 0],
        [0, 4],
      ]) {
        disk(c, n.x + dx, n.y + dy, 4, dark)
        disk(c, n.x + dx, n.y + dy, 3, gold)
        disk(c, n.x + dx, n.y + dy, 1, '#af4850')
      }
    }
    if (l) {
      rect(c, l.x - 6, l.y - 18, 12, 12, dark)
      rect(c, l.x - 4, l.y - 16, 8, 7, gold)
      rect(c, l.x - 2, l.y - 15, 4, 5, cream)
      rect(c, l.x - 3, l.y - 21, 6, 3, gold)
    }
    if (h) {
      const y = h.y + sin(g.clock * 14) * 2
      disk(c, h.x, y, 7, dark)
      disk(c, h.x, y, 5, violet)
      rect(c, h.x - 5, y, 11, 6, violet)
      for (let i = -1; i <= 1; i++) rect(c, h.x - 5 + 4 * (i + 1), y + 5, 3, 3, violet)
      rect(c, h.x - 3, y - 2, 7, 3, dark)
      rect(c, h.x - 2, y - 2, 4, 1, mint)
    }
  }
}
