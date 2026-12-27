// The normal endgame is balanced around a whole ride's equipment. Keep
// earned health and gear from matched arrivals, including their drawbacks.
import { readFileSync } from 'node:fs'
import { home } from '../catalog.js'
import { choose } from '../run.js'
import { createLegPilot } from './leg-pilot.mjs'

const arrivals = JSON.parse(readFileSync(new URL('arrivals.json', import.meta.url))).runs
export const finalSeeds = [1347, 5426, 9505, 13584, 29900, 54374]

export function setupFinal(job, seats, seed) {
  const arrival = arrivals.find((r) => r.seed === seed && r.crew === seats)
  if (!arrival) throw Error('Missing final draft for seed ' + seed + ', crew ' + seats)
  const { draft, choice } = arrival
  const g = structuredClone(draft)
  g.difficulty = 0
  Object.assign(g.choices[choice], { job, scene: home[job] })
  choose(g, choice)
  return g
}

// Reuse the state-aware campaign pilot to get continuous footage, including
// at low HP. It cannot be used to measure a player's visual recognition.
const { command } = createLegPilot({
  teamwork: true, 'read-tells': true, adapt: true, react: true, split: true,
  counter: true, limit: 125,
})
export function pilot(job) {
  let lastGap, greenSince, heart, cue = 0
  return (g, t, id) => {
    const s = g.finale, e = g.foes.find(f => f.kind === job)
    if (s?.phase === 3 && s.gaps !== lastGap) {
      lastGap = s.gaps
      cue = s.t
    }
    if (e?.backfire?.open) greenSince ??= e.backfire.tick
    else greenSince = null
    if (e?.heart) heart ??= Math.round(g.clock * 100) / 100
    const aiming = e?.heart && g.wreckAt == null && g.clock - heart >= 10 / 60
    const active = e?.duel && !e.duel.wave?.done && !e.prism?.done
    return command(g, g.players[id], t, cue, e, active, aiming, greenSince)
  }
}
