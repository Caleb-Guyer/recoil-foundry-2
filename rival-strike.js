import { allBosses as bosses, midbosses, scheduledBoss } from './catalog.js'
import { answerChime, chimeWindow, inBand, sharing } from './showdown.js'
import { gold, mint, red } from './ink.js'

// The last two regular jobs before a rival each introduce one direction
// of its midfight attack. The second job uses that rival's opening axis.
const preferred = {
  baron: ['kite', 'wasp'], twins: ['bull', 'geode'], marshal: ['gunner', 'fox'],
  kraken: ['mole', 'jelly'], oracle: ['wisp', 'wasp'], queen: ['spore', 'kite'],
  digger: ['mole', 'bull', 'geode'],
}
export function leadIn(g) {
  if (g.practice || g.level < 2 || g.siding || bosses.includes(g.job)) return
  for (let ahead = 1; ahead <= 3; ahead++) {
    const kind = scheduledBoss(g, g.level + ahead)
    if (kind) return midbosses.includes(kind) ? { kind, ahead } : undefined
  }
}

// Pick a fixed seat for the little trigger before the car starts moving.
// Picking every frame would make it jump when a pilot collects the bag.
function pinSeat(g, s, [lo, hi]) {
  const vertical = s.axis === 'x'
  const left = vertical ? lo : 0, right = vertical ? hi : 512
  const mid = Math.round((left + right) / 2)
  const avoid = [...g.drops, g.specimen, g.switchKey, g.post].filter(Boolean)
  const heights = vertical ? [48, 74, 100, 124, 148] : [hi - 21, hi - 46]
  let clear
  for (const y of heights) for (const dx of [0, -36, 36, -18, 18, -60, 60, -90, 90]) {
    const x = mid + dx
    if (x < left + 24 || x > right - 24) continue
    if (avoid.some(d => Math.abs(x - d.x) < 34 && Math.abs(y - d.y) < 28)) continue
    clear ??= { x, y }
    if (g.tiles.some(t => x >= t.x - 18 && x <= t.x + t.w + 18 && Math.abs(y - t.y) < 22 + (t.amp || 0))) continue
    return { x, y }
  }
  return clear ?? { x: mid, y: heights[0] }
}

export function setupStrike(g, kind, ahead) {
  const nearby = g.foes.filter(e => !e.object && !e.cart && !e.boss && e.hp > 0 &&
    (!e.elite || g.job === 'duel') && e.x > 110 && e.x <= 480 && e.warn <= 0.7)
  const carrier = nearby.find(e => preferred[kind].includes(e.kind)) || nearby[0]
  if (!carrier) return
  const first = ahead === 2
  // Don't ask for a lateral hold over a missing car. The fire chase and
  // the first Hot Rail wave also already teach moving off the deck.
  const low = ['pulse', 'escape', 'bridge'].includes(g.job) ||
    (['kraken', 'marshal'].includes(kind) !== first)
  const easyTier = g.difficulty === 0, normal = g.difficulty === 1
  const base = (low ? 1.64 : 1.45) + (first ? 0.18 : 0) + (easyTier ? 0.36 : normal ? 0.18 : 0)
  // Put the first car's blade, hammer or arc inside the centre stripe
  // for its entire travel. Leave a usable gap before the first gate.
  const d = ((g.seed + g.level * 13) % 33) - 16
  const track = g.track.find(a => a.x < 448)
  const centre = track?.x ?? 224 + d
  const radius = first ? 31 : 38
  const l = first ? 81 : 97, r = first ? 469 : 450
  const from = centre - radius, to = centre + radius
  const edge = first ? 190 : 182
  // Both start at the left. Budget a reaction, acceleration and a stock
  // run across the blade for the far pilot, even on a wide layout.
  const split = !low && !first && g.players.length === 2
  const lead = split ? Math.max(base, 0.52 + (to - 97) / 176) : base
  const s = g.rivalStrike = {
    uid: carrier.uid, kind, first, lead, easyTier, normal,
    axis: low ? 'y' : 'x', dir: low ? -1 : kind === 'digger' || kind === 'kraken' ? -1 : 1,
    bands: low ? [{ lo: edge, hi: 244 }] :
      [{ lo: 0, hi: l }, { lo: from, hi: to }, { lo: r, hi: 512 }],
    holes: low ? [[36, edge]] : [[l, from], [to, r]],
    age: -Math.max(0.22, carrier.warn), duration: low ? 0.18 : 0.19,
    split,
    flags: 0, hit: 0, started: false, chimed: false, live: false,
  }
  s.pins = s.holes.map(hole => pinSeat(g, s, hole))
  // Reserve a single beat, not a second simultaneous hazard.
  const end = lead + s.duration - s.age + 0.35
  for (const vent of g.traps)
    if (vent.kind === 'vent' && vent.x < 512) vent.t = Math.min(vent.t, 2.16 - end)
  if (g.pressure) {
    g.pressure.at = Math.max(g.pressure.at, end)
    g.pressure.cool = Math.max(g.pressure.cool || 0, end)
  }
  if (g.raid) g.raidAt = Math.max(g.raidAt, end)
  if (g.incident) g.incident.at = Math.max(g.incident.at, end)
  if (g.job === 'salvo' || g.mod === 'storm') g.mortar = Math.max(g.mortar, end)
  if (g.job === 'pulse') g.replacedPulse = true
}

