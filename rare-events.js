import { clamp, rect, line, disk, ring, random, gold, mint, dark, cream, red } from './ink.js'
import { allBosses, total } from './catalog.js'
import { oddities } from './oddities.js'
import { danger } from './raids.js'
import { addFoe } from './run.js'

const { abs, min, max, sin, cos, hypot, PI } = Math
const amber = '#cf6237', plum = '#7e418f', lilac = '#eda7ff'
const notices = {
  market: 'Black market / 1 scrap per 3 seekers',
  heist: 'Great heist / +50 scrap / 2 hunters',
  runaway: 'Runaway freight',
  trouble: 'Double trouble',
  unstable: 'Unstable cargo',
}

// A side platform clear of other collectibles. Passing under it or simply
// landing on it never accepts a risk for the crew.
function perch(g, roll) {
  const keep = [g.freight, g.nextLocker, g.switchKey, g.specimen, ...g.drops, ...g.flora].filter(Boolean)
  const options = []
  for (const tile of g.tiles) {
    if (tile.elevator || tile.amp || tile.cap || tile.y < 93 || tile.y > 185 || tile.w < 45) continue
    const x = Math.round(tile.x + tile.w / 2), y = tile.y - 10
    if (x < 485 || x > g.width - 350 || g.gates.some(d => abs(x - d.x) < 60)) continue
    if (keep.some(q => hypot(q.x - x, q.y - y) < (q.loot ? 127 : 51))) continue
    options.push({ x, y })
  }
  return options[Math.floor(roll * options.length)]
}

// Occupy an empty incident slot, never replace a chosen ticket, a teaching
// fight or a Night Shift event. The loop already has its own new seed.
export function setupRareEvent(g) {
  g.rare = null
  if (g.level < 2 || g.practice || g.siding || g.guardian || g.approach ||
      allBosses.includes(g.job) || g.job === 'escape' || g.job === 'bridge' || g.raid) return
  // Express can have only a single moving roof left before the finale.
  // A pursuit can also visit an ordinary arena, as a bounty hunter does.
  if (g.heistDebt > 0 && !g.line?.hunt && !g.shift && g.mod !== 'storm') {
    g.rare = { id: 'hunter' }
    return
  }
  if (g.arena || g.incident || g.shift || (g.firstStops && g.level <= 3)) return
  const roll = random(g.seed ^ Math.imul(g.level, 0x5371a137) ^ 0xfa2191a5)
  roll()
  roll()
  if (roll() >= (g.loop ? 0.5 : 0.29)) return
  const spot = perch(g, roll())
  const pool = ['runaway', 'unstable']
  if (spot && !g.oddities?.includes('loan')) pool.push('market')
  if (spot && !g.line?.hunt && !g.heistDebt && g.level <= total(g) - 5) pool.push('heist')
  if ((g.level >= 5 || g.loop) && g.mod !== 'storm' && !g.world?.livewire) pool.push('trouble')
  const id = pool[Math.floor(roll() * pool.length)]
  const s = g.rare = { id, t: 0 }
  if (id === 'market' || id === 'heist') Object.assign(s, spot, { charge: 0 })
  if (id === 'unstable') Object.assign(s, { ready: [0, 0], moons: [] })
  if (id === 'trouble') s.visits = roll() < 0.5 ? ['marshal', 'queen'] : ['queen', 'marshal']
}

const lockerOpen = g => g.freight?.flash || (g.freight?.near && g.freight.phase < 3)
export function tradeNotice(g) {
  const id = g.rare?.id
  if ((id !== 'market' && id !== 'heist') || g.raidEvent || lockerOpen(g)) return null
  return g.toastT > 0 && g.toast === notices[id] ? g.toast : null
}
function trade(g, s, living, a) {
  if (s.x < g.left) {
    g.rare = null
    return
  }
  if (s.x > g.right) return
  const near = living.some(p => p.hp && abs(p.x - s.x) < 93 && abs(p.y - s.y) < 65)
  const msg = notices[s.id]
  if (near && (g.toastT <= 0 || g.toast === msg)) {
    g.toast = msg
    g.toastT = 0.48
  }
  // Require the price to be onscreen for the full docking interval. The
  // charge is shared, so two pilots cannot double the speed or the loot.
  if (!near || !tradeNotice(g) || g.players.some(p => !p.hp || p.revive) ||
      !living.some(p => p.hp && p.ground && !p.dash && !p.fireHeld && abs(p.vx) < 48 &&
        abs(p.x - s.x) <= 21 && abs(p.y - s.y) <= 2)) {
    s.charge = 0
    return
  }
  if ((s.charge += a.dt) < 1.25 - 1e-7) return
  if (s.id === 'market') {
    if (!g.oddities?.includes('loan')) {
      ;(g.oddities ??= []).push('loan')
      g.journal.push({ id: 'cache', level: g.level, loop: g.loop || 0,
        ...oddities.loan, key: 'loan', cost: 'loan' })
    }
    g.toast = oddities.loan.name + ' / 1 scrap per salvo'
  } else {
    g.scrap += 50
    g.heistDebt = 2
    g.toast = '+50 scrap / 2 hunters in pursuit'
  }
  g.toastT = 2
  g.rare = null
  a.sound(g, 'pickup', s.x)
  a.ring(g, s.x, s.y, 32, gold)
  a.burst(g, s.x, s.y, gold, 9)
}

