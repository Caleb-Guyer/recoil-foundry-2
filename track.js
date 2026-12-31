import { pick } from './catalog.js'
import { deck, burst, sound, effect } from './run.js'
import { rect, line, disk, R, dark, gold, red, mint, cream, clamp } from './ink.js'

// Each district uses a different rhythm. Saws move on short exposed rails.
// Arc contacts and hammer lifts trip when a runner approaches, then discharge.
const rhythm = [
  ['saw', 'lift', 'saw', 'arc'],
  ['arc', 'arc', 'saw', 'lift'],
  ['lift', 'saw', 'arc', 'lift'],
  ['arc', 'saw', 'arc', 'saw'],
  ['saw', 'saw', 'lift', 'arc'],
  ['lift', 'arc', 'saw', 'arc'],
  ['lift', 'lift', 'arc', 'saw'],
  ['saw', 'arc', 'lift', 'saw'],
]

export function setupTrack(g) {
  g.track = []
  if (g.arena || g.level < 2) return
  // Keep layout rolls out of the weapon draft and combat random stream.
  const rand = { rng: g.rng ^ Math.imul(g.level + g.scene * 8, 0x6c8e9cf5) }
  const pattern = rhythm[g.scene] || rhythm[0],
    offset = pick(rand, [0, 1, 2, 3])
  const count = Math.floor(g.width / 448)
  // Only low keys and cans reserve space on the track. Collect them
  // once instead of walking all drops and foes for every possible site.
  const keys = g.drops.filter((d) => d.kind === 'key' && d.y >= 190)
  const cans = g.foes.filter((f) => f.kind === 'can')
  for (let i = 0; i < count; i++) {
    const kind = pattern[(offset + i) % pattern.length]
    const slide = kind === 'saw' ? 14 : 0
    const free = (x) =>
      g.traps.every((v) => Math.abs(x - v.x) >= 60 + slide) &&
      keys.every((d) => Math.abs(x - d.x) >= 61 + slide) &&
      cans.every((f) => Math.abs(x - f.x) >= 22 + slide)
    // Keep clear of the spawn, undercarriage vents, cargo, low heist keys
    // and the locked exits. Prefer center car positions when possible.
    const choices = [214, 222, 238, 251, 272, 281, 296, 313, 324, 339, 346]
    if (i > 0) choices.push(131, 136)
    const valid = choices.map((local) => i * 448 + local).filter(free)
    if (!valid.length) continue
    const mid = valid.filter((x) => x - i * 448 > 210 && x - i * 448 < 332)
    const x = pick(rand, mid.length ? mid : valid)
    const wait = kind === 'lift' ? 0.69 : 0.58
    g.track.push({
      kind,
      x,
      slide,
      blade: x,
      wait,
      phase: pick(rand, [0, 1.4, 2.8, 4.2]),
      mode: kind === 'saw' ? 'on' : 'ready',
      timer: 0,
      heat: 0,
      h: 0,
    })
  }
}

// The same dynamic height drives both rendering and collision. Neither the
// lip of a resting hammer nor an uncharged insulator counts as a hit.
function cycle(g, a, living, dt) {
  const lift = a.kind === 'lift'
  if (a.mode === 'ready') {
    if (!living.some((p) => p.hp > 0 && Math.abs(a.x - p.x) < 172)) return
    a.mode = 'warn'
    a.timer = a.wait
    if (!a.warned && living.some((p) => p.hp > 0 && p.y > 176 && Math.abs(a.x - p.x) < 172)) {
      sound(g, 'warning', a.x)
      a.warned = true
    }
  }
  a.timer = Math.max(0, a.timer - dt)
  if (a.mode === 'warn') {
    a.heat = 1 - a.timer / a.wait
    if (a.timer === 0) {
      a.mode = 'on'
      a.timer = lift ? 0.99 : 1.3
      a.heat = 1
      if (a.x > g.cam - 14 && a.x < g.cam + 526) {
        burst(g, a.x, deck - 6, lift ? gold : '#ed9eff', 6)
        sound(g, lift ? 'land' : 'hit', a.x)
      }
    }
  } else if (a.mode === 'on') {
    if (a.timer === 0) {
      a.mode = 'cool'
      a.timer = 1.21
      a.heat = 0
    }
  } else if (a.timer === 0) a.mode = 'ready'
  a.h =
    a.mode === 'on' ? (lift ? R(40 * clamp(Math.min(0.99 - a.timer, a.timer) * 8, 0, 1)) : 22) : 0
}

