// The two pilots choose independently. Only their starter freight and
// its links are crew-wide. Hull, heat, host and field belong to the pilot.
export const mutations = {
  plain: [
    'Unmodified',
    'Keep your gun in hand and ride as usual.',
    'Your core and upgrades work as always.',
    'A mutation lasts for the entire ride.',
    'Both pilots can choose independently.',
  ],
  arsenal: [
    'Living Arsenal',
    'Two orbiting guns hunt on their own.',
    'Hold fire to focus both and use recoil.',
    'Start with Yellowjack. Wax cells add',
    'a third gun to the orbit.',
  ],
  heart: [
    'Black Hole Heart',
    'Hold fire to gather machines together.',
    'Release to crush them and fling debris.',
    'Start with Saturn. Moons feed debris.',
    'Live wire turns the blast into a grid.',
  ],
  scrap: [
    'Scrap King',
    'Kills and scrap build up six plates.',
    'Kick for nails or block a hit at six.',
    'Start with Lodestone. Lucky pennies',
    'make nails bounce. Redline adds fire.',
  ],
  wraith: [
    'Afterlife',
    'Kick a wreck. Steal flight or a ram.',
    'A stolen body saves you once per ride.',
    'Start with Stowaway. Lamplight makes',
    'host attacks echo from your ghost.',
  ],
  boiler: [
    'Overclock',
    'Fire faster until you blow the boiler.',
    'Jump past half heat for a vent blast.',
    'Start with Bass drum. Handclaps turn',
    'a vent into a spread of burning shot.',
  ],
  echo: [
    'Mirror Twin',
    'A reflection fires across the arena.',
    'Dash without a target to swap places.',
    'Start with Sun glass. Crossfire sends',
    'shards flying. Backfire doubles them.',
  ],
}
export const starters = {
  arsenal: 'wasp',
  heart: 'planet',
  scrap: 'magnet',
  wraith: 'ghost',
  boiler: 'drum',
  echo: 'prism',
}
export const mastery = {
  arsenal: 'Royal guard / Drone copies your gun.',
  heart: 'Big bang / Jump pulls craters inward.',
  scrap: 'Cash out / Catch coins to replate.',
  wraith: 'Spirit gate / Both ends fire in a host.',
  boiler: 'Reprise / Vents replay your gun.',
  echo: 'Lighthouse / Your twin sweeps too.',
}
export const mutationKeys = Object.keys(mutations)
export const mutationIds = Object.keys(starters)
// The original single starting mutation remains the same-seed loadout.
// Only in-run finds need entries in the rank table, including old saves.
export const mutationRank = (p, id) => p.genes?.[id] ?? Number(p.mutation === id)
export const hasMutation = (p, id) => mutationRank(p, id) > 0
export const carried = (p) => mutationIds.filter((id) => hasMutation(p, id))
export const ranks = {
  arsenal: ['Grow an extra orbiting gun.', 'Fourth volleys fire lasers from guns.'],
  heart: ['A second blast follows each collapse.', 'Trap shots and fire them on release.'],
  scrap: ['Each kill builds one more plate.', 'Broken plates launch a returning saw.'],
  wraith: ['Your first kill can provide a host.', 'Land to unleash a swarm of spirits.'],
  boiler: ['Vent at one third heat.', 'Ram enemies while the gun cools.'],
  echo: ['Your swap cuts through machines.', 'Crossfire calls down a glass storm.'],
}
export const ventPoint = (p) => (mutationRank(p, 'boiler') >= 2 ? 1 / 3 : 0.5)
export const links = [
  ['arsenal', 'heart', 'Gravity gun', 'Collapsing wells fire a gun volley.'],
  ['arsenal', 'scrap', 'Nail mill', 'Broken plates plant a nail turret.'],
  ['arsenal', 'wraith', 'Ghost crew', 'Hosts fire through your orbitals.'],
  ['arsenal', 'boiler', 'Flywheels', 'Vents launch returning saws.'],
  ['arsenal', 'echo', 'Double orbit', 'Your twin grows a ring of guns.'],
  ['heart', 'scrap', 'Press', 'Charged wells forge armor plates.'],
  ['heart', 'wraith', 'Soul trap', 'Collapse kills steal a new host.'],
  ['heart', 'boiler', 'Solar flare', 'Vents erupt through your gravity well.'],
  ['heart', 'echo', 'Wormhole', 'Collapses slice across both worlds.'],
  ['scrap', 'wraith', 'Body shop', 'Stolen hosts repair all six plates.'],
  ['scrap', 'boiler', 'Smelter', 'Venting forges two armor plates.'],
  ['scrap', 'echo', 'Shrapnel', 'Shattering armor blasts both sides.'],
  ['wraith', 'boiler', 'Cold start', 'A new host resets heat and cooldown.'],
  ['wraith', 'echo', 'Haunting', 'Hosts attack through your twin.'],
  ['boiler', 'echo', 'Flashback', 'Your twin repeats your vent blast.'],
]
export const mixes = (p, id) =>
  links.filter(([a, b]) => (id === a ? hasMutation(p, b) : id === b && hasMutation(p, a)))

