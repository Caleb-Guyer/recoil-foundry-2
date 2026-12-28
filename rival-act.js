// A rival owns its arena from the first tell to the last impact. The
// contract here only deals with score, stored shots and the crew's lives.
import { mint, gold } from './ink.js'
import { signal } from './instinct.js'
import { expressTier, mainLineTier, normalFirstTripPair } from './difficulty.js'
import { crackKick } from './reprisals.js'
import { rivalPlates } from './showdown.js'
import { trioStart, trioTick, trioDraw, trioCue, trioKick } from './showdown-trio.js'
import { drill, flood, swarm, echo, valveKick } from './foundry-acts.js'
export { hiveTarget, hitHive } from './foundry-acts.js'

const classic = { start: trioStart, tick: trioTick, draw: trioDraw, cue: trioCue }
const acts = {
  baron: classic,
  marshal: classic,
  twins: classic,
  digger: drill,
  kraken: flood,
  queen: swarm,
  oracle: echo,
}
const tips = {
  baron: 'Kick a falling bomb back at the airship before it bursts.',
  twins: 'Jump over the saw and land on the hub to drive it into the track.',
  marshal: 'Release fire. Tap when the coin flashes to beat the Marshal to the draw.',
  digger: 'Lead the drill to the lit wall. Jump as it reaches you.',
  kraken: 'Jump or shoot down to climb. Kick the valve to drain the car.',
  queen: 'Shoot the hanging nests before they hatch. Move aside when a wasp dives.',
  oracle: 'Run through a star. Your echo follows your trail into the trap.',
}
const liveBoss = (g) => g.foes.find((e) => e.hp > 0 && e.boss)
// Number of exchanges before the full pattern. A solo pilot on
// Overtime faces the original attack sequence from the first bell.
function mainLineIntro(s, tier) {
  if (!s.team) return tier === 1 ? 3 : tier === 2 ? 2 : 0
  // Leave room to split up after Rally. Motherlode needs another
  // pass for the crystal seam before the falling drills join it.
  const shorter = tier === 3 || (tier === 2 && s.kind === 'twins')
  return (shorter ? 2 : 3) + Number(s.early || s.kind === 'digger')
}

function next(g, s, e, a) {
  s.age = 0
  s.taps = s.kicks = s.hits = 0
  s.lost = [0, 0]
  s.shots = [0, 0]
  s.winner = null
  s.missed = false
  if (s.team && s.index === 2) {
    s.rally = s.hot = true
    if (g.rivalArmor) {
      const rack = rivalPlates[s.express ? 10 : 24]
      s.plateMax = rack[s.intro ? 0 : s.last ? 2 : 1]
      s.plates = [s.plateMax, s.plateMax]
    }
    a.sound(g, 'whistle')
  }
  // Introduce the solo pattern before layering attacks onto it. Give
  // two pilots time to split up. Never change an attack after its tell.
  const tier = expressTier(g)
  if (tier) {
    // Let two pilots see the first fault without the falling drill
    // and the crystal seam arriving together on the same pass.
    const teamIntro = s.early || s.kind === 'digger' ? 3 : 2
    const soloIntro = tier === 1 ? (s.early ? 2 : 1) : 0
    const warmup = s.team ? teamIntro : soloIntro
    s.normal = s.index < warmup || (s.kind === 'kraken' && !s.team && tier === 1)
  } else if (mainLineTier(g)) {
    s.normal = s.index < mainLineIntro(s, g.difficulty)
  }
  // Keep the opening at Normal speed, including Bell Diver's air cycle.
  // A crew meets Hard timing only once the full pattern starts.
  const tempo = !s.normal && normalFirstTripPair(g) ? 2 : (g.difficulty ?? 2)
  s.scale = 1 + 0.08 * tempo
  acts[s.kind].start(g, s, e, a)
  signal(g, e, s.name)
  a.sound(g, s.index ? 'warning' : 'whistle', e.x)
}
export const rivalAct = {
  start(g, s, e, a) {
    s.act = true
    s.hint = tips[s.kind]
    // A clean response shortens the fight, even against high-tier builds.
    // A failed round never resets progress or discards weapon damage.
    s.clean = acts[s.kind] !== classic
    if (s.clean) {
      // Long pursuits and short charges have different natural lengths.
      // Keep the last oracle replay optional once both pilots master it.
      const firstEcho = s.kind === 'oracle' && s.intro && s.easyTier
      if (s.kind === 'oracle') s.count = s.team && !firstEcho ? 5 : 4
      else if (s.kind === 'queen') s.count = 5
      else s.count = s.team ? 6 : 5
      s.need = s.team && !firstEcho ? 4 : 3
    } else s.need = s.count - 1
    next(g, s, e, a)
  },
  tick(g, s, e, a, spend) {
    s.age += a.dt
    const winner = acts[s.kind].tick(g, s, e, a)
    s.taps = s.kicks = 0
    if (winner === undefined || !g.players.some((p) => p.hp)) return false
    if (winner) {
      const clean = !s.clean || !s.hits
      if (clean) s.returned++
      for (const b of g.foes) if (b.hp > 0 && b.boss) spend(b, b.max * 0.069, winner)
      a.ring(g, e.x, e.y, 36, clean ? mint : gold)
      a.sound(g, 'select', e.x)
    }
    if (++s.index >= s.count || s.returned >= s.need) {
      g.enemy = g.enemy.filter((b) => !b.act)
      a.burst(g, e.x, e.y, gold, 11)
      return true
    }
    next(g, s, e, a)
    return false
  },
}
export function actKick(g, s, p) {
  if (s.kind === 'digger') return crackKick(g, s, p)
  if (s.kind === 'kraken') return valveKick(g, s, p)
  return s.kind === 'baron' && trioKick(g, s, p)
}
export function drawAct(c, g) {
  const s = g.show,
    e = liveBoss(g)
  if (e) acts[s.kind].draw(c, g, s, e)
}
export function actCue(g) {
  const s = g.show,
    e = liveBoss(g)
  const cue = e && acts[s.kind].cue(g, s, e)
  return { waves: [], calls: [], action: '', ...cue }
}
