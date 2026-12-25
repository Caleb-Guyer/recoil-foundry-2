import { freightPairs } from './freight.js'
import { hasMutation, ventPoint, reflection } from './mutations.js'
import { beam } from './clarity.js'
import { rect, line, disk, cream, mint, dark, gold, clamp } from './ink.js'

// Order matches the journal. An evolution adds to the two items and their
// link. No charges are spent, and a fresh fourth stamp works mid-flight.
export const evolutions = []
export function evolved(g, index) {
  const pair = freightPairs[index]
  if (!pair || !g.cargo) return false
  const a = g.cargo[pair[0]],
    b = g.cargo[pair[1]]
  return a > 0 && b > 0 && a + b >= 4
}
function evolution(title, line) {
  const index = evolutions.push([title, line]) - 1
  return (g) => evolved(g, index)
}
const returnTrip = evolution('Return trip', 'A second train hunts another lane.')
const wireSaw = evolution('Wire saw', 'A live wire trails your charged saw.')
const chrysalis = evolution('Chrysalis', 'Jump plants a pod. Land to hatch it.')
const cashOut = evolution('Cash out', 'Kick fires coins as bank shots.')
const undertow = evolution('Undertow', 'Land with kites to send twin waves.')
const bloodBond = evolution('Blood bond', 'Three marked foes share shot damage.')
const reprise = evolution('Reprise', 'Every fourth volley plays twice.')
const tumbleweed = evolution('Tumbleweed', 'Thorn turrets chase and bite foes.')
const lighthouse = evolution('Lighthouse', 'Every fifth shot sweeps with aim.')
const permafrost = evolution('Permafrost', 'Flash boil freezes nearby machines.')
const royalGuard = evolution('Royal guard', 'Nests launch a flying gun escort.')
const reversal = evolution('Reversal', 'Graze to load a homing bank volley.')
const bigBang = evolution('Big bang', 'Jump to detonate meteor craters.')
const wildHunt = evolution('Wild hunt', 'Kick sends hounds after bitten foes.')
const spiritGate = evolution('Spirit gate', 'Ghost and lamp echo your volleys.')

const { abs, cos, sin, PI, hypot, min, max, floor } = Math
const cyan = '#7ae4ff',
  plum = '#d3a2ff',
  pink = '#ff9cca',
  leaf = '#bfeb68',
  orange = '#ff9c5d'
const valid = (e) => e.hp > 0 && !e.object && !e.shroud && e.warn <= 0
const point = ({ x, y }) => ({ x, y })
const accent = (p) => (p.id ? gold : mint)
function push(arr, o, max) {
  if (arr.length >= max) arr.shift()
  arr.push(o)
}

// Save coordinates and machine IDs, never references to a live pilot or foe.
export function setupEvolutions(g) {
  g.evo = []
}
function seat(g, p) {
  return ((g.evo ??= [])[p.id] ??= {
    pods: [],
    craters: [],
    waves: [],
    bonds: [],
    hounds: [],
    tape: [],
    kites: 0,
    mirror: 0,
    portal: 0,
    frost: 0,
  })
}
function jump(g, p, a) {
  if (chrysalis(g)) push(seat(g, p).pods, { ...point(p), t: g.clock }, 2)
  // A manual vent happens later in this jump. Save the location before
  // recoil moves the pilot or simultaneous fire starts the next volley.
  if (hasMutation(p, 'boiler') && p.graft?.heat >= ventPoint(p) && reprise(g)) {
    const s = seat(g, p)
    for (const b of s.hotShots || []) push(s.tape, { ...b, ...point(p), at: g.clock + 0.42 }, 21)
    s.hotShots = []
  }
  if (!bigBang(g)) return
  const s = seat(g, p)
  const hole = hasMutation(p, 'heart') && p.graft?.hole
  const live = hole && hole.x >= g.cam && hole.x <= g.right + 6
  for (const o of s.craters) {
    if (g.clock < o.at || g.clock >= o.end) continue
    const center = live ? hole : o
    if (live) a.ray(g, o.x, o.y, hole.x, hole.y, plum)
    a.ring(g, center.x, center.y, 63, orange)
    for (const e of g.foes)
      if (valid(e) && a.inside(g, e) && a.dist(e, center) < 63 + e.r)
        a.damage(g, e, 43, p, 'crater')
  }
  s.craters = s.craters.filter((o) => o.at > g.clock)
}
function land(g, p, vy, a) {
  const s = g.evo?.[p.id]
  if (!s) return
  for (const o of s.pods) {
    if (o.x < g.cam - 12) continue
    const n = 1 + min(4, floor((g.clock - o.t) * 3))
    for (let i = 0; i < n; i++)
      a.round(g, p, o.x, o.y, -PI / 2 + (i - (n - 1) / 2) * 0.84, 321, 15, 'moth', {
        life: 1.48,
        smart: true,
        source: 'pod',
      })
  }
  s.pods = []
  if (!s.kites) return
  for (const dir of [-1, 1])
    push(s.waves, { ...point(p), h: 25 + 8 * s.kites, dir, at: g.clock, seen: [] }, 4)
  s.kites = 0
}

