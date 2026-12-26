import { hasMutation, reflection } from './mutations.js'
import { rect, dark, cream, mint, gold, clamp } from './ink.js'

const { abs, min, max, cos, sin, PI } = Math
const deck = 244
const amber = '#ffce5e', rose = '#ff94c5', sky = '#8de7ff'
const lime = '#c4f767', glass = '#bdabff', copper = '#ffac6e'
const live = e => e.hp > 0 && !e.shroud && !e.vault && !(e.warn > 0)
const rim = p => p.id ? gold : mint
const point = o => ({ x: o.x, y: o.y })

// Each trigger can prime one device. Extra rounds (including automatic
// echoes and secondary emitters) still hit with their normal upgrades.
const lead = b => !b.extra && !b.side
function spark(g, p, a, from, angle, damage, tint, settings) {
  a.pathRound(g, p, from.x, from.y, angle, 438, damage, 'spark', {
    source: 'weapon', extra: true, life: 0.95, tint, ...settings,
  })
}

// HORNET. Two pulls of the trigger grow one revolving bee. Releasing
// fire opens the ring for grazing attacks. A kick spends the whole rack.
function spin(g, p, s, i) {
  const angle = g.clock * 6 + 2 * PI * i / s.count
  return { x: p.x + s.radius * cos(angle), y: p.y + s.radius * sin(angle) }
}
const halo = {
  id: 'swarmhalo', name: 'Hornet Halo', color: amber,
  cargo: 'shell', gene: 'arsenal',
  desc: 'Fire to orbit bees. Kick to hunt.',
  combo: ['Orbit six bees with tail guns', 'Bees intercept incoming shots'],
  fire(g, p, info, a, s) {
    if (info.echo) return
    s.half = !s.half
    if (s.half) return
    s.radius ??= 29
    s.count = min((s.count || 0) + 1, hasMutation(p, 'arsenal') ? 6 : 4)
  },
  after(g, p, u, a, s) {
    if (!s.count) return
    s.radius += ((u.fire ? 29 : 61) - s.radius) * 0.19
    const shells = g.cargo?.shell
    const swat = shells && !(s.swat > g.clock) && !g.show && !g.finale && !g.brake && !g.guardian
    const cut = !(s.cut > g.clock)
    if (!swat && !cut) return
    for (let i = 0; i < s.count; i++) {
      const bee = spin(g, p, s, i)
      if (swat) {
        const bullet = g.enemy.find(b =>
          !b.remove && !b.heavy && !b.piercing && !b.reply && a.dist(bee, b) < 7 + (b.r || 0))
        if (bullet) {
          bullet.remove = true
          s.swat = g.clock + 1.42 - shells * 0.14
          s.count--
          a.ring(g, bee.x, bee.y, 10, amber)
          spark(g, p, a, bee, p.angle, 18, amber, { smart: true })
          return
        }
      }
      if (!cut) continue
      const e = a.nearest(g, bee, 10, live)
      if (!e) continue
      a.damage(g, e, 10, p, 'sting')
      a.burst(g, bee.x, bee.y, amber, 3)
      s.cut = g.clock + 0.155
      return
    }
  },
  kick(g, p, target, a, s) {
    for (let i = 0; i < s.count; i++) {
      const bee = spin(g, p, s, i)
      const hunt = a.nearest(g, bee, 440, live)
      const angle = hunt ? a.angle(bee, hunt) : p.angle
      // Living Arsenal fits a second barrel to each independent bee.
      spark(g, p, a, bee, angle, 23, amber, { smart: true, r: 3 })
      if (hasMutation(p, 'arsenal'))
        spark(g, p, a, bee, angle + PI, 9, rim(p), { banks: 1, through: 1 })
    }
    if (s.count) a.ring(g, p.x, p.y, s.radius, amber)
    s.count = 0
  },
  draw(c, g, p, s, load) {
    for (let i = 0; i < s.count; i++) {
      const { x, y } = spin(g, p, s, i)
      rect(c, x - 3, y - 2, 7, 5, dark)
      rect(c, x - 2, y - 1, 5, 3, amber)
      rect(c, x, y - 1, 1, 3, dark)
      if (load < 0.8) rect(c, x - 2, y - 3 + (i + Math.floor(g.clock * 24)) % 2, 3, 2, rim(p))
    }
  },
}

