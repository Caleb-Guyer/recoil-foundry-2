import { allBosses as bosses, total } from './catalog.js'
import { loadCargo, freightItems, freightPairs } from './freight.js'
import { rect, line, disk, ring, clamp, gold, mint, cream, dark } from './ink.js'

const { abs, cos, sin, min, max, hypot, PI } = Math
const violet = '#dfafff'
const routes = {
  loom: {
    name: 'Sky Loom',
    job: 'convoy',
    scene: 12,
    mod: 'light',
    hint: 'Chain 3 hoops without touching deck',
    starter: 'kite',
    pads: [
      [23, 182, 86],
      [143, 116, 60],
      [248, 175, 81],
      [364, 129, 69],
      [432, 199, 56],
    ],
  },
  bells: {
    name: 'Bell Foundry',
    job: 'pulse',
    scene: 6,
    mod: 'normal',
    hint: 'Shoot all 3 bells to reflect fire',
    starter: 'drum',
    pads: [
      [46, 182, 90],
      [156, 130, 69],
      [219, 78, 75],
      [287, 130, 69],
      [376, 182, 90],
    ],
  },
  mint: {
    name: 'Star Mint',
    job: 'quarry',
    scene: 11,
    mod: 'jackpot',
    hint: 'Catch 3 flying nuggets off the deck',
    starter: 'coin',
    pads: [
      [29, 179, 73],
      [92, 103, 73],
      [206, 148, 100],
      [347, 103, 73],
      [410, 179, 73],
    ],
  },
}
const ids = Object.keys(routes)
// Discovery is boarding a real detour, not just finding or holding its key.
export function visitedSidings(profile, ride) {
  const visits = {}
  const path = Array.isArray(ride?.path) ? ride.path : []
  for (const id of ids) {
    const boarded = ride?.siding?.id === id || path.some(stop => stop?.siding === id)
    if (profile?.sidings?.[id] === true || (boarded && !ride?.practice)) visits[id] = true
  }
  return visits
}
const used = (g, id) => g.path.some((stop) => stop.siding === id)

// The pass survives a redraw, a declined detour and any scheduled boss.
// Raid flags belong to the chosen ticket, never the replacement destination.
export function sidingOffer(g) {
  const siding = g.sidingPass
  if (
    !ids.includes(siding) ||
    g.mode !== 'draft' ||
    g.practice ||
    used(g, siding) ||
    g.level + 1 >= total(g) ||
    g.line?.duelAt === g.level + 1 ||
    !g.choices?.length ||
    g.choices.some((c) => bosses.includes(c.job))
  )
    return null
  const { name, job, scene, mod, hint } = routes[siding]
  return { siding, name, job, scene, mod, hint }
}

// Keep the key on the high path in car three. Search for clear sky away
// from the mail, locker, key objectives and platform edges, without RNG draws.
function hangKey(g, id) {
  let key,
    best = -Infinity
  // Room is capped. Nothing beyond the search box plus that clearance
  // and the pickup radius can change any candidate's score.
  const left = 956, right = 1256, top = 66, bottom = 96, clearance = 65
  const avoid = [g.freight, g.nextLocker, ...g.drops, ...g.gates.map((gate) => gate.target)].filter(
    (v) => {
      if (!v) return false
      const reach = clearance + (v.loot ? 46 : 20)
      return v.x >= left - reach && v.x <= right + reach &&
        v.y >= top - reach && v.y <= bottom + reach
    },
  )
  const tiles = g.tiles.filter(
    (t) => t.x + t.w >= left - clearance && t.x <= right + clearance &&
      t.y >= top - clearance && t.y <= bottom + clearance,
  )
  const bias = 1030 + (((g.seed ^ (g.level * 41)) >>> 0) % 173)
  for (let x = left; x <= right; x += 15) {
    for (let y = top; y <= bottom; y += 10) {
      let room = clearance
      for (const v of avoid) room = min(room, hypot(v.x - x, v.y - y) - (v.loot ? 46 : 20))
      for (const t of tiles) room = min(room, hypot(clamp(x, t.x, t.x + t.w) - x, t.y - y))
      const score = room - abs(x - bias) * 0.12 - abs(y - 76) * 0.25
      if (score > best) {
        best = score
        key = { id, x, y }
      }
    }
  }
  return key
}

