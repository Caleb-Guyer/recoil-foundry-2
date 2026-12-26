import { hasMutation, reflection, pullMachine, canTrapShots, trappableShot } from './mutations.js'
import { cream, disk, line, rect } from './ink.js'

const { abs, min, max, sin, cos, hypot, PI, round } = Math
const clear = e => e.hp > 0 && !e.shroud && !(e.warn > 0) && !e.vault
const at = (g, o, a, reach, test = clear) => a.nearest(g, o, reach, test)
const point = p => ({ x: p.x, y: p.y })
const hot = '#ff8347', cold = '#77ebff', violet = '#bc91ff', brass = '#ffdf69'
function store(s, key, value, cap) {
  const list = s[key] ??= []
  if (list.length >= cap) list.shift()
  list.push(value)
}
function burst(g, p, a, o, angle, n, d, params) {
  for (let i = 0; i < n; i++)
    a.pathRound(g, p, o.x, o.y, angle + i * PI * 2 / n, 320, d, 'spark', { life: 0.48, ...params })
}
function scorch(e, p, seconds) {
  e.burn = max(e.burn || 0, seconds)
  e.litBy = p
}

// Letting the hammer rest paints successive targets. A boss can take
// several marks, but the extra marks on one body have diminishing returns.
const quickdraw = {
  id: 'quickdraw', name: 'Quickdraw', color: brass,
  desc: 'Rest to mark. Fire to hit all.',
  gene: 'echo', cargo: 'prism', combo: ['A second shot through each mark', 'Marks burst into ricochets'],
  tick(g, p, u, a, s) {
    const marks = s.marks ??= []
    for (let i = marks.length - 1; i >= 0; i--)
      if (!g.foes.some(e => e.uid === marks[i] && clear(e) && a.inside(g, e))) marks.splice(i, 1)
    // A held trigger earns an occasional single lock. Letting go paints
    // the whole group well before the next automatic lock.
    if ((u.fire && (marks.length || g.clock < (s.auto ?? 0))) ||
        marks.length >= 4 || g.clock < (s.next || 0)) return
    const e = at(g, p, a, 438, e => clear(e) && !marks.includes(e.uid)) || at(g, p, a, 438)
    if (e) {
      marks.push(e.uid)
      s.next = g.clock + 0.18
    }
  },
  fire(g, p, f, a, s) {
    if (f.auto || f.echo) return
    s.next = g.clock + 0.16
    if (!s.marks?.length) return
    s.auto = g.clock + 0.82
    const seen = new Set()
    let origin = p
    for (const uid of s.marks) {
      const e = g.foes.find(v => v.uid === uid && clear(v))
      if (!e) continue
      if (!seen.has(uid)) {
        a.ray(g, origin.x, origin.y, e.x, e.y, brass)
        a.ring(g, e.x, e.y, 13, cream)
        const n = g.cargo?.prism
        if (n) burst(g, p, a, e, f.a, 2 + n, 9, { banks: 1, hits: [uid] })
        if (hasMutation(p, 'echo')) {
          const twin = reflection(g, p)
          a.pathRound(g, p, twin.x, twin.y, a.angle(twin, e), 820, 17, 'rail', { through: 3 })
        }
        origin = e
      }
      const power = s.marks.length === 1 ? 1.14 : seen.has(uid) ? 1.27 : 1.65
      a.damage(g, e, f.d * power, p, 'quickdraw')
      seen.add(uid)
    }
    s.marks.length = 0
  },
  draw(c, g, p, s, load) {
    if (!s.marks?.length) return
    c.globalAlpha *= 0.96 - load * 0.36
    for (const e of g.foes) {
      if (!s.marks.includes(e.uid) || !clear(e)) continue
      const x = round(e.x), y = round(e.y), d = min(14, e.r + 3)
      for (const sign of [-1, 1]) {
        rect(c, x + sign * d - 1, y, 3, 1, brass)
        rect(c, x, y + sign * d - 1, 1, 3, brass)
      }
      const n = s.marks.filter(id => id === e.uid).length
      for (let i = 0; i < n; i++) rect(c, x - n * 2 + 4 * i, y - d - 3, 3, 1, cream)
    }
  },
}

