import { rect, line, disk, ring, dark, cream, mint, gold, red, clamp } from './ink.js'

const prize = (boss, name, desc, tip) => [name, desc, 'trophy', boss, null, tip]
export const trophies = {
  tr_pearl: prize(
    'kraken',
    'Black pearl',
    'Trap enemy bullets in bubbles.',
    'Each trapped shot bursts into pearls.',
  ),
  tr_tide: prize(
    'kraken',
    'Riptide',
    'Hard landings release two tidal waves.',
    'Waves carry through enemies on the deck.',
  ),
  tr_honey: prize(
    'queen',
    'Royal jelly',
    'Gather pollen from kills to heal.',
    'Every fifth kill grows a healing pod.',
  ),
  tr_sting: prize(
    'queen',
    'Stinger nest',
    'Your shots plant delayed stings.',
    'Each sting hatches into two hunters.',
  ),
  tr_fate: prize(
    'oracle',
    'Foresight',
    'A star blocks a hit and warps you.',
    'Once per leg. Return to your last jump.',
  ),
  tr_sky: prize(
    'oracle',
    'Night chart',
    'Jump twice to link a pair of stars.',
    'The beam cuts foes between takeoffs.',
  ),
  tr_drill: prize(
    'digger',
    'Tunnel bore',
    'Drill a path when you dash or kick.',
    'The trail damages foes for a second.',
  ),
  tr_ore: prize(
    'digger',
    'Gem cutter',
    'Every fourth shot fires a crystal.',
    'Crystals bounce and pierce three foes.',
  ),
  tr_bay: [
    'Bomb bay',
    'Tap down in air for a strafing run.',
    'trophy',
    'baron',
    null,
    'Land and take off to call another plane.',
  ],
  tr_rails: [
    'Sky rails',
    'Hold jump and shoot to lay sky rails.',
    'trophy',
    'baron',
    null,
    'Land on a new rail to fire both cannons.',
  ],
  tr_eye: [
    'Deadeye',
    'Fly over foes. Fire to hit every mark.',
    'trophy',
    'marshal',
    null,
    'Pass overhead to mark up to six machines.',
  ],
  tr_coin: [
    'Heads or tails',
    'Jump to flip a coin. Fire to split it.',
    'trophy',
    'marshal',
    null,
    'Gold fans bullets. Silver reflects fire.',
  ],
  tr_saw: [
    'Chain saw',
    'A trailing saw cuts across your path.',
    'trophy',
    'twins',
    null,
    'Stretch the chain to shred enemy shots.',
  ],
  tr_twin: [
    'Looking glass',
    'A mirror twin shoots from across town.',
    'trophy',
    'twins',
    null,
    'Cross your twin to spark a laser burst.',
  ],
}

const { min, max, abs, cos, sin, PI, hypot } = Math
const silver = '#9ddfff'
const targetable = (g, e, a) =>
  e.hp > 0 &&
  !e.object &&
  !e.vault &&
  !(e.warn > 0) &&
  !(e.kind === 'boss' && g.brake) &&
  a.inside(g, e)
