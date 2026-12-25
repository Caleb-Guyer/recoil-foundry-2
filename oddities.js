import { rect, line, dark, gold, mint, cream } from './ink.js'
import { hasMutation } from './mutations.js'

const legendary = (name, line, detail) => ({ name, line, detail, kind: 'legendary' })
const corrupted = (name, line, detail) => ({ name, line, detail, kind: 'corrupted' })
export const oddities = {
  bobbin: legendary(
    'Time Spool',
    'Hold fire to catch up to 4 light bullets.',
    'Release to fire them back as seekers.',
  ),
  anvil: legendary(
    'Sky Anvil',
    'Rise high to drop a crushing anvil.',
    'It hits below you as you start to fall.',
  ),
  loom: legendary(
    'Arc Loom',
    'Hits stretch a wire across the screen.',
    'It zaps a whole row twice.',
  ),
  foundry: legendary(
    'Pocket Foundry',
    'Kills build a convoy of gun tanks.',
    'Boss hits also build them. Max 3 each.',
  ),
  turntable: legendary(
    'Turntable',
    'Shots pierce and loop across the screen.',
    'One lap. The second pass can hit again.',
  ),
  guillotine: corrupted('Guillotine', 'Wide piercing shots deal triple damage.', 'Half fire rate.'),
  zenith: corrupted('Sun Eater', 'Double gun damage in the air.', 'Half gun damage on the ground.'),
  thorn: corrupted(
    'Thorn Crown',
    'Dash to spin a ring of cutting blades.',
    'Springs recharge 25% slower.',
  ),
  loan: corrupted(
    "Devil's Mint",
    'Firing calls 3 seeking gold shells.',
    'Costs 1 scrap per salvo. Once every 2s.',
  ),
  tar: corrupted(
    'Pitch Pipe',
    'Running leaves a trail of burning tar.',
    'Run 20% slower. Recoil still works.',
  ),
}
const owns = (g, id) => !!g.oddities?.includes(id)
const fault = (g, id) => (g.faults ?? g.oddities)?.includes(id)
const link = (id, partner, name, detail, needs) => ({
  id,
  partner,
  name,
  detail,
  active: (g, p) => owns(g, id) && !!needs(g, p),
})
export const secrets = [
  link(
    'bobbin',
    'Black Hole Heart',
    'Deep Well',
    'Gravity draws shots into a larger spool.',
    (_, p) => p && hasMutation(p, 'heart'),
  ),
  link(
    'anvil',
    'Pile driver',
    'Hammerfall',
    'Anvils throw two waves of molten iron.',
    (g) => g.m?.stomp,
  ),
  link(
    'loom',
    'Ice pick',
    'Frost Line',
    'Wires freeze every machine they touch.',
    (g) => g.cargo?.ice,
  ),
  link(
    'foundry',
    'Living Arsenal',
    'Armored Column',
    'Tanks fire twin rockets.',
    (_, p) => p && hasMutation(p, 'arsenal'),
  ),
  link(
    'turntable',
    'Bank job',
    'Side Door',
    'Looped shots home in on fresh targets.',
    (g) => g.m?.bounce,
  ),
  link(
    'guillotine',
    'Sawtooth',
    'Double Edge',
    'Blades return for another cut.',
    (g) => g.cargo?.wheel,
  ),
  link(
    'zenith',
    'Bullseye',
    'Sun Pillar',
    'Air hits call a beam from the sky.',
    (g) => g.cargo?.lens,
  ),
  link(
    'thorn',
    'Batting cage',
    'Briar Patch',
    'Spinning blades also swat bullets.',
    (g) => g.m?.bat,
  ),
  link(
    'loan',
    'Overclock',
    'Blood Money',
    'Gold salvos also fire burning shards.',
    (_, p) => p && hasMutation(p, 'boiler'),
  ),
  link('tar', 'Steam heel', 'Firewalk', 'Jump to blow up your entire trail.', (g) => g.cargo?.boot),
]
const pair = Object.fromEntries(secrets.map((s) => [s.id, s.active]))
const { cos, sin, abs, min, max, PI } = Math
const violet = '#dc9bff'
const tint = (p) => (p.id ? gold : mint)
const target = (e) => !e.object && !e.shroud && e.hp > 0 && e.warn <= 0
export function setupOddities(g) {
  g.oddityRigs = []
}
// Never put a pilot or a live target in the checkpoint. A new item can
// arrive mid-leg, and a revived partner still owns their own cooldowns.
function rig(g, p) {
  return ((g.oddityRigs ??= [])[p.id] ??= {
    load: 0,
    catchAt: 0,
    base: p.y,
    anvil: null,
    wire: null,
    tanks: [],
    buildAt: 0,
    crown: 0,
    sliceAt: 0,
    payAt: 0,
    flareAt: 0,
    trail: [],
    burnAt: 0,
  })
}
function strikeRow(g, p, y, a, freeze) {
  for (const e of g.foes) {
    if (!target(e) || !a.inside(g, e) || abs(e.y - y) > e.r + 3) continue
    if (freeze) e.ice = max(e.ice || 0, 1.2)
    a.damage(g, e, 23, p, 'loom')
  }
}
// Don't consume a partner's personal challenge or a timed parry prompt.
const catchable = (p, b) =>
  !b.remove && !b.reply && !b.heavy && !b.piercing && (b.echoOf == null || b.echoOf === p.id)