// Only called after a spring is spent. Discharging orbiting coins doesn't
// touch the scrap balance, and neither effect can grant a free kick.
function kick(g, p, a) {
  const orbit = g.stock?.[p.id]?.orbit
  if (cashOut(g) && orbit?.length) {
    for (const o of orbit)
      a.round(
        g,
        p,
        p.x + 35 * cos(o.angle),
        p.y + 35 * sin(o.angle),
        p.angle + 0.29 * sin(o.angle),
        541,
        26,
        'spark',
        {
          r: 3,
          banks: 2,
          through: 1,
          smart: !!g.m.smart,
          boomer: hasMutation(p, 'scrap'),
          tint: gold,
          source: 'cash',
        },
      )
    orbit.length = 0
  }
  if (!wildHunt(g)) return
  for (const mark of g.boxcars?.[p.id]?.marks || []) {
    if (mark.bite <= g.clock) continue
    const prey = g.foes.find((e) => e.uid === mark.uid && valid(e) && a.inside(g, e))
    if (prey)
      push(seat(g, p).hounds, { ...point(p), uid: prey.uid, end: g.clock + 1.2, dir: p.face }, 3)
  }
}

function catchCoin(g, b, a) {
  const p = b.p
  if (!b.back || !hasMutation(p, 'scrap') || !p.hp || b.remove) return
  // Bank out normally. On the return leg the pilot can move to meet
  // the shot without homing upgrades pulling it back to an enemy.
  b.smart = false
  b.tint = cream
  if (a.dist(p, b) > 16) return
  b.remove = true
  if (p.plating >= 6) return
  p.plating = (p.plating || 0) + 1
  a.ring(g, p.x, p.y, p.plating === 6 ? 21 : 10, gold)
  if (p.plating === 6) a.sound(g, 'pickup', p.x)
}

function fire(g, p, info, a) {
  if (info.echo) return
  if (wireSaw(g)) {
    // One cable per charged volley, independent of blade count.
    const b = g.shots.find((b) => b.p === p && b.source === 'sprocket' && !b.t)
    if (b) b.wire = []
  }
  if (lighthouse(g) && g.stock?.[p.id]?.turn % 5 === 0)
    seat(g, p).beam = {
      start: g.clock,
      seen: [],
      twin: hasMutation(p, 'echo') ? { seen: [] } : null,
    }
  if (bigBang(g)) {
    const main = g.boxcars?.[p.id]?.meteors.find((o) => o.main && !o.t)
    if (main) push(seat(g, p).craters, { ...point(main), at: g.clock + 0.34, end: g.clock + 6 }, 3)
  }
}

