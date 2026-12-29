import { drawSnapshot } from './draw-snapshot.js'
import { density } from './battle.js'
import { discard, touchScene } from './world.js'

// Keep input, gameplay, audio and all menus on the page. Only the last
// drawing pass leaves the main thread. Present into the existing canvas
// so focus, pointer mapping and the synchronous fallback stay identical.
export function battleDisplay(c, a, host = globalThis, onPaint) {
  if (
    !host.Worker ||
    !host.OffscreenCanvas?.prototype.transferToImageBitmap ||
    !host.createImageBitmap
  )
    return
  let worker,
    url,
    ready = false,
    epoch = 0,
    current,
    arrival,
    level
  const snapshot = drawSnapshot()
  const pending = []
  let waiting, blockedAt
  // At 240 Hz a 3–5 ms draw straddles the first refresh after submission.
  // Present on a consistent beat near the middle of the simulation tick.
  // Use only existing animation callbacks. Never hold back a late reply,
  // pointer tracking, or a frame on an ordinary refresh rate.
  let lastRefresh = -Infinity,
    fast = 0,
    due = -Infinity,
    held
  function refresh(now) {
    const span = now - lastRefresh
    if (span <= 0) return
    // One missed refresh at 240 Hz doesn't mean the monitor changed.
    // Two slower callbacks in succession, or a stall, unlock immediately.
    if (span < 5.1) fast = Math.min(7, fast + 1)
    else fast = fast === 7 && span < 10.2 ? 6 : 0
    lastRefresh = now
    if (held && now >= due) flush()
    return fast >= 6 && ready && a.screen === 'play'
  }
  function flush(discard = false) {
    const frame = held
    held = undefined
    if (discard) frame.data.bitmap.close()
    else present(frame.data, frame.callback)
  }
  const copying = new Map()
  const supplied = new Set()
  let refill
  let crew,
    team = 0
  function stop(e) {
    e?.preventDefault?.()
    if (held) flush(true)
    worker?.terminate()
    worker = null
    ready = false
    current = crew = undefined
    pending.length = 0
    waiting = blockedAt = undefined
    refill?.()
    refill = undefined
  }
  try {
    if (typeof __BATTLE_SOURCE__ !== 'undefined') {
      url = URL.createObjectURL(new Blob([__BATTLE_SOURCE__], { type: 'text/javascript' }))
      worker = new host.Worker(url)
    } else if (/^https?:$/.test(host.location?.protocol)) {
      worker = new host.Worker('./battle-worker.js', { type: 'module' })
    }
    if (!worker) return
  } catch {
    return
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
  worker.onerror = worker.onmessageerror = stop
  worker.onmessage = ({ data }) => {
    if (data.page != null) {
      if (data.missing) supplied.delete(data.page)
      if (refill) refill(data.layers)
      else if (data.layers) discard(data.layers)
      refill = undefined
      return
    }
    if (data.ready) {
      ready = !!worker
      return
    }
    if (data.need != null) {
      // The page and the worker visit different scenes in the menus.
      // Refill a worker miss while the route is still being previewed.
      supplied.delete(data.need)
      const layers = touchScene(data.need)
      if (layers) share(data.need, layers)
      return
    }
    const presented = pending.shift()
    blockedAt = undefined
    if (lastRefresh < due && !waiting && !pending.length && data.epoch === epoch) {
      held = { data, callback: presented }
      return
    }
    present(data, presented)
    if (waiting) {
      const next = waiting
      waiting = undefined
      if (worker && a.screen === 'play' && current === a.g && level === current.level)
        draw(next.onPresent)
    }
  }
  function present(data, presented) {
    try {
      if (
        worker &&
        data.epoch === epoch &&
        a.screen === 'play' &&
        arrival === a.arrival &&
        current === a.g &&
        level === a.g.level
      ) {
        c.drawImage(data.bitmap, 0, 0)
        onPaint?.()
        presented?.(data.misses)
      }
    } catch {
      // A lost GPU context can invalidate a bitmap already in transit.
      stop()
    } finally {
      data.bitmap.close()
    }
  }
  function reset() {
    if (held) flush(true)
    waiting = blockedAt = undefined
    epoch++
    current = level = undefined
    if (!a.g) crew = undefined
  }
  function preview(game) {
    if (!worker) return
    try {
      worker.postMessage({
        preview: true,
        g: snapshot(game),
        opts: { contrast: false, calm: false },
        load: density(game, false),
      })
    } catch {
      stop()
    }
  }
  function draw(onPresent) {
    if (held) flush()
    if (!ready) return false
    if (current !== a.g || level !== a.g.level || arrival !== a.arrival) {
      waiting = undefined
      epoch++
      current = a.g
      arrival = a.arrival
      level = current.level
    }
    // A worker finishing a frame can itself be waiting for the page.
    // Give its reply a turn instead of immediately drawing the battle
    // again and blocking both threads. Never queue a third snapshot.
    if (pending.length >= 2) {
      const now = (host.performance || performance).now()
      blockedAt ??= now
      if (now - blockedAt < 34) {
        waiting = { onPresent }
        a.bounds = []
        return true
      }
      reset()
      // Once overdue, stay on the page until a reply proves progress.
      blockedAt = -Infinity
      return false
    }
    try {
      if (crew !== a.g.players) {
        crew = a.g.players
        team++
      }
      worker.postMessage({
        g: snapshot(a.g),
        arrival: a.arrival,
        encounter: a.encounter,
        landscape: a.landscape,
        reduceMotion: a.reduceMotion,
        opts: a.opts,
        mouse: a.mouse,
        pilotPads: a.pilotPads,
        epoch,
        team,
        load: density(a.g, a.opts.contrast),
      })
      due = fast >= 6 && !a.mouse?.active && !pending.length ? lastRefresh + 6.25 : -Infinity
      pending.push(onPresent)
      a.bounds = []
      return true
    } catch {
      stop()
      return false
    }
  }
  async function share(scene, layers, prepared) {
    if (!worker || supplied.has(scene)) {
      if (prepared) discard(prepared)
      return
    }
    if (!prepared && copying.has(scene)) return
    if (!layers) {
      worker.postMessage({ touch: scene })
      return
    }
    // A prepared region takes precedence over a cache refill still awaiting
    // createImageBitmap. Only the latest owner can complete the transfer.
    const copies = prepared || []
    copying.set(scene, copies)
    try {
      if (!prepared)
        for (const image of layers) {
          copies.push(image ? await host.createImageBitmap(image) : null)
          if (!worker || copying.get(scene) !== copies) return discard(copies)
        }
      worker.postMessage({ scene, layers: copies }, copies.filter(Boolean))
      supplied.add(scene)
    } catch {
      // A scene evicted while copying can still be built by the worker.
      discard(copies)
    } finally {
      if (copying.get(scene) === copies) copying.delete(scene)
    }
  }
  share.canTransfer = (scene) => !!worker && !supplied.has(scene)
  share.has = (scene) => ready && supplied.has(scene)
  // The scenery planner requests one panorama at a time. Refill the
  // page's smaller cache from the battle copy without consuming a frame
  // callback or handing ownership of the battle originals to the page.
  share.restore = (scene) => {
    if (refill || !share.has(scene)) return
    return new Promise((resolve) => {
      refill = resolve
      try {
        worker.postMessage({ page: scene })
      } catch {
        refill = undefined
        resolve()
      }
    })
  }
  return { draw, reset, share, preview, refresh }
}
