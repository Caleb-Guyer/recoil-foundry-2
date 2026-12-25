import { rect, line, disk, dark, mint, gold, cream } from './ink.js'
import { hasMutation } from './mutations.js'
export { contrabandIcon } from './contraband-art.js'

const outlaw = (name, line, detail) => ({ name, line, detail, kind: 'outlaw' })
export const contraband = {
  winch: outlaw(
    'Recoil Winch',
    'Press jump midair. Hold for half recoil.',
    'Release jump to spend it in one launch.',
  ),
  spur: outlaw(
    'Deadeye Spur',
    'Parry to load a rail blast. Tap to fire.',
    'Costs the parry spring refund.',
  ),
  sling: outlaw(
    'Wreck Sling',
    'Hold fire as you kick to pocket a wreck.',
    'Release within 3s for a bank shot.',
  ),
  crosscut: outlaw(
    'Crosscut',
    'Shoot a foe, then hit its other side.',
    'Cross behind it in 2s to cut through.',
  ),
  dice: outlaw(
    'Loaded Dice',
    'Graze shots. Kick to fire missiles.',
    'Three grazes max. Get hit and lose all.',
  ),
  bellows: outlaw(
    'Blast Bellows',
    'Tap fire 3 times to repel a volley.',
    'A held shot breaks the streak.',
  ),
}
const { sin, cos, abs, min, max } = Math
const has = (g, k) => g.loop > 0 && g.contraband?.includes(k)
const active = (g) => g.loop > 0 && g.contraband?.length
const color = (p) => (p.id ? gold : mint)
const rose = '#ff92a2'
const target = (g, e, a) => e.hp > 0 && !e.object && !e.shroud && e.warn <= 0 && a.inside(g, e)
const light = (b, p) =>
  !b.remove &&
  !b.piercing &&
  !b.heavy &&
  !b.reply &&
  !b.beat &&
  (b.echoOf == null || b.echoOf === p.id)

export function setupContraband(g) {
  if (active(g)) g.outlawGear = []
}
// Each pilot owns their timing windows. A snapshot never retains a
// reference to a machine, the crew, or a live kicked projectile.
function gear(g, p) {
  return ((g.outlawGear ??= [])[p.id] ??= {
    held: false,
    tapUntil: -1,
    wind: 0,
    winching: false,
    loaded: false,
    sling: null,
    dice: 0,
    hp: p.hp,
    cut: null,
    cutAt: 0,
    pumps: 0,
  })
}
function wind(g, p, s, u, a) {
  // Only a fresh airborne press engages the clutch. Holding the initial
  // jump for height never steals lift, including on a buffered takeoff.
  if ((u.jump || p.jumpBuf === 0.12) && !p.ground && !p.coyote) s.winching = true
  if (u.hold && !p.ground) return
  if (s.wind && !p.ground) {
    const speed = min(425, s.wind * 1.4)
    p.vx -= cos(s.heading) * speed
    p.vy -= sin(s.heading) * speed
    p.cut = true
    a.effect(
      g,
      'zip',
      p.x,
      p.y,
      color(p),
      1,
      0.17,
      p.x + cos(s.heading) * 26,
      p.y + sin(s.heading) * 26,
    )
    // The jet can vent twice on one lift when its pilot winds the cable.
    if (g.m.jet && s.wind >= 110)
      a.round(g, p, p.x, p.y, s.heading, 350, 35, 'forge', { r: 4, source: 'winch' })
  }
  s.winching = false
  s.wind = 0
}

function graze(g, p, s, a) {
  if (p.hp < s.hp || p.flash > 0) s.dice = 0
  s.hp = p.hp
  if (p.inv > 0 || p.dash > 0 || s.dice === 3 || g.timeLock > 0) return
  const bit = 1 << p.id
  for (const b of g.enemy) {
    if (!light(b, p) || b.grazedDie & bit) continue
    const d = a.dist(p, b) - b.r
    // Only pay as the projectile leaves the pilot's silhouette.
    if (d <= 7 || d >= 20 || (b.x - p.x) * (b.vx - p.vx) + (b.y - p.y) * (b.vy - p.vy) <= 0)
      continue
    b.grazedDie = (b.grazedDie || 0) | bit
    a.burst(g, b.x, b.y, color(p), 3)
    if (++s.dice === 3) break
  }
}
function cash(g, p, s, a) {
  const n = s.dice * 2
  // Don't spend a hard-earned roll on shots the pool would discard.
  if (g.shots.length + n > 165) return
  for (let i = 0; i < n; i++) {
    const aim = p.angle + (i - (n - 1) / 2) * 0.64
    a.round(g, p, p.x, p.y, aim, 440, 28, 'swarm', {
      source: 'dice',
      r: 3,
      smart: true,
      banks: g.cargo?.coin ? 2 : 0,
      tint: color(p),
    })
  }
  s.dice = 0
}

