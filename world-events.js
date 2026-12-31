import { bossFight } from './boss-checkpoint.js'
import { clamp, cream, dark, gold, mint, red, rect } from './ink.js'

export const worldEvents = {
  pinball: {
    name: 'Pinball Palace',
    kind: 'event',
    line: 'Shots bank twice more for extra damage.',
    detail: 'Direct hits deal 25% less damage.',
  },
  updraft: {
    name: 'Jet Stream',
    kind: 'event',
    line: 'Hold jump to fly. Steer with recoil.',
    detail: 'Release for a much faster fall.',
  },
  goldrush: {
    name: 'Coin Shower',
    kind: 'event',
    line: 'Foes drop coins. Elites drop bags.',
    detail: 'All loose cash vanishes after 3 seconds.',
  },
  livewire: {
    name: 'Thunder Rail',
    kind: 'event',
    line: 'Bolts arc to nearby foes between bosses.',
    detail: 'Step out of the red lane or get hit.',
  },
  amber: {
    name: 'Amber Hour',
    kind: 'event',
    line: 'Run to slow enemy fire between bosses.',
    detail: 'Stop and their shots speed up.',
  },
  smelter: {
    name: 'Heart Smelter',
    kind: 'event',
    line: 'Finish a foe with a kick to heal.',
    detail: 'Heart drops turn into bags of scrap.',
  },
}

// Only the names travel with the crew. Checkpoints and new cars never
// inherit a live warning, a pilot's flight state or a timer on loose cash.
export function setupWorldEvents(g) {
  const events = g.worldEvents
  if (!events?.length) {
    g.world = null
    return
  }
  g.world = {
    pinball: events.includes('pinball'),
    updraft: events.includes('updraft'),
    smelter: events.includes('smelter'),
    goldrush: events.includes('goldrush'),
    livewire: events.includes('livewire'),
    amber: events.includes('amber'),
    rate: 1,
    flying: 0,
    turn: 0,
    nextBolt: 3,
    bolt: null,
  }
  if (g.world.smelter) for (const item of g.drops) smelt(item)
}

function smelt(item) {
  if (item.kind === 'heart') item.kind = 'bag'
}

export const worldHooks = {
  tick(g, p, u, a) {
    const w = g.world
    if (!w?.updraft) return
    w.flying &= ~(1 << p.id)
    if (p.ground || p.dash || p.slam || u.drop || p.dropQueued) return
    // Never trim the initial launch, a deliberate dive or a recoil boost.
    if (u.hold) {
      w.flying |= 1 << p.id
      if (p.vy > -90) p.vy = Math.max(-90, p.vy - 940 * a.dt)
    } else if (p.vy >= 0) p.vy += 400 * a.dt
  },
  shot(g, p, b) {
    if (!g.world?.pinball) return
    b.d *= 0.75
    b.banks += 2
    b.pinball = b.banks
  },
  travel(g, b) {
    // The regular collision pass consumes banks, resets hit history and
    // applies the usual bank bonus. Arm just once, even on returning saws.
    if (b.pinball && b.banks < b.pinball) {
      b.pinball = 0
      b.d *= 1.6
    }
  },
  kill(g, p, e, src, a) {
    const w = g.world
    if (!w || e.object || e.boss) return
    if (w.smelter && src === 'kick') a.heal(g, p)
    if (w.goldrush)
      g.drops.push({ kind: e.elite ? 'bag' : 'coin', x: e.x, y: Math.min(231, e.y), t: 0 })
  },
}

function looseCash(g, w) {
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const item = g.drops[i]
    if (w.smelter) smelt(item)
    if (!w.goldrush || (item.kind !== 'coin' && item.kind !== 'bag')) continue
    // The level generator places money many screens ahead. Start the
    // clock only when the camera reveals it on this side of a locked gate.
    if (item.cashUntil == null) {
      if (item.x > g.right + 7 || item.y + g.lift < 0 || item.y + g.lift > 260) continue
      item.cashUntil = g.clock + 3
    }
    if (g.clock >= item.cashUntil) g.drops.splice(i, 1)
  }
}

// Apply the rate to travel alone. Preserve hostile lifetime, true velocity
// and any independent stasis, wind, reflection or graze calculation.
export function worldBulletRate(g, b) {
  if (!g.world?.amber || g.guardian || b.beat || b.reply || b.echoOf != null) return 1
  return g.world.rate
}

const charge = 1.25
const radius = 16
function discharge(g, a, x, pilot) {
  a.effect(g, 'zip', x, 20 - g.lift, gold, 3, 0.23, x, 244)
  a.sound(g, 'slam', x)
  // Hit the lane directly, then reach one machine on each side. The
  // narrow red stripe is the full danger area for the crew at all times.
  const sides = [null, null]
  for (const e of g.foes) {
    if (e.hp <= 0 || e.object || e.boss || e.shroud || e.warn > 0 || !a.inside(g, e)) continue
    const d = Math.abs(e.x - x)
    if (d < radius + e.r) a.damage(g, e, 230, pilot, 'thunder')
    else if (d < 94) {
      const i = e.x < x ? 0 : 1
      if (!sides[i] || d < Math.abs(sides[i].x - x)) sides[i] = e
    }
  }
  for (const e of sides) {
    if (!e || e.hp <= 0) continue
    a.effect(g, 'zip', x, e.y - 16, mint, 1, 0.16, e.x, e.y)
    a.damage(g, e, 83, pilot, 'thunder')
  }
  for (const p of g.players) if (p.hp && Math.abs(p.x - x) < radius) a.hurt(g, p, x, 1, 'Lightning')
}

