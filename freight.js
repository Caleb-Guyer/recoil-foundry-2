import { stockItems, stockPairs, setupStock } from './stock.js'
import { boxItems, boxPairs } from './boxcars.js'
import { pace } from './pursuit.js'
// The locker has its own manifest. Looking at it (or passing it) never
// draws a number from the combat, route or ticket random streams.
export const freightItems = {
  fuse: ['Firecracker', 'Kills set off chain blasts.'],
  whistle: ['Night train', '3 kills call a ghost train.'],
  fork: ['Tuning fork', 'Every third volley hit arcs.'],
  wheel: ['Sawtooth', 'Move to load saw volleys.'],
  boot: ['Steam heel', 'Jump to leave steam jets.'],
  moth: ['Silk wing', 'Land to launch a swarm.'],
  ...stockItems,
  ...boxItems,
}
export const freightPairs = [
  ['fuse', 'whistle', 'Boiler room', 'Train hits throw burning cinders.'],
  ['fork', 'wheel', 'Live rail', 'Charged saws arc between machines.'],
  ['boot', 'moth', 'Updraft', 'Steam jets launch homing moths.'],
  ...stockPairs,
  ...boxPairs,
]
const manifest = Object.keys(freightItems)
const { abs, min, max, hypot, round, PI } = Math
const lilac = '#dfafff'
const specialists = ['jelly', 'wisp', 'rotor', 'fox', 'spore', 'geode']
const goldFire = '#ff9c5d'
export const holdSeconds = [2.1, 2.8, 3.2]
export const code = (seed, n) => {
  let z = seed ^ Math.imul(n, 0x9e3779b9)
  z = Math.imul(z ^ (z >>> 16), 0x7feb352d)
  z = Math.imul(z ^ (z >>> 15), 0x846ca68b)
  return (z ^ (z >>> 16)) >>> 0
}

function offers(g, seed) {
  // Two matching stamps and a related piece. Reroute maxed stacks
  // before the locker appears, including within this very manifest.
  const bag = { ...g.cargo }
  const first = seed % manifest.length
  return [first, first, first ^ 1].map((start) => {
    for (let i = 0; i < manifest.length; i++) {
      const id = manifest[(start + i) % manifest.length]
      if ((bag[id] || 0) >= 4) continue
      bag[id] = (bag[id] || 0) + 1
      return id
    }
    return 'scrap'
  })
}

export function linkFor(g, id) {
  const pair = freightPairs.find(([l, r]) => l === id || r === id)
  if (!pair || !g.cargo) return
  const [a, b] = pair
  if (g.cargo[a === id ? b : a]) return pair
}
// A fourth copy only evolves a linked pair. A missing partner also
// completes a 4+1, while adding a fifth copy to an evolution does nothing.
export function nextEvolution(g, id) {
  const pair = linkFor(g, id)
  if (!pair) return -1
  const [a, b] = pair
  const copies = (g.cargo[a] || 0) + (g.cargo[b] || 0)
  return copies === 3 || (copies >= 4 && !g.cargo[id]) ? freightPairs.indexOf(pair) : -1
}
// A cleared arena or escape pays at the counter. The three slots bias
// toward finishing a pair, stacking up, or opening a fresh family.
export function waybills(g) {
  if (g.practice || !(g.arena || g.job === 'escape')) return []
  const bag = g.cargo || {}
  const pool = manifest.filter((id) => (bag[id] || 0) < 4)
  const order = [(id) => !bag[id] && linkFor(g, id), (id) => bag[id], (id) => !bag[id]]
  return order.map((w, i) => {
    if (!pool.length) return 'scrap'
    const best = pool.filter(w)
    const upgrades = best.filter((id) => nextEvolution(g, id) >= 0)
    const choices = upgrades.length ? upgrades : best.length ? best : pool
    const id = choices[code(g.seed, 17 * g.level + i) % choices.length]
    pool.splice(pool.indexOf(id), 1)
    return id
  })
}
export function loadCargo(g, id) {
  if (!id) return
  if (id === 'scrap' || g.cargo?.[id] >= 4) g.scrap += 6
  else {
    const bag = (g.cargo ??= {})
    bag[id] = (bag[id] || 0) + 1
  }
}