const point = (p) => ({ x: p.x, y: p.y })
const state = () => ({ path: [], marks: [], crossed: [], armed: true, canLay: true })
function stage(g) {
  for (const p of g.players) p.tr = state()
}
function pellet(g, p, o, angle, d, a, opts = {}) {
  return a.round(g, p, o.x, o.y, angle, 475, d, 'spark', { source: 'trophy', ...opts })
}
function jump(g, p, a) {
  if (g.m.tr_coin) {
    p.tr.coin = { x: p.x, y: p.y, vx: 108 * p.face, t: 0, y0: p.y }
    a.sound(g, 'pickup', p.x)
  }
}
function land(g, p, vy, a) {
  const r = (p.tr ??= state())
  r.armed = true
  r.canLay = true
  r.crossed = []
  if (g.m.tr_rails && p.stand?.sky && !p.stand.spent) {
    p.stand.spent = true
    for (const side of [-1, 1]) {
      const o = { x: p.stand.x + p.stand.w / 2 + side * 13, y: p.stand.y - 9 }
      pellet(g, p, o, side > 0 ? 0 : PI, 76, a, { through: 5, r: 5 })
      a.burst(g, o.x, o.y, mint)
    }
    a.sound(g, 'blast', p.x)
  }
}
function occupied(g, rail) {
  return g.players.some((p) => p.hp > 0 && p.ground && p.stand === rail)
}
function layRail(g, p, info, a) {
  const r = p.tr
  if (p.ground || !r.hold || !r.canLay || p.slam || p.drop || p.y > 207) return
  // Lead the landing with the shot's actual recoil. Never change its impulse.
  const y = Math.round(p.y + 23),
    w = 96
  const k = info.k * (g.m.cloud ? 1.25 : 1),
    vx = p.vx - cos(info.a) * k,
    vy = p.vy - sin(info.a) * k
  const flight = (Math.sqrt(vy * vy + 2 * 400 * 13) - vy) / 400
  const lead = clamp(vx * flight * 0.77, -120, 120)
  const x = Math.round(clamp(p.x - w / 2 + lead, g.left - 4, max(g.left - 4, g.right + 4 - w)))
  if (g.tiles.some((b) => abs(y - b.y) < 17 && x < b.x + b.w && x + w > b.x)) return
  const mine = g.tiles.filter((b) => b.sky && b.owner === p.id)
  if (mine.length >= 2) {
    const old = mine.find((b) => !occupied(g, b))
    if (!old) return
    g.tiles.splice(g.tiles.indexOf(old), 1)
  }
  r.canLay = false
  g.tiles.push({ x, y, w, style: 1, owner: p.id, sky: true, expires: g.clock + 4 })
  a.burst(g, x + w / 2, y, mint, 7)
}
function airRaid(g, p, u, a) {
  const r = p.tr
  if ((u.drop || p.dropQueued) && !p.ground && r.armed && !r.plane) {
    r.armed = false
    const dir = p.face > 0 ? 1 : -1
    r.plane = { x: dir > 0 ? g.left : g.right, y: 49 - g.lift, dir, count: 0, t: 0 }
    a.sound(g, 'whistle', p.x)
  }
  const b = r.plane
  if (!b) return
  b.x += a.dt * 472 * b.dir
  b.t += a.dt
  b.y = 46 - g.lift + sin(b.t * 5) * 9
  if (b.t >= 1.21) {
    r.plane = null
    return
  }
  if (b.t >= b.count * 0.075) {
    b.count++
    const e = a.nearest(g, b, 355, (q) => targetable(g, q, a) && abs(q.x - b.x) < 46)
    pellet(g, p, b, e ? a.angle(b, e) : PI / 2, 29, a, { through: 1, r: 3 })
    a.burst(g, b.x, b.y + 5, gold, 2)
  }
}
function flip(g, p, a) {
  const c = p.tr.coin
  if (!c) return
  c.t += a.dt
  c.x += a.dt * c.vx
  c.y = c.y0 - 420 * c.t + 350 * c.t * c.t
  if (c.x <= g.left || c.x >= g.right) {
    c.x = clamp(c.x, g.left, g.right)
    c.vx *= -1
  }
  if (c.t > 1.2) p.tr.coin = null
}
function split(g, p, c, a) {
  if (c.t < 0.14) return
  const heads = c.t < 0.6
  p.tr.coin = null
  a.ray(g, p.x, p.y, c.x, c.y, heads ? gold : silver)
  a.ring(g, c.x, c.y, heads ? 26 : 137, heads ? gold : silver)
  a.sound(g, 'chain', c.x, 3)
  if (heads) {
    const e = a.nearest(g, c, 380, (q) => targetable(g, q, a))
    const aim = e ? a.angle(c, e) : p.angle
    for (let i = -3; i <= 3; i++) pellet(g, p, c, aim + i * 0.19, 18, a, { smart: true })
  } else {
    for (const b of g.enemy) {
      if (b.remove || a.dist(b, c) > 137) continue
      b.remove = true
      pellet(g, p, b, Math.atan2(-b.vy, -b.vx), 50, a, { smart: true, r: 4 })
    }
    a.explosion(g, p, c.x, c.y, 79, 64)
  }
}
function mark(g, p, a) {
  const r = p.tr
  r.marks = r.marks.filter((uid) => g.foes.some((e) => e.uid === uid && targetable(g, e, a)))
  if (p.ground || r.marks.length >= 6) return
  for (const e of g.foes) {
    if (
      !targetable(g, e, a) ||
      p.y >= e.y - 7 ||
      abs(p.x - e.x) > e.r + 14 ||
      r.crossed.includes(e.uid) ||
      r.marks.includes(e.uid)
    )
      continue
    r.marks.push(e.uid)
    r.crossed.push(e.uid)
    a.sound(g, 'chain', e.x, r.marks.length)
    if (r.marks.length >= 6) break
  }
}
function hammer(g, p, a) {
  const r = p.tr
  if (!r.marks.length) return
  for (const id of r.marks) {
    const e = g.foes.find((e) => e.uid === id)
    if (!e || !targetable(g, e, a)) continue
    a.ray(g, p.x, p.y, e.x, e.y, gold)
    a.damage(g, e, 82 + 12 * r.marks.length, p, 'trophy')
  }
  a.impact(g, 2)
  a.sound(g, 'blast', p.x)
  r.marks = []
}
function tether(g, p, a) {
  const r = p.tr
  r.path.push(point(p))
  if (r.path.length > 29) r.path.shift()
  const o = r.path[0]
  const x = o.x - p.x,
    y = o.y - p.y,
    d = x * x + y * y
  if (d < 22 ** 2) return
  function cuts(q) {
    const dx = q.x - p.x,
      dy = q.y - p.y
    const u = clamp((dx * x + dy * y) / d, 0, 1)
    return hypot(dx - u * x, dy - u * y) < q.r + 6
  }
  for (const e of g.foes) {
    if (!targetable(g, e, a) || !cuts(e) || e['saw' + p.id] > g.clock) continue
    e['saw' + p.id] = g.clock + 0.24
    a.damage(g, e, 28, p, 'trophy')
    a.burst(g, e.x, e.y, gold, 4)
  }
  if (d > 86 ** 2)
    for (const b of g.enemy)
      if (!b.remove && cuts(b)) {
        b.remove = true
        a.burst(g, b.x, b.y, mint, 4)
      }
}
function twin(g, p) {
  return { x: g.left + g.right - p.x, y: p.y }
}
function crossing(g, p, a) {
  const r = p.tr,
    q = twin(g, p)
  const gap = p.x - q.x
  if (abs(gap) > 80) r.side = Math.sign(gap)
  if (r.side && gap * r.side < 0) {
    r.side = 0
    a.ray(g, p.x, g.ceiling, p.x, 244, mint)
    a.ray(g, g.left, p.y, g.right, p.y, silver)
    a.sound(g, 'blast', p.x)
    for (const e of g.foes)
      if (targetable(g, e, a) && min(abs(e.x - p.x), abs(e.y - p.y)) < e.r + 6)
        a.damage(g, e, 72, p, 'trophy')
  }
}
function tick(g, p, u, a) {
  // Departures saved before trophies were added have no per-pilot state.
  p.tr ??= state()
  const m = g.m
  if (m.tr_bay) airRaid(g, p, u, a)
  if (m.tr_rails) {
    p.tr.hold = u.hold && !u.down
    g.tiles = g.tiles.filter((b) => !b.sky || b.expires > g.clock || occupied(g, b))
  }
  if (m.tr_coin) flip(g, p, a)
}
function after(g, p, u, a) {
  if (g.m.tr_eye) mark(g, p, a)
  if (g.m.tr_saw) tether(g, p, a)
  if (g.m.tr_twin) crossing(g, p, a)
}
function fire(g, p, info, a) {
  if (info.echo) return
  if (g.m.tr_rails) layRail(g, p, info, a)
  if (g.m.tr_eye) hammer(g, p, a)
  if (g.m.tr_coin && p.tr.coin) split(g, p, p.tr.coin, a)
  if (g.m.tr_twin) {
    const o = twin(g, p)
    const n = min(5, info.n)
    for (let i = 0; i < n; i++)
      pellet(
        g,
        p,
        o,
        PI - info.a + (i - (n - 1) / 2) * info.spread,
        (info.d * 0.65 * info.n) / n,
        a,
        { through: 1, life: 0.92 },
      )
    a.burst(g, o.x, o.y, silver, 4)
  }
}
function plane(c, x, y, t, dir = 1) {
  const box = (u, v, w, h, col) => rect(c, x + (dir > 0 ? u : -u - w), y + v, w, h, col)
  box(-10, -1, 19, 6, dark)
  box(-10, -5, 5, 6, dark)
  box(-9, -4, 3, 5, red)
  box(-8, 0, 14, 3, red)
  box(3, -2, 5, 6, gold)
  box(-3, -4, 5, 4, dark)
  box(-2, -3, 2, 2, silver)
  box(-6, -7, 13, 3, dark)
  box(-5, -6, 11, 1, cream)
  box(-6, 4, 13, 3, dark)
  box(-5, 5, 11, 1, gold)
  const h = 2 + Math.round(abs(sin(t * 25)) * 4)
  box(9, 1 - h, 1, 2 * h, mint)
}
function saw(c, x, y, t, r = 7) {
  disk(c, x, y, r + 1, dark)
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4 + t * 12
    rect(c, x + r * cos(a) - 1, y + r * sin(a) - 1, 3, 3, cream)
  }
  disk(c, x, y, r - 1, red)
  disk(c, x, y, 3, dark)
  rect(c, x - 1, y - 1, 3, 3, gold)
}
function crosshair(c, x, y, r) {
  ring(c, x, y, r, dark, 2)
  ring(c, x, y, r, gold)
  for (const i of [-1, 1]) {
    line(c, x + (r - 3) * i, y, x + (r + 2) * i, y, cream)
    line(c, x, y + (r - 3) * i, x, y + (r + 2) * i, cream)
  }
  rect(c, x - 1, y - 1, 3, 3, red)
}
function mirror(c, x, y, dir, col) {
  rect(c, x - 6, y - 7, 13, 11, dark)
  rect(c, x - 5, y - 6, 11, 5, col)
  rect(c, x - 4 + dir, y - 5, 9, 3, dark)
  rect(c, x - 2 + dir * 3, y - 4, 4, 1, cream)
  rect(c, x - 4, y, 9, 3, col)
  rect(c, x - 1 + dir * 6, y - 1, 4, 3, cream)
  for (const s of [-1, 1]) rect(c, x + 3 * s - 1, y + 4, 3, 3, col)
}
function coin(c, x, y, col, r) {
  disk(c, x, y, r + 1, dark)
  disk(c, x, y, r, col)
  ring(c, x, y, r - 2, dark)
  rect(c, x - 1, y - r + 3, 3, 2 * r - 5, cream)
}
export function drawTrophy(c, id, x, y, t = 0) {
  const i = [
    'tr_pearl',
    'tr_tide',
    'tr_honey',
    'tr_sting',
    'tr_fate',
    'tr_sky',
    'tr_drill',
    'tr_ore',
  ].indexOf(id)
  if (i >= 0) {
    const col = [mint, '#62c6fd', gold, '#ffa53c', '#c095fa', '#e29cff', '#ff7b48', '#e6a3ff'][i]
    disk(c, x, y, 11, dark)
    ring(c, x, y, 9, col)
    if (i === 0) {
      disk(c, x, y, 6, col)
      disk(c, x - 2, y - 2, 2, cream)
    }
    if (i === 1)
      for (let j = -6; j <= 6; j++) rect(c, x + j, y + Math.sin(j * 0.58) * 2, 1, 4, cream)
    if (i === 2) for (let j = -1; j <= 1; j++) disk(c, x + j * 4, y + j * j * 6 - 3, 3, col)
    if (i === 3) for (let j = -1; j <= 1; j++) line(c, x - 6, y + j * 4, x + 7, y, col, 2)
    if (i === 4) {
      rect(c, x - 6, y - 2, 13, 5, cream)
      disk(c, x, y, 3, col)
      disk(c, x, y, 1, dark)
    }
    if (i === 5)
      for (let j = 0; j < 5; j++)
        line(c, x, y, x + cos(j * 1.257 + t) * 6, y + sin(j * 1.257 + t) * 6, cream, 2)
    if (i === 6)
      for (let j = 0; j < 4; j++) rect(c, x - 5 + j * 3, y - 6 + j * 2, 2, 12 - j * 3, col)
    if (i === 7)
      for (let d of [-1, 1]) for (let k of [-1, 1]) line(c, x, y + 7 * k, x + d * 5, y, col, 2)
    return
  }
  switch (id) {
    case 'tr_bay':
      plane(c, x, y, t)
      break
    case 'tr_saw':
      saw(c, x, y, t, 9)
      break
    case 'tr_rails':
      for (let i = 0; i < 2; i++) {
        const u = x - 10 + i * 7,
          v = y + 4 - i * 9
        rect(c, u, v, 14, 5, dark)
        rect(c, u + 1, v, 12, 2, mint)
        rect(c, u + 3, v + 3, 3, 1, gold)
        rect(c, u + 8, v + 3, 3, 1, gold)
      }
      break
    case 'tr_eye':
      crosshair(c, x, y, 8)
      break
    case 'tr_coin':
      coin(c, x - 3, y - 3, gold, 7)
      coin(c, x + 3, y + 3, silver, 7)
      break
    case 'tr_twin':
      mirror(c, x - 5, y - 3, 1, mint)
      mirror(c, x + 5, y + 3, -1, silver)
      break
  }
}
function draw(c, g) {
  const t = g.clock
  if (g.m.tr_rails)
    for (const b of g.tiles)
      if (b.sky) {
        rect(c, b.x, b.y, b.w, 2, b.spent ? silver : mint)
        if (!b.spent) for (const k of [-16, 10]) rect(c, b.x + b.w / 2 + k, b.y - 4, 6, 4, gold)
        rect(c, b.x, b.y + 4, clamp((b.expires - t) / 4, 0, 1) * b.w, 1, cream)
      }
  for (const p of g.players) {
    const r = p.tr
    if (!r || !p.hp) continue
    const b = r.plane
    if (b) {
      line(c, b.x - 9 * b.dir, b.y, b.x - 32 * b.dir, b.y + 3, cream)
      plane(c, b.x, b.y, t, b.dir)
    }
    if (r.coin) coin(c, r.coin.x, r.coin.y, r.coin.t < 0.6 ? gold : silver, 6)
    for (const id of r.marks) {
      const e = g.foes.find((e) => e.uid === id && e.hp > 0)
      if (e) crosshair(c, e.x, e.y - e.r - 11, 6)
    }
    if (g.m.tr_twin && g.left != null) {
      const q = twin(g, p)
      mirror(c, q.x, q.y, -p.face, silver)
    }
    if (r.path.length) {
      const o = r.path[0],
        len = hypot(o.x - p.x, o.y - p.y)
      if (len < 22) continue
      line(c, p.x, p.y, o.x, o.y, dark, 2)
      for (let k = 0; k < len; k += 6)
        rect(
          c,
          p.x + ((o.x - p.x) * k) / len,
          p.y + ((o.y - p.y) * k) / len,
          3,
          2,
          len > 86 ? mint : cream,
        )
      saw(c, o.x, o.y, t)
    }
  }
}
export const trophyHooks = { stage, tick, after, fire, jump, land, draw }