// Two independent clocks. Faster firing never removes a recoil jump.
// Acceleration winds the auxiliary barrel, which coasts down on stopping.
const redshift = {
  id: 'redshift', name: 'Redshift', color: hot,
  desc: 'Move fast to spin up a minigun.',
  gene: 'boiler', cargo: 'wheel', combo: ['Heat spins the rotor faster', 'Spit saws at high speed'],
  tick(g, p, u, a, s) {
    const heat = hasMutation(p, 'boiler') ? p.graft?.heat || 0 : 0
    const speed = hypot(p.vx, p.vy) + heat * 300
    s.spin = a.clamp((s.spin || 0) + a.dt * (speed > 138 ? 1.86 : -1.08), 0, 1)
    if (speed > 332) s.spin = 1
  },
  fire(g, p, f, a, s) {
    const spin = s.spin || 0
    f.cd /= 1 + spin * 0.85
    f.v *= 1 + spin * 0.22
    // Keep full launch impulse. Pull the second and later rounds into
    // shorter steps so a sustained upward burst remains steerable.
    if (!f.echo && g.clock < s.coast && (p.ground || sin(f.a) < 0.8))
      f.k /= 1 + spin * 0.85
    if (f.echo || f.auto) return
    s.coast = g.clock + 0.17
    if (spin < 0.6) return
    s.step = (s.step || 0) + 1
    const teeth = g.cargo?.wheel || 0
    if (teeth && s.step % 4 === 0)
      a.pathRound(g, p, p.x, p.y, f.a, 418, 16 + 4 * teeth, 'saw', { r: 5, boomer: true, through: 3 })
  },
  shot(g, p, b, a, s) {
    if (s.spin >= 0.8 && !b.extra && !b.side) {
      b.through++
      b.tint = hot
    }
  },
  draw(c, g, p, s) {
    if (!(s.spin > 0.08)) return
    const x = p.x + 12 * cos(p.angle), y = p.y + 12 * sin(p.angle)
    for (let i = 0; i < 3; i++) {
      const d = (i - g.clock * 6 + 30) * PI * 2 / 3
      rect(c, x + 5 * cos(d), y + 5 * sin(d), 2, 2, s.spin >= 0.8 ? cream : hot)
    }
  },
}

const relay = {
  id: 'relay', name: 'Relay', color: cold,
  desc: 'Jump plants a gun. Kick moves it.',
  gene: 'wraith', cargo: 'lantern', combo: ['Keep two turrets in play', 'Old turrets explode when moved'],
  jump(g, p, a, s) {
    store(s, 'guns', { ...point(p), life: 4.5, facing: p.angle }, hasMutation(p, 'wraith') ? 2 : 1)
  },
  fire(g, p, f, a, s) {
    if (f.echo || !s.guns?.length) return
    const target = at(g, p, a, 444)
    for (const o of s.guns) {
      o.facing = target ? a.angle(o, target) : f.a
      const power = s.guns.length > 1 ? 0.36 : 0.47
      a.pathRound(g, p, o.x, o.y, o.facing, 650, min(30, f.d * power), 'rivet', { through: 1, tint: cold })
    }
  },
  kick(g, p, e, a, s) {
    // The turret moves to the kick. Its old location fires the relay
    // packet. Never teleport a player onto a platform or through a gate.
    if (!s.guns?.length) return
    for (const o of s.guns) {
      a.ray(g, o.x, o.y, p.x, p.y, cold)
      burst(g, p, a, o, p.angle, 7, 16, { smart: true })
      const n = g.cargo?.lantern
      if (n) a.explosion(g, p, o.x, o.y, 57 + n * 6, 37 + 6 * n)
      o.x = p.x
      o.y = p.y
      o.life = 4.5
    }
  },
  tick(g, p, u, a, s) {
    if (!s.guns) return
    for (let i = s.guns.length - 1; i >= 0; i--)
      if ((s.guns[i].life -= a.dt) <= 0 || !a.inside(g, s.guns[i])) s.guns.splice(i, 1)
  },
  draw(c, g, p, s, load) {
    if (!s.guns) return
    c.globalAlpha *= 0.85 - load * 0.43
    for (const o of s.guns) {
      const y = o.y + sin(g.clock * 7) * 1.5
      disk(c, o.x, y, 6, '#141933')
      line(c, o.x, y, o.x + 9 * cos(o.facing), y + 9 * sin(o.facing), cold, 3)
      rect(c, o.x - 4, y - 3, 7, 6, p.id ? '#ffab4a' : cold)
      rect(c, o.x - 3, y - 2, 4, 3, '#363661')
    }
  },
}

