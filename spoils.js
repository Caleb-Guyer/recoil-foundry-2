import { rect, line, ring, disk, clamp, cream, gold, mint, dark, red } from './ink.js'
const { abs, cos, sin, hypot, max, min, PI } = Math
const blue = '#59ccff',
  rose = '#f974ba'
const point = (p) => ({ x: p.x, y: p.y })
const stock = () => ({
  pearlCD: 0,
  pearls: [],
  waves: [],
  stings: [],
  nestCD: 0,
  honey: [],
  beams: [],
  trails: [],
  drilling: false,
  ores: 0,
})
function stage(g) {
  for (const p of g.players) {
    p.spoils = stock()
    if (!g.m.tr_honey) p.pollen = 0
  }
}
const gear = (p) => (p.spoils ??= stock())
const target = (g, e, a) =>
  e.hp > 0 && !(e.warn > 0) && !e.vault && !(e.kind === 'boss' && g.brake) && a.inside(g, e)
function jump(g, p, a) {
  const s = gear(p)
  if (g.m.tr_fate) s.spawn = point(p)
  if (g.m.tr_sky) {
    if (!s.star) s.star = point(p)
    else {
      s.beams.push({ start: s.star, end: point(p), life: 2.6, cd: 0 })
      s.star = null
      a.sound(g, 'rail', p.x)
    }
  }
}
function hurt(g, p, x, a) {
  if (!g.m.tr_fate) return false
  const s = gear(p)
  if (s.spent) return false
  s.spent = true
  const old = point(p)
  const pos = s.spawn || old
  p.x = clamp(pos.x, g.left, g.right)
  p.y = clamp(pos.y, g.ceiling, 234)
  if (g.gaps.some((h) => p.x > h.x && p.x < h.x + h.w)) p.y = min(p.y, 160)
  p.vx = 0
  p.vy = -148
  p.inv = 1.16
  p.slam = false
  p.stand = null
  p.ground = false
  p.drop = 0
  p.cut = true
  a.ray(g, old.x, old.y, p.x, p.y, mint)
  a.burst(g, old.x, old.y, mint, 11)
  a.ring(g, p.x, p.y, 26, gold)
  a.pop(g, p.x, p.y - 18, 'FORESIGHT', gold)
  a.sound(g, 'heal', p.x)
  return true
}
function fire(g, p, info, a) {
  if (!g.m.tr_ore || info.echo) return
  const s = gear(p)
  if (++s.ores % 4) return
  a.round(g, p, p.x, p.y, info.a, 476, 66, 'gem', { source: 'trophy', through: 2, banks: 2, r: 5 })
  a.sound(g, 'rail', p.x)
}
function land(g, p, vy, a) {
  if (!g.m.tr_tide || vy < 143) return
  const s = gear(p)
  for (const dir of [-1, 1]) s.waves.push({ x: p.x, y: 230, dir, hits: [] })
  a.burst(g, p.x, 237, blue, 8)
  a.sound(g, 'slam', p.x)
}
function hit(g, b, e, a) {
  if (!g.m.tr_sting || e.object || e.warn > 0 || (g.brake && e.kind === 'boss')) return
  const s = gear(b.p)
  // A shotgun blast can seed only once, regardless of pellet count.
  if (s.nestCD > 0) return
  s.nestCD = 0.24
  s.stings.push({ ...point(e), id: e.uid, wait: 0.42 })
}
function kill(g, p, e) {
  if (!g.m.tr_honey) return
  p.pollen = (p.pollen || 0) + 1
  if (p.pollen < 5) return
  p.pollen = 0
  gear(p).honey.push({ ...point(e), wait: 0 })
}
function bubble(g, p, s, a) {
  s.pearlCD = max(0, s.pearlCD - a.dt)
  if (!s.pearlCD) {
    const b = g.enemy.find((b) => !b.remove && a.dist(b, p) < 64)
    if (b) {
      b.remove = true
      s.pearls.push({ ...point(b), wait: 0.54 })
      s.pearlCD = 2.1
      a.sound(g, 'pickup', p.x)
    }
  }
  for (const b of s.pearls) {
    b.y = max(g.ceiling + 8, b.y - 36 * a.dt)
    if ((b.wait -= a.dt) > 0) continue
    a.ring(g, b.x, b.y, 18, blue)
    for (let i = -1; i < 2; i++)
      a.round(g, p, b.x, b.y, p.angle + i * 0.83, 329, 25, 'spark', {
        r: 4,
        smart: true,
        source: 'pearl',
      })
  }
  s.pearls = s.pearls.filter((q) => q.wait > 0)
}
function hatch(g, p, s, a) {
  s.nestCD = max(0, s.nestCD - a.dt)
  for (const h of s.stings) {
    const enemy = g.foes.find((e) => e.uid === h.id && e.hp > 0)
    if (enemy) Object.assign(h, point(enemy))
    if ((h.wait -= a.dt) > 0) continue
    for (let dir of [-1, 1]) {
      const x = clamp(h.x + dir * ((enemy?.r || 10) + 11), g.left, g.right)
      a.round(g, p, x, h.y, dir > 0 ? PI : 0, 402, 19, 'spark', {
        smart: true,
        r: 3,
        source: 'sting',
      })
    }
    a.burst(g, h.x, h.y, gold, 4)
  }
  s.stings = s.stings.filter((h) => h.wait > 0)
}
function jelly(g, s, a) {
  for (const h of s.honey) {
    h.wait += a.dt
    const pilot = g.players.find((u) => u.hp > 0 && u.hp < u.max && a.dist(h, u) <= 42)
    if (pilot && h.wait > 0.18) {
      a.heal(g, pilot)
      a.burst(g, h.x, h.y, gold, 7)
      h.wait = 10
    }
  }
  s.honey = s.honey.filter((h) => h.wait < 10 && h.x >= g.cam - 24)
}
function tide(g, p, s, a) {
  for (const w of s.waves) {
    w.x += w.dir * 360 * a.dt
    for (const e of g.foes)
      if (
        target(g, e, a) &&
        !w.hits.includes(e.uid) &&
        abs(e.x - w.x) < 12 + e.r &&
        e.y + e.r > 209
      ) {
        w.hits.push(e.uid)
        a.damage(g, e, 68, p, 'tide')
      }
  }
  s.waves = s.waves.filter((w) => w.x >= g.left - 19 && w.x <= g.right + 19)
}
function tick(g, p, u, a) {
  const s = gear(p),
    m = g.m
  if (m.tr_pearl) bubble(g, p, s, a)
  if (m.tr_sting) hatch(g, p, s, a)
  if (m.tr_honey) jelly(g, s, a)
  if (m.tr_tide) tide(g, p, s, a)
  if (m.tr_drill) s.origin = point(p)
}
// A tunnel and a constellation both have a lifespan and a repeating pulse.
// Compute the closest point including the endpoints, even for vertical hops.
function links(g, p, group, a, drill) {
  for (const b of group) {
    b.life -= a.dt
    if ((b.cd -= a.dt) > 0) continue
    b.cd = drill ? 0.21 : 0.32
    let dx = b.end.x - b.start.x,
      dy = b.end.y - b.start.y
    const len = dx * dx + dy * dy || 1
    for (const e of g.foes)
      if (target(g, e, a)) {
        const x = e.x - b.start.x,
          y = e.y - b.start.y
        const t = clamp((x * dx + y * dy) / len, 0, 1)
        if (hypot(x - t * dx, y - t * dy) < e.r + (drill ? 13 : 7))
          a.damage(g, e, drill ? 28 : 34, p, drill ? 'tunnel' : 'star')
      }
  }
  return group.filter((b) => b.life > 0)
}
function after(g, p, u, a) {
  const s = gear(p)
  if (g.m.tr_drill) {
    if (p.dash > 0) {
      if (!s.drilling) s.trails.push({ start: s.origin || point(p), end: point(p), life: 1, cd: 0 })
      else if (s.trails.length) s.trails[s.trails.length - 1].end = point(p)
    }
    s.drilling = p.dash > 0
    s.trails = links(g, p, s.trails, a, true)
  }
  if (g.m.tr_sky) s.beams = links(g, p, s.beams, a, false)
}
function gem(c, x, y, r, col) {
  for (const [sz, hue] of [
    [r + 2, dark],
    [r, col],
  ])
    for (let i = -sz; i <= sz; i++)
      rect(c, x - abs(sz - abs(i)), y + i, 2 * (sz - abs(i)) + 1, 1, hue)
  rect(c, x - 2, y - 1, 5, 1, cream)
  rect(c, x, y - 3, 1, 5, cream)
}
function draw(c, g, t) {
  for (const b of g.shots) if (b.kind === 'gem') gem(c, b.x, b.y, 8, rose)
  for (const p of g.players) {
    const s = p.spoils
    if (!s || p.hp <= 0) continue
    for (const b of s.pearls) {
      disk(c, b.x, b.y, 6, dark)
      disk(c, b.x, b.y, 4, '#465bbc')
      ring(c, b.x, b.y, 10, blue)
      rect(c, b.x - 4, b.y - 7, 4, 2, cream)
    }
    for (const w of s.waves) {
      for (let i = 0; i < 6; i++) {
        let y = w.y + 9 - 5 * i,
          x = w.x - w.dir * (6 * sin(i * 0.8) + i * 0.7)
        disk(c, x, y, Math.floor(8 - i * 0.5), dark)
        disk(c, x - w.dir, y - 1, Math.floor(7 - i * 0.5), i === 5 ? cream : blue)
        if (i % 2) rect(c, x - w.dir * 5, y - 3, 4, 2, mint)
      }
    }
    for (const h of s.honey) {
      const x = h.x,
        y = h.y + sin(t * 4) * 3
      disk(c, x, y, 10, dark)
      disk(c, x, y, 8, gold)
      disk(c, x, y, 6, red)
      rect(c, x - 4, y - 1, 9, 3, cream)
      rect(c, x - 1, y - 4, 3, 9, cream)
    }
    for (const h of s.stings) {
      const x = h.x,
        y = h.y - 10
      disk(c, x, y, 5, dark)
      disk(c, x, y, 3, gold)
      rect(c, x - 3, y, 7, 1, dark)
      for (const i of [-1, 1]) rect(c, x + i * 5 - 1, y - 4, 3, 3, cream)
    }
    if (g.m.tr_fate && !s.spent) gem(c, p.x + 14 * sin(t * 3), p.y - 15 + 3 * cos(t * 3), 3, gold)
    if (s.star) gem(c, s.star.x, s.star.y, 4, blue)
    for (const b of s.beams) {
      line(c, b.start.x - 1, b.start.y - 1, b.end.x - 1, b.end.y - 1, '#743890', 3)
      line(c, b.start.x, b.start.y, b.end.x, b.end.y, b.cd > 0.22 ? cream : rose)
      for (const o of [b.start, b.end]) gem(c, o.x, o.y, 5, rose)
    }
    for (const b of s.trails) {
      const x = b.start.x,
        y = b.start.y,
        X = b.end.x,
        Y = b.end.y
      line(c, x - 3, y - 3, X - 3, Y - 3, '#ff783a38', 7)
      line(c, x, y, X, Y, gold)
      const n = max(2, Math.ceil(hypot(X - x, Y - y) / 9))
      for (let i = 0; i < n; i++) {
        const f = (i + ((t * 5) % 1)) / n
        disk(c, x + (X - x) * f, y + (Y - y) * f + sin(f * 20 + t * 17) * 3, 1, cream)
      }
    }
  }
}
export const spoilsHooks = { stage, draw, tick, after, jump, land, fire, hurt, hit, kill }
