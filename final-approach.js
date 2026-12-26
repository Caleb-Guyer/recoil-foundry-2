import { allBosses as bosses, total } from './catalog.js'
import { circuitEdges, drawFiringBand, drawCoil, firingBand } from './heart.js'
import { bellTick, occupyGems, jewel } from './parallax.js'
import { rect, ring, mint, cream, dark, gold } from './ink.js'

export const brakeReach = g => g.difficulty === 0 ? 38 : g.difficulty === 1 ? 32 : 26

// Stay on the first carriage. Ordinary foes and objectives still move,
// shoot and take damage normally, including when the crew rides past.
const busy = g => g.practice || g.siding || g.guardian || g.raidEvent ||
  g.pressure?.event || g.pressure?.fuse ||
  g.finish > 0 || g.mode !== 'play' || g.incident?.t > 0 || g.cam >= 496 || g.clock > 4.5

// Pick an open spot rather than hanging a grip inside another collectible
// or inviting the pilot to stand on a vent. No draws from the run RNG.
function spot(g, x, y, offsets = [0, -24, 24, -42, 42]) {
  const avoid = [...g.drops, g.specimen, g.switchKey, g.post].filter(Boolean)
  let best = -Infinity, place
  for (const dx of offsets) {
    const u = x + dx
    let clearance = 42 - Math.abs(dx) / 8
    for (const d of avoid) clearance = Math.min(clearance, Math.hypot(u - d.x, y - d.y))
    for (const tile of g.tiles)
      if (u > tile.x - 12 && u < tile.x + tile.w + 12)
        clearance = Math.min(clearance, Math.abs(y - tile.y))
    if (y > 190)
      for (const trap of g.traps) clearance = Math.min(clearance, Math.abs(u - trap.x) - 20)
    if (clearance > best) {
      best = clearance
      place = { x: u, y }
    }
  }
  return place
}

export function setupApproach(g) {
  delete g.approach
  if (g.loop && g.line?.conductor) return
  const main = total(g) === 24
  const last = total(g) - g.level
  if (last < 1 || last > (main ? 2 : 1) || busy(g) || bosses.includes(g.job)) return
  // Midnight Junction is resolved by now on either route.
  const night = !!g.line?.ghost
  const duo = g.players.every(p => p.hp) && g.players.length === 2
  if (main && last === 1) {
    // Inset both coils. The assisted horizontal edges are only 16px
    // apart. Keep vertical markers above the arena's heart pickup.
    const coils = circuitEdges(night, g.difficulty).map((edge, j) => {
      const inset = edge + (j ? 14 : -14)
      return night
        ? spot(g, inset, 56, j ? [0, 30, 60, 90] : [0, -30, -60, -90])
        : spot(g, 250, inset, [0, -28, 28, -56, 56, -84, 84])
    })
    g.approach = { kind: 'coils', night, coils, open: [true, true] }
  } else if (night) {
    // Jump over the first car's saws, vents or gaps, and the opening
    // low sweep in Hot Rail. Other arenas have a clear deck.
    const y = !g.arena || g.job === 'pulse' ? 144 : 220
    // Leave time to react before running or jumping. Even the widest
    // assisted diamonds must stay separate after placement.
    const gems = duo
      ? [120, 248].map(x => spot(g, x, y, [0, -8, 8]))
      : [spot(g, 188, y)]
    const s = g.approach = {
      kind: 'prism', gems, phase: 1, air: y < 220,
      strike: bellTick(1, g.difficulty), age: 0, progress: 0,
    }
    occupyGems(s, g.players.filter(p => p.hp), g.difficulty === 0, 0, g.difficulty === 1)
  } else {
    const grips = [spot(g, 180, 154)]
    if (duo) grips.push(spot(g, 342, 108))
    g.approach = { kind: 'brakes', grips }
  }
  // Give even a raid ticket one clear opening. Yield to the first
  // warning afterwards, whether or not the pilots took the bonus.
  const end = g.approach.kind === 'prism' ? g.approach.strike / 60 + 0.15 : 2.25
  if (g.raid) g.raidAt = Math.max(g.raidAt, end)
  if (g.pressure) {
    g.pressure.at = Math.max(g.pressure.at, end)
    g.pressure.cool = Math.max(g.pressure.cool || 0, end)
  }
  if (g.job === 'salvo' || g.mod === 'storm') g.mortar = Math.max(g.mortar, end)
}