function lightning(g, w, a) {
  // Never squeeze the player between a scripted dodge and an extra lane.
  if (
    g.rivalStrike ||
    g.foremanId ||
    g.job === 'salvo' ||
    g.mod === 'storm' ||
    g.raidEvent ||
    g.freight?.cable ||
    g.pressure?.event ||
    g.pressure?.fuse
  ) {
    w.bolt = null
    return
  }
  if (w.bolt) {
    if (g.clock < w.bolt.at) return
    const { x, owner } = w.bolt
    w.bolt = null
    w.nextBolt = g.clock + 4.5
    const pilot = g.players[owner].hp ? g.players[owner] : g.players.find((p) => p.hp)
    if (!pilot || x < g.cam - radius || x > g.right + radius) return
    discharge(g, a, x, pilot)
    return
  }
  if (g.clock < w.nextBolt || g.blasts.length || g.right - g.left < 100 || g.enemy.length > 7) return
  if (g.raid && g.raidAt <= g.clock + charge) return
  if (g.pressure && g.pressure.at <= g.clock + charge) return
  if (g.players.some((q) => q.revive > 0)) return
  if (!g.foes.some((e) => e.hp > 0 && !e.object && !e.shroud && !e.boss && a.inside(g, e))) return
  let warnings = 0
  for (const f of g.fx) if (f.type === 'warn' && ++warnings >= 3) return
  const p = g.players[w.turn % g.players.length]
  const owner = p.hp ? p : g.players.find((q) => q.hp)
  if (!owner) return
  w.turn++
  w.bolt = { owner: owner.id, x: owner.x, at: g.clock + charge }
  a.sound(g, 'warning', owner.x)
}

export function worldStep(g, a) {
  const w = g.world
  if (!w) return
  if (w.livewire || w.amber) {
    if (bossFight(g) || g.approach || g.finish) {
      w.bolt = null
      w.rate = 1
    } else {
      if (w.livewire) lightning(g, w, a)
      if (w.amber) {
        // One fast pilot can cover a partner. Ease through reversals.
        let pace = 0
        for (const p of g.players) if (p.hp) pace = Math.max(pace, Math.abs(p.vx))
        const target = 1.24 - 0.7 * clamp(pace / 170, 0, 1)
        w.rate += clamp(target - w.rate, -2 * a.dt, 1.3 * a.dt)
      }
    }
  }
  if (w.smelter || w.goldrush) looseCash(g, w)
}

function warning(c, g, bolt) {
  // Project a fixed-width lane from the live collision record. Its two
  // sparks race down to the deck even when the camera climbs above it.
  const x = bolt.x
  const top = 32 - g.lift
  const bottom = Math.min(244, 258 - g.lift)
  const u = clamp(1 - (bolt.at - g.clock) / charge, 0, 1)
  const head = top + u * (bottom - top)
  rect(c, x - radius, top, radius * 2, bottom - top, '#d618402c')
  for (const side of [-1, 1]) {
    const edge = x + side * (radius - 1)
    rect(c, edge - 1, top, 3, bottom - top, '#281028ad')
    rect(c, edge, top, 1, bottom - top, red)
    rect(c, edge, head, 1, bottom - head, u > 0.73 ? cream : gold)
    for (let i = 0; i < 5; i++)
      rect(c, edge - side * i - 1, head + i - 4, 3, 2, i < 2 ? cream : gold)
  }
  rect(c, x - radius, head - 1, radius * 2, 2, red)
  rect(c, x - 2, head - 10, 5, 6, dark)
  rect(c, x - 3, head - 6, 7, 3, dark)
  rect(c, x - 2, head - 4, 4, 4, dark)
  rect(c, x, head - 9, 2, 3, gold)
  rect(c, x - 2, head - 6, 5, 2, cream)
  rect(c, x - 1, head - 4, 2, 3, gold)
}

export function drawWorldEvents(c, g) {
  const w = g.world
  if (!w || g.finish) return
  if (w.bolt && !bossFight(g)) warning(c, g, w.bolt)
  if (w.goldrush) for (const item of g.drops) {
    if (item.cashUntil == null || item.x < g.cam - 6) continue
    const left = item.cashUntil - g.clock
    if (left <= 0 || left > 1) continue
    rect(c, item.x - 5, item.y + 9, 11, 3, dark)
    rect(c, item.x - 4, item.y + 10, Math.ceil(left * 9), 1, gold)
  }
  if (w.flying) for (const p of g.players) {
    if (!p.hp || p.ground || p.rl?.sail || !(w.flying & (1 << p.id))) continue
    const y = p.y + 14 - ((g.clock * 17) % 5)
    for (const side of [-1, 1]) {
      const x = p.x + 8 * side
      rect(c, x, y, 2, 2, cream)
      rect(c, x + side * 2, y + 2, 2, 2, p.id ? gold : mint)
      rect(c, x - side * 2, y + 2, 2, 2, p.id ? gold : mint)
    }
  }
}