// Strike the exposed machinery from above, mow it down with a wreck
// or set off a fuel can beside it. No extra auto-aim or kick targets.
export function strikeTrack(g, x, y, reach, p, dir, api) {
  if (g.arena || g.guardian || g.finish || !g.track?.length) return
  for (const a of g.track) {
    if (a.mode === 'broken') continue
    const saw = a.kind === 'saw'
    const hub = saw ? a.blade : a.x
    const radius = saw ? 12 : a.kind === 'arc' ? 22 : 15
    if (Math.abs(x - hub) > radius + reach || y + reach < deck - (saw ? 22 : a.kind === 'arc' ? 24 : a.h + 6)) continue
    // Commit before dealing damage. A cut saw can light a second can.
    a.mode = 'broken'
    a.broke = g.clock
    a.h = a.heat = 0
    const col = p.id ? gold : mint
    burst(g, hub, deck - 7, col, 7)
    sound(g, 'slam', hub)
    api.impact(g, 2)
    if (saw) {
      api.round(g, p, hub, deck - 12, dir < 0 ? Math.PI : 0, 480, 48, 'saw',
        { r: 8, through: 1, life: 0.65, tint: col, source: 'blade' })
    } else if (a.kind === 'arc') {
      const from = { x: hub, y: deck - 18 }
      let last
      for (let n = 0; n < 2; n++) {
        const target = api.nearest(g, from, 139, e => e !== last && e.warn <= 0 && !e.object && !e.boss)
        if (!target) break
        api.ray(g, from.x, from.y, target.x, target.y, lilac)
        api.damage(g, target, 52, p, 'arc')
        last = target
      }
    } else {
      effect(g, 'piston', hub, deck, col, 1, 0.26)
      for (const e of g.foes)
        if (!e.object && !e.boss && e.hp > 0 && !e.shroud && api.inside(g, e) &&
            Math.abs(e.x - hub) < e.r + 26 && e.y + e.r > deck - 145)
          api.damage(g, e, 88, p, 'hammer')
    }
  }
}

export function tickTrack(g, living, dt, attack) {
  if (g.arena || g.finish || !g.track) return
  for (const a of g.track) {
    if (a.mode === 'broken') continue
    const saw = a.kind === 'saw'
    if (saw) a.blade = a.x + Math.sin(a.phase + g.clock * 3.55) * a.slide
    else cycle(g, a, living, dt)
    if (a.mode !== 'on') continue
    for (const p of living) {
      if (p.hp <= 0) continue
      const dx = p.x - (saw ? a.blade : a.x)
      const hit = saw
        ? Math.hypot(dx, p.y - deck + 10) < 16
        : a.h > 4 && Math.abs(dx) < (a.kind === 'lift' ? 18 : 24) && p.y + 7 > deck - a.h
      if (hit) attack.hurt(g, p, saw ? a.blade : a.x, 1, a.kind)
    }
  }
}

const shell = '#46425e',
  steel = '#85889d',
  glint = '#d2d4d0',
  wine = '#93334c'
const violet = '#ae52ef',
  lilac = '#ffa9fa'

function chassis(c, x, r, bulb) {
  rect(c, x - r, deck - 3, 2 * r + 1, 10, dark)
  rect(c, x - r + 2, deck - 2, 2 * r - 3, 1, steel)
  rect(c, x - r + 2, deck + 1, 2 * r - 3, 4, shell)
  for (let k = -r + 5; k <= r - 5; k += 6) {
    line(c, x + k, deck + 1, x + k - 3, deck + 4, bulb, 2)
  }
  for (const s of [-1, 1]) {
    rect(c, x + s * (r - 2) - 1, 243, 3, 6, dark)
    rect(c, x + s * (r - 2), 245, 1, 2, glint)
  }
}

function sawblade(c, a, t) {
  const x = R(a.blade),
    y = deck - 10
  chassis(c, a.x, 32, red)
  rect(c, a.x - 21, deck - 5, 43, 3, dark)
  rect(c, a.x - 20, deck - 4, 41, 1, steel)
  disk(c, x, y, 11, dark)
  for (let i = 0; i < 8; i++) {
    const u = t * 6 + (i * Math.PI) / 4
    const xx = R(x + Math.cos(u) * 13),
      yy = R(y + Math.sin(u) * 13)
    const sx = R(x + Math.cos(u - 0.4) * 9),
      sy = R(y + Math.sin(u - 0.4) * 9)
    line(c, sx - 2, sy - 2, xx - 1, yy - 1, dark, 4)
    line(c, sx - 1, sy - 1, xx, yy, glint, 2)
    line(c, sx, sy, xx, yy, cream)
  }
  disk(c, x, y, 9, wine)
  disk(c, x, y, 8, red)
  disk(c, x, y, 6, dark)
  disk(c, x, y, 4, steel)
  disk(c, x, y, 2, dark)
  for (let i = 0; i < 3; i++) {
    const u = t * 6 + (i * Math.PI * 2) / 3
    rect(c, x + Math.cos(u) * 7, y + Math.sin(u) * 7, 2, 2, gold)
    const k = (t * 3 + i * 0.36) % 1
    line(c, x - 7 - 14 * k, 242 - 8 * k, x - 4 - 14 * k, 243 - 8 * k, i % 2 ? cream : gold)
  }
}