const { sin, cos, PI, min, max, abs } = Math
const violet = '#e5a6ff',
  brass = '#ffbc47',
  teal = '#49f4cd',
  fire = '#ff7048'
const ready = (e) => !e.shroud && e.warn <= 0 && e.hp > 0
export function setupMutations(g) {
  for (const p of g.players) {
    if (!carried(p).length) continue
    p.graft = { heat: 0, lock: 0, last: -1, pulse: 0, arm: 0, podAngles: [] }
    if (hasMutation(p, 'scrap')) p.plating ??= 0
  }
}
export function pods(g, p) {
  const n = 2 + Number(!!g.cargo?.hive) + Number(mutationRank(p, 'arsenal') >= 2)
  return Array.from({ length: n }, (_, i) => {
    const a = g.clock * 3.1 + (i * 2 * PI) / n
    return {
      x: min(g.right ?? g.width - 7, max(g.left ?? 8, p.x + cos(a) * 32)),
      y: min(231, max(g.ceiling, p.y - 5 + sin(a) * 26)),
      a: p.graft.podAngles[i] ?? p.angle,
    }
  })
}
export const reflection = (g, p) => ({
  x: (g.left ?? 8) + (g.right ?? g.width - 8) - p.x,
  y: p.y,
  a: PI - p.angle,
})
// A single trigger owns the temporal echoes and all its projectiles.
// Additional emitters share the normal boss concentration limit.
export function emitters(g, p, a, auto, api) {
  if (hasMutation(p, 'arsenal')) {
    const used = new Set()
    // Use the distance of the first machine under the reticle so the
    // muzzles converge even when a close flyer is between the pods.
    const along = (e) => (e.x - p.x) * cos(a) + (e.y - p.y) * sin(a)
    const focused =
      !auto &&
      api.nearest(
        g,
        p,
        450,
        (e) =>
          ready(e) && along(e) > 0 && Math.abs((e.x - p.x) * sin(a) - (e.y - p.y) * cos(a)) < e.r,
      )
    const range = focused ? along(focused) : 195
    const aimed = { x: p.x + cos(a) * range, y: p.y + sin(a) * range }
    const guns = pods(g, p)
    const volley = guns.map((o, i) => {
      let target
      if (auto) {
        const valid = (e) => ready(e) && !e.vault && !e.heart && !(g.brake && e.boss)
        target =
          api.nearest(g, o, 430, (e) => valid(e) && !used.has(e.uid)) ||
          api.nearest(g, o, 430, valid)
        if (target) used.add(target.uid)
      }
      const dir = target ? api.angle(o, target) : api.angle(o, aimed)
      p.graft.podAngles[i] = dir
      return { ...o, a: dir, power: (auto ? 0.91 : 1.35) / (2 + 0.4 * (guns.length - 2)) }
    })
    if (!hasMutation(p, 'echo')) return volley
    const twin = reflection(g, p)
    return [
      ...volley,
      ...volley.map((o) => ({
        x: api.clamp(twin.x + p.x - o.x, g.left, g.right),
        y: o.y,
        a: PI - o.a,
        power: o.power * 0.58,
        twin: true,
      })),
    ]
  }
  if (hasMutation(p, 'echo'))
    return [
      { x: p.x, y: p.y, a, power: 0.84 },
      { ...reflection(g, p), a: PI - a, power: 0.72, twin: true },
    ]
  return [{ x: p.x, y: p.y, a, power: 1 }]
}

function spray(g, p, o, n, dir, step, d, tint, a, opts = {}) {
  for (let i = 0; i < n; i++) {
    const bearing = dir + (i - (n - 1) / 2) * step
    a.round(g, p, o.x, o.y, bearing, 380, d, 'spark', {
      source: 'mutation',
      life: 1.05,
      tint,
      smart: !!g.m.smart,
      ...opts,
      hits: opts.hits?.slice() || [],
    })
  }
}

