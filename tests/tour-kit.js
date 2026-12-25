// Shared by the input recorder and browser playback. Only the opening loadout
// changes for this stress run. Play and rewards use the usual campaign rules.
import { start } from '../run.js'
import { fresh } from '../catalog.js'
import { freightItems, loadCargo, setupFreight } from '../freight.js'
import { mutationIds, setupMutations } from '../mutations.js'
import { setupSpecimen } from '../specimens.js'

export function startReplay(seed, guns, options, max = false) {
  const g = start(seed, guns, fresh(), false, false, options)
  if (max) {
    for (const p of g.players) {
      p.mutation = 'arsenal'
      p.genes = Object.fromEntries(mutationIds.map((id) => [id, 3]))
    }
    for (const id of Object.keys(freightItems)) {
      for (let copies = g.cargo?.[id] || 0; copies < 4; copies++) loadCargo(g, id)
    }
    // start() already built the first level. Refresh its offers and pilot
    // equipment to reflect the full inventory without restarting the level.
    setupFreight(g)
    setupMutations(g)
    setupSpecimen(g)
  }
  return g
}