// Wait for a clear beat. The new hunter uses the normal alert, AI and
// bounty payout. Never spend a pursuit on a boss or an aborted spawn.
function busy(g) {
  return g.raidEvent || g.pressure?.event || g.pressure?.fuse || g.freight?.cable ||
    lockerOpen(g) || g.world?.bolt || g.enemy.length > 5 || g.blasts.some(b => !b.p) ||
    g.players.some(p => !p.hp || p.revive) || g.right - g.left < 165
}
function hunt(g, living, a) {
  if (busy(g) || g.incident || g.foes.some(e => e.hunter && e.hp)) return
  const x = [g.right - 40, g.left + 44].find(x => living.every(p => abs(p.x - x) > 123))
  if (!x) return
  const rng = g.rng
  const h = addFoe(g, g.heistDebt === 2 ? 'wisp' : 'fox', x, null, true)
  g.rng = rng
  h.warn = 1.35
  h.hunter = true
  g.heistDebt--
  g.rare = null
  a.sound(g, 'warning', x)
}

// Borrow the existing raid geometry and its warning budget for exactly one
// pass per rival. The ticket never becomes a paid raid or starts repeating.
function trouble(g, s, living, a) {
  if (!s.active) {
    if (busy(g) || g.clock < s.next || (g.total && g.done >= g.total)) return
    s.active = s.visits.shift()
    g.raidAt = g.clock
  }
  g.raid = s.active
  try {
    danger(g, living, a)
  } finally {
    g.raid = null
  }
  if (g.raidEvent) return
  s.active = null
  s.next = g.clock + 0.85
  if (!s.visits.length) {
    g.rare = null
    if (living.some(p => p.hp)) {
      g.scrap += 12
      a.sound(g, 'pickup')
    }
  }
}

// Speed up the scenery without moving the camera, the pilots or their
// targets. The integral stays in the scenery clock after the train slows.
const crossing = 1.56
function runaway(g, s, living, a) {
  const wave = Math.floor(s.t / crossing)
  if (wave >= 3) return
  s.speedTime = (s.speedTime || 0) + 3.2 * min(1, s.t * 2, (3 * crossing - s.t) * 2) * a.dt
  if (s.wave !== wave) {
    s.wave = wave
    s.broken = null
    s.y = [168, 106, 194][wave] - g.lift
  }
  if (s.broken) return
  const t = s.t - wave * crossing
  s.x = g.cam + 535 - t * 250
  if (s.x > g.right - 15) return
  const shot = g.shots.find(b => b.main && !b.remove && abs(b.x - s.x) < 17 && abs(b.y - s.y) < 20)
  if (!shot && t < 1.02) return
  s.broken = s.t
  const p = shot?.p || living.find(p => p.hp)
  if (!p) return
  a.burst(g, s.x, s.y, gold, 9)
  a.sound(g, 'cutout', s.x)
  a.impact(g, 1.7)
  // Blasting a sign before the locomotive hits it spills a bonus bag.
  g.drops.push({ kind: shot ? 'bag' : 'coin', x: s.x, y: s.y, t: 0 })
  for (const side of [-1, 1])
    a.round(g, p, s.x, s.y, side < 0 ? PI : 0, 389, 32, 'spark',
      { source: 'timber', tint: gold, smart: true, life: 0.68 })
}