export function setupFreight(g) {
  setupStock(g)
  g.boxcars = []
  g.freight = null
  g.nextLocker = null
  g.freightFX = []
  g.freightKills = 0
  for (const p of g.players) p.rig = { turn: 0, cycle: 0, air: 0, travel: 0, stamp: 0, x: p.x }
  if (g.arena || g.job === 'escape') return
  const seed = code(g.seed, g.level)
  const cars = round((g.width - 80) / 448)
  const car = g.level === 1 ? 1 : 1 + (code(seed, 17) % (cars >= 6 ? cars - 4 : cars - 2))
  g.freight = locker(g, seed, car)
  if (cars >= 6) {
    const next = code(seed, 301)
    g.nextLocker = locker(g, next, car + 2 + (next % (cars - car - 3))) || null
    if (!g.freight) {
      g.freight = g.nextLocker
      g.nextLocker = null
    }
  }
}
function locker(g, seed, car) {
  const sites = g.tiles.filter((t) => {
    if (t.x < car * 448 || t.x >= (car + 1) * 448 || t.elevator || t.y < 85 || t.y > 186)
      return false
    const x = t.x + t.w / 2
    return (
      g.drops.every(
        (d) => !['key', 'mail'].includes(d.kind) || abs(x - d.x) >= 40 || abs(t.y - d.y) >= 36,
      ) && g.gates.every((d) => d.x - x > 75 || x - d.x > 38)
    )
  })
  if (!sites.length) return null
  const site = sites[code(seed, 23) % sites.length]
  const loot = offers(g, seed)
  return {
    x: round(site.x + site.w / 2),
    y: site.y - 30,
    seed,
    loot,
    prize: loot[0],
    charge: 0,
    phase: 0,
    heat: 0,
    active: false,
    near: false,
    time: 0,
    flash: 0,
    alarm: 0,
    cut: 0,
    gap: 0,
  }
}

// Only send a finite number of trainside patrols. Telegraph at a
// distance inside the unlocked car, away from either pilot. A busy
// screen defers a wave rather than banking multiple waves at once.
function patrol(g, f, pilots, api, spawn) {
  const heat = f.heat
  if (
    f.alarm >= heat ||
    !heat ||
    g.raidEvent ||
    g.pressure?.fuse ||
    g.pressure?.event ||
    g.enemy.length > 7 ||
    (g.mod === 'storm' && g.mortar < 1) ||
    (g.incident?.t > 0 && g.incident.t < 1)
  )
    return
  const n = g.foes.filter((e) => !e.object && e.hp > 0 && api.inside(g, e)).length
  const level = pace(g)
  const room = min((pilots.length === 2 ? 7 : 5) - n, heat + (level >= 6 ? 1 : 0))
  if (room <= 0) return
  const spots = []
  const right = min(g.right - 24, g.cam + 478),
    left = max(g.cam + 32, g.left + 24)
  for (let x = left; x <= right; x += 20) {
    const space = min(...pilots.map((p) => abs(x - p.x)))
    if (space >= 88 && abs(f.x - x) < 326) spots.push({ x, space })
  }
  if (!spots.length) return
  const seed = code(f.seed, heat)
  const types =
    heat === 1
      ? ['wasp', 'hound', 'kite']
      : heat === 2
        ? ['gunner', 'kite', 'hound', 'wasp']
        : ['bull', 'gunner', 'kite', 'mole']
  const rng = g.rng
  g.rng = seed
  for (let i = 0; i < room && spots.length; i++) {
    const rightSide = (seed + i) % 2 === 0
    const score = (s) => s.space + (s.x > f.x === rightSide ? 225 : 0)
    const { x } = spots.reduce((a, b) => (score(a) > score(b) ? a : b))
    const expert = (level >= 3 && i === 0 && heat > 1) || (level >= 9 && i === 1)
    const pool =
      g.job === 'bridge'
        ? expert
          ? specialists.slice(0, 3)
          : ['kite', 'wasp']
        : expert
          ? specialists
          : types
    const kind = pool[code(seed, i + 7) % pool.length]
    const y = kind === 'wasp' || kind === 'kite' ? 85 + (code(seed, i + 10) % 83) : undefined
    const e = spawn(g, kind, x, y)
    e.freight = true
    if (level >= 6 && i === 0) e.veteran = true
    e.warn = 0.86 + i * 0.31
    e.cd = 0.46 + i * 0.15
    for (let j = spots.length - 1; j >= 0; j--) if (abs(spots[j].x - x) < 56) spots.splice(j, 1)
  }
  g.rng = rng
  f.alarm = heat
  api.sound(g, 'warning', f.x)
}