export function setupSidings(g, card) {
  g.siding = g.switchKey = null
  if (g.practice) return
  if (!g.arena && g.job !== 'escape' && !g.sidingPass && g.level < total(g) - 1) {
    const id = ids.map((_, i) => ids[((g.seed >>> 0) + i) % ids.length]).find((k) => !used(g, k))
    if (id) g.switchKey = hangKey(g, id)
  }
  const id = card.siding
  if (!ids.includes(id) || id !== g.sidingPass || used(g, id)) return
  const route = routes[id]
  if (g.job !== route.job || g.scene !== route.scene || g.mod !== route.mod) return
  g.sidingPass = null
  g.path.at(-1).siding = id
  if (!g.profile.sidings?.[id]) {
    g.profile.sidings = { ...g.profile.sidings, [id]: true }
    g.dirty = true
  }
  const s = (g.siding = { id, name: route.name, progress: 0 })
  g.tiles = route.pads.map(([x, y, w], i) => ({ x, y, w, style: (i + g.scene) % 4 }))
  if (id === 'loom') {
    s.threads = []
    s.last = { x: 65, y: 181 }
  } else if (id === 'bells') {
    s.bells = [
      { x: 92, y: 123 },
      { x: 256, y: 199 },
      { x: 420, y: 123 },
    ]
  } else {
    const ore = g.foes.filter((e) => e.ore)
    for (const [i, e] of ore.entries()) {
      e.x = e.home = [129, 256, 383][i]
      e.y = e.base = [161, 82, 161][i]
    }
    g.flora = [
      { kind: 'prism', x: 73, y: 118, cd: 0 },
      { kind: 'prism', x: 439, y: 118, cd: 0 },
    ]
  }
}

// Reserve space in the existing objective panel for both the normal job
// and its optional target. No new panels over the playfield.
export function sidingHint(g) {
  const s = g.siding
  if (!s) return
  const goal =
    s.id === 'loom'
      ? '6 hoops / No deck'
      : s.id === 'bells'
        ? 'Dodge waves / Shoot bells'
        : 'Grab 9 ore / Air catch'
  return goal + (s.progress === 3 ? '  +2 freight' : '  ' + s.progress + '/3')
}

function advance(g, s, p, a) {
  if (s.progress >= 3) return
  if (++s.progress === 3) {
    a.pop(g, p.x, p.y - 24, '+2 FREIGHT', violet)
    a.sound(g, 'pickup', p.x)
  }
}
function chime(g, s, b, p, a) {
  b.owner = p.id
  b.life = 1.65
  b.left = 6
  advance(g, s, p, a)
  a.ring(g, b.x, b.y, 39, gold)
  a.burst(g, b.x, b.y, cream, 6)
  a.sound(g, 'whistle', b.x)
}
export const sidingHooks = {
  travel(g, shot, a) {
    const s = g.siding
    if (g.guardian || !s?.bells || !shot.p.hp) return
    for (const b of s.bells) {
      if (b.owner == null && a.dist(b, shot) < 14 + shot.r) chime(g, s, b, shot.p, a)
    }
  },
  collect(g, p, item, a) {
    const s = g.siding
    if (!s) return
    if (s.id === 'loom' && item.hoop) {
      const { x, y } = item
      s.threads.push({ x, y, X: s.last.x, Y: s.last.y, owner: p.id, life: 3, hits: [] })
      s.last = { x, y, owner: p.id }
      advance(g, s, p, a)
      a.ring(g, x, y, 35, mint)
    } else if (
      s.id === 'mint' &&
      item.kind === 'ore' &&
      !item.cold &&
      item.y < 231 &&
      (!p.ground || p.stand)
    ) {
      // One good catch juggles the remaining loose nuggets for a teammate.
      for (const d of g.drops) {
        if (d !== item && d.kind === 'ore' && !d.cold && d.y > 110 && d.y < 231)
          d.vy = min(d.vy, -148)
      }
      advance(g, s, p, a)
      a.ring(g, item.x, item.y, 29, violet)
      for (let i = 0; i < 5; i++)
        a.round(g, p, item.x, item.y, (i * 2 * PI) / 5 - PI / 2, 359, 23, 'spark', {
          r: 3,
          smart: true,
        })
    }
  },
}