function spool(g, p, s, u, a) {
  const large = pair.bobbin(g, p)
  if (!u.fire) {
    if (!s.load) return
    const t = a.nearest(g, p, 450, target)
    const dir = u.angle ?? (t ? a.angle(p, t) : p.angle)
    // Keep unused rounds wound up if the shared projectile pool fills up.
    const n = s.load
    for (let i = 0; i < n; i++) {
      if (
        !a.round(g, p, p.x, p.y, dir + (i - (n - 1) / 2) * 0.4, 484, 41, 'swarm', {
          source: 'bobbin',
          smart: true,
          r: 3,
        })
      )
        break
      s.load--
    }
    if (s.load < n) a.ring(g, p.x, p.y, 17, tint(p))
    return
  }
  if (g.clock < s.catchAt || s.load >= (large ? 6 : 4)) return
  for (const b of g.enemy) {
    if (!catchable(p, b) || a.dist(p, b) > (large ? 67 : 32)) continue
    b.remove = true
    s.load++
    s.catchAt = g.clock + 0.42
    a.ray(g, b.x, b.y, p.x, p.y, tint(p))
    break
  }
}
function crush(g, p, s, a) {
  if (p.ground) s.base = p.y
  if (!s.anvil && p.vy >= 0 && s.base - p.y >= 51) {
    s.anvil = { x: p.x, y: p.y + 9, vy: 195 }
    s.base = p.y
  }
  const h = s.anvil
  if (!h) return
  h.vy += 1390 * a.dt
  h.y += h.vy * a.dt
  if (h.y < 238 && !a.nearest(g, h, 9, target)) return
  s.anvil = null
  h.y = min(238, h.y)
  a.explosion(g, p, h.x, h.y, 51, 84)
  if (pair.anvil(g, p))
    for (const dir of [0, PI]) {
      a.round(g, p, h.x, h.y, dir, 347, 32, 'forge', {
        source: 'anvil',
        r: 5,
        through: 2,
        life: 0.6,
      })
    }
}
function tank(g, p, s, e, a) {
  if (e.boss) {
    if (g.clock < s.buildAt) return
    s.buildAt = g.clock + 2.5
  }
  if (s.tanks.length === 3) s.tanks.shift()
  s.tanks.push({ x: e.x, y: e.y, until: g.clock + 7, fire: g.clock + 0.23, aim: 0 })
  a.ring(g, e.x, e.y, 12, tint(p))
}
function convoy(g, p, s, a) {
  while (s.tanks[0]?.until <= g.clock) s.tanks.shift()
  let rank = 0
  for (const t of s.tanks) {
    // Suspended by small jets so the convoy also follows a recoil climb.
    const x = p.x - p.face * (25 + rank * 19)
    const stop = a.clamp(x, g.left + 2, g.right - 2)
    // Stack vertically at a wall instead of following the pilot off-screen.
    const y = p.y - 6 + sin(5 * g.clock - rank) * 2 + (p.y > 110 ? -1 : 1) * abs(x - stop) * 0.74
    t.x += a.clamp(stop - t.x, -5, 5) * 0.85
    t.y += (y - t.y) * 0.1
    rank++
    if (g.clock < t.fire) continue
    const e = a.nearest(g, t, 302, target)
    if (!e) {
      t.fire = g.clock + 0.12
      continue
    }
    t.fire = g.clock + 0.88
    t.aim = a.angle(t, e)
    const twin = pair.foundry(g, p)
    for (let j = 0; j < (twin ? 2 : 1); j++)
      a.round(g, p, t.x, t.y, t.aim + (twin ? j * 0.38 - 0.19 : 0), 340, 17, 'swarm', {
        source: 'foundry',
        smart: true,
        life: 1.2,
      })
  }
}
function spike(p, t, i) {
  const angle = t * 7 + (i * PI * 2) / 3
  return { x: p.x + cos(angle) * 46, y: p.y + sin(angle) * 46 }
}
function blades(g, p, s, a) {
  for (let i = 0; i < 3; i++) {
    const h = spike(p, g.clock, i)
    if (pair.thorn(g, p))
      for (const b of g.enemy)
        if (catchable(p, b) && a.dist(b, h) < b.r + 7) {
          b.remove = true
          a.burst(g, b.x, b.y, violet, 3)
        }
    if (s.sliceAt > g.clock) continue
    const e = a.nearest(g, h, 8, target)
    if (!e) continue
    s.sliceAt = g.clock + 0.11
    a.damage(g, e, 36, p, 'thorn')
    a.burst(g, h.x, h.y, violet, 4)
  }
}
function pitch(g, p, s, a) {
  const trail = s.trail
  while (trail[0]?.until <= g.clock) trail.shift()
  if (p.ground && abs(p.vx) > 40) {
    const last = trail.at(-1)
    if (!last || a.dist(last, p) > 14) {
      if (trail.length >= 15) trail.shift()
      trail.push({ x: p.x, y: p.y + 8, until: g.clock + 2.3 })
    }
  }
  if (!trail.length || g.clock < s.burnAt) return
  s.burnAt = g.clock + 0.23
  for (const e of g.foes) {
    if (!target(e) || !a.inside(g, e) || !trail.some((h) => a.dist(e, h) < e.r + 12)) continue
    e.burn = 1.6
    e.litBy = p
    a.damage(g, e, 17, p, 'tar')
  }
}