// Cut one corridor. The return endpoint matters even when the target
// has died. No secondary beam is allowed to install a new barb.
function cut(g, p, a, from, to, width, damage, tint, burn = false) {
  const dx = to.x - from.x, dy = to.y - from.y
  const len = dx * dx + dy * dy || 1
  a.ray(g, from.x, from.y, to.x, to.y, tint)
  for (const e of g.foes) {
    if (!live(e) || !a.inside(g, e)) continue
    const x = e.x - from.x, y = e.y - from.y
    const t = clamp((x * dx + y * dy) / len, 0, 1)
    if ((x - t * dx) ** 2 + (y - t * dy) ** 2 > (e.r + width) ** 2) continue
    a.damage(g, e, damage, p, 'cable')
    if (burn && e.hp > 0) {
      e.burn = max(1.4, e.burn || 0)
      e.litBy = p
    }
  }
}
const ripcord = {
  id: 'ripcord', name: 'Ripcord', color: rose,
  cargo: 'spool', gene: 'echo',
  desc: 'Reverse your run to rip out barbs.',
  combo: ['Your twin tears a second path', 'Extend the cut past each barb'],
  hit(g, p, b, e, a, s) {
    if (!lead(b) || b.barb || e.vault) return
    b.barb = true
    const pins = (s.pins ??= [])
    let pin = pins.find(v => v.uid === e.uid)
    if (!pin) {
      if (pins.length >= 3) pins.shift()
      pin = { ...point(e), uid: e.uid, teeth: 0 }
      pins.push(pin)
    }
    pin.until = g.clock + 2.8
    pin.teeth = min(6, pin.teeth + 1)
  },
  after(g, p, u, a, s) {
    const turn = s.face && s.face !== p.face
    s.face = p.face
    const pins = s.pins
    if (!pins?.length) return
    for (let i = pins.length - 1; i >= 0; i--) {
      const v = pins[i]
      const e = g.foes.find(e => e.uid === v.uid && live(e))
      if (e) { v.x = e.x; v.y = e.y }
      if (v.until < g.clock || !a.inside(g, v)) pins.splice(i, 1)
    }
    if (!turn || !pins.length) return
    const twin = hasMutation(p, 'echo') && reflection(g, p)
    const thread = g.cargo?.spool
    for (const v of pins) {
      cut(g, p, a, v, p, 7, 5 + 5 * v.teeth, rose)
      if (twin) cut(g, p, a, v, twin, 7, 4 * v.teeth, rim(p))
      if (thread) {
        // Sew past the pin to skewer enemies standing behind the first.
        const angle = a.angle(p, v)
        const reach = 72 + thread * 24
        const end = { x: v.x + cos(angle) * reach, y: v.y + sin(angle) * reach }
        cut(g, p, a, v, end, 8, 4 + v.teeth * 2, rose)
      }
    }
    a.sound(g, 'rail', p.x)
    pins.length = 0
  },
  draw(c, g, p, s, load) {
    if (!s.pins) return
    for (const v of s.pins) {
      const x = v.x - v.teeth, y = v.y - 9
      rect(c, x - 1, y - 1, 2 * v.teeth + 1, 5, dark)
      for (let i = 0; i < v.teeth; i++) rect(c, x + i * 2, y, 1, 3, i ? rose : rim(p))
    }
  },
}