const nova = {
  id: 'supernova', name: 'Supernova', color: violet,
  desc: 'Pellets implode into a vortex.',
  gene: 'heart', cargo: 'planet', combo: ['Trap shots and fire them back', 'Vortices fling homing moons'],
  fire(g, p, f, a, s) {
    if (f.echo) return
    // The first pellet impact plants the center. A miss produces a
    // short-range implosion along the line of fire instead.
    const distance = 112
    const o = {
      x: a.clamp(p.x + cos(f.a) * distance, g.left, g.right),
      y: a.clamp(p.y + sin(f.a) * distance, g.ceiling, 237),
      age: 0, id: p.shots, hits: 0, caught: 0, angle: f.a,
    }
    // A trigger at maximum fire rate should hasten the oldest blast,
    // never evict an entire volley just before it detonates.
    if (s.wells?.length >= 3) s.wells[0].age = 0.44
    store(s, 'wells', o, 4)
    f.spread *= 0.82
  },
  shot(g, p, b) {
    if (!b.extra && !b.side) b.gravitySeed = p.shots
  },
  hit(g, p, b, e, a, s) {
    if (b.gravitySeed == null) return
    const o = s.wells?.find(v => v.id === b.gravitySeed)
    if (!o || o.age > 0.29) return
    if (!o.hits) Object.assign(o, point(b))
    o.hits = min(5, o.hits + 1)
  },
  tick(g, p, u, a, s) {
    if (!s.wells) return
    const heart = hasMutation(p, 'heart')
    for (let i = s.wells.length - 1; i >= 0; i--) {
      const o = s.wells[i]
      o.age += a.dt
      if (!o.hits && o.age < 0.18) continue
      for (const e of g.foes) {
        if (!clear(e) || !a.inside(g, e)) continue
        const d = a.dist(e, o)
        if (d > 86 || d < 3) continue
        const k = min(1, (heart ? 232 : 139) * a.dt / d)
        pullMachine(g, e, o, k, a)
      }
      if (heart && o.caught < 3 && canTrapShots(g)) {
        const shot = g.enemy.find(v => trappableShot(v) && a.dist(v, o) < 27)
        if (shot) {
          shot.remove = true
          o.caught++
        }
      }
      if (o.age < 0.44) continue
      const moons = g.cargo?.planet || 0
      a.ring(g, o.x, o.y, 47, violet)
      for (const e of g.foes)
        if (clear(e) && a.inside(g, e) && a.dist(e, o) < 51 + e.r) {
          const center = a.dist(e, o) < 22 + e.r
          a.damage(g, e, (13 + o.hits * 2) * (center ? 1 : 0.65), p, 'nova')
        }
      if (moons || o.caught)
        burst(g, p, a, o, o.angle, moons + o.caught, 14, { smart: true, r: 4, through: 1, tint: violet })
      s.wells.splice(i, 1)
    }
  },
  draw(c, g, p, s, load) {
    if (!s.wells) return
    c.globalAlpha *= 0.94 - load * 0.46
    for (const o of s.wells) {
      if (!o.hits && o.age < 0.18) continue
      const size = 5 + round(4 * sin(7 * o.age))
      disk(c, o.x, o.y, size, '#21123a')
      for (let i = 0; i < 2; i++) {
        const angle = g.clock * 13 + i * PI
        const x = cos(angle) * (size + 2), y = sin(angle) * (size + 2) * 0.5
        line(c, o.x - x, o.y - y, o.x + x, o.y + y, i ? violet : cream, 2)
        disk(c, o.x + x, o.y + y, 2, cream)
      }
      disk(c, o.x, o.y, size - 2, '#110e20')
    }
  },
}

const breath = {
  id: 'dragon', name: "Dragon's Breath", color: '#ff6638',
  desc: 'Hold fire to sweep a flame jet.',
  gene: 'boiler', cargo: 'wick', combo: ['Venting fires a ring of sparks', 'Flames jump between targets'],
  fire(g, p, f, a, s) {
    if (f.echo || f.auto) return
    s.lit = true
    s.damage = min(15, 0.72 * f.d * f.n / 5)
    s.flare = g.clock + 0.13
  },
  after(g, p, u, a, s) {
    if (p.graft?.ventedAt === g.clock)
      burst(g, p, a, p, p.angle, 9, 15, { source: 'vent', through: 2, tint: hot })
    if ((!u.fire && !(s.flare > g.clock)) || p.graft?.lock) s.lit = false
    if (!s.lit) return
    s.angle = p.angle
    const n = g.cargo?.wick || 0
    s.reach = 144 + (p.graft?.heat || 0) * 43 + 6 * n
    if (s.next > g.clock) return
    s.next = g.clock + 0.092
    const dx = cos(p.angle), dy = sin(p.angle)
    for (const e of g.foes) {
      if (!clear(e) || !a.inside(g, e)) continue
      const x = e.x - p.x, y = e.y - p.y, dot = x * dx + y * dy
      if (dot < 0 || dot > s.reach + e.r || abs(x * dy - y * dx) > 6 + e.r + dot * 0.19) continue
      if (n && e.burn && !e.object && !(s.scatter > g.clock)) {
        s.scatter = g.clock + 0.31
        const other = at(g, e, a, 82, t => t !== e && clear(t))
        if (other) a.pathRound(g, p, e.x, e.y, a.angle(e, other), 356, 9 + 3 * n, 'spark',
          { source: 'vent', smart: true, tint: hot, hits: [e.uid] })
      }
      scorch(e, p, 0.38)
      a.damage(g, e, s.damage, p, 'dragon')
    }
  },
  draw(c, g, p, s, load) {
    if (!s.lit || !s.reach) return
    c.translate(round(p.x), round(p.y))
    c.rotate(s.angle)
    c.globalAlpha *= 0.77 - load * 0.46
    for (let j = -1; j <= 1; j++) {
      const d = s.reach * (0.83 + 0.13 * sin(26 * g.clock + j * 3))
      for (let i = 0; i < 11; i++) {
        const k = 1 - i / 11
        const x = 14 + (d - 14) * k
        const y = k * (j * 12 + sin(i * 1.3 - g.clock * 31 + j) * 4)
        rect(c, x, y, 6 + i, 2 + (i % 3), i < 4 ? '#ff4e3c' : i < 8 ? hot : brass)
      }
    }
    line(c, 14, 0, 46, 0, cream, 2)
  },
}