// Port the surviving round at the edge check, after testing contact with
// targets along the entire segment. Native banks and returns still work.
export function wrapShot(g, b, left, right, deck, a) {
  if (!b.main || b.looped || !owns(g, 'turntable')) return false
  const top = g.ceiling - 18
  // Scrolling a stationary round out of view is not a shot at a wall.
  const horizontal = (b.x < left && b.vx < 0) || (b.x > right && b.vx > 0)
  const vertical = (b.y < top && b.vy < 0) || (b.y > deck && b.vy > 0)
  if (!horizontal && !vertical) return false
  b.looped = true
  // Keep the Furnace's native floor detonation even on its first lap.
  if (b.kind === 'forge' && !b.banks && !b.boomer) a.explosion(g, b.p, b.x, b.y, 56, b.d)
  b.hits.length = 0
  b.x = horizontal ? (b.vx < 0 ? right : left) : a.clamp(b.x, left, right)
  b.y = vertical ? (b.vy < 0 ? deck : top) : a.clamp(b.y, top, deck)
  if (pair.turntable(g, b.p)) b.smart = true
  // Spare the effect pool when a long spread passes through the same seam.
  if (!b.extra && !b.side && (!b.volley || !b.volley.seam)) {
    if (b.volley) b.volley.seam = true
    a.ring(g, b.x, b.y, 8, tint(b.p))
  }
  return true
}

