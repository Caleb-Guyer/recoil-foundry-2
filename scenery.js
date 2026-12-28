import { drawOpening, nextLoopScene } from './run.js'
import { sidingOffer } from './sidings.js'
import { ranges } from './selection-scenes.js'
import { deal, total, scenes } from './catalog.js'
import { hasPreviews, addPreviews, storeScene, touchScene, discard, prepareScene } from './world.js'

// Only forecast artwork. The live deal still runs at completion, with its
// own progression, quests and RNG. If it changes, actual tickets take priority.
export function destinations(g) {
  if (!g || g.practice) return []
  if (g.mode === 'draft') return g.choices.map((c) => c.scene)
  if (g.level >= total(g) || g.mode !== 'play') return []
  const preview = { ...g, rng: (g.seed ^ Math.imul(g.level, 0x6c8e9cf5)) >>> 0 }
  deal(preview)
  return preview.choices.map((c) => c.scene)
}

export function wantedScenes(a, g = a.g || a.check) {
  const rangesHere = ranges[a.screen]
  if (rangesHere) {
    const first = drawOpening({ rng: a.seed, profile: a.prof }, a.prof.runs === 0, a.opts.rematch)
    const i = a.cursor
    return [
      first,
      rangesHere[i],
      rangesHere[(i + 1) % rangesHere.length],
      rangesHere[(i + rangesHere.length - 1) % rangesHere.length],
      ranges.core[0],
      ranges.arm[0],
    ]
  }
  if (!g) return [ranges.arm[0], ranges.arm[1], ranges.core[0], ranges.core[1]]
  const wanted = [g.scene, ...destinations(g)]
  if (g.mode === 'draft') wanted.push(sidingOffer(g)?.scene)
  if (g.level === total(g) && !g.practice && (g.mode === 'play' || g.mode === 'win')) {
    wanted.push(g.job === 'ghost' ? 10 : 7)
    // Loop skips the usual ticket screen. Give the existing worker the
    // whole finale to prepare that first panorama, within the same cache.
    if (g.path?.length) wanted.push(nextLoopScene(g))
  }
  if (a.screen === 'title') wanted.push(ranges.arm[0])
  return wanted
}

export function sceneryPlanner(host = globalThis, share) {
  let worker,
    active = false,
    pending,
    forecast,
    queue = [],
    previous,
    level,
    choices,
    mode,
    menu,
    seed,
    cursor
  const ids = scenes.map((_, s) => s)
  function cancelWait() {
    if (pending != null) host.clearTimeout(pending)
    pending = undefined
    if (forecast != null) host.clearTimeout(forecast)
    forecast = undefined
  }
  function stop() {
    cancelWait()
    worker?.terminate()
    worker = null
    queue = []
  }
  function next() {
    pending = undefined
    if (!worker || active) return
    while (queue.length) {
      const scene = queue.shift()
      const full = !touchScene(scene)
      if (!full) share?.(scene)
      const previews = !hasPreviews(scene)
      if (!full && !previews) continue
      active = true
      const request = { scene, full, previews }
      // A page eviction needn't rasterize five new layers during combat.
      // Keep the same six page slots, including the artwork for pause and
      // victory screens. Missing crops still need the region worker.
      const cached = full && !previews && share?.restore?.(scene)
      if (cached) {
        cached.then((layers) => {
          if (!worker) {
            if (layers) discard(layers)
            return
          }
          if (!layers) return worker.postMessage(request)
          storeScene(scene, layers)
          active = false
          if (forecast == null) next()
        })
        return
      }
      if (full && share?.canTransfer?.(scene)) request.battle = true
      worker.postMessage(request)
      return
    }
    // Build these off the main thread even for destinations that never
    // become playable. They are used in mutation portraits and events.
    const scene = ids.find((s) => !hasPreviews(s))
    if (scene != null) {
      active = true
      const request = { scene, full: false, previews: true }
      if (share?.canTransfer?.(scene)) request.reuse = true
      worker.postMessage(request)
    }
  }
  if (host.Worker && host.OffscreenCanvas?.prototype.transferToImageBitmap) {
    let url
    try {
      if (typeof __REGION_SOURCE__ !== 'undefined') {
        url = URL.createObjectURL(new Blob([__REGION_SOURCE__], { type: 'text/javascript' }))
        worker = new host.Worker(url)
      } else if (/^https?:$/.test(host.location?.protocol)) {
        worker = new host.Worker('./region-worker.js', { type: 'module' })
      }
      if (worker) {
        worker.onmessage = ({ data }) => {
          if (data.failed) return stop()
          const { scene, crops, layers, copies } = data
          active = false
          if (layers.length) {
            storeScene(scene, layers)
            // A synchronous draw may have filled the cache while we waited.
            // storeScene closes duplicate layers, so use the surviving owner.
            share?.(scene, touchScene(scene), copies)
          } else if (copies) share(scene, layers, copies)
          if (Object.keys(crops).length) {
            if (!hasPreviews(scene)) addPreviews(scene, crops)
            else discard(Object.values(crops))
          }
          // A transferred bitmap can leave GPU work queued after the worker
          // replies. Give live frames a few turns before starting another
          // panorama. Replace queued work immediately on route changes,
          // but still yield after a transfer that was already in flight.
          if (forecast == null) pending = host.setTimeout(next, 60)
        }
        worker.onerror = worker.onmessageerror = (e) => {
          e.preventDefault?.()
          stop()
        }
      }
    } catch {
      stop()
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }
  return (a) => {
    const g = a.g || a.check
    const screen = ranges[a.screen] ? a.screen : a.screen === 'title' ? a.screen : null
    const k = screen && screen !== 'title' ? a.cursor : null
    if (
      menu === screen &&
      cursor === k &&
      seed === a.seed &&
      previous === g &&
      level === g?.level &&
      mode === g?.mode &&
      choices === g?.choices
    )
      return
    menu = screen
    cursor = k
    seed = a.seed
    previous = g
    level = g?.level
    mode = g?.mode
    choices = g?.choices
    const current = g?.scene
    if (!worker) {
      if (a.screen === 'title' && g?.mode === 'play' && scenes[current])
        host.requestIdleCallback?.(() => {
          if (a.screen === 'title') prepareScene(current)
        })
      return
    }
    cancelWait()
    const playing = a.screen === 'play' && g?.mode === 'play'
    const inBattle = playing && share?.has?.(current)
    function plan() {
      forecast = undefined
      const wanted = wantedScenes(a, g)
      queue = [...new Set(wanted)].filter(
        (s) => Number.isInteger(s) && scenes[s] && !(inBattle && s === current),
      )
      next()
    }
    // Don't start several panorama transfers on the first playable frame.
    // A route change cancels the forecast. Missing art is always urgent.
    if (playing && (touchScene(current) || inBattle)) {
      share?.(current)
      forecast = host.setTimeout(plan, 600)
    } else plan()
  }
}
