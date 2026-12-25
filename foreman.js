import { at, clamp, cream, dark, disk, gold, line, mint, rect, red } from './ink.js'
import { burst, deck, sound } from './run.js'
import { drawMarshalHat, stompHat } from './marshal.js'
import { clockFace, drawRadiator, drawValve, makeHive, pod, popHive } from './outsiders.js'
import { drawTwins } from './boss.js'

// Pick from the existing crew. Don't change the roster, spend a random
// number, or put a second lesson on the car with the striped attack.
const preferred = {
  marshal: ['gunner', 'hound', 'fox'],
  kraken: ['jelly', 'mole', 'bull'],
  digger: ['bull', 'geode', 'bunker'],
  queen: ['wasp', 'spore', 'kite'],
  baron: ['kite', 'wasp', 'rotor'],
  twins: ['geode', 'bull', 'rotor'],
  oracle: ['wisp', 'jelly', 'wasp'],
}
export function setupForeman(g, kind) {
  if (!preferred[kind] || (kind === 'kraken' && g.contract === 'boots')) return
  const pool = g.foes.filter(e =>
    e.hp > 0 && !e.elite && !e.object && !e.boss && !e.hunter && !e.cart &&
    !g.gates.some(gate => gate.target === e) &&
    (!g.rivalStrike || (e.uid !== g.rivalStrike.uid && e.x > 520)))
  const e = pool.find(q => preferred[kind].includes(q.kind)) || pool[0]
  if (!e) return
  e.foreman = { kind }
  if (kind === 'kraken') e.mark = 1.67
  if (['queen', 'baron', 'twins', 'oracle'].includes(kind)) e.mode = 'foreman'
  return e
}

function finish(g, e) {
  if (e?.mode === 'foreman') e.mode = 'idle'
  if (e) e.foreman = null
  g.fx = g.fx.filter(f => f.foreman !== g.foremanId)
  g.foremanId = null
}
const behind = (e, p) => (p.x - e.x) * e.face < -12
export function foremanHit(g, e, dmg, p, src) {
  if (!e.foreman || !(dmg > 0)) return dmg
  const valve = e.foreman.kind === 'kraken' && (src === 'kick' || src === 'wreck')
  const rear = e.foreman.kind === 'digger' && p && behind(e, p)
  if (valve || rear) {
    burst(g, e.x - (rear ? e.r * e.face : 0), e.y, mint, 10)
    sound(g, 'chain', e.x)
    finish(g, e)
    return dmg * (valve ? 3 : 1.65)
  }
  if (dmg >= e.hp || src === 'kick') finish(g, e)
  return dmg
}

function start(g, e, f, p, a) {
  f.id = p.id
  e.face = Math.sign(p.x - e.x) || e.face
  if (f.kind === 'queen') {
    // Put the nest on the first shot's path. Rounds carry on to the host.
    const offset = 43 / Math.max(1, a.dist(e, p))
    const x = clamp(e.x + (p.x - e.x) * offset, g.left + 13, g.right - 13)
    const y = clamp(e.y + (p.y - e.y) * offset, 64, 220)
    f.hive = makeHive(x, y, -e.uid)
    return
  }
  sound(g, 'warning', e.x)
  if (f.kind === 'oracle') {
    f.charts = [{ route: [[p.x, p.y]] }]
    f.mode = 'read'
    f.cd = 0.46
    return
  }
  const bomb = f.kind === 'baron'
  f.x = bomb ? p.x : e.x + e.face * (e.r + 10)
  f.y = bomb ? 49 - g.lift : e.y - 6
  f.route = bomb ? [[p.x, deck]] : [
    [p.x, p.y],
    [clamp(p.x + e.face * 110, g.left, g.right), p.y > 152 ? 94 : 217],
  ]
  f.span = f.cd = 0.85
  let x = f.x, y = f.y
  for (const [u, v] of f.route) {
    a.effect(g, 'warn', x, y, red, 1, f.cd, u, v)
    Object.assign(g.fx.at(-1), { foreman: e.uid, silhouette: true })
    x = u
    y = v
  }
}

// Trace briefly, then give the same fixed pause as the Reader. Once the
// circle closes the star follows the recorded positions in reverse.
function retrace(f, p) {
  const chart = f.charts[0]
  if (f.mode === 'read') {
    chart.route.push([p.x, p.y])
    if (f.cd <= 0) {
      f.mode = 'seal'
      f.span = f.cd = 0.74
    }
    return
  }
  if (f.cd > 0) return
  f.mode = 'retrace'
  chart.at = (chart.at ?? chart.route.length) - 1
  ;[f.x, f.y] = chart.route[chart.at]
  return chart.at === 0
}
function travel(f, dt) {
  if (f.cd > 0) return
  const [u, v] = f.route[0]
  const distance = Math.hypot(u - f.x, v - f.y)
  const stride = (f.kind === 'baron' ? 206 : 346) * dt
  if (distance <= stride) {
    f.x = u
    f.y = v
    f.route.shift()
  } else {
    f.x += (u - f.x) * stride / distance
    f.y += (v - f.y) * stride / distance
  }
  return !f.route.length
}