export const oddityHooks = {
  tick(g, p, u, a) {
    if (!g.oddities?.length) return
    const s = rig(g, p)
    if (fault(g, 'tar') && p.ground && u.move) u.move *= 0.8
    if (owns(g, 'thorn')) s.dashing = p.dash > 0
    if (fault(g, 'thorn') && p.springs < 2 && p.chargeTime >= 0) p.chargeTime -= a.dt * 0.25
    if (owns(g, 'bobbin')) spool(g, p, s, u, a)
  },
  after(g, p, u, a) {
    if (!g.oddities?.length) return
    const s = rig(g, p)
    if (owns(g, 'anvil')) crush(g, p, s, a)
    if (owns(g, 'tar')) pitch(g, p, s, a)
    if (owns(g, 'thorn')) {
      if (p.dash > 0 && !s.dashing) s.crown = g.clock + 1.3
      if (s.crown > g.clock) blades(g, p, s, a)
    }
    if (s.tanks.length) convoy(g, p, s, a)
    if (s.wire && g.clock >= s.wire.next) {
      strikeRow(g, p, s.wire.y, a, pair.loom(g, p))
      if (--s.wire.pulses === 0) s.wire = null
      else s.wire.next = g.clock + 0.28
    }
  },
  kill(g, p, e, src, a) {
    if (owns(g, 'foundry') && !e.object && !e.boss) tank(g, p, rig(g, p), e, a)
  },
  jump(g, p, a) {
    if (!pair.tar(g, p)) return
    const s = rig(g, p)
    if (!s.trail.length) return
    // Each enemy can only be hit once, even when a pilot doubles back.
    for (const e of g.foes) {
      if (target(e) && a.inside(g, e) && s.trail.some((h) => a.dist(e, h) < e.r + 37))
        a.damage(g, e, 58, p, 'tar')
    }
    for (let i = s.trail.length - 1; i >= 0; i -= 3) {
      const h = s.trail[i]
      a.ring(g, h.x, h.y, 31, gold)
    }
    s.trail.length = 0
  },
  fire(g, p, info, a) {
    if (!g.oddities?.length) return
    if (fault(g, 'guillotine')) info.cd *= 2
    if (info.echo || !owns(g, 'loan') || g.scrap < 1) return
    const s = rig(g, p)
    const molten = pair.loan(g, p)
    if (g.clock < s.payAt || !a.nearest(g, p, 448, target) || g.shots.length > (molten ? 159 : 162))
      return
    s.payAt = g.clock + 2
    g.scrap--
    a.burst(g, p.x, p.y - 8, gold, 4)
    for (let i = -1; i <= 1; i++) {
      const aim = info.a + i * 0.56
      a.round(g, p, p.x, p.y, aim, 386, 29, 'swarm', {
        r: 4,
        smart: true,
        source: 'loan',
        tint: gold,
      })
      if (molten)
        a.round(g, p, p.x, p.y, aim + 0.22, 315, 14, 'spark', {
          source: 'vent',
          smart: true,
          tint: '#ff904e',
        })
    }
  },
  shot(g, p, b) {
    if (!g.oddities?.length) return
    if (owns(g, 'turntable')) b.through++
    if (!p.ground && owns(g, 'zenith')) b.d *= 2
    if (p.ground && fault(g, 'zenith')) b.d *= 0.5
    if (owns(g, 'guillotine')) {
      b.d *= 3
      b.r += 4
      b.through += 2
      // Preserve the Furnace's blast and the Flywheel's parry.
      if (b.kind !== 'forge' && b.kind !== 'maul') b.kind = 'saw'
      if (pair.guillotine(g, p)) b.boomer = true
    }
  },
  hit(g, b, e, a) {
    if (!g.oddities?.length || e.object) return
    const p = b.p,
      s = rig(g, p)
    if (e.boss && e.hp > 0 && owns(g, 'foundry')) tank(g, p, s, e, a)
    if (owns(g, 'loom') && !s.wire && !(s.loomAt > g.clock)) {
      s.wire = { y: e.y, next: g.clock + 0.13, pulses: 2 }
      s.loomAt = g.clock + 1.03
    }
    if (pair.zenith(g, p) && !p.ground && g.clock >= s.flareAt) {
      s.flareAt = g.clock + 1.13
      a.ray(g, e.x, g.ceiling - 10, e.x, 244, gold)
      for (const q of g.foes)
        if (target(q) && a.inside(g, q) && abs(q.x - e.x) < q.r + 5) a.damage(g, q, 40, p, 'zenith')
    }
  },
}