function pocket(g, p, e, s, a) {
  // The ordinary kick produced these exact wrecks this tick. Keep a
  // Twin pair together and leave earlier shots and the partner untouched.
  if (s.sling || !s.held || !e || e.object || e.boss) return
  const load = []
  for (let i = g.wrecks.length - 1; i >= 0; i--) {
    const w = g.wrecks[i]
    if (w.p !== p || w.t !== 0 || w.hits[0] !== e.uid) continue
    load.push({ kind: w.kind, banks: w.banks, contacts: w.contacts })
    g.wrecks.splice(i, 1)
  }
  if (!load.length) return
  s.sling = { load, until: g.clock + 3, uid: e.uid }
  a.ring(g, p.x, p.y, 14, color(p))
}
function sling(g, p, s, u, a) {
  const w = s.sling
  if (g.clock >= w.until) {
    s.sling = null
    a.burst(g, p.x, p.y, rose, 5)
    return
  }
  if (u.fire) return
  s.sling = null
  for (const [i, load] of w.load.entries()) {
    const angle = p.angle + (i - (w.load.length - 1) / 2) * 0.19
    g.wrecks.push({
      p,
      x: p.x,
      y: p.y,
      vx: cos(angle) * 670,
      vy: sin(angle) * 670,
      t: 0,
      r: 11,
      kind: load.kind,
      hits: [w.uid],
      banks: load.banks + 2,
      contacts: load.contacts + 2,
    })
  }
  a.ring(g, p.x, p.y, 20, color(p))
}

function spur(g, p, angle, a) {
  const dx = cos(angle),
    dy = sin(angle)
  const end = (d, z, lo, hi) => (abs(d) < 1e-6 ? 600 : ((d > 0 ? hi : lo) - z) / d)
  const distance = max(0, min(end(dx, p.x, g.cam, g.right + 7), end(dy, p.y, g.ceiling - 18, 244)))
  const x = p.x + dx * distance,
    y = p.y + dy * distance
  a.effect(g, 'zip', p.x, p.y, cream, 1, 0.17, x, y)
  a.ray(g, p.x, p.y, x, y, color(p))
  for (const e of g.foes) {
    if (!target(g, e, a)) continue
    const ax = e.x - p.x,
      ay = e.y - p.y,
      t = ax * dx + ay * dy
    if (t < 0 || t > distance || abs(ax * dy - ay * dx) > e.r + 5) continue
    a.damage(g, e, 115, p, 'spur')
    if (g.oddities?.includes('loom')) {
      const link = a.nearest(g, e, 120, (q) => q !== e && target(g, q, a))
      if (link) {
        a.ray(g, e.x, e.y, link.x, link.y, rose)
        a.damage(g, link, 26, p, 'spur')
      }
    }
  }
}

function bellows(g, p, angle, a) {
  const dx = cos(angle),
    dy = sin(angle)
  const reflected = g.m.bat || hasMutation(p, 'echo')
  const cone = (o) => {
    const x = o.x - p.x,
      y = o.y - p.y
    return x * x + y * y < 125 * 125 && x * dx + y * dy > abs(x * dy - y * dx)
  }
  for (const e of g.foes) {
    if (target(g, e, a) && cone(e)) a.damage(g, e, 37, p, 'bellows')
  }
  // A gust cannot erase a challenge wave or the other seat's puzzle.
  // Reflect only the three closest shots in a narrow cone.
  const bullets = g.enemy.filter((b) => light(b, p) && cone(b))
  bullets.sort((x, y) => a.dist(x, p) - a.dist(y, p))
  for (const b of bullets.slice(0, 3)) {
    b.remove = true
    a.burst(g, b.x, b.y, color(p), 3)
    if (reflected)
      a.round(g, p, b.x, b.y, angle, 503, 42, 'spark', { smart: true, source: 'bellows' })
  }
  for (let j = -1; j <= 1; j++) {
    const u = angle + j * 0.57
    a.effect(g, 'zip', p.x, p.y, color(p), 1, 0.13, p.x + cos(u) * 106, p.y + sin(u) * 106)
  }
}
function crosscut(g, b, e, a) {
  const p = b.p,
    s = gear(g, p)
  if (!target(g, e, a) || g.clock < s.cutAt || b.extra || b.reflected || b.side) return
  const side = Math.sign(p.x - e.x)
  if (abs(p.x - e.x) < e.r + 2) return
  // Crossing requires an actual change of position. A bank, reflection,
  // or pod behind the machine cannot cash in its pilot's mark.
  const mark = s.cut
  if (!mark || mark.until <= g.clock) {
    s.cut = { uid: e.uid, side, until: g.clock + 2, x: p.x, r: e.r }
    return
  }
  if (mark.uid !== e.uid || mark.side === side || abs(p.x - mark.x) < mark.r * 2 + 10) return
  s.cut = null
  s.cutAt = g.clock + 1.15
  const r = e.r + 9
  for (const d of [-1, 1]) a.ray(g, e.x - r, e.y + d * r, e.x + r, e.y - d * r, color(p))
  if (g.cargo?.fang) e.ice = max(e.ice || 0, 0.86)
  a.damage(g, e, 94, p, 'flank')
}