// Tape and portal record the actual gun's velocity, ricochets, homing,
// spread and return. Copies are always secondaries and cannot record
// again, clear counter bullets with the maul, or start new volleys.
function copy(g, p, b, o, ang, tint, a) {
  const { r, banks, through, smart, boomer, gravity, life } = b
  a.round(
    g,
    p,
    o.x,
    o.y,
    ang,
    hypot(b.vx, b.vy),
    min(49, b.d * 0.49),
    b.kind === 'maul' ? 'spark' : b.kind,
    { r, banks, through, smart, boomer, gravity, life, tint, source: 'replay' },
  )
}
function shot(g, p, b, a) {
  if (!b.main || b.extra || !b.volley) return
  const v = b.volley
  if (reversal(g)) {
    const s = seat(g, p)
    if (s.primed) {
      v.bank = true
      s.primed = false
    }
    if (v.bank) {
      b.smart = true
      b.banks = max(2, b.banks)
      b.tint = accent(p)
    }
  }
  if (reprise(g) && (v.recorded || 0) < 7) {
    const beat = g.stock?.[p.id]?.turn % 4 === 0
    const boiler = hasMutation(p, 'boiler')
    if (beat || boiler) {
      const s = seat(g, p)
      const { x, y, vx, vy, d, kind, r, banks, through, smart, boomer, gravity, life } = b
      const sample = { x, y, vx, vy, d, kind, r, banks, through, smart, boomer, gravity, life }
      if (beat) push(s.tape, { ...sample, at: g.clock + 0.23 }, 21)
      if (boiler) {
        if (!v.recorded) s.hotShots = []
        // A forced vent sets lock before the overheating volley is emitted.
        if (p.graft?.lock && p.graft.last === g.clock)
          push(s.tape, { ...sample, ...point(p), at: g.clock + 0.42 }, 21)
        else s.hotShots.push(sample)
      }
      v.recorded = (v.recorded || 0) + 1
    }
  }
  if (hasMutation(p, 'arsenal') && royalGuard(g)) {
    const drone = g.evo?.[p.id]?.drone
    if (drone && g.clock < drone.end && !(drone.salvo > g.clock)) {
      // Copy the first orbital's spread as one volley. Other orbitals
      // already carry the extra flag, as do the gun's delayed echoes.
      const foe = a.nearest(g, drone, 327, valid)
      if (foe) {
        v.escort = {
          offset: a.angle(drone, foe) - (p.graft?.podAngles[0] ?? p.angle),
          remaining: 6,
        }
        drone.salvo = g.clock + 0.8
        a.ring(g, drone.x, drone.y, 11, gold)
      }
    }
    if (drone && v.escort?.remaining > 0) {
      v.escort.remaining--
      copy(g, p, b, drone, Math.atan2(b.vy, b.vx) + v.escort.offset, gold, a)
    }
  }
  if (!spiritGate(g) || v.portal) return
  const box = g.boxcars?.[p.id]
  if (!box?.ghost || !box.lamp) return
  const s = seat(g, p)
  if (s.portal > g.clock) return
  const exit = a.dist(p, box.ghost) > a.dist(p, box.lamp) ? box.ghost : box.lamp
  const both = hasMutation(p, 'wraith') && p.host
  for (const origin of both ? [box.ghost, box.lamp] : [exit]) {
    const target = a.nearest(g, origin, 364, valid)
    if (!target) continue
    v.portal = true
    copy(g, p, b, origin, a.angle(origin, target), plum, a)
  }
  if (v.portal) {
    s.portal = g.clock + 0.11
    a.ray(g, box.ghost.x, box.ghost.y, box.lamp.x, box.lamp.y, plum)
  }
}