function drawTank(c, t, hue, clock) {
  const { x, y, aim } = t
  rect(c, x - 6, y, 13, 5, dark)
  rect(c, x - 4, y - 3, 9, 4, dark)
  rect(c, x - 3, y - 2, 7, 3, hue)
  rect(c, x - 5, y + 2, 11, 1, '#7a6a92')
  for (const dx of [-4, 4]) {
    rect(c, x + dx - 1, y + 4, 3, 1, hue)
    rect(c, x + dx, y + 5, 1, 1 + (Math.floor(clock * 11) % 3), cream)
  }
  const dx = cos(aim) * 7,
    dy = sin(aim) * 7
  line(c, x - 1, y - 2, x + dx - 1, y + dy - 2, dark, 3)
  line(c, x, y - 1, x + dx, y + dy - 1, cream)
}
export function drawOddities(c, g) {
  if (!g.oddities?.length) return
  for (const p of g.players) {
    const s = g.oddityRigs?.[p.id]
    if (!s || p.hp <= 0) continue
    const hue = tint(p)
    for (const h of s.trail) {
      const rise = min(5, Math.ceil((h.until - g.clock) * 6))
      rect(c, h.x - 7, h.y, 15, 2, '#742d56')
      for (let i = -1; i <= 1; i++) {
        const l = max(1, rise + Math.round(2 * sin(h.x + i * 3 + g.clock * 16)))
        rect(c, h.x + i * 5 - 1, h.y - l, 3, l, '#ff873e')
        rect(c, h.x + i * 5, h.y - l - 1, 1, l, cream)
      }
    }
    if (s.wire) {
      const { y, next } = s.wire
      const pulse = next - g.clock < 0.07
      for (let i = g.cam + 2; i < g.cam + 510; i += 12) {
        rect(c, i, y, pulse ? 10 : 4, 1, pulse ? cream : hue)
        if (pulse) rect(c, i + 6, y - 1, 5, 1, hue)
      }
    }
    for (const t of s.tanks) drawTank(c, t, hue, g.clock)
    if (s.anvil) {
      const { x, y } = s.anvil
      rect(c, x - 8, y - 5, 17, 5, dark)
      rect(c, x - 7, y - 4, 15, 2, cream)
      rect(c, x - 4, y, 9, 4, dark)
      rect(c, x - 6, y + 3, 13, 3, dark)
      rect(c, x - 3, y, 7, 2, hue)
      rect(c, x - 5, y + 4, 11, 1, hue)
      for (const dx of [-5, 0, 5]) rect(c, x + dx, y - 11 - abs(dx), 1, 5 + abs(dx), gold)
    }
    for (let i = 0; i < s.load; i++) {
      const angle = (i * 2 * PI) / s.load + 4 * g.clock
      const x = p.x + cos(angle) * 19,
        y = p.y + sin(angle) * 19
      rect(c, x - 2, y - 2, 5, 5, dark)
      rect(c, x - 1, y - 1, 3, 3, hue)
      rect(c, x, y, 1, 1, cream)
    }
    if (s.crown > g.clock)
      for (let i = 0; i < 3; i++) {
        const h = spike(p, g.clock, i)
        const k = spike(p, g.clock - 0.04, i)
        const m = spike(p, g.clock + 0.015, i)
        line(c, k.x - 1, k.y - 1, h.x - 1, h.y - 1, dark, 4)
        line(c, k.x, k.y, h.x, h.y, violet, 2)
        line(c, h.x, h.y, m.x, m.y, cream, 2)
        line(c, m.x, m.y, h.x + (p.x - h.x) * 0.12, h.y + (p.y - h.y) * 0.12, hue)
      }
  }
}