export function stepForeman(g, a) {
  if (!g.foremanId) return
  const e = g.foes.find(q => q.uid === g.foremanId)
  const f = e?.foreman
  if (!f || e.hp <= 0 || g.finish || e.x < g.cam - 24) return finish(g, e)
  if (e.warn > 0 || !a.inside(g, e)) return
  if (f.kind === 'marshal') {
    const p = g.players.find(who => stompHat(g, e, who))
    if (p) {
      finish(g, e)
      a.damage(g, e, 166, p, 'stomp')
      e.ice = Math.max(e.ice, 1.36)
    }
    return
  }
  if (f.kind === 'kraken') {
    e.mark = Math.max(e.mark, 1.67)
    return
  }
  if (f.kind === 'digger') return
  if (e.mode !== 'foreman') return finish(g, e)
  if (f.id == null) {
    if (g.rivalStrike || e.x > g.right) return
    const p = g.players.filter(q => q.hp > 0).sort((u, v) => a.dist(e, u) - a.dist(e, v))[0]
    if (p) start(g, e, f, p, a)
    return
  }
  if (f.hive) {
    const h = f.hive
    h.t += a.dt
    h.hit = Math.max(0, h.hit - a.dt)
    const shot = g.shots.find(s => popHive(h, s))
    if (shot || h.t >= h.life) {
      burst(g, h.x, h.y, shot ? mint : gold, 10)
      finish(g, e)
      if (shot) {
        sound(g, 'blast', h.x)
        a.damage(g, e, 80, shot.p, 'pod')
      }
    }
    return
  }
  const p = g.players[f.id]
  if (!p?.hp) return finish(g, e)
  f.cd -= a.dt
  const done = f.kind === 'oracle' ? retrace(f, p) : travel(f, a.dt)
  if (f.cd > 0) return
  // This first pass can only cost the pickup. Never add a damaging
  // projectile, chase a second pilot or aim again on a miss.
  if (Math.hypot(f.x - p.x, f.y - p.y) < (f.kind === 'baron' ? 12 : 17)) {
    burst(g, f.x, f.y, red, 6)
    finish(g, e)
  } else if (done) {
    a.ring(g, p.x, p.y, 14, mint)
    g.drops.push({ kind: 'coin', x: p.x, y: p.y, t: 0 })
    finish(g, e)
  }
}

export function drawForeman(c, g, e, t) {
  const f = e.foreman
  if (!f || e.hp <= 0 || e.warn > 0) return
  if (f.kind === 'marshal') {
    at(c, e.x - 5 * e.face, e.y, 1, () => {
      rect(c, -3, -14, 7, 9, dark)
      for (let i = 0; i < 3; i++) line(c, -2, -12 + 2 * i, 2, -13 + 2 * i, '#abc5cc')
      c.scale(-e.face * 0.76, 1)
      c.translate(-5, 0)
      drawMarshalHat(c)
    })
  } else if (f.kind === 'kraken') {
    disk(c, e.x, e.y - 2, 8, dark)
    at(c, e.x, e.y - 3, 0.38, () => drawValve(c, t))
  } else if (f.kind === 'digger') {
    const hot = g.players.some(p => p.hp > 0 && behind(e, p))
    at(c, e.x - e.face * e.r, e.y - 2, 0.6, () => drawRadiator(c, 0, 0, hot))
  } else if (f.hive) {
    line(c, e.x, e.y - 8, f.hive.x, f.hive.y, gold)
    pod(c, f.hive, t)
  } else if (f.charts) clockFace(c, f, t, false)
  else if (f.route && f.kind === 'twins') {
    const wind = f.cd > 0 ? 1 - f.cd / f.span : 0
    at(c, f.x, f.y, 0.44, () => drawTwins(c, { wind, flash: 0 }, t))
  } else if (f.route) {
    rect(c, f.x - 5, f.y - 13, 11, 16, dark)
    rect(c, f.x - 4, f.y - 11, 9, 14, red)
    disk(c, f.x, f.y, 5, dark)
    disk(c, f.x, f.y - 1, 4, gold)
    rect(c, f.x - 1, f.y - 9, 2, 5, cream)
  }
}