function hit(g, b, e, a) {
  if (!b.volley || b.extra || e.object || e.shroud || e.warn > 0) return
  const p = b.p
  if (bloodBond(g)) {
    const s = seat(g, p)
    if (!b.volley.bond) {
      b.volley.bond = true
      for (const tag of s.bonds) {
        if (tag.uid === e.uid || tag.end <= g.clock) continue
        const other = g.foes.find((q) => q.uid === tag.uid && valid(q) && a.inside(g, q))
        if (!other) continue
        a.ray(g, e.x, e.y, other.x, other.y, pink)
        a.damage(g, other, min(36, 0.42 * b.d), p, 'bond')
      }
    }
    if (e.hp > 0) {
      s.bonds = s.bonds.filter((o) => o.uid !== e.uid)
      push(s.bonds, { uid: e.uid, end: g.clock + 2 }, 3)
    }
  }
  if (!permafrost(g) || !valid(e) || !e.ice) return
  const s = seat(g, p)
  if (g.clock < s.frost) return
  const mark = g.boxcars?.[p.id]?.marks.find((z) => z.uid === e.uid)
  if (!mark || mark.boil <= g.clock || mark.frozenAt === mark.boil) return
  mark.frozenAt = mark.boil
  s.frost = g.clock + 0.6
  a.ring(g, e.x, e.y, 91, cyan)
  for (const other of g.foes) {
    if (
      other === e ||
      other.boss ||
      !valid(other) ||
      !a.inside(g, other) ||
      a.dist(e, other) > 91 + other.r
    )
      continue
    other.ice = max(other.ice, 0.83)
    a.damage(g, other, 19, p, 'frost')
  }
}
export const evolutionHooks = { jump, land, kick, fire, shot, hit }

// A touch of the cable, sweeping light or crest counts only once per foe,
// even if a machine moves back into the segment before the effect expires.
function sweep(g, p, o, from, to, d, a) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    len = dx * dx + dy * dy || 1
  for (const e of g.foes) {
    if (!valid(e) || !a.inside(g, e) || o.includes(e.uid)) continue
    const u = clamp(((e.x - from.x) * dx + (e.y - from.y) * dy) / len, 0, 1)
    if (hypot(e.x - from.x - u * dx, e.y - from.y - u * dy) > e.r + 3) continue
    o.push(e.uid)
    a.damage(g, e, d, p, 'sweep')
  }
}

function trains(g, a) {
  // Only the outbound engine can call its counterpart. Prefer a machine
  // in a different lane, or run level with the pilot on a quiet track.
  for (const z of g.freightFX || []) {
    if (z.type !== 'train' || !z.lead || z.inbound || z.t < 0.45 || g.freightFX.length >= 36)
      continue
    z.inbound = true
    const p = g.players[z.owner]
    if (!p.hp) continue
    const other = a.nearest(g, p, 540, (e) => valid(e) && abs(e.y - z.y) > 18)
    g.freightFX.push({
      owner: p.id,
      type: 'train',
      x: z.dir > 0 ? g.cam + 530 : g.cam - 18,
      y: other?.y ?? p.y,
      dir: -z.dir,
      lead: true,
      inbound: true,
      life: 1.1,
      t: 0,
      seen: [],
    })
  }
}