function recoilWave(s, p, angle, d) {
  store(s, 'waves', { ...point(p), angle, d, r: 0, hits: [] }, 6)
}
const quake = {
  id: 'aftershock', name: 'Aftershock', color: '#60f6b8',
  desc: 'Recoil hits behind. Land to slam.',
  gene: 'scrap', cargo: 'anchor', combo: ['Blast nails out of the back', 'Landing sends out two more waves'],
  fire(g, p, f, a, s) {
    if (f.echo || f.auto) return
    recoilWave(s, p, f.a + PI, min(78, 0.9 * f.d * f.n))
    if (p.ground) s.chambered = g.clock + f.cd
    if (!p.ground) s.slam = min(3, 1 + (s.slam || 0))
    if (hasMutation(p, 'scrap'))
      for (let j = -1; j <= 1; j++)
        a.pathRound(g, p, p.x, p.y, f.a + PI + j * 0.44, 298, 12, 'spark', { banks: 1 })
  },
  jump(g, p, a, s) {
    // Fire then jump should work just as reliably as jump then fire.
    if (s.chambered > g.clock && !s.slam) s.slam = 1
    s.chambered = 0
  },
  land(g, p, speed, a, s) {
    if (!s.slam) return
    const d = (38 + 18 * s.slam) * min(1, (g.clock - (s.lastSlam ?? -1)) / 0.68)
    s.lastSlam = g.clock
    const radius = 74 + min(18, max(0, speed - 110) * 0.09)
    a.ring(g, p.x, p.y, radius, '#60f6b8')
    for (const e of g.foes)
      if (clear(e) && a.inside(g, e) && a.dist(e, p) < radius + e.r) a.damage(g, e, d, p, 'quake')
    if (g.cargo?.anchor)
      for (const angle of [0, PI]) recoilWave(s, p, angle, 15 + g.cargo.anchor * 7)
    s.slam = 0
  },
  tick(g, p, u, a, s) {
    if (!s.waves) return
    for (let i = s.waves.length - 1; i >= 0; i--) {
      const w = s.waves[i]
      w.r += a.dt * 460
      for (const e of g.foes) {
        if (!clear(e) || !a.inside(g, e) || w.hits.includes(e.uid)) continue
        const d = a.dist(e, w)
        if (abs(d - w.r) > 10 + e.r || cos(a.angle(w, e) - w.angle) < 0.49) continue
        a.damage(g, e, w.d, p, 'aftershock')
        w.hits.push(e.uid)
      }
      if (w.r > 137) s.waves.splice(i, 1)
    }
  },
  draw(c, g, p, s, load) {
    if (!s.waves) return
    for (const w of s.waves) {
      c.globalAlpha = (0.86 - 0.54 * load) * (1 - w.r / 150)
      c.save()
      c.translate(w.x, w.y)
      c.rotate(w.angle)
      for (let j = -6; j <= 6; j++) {
        const d = w.r - 2 * (abs(j) % 2)
        const y = sin(j / 6) * d
        rect(c, cos(j / 6) * d, y, 4, 3, j % 2 ? '#60f6b8' : cream)
      }
      c.restore()
    }
  },
}
export const servicePaths = { rivet: [quickdraw, redshift, relay], scatter: [nova, breath, quake] }