// Cutter cables only cross the active circle. A short dodge outside
// always works, even if a teammate keeps the motor running.
function cutters(g, f, pilots, a) {
  const c = f.cable
  if (c) {
    if ((c.left -= a.dt) > 0) return
    a.sound(g, 'slam', f.x)
    a.effect(g, 'zip', c.x, c.y, '#ff5337', 2, 0.14, c.X, c.Y)
    for (const p of pilots) {
      const along = (p.x - f.x) * c.nx + (p.y - f.y) * c.ny
      if (abs(along - c.offset) < 10 && a.dist(p, f) <= 74) a.hurt(g, p, f.x, 1, 'Locker cable')
    }
    f.cable = null
    return
  }
  if (
    !f.near ||
    f.heat < 2 ||
    f.cut >= f.heat ||
    f.time > 5.01 ||
    (g.raid && g.raidAt < g.clock + 1.1) ||
    g.blasts.some((b) => !b.p) ||
    g.pressure?.event ||
    g.pressure?.fuse ||
    g.raidEvent ||
    g.enemy.length > 9 ||
    (g.mod === 'storm' && g.mortar < 1.2)
  )
    return
  const target = pilots.filter((p) => a.dist(p, f) <= 74)[0]
  if (!target) return
  const count = code(f.seed, 85) % 4
  const theta = ((count + (f.heat === 3 ? 1 : 0)) * PI) / 4
  const nx = Math.cos(theta),
    ny = Math.sin(theta)
  const offset = a.clamp((target.x - f.x) * nx + (target.y - f.y) * ny, -62, 62)
  const w = Math.sqrt(74 * 74 - offset * offset)
  const x = f.x + nx * offset,
    y = f.y + ny * offset
  f.cable = {
    x: x - w * ny,
    y: y + w * nx,
    X: x + w * ny,
    Y: y - w * nx,
    nx,
    ny,
    offset,
    left: 0.98,
  }
  f.cut = f.heat
  a.sound(g, 'warning', f.x)
}

export function tickFreight(g, api, spawn) {
  const f = g.freight
  if (!f) return
  f.flash = max(0, f.flash - api.dt)
  if (f.x + 74 < g.cam || (g.nextLocker && f.phase === 3 && !f.flash && f.x < g.cam)) {
    g.freight = g.nextLocker || null
    g.nextLocker = null
    if (g.freight) {
      g.freight.loot = offers(g, g.freight.seed)
      g.freight.prize = g.freight.loot[0]
    }
    return
  }
  if (f.phase === 3) return
  if (g.gates.some((d) => !d.open && d.x < f.x)) return
  const pilots = g.players.filter((p) => p.hp > 0)
  f.near = pilots.some((p) => api.dist(f, p) <= 74)
  // Flying through never trips an alarm. A pilot can hand off to a
  // partner, but the clock never advances twice for the same frame.
  if (!f.near) {
    if (!f.active && (f.gap += api.dt) > 0.36) f.charge = 0
    if (f.cable) cutters(g, f, pilots, api)
    return
  }
  f.gap = 0
  f.charge = min(1, f.charge + api.dt / holdSeconds[f.phase])
  if (f.active) {
    f.time += api.dt
    f.heat = f.time < 1.55 ? 1 : f.time < 3.74 ? 2 : 3
    patrol(g, f, pilots, api, spawn)
    cutters(g, f, pilots, api)
  }
  if (f.charge < 1 - 1e-7) return
  const id = f.prize
  f.evolution = nextEvolution(g, id)
  loadCargo(g, id)
  f.phase++
  f.last = id
  f.prize = f.loot[f.phase] || id
  f.charge = 0
  f.flash = 1.25
  f.active = f.phase < 3
  if (f.phase === 1) {
    f.heat = 1
    patrol(g, f, pilots, api, spawn)
  }
  api.ring(g, f.x, f.y, 33, lilac)
  api.burst(g, f.x, f.y, lilac, 8)
  api.sound(g, 'pickup', f.x)
}