function garden(g, p, beds, a) {
  for (const o of beds.slice()) {
    o.bites ??= []
    const foe = a.nearest(g, o, 250, (e) => valid(e) && !o.bites.includes(e.uid))
    if (!foe) continue
    const dir = a.angle(o, foe)
    o.x += cos(dir) * a.dt * 124
    o.y += sin(dir) * a.dt * 124
    if (a.dist(foe, o) > foe.r + 5) continue
    o.bites.push(foe.uid)
    a.damage(g, foe, 21, p, 'thorn')
  }
}
function escort(g, p, s, a) {
  const o = s.drone
  if (g.clock >= o.end) {
    s.drone = null
    return
  }
  o.x += (p.x - 23 * p.face - o.x) * 0.13
  o.y += (p.y - 21 + sin(8 * g.clock) * 5 - o.y) * 0.13
  if (o.ready > g.clock) return
  const foe = a.nearest(g, o, 327, valid)
  if (!foe) return
  a.round(g, p, o.x, o.y, a.angle(o, foe), 436, 17, 'spark', {
    source: 'guard',
    smart: true,
    tint: gold,
  })
  o.ready = g.clock + 0.48
}
function hounds(g, p, s, a) {
  s.hounds = s.hounds.filter((o) => {
    if (g.clock >= o.end) return false
    const foe = g.foes.find((e) => e.uid === o.uid && valid(e) && a.inside(g, e))
    if (!foe) return false
    const dir = a.angle(o, foe)
    o.dir = foe.x > o.x ? 1 : -1
    o.x += cos(dir) * 465 * a.dt
    o.y += sin(dir) * 465 * a.dt
    if (a.dist(o, foe) > foe.r + 6) return true
    a.burst(g, o.x, o.y, plum, 7)
    a.damage(g, foe, 58, p, 'hound')
    return false
  })
}
export function tickEvolutions(g, a) {
  if (!g.cargo) return
  if (returnTrip(g)) trains(g, a)
  if (wireSaw(g) || cashOut(g))
    for (const b of g.shots) {
      if (b.wire && b.p.hp > 0 && !b.remove) sweep(g, b.p, b.wire, b.p, b, 30, a)
      if (b.source === 'cash') catchCoin(g, b, a)
    }
  for (const p of g.players) {
    if (!p.hp) {
      if (g.evo?.[p.id]) g.evo[p.id] = null
      continue
    }
    const box = g.boxcars?.[p.id],
      stock = g.stock?.[p.id]
    if (stock?.beds.length && tumbleweed(g)) garden(g, p, stock.beds, a)
    if (stock?.kites.length && undertow(g)) seat(g, p).kites = stock.kites.length
    if (box?.nest && !box.nest.escort && royalGuard(g)) {
      box.nest.escort = true
      seat(g, p).drone = { ...point(box.nest), ready: g.clock + 0.21, end: g.clock + 3.2 }
    }
    if (box?.mirror > g.clock && reversal(g)) {
      const s = seat(g, p)
      if (s.mirror !== box.mirror) s.primed = true
      s.mirror = box.mirror
    }
    const s = g.evo?.[p.id]
    if (!s) continue
    if (s.drone) escort(g, p, s, a)
    if (s.hounds.length) hounds(g, p, s, a)
    if (s.craters.length) s.craters = s.craters.filter((o) => g.clock < o.end && o.x > g.cam - 15)
    if (s.tape.length)
      s.tape = s.tape.filter((o) => {
        if (g.clock < o.at) return true
        if (o.x >= g.cam - 12) copy(g, p, o, o, Math.atan2(o.vy, o.vx), pink, a)
        return false
      })
    const z = s.beam
    if (z && g.clock - z.start >= 0.48) s.beam = null
    else if (z) {
      const dir = p.angle + ((g.clock - z.start) / 0.48 - 0.5) * 1.48
      z.x = p.x + cos(dir) * 339
      z.y = p.y + sin(dir) * 339
      sweep(g, p, z.seen, p, z, 29, a)
      if (z.twin) {
        const o = reflection(g, p)
        z.twin.x = o.x - cos(dir) * 339
        z.twin.y = z.y
        z.twin.origin = o
        sweep(g, p, z.twin.seen, o, z.twin, 20, a)
      }
    }
    if (s.waves.length)
      s.waves = s.waves.filter((o) => {
        if (g.clock - o.at > 0.68) return false
        o.x += o.dir * 338 * a.dt
        sweep(g, p, o.seen, o, { x: o.x, y: o.y - o.h }, 30, a)
        return true
      })
  }
}