function reward(g, at, scrap, a) {
  g.scrap += scrap
  a.sound(g, 'pickup', at.x)
  a.burst(g, at.x, at.y, gold, 6)
  a.ring(g, at.x, at.y, 52, mint, 0.23)
  g.enemy = g.enemy.filter(b => a.dist(at, b) > 52)
}

export function stepApproach(g, a) {
  const s = g.approach
  if (!s) return
  if (busy(g)) {
    delete g.approach
    return
  }
  if (s.kind === 'coils') return
  const live = g.players.filter(p => p.hp > 0)
  if (!live.length) return
  if (s.kind === 'brakes') {
    // Like the real brakes, one survivor can take either grip. While
    // both are up they can split, or one can swing through both.
    for (const b of s.grips) {
      if (b.set || !live.some(p => a.dist(p, b) < brakeReach(g))) continue
      b.set = true
      if (live.length === 1 || s.grips.every(v => v.set)) {
        reward(g, b, 6, a)
        delete g.approach
        return
      }
      a.ring(g, b.x, b.y, 27, mint)
      a.sound(g, 'pickup', b.x)
    }
    if (s.grips.some(b => !b.set && b.x < g.left - 20)) delete g.approach
    return
  }
  if (++s.age === 1) a.sound(g, 'warning', s.gems[0].x)
  s.progress = s.age / s.strike
  const seats = occupyGems(s, live, g.difficulty === 0, 0, g.difficulty === 1)
  if (s.age < s.strike) return
  if (s.clash < 0) {
    for (const [i, j] of seats.entries()) if (j >= 0) reward(g, live[i], 6 / live.length, a)
  }
  delete g.approach
}

// Match the engine's impact-time position check. The first shot through
// each station discharges a coil, even if the two hits share a frame.
export function hitApproach(g, e, p, src, a) {
  const s = g.approach
  if (s?.kind !== 'coils' || src !== 'shot' || !p?.hp || e.boss ||
      p.x < 0 || p.x > 512 || busy(g)) return
  const j = firingBand(circuitEdges(s.night, g.difficulty), s.night, p)
  if (!s.open[j]) return
  s.open[j] = false
  a.ring(g, e.x, e.y, e.r + 6, mint, 0.18)
  reward(g, p, 3, a)
  if (!s.open[1 - j]) delete g.approach
}

export function drawBrakeGrip(c, x, y, t) {
  for (const k of [-8, 8]) {
    rect(c, x + k - 1, 19, 3, y - 21, dark)
    for (let yy = 19; yy < y; yy += 6) rect(c, x + k, yy, 1, 4, gold)
    // Both chains feed into the grip. Use the same motion on approach.
    const glint = 19 + ((t * 1.3) % 1) * (y - 26)
    rect(c, x + k - 1, glint, 3, 4, mint)
    rect(c, x + k, glint, 1, 3, cream)
  }
  ring(c, x, y, 15 + Math.round(2 * Math.sin(t * 8)), mint)
  rect(c, x - 13, y - 5, 27, 10, dark)
  rect(c, x - 11, y - 3, 23, 6, mint)
  rect(c, x - 11, y - 3, 23, 1, cream)
  for (let k = -9; k <= 8; k += 4) rect(c, x + k, y, 1, 3, '#008a82')
}

export function drawApproach(c, g, t, calm) {
  const s = g.approach
  if (!s || busy(g)) return
  const time = calm ? 0 : t
  if (s.kind === 'brakes') {
    for (const b of s.grips) if (!b.set) drawBrakeGrip(c, b.x, b.y, time)
  } else if (s.kind === 'prism') {
    for (const gem of s.gems) jewel(c, gem, s, time)
  } else {
    const bounds = circuitEdges(s.night, g.difficulty)
    for (let j = 0; j < 2; j++) {
      if (!s.open[j]) continue
      const on = g.players.some(p => p.hp && p.x <= 512 && firingBand(bounds, s.night, p) === j)
      const edge = bounds[j]
      drawFiringBand(c, s.night, j, edge, mint, on ? '#4bffda26' : '#4bffda0e')
      const { x, y } = s.coils[j]
      drawCoil(c, x, y, mint, on ? cream : gold)
    }
  }
}