// The pilot paints columns from the air. Touching down dispatches one
// sweeping raid in the recorded order, even for a very short hop.
function bomb(g, p, a, s) {
  const v = s.raid.shift()
  s.next = g.clock + 0.082
  const meteor = g.cargo?.comet
  const end = { x: v.x, y: deck - 4 }
  // Reward a flight that paints several hits. A single tap into a
  // Drop Forge landing can't deliver a full barrage every few ticks.
  const width = 15 + v.count * 3
  cut(g, p, a, v, end, width, (7 + v.count * 11) * v.power, sky)
  a.ring(g, end.x, end.y, width, sky)
  if (meteor) {
    for (const side of [-1, 1])
      spark(g, p, a, end, side < 0 ? PI + 0.24 : -0.24, (8 + meteor * 3) * v.power, sky,
        { r: 4, through: 2, life: 0.4 })
  }
  if (hasMutation(p, 'wraith')) {
    const e = a.nearest(g, v, 410, live)
    spark(g, p, a, v, e ? a.angle(v, e) : PI / 2, 13 * v.power, glass, { smart: true, through: p.host ? 2 : 0 })
  }
}
const airRaid = {
  id: 'airraid', name: 'Air Raid', color: sky,
  cargo: 'comet', gene: 'wraith',
  desc: 'Fire in air. Land to carpet bomb.',
  combo: ['Ghost bombs follow the drop', 'Bombs split on impact'],
  fire(g, p, info, a, s) {
    if (info.echo || p.ground) return
    const marks = (s.marks ??= [])
    const target = a.nearest(g, p, 430, live)
    const aim = target && cos(a.angle(p, target) - info.a) > 0.94
    const x = clamp(aim ? target.x : p.x + cos(info.a) * 96, g.cam + 8, g.cam + 504)
    const mark = marks.find(v => abs(v.x - x) < 30)
    if (mark) mark.count = min(5, mark.count + 1)
    else {
      if (marks.length >= 5) marks.shift()
      marks.push({ x, y: g.ceiling + 5, count: 1 })
    }
  },
  land(g, p, vy, a, s) {
    if (!s.marks?.length) return
    const power = min(1, (g.clock - (s.lastRaid ?? -1)) / 0.52)
    s.lastRaid = g.clock
    for (const v of s.marks) v.power = power
    s.raid = (s.raid || []).concat(s.marks.filter(v => a.inside(g, v))).slice(-6)
    s.marks.length = 0
    if (!s.raid.length) return
    a.sound(g, 'slam', p.x)
    bomb(g, p, a, s)
  },
  tick(g, p, u, a, s) {
    if (s.raid?.length && g.clock >= s.next) bomb(g, p, a, s)
  },
  draw(c, g, p, s) {
    if (!s.marks) return
    for (const v of s.marks) {
      const y = deck - 3
      rect(c, v.x - 6, y - 2, 13, 4, dark)
      rect(c, v.x - 5, y - 1, 11, 1, rim(p))
      rect(c, v.x - v.count, y - 2, v.count * 2, 2, sky)
    }
  },
}

// FURNACE. Skip the first shell twice without spending the gun's bank
// shots. Firing down still gives the full recoil jump.
const skipper = {
  id: 'sunskip', name: 'Sun Skipper', color: lime,
  cargo: 'anchor', gene: 'boiler',
  desc: 'Aim low to skip blazing shells.',
  combo: ['Skips throw jets of flame', 'Shake the ground on each skip'],
  shot(g, p, b) {
    if (!lead(b)) return
    b.skips = 2
    b.tint = lime
  },
  hit(g, p, b) {
    // Auto-aim often hits the first hound before the shell reaches
    // the deck. Let that shell drop into its first skip behind the hit.
    if (b.skips !== 2 || b.dropped || b.through > 0) return
    b.dropped = true
    // The direct impact already paid out a full Furnace explosion.
    // Aim into the deck first to keep the entire charge through the skip.
    b.d *= 0.38
    b.through = max(1, b.through)
    b.vy = max(240, b.vy)
  },
  travel(g, p, b, a) {
    if (!b.skips || b.vy <= 0 || b.y + (b.vy + (b.gravity || 0) * a.dt) * a.dt < deck) return
    b.skips--
    b.y = deck - 3
    b.vx = (abs(b.vx) < 45 ? p.face : Math.sign(b.vx)) * 350
    b.vy = -208
    b.gravity = 830
    b.life = max(b.life, b.t + 0.64)
    b.through = max(1, b.through)
    a.ring(g, b.x, b.y, 42, lime)
    a.burst(g, b.x, b.y, lime, 5)
    const keel = g.cargo?.anchor
    for (const e of g.foes) {
      if (!live(e) || !a.inside(g, e)) continue
      if (a.dist(e, b) < 42 + e.r) a.damage(g, e, b.dropped ? 14 : 27, p, 'blast')
      else if (keel && e.y + e.r > deck - 27 && abs(e.x - b.x) < 92 + 18 * keel)
        a.damage(g, e, 18, p, 'quake')
    }
    if (keel) a.ray(g, b.x - 92 - 18 * keel, b.y, b.x + 92 + 18 * keel, b.y, lime)
    if (hasMutation(p, 'boiler')) {
      const heat = p.graft?.heat || 0
      const n = heat > 0.45 ? 3 : 1
      for (let i = 0; i < n; i++)
        spark(g, p, a, b, -PI / 2 + (i - (n - 1) / 2) * 0.34, 14, copper,
          { source: 'vent', through: 1, life: 0.38 })
    }
  },
}

