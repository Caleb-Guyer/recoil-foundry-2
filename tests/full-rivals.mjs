import { control } from './campaign.mjs'
import { react } from './act-pilot.mjs'
import { blank } from '../catalog.js'

// Filming controls. Only the game can award breaks, deal damage or
// advance phases. Ease off the trigger during the takeover to expose
// the boss's return to ordinary combat when a break doesn't finish it.
export function pilot(job, seats) {
  return (g, t, id) => {
    const p = g.players[id], s = g.show
    const u = control(g, p, 'smart', t)
    if (!s || !p.hp) return u
    const v = react(g, p, t, u)
    if (s.trio && job === 'twins') {
      const w = s.trio
      const eta = w.wind - (s.age - w.start) + (p.x - w.origin) * w.dir * w.run / 452
      return { ...blank(), fire: !!w.crash, jump: !w.crash && p.ground && eta > 0.35 && eta < 0.62,
        hold: eta > 0.37, drop: p.stand && w.rail === 216 }
    }
    if (s.hive) {
      const h = s.hive
      if (h.sting) {
        if (h.sting.spokes) return { ...u, fire: false, special: false }
        return v
      }
      if (h.nests.some(n => n.hp && n.ready && !n.hatched))
        return { ...u, fire: true, special: false, kick: false }
      return { ...u, fire: false, special: false }
    }
    if (job !== 'marshal') v.fire = job === 'digger' && s.bore.impact != null && s.age - s.bore.impact < 0.28 && v.fire
    v.special = false
    return v
  }
}
