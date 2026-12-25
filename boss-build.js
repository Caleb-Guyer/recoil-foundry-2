// Resolve each trick on its prop (one nest, toss, valve or recorded
// trigger). These never skip an exchange, or bypass a boss damage gate.
import { mint, gold } from './ink.js'

// Share the activation keys with the ticket preview. The forecast can
// include a prospective part and its waybill without fitting either one.
const counters = {
  baron: ['hot', ['fuse'], 'tar', null, 'Kick a bomb back to set off a chain blast.'],
  twins: ['stomp', ['anchor'], 'anvil', null, 'Stomp a hub to shock both wheels.'],
  marshal: ['bounce', ['coin'], 'loan', null, 'Tap fire when the coin turns mint to steal it.'],
  kraken: ['chain', ['fork'], 'loom', null, 'Kick the valve to short out the harpoons.'],
  queen: ['swarm', ['wasp', 'hive'], 'foundry', 'swarm', 'Break a nest to hatch an ally.'],
  oracle: ['impact', ['fuse'], 'tar', 'forge', 'Fire while recorded to rig the replay.'],
  digger: ['ice', ['ice'], null, null, 'Chill the drill before it locks on.'],
}
function ready(g, job, p, part, cargo) {
  const [mod, items, oddity, gun] = counters[job]
  return !!(
    g.m[mod] ||
    mod === part ||
    items.some((k) => g.cargo?.[k] || k === cargo) ||
    (oddity && g.oddities?.includes(oddity)) ||
    (gun && p.gun === gun)
  )
}
export function counterTip(g, job, part, cargo) {
  if (!Object.hasOwn(counters, job)) return ''
  const pilots = g.players.filter((p) => ready(g, job, p, part, cargo))
  if (!pilots.length) return ''
  const who = pilots.length === g.players.length ? '' : 'P' + (pilots[0].id + 1) + ' / '
  return who + counters[job][4]
}
const hit = (g, e, p, a, power = 0.026) => a.damage(g, e, Math.min(e.max * power, 86), p, 'counter')

export function chainBlast(g, t, b, e, p, a) {
  if (t.blast || !ready(g, 'baron', p)) return
  t.blast = true
  const hazard = t.mines.find((m) => !m.gone) || t.fragments.find((f) => !f.gone)
  if (hazard) {
    hazard.gone = true
    const x = Math.max(6, Math.min(506, hazard.x))
    a.ray(g, b.px, b.py, x, hazard.y, mint)
    a.ring(g, x, hazard.y, 28, mint)
    a.burst(g, x, hazard.y, gold, 8)
  }
  a.pop(g, b.px, b.py - 20, 'CHAIN BLAST', mint)
  hit(g, e, p, a)
}

export function crushHub(g, t, wheel, p, a) {
  if (t.crushed || !ready(g, 'twins', p)) return
  t.crushed = true
  p.springs = Math.min(2, p.springs + 1)
  a.pop(g, wheel.x, wheel.y - 36, 'HUB CRUSH', mint)
  for (const w of g.foes) {
    if (!w.boss || w.hp <= 0 || w.kind !== 'twins') continue
    if (w !== wheel) a.ray(g, wheel.x, wheel.y, w.x, w.y, mint)
    hit(g, w, p, a)
  }
}

export function stealCoin(g, t, e, p, a) {
  if (t.stolen || !ready(g, 'marshal', p)) return
  t.stolen = true
  g.scrap += 2
  a.pop(g, t.coin.x, t.coin.y - 16, '+2 SCRAP', gold)
  a.ray(g, t.coin.x, t.coin.y, e.x, e.y, gold)
  hit(g, e, p, a)
}

export function discharge(g, v, e, p, a) {
  if (!ready(g, 'kraken', p)) return false
  for (const b of g.enemy) {
    if (!b.act || b.remove) continue
    b.remove = true
    a.ray(g, v.x, v.y, b.x, b.y, mint)
    a.burst(g, b.x, b.y, mint, 4)
  }
  a.ray(g, v.x, v.y, e.x, e.y, mint)
  a.ring(g, e.x, e.y, 35, mint)
  hit(g, e, p, a, 0.04)
  return true
}

export function hatchAlly(g, h, n, p, a) {
  if (h.ally || !ready(g, 'queen', p)) return
  h.ally = { x: n.x, y: n.y, startX: n.x, startY: n.y, at: g.show.age, owner: p.id }
  n.friendly = true
  a.pop(g, n.x, n.y - 21, 'ALLY', mint)
}

export function flyAlly(g, h, e, a) {
  const w = h.ally
  if (!w || w.stung) return
  // A wasp can eat one incoming pellet on the way back to the queen.
  const u = Math.min(1, (g.show.age - w.at) / 0.68)
  w.x = w.startX + (e.x - w.startX) * u
  w.y = w.startY + (e.y - w.startY) * u - Math.sin(Math.PI * u) * 26
  const { x, y } = w
  if (!w.blocked) {
    const b = g.enemy.find((b) => b.act && !b.remove && Math.hypot(b.x - x, b.y - y) < 18)
    if (b) {
      b.remove = w.blocked = true
      a.ring(g, b.x, b.y, 16, mint)
    }
  }
  if (u < 1) return
  w.stung = true
  a.ring(g, x, y, 31, mint)
  a.burst(g, x, y, mint, 9)
  hit(g, e, g.players[w.owner], a, 0.045)
}

export function explosive(g, p) {
  return ready(g, 'oracle', p)
}

export function backfire(g, e, r, p, a) {
  const { x, y } = r.spark
  r.burnt = true
  a.ray(g, x, y, e.x, e.y, gold)
  a.burst(g, e.x, e.y, gold, 15)
  a.ring(g, e.x, e.y, 40, mint)
  a.sound(g, 'blast', e.x)
  if (!g.show.sky.exploded) {
    a.pop(g, e.x, e.y - 30, 'BACKFIRE', mint)
    g.show.sky.exploded = true
  }
  hit(g, e, p, a, 0.055)
}