export const contrabandHooks = {
  tick(g, p, u, a) {
    if (!active(g)) return
    const s = gear(g, p)
    // During hit stop step() still queues a trigger press. A quick tap
    // released in that pause should count just like a normal shot.
    if ((u.fire && !s.held) || p.fireBuf === 0.12) s.tapUntil = g.clock + 0.12
    s.held = !!u.fire
    if (has(g, 'winch')) wind(g, p, s, u, a)
    if (has(g, 'dice')) graze(g, p, s, a)
    if (
      s.cut &&
      (s.cut.until <= g.clock || !g.foes.some((e) => e.uid === s.cut.uid && target(g, e, a)))
    )
      s.cut = null
  },
  after(g, p, u, a) {
    if (!has(g, 'sling')) return
    const s = gear(g, p)
    if (s.sling) sling(g, p, s, u, a)
  },
  parry(g, p, a) {
    if (!has(g, 'spur')) return false
    const s = gear(g, p)
    if (s.loaded) return false
    s.loaded = true
    s.parriedAt = g.clock
    a.ring(g, p.x, p.y, 26, cream)
    return true
  },
  kick(g, p, e, a) {
    if (!active(g)) return
    const s = gear(g, p)
    if (has(g, 'sling')) pocket(g, p, e, s, a)
    if (s.dice) cash(g, p, s, a)
  },
  fire(g, p, info, a) {
    if (!active(g) || info.echo || info.auto) return
    const s = gear(g, p)
    if (s.winching && !p.ground) {
      info.k *= 0.5
      s.heading = info.a
      s.wind = min(320, s.wind + info.k)
    }
    // Echoes, autonomous pods and extra pellets are not trigger presses.
    const tap = s.tapUntil >= g.clock
    const aimed = tap && s.loaded && s.tapUntil > s.parriedAt + 0.12
    s.tapUntil = -1
    if (aimed) {
      s.loaded = false
      spur(g, p, info.a, a)
    }
    if (has(g, 'bellows')) {
      s.pumps = tap ? s.pumps + 1 : 0
      if (s.pumps === 3) {
        s.pumps = 0
        bellows(g, p, info.a, a)
      }
    }
  },
  hit(g, b, e, a) {
    if (has(g, 'crosscut')) crosscut(g, b, e, a)
  },
}

export function drawContraband(c, g) {
  if (!active(g)) return
  for (const p of g.players) {
    const s = g.outlawGear?.[p.id]
    if (!s || !p.hp) continue
    const hue = color(p)
    if (s.loaded) {
      const x = p.x + cos(p.angle) * 22,
        y = p.y + sin(p.angle) * 22
      rect(c, x - 3, y, 7, 1, gold)
      rect(c, x, y - 3, 1, 7, gold)
      rect(c, x - 1, y - 1, 3, 3, cream)
    }
    if (s.pumps) {
      for (let i = 0; i < s.pumps; i++) {
        const x = p.x + cos(p.angle) * 17 - sin(p.angle) * (5 + i * 3)
        const y = p.y + sin(p.angle) * 17 + cos(p.angle) * (5 + i * 3)
        rect(c, x - 1, y - 1, 3, 3, dark)
        rect(c, x, y, 2, 2, hue)
      }
    }
    if (s.cut) {
      const e = g.foes.find((e) => e.uid === s.cut.uid && e.hp > 0 && !e.shroud)
      if (e) {
        const d = s.cut.side
        const x = e.x - d * (e.r + 8),
          y = e.y + (p.id ? 5 : -5)
        for (const j of [-1, 1]) {
          line(c, x - 3 * d - 1, y + 4 * j - 1, x + 2 * d - 1, y - 1, dark, 3)
          line(c, x - 3 * d, y + 4 * j, x + 2 * d, y, hue)
        }
      }
    }
    if (s.wind) {
      const dx = cos(s.heading),
        dy = sin(s.heading)
      for (let i = 0; i < Math.ceil(s.wind / 80); i++) {
        const x = p.x - dx * (14 + i * 4),
          y = p.y - dy * (14 + i * 4)
        line(c, x - 2 * dy, y + 2 * dx, x + 2 * dy, y - 2 * dx, hue)
      }
    }
    if (s.sling) {
      const x = p.x - 18 * p.face,
        y = p.y - 14 + sin(g.clock * 8) * 2
      line(c, x, y, p.x, p.y, hue)
      disk(c, x, y, 6, dark)
      rect(c, x - 4, y - 3, 9, 7, '#6d6285')
      rect(c, x - 3, y - 4, 5, 2, cream)
      rect(c, x + 1, y, 3, 2, rose)
      rect(c, x - 4, y + 5, 9, 1, dark)
      rect(c, x - 4, y + 5, Math.ceil((s.sling.until - g.clock) * 3), 1, hue)
    }
    for (let i = 0; i < s.dice; i++) {
      const x = p.x + (i - 1) * 5,
        y = p.y - 17
      rect(c, x - 2, y - 2, 5, 5, dark)
      rect(c, x - 1, y - 1, 3, 3, hue)
      rect(c, x, y, 1, 1, cream)
    }
  }
}