// Cargo can feed ordinary on-kill effects. Secondary hits never create a
// new trigger pull. Every train car and every jet can hit a target once.
const valid = (e) => !e.object && !e.shroud && e.warn <= 0 && e.hp > 0
function schedule(g, p, type, x, y, life, delay, extra = {}) {
  if (g.freightFX.length >= 36) return
  g.freightFX.push({ owner: p.id, type, x, y, life, t: -delay, seen: [], ...extra })
}
export const freightHooks = {
  kill(g, p, e, src, a) {
    const m = g.cargo
    if (!m || e.boss || e.object) return
    if (m.fuse) schedule(g, p, 'fuse', e.x, e.y, 0.19, 0.055, { n: m.fuse })
    if (m.whistle && ++g.freightKills % 3 === 0) {
      const dir = p.face || 1
      for (let i = 0; i < m.whistle; i++)
        schedule(g, p, 'train', dir === 1 ? g.cam - 18 : g.cam + 530, e.y, 1.1, i * 0.068, {
          dir,
          lead: i === 0,
        })
      a.sound(g, 'whistle', e.x)
    }
  },
  hit(g, b, e, a) {
    const n = g.cargo?.fork
    if (!n || e.object || !b.volley || b.extra || b.volley.tuned) return
    b.volley.tuned = true
    if (b.source !== 'sprocket' && ++b.p.rig.turn % 3 !== 0) return
    let origin = e
    const chain = new Set([e.uid])
    for (let i = 0; i <= n; i++) {
      const target = a.nearest(g, origin, 125 + 30 * n, (q) => valid(q) && !chain.has(q.uid))
      if (!target) break
      chain.add(target.uid)
      a.ray(g, origin.x, origin.y, target.x, target.y, lilac)
      a.damage(g, target, 18 + 6 * n, b.p, 'fork')
      origin = target
    }
  },
  jump(g, p, a) {
    if (!g.cargo?.boot || g.clock < p.rig.stamp) return
    p.rig.stamp = g.clock + 0.46
    for (let i = 0; i < g.cargo.boot; i++) {
      const x = p.x + i * p.face * 32
      if (x >= g.left && x <= g.right) schedule(g, p, 'steam', x, p.y + 9, 0.38, i * 0.074)
    }
  },
  land(g, p, vy, a) {
    const n = g.cargo?.moth
    if (!n || p.rig.air < 0.22 || g.clock < p.rig.cycle) return
    p.rig.cycle = g.clock + 0.54
    const count = n + (p.rig.air >= 0.62 ? 2 : 1)
    for (let i = 0; i < count; i++) {
      const angle = -PI / 2 + (i - (count - 1) / 2) * 0.62
      a.round(g, p, p.x, p.y - 7, angle, 273, 14, 'moth', {
        smart: true,
        source: 'moth',
        life: 1.7,
      })
    }
  },
  tick(g, p, u, a) {
    if (!g.cargo) return
    const q = p.rig
    q.air = p.ground ? 0 : q.air + a.dt
    if (g.cargo.wheel && q.travel < 146) {
      q.travel += min(9, abs(p.x - q.x))
      if (q.travel >= 146) a.ring(g, p.x, p.y, 15, lilac)
    }
    q.x = p.x
  },
  fire(g, p, info, a) {
    const n = g.cargo?.wheel
    if (!n || info.echo || p.rig.travel < 146) return
    p.rig.travel = 0
    for (let i = 0; i < n; i++) {
      const angle = info.a + (i - (n - 1) / 2) * 0.22
      a.round(g, p, p.x, p.y, angle, 416, 20, 'saw', {
        r: 5,
        through: 2,
        boomer: true,
        source: 'sprocket',
        volley: {},
        life: 0.76,
      })
    }
  },
}

// Effects spawned by a kill during this pass start on the next step.
// Resolve after movement, once per simulation step, even with two pilots.
export function tickCargo(g, a) {
  const jobs = g.freightFX
  if (!jobs?.length) return
  const count = jobs.length
  for (let i = 0; i < count; i++) {
    const z = jobs[i],
      p = g.players[z.owner]
    z.t += a.dt
    if (z.t < 0) continue
    if (z.type === 'steam' && !z.sent && g.cargo.moth) {
      z.sent = true
      a.round(g, p, z.x, z.y - 6, -PI / 2, 315, 17, 'moth', {
        smart: true,
        source: 'moth',
        life: 1.35,
      })
    }
    if (z.type === 'train') z.x += z.dir * 568 * a.dt
    if (z.type === 'fuse') {
      if (z.t < z.life) continue
      a.ring(g, z.x, z.y, 55 + 16 * z.n, lilac)
      a.burst(g, z.x, z.y, lilac, 6)
    }
    for (const e of g.foes) {
      if (!valid(e) || !a.inside(g, e) || z.seen.includes(e.uid)) continue
      const dx = abs(e.x - z.x),
        dy = z.y - e.y
      const hit =
        z.type === 'train'
          ? dx < e.r + 17 && abs(dy) < e.r + 9
          : z.type === 'fuse'
            ? hypot(dx, dy) < 55 + 16 * z.n + e.r
            : dx < e.r + 12 && dy > -e.r - 4 && dy < e.r + 90 * min(1, z.t / 0.14)
      if (!hit) continue
      z.seen.push(e.uid)
      const power = z.type === 'fuse' ? 30 + z.n * 11 : z.type === 'train' ? 49 : 32
      a.damage(g, e, power, p, 'freight')
      if (z.type === 'train' && g.cargo.fuse && !z.sparks) {
        z.sparks = true
        for (const side of [-1, 1])
          a.round(g, p, e.x, e.y, (side * PI) / 2, 330, 18, 'spark', {
            smart: true,
            hits: [e.uid],
            source: 'cinder',
            tint: goldFire,
          })
      }
    }
  }
  g.freightFX = jobs.filter((z) => z.t < z.life)
}