// These secondary attacks never call the trigger hooks, and shared
// projectile caps still apply even if both pilots own all six mutations.
function cutLine(g, p, from, to, d, a) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  a.ray(g, from.x, from.y, to.x, to.y, violet)
  for (const e of g.foes) {
    if (!ready(e) || !a.inside(g, e)) continue
    const u = a.clamp(((e.x - from.x) * dx + (e.y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    if (Math.hypot(e.x - from.x - u * dx, e.y - from.y - u * dy) < e.r + 5)
      a.damage(g, e, d, p, 'splice')
  }
}
function possess(g, p, e, a) {
  p.host = e.kind
  p.hostFly = !!e.fly
  if (hasMutation(p, 'scrap')) plate(g, p, 6, a)
  if (hasMutation(p, 'boiler')) {
    p.graft.heat = p.graft.lock = 0
  }
  a.pop(g, p.x, p.y - 26, p.hostFly ? 'HOLD JUMP' : 'RAM', violet)
  a.ring(g, p.x, p.y, 23, violet)
}
function delayed(g, p, s, a) {
  if (s.rebound && g.clock >= s.rebound.at) {
    const { x, y, r, d } = s.rebound
    s.rebound = null
    if (x >= g.cam - 10) a.explosion(g, p, x, y, r, d)
  }
  if (s.repeat && g.clock >= s.repeat.at) {
    const { x, y, d } = s.repeat
    s.repeat = null
    if (x >= g.cam - 10) a.explosion(g, p, x, y, 77, d)
  }
  const turret = s.turret
  if (turret) {
    if (turret.x < g.cam - 10 || g.clock >= turret.end) s.turret = null
    else if (g.clock >= turret.next) {
      turret.next = g.clock + 0.26
      const e = a.nearest(g, turret, 270, ready)
      if (e)
        spray(g, p, turret, 1, a.angle(turret, e), 0, 15, brass, a, { through: 1, smart: true })
    }
  }
  if (s.lock && mutationRank(p, 'boiler') === 3 && !(s.ram > g.clock)) {
    const e = a.nearest(g, p, 17, ready)
    if (e && abs(p.vx) > 90) {
      s.ram = g.clock + 0.26
      a.damage(g, e, 42, p, 'ram')
      p.inv = max(p.inv, 0.13)
      a.ring(g, p.x, p.y, 26, fire)
    }
  }
}

function collapse(g, p, s, a) {
  const hole = s.hole
  s.hole = null
  if (!hole || hole.x < g.cam || hole.x > g.right + 6) return
  const mass = min(1, hole.charge)
  const radius = 34 + mass * 52
  a.ring(g, hole.x, hole.y, radius, violet)
  a.burst(g, hole.x, hole.y, violet, 12)
  a.sound(g, 'cutout', hole.x)
  const arc = g.m.chain
  let last = hole
  for (const e of g.foes) {
    if (!ready(e) || !a.inside(g, e)) continue
    if (a.dist(e, hole) < radius + e.r + (arc ? 44 : 0)) {
      a.damage(g, e, 8 + mass * (arc ? 54 : 38), p, 'collapse')
      if (arc) a.ray(g, last.x, last.y, e.x, e.y, teal)
      last = e
    }
  }
  if (mutationRank(p, 'heart') >= 2)
    s.rebound = { x: hole.x, y: hole.y, r: radius, d: 12 + mass * 21, at: g.clock + 0.35 }
  if (hole.caught)
    spray(g, p, hole, hole.caught, p.angle, 0.43, 22, teal, a, { smart: true, banks: 1 })
  if (mass >= 0.45) {
    if (hasMutation(p, 'scrap')) plate(g, p, 1, a)
    if (hasMutation(p, 'echo')) {
      const twin = { x: g.left + g.right - hole.x, y: hole.y }
      a.ring(g, twin.x, twin.y, 27, violet)
      cutLine(g, p, hole, twin, 32, a)
    }
    if (hasMutation(p, 'arsenal')) {
      const target = a.nearest(g, hole, 380, ready)
      const n = pods(g, p).length
      spray(g, p, hole, n, target ? a.angle(hole, target) : p.angle, 0.36, 17, teal, a, {
        smart: true,
        through: 1,
      })
    }
    const n = 3 + (g.cargo?.planet || 0) + (g.cargo?.comet || 0)
    spray(g, p, hole, n, p.angle, (2 * PI) / n, 9 + mass * 4, violet, a, {
      smart: true,
      banks: g.m.bounce ? 1 : 0,
    })
  }
}
// Both gravity fields keep warning lanes fixed and leave landing room for
// either pilot. A grounded machine can slide but must stay on its track.
export function pullMachine(g, e, o, step, a) {
  if (e.wind || e.ram || e.boss || e.elite || e.object || e.heart || e.backfire || e.foreman) return
  const x = a.clamp(e.x + (o.x - e.x) * step, g.left, g.right)
  const y = e.fly ? e.y + (o.y - e.y) * step : e.y
  if (g.players.some((q) => q.hp && abs(q.x - x) < e.r + 20 && abs(q.y - y) < e.r + 21)) return
  e.x = x
  e.y = y
}
export const canTrapShots = (g) => !g.show && !g.brake && !g.finale && !g.guardian
export const trappableShot = (b) => !b.remove && !b.reply && !b.heavy && !b.piercing
function gravity(g, p, s, u, a) {
  const o = s.hole
  if (!o) return
  if (!u.fire && !p.fireBuf && !(o.autoUntil > g.clock)) {
    collapse(g, p, s, a)
    return
  }
  o.charge = min(1, o.charge + a.dt * 0.62)
  const r = 84 + 50 * o.charge
  if (mutationRank(p, 'heart') === 3 && canTrapShots(g)) {
    for (const b of g.enemy) {
      if (o.caught >= 5) break
      if (trappableShot(b) && a.dist(o, b) < r * 0.48) {
        b.remove = true
        o.caught = (o.caught || 0) + 1
        a.ray(g, b.x, b.y, o.x, o.y, teal)
      }
    }
  }
  for (const e of g.foes) {
    if (!ready(e) || !a.inside(g, e) || a.dist(o, e) > r + e.r) continue
    pullMachine(g, e, o, a.dt * (2.7 + 2 * o.charge), a)
  }
  if (o.charge >= 1) collapse(g, p, s, a)
}

function plate(g, p, n, a) {
  const next = min(6, p.plating + n)
  if (next === 6 && p.plating < 6) {
    a.ring(g, p.x, p.y, 21, brass)
    a.sound(g, 'pickup', p.x)
  }
  p.plating = next
}
function shatter(g, p, a) {
  const n = p.plating
  if (!n) return
  p.plating = 0
  if (hasMutation(p, 'arsenal'))
    p.graft.turret = { x: p.x, y: p.y - 9, next: g.clock, end: g.clock + 0.45 + n * 0.24 }
  if (hasMutation(p, 'echo')) {
    const twin = reflection(g, p)
    a.explosion(g, p, twin.x, twin.y, 41 + 5 * n, 9 + 6 * n)
    spray(g, p, twin, n, twin.a, 0.41, 14, brass, a, { smart: true })
  }
  if (mutationRank(p, 'scrap') === 3)
    a.round(g, p, p.x, p.y, p.angle, 304, 36, 'saw', {
      source: 'scrapsaw',
      r: 8,
      boomer: true,
      banks: 2,
      through: 4,
    })
  const c = g.cargo || {}
  const count = n + (c.coin || 0)
  spray(g, p, p, count, p.angle, (2 * PI) / count, 15 + (g.m.hot ? 7 : 0), brass, a, {
    banks: min(3, (c.coin || 0) + (g.m.bounce ? 1 : 0)),
    smart: true,
    through: g.m.pierce ? 2 : 0,
  })
  a.explosion(g, p, p.x, p.y, 34 + 7 * n, n * 7)
  if (g.m.hot)
    for (const e of g.foes)
      if (ready(e) && a.inside(g, e) && a.dist(e, p) < 72 + e.r) {
        e.litBy = p
        e.burn = 2.2
      }
}
function vent(g, p, s, a, overheat) {
  const n = g.cargo?.clap || 0
  const power = s.heat
  // The jump vent can be followed by a fresh shot on the same tick.
  s.ventedAt = g.clock
  s.heat = 0
  s.lock = overheat ? 1.12 : 0
  a.explosion(g, p, p.x, p.y, 45 + 61 * power, (overheat ? 88 : 51) * power)
  if (hasMutation(p, 'scrap')) plate(g, p, 2, a)
  if (hasMutation(p, 'echo')) {
    const twin = reflection(g, p)
    a.ring(g, twin.x, twin.y, 38, fire)
    s.repeat = { x: twin.x, y: twin.y, d: 42 * power, at: g.clock + 0.22 }
  }
  if (hasMutation(p, 'arsenal'))
    for (const gun of pods(g, p)) {
      a.round(g, p, gun.x, gun.y, a.angle(p, gun), 320, 17, 'saw', {
        r: 6,
        through: 2,
        boomer: true,
        banks: 1,
        source: 'flywheel',
      })
    }
  if (s.hole) {
    const hole = s.hole
    hole.charge = 1
    collapse(g, p, s, a)
    spray(g, p, hole, 6, p.angle, PI / 3, 14, fire, a, { banks: 1 })
  }
  if (n || g.m.ember) {
    const amount = 4 + n + (g.cargo?.drum || 0)
    for (let j = 0; j < amount; j++)
      a.round(g, p, p.x, p.y, p.angle + (j - (amount - 1) / 2) * 0.44, 318, 13, 'forge', {
        source: 'vent',
        gravity: 177,
        smart: !!g.m.smart,
        banks: g.m.bounce ? 1 : 0,
        r: 3,
      })
  }
  if (!overheat) {
    p.vy -= 68 + power * 55
    p.cut = true
    a.effect(g, 'trail', p.x, p.y, fire, 1, 0.18)
  } else a.pop(g, p.x, p.y - 22, 'VENTING', fire)
}

function hostAttack(g, p, s, a) {
  const wing = p.hostFly
  const o = wing ? a.nearest(g, p, 304, ready) : a.nearest(g, p, 15, ready)
  if (!o || (!wing && abs(p.vx) < 107 && !p.dash)) return
  s.hostReady = g.clock + (wing ? 0.86 : 0.52)
  const dir = a.angle(p, o)
  if (wing) spray(g, p, p, 2, dir, 0.52, 12, violet, a, { smart: true })
  else {
    a.ring(g, p.x, p.y, 30, violet)
    a.damage(g, o, g.m.skate ? 55 : 39, p, 'ram')
    p.inv = max(p.inv, 0.14)
  }
  if (hasMutation(p, 'arsenal'))
    for (const gun of pods(g, p))
      spray(g, p, gun, 1, a.angle(gun, o), 0, 13, violet, a, { smart: true })
  if (hasMutation(p, 'echo')) {
    const twin = reflection(g, p)
    const victim = a.nearest(g, twin, 300, ready)
    if (victim) cutLine(g, p, twin, victim, 29, a)
  }
  const post = g.boxcars?.[p.id]?.ghost
  if (post && g.cargo?.lantern)
    spray(g, p, post, 2 + g.cargo.ghost, a.angle(post, o), 0.45, 10, violet, a, { smart: true })
}

export function secondLife(g, p, a) {
  if (!hasMutation(p, 'wraith') || !p.host || p.spentHost) return false
  p.spentHost = true
  p.hp = min(2, p.max)
  p.inv = 1.35
  a.ring(g, p.x, p.y, 36, violet)
  a.pop(g, p.x, p.y - 27, 'AFTERLIFE', violet)
  a.sound(g, 'heal', p.x)
  return true
}
// Called only after a spring was spent, including a paid empty dash.
export function mutateKick(g, p, target, a) {
  if (hasMutation(p, 'scrap')) shatter(g, p, a)
  if (hasMutation(p, 'wraith') && target && !target.hp && !target.boss && !target.object) {
    possess(g, p, target, a)
  }
  if (hasMutation(p, 'echo') && !target) {
    const other = reflection(g, p)
    // Keep the landing inside the current car and before the first closed gate.
    const dest = a.clamp(other.x, g.left, g.right)
    if (mutationRank(p, 'echo') >= 2) cutLine(g, p, p, other, 51, a)
    a.effect(g, 'zip', p.x, p.y, violet, 1, 0.2, dest, p.y)
    p.x = dest
    p.vx *= -1
    p.ground = false
    p.stand = null
  }
}
export const mutationHooks = {
  tick(g, p, u, a) {
    const s = p.graft
    if (!s) return
    delayed(g, p, s, a)
    s.pulse = max(0, s.pulse - a.dt)
    if (hasMutation(p, 'heart')) gravity(g, p, s, u, a)
    if (hasMutation(p, 'boiler')) {
      s.lock = max(0, s.lock - a.dt)
      if (!u.fire && g.clock - s.last > 0.32) s.heat = max(0, s.heat - a.dt * 0.51)
    }
    if (hasMutation(p, 'wraith') && p.host) {
      if (p.hostFly && u.hold && !p.slam) {
        p.vy = min(p.vy, max(-155, p.vy - 15))
        p.cut = true
      }
      if (!(s.hostReady > g.clock)) hostAttack(g, p, s, a)
    }
  },
  fire(g, p, b, a) {
    const s = p.graft
    if (!s || b.echo) return
    if (mutationRank(p, 'arsenal') === 3 && p.shots % 4 === 3) {
      const guns = pods(g, p)
      for (let i = 0; i < guns.length; i++) {
        const foe = a.nearest(g, guns[i], 256, ready)
        cutLine(g, p, guns[i], foe || guns[(i + 1) % guns.length], 14, a)
      }
    }
    if (hasMutation(p, 'heart')) {
      const hit = a.nearest(g, p, 186, (e) => ready(e) && cos(a.angle(p, e) - b.a) > 0.94)
      if (!s.hole)
        s.hole = {
          x: a.clamp(hit?.x ?? p.x + cos(b.a) * 112, g.left, g.right),
          y: a.clamp(hit?.y ?? p.y + sin(b.a) * 112, g.ceiling, 231),
          charge: 0,
        }
      if (b.auto) s.hole.autoUntil = g.clock + 0.48
      else s.hole.autoUntil = 0
      s.hole.charge += min(0.26, b.k / 1220)
      a.ray(g, p.x, p.y, s.hole.x, s.hole.y, violet)
    }
    if (hasMutation(p, 'boiler')) {
      s.last = g.clock
      const growth = b.cd * 0.33
      b.cd /= 1 + s.heat * 1.85
      s.heat = b.auto ? min(0.96, s.heat + growth) : s.heat + growth
      if (s.heat >= 1) vent(g, p, s, a, true)
    }
  },
  jump(g, p, a) {
    if (hasMutation(p, 'boiler') && p.graft.heat >= ventPoint(p)) vent(g, p, p.graft, a, false)
  },
  land(g, p, vy, a) {
    if (mutationRank(p, 'wraith') === 3 && p.host && vy > 112 && !(p.graft.swarm > g.clock)) {
      p.graft.swarm = g.clock + 0.66
      spray(g, p, p, 5, -PI / 2, 0.63, 17, violet, a, { smart: true, through: 1 })
    }
  },
  hit(g, b, e, a) {
    const p = b.p
    if (!hasMutation(p, 'echo') || !b.volley) return
    const key = 'cross' + e.uid
    const mark = b.volley[key] || 0
    if (mark === 3) return
    b.volley[key] = mark | (b.reflected ? 2 : 1)
    if (b.volley[key] === 3 && !p.graft.pulse) {
      p.graft.pulse = 0.36
      const n = (2 + (g.cargo?.prism || 0)) * (g.m.mirror ? 2 : 1)
      spray(g, p, e, n, -PI / 2, (2 * PI) / n, 10, violet, a, {
        smart: true,
        hits: [e.uid],
        banks: g.cargo?.lens ? 2 : 0,
      })
      if (mutationRank(p, 'echo') === 3) {
        for (let i = -2; i <= 2; i++)
          spray(
            g,
            p,
            { x: a.clamp(e.x + i * 24, g.left, g.right), y: g.ceiling + 10 },
            1,
            PI / 2,
            0,
            18,
            violet,
            a,
            { smart: true, through: 1 },
          )
      }
      a.ring(g, e.x, e.y, 20, violet)
    }
  },
  kill(g, p, e, src, a) {
    if (e.boss || e.object) return
    if (hasMutation(p, 'scrap'))
      plate(g, p, (e.elite ? 2 : 1) + Number(mutationRank(p, 'scrap') >= 2), a)
    if (
      hasMutation(p, 'wraith') &&
      (src === 'collapse' || (!p.host && mutationRank(p, 'wraith') >= 2))
    )
      possess(g, p, e, a)
  },
  collect(g, p, item, a) {
    if (!hasMutation(p, 'scrap')) return
    if (['coin', 'ore', 'mail', 'bag'].includes(item.kind))
      plate(g, p, item.kind === 'coin' ? 1 : 3, a)
  },
  hurt(g, p, x, a) {
    if (!hasMutation(p, 'scrap') || p.plating < 6) return
    p.inv = 0.7
    shatter(g, p, a)
    return true
  },
}
