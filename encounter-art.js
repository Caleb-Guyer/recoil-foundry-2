import { R } from './ink.js'
import { rivalShift, rivalFall } from './rival-exits.js'
import { returnShift, returnFall } from './return-exits.js'
import { finalShift, finalFall } from './final-exits.js'

function returning(g) {
  return g.guardian || g.loopBoss || g.conductor
}

// Underlay only. Keep the sprite, live telegraphs and pilots on top,
// even while a high-damage build takes several phases in quick succession.
export function drawTurns(c, g, state, bosses) {
  if (state?.shiftAt == null || state.endAt != null) return
  const p = (g.clock - state.shiftAt) / 0.63
  if (p < 0 || p >= 1) return
  const shift = returning(g) ? returnShift : g.finale ? finalShift : rivalShift
  for (const e of bosses)
    if (e.hp > 0) {
      c.save()
      shift(c, g, e, p, state.phase)
      c.restore()
    }
}

function wreck(c, g, e, p, machine, pads, quiet) {
  // Pose a copy, without the attack or targeting art that accompanies
  // the live machine. The Buzz Brothers can die seconds apart.
  const scene = { ...g, brake: null }
  if (g.loopBoss) scene.loopBoss = { ...g.loopBoss, finished: false }
  if (g.guardian) scene.guardian = { ...g.guardian, counter: false, live: false }
  if (g.conductor) scene.conductor = { ...g.conductor, lit: false }
  const draw = (x = e.x, y = e.y, patch, target = c) =>
    machine(
      target,
      scene,
      {
        ...e,
        x: R(x),
        y: R(y),
        hp: e.max,
        flash: 0,
        warn: 0,
        wind: 0,
        mode: 'idle',
        mark: 0,
        open: 0,
        speed: 0,
        loop: null,
        coin: null,
        jet: null,
        drawFrom: null,
        field: null,
        charts: [],
        hives: [],
        bombs: [],
        lanes: [],
        forks: [],
        rushDir: 0,
        shroud: false,
        heart: null,
        duel: null,
        ...patch,
      },
      g.clock,
      pads,
    )
  c.save()
  if (quiet) {
    c.globalAlpha *= (1 - p) ** 2
    draw()
  } else {
    const fall = returning(g) ? returnFall : g.finale ? finalFall : rivalFall
    fall(c, g, e, p, draw)
  }
  c.restore()
}

export function drawFalls(c, g, state, bosses, machine, pads, quiet) {
  for (const e of bosses) {
    if (e.hp > 0) continue
    const start =
      state?.falls[e.uid] ?? g.wreckAt ?? (g.finish > 0 ? g.clock + g.finish - 1.04 : null)
    if (start == null) continue
    const p = (g.clock - start) / 0.9
    if (p >= 0 && p < 1) wreck(c, g, e, p, machine, pads, quiet)
  }
}