function drawHound(c, o, t, color) {
  const { x, y, dir } = o
  const stride = sin(t * 25) > 0 ? 1 : 3
  line(c, x - dir * 13, y - 4, x - dir * 4, y, plum, 2)
  rect(c, x - 6, y - 3, 13, 7, dark)
  rect(c, x - 5, y - 2, 11, 5, plum)
  rect(c, x + dir * 3, y - 3, 1, 6, color)
  for (const d of [-1, 1]) line(c, x + d * 3, y + 2, x + d * (4 + stride), y + 5, plum, 2)
  rect(c, x + dir * 6 - 4, y - 6, 9, 7, dark)
  rect(c, x + dir * 6 - 3, y - 5, 7, 4, plum)
  rect(c, x + dir * 4 - 1, y - 8, 3, 4, plum)
  rect(c, x + dir * 7 - 1, y - 4, 2, 2, dark)
  rect(c, x + dir * 9 - 1, y - 2, 3, 1, cream)
}
function drawWave(c, o) {
  const { x, y, dir, h } = o
  for (let i = 0; i <= 8; i++) {
    const dx = dir * (6 * sin(i * 0.65) - 4)
    rect(c, x + dx - dir * 5 - 4, y - (i * h) / 8, 9, 2, '#7ae4ff85')
    rect(c, x + dx - 1, y - (i * h) / 8, 2, 4, i < 7 ? cyan : cream)
  }
}

export function drawEvolutions(c, g) {
  if (!g.cargo) return
  if (wireSaw(g))
    for (const b of g.shots) {
      if (!b.wire || !b.p.hp) continue
      beam(c, b, b.p.x, b.p.y, b.x, b.y, accent(b.p))
      const q = (g.clock * 4) % 1
      disk(c, b.x + q * (b.p.x - b.x), b.y + q * (b.p.y - b.y), 2, cream)
    }
  for (const p of g.players) {
    if (!p.hp) continue
    if (tumbleweed(g))
      for (const b of g.stock?.[p.id]?.beds || []) {
        const stride = sin(g.clock * 19) > 0 ? 1 : 3
        for (const d of [-1, 1]) line(c, b.x, b.y + 2, b.x + d * stride, b.y + 5, leaf)
      }
    const s = g.evo?.[p.id]
    if (!s) continue
    if (s.beam?.x != null) {
      const { x, y, twin } = s.beam
      beam(c, s.beam, p.x, p.y, x, y, accent(p) + '77', 3)
      beam(c, s.beam, p.x, p.y, x, y, cream)
      if (twin?.origin) beam(c, twin, twin.origin.x, twin.origin.y, twin.x, twin.y, plum)
    }
    for (const o of s.hounds) drawHound(c, o, g.clock, accent(p))
    for (const o of s.waves) drawWave(c, o)
    for (const o of s.pods) {
      const n = min(4, 1 + floor((g.clock - o.t) * 3))
      disk(c, o.x, o.y, 5, dark)
      for (let i = 0; i < n; i++) rect(c, o.x - 3, o.y + 3 - i * 2, 7, 1, i === 3 ? cream : cyan)
    }
    for (const o of s.craters)
      if (o.at <= g.clock) {
        for (let i = -2; i <= 2; i++) {
          const h = 2 + sin(g.clock * 14 + i) * 1.5
          rect(c, o.x + 5 * i - 2, o.y - h, 4, h + 1, abs(i) === 2 ? orange : gold)
        }
      }
    if (s.primed)
      for (const d of [-1, 1]) {
        const x = p.x + d * 12
        line(c, x, p.y - 4, x, p.y + 4, accent(p))
        rect(c, x - d * 2, p.y - 6, 1, 3, accent(p))
        rect(c, x - d * 2, p.y + 4, 1, 3, accent(p))
      }
    if (s.drone) {
      const { x, y } = s.drone
      rect(c, x - 6, y - 4, 13, 8, dark)
      for (let i = -1; i <= 1; i++) rect(c, x + i * 4 - 1, y - 3, 3, 6, gold)
      const flap = 2 + sin(g.clock * 34) * 2
      for (const d of [-1, 1]) rect(c, x + 4 * d - 2, y - 4 - flap, 5, flap, cream)
      rect(c, x + p.face * 4 - 2, y - 2, 5, 3, dark)
      rect(c, x + p.face * 4 - 1, y - 1, 3, 1, accent(p))
    }
  }
}
