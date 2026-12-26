import { hasMutation, reflection, pods } from './mutations.js'
import { clamp, rect, line, disk, dark, cream } from './ink.js'

const { PI, min, max, cos, sin, hypot } = Math
const violet = '#ca9aff', teal = '#5bfad5', blue = '#84dfff'
const brass = '#ffcb58', green = '#abed78', rose = '#ff91c7'
const ready = e => e.hp > 0 && !e.shroud && !(e.warn > 0) && !e.vault
const alive = (g, uid) => g.foes.find(e => e.uid === uid && ready(e))
const strike = (g, p, e, d, a) => a.damage(g, e, d, p, 'weapon')
const point = o => ({ x: o.x, y: o.y })
const seat = p => p.id ? '#ff9c3c' : '#53e3fc'

// Extra shots never inherit main, so split shots, reflected guns and
// chain kills cannot spawn another copy of the evolution.
function blade(g, p, o, dir, d, a, extra) {
  a.pathRound(g, p, o.x, o.y, dir, 436, d, 'saw', { r: 6, through: 2, life: 0.68, extra: true, ...extra })
}
function wheel(c, x, y, r, color, phase) {
  disk(c, x, y, r - 1, dark)
  for (let j = 0; j < 6; j++) {
    const dir = phase + j * PI / 3
    line(c, x + 2 * cos(dir), y + 2 * sin(dir),
      x + r * cos(dir + 0.46), y + r * sin(dir + 0.46), j % 3 ? color : cream)
  }
  rect(c, x - 1, y - 1, 3, 3, color)
  rect(c, x, y, 1, 1, dark)
}

// Break a shot off the track or the screen edge. The normal physics
// handles the actual bounce (including Live wire and any wrap gates).
// A clean bank before the first hit earns the full-power return.
const bank = {
  id: 'bankrobber', name: 'Corner Pocket', color: violet,
  desc: 'Bank off walls to hunt targets.',
  cargo: 'prism', gene: 'echo', combo: ['Your twin shoots across the bank', 'Banks splinter into extra shots'],
  shot(g, p, b) {
    if (b.extra || b.side) return
    b.paidBanks = b.banks || 0
    b.banks = b.robBanks = b.paidBanks ? b.paidBanks + 1 : 2
  },
  hit(g, p, b) {
    if (b.robBanks) b.robHit = true
  },
  travel(g, p, b, a) {
    if (!b.robBanks || b.banks >= b.robBanks) return
    const first = !b.robTurn
    b.robBanks = b.banks
    b.robTurn = true
    // A clean bank is the payoff. Don't multiply the damage of a direct
    // hit several times over, or discount banks bought with Bank job.
    const paid = b.paidBanks > 0
    if (paid) b.paidBanks--
    else {
      b.freeBank = true
      b.d = first ? (b.robHit ? min(31, b.d * 0.265) : b.d) : min(19, b.d * 0.3)
    }
    const e = a.nearest(g, b, 590, ready)
    if (!e) return
    const dir = a.angle(b, e), speed = hypot(b.vx, b.vy)
    b.vx = speed * cos(dir)
    b.vy = speed * sin(dir)
    b.tint = violet
    a.ring(g, b.x, b.y, 12, violet)
    const n = g.cargo?.prism
    if (n) for (const side of [-1, 1])
      a.pathRound(g, p, b.x, b.y, dir + side * 0.17, 710, 8 + 3 * n, 'spark',
        { tint: violet, through: 2, banks: 1, smart: !!g.m.smart, extra: true })
    if (hasMutation(p, 'echo')) {
      const twin = reflection(g, p)
      a.pathRound(g, p, twin.x, twin.y, a.angle(twin, e), 1000, 26, 'rail',
        { r: 3, through: 4, tint: violet, extra: true })
    }
  },
}