// Fuse and crystal placement uses the first impact, including the deck
// on a miss. Do not consume the shell or alter its launch coordinates.
function edge(g, b, a) {
  const x = b.x + b.vx * a.dt, y = b.y + (b.vy + (b.gravity || 0) * a.dt) * a.dt
  const right = min(g.cam + 512, g.right + 7)
  if (x <= g.cam || x >= right || y >= deck || y <= g.ceiling - 18)
    return { x: clamp(x, g.cam + 4, right - 4), y: clamp(y, g.ceiling, deck - 5) }
}
function plant(g, b, where, s) {
  if (b.planted || !lead(b)) return
  b.planted = true
  const sites = (s.sites ??= [])
  const last = sites.find(v => abs(v.x - where.x) < 19 && abs(v.y - where.y) < 19)
  if (last) {
    last.until = g.clock + 4.2
    last.n = min(last.n + 1, 3)
    return
  }
  if (sites.length >= 4) sites.shift()
  sites.push({ ...point(where), n: 1, until: g.clock + 4.2 })
}
function updateSites(g, p, u, a, s) {
  // Short Fuse consumes live shells immediately before this hook.
  // A timed release can deliberately place a device in empty space.
  if (g.m.wp_fuse && s.held && !u.fire)
    for (const b of g.shots)
      if (b.main && b.remove && b.p === p && lead(b)) plant(g, b, b, s)
  s.held = !!u.fire
  if (!s.sites?.length) return
  for (let i = s.sites.length - 1; i >= 0; i--)
    if (s.sites[i].until <= g.clock || !a.inside(g, s.sites[i])) s.sites.splice(i, 1)
}
function shatter(g, p, a, gem, hole) {
  const e = hole || a.nearest(g, gem, 368, live)
  const direction = e ? a.angle(gem, e) : p.angle
  const prism = g.cargo?.prism || 0
  a.ring(g, gem.x, gem.y, 19, glass)
  for (let i = -1; i <= 1; i++) {
    const angle = direction + i * (hole ? 0.22 : 0.4)
    const end = { x: gem.x + 184 * cos(angle), y: gem.y + 184 * sin(angle) }
    cut(g, p, a, gem, end, 5, i ? 8 : 19, glass)
    if (prism) spark(g, p, a, gem, angle + PI, 7 + prism * 2, sky, { through: 2, banks: 1 })
  }
}
const glasshouse = {
  id: 'glasshouse', name: 'Glasshouse', color: glass,
  cargo: 'prism', gene: 'heart',
  desc: 'Shoot your crystals to split rays.',
  combo: ['Collapse to aim every crystal', 'Split rays fire ricochets'],
  tick: updateSites,
  hit(g, p, b, e, a, s) {
    plant(g, b, b, s)
  },
  travel(g, p, b, a, s) {
    if (!lead(b) || b.planted) return
    const i = s.sites?.findIndex(v => a.dist(v, b) < 18 + b.r)
    if (i >= 0) {
      const gem = s.sites.splice(i, 1)[0]
      shatter(g, p, a, gem)
    }
    const wall = edge(g, b, a)
    if (wall) plant(g, b, wall, s)
  },
  after(g, p, u, a, s) {
    // Collapsing a Black Hole Heart turns every crystal on screen inward.
    if (!hasMutation(p, 'heart')) return
    const hole = p.graft?.hole
    if (hole) s.center = point(hole)
    else if (s.center) {
      if (s.sites) for (const gem of s.sites.splice(0)) shatter(g, p, a, gem, s.center)
      s.center = null
    }
  },
  draw(c, g, p, s, load) {
    if (!s.sites) return
    for (const { x, y } of s.sites) {
      for (let j = -4; j <= 4; j++) {
        const h = 5 - abs(j)
        rect(c, x + j, y - h - 2, 1, h * 2 + 2, dark)
        rect(c, x + j, y - h - 1, 1, h * 2, j < 0 ? glass : rim(p))
      }
      if (load < 0.75) rect(c, x - 1, y - 4 + Math.floor(g.clock * 9) % 5, 2, 3, cream)
    }
  },
}

