import { allBosses as bosses } from './catalog.js'
import { clamp, gold, mint } from './ink.js'
export { drawNightCrew, drawNightField } from './night-crew-art.js'

const { abs, hypot, sin, cos, sign, min, max, floor, PI } = Math
export const nightCrew = {
  ripper: { name: 'Rail Shears', lead: 0.8, active: 0.42 },
  manta: { name: 'Glass Manta', lead: 0.98, active: 0.1 },
  cinder: { name: 'Cinder Jack', lead: 0.86, active: 0 },
  locksmith: { name: 'Locksmith', lead: 0.9, active: 0.4 },
}
const ground = ['ripper', 'cinder']
const air = ['manta', 'locksmith']
const stock = ['wasp', 'kite', 'hound', 'gunner', 'mole', 'bull']

// Refit one regular chassis per car. Never reroll a roster, edit a stat
// or commandeer a scripted role. A rehearsal owns its entire opening car.
export function setupNightCrew(g) {
  g.nightWatch = null
  if (
    !g.loop ||
    g.practice ||
    g.siding ||
    g.guardian ||
    g.approach ||
    bosses.includes(g.job) ||
    ['salvo', 'pulse', 'escape', 'duel'].includes(g.job)
  )
    return
  const cars = new Map()
  for (const e of g.foes) {
    if (
      e.hp <= 0 ||
      !stock.includes(e.kind) ||
      e.boss ||
      e.object ||
      e.elite ||
      e.hunter ||
      e.cart ||
      e.foreman ||
      e.ore ||
      e.lamp ||
      e.warn > 0 ||
      e.uid === g.rivalStrike?.uid ||
      e.uid === g.foremanId ||
      g.gates.some((gate) => gate.target === e)
    )
      continue
    const car = g.arena ? 0 : floor(e.x / 448)
    if (!car && (g.foremanId || g.rivalStrike)) continue
    if (!cars.has(car)) cars.set(car, [])
    cars.get(car).push(e)
  }
  if (!cars.size) return
  const offset = g.level + g.loop + (g.seed >>> 8)
  let wing = offset,
    track = offset >> 2
  for (const [car, group] of cars) {
    const flying = (offset + car) % 2 === 0
    const e = group.find((q) => q.fly === flying) || group[0]
    e.night = e.fly ? air[wing++ % 2] : ground[track++ % 2]
    // Its own kickable fuse replaces the generic veteran wreck fuse.
    e.veteran = false
    e.cd = 0.14 + (e.uid % 4) * 0.04
  }
  g.nightWatch = { attack: null, next: 0 }
}

function nearest(crew, e) {
  let best,
    range = Infinity
  for (const p of crew)
    if (p.hp > 0) {
      const d = hypot(p.x - e.x, p.y - e.y)
      if (d < range) {
        best = p
        range = d
      }
    }
  return best
}

export function updateNightCrew(g, e, living, a) {
  const dt = a.dt * (e.ice ? 0.46 : 1)
  e.time += dt
  if (e.mode === 'night') return
  const p = nearest(living, e)
  if (!p) return
  e.awake = true
  e.cd = max(0, e.cd - dt * (g.mod === 'fast' ? 1.25 : 1))
  const t = e.time
  const side = sign(e.x - p.x) || -e.face
  let x, y, speed
  switch (e.night) {
    case 'ripper':
      x = p.x + side * 44
      y = e.ground
      speed = cos(t * 6) > 0 ? 188 : 42
      break
    case 'cinder':
      x = p.x + side * 154
      y = e.ground - 44 * max(0, sin(t * 5))
      speed = 104
      break
    case 'manta':
      x = p.x + side * 110 + 57 * sin(t * 3)
      y = 95 + 43 * cos(t * 3)
      speed = 142
      break
    case 'locksmith':
      x = p.x + side * 57 + clamp(p.vx * 0.3, -52, 52)
      y = clamp(p.y - 32 + 44 * sin(t * 2.2), 56, 185)
      speed = 117
      break
  }
  e.face = -side
  e.vx = clamp(4 * (x - e.x), -speed, speed)
  e.vy = clamp(9 * (y - e.y), -172, 172)
  e.x = clamp(e.x + e.vx * dt, g.left + e.r, g.right - e.r)
  e.y += dt * e.vy
}