function danger(c, a, width, height) {
  if (a.mode !== 'warn') return
  const y = deck - height
  for (const d of [-1, 1]) {
    const x = a.x + d * width
    rect(c, x - 1, y - 1, 3, 7, dark)
    rect(c, x, y, 1, 5, red)
    rect(c, x - (d > 0 ? 6 : 0), y - 1, 7, 3, dark)
    rect(c, x - (d > 0 ? 5 : 0), y, 6, 1, gold)
  }
  const rise = R(a.heat * 6)
  for (let i = 0; i < 2; i++) {
    const h = deck - 11 - rise - i * 6
    line(c, a.x - 5, h, a.x, h - 4, dark, 3)
    line(c, a.x, h - 4, a.x + 5, h, dark, 3)
    line(c, a.x - 4, h + 1, a.x + 1, h - 3, i === 0 ? red : gold, 2)
    line(c, a.x + 1, h - 3, a.x + 5, h + 1, i === 0 ? red : gold, 2)
  }
}

function breaker(c, a, t) {
  const x = a.x,
    live = a.mode === 'on'
  chassis(c, x, 25, live ? red : a.heat ? gold : steel)
  if (live) {
    for (let j = 0; j < 2; j++) {
      let h = 225 + j * 10
      for (let i = 0; i < 8; i++) {
        const v =
          225 + j * 10 + (i === 7 ? 0 : R(4 * Math.sin(i * 2.28 + Math.floor(t * 19) + j * 3)))
        line(c, x - 20 + i * 5, h, x - 15 + i * 5, v, dark, 4)
        line(c, x - 20 + i * 5, h, x - 15 + i * 5, v, violet, 3)
        line(c, x - 19 + i * 5, h + 1, x - 14 + i * 5, v + 1, cream)
        h = v
      }
    }
  }
  for (const d of [-1, 1]) {
    const u = x + d * 20
    rect(c, u - 4, 225, 9, 19, dark)
    for (let j = 0; j < 3; j++) {
      rect(c, u - 2, 230 + j * 4, 5, 2, j < 3 * a.heat ? lilac : steel)
    }
    disk(c, u, 225, 5, dark)
    disk(c, u, 225, 3, live ? red : a.heat ? gold : shell)
    rect(c, u - 1, 223, 2, 3, live ? cream : glint)
    if (live) rect(c, u - 5, 225, 11, 1, lilac)
  }
  danger(c, a, 23, 29)
}

function lift(c, a) {
  const x = a.x,
    y = deck - a.h
  chassis(c, x, 18, a.heat ? red : steel)
  if (!a.h) {
    danger(c, a, 16, 40)
    return
  }
  rect(c, x - 11, y, 23, a.h, dark)
  rect(c, x - 8, y, 17, a.h, shell)
  rect(c, x - 6, y, 5, a.h, steel)
  rect(c, x - 5, y, 2, a.h, glint)
  for (let j = 10; j < a.h - 3; j += 8) {
    rect(c, x - 10, y + j, 21, 4, dark)
    rect(c, x - 9, y + j, 19, 1, wine)
  }
  rect(c, x - 15, y, 31, 10, dark)
  rect(c, x - 13, y + 2, 27, 5, red)
  rect(c, x - 12, y + 2, 25, 1, cream)
  for (const dx of [-10, -3, 4, 11]) line(c, x + dx, y + 3, x + dx - 3, y + 6, wine, 2)
}

export function drawTrack(c, g) {
  if (g.arena || !g.track) return
  for (const a of g.track) {
    if (a.x < g.cam - 45 || a.x > g.cam + 557) continue
    if (a.mode === 'broken') {
      // A spent mounting stays flush with the running surface.
      chassis(c, a.x, a.kind === 'saw' ? 32 : a.kind === 'arc' ? 25 : 18, shell)
      rect(c, a.x - 10, deck - 2, 21, 4, dark)
      for (const dx of [-7, -3, 1, 5]) rect(c, a.x + dx, deck - 1, 2, 3, shell)
      const age = g.clock - a.broke
      if (age < 0.44) for (const d of [-1, 1]) {
        const u = age / 0.44
        const x = a.x + d * (8 + 18 * u), y = deck - 5 - 74 * u * (1 - u)
        rect(c, x - 2, y - 2, 5, 4, dark)
        rect(c, x - 1, y - 1, 3, 2, u < 0.24 ? cream : steel)
      }
      continue
    }
    if (a.kind === 'saw') sawblade(c, a, g.clock)
    else if (a.kind === 'arc') breaker(c, a, g.clock)
    else lift(c, a)
    const x = a.kind === 'saw' ? a.blade : a.x
    const y = deck - (a.kind === 'saw' ? 10 : a.kind === 'lift' && a.h ? a.h - 4 : 3)
    rect(c, x - 3, y - 3, 7, 7, dark)
    rect(c, x - 2, y - 2, 5, 5, gold)
    rect(c, x - 1, y - 1, 3, 3, Math.sin(g.clock * 6) > 0.6 ? cream : wine)
  }
}