// A player can leave the car completely. Nobody has to turn back and
// nobody outside the painted area earns a free counter.
const here = (s, p) => p.hp > 0 && p.x >= 0 && p.x < 512 && (s.axis === 'y' || p.y >= 32) && p.y <= 244
const bit = p => 1 << p.id
export function tapStrike(g, p) {
  const s = g.rivalStrike
  if (here(s, p) && (s.mask & bit(p))) answerChime(s, p)
}

export function stepStrike(g, a) {
  const s = g.rivalStrike
  if (!s || g.finish || g.guardian) return
  if (g.cam >= 512 || g.players.every(p => !p.hp || p.x >= 512)) {
    g.rivalStrike = null
    return
  }
  s.age += a.dt
  if (s.age < 0) return
  const carrier = g.foes.find(e => e.uid === s.uid && e.hp > 0)
  if (!s.started) {
    s.started = true
    if (carrier) a.ring(g, carrier.x, carrier.y, 17, gold)
  }
  if (!s.chimed && s.age >= s.lead - chimeWindow(s)) {
    s.chimed = true
    s.mask = g.players.reduce((m, p) => here(s, p) ? m | bit(p) : m, 0)
    a.sound(g, 'select')
  }
  if (s.age < s.lead) return
  if (!s.live) {
    s.live = true
    a.sound(g, 'blast')
  }
  if (s.age < s.lead + s.duration) {
    for (const p of g.players) {
      if (!here(s, p) || !inBand(s, p) || (s.hit & bit(p))) continue
      s.hit |= bit(p)
      // The first exposure only loses the bonus. Beating the shooter
      // disarms the later strike without erasing the counter opportunity.
      if (!s.first && carrier && p.hp > 1 && !g.gaps.length && g.job !== 'escape')
        a.hurt(g, p, carrier.x, 1)
      else a.burst(g, p.x, p.y, red, 4)
    }
    return
  }
  g.rivalStrike = null
  const pilots = g.players.filter(p => s.mask & bit(p))
  if (!pilots.length) return
  const safe = pilots.filter(p => here(s, p) && !(s.hit & bit(p)))
  const clean = safe.length === pilots.length && (s.flags & s.mask) === s.mask &&
    !sharing(s, pilots)
  // A dodge earns a coin. A real counter sends the attack back at
  // the shooter (or the closest remaining machine) and pays the crew.
  for (const p of safe) {
    a.ring(g, p.x, p.y, 14, clean ? mint : gold)
    g.drops.push({ kind: 'coin', x: p.x, y: p.y, t: 0 })
  }
  if (!clean) return
  const p = pilots[0]
  a.sound(g, 'chain', p.x)
  g.drops.push({ kind: 'bag', x: p.x, y: p.y, t: 0 })
  const e = carrier && a.inside(g, carrier) ? carrier :
    a.nearest(g, p, 420, foe => !foe.boss && !foe.object && !foe.cart && !foe.elite && foe.warn <= 0)
  if (e) {
    for (const q of pilots) a.ray(g, q.x, q.y, e.x, e.y, mint)
    a.burst(g, e.x, e.y, mint, 8)
    a.damage(g, e, e.elite ? e.max * 0.35 : Math.max(1, e.hp), p, 'counter')
  }
}