function aim(g, e, p) {
  const kind = e.night
  const { lead, active } = nightCrew[kind]
  const f = { kind, lead, active, uid: e.uid, age: 0, hit: 0, x: p.x, y: p.y }
  const top = 39 - g.lift
  if (kind === 'manta') {
    // Mirror the locked target through the bank. Both segments share
    // the incidence angle, including when the shot is almost vertical.
    f.ax = e.x
    f.ay = e.y
    f.by = p.y > top + 92 ? top : 237
    const k = (f.by - e.y) / (2 * f.by - p.y - e.y)
    f.bx = e.x + (p.x - e.x) * k
  } else if (kind === 'ripper') {
    f.x = clamp(p.x + clamp(p.vx * 0.22, -35, 35), g.left + 69, g.right - 69)
    f.reach = 68
  } else if (kind === 'locksmith') {
    f.reach = 68
  } else {
    f.x = clamp(p.x + clamp(p.vx * 0.24, -42, 42), g.left + 20, g.right - 20)
    f.y = max(top + 8, p.y - 77)
    f.ax = e.x
    f.ay = e.y
    f.dir = Math.atan2(p.y - f.y, p.x - f.x)
  }
  return f
}

function beam(p, x, y, X, Y) {
  const dx = X - x,
    dy = Y - y
  const t = clamp(((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return hypot(x + dx * t - p.x, y + dy * t - p.y) < 8
}
function touches(f, p) {
  const dx = abs(p.x - f.x),
    dy = abs(p.y - f.y)
  if (f.kind === 'ripper') return hypot(dx - f.reach, dy) < 12
  if (f.kind === 'locksmith') return abs(max(dx, dy) - f.reach) < 8
  return beam(p, f.ax, f.ay, f.bx, f.by) || beam(p, f.bx, f.by, f.x, f.y)
}

function clear(g, s, e) {
  s.attack = null
  s.next = g.clock + 0.49
  if (e?.mode === 'night') {
    e.mode = 'idle'
    e.cd = 1.22
    e.wind = 0
  }
}
function busy(g) {
  return (
    g.finish ||
    g.guardian ||
    g.siding ||
    g.rivalStrike ||
    g.approach ||
    g.foremanId ||
    g.raidEvent ||
    g.pressure?.event ||
    g.pressure?.fuse ||
    g.freight?.cable ||
    g.world?.bolt ||
    g.blasts.some((b) => !b.p)
  )
}

// One committed attack for the whole camera. It belongs to a machine,
// never a particle. A hot wreck can carry the rest of the warning or
// make one last move after a burst kill. Kicking it pulls the fuse.
export function tickNightCrew(g, a) {
  const s = g.nightWatch
  if (!s) return
  const f = s.attack
  if (!f) {
    if (g.clock < s.next || busy(g) || g.right - g.left < 158 || g.enemy.length > 8) return
    if (g.players.some((p) => p.revive > 0)) return
    for (const e of g.foes) {
      if (!e.night || e.warn > 0 || e.x < g.left || e.x > g.right || e.kickHeat > 0) continue
      if (e.hp > 0 ? e.cd > 0 : e.hot < 1.33 || e.nightFired) continue
      const p = nearest(g.players, e)
      if (!p || abs(p.x - e.x) > 370) continue
      s.attack = aim(g, e, p)
      e.nightFired = true
      e.mode = 'night'
      e.mark = max(e.mark, 1.5)
      e.vx = e.vy = 0
      a.sound(g, 'warning', e.x)
      return
    }
    return
  }
  const e = g.foes.find((q) => q.uid === f.uid)
  if (busy(g) || !e || e.mode !== 'night' || (!e.hp && !e.hot) || !a.inside(g, e))
    return clear(g, s, e)
  const first = f.age < f.lead
  f.age += a.dt * (first && e.hp && e.ice ? 0.46 : 1)
  if (f.age < f.lead) {
    if (e.hp) e.wind = 0.25 + (0.75 * f.age) / f.lead
    return
  }
  if (f.kind === 'cinder') {
    // Meeting the shell at its apex snuffs it. Otherwise these are
    // ordinary rounds that can be kicked, stored or reflected.
    const snuffed = g.players.some((p) => p.hp && a.dist(f, p) < 33)
    if (!snuffed) for (let i = -1; i <= 1; i++) a.shot(g, f.x, f.y, f.dir + 0.57 * i, 159, 4)
    a.burst(g, f.x, f.y, snuffed ? mint : gold, 7)
    a.sound(g, snuffed ? 'cutout' : 'enemy', f.x)
    return clear(g, s, e)
  }
  if (first) a.sound(g, 'slam', f.x)
  const u = min(1, (f.age - f.lead) / f.active)
  f.reach = 68 - u * (f.kind === 'ripper' ? 68 : 40)
  for (const p of g.players) {
    if (!p.hp || f.hit & (1 << p.id) || !touches(f, p)) continue
    f.hit |= 1 << p.id
    a.hurt(g, p, e.x, 1, nightCrew[f.kind].name)
  }
  if (u >= 1) clear(g, s, e)
}