// Direct shots keep their own trajectory and gain a pass through the
// target. A pair of fragments spins off on contact, then seeks fresh prey.
// A per-pilot gate bounds fan weapons, echoes and simultaneous volleys.
const activeCargo = s => s?.id === 'unstable' && s.t > 0 && s.t < 6
export const rareHooks = {
  shot(g, p, b) {
    if (!activeCargo(g.rare)) return
    b.through++
    b.tint ??= p.id ? '#ffd17e' : '#83ffed'
    b.unstable = true
  },
  hit(g, b, e) {
    const s = g.rare
    if (!b.unstable || !activeCargo(s) || !b.p.hp || s.ready[b.p.id] > s.t || g.shots.length >= 144) return
    s.ready[b.p.id] = s.t + 0.25
    s.moons.push({ x: b.x, y: b.y, at: s.t, owner: b.p.id, skip: e.uid })
  },
}
function scatter(g, s, a) {
  while (s.moons.length && s.t - s.moons[0].at >= 0.2) {
    const m = s.moons.shift(), p = g.players[m.owner]
    if (!p.hp || m.x < g.cam || g.shots.length >= 144) continue
    for (const side of [-1, 1])
      a.round(g, p, m.x + side * 15, m.y, side * PI / 2, 410, 21, 'spark',
        { source: 'unstable', tint: p.id ? gold : mint, smart: true, life: 0.68, hits: [m.skip] })
  }
  if (s.t >= 6 && !s.moons.length) g.rare = null
}

export function tickRareEvent(g, living, a) {
  const s = g.rare
  if (!s || g.finish || g.guardian || !living.some(p => p.hp)) return
  if (s.id === 'market' || s.id === 'heist') return trade(g, s, living, a)
  if (g.clock < 1.75 || g.rivalStrike || g.foremanId) return
  if (s.id === 'hunter') return hunt(g, living, a)
  if (!s.t && (busy(g) || g.toastT > 0)) return
  if (!s.t) {
    g.toast = notices[s.id]
    g.toastT = 1.8
    a.sound(g, 'whistle')
  }
  s.t += a.dt
  if (s.id === 'runaway') runaway(g, s, living, a)
  if (s.id === 'unstable') scatter(g, s, a)
  if (s.id === 'trouble' && s.t >= 0.95) trouble(g, s, living, a)
}

function stall(c, s, t) {
  const { x, y } = s
  const market = s.id === 'market'
  const trim = market ? lilac : gold
  const plate = (dx, dy, w, h, col) => rect(c, x + dx, y + dy, w, h, col)
  // The price is in the normal notice strip. The striped awning and
  // the vault's spinning combination dial sit behind the visiting pilot.
  if (market) {
    plate(-17, -24, 35, 32, dark)
    plate(-15, -21, 31, 28, plum)
    plate(-13, -20, 27, 26, dark)
    disk(c, x, y - 5, 9, '#4b305f')
    disk(c, x, y - 5, 6, dark)
    for (const d of [-1, 1]) {
      plate(d * 3 - 1, -7, 2, 3, gold)
      plate(d * 11 - 2, -2, 4, 3, mint)
    }
    plate(-20, -20, 41, 4, dark)
    for (let i = -2; i <= 2; i++) {
      const col = i % 2 === 0 ? lilac : plum
      for (let j = 0; j < 6; j++) plate(i * (6 + j / 3) - 3, -23 + j, 7, 1, col)
      plate(i * 8 - 3, -17, 7, 2, col)
      plate(i * 8 - 2, -15, 5, 1, col)
    }
    plate(-13, 1, 27, 2, lilac)
  } else {
    plate(-15, -14, 31, 22, dark)
    plate(-12, -17, 25, 4, dark)
    plate(-13, -12, 27, 18, '#994a36')
    plate(-11, -15, 23, 8, amber)
    plate(-11, -15, 23, 2, cream)
    plate(-13, -6, 27, 2, dark)
    for (const d of [-1, 1]) {
      plate(d * 10 - 1, -13, 3, 18, gold)
      plate(d * 10 - 1, 1, 3, 2, dark)
    }
    disk(c, x, y - 4, 8, dark)
    ring(c, x, y - 4, 6, gold, 2)
    line(c, x, y - 4, x + 4 * sin(t * 2), y - 4 + 4 * cos(t * 2), cream, 2)
  }
  plate(-19, 5, 39, 5, dark)
  plate(-17, 6, 35, 2, '#524256')
  // A docked pilot covers the front of the stall, including the sill.
  if (s.charge > 0) {
    const top = market ? -32 : -25
    plate(-19, top, 39, 6, dark)
    plate(-17, top + 2, 35, 2, '#524256')
    plate(-17, top + 2, 35 * (s.charge / 1.25), 2, mint)
  }
  for (const d of [-1, 1]) {
    const dx = d * (23 + 2 * sin(t * 5))
    for (let i = -3; i <= 3; i++) plate(dx + d * abs(i), i + 4, 2, 1, trim)
  }
}