const demolition = {
  id: 'demolition', name: 'Demolition', color: copper,
  cargo: 'wick', gene: 'scrap',
  desc: 'Wire impacts. Kick to detonate.',
  combo: ['Turn armor into shrapnel', 'Light the entire wire on fire'],
  hit(g, p, b, e, a, s) {
    plant(g, b, b, s)
  },
  travel(g, p, b, a, s) {
    if (!lead(b) || b.planted) return
    const wall = edge(g, b, a)
    if (wall) plant(g, b, wall, s)
  },
  tick(g, p, u, a, s) {
    updateSites(g, p, u, a, s)
    // The mutation spends its plates in the same kick, before the fuse.
    s.plates = hasMutation(p, 'scrap') ? p.plating || 0 : 0
  },
  kick(g, p, target, a, s) {
    if (!s.sites?.length) return
    const wick = g.cargo?.wick || 0
    let last = p
    for (const site of s.sites) {
      cut(g, p, a, last, site, 10 + 2 * wick, 12, copper, !!wick)
      a.ring(g, site.x, site.y, 50, copper)
      for (const e of g.foes)
        if (live(e) && a.inside(g, e) && a.dist(e, site) < 50 + e.r)
          a.damage(g, e, 13 + 11 * site.n, p, 'blast')
      if (s.plates) {
        const e = a.nearest(g, site, 310, live)
        const angle = e ? a.angle(site, e) : p.angle
        const n = 1 + Math.floor(s.plates / 3)
        for (let i = 0; i < n; i++)
          spark(g, p, a, site, angle + (i - (n - 1) / 2) * 0.42, 13, amber, { banks: 1 })
      }
      last = site
    }
    a.sound(g, 'blast', p.x)
    s.sites.length = 0
  },
  draw(c, g, p, s, load) {
    if (!s.sites) return
    let last = p
    for (const site of s.sites) {
      const { x, y, n } = site
      if (load < 0.76) {
        const steps = min(18, Math.ceil(Math.hypot(x - last.x, y - last.y) / 11))
        for (let j = 1; j < steps; j++)
          rect(c, last.x + (x - last.x) * j / steps, last.y + (y - last.y) * j / steps, 2, 1, copper)
      }
      rect(c, x - 5, y - 4, 10, 8, dark)
      rect(c, x - 4, y - 3, 8, 1, rim(p))
      for (let i = 0; i < n; i++) rect(c, x - 4 + 3 * i, y - 1, 2, 4, copper)
      last = site
    }
  },
}

export const forgePaths = { swarm: [halo, ripcord, airRaid], forge: [skipper, glasshouse, demolition] }
