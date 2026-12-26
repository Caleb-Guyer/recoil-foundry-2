import { servicePaths } from './path-service.js'
import { railPaths } from './path-rail.js'
import { forgePaths } from './path-forge.js'
import { twinPaths } from './path-twin.js'

// Only the stable ID travels between cars. The two pilots never share
// triggers, targets or charges, even if both take the same evolution.
export const gunPaths = { ...servicePaths, ...railPaths, ...forgePaths, ...twinPaths }
const index = new Map()
for (const [gun, paths] of Object.entries(gunPaths)) {
  paths.forEach((path, slot) => {
    path.gun = gun
    path.slot = slot
    index.set(path.id, path)
  })
}
export function pathFor(p) {
  if (!p?.evolution) return
  const path = index.get(p.evolution)
  return path?.gun === p.gun ? path : undefined
}
export function nextSmith(g) {
  if (g.practice || g.mode !== 'draft' || (!g.loop && g.level < 3)) return
  return g.players.find(p => gunPaths[p.gun] && !pathFor(p))
}
export function evolveGun(g, slot) {
  const p = nextSmith(g)
  const path = p && Number.isInteger(slot) && gunPaths[p.gun][slot]
  if (!path) return false
  p.evolution = path.id
  p.pathState = {}
  return true
}

const state = p => (p.pathState ??= {})
export const pathHooks = {
  stage(g) {
    for (const p of g.players) if (p.evolution) p.pathState = {}
  },
  fire(g, p, f, a) { pathFor(p)?.fire?.(g, p, f, a, state(p)) },
  shot(g, p, b, a) { pathFor(p)?.shot?.(g, p, b, a, state(p)) },
  travel(g, b, a) { pathFor(b.p)?.travel?.(g, b.p, b, a, state(b.p)) },
  hit(g, b, e, a) { pathFor(b.p)?.hit?.(g, b.p, b, e, a, state(b.p)) },
  kill(g, p, e, src, a) { pathFor(p)?.kill?.(g, p, e, src, a, state(p)) },
  kick(g, p, e, a) { pathFor(p)?.kick?.(g, p, e, a, state(p)) },
  jump(g, p, a) { pathFor(p)?.jump?.(g, p, a, state(p)) },
  land(g, p, speed, a) { pathFor(p)?.land?.(g, p, speed, a, state(p)) },
  tick(g, p, u, a) { pathFor(p)?.tick?.(g, p, u, a, state(p)) },
  after(g, p, u, a) { pathFor(p)?.after?.(g, p, u, a, state(p)) },
  draw(c, g, load) {
    for (const p of g.players) {
      if (!p.hp || !p.pathState) continue
      const path = pathFor(p)
      if (!path?.draw) continue
      c.save()
      path.draw(c, g, p, p.pathState, load)
      c.restore()
    }
  },
}