function weave(g, s, a) {
  // The last catcher carries the chain. A partner can take it mid-flight,
  // or stay below to clear the deck without breaking a teammate's streak.
  const holder = g.players[s.last.owner]
  if (holder && s.progress < 3 && (!holder.hp || (holder.ground && !holder.stand))) s.progress = 0
  for (const z of s.threads) {
    z.life -= a.dt
    const u = z.X - z.x,
      v = z.Y - z.y
    for (const e of g.foes) {
      if (e.hp <= 0 || e.warn > 0 || e.shroud || z.hits.includes(e.uid)) continue
      const t = clamp(((e.x - z.x) * u + (e.y - z.y) * v) / (u * u + v * v || 1), 0, 1)
      if (hypot(e.x - z.x - u * t, e.y - z.y - v * t) > e.r + 5) continue
      z.hits.push(e.uid)
      a.damage(g, e, 62, g.players[z.owner], 'thread')
    }
  }
  s.threads = s.threads.filter((z) => z.life > 0)
}

function reflect(g, s, a) {
  for (const b of s.bells) {
    if (b.owner == null) {
      const p = g.players.find((p) => p.hp > 0 && p.dash > 0 && a.dist(p, b) < 21)
      if (p) chime(g, s, b, p, a)
    }
    if (!(b.life > 0)) continue
    b.life -= a.dt
    for (const shot of g.enemy) {
      if (!b.left || shot.remove || a.dist(b, shot) > 112) continue
      b.left--
      shot.remove = true
      a.round(
        g,
        g.players[b.owner],
        shot.x,
        shot.y,
        Math.atan2(-shot.vy, -shot.vx),
        390,
        43,
        'spark',
        { smart: true, r: 3 },
      )
      a.burst(g, shot.x, shot.y, cream, 3)
    }
  }
}

export function tickSidings(g, a) {
  const k = g.switchKey
  if (
    k &&
    k.x < g.cam + 510 &&
    k.x >= g.cam &&
    g.players.some((p) => p.hp > 0 && a.dist(p, k) < 23)
  ) {
    g.sidingPass = k.id
    g.switchKey = null
    a.sound(g, 'whistle', k.x)
    a.pop(g, k.x, k.y - 21, 'SECRET ROUTE', gold)
    a.ring(g, k.x, k.y, 38, gold)
    if (!(g.toastT > 0)) {
      g.toast = routes[k.id].name + '  /  Route key saved'
      g.toastT = 2.7
    }
  }
  const s = g.siding
  if (!s) return
  if (s.id === 'loom') weave(g, s, a)
  else if (s.id === 'bells') reflect(g, s, a)
  else {
    // Pickup magnetism can lift a grounded nugget. Test the landing
    // before that pull, using the same gravity as pickups() in sim.
    for (const d of g.drops)
      if (d.kind === 'ore' && d.y + (d.vy + 432 * a.dt) * a.dt >= 231) d.cold = true
  }
}

// Finish the closest unevolved pair first, including a lone maxed stack.
// If there is no partial link, start one from this route's freight family.
function stamp(g, starter) {
  const bag = g.cargo || {}
  let best = -1,
    prize = 'scrap'
  for (const [l, r] of freightPairs) {
    const x = bag[l] || 0,
      y = bag[r] || 0
    if (x + y === 8) continue
    const value =
      (x && y && x + y >= 4 ? 0 : 10 + min(x + y, 4)) + (l === starter || r === starter ? 0.5 : 0)
    if (value > best) {
      best = value
      prize = x === y && starter === r ? r : x <= y ? l : r
    }
  }
  loadCargo(g, prize)
  return freightItems[prize]?.[0] || '+6 scrap'
}

export function finishSiding(g) {
  const s = g.siding
  if (!s || s.paid) return
  s.paid = true
  const { starter } = routes[s.id]
  const prizes = [stamp(g, starter)]
  if (s.progress === 3) prizes.push(stamp(g, starter))
  g.awards.push(s.name + '  /  ' + prizes.join(' + '))
}