function signs(c, s, g, t, quiet) {
  if (s.t >= crossing * 3 || s.x == null) return
  if (!quiet) for (let i = 0; i < 7; i++) {
    const x = g.cam + 515 - ((t * 660 + i * 195) % 570)
    rect(c, x, 45 - g.lift + i * 32, 23 + 4 * (i % 3), 1, '#fff5d454')
  }
  const { x, y } = s
  if (s.broken) {
    const u = s.t - s.broken
    if (!quiet && u < 0.39) for (let i = -3; i <= 3; i++) {
      const dx = x + (i * 63 - 41) * u, dy = y - (160 - 13 * i) * u + 610 * u * u
      line(c, dx, dy, dx + 7 * cos(i + u * 14), dy + 7 * sin(i + u * 14), amber, 3)
      rect(c, dx, dy, 3, 2, gold)
    }
    return
  }
  rect(c, x - 3, y + 12, 7, 244 - y - 12, '#2a193b96')
  rect(c, x - 16, y - 15, 33, 30, dark)
  for (const row of [-13, -4, 5]) {
    rect(c, x - 14, y + row, 29, 8, '#974735')
    rect(c, x - 14, y + row, 29, 2, amber)
    for (const d of [-12, 11]) rect(c, x + d, y + row + 3, 2, 2, gold)
  }
  ring(c, x, y, 10, gold, 2)
  ring(c, x, y, 6, cream, 2)
  disk(c, x, y, 2, gold)
}

// The rivals lean in from opposite ends of the train. Their actual
// attack and telegraph are always drawn by the ordinary raid renderer.
function cameo(c, g, s, t) {
  if (!s.active || !g.raidEvent) return
  const bee = s.active === 'queen'
  const x = g.cam + (bee ? 31 : 481), y = 57 - g.lift + 2 * sin(4 * t)
  if (bee) {
    for (const d of [-1, 1]) {
      const wing = y - 3 + 3 * cos(33 * t)
      line(c, x + 8 * d, y, x + 18 * d, wing, dark, 7)
      line(c, x + 8 * d + 1, y + 1, x + 18 * d + 1, wing + 1, '#c7faff', 4)
      line(c, x, y - 8, x + d * 8, y - 15, dark, 3)
      rect(c, x + d * 8, y - 15, 3, 3, red)
    }
    disk(c, x, y + 4, 11, dark)
    rect(c, x - 8, y + 6, 17, 3, amber)
    rect(c, x - 6, y + 10, 13, 2, gold)
    rect(c, x - 4, y - 13, 9, 5, gold)
    rect(c, x - 1, y - 17, 3, 7, red)
  } else {
    rect(c, x - 11, y - 5, 23, 16, dark)
    rect(c, x - 13, y + 5, 25, 5, red)
    rect(c, x - 9, y - 16, 21, 11, dark)
    rect(c, x - 7, y - 14, 17, 8, amber)
    rect(c, x - 7, y - 10, 17, 3, '#993043')
    rect(c, x - 17, y - 7, 35, 5, dark)
    rect(c, x - 15, y - 6, 31, 2, gold)
    rect(c, x - 20, y + 6, 17, 7, dark)
    rect(c, x - 18, y + 7, 13, 2, cream)
  }
  rect(c, x - (bee ? 3 : 9), y, 13, 3, mint)
  rect(c, x - (bee ? 0 : 8), y, 6, 1, cream)
}

export function drawRareEvent(c, g, quiet) {
  const s = g.rare
  if (!s || g.finish || g.guardian) return
  const t = quiet ? 0 : g.clock
  if ((s.id === 'heist' || s.id === 'market') && s.x > g.cam - 28 && s.x < g.cam + 540)
    stall(c, s, t)
  if (s.id === 'runaway') signs(c, s, g, t, quiet)
  if (s.id === 'trouble') cameo(c, g, s, t)
  if (s.id === 'unstable') for (const m of s.moons) {
    const u = clamp((s.t - m.at) * 5, 0, 1)
    const angle = quiet ? 0 : u * PI * 2
    for (const d of [-1, 1]) {
      const x = m.x + d * (6 + 9 * u) * cos(angle), y = m.y + d * 12 * sin(angle)
      disk(c, x, y, 4, dark)
      disk(c, x, y, 3, m.owner ? gold : mint)
      rect(c, x - 1, y - 2, 2, 2, cream)
    }
  }
}