function onThread(e, from, to) {
  const dx = to.x - from.x, dy = to.y - from.y
  const u = clamp(((e.x - from.x) * dx + (e.y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return hypot(e.x - from.x - dx * u, e.y - from.y - dy * u) < e.r + 7
}

// One pin per machine, one charge per trigger regardless of echoes,
// one discharge per target even when several threads cross a boss.
const loom = {
  id: 'stormloom', name: 'Storm Loom', color: teal,
  desc: 'Tag foes. Release to cut the line.',
  cargo: 'fork', gene: 'heart', combo: ['Link your vortex to the circuit', 'Arc to unmarked targets'],
  hit(g, p, b, e, a, s) {
    if (e.vault) return
    const marked = b.volley && (b.volley.threaded ??= [])
    if (marked?.includes(e.uid)) return
    marked?.push(e.uid)
    const pins = s.pins ??= []
    const pin = pins.find(o => o.uid === e.uid)
    if (pin) pin.charge = min(3, pin.charge + 1)
    else {
      if (pins.length === 5) pins.shift()
      pins.push({ ...point(e), uid: e.uid, charge: 1 })
    }
  },
  after(g, p, u, a, s) {
    const pins = s.pins
    if (!pins?.length) return
    for (let i = pins.length - 1; i >= 0; i--) {
      const pin = pins[i]
      const e = alive(g, pin.uid)
      if (e) {
        pin.x = e.x
        pin.y = e.y
      }
      if (!a.inside(g, pin)) pins.splice(i, 1)
    }
    if (!pins.length) {
      s.well = null
      return
    }
    // Mutation hooks collapse the well earlier on the same release.
    const hole = p.graft?.hole
    if (hole && hasMutation(p, 'heart')) s.well = point(hole)
    if (s.well && !a.inside(g, s.well)) s.well = null
    const held = u.fire || p.fireBuf > 0
    // A full circuit trips on its own. Cutting early is still faster
    // against a single moving enemy and gives control over the timing.
    if (s.cool > g.clock || (held && pins.reduce((n, pin) => n + pin.charge, 0) < 3)) return
    s.cool = g.clock + 0.21
    const route = [p, ...pins]
    if (s.well) {
      route.push(s.well)
      a.ring(g, s.well.x, s.well.y, 62, teal)
    }
    const targets = new Set()
    for (let i = 1; i < route.length; i++) {
      const o = route[i], prev = route[i - 1]
      a.ray(g, prev.x, prev.y, o.x, o.y, teal)
    }
    for (const e of g.foes) {
      if (!ready(e) || !a.inside(g, e)) continue
      const pin = pins.find(o => o.uid === e.uid)
      const central = s.well && a.dist(e, s.well) <= e.r + 62
      if (!pin && !central && !route.some((o, i) => i > 0 && onThread(e, route[i - 1], o))) continue
      targets.add(e.uid)
      strike(g, p, e, (pin ? 26 + pin.charge * 30 : 42) + (central ? 24 : 0), a)
    }
    const n = g.cargo?.fork
    if (n) for (const o of pins) {
      const e = a.nearest(g, o, 105 + n * 26, v => ready(v) && !targets.has(v.uid))
      if (!e) continue
      targets.add(e.uid)
      a.ray(g, o.x, o.y, e.x, e.y, blue)
      strike(g, p, e, 19 + n * 8, a)
    }
    s.well = null
    pins.length = 0
  },
  draw(c, g, p, s, load = 0) {
    if (!s.pins?.length) return
    c.save()
    c.globalAlpha *= 1 - 0.35 * load
    for (const o of s.pins) {
      for (let i = 0; i < o.charge; i++) {
        const x = o.x - 2 * (o.charge - 1) + 4 * i
        rect(c, x - 2, o.y - 6, 5, 7, dark)
        rect(c, x - 1, o.y - 5, 3, 2, seat(p))
        rect(c, x, o.y - 3, 1, 3, teal)
      }
    }
    c.restore()
  },
}

// Lift off with a downshot, or lead a moving group with a tilted shot.
// The moving aim selects a lane on trigger. Each salvo stays in that
// lane even if the pilot reverses course or lands before it arrives.
const rain = {
  id: 'railrain', name: 'Rail Rain', color: blue,
  desc: 'Air shots call piercing rain.',
  cargo: 'kite', gene: 'arsenal', combo: ['Pods crossfire through the rain', 'Widen the barrage'],
  fire(g, p, f, a, s) {
    if (p.ground || f.echo || s.cool > g.clock) return
    s.cool = g.clock + 0.18
    const aim = { x: p.x + 145 * cos(f.a) + p.vx * 0.15, y: p.y + 115 * sin(f.a) }
    const foe = a.nearest(g, aim, 146, ready)
    const x = clamp(foe?.x ?? aim.x, g.left + 1, g.right - 1)
    const n = g.cargo?.kite || 0
    const queue = s.rain ??= []
    queue.push({ x, at: g.clock + 0.08, d: 67 })
    if (n) for (const side of [-1, 1]) {
      const lane = x + side * 32
      if (lane > g.left && lane < g.right)
        queue.push({ x: lane, at: g.clock + 0.16, d: 12 + 6 * n })
    }
    if (hasMutation(p, 'arsenal') && p.graft) {
      for (const pod of pods(g, p))
        a.pathRound(g, p, pod.x, pod.y, a.angle(pod, { x, y: foe?.y ?? 224 }), 698, 12, 'rail',
          { tint: blue, through: 2, extra: true })
    }
  },
  after(g, p, u, a, s) {
    if (!s.rain?.length) return
    const y = max(g.ceiling, -g.lift)
    while (s.rain.length && s.rain[0].at <= g.clock) {
      const bolt = s.rain.shift()
      a.pathRound(g, p, bolt.x, y, PI / 2, 935, bolt.d, 'rail',
        { r: 5, through: 10, tint: blue, extra: true })
    }
  },
}

// The pilot still fires normal boomerangs. Hold to wind up a flail that
// follows the reticle, then sling the head and its teeth in that direction.
const tether = {
  id: 'tetherwheel', name: 'Tetherwheel', color: brass,
  desc: 'Hold to steer. Release to hurl.',
  cargo: 'wheel', gene: 'echo', combo: ['Your twin swings a second saw', 'Shed blades on charged throws'],
  fire(g, p, f, a, s) {
    if (!f.auto && !f.echo) s.arm ??= { start: g.clock, next: 0, tips: [] }
  },
  after(g, p, u, a, s) {
    const arm = s.arm
    if (!arm) return
    const charge = min(1, (g.clock - arm.start) * 2)
    const reach = 29 + 59 * charge
    const n = g.cargo?.wheel || 0
    const cut = g.clock >= arm.next
    if (cut) arm.next = g.clock + 0.14
    const count = hasMutation(p, 'echo') ? 2 : 1
    for (let i = 0; i < count; i++) {
      const origin = i ? reflection(g, p) : p
      const dir = i ? origin.a : p.angle
      const tip = arm.tips[i] ??= {}
      tip.x = clamp(origin.x + reach * cos(dir), g.left, g.right)
      tip.y = clamp(origin.y + reach * sin(dir), g.ceiling, 236)
      tip.r = 7 + Math.round(4 * charge)
      if (cut) for (const e of g.foes) {
        if (ready(e) && a.inside(g, e) && a.dist(e, tip) <= e.r + tip.r)
          strike(g, p, e, i ? 8 : 10 + 7 * charge, a)
      }
      if (!u.fire) {
        blade(g, p, tip, dir, (i ? 16 : 40) * charge + 11, a, { r: tip.r, banks: 1 })
        if (n && !i && charge >= 0.45) for (const side of [-1, 1])
          blade(g, p, tip, dir + side * 0.38, 9 + 4 * n, a, { r: 4, boomer: true })
      }
    }
    if (!u.fire) s.arm = null
  },
  draw(c, g, p, s, load = 0) {
    if (!s.arm) return
    c.save()
    c.globalAlpha *= 1 - load * 0.4
    for (let i = 0; i < s.arm.tips.length; i++) {
      const tip = s.arm.tips[i], o = i ? reflection(g, p) : p
      line(c, o.x, o.y, tip.x, tip.y, seat(p))
      wheel(c, tip.x, tip.y, tip.r, brass, (i ? -1 : 1) * g.clock * 16)
    }
    c.restore()
  },
}

// Mobile saws are keyed by enemy ID. A lost host can be replaced once,
// but neither transfers nor launches can seed another parasite.
const hitch = {
  id: 'hitchhiker', name: 'Hitchhiker', color: green,
  desc: 'Lodge saws. Kick to free the pack.',
  cargo: 'fang', gene: 'wraith', combo: ['Saws jump to a new host on kill', 'Lodged saws bite harder'],
  hit(g, p, b, e, a, s) {
    if (e.object || b.hitch || b.extra || b.side) return
    b.hitch = true
    const pack = s.pack ??= []
    const old = pack.find(o => o.uid === e.uid)
    if (old) {
      old.end = g.clock + 2.6
      old.size = min(3, old.size + 1)
      return
    }
    if (pack.length === 2) pack.shift()
    pack.push({ ...point(e), uid: e.uid, end: g.clock + 2.6, next: g.clock + 0.15, size: 1 })
  },
  after(g, p, u, a, s) {
    const pack = s.pack
    if (!pack?.length) return
    for (let i = pack.length - 1; i >= 0; i--) {
      const o = pack[i]
      let e = alive(g, o.uid)
      if (!e && !o.moved && hasMutation(p, 'wraith')) {
        e = a.nearest(g, o, p.host ? 275 : 162, v =>
          ready(v) && !v.object && !pack.some(q => q.uid === v.uid))
        if (e) {
          o.uid = e.uid
          o.moved = true
          a.ray(g, o.x, o.y, e.x, e.y, green)
        }
      }
      if (!e || !a.inside(g, e) || o.end < g.clock) {
        pack.splice(i, 1)
        continue
      }
      o.x = e.x
      o.y = e.y
      if (o.next > g.clock) continue
      o.next = g.clock + (pack.length > 1 ? 0.36 : 0.29)
      o.bite = !o.bite
      const n = o.bite && g.cargo?.fang
      if (n) a.ring(g, e.x, e.y, e.r + 5, green)
      strike(g, p, e, 7 + o.size * 2 + (n ? 4 + 3 * n : 0), a)
    }
  },
  kick(g, p, target, a, s) {
    if (!s.pack?.length) return
    for (const o of s.pack) {
      const e = alive(g, o.uid)
      if (e && a.inside(g, e)) strike(g, p, e, 12 + 10 * o.size, a)
      const aim = a.nearest(g, o, 330, v => ready(v) && v.uid !== o.uid)
      const dir = aim ? a.angle(o, aim) : p.angle
      for (const side of [-1, 1])
        blade(g, p, o, dir + side * 0.47, 11 + 4 * o.size, a,
          { smart: true, through: 0, hits: [o.uid], tint: green })
    }
    s.pack.length = 0
  },
  draw(c, g, p, s) {
    if (!s.pack) return
    for (const o of s.pack) {
      wheel(c, o.x, o.y, 3 + o.size, green, g.clock * 12)
      rect(c, o.x - 1, o.y - 1, 3, 2, seat(p))
    }
  },
}

// A jump opens the shears. Steer the gap across a group, use recoil
// for more height, then bring both blades together where you land.
const scissors = {
  id: 'scissorlift', name: 'Scissor Lift', color: rose,
  desc: 'Jump opens blades. Land to snap.',
  cargo: 'anchor', gene: 'boiler', combo: ['Burn targets between the blades', 'Snap shut in a spray of teeth'],
  jump(g, p, a, s) {
    const power = min(1, (g.clock - (s.lastJump ?? -1)) / 0.83)
    s.lastJump = g.clock
    s.jaws = { start: p.y, span: 22, next: 0, power }
  },
  after(g, p, u, a, s) {
    const jaws = s.jaws
    if (!jaws) return
    jaws.span = max(jaws.span, min(86, 22 + (jaws.start - p.y) * 0.5))
    if (jaws.next > g.clock) return
    jaws.next = g.clock + 0.15
    for (const e of g.foes) {
      if (!ready(e) || !a.inside(g, e)) continue
      if (hypot(Math.abs(e.x - p.x) - jaws.span, e.y - p.y) > e.r + 12) continue
      strike(g, p, e, 23 * jaws.power, a)
      if (hasMutation(p, 'boiler')) {
        e.burn = max(e.burn || 0, 1.4)
        e.litBy = p
      }
    }
  },
  land(g, p, speed, a, s) {
    const jaws = s.jaws
    if (!jaws) return
    s.jaws = null
    const heat = hasMutation(p, 'boiler')
    const n = g.cargo?.anchor
    for (const side of [-1, 1]) {
      const o = { x: clamp(p.x + side * jaws.span, g.left, g.right), y: min(234, p.y) }
      const dir = side === 1 ? PI : 0
      // Blades cross, then travel out the other side. Height increases
      // reach as well as damage, rewarding a sustained recoil jump.
      blade(g, p, o, dir, (24 + jaws.span * 0.43) * jaws.power, a, {
        tint: heat ? '#ff9147' : rose, r: 10, life: (2 * jaws.span + 65) / 436,
        source: heat ? 'vent' : 'shears',
      })
      if (n) blade(g, p, o, dir + side * 0.93, (16 + 6 * n) * jaws.power, a, { r: 5, boomer: true })
    }
  },
  draw(c, g, p, s, load = 0) {
    if (!s.jaws) return
    const color = hasMutation(p, 'boiler') ? '#ff9147' : rose
    c.save()
    c.globalAlpha *= 1 - load * 0.35
    for (const d of [-1, 1]) {
      const x = p.x + d * s.jaws.span
      wheel(c, x, p.y, 8, color, d * g.clock * 16)
      rect(c, x - 1, p.y - 1, 3, 2, seat(p))
    }
    c.restore()
  },
}

export const railPaths = { rail: [bank, loom, rain], saw: [tether, hitch, scissors] }