function twinkle(c, x, y, col) {
  rect(c, x - 2, y, 5, 1, col)
  rect(c, x, y - 3, 1, 7, col)
  rect(c, x, y, 1, 1, cream)
}
function chain(c, x, y) {
  for (let j = y; j > 31; j -= 6) {
    rect(c, x - 1, j - 4, 3, 6, dark)
    rect(c, x, j - 3, 1, 4, '#9580a6')
  }
}
function keyArt(c, k, t) {
  const x = k.x,
    y = k.y + 3 * sin(3 * t)
  chain(c, x, y - 13)
  disk(c, x, y, 14, '#321449ad')
  ring(c, x, y, 15, dark)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const dx = side * (24 - i * 3)
      line(c, x + side * 10, y - 4 + i * 4, x + dx, y - 10 + i * 5, dark, 4)
      line(c, x + side * 10 + 1, y - 3 + i * 4, x + dx + 1, y - 9 + i * 5, i ? violet : cream, 2)
    }
    twinkle(c, x + side * 21, y + 10 + 4 * cos(5 * t + side), gold)
  }
  ring(c, x, y, 14, violet)
  rect(c, x - 3, y - 2, 6, 14, dark)
  rect(c, x - 7, y + 3, 6, 9, dark)
  rect(c, x - 5, y + 4, 4, 2, gold)
  rect(c, x - 5, y + 9, 4, 2, gold)
  rect(c, x - 1, y - 1, 3, 12, gold)
  rect(c, x + 1, y - 1, 1, 11, cream)
  disk(c, x, y - 5, 8, dark)
  disk(c, x, y - 5, 6, gold)
  disk(c, x, y - 5, 3, dark)
  rect(c, x - 3, y - 10, 5, 2, cream)
}
function bellArt(c, b, t) {
  const { x, y } = b,
    lit = b.owner != null,
    left = max(0, b.life || 0)
  const bright = lit ? mint : gold,
    shade = lit ? '#1e7169' : '#aa4932'
  chain(c, x, y - 12)
  if (left > 0) {
    const d = (1.65 - left) * 82
    for (let i = 0; i < 12; i++) {
      const angle = (i * PI) / 6 + t
      rect(c, x + cos(angle) * d, y + sin(angle) * d, 2, 2, mint)
    }
  }
  rect(c, x - 4, y - 15, 9, 6, dark)
  rect(c, x - 2, y - 14, 5, 4, bright)
  disk(c, x + 4 * sin(17 * t) * left, y + 9, 4, dark)
  disk(c, x + 4 * sin(17 * t) * left, y + 9, 2, bright)
  disk(c, x, y - 2, 10, dark)
  rect(c, x - 10, y - 3, 21, 11, dark)
  rect(c, x - 13, y + 4, 27, 6, dark)
  disk(c, x, y - 2, 8, shade)
  rect(c, x - 8, y - 3, 17, 9, shade)
  rect(c, x - 11, y + 5, 23, 3, bright)
  rect(c, x - 7, y - 5, 4, 9, bright)
  rect(c, x - 6, y - 7, 3, 6, cream)
  rect(c, x + 6, y - 4, 2, 8, bright)
  if (!lit) twinkle(c, x + 13, y - 10 + sin(4 * t + x) * 3, cream)
}
function threadArt(c, z, t) {
  const u = z.X - z.x,
    v = z.Y - z.y
  line(c, z.x, z.y, z.X, z.Y, '#241d4766', 3)
  line(c, z.x + 1, z.y + 1, z.X + 1, z.Y + 1, z.life > 0.4 ? mint : '#94a3b4')
  for (let i = 0; i < 4; i++) {
    const k = (i * 0.25 + t * 0.62) % 1
    rect(c, z.x + u * k, z.y + v * k, 3, 3, cream)
  }
  disk(c, z.x, z.y, 4, dark)
  disk(c, z.x, z.y, 2, gold)
}
export function drawSidings(c, g) {
  const k = g.switchKey,
    s = g.siding,
    t = g.clock
  if (k && abs(k.x - g.cam - 256) < 290) keyArt(c, k, t)
  if (!s) return
  if (s.id === 'bells') for (const b of s.bells) bellArt(c, b, t)
  else if (s.id === 'loom') {
    for (const z of s.threads) threadArt(c, z, t)
    const { x, y } = s.last
    rect(c, x - 6, y - 6, 13, 12, dark)
    rect(c, x - 4, y - 4, 9, 8, mint)
    for (const side of [-1, 1]) {
      rect(c, x - 8, y + 5 * side - 1, 17, 3, dark)
      rect(c, x - 7, y + 5 * side, 15, 1, gold)
    }
    for (let j = -3; j <= 3; j += 3) line(c, x + j + 1, y - 3, x + j - 1, y + 3, cream)
  } else {
    for (const e of g.foes)
      if (e.ore && e.hp > 0) {
        ring(c, e.x, e.y, 20, '#39234a')
        for (let i = 0; i < 5; i++) {
          const a = t + (i * PI * 2) / 5
          twinkle(c, e.x + 20 * cos(a), e.y + 20 * sin(a), gold)
        }
      }
    for (const d of g.drops)
      if (d.kind === 'ore' && !d.cold) {
        ring(c, d.x, d.y, 9, violet)
        twinkle(c, d.x + 7, d.y - 7, cream)
      }
  }
}
