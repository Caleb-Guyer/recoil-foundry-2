import { visualLoad } from './clarity.js'
import { fieldOffset } from './combat-ui.js'
import { playfield } from './view.js'
import { rect as r, dark, cream } from './ink.js'

// The same paint pass runs in the foreground and on the rendering worker.
// Density fades with simulation time and must follow the live object,
// even when the other thread receives a fresh snapshot on each draw.
export function density(g, contrast) {
  return visualLoad(g, Math.round(g.cam), -Math.round(g.lift) - fieldOffset(g), contrast)
}
export function battle(c, a, skyLayers) {
  c.imageSmoothingEnabled = false
  playfield(
    c,
    a.g,
    a.opts.calm,
    a.pilotPads,
    a.opts.contrast,
    skyLayers,
    a.load,
    a.arrival,
    a.reduceMotion,
    a.encounter,
    a.landscape,
  )
  if (!a.arrival && a.mouse?.active && a.g.spotter?.id !== 0 && !a.g.spotter?.linked) {
    let { x, y } = a.mouse
    for (let k of [-1, 1]) {
      r(c, x - 1, y + k * 6 - 2, 3, 5, dark)
      r(c, x + k * 6 - 2, y - 1, 5, 3, dark)
      r(c, x, y + k * 6 - 1, 1, 3, cream)
      r(c, x + k * 6 - 1, y, 3, 1, cream)
    }
  }
}
