function windowsChromium(nav) {
  return (
    /^Win/.test(nav?.userAgentData?.platform || nav?.platform) &&
    /Chrom(?:e|ium)\//.test(nav?.userAgent || '')
  )
}

// Chromium on Windows can promote a low-latency canvas to its own layer.
// With that layer present, the ordinary scene can use a DirectComposition
// surface instead of handing each frame to the DXGI swap chain. Only the
// 2x2 transparent layer is low-latency. Never draw the game into it.
export function preparePresentation(host = globalThis) {
  const { navigator, document } = host
  if (!document?.body || !windowsChromium(navigator)) return

  let layer
  try {
    layer = document.createElement('canvas')
    layer.width = layer.height = 2
    layer.style.cssText =
      'all:initial;position:fixed;left:0;top:0;width:2px;height:2px;z-index:1;pointer-events:none'
    layer.setAttribute('aria-hidden', 'true')
    const ctx = layer.getContext('2d', { alpha: true, desynchronized: true })
    if (!ctx?.getContextAttributes?.().desynchronized) return
    // A never-painted canvas is culled. One clear submits transparent pixels.
    const clear = () => ctx.clearRect(0, 0, 2, 2)
    layer.addEventListener('contextrestored', clear)
    document.body.appendChild(layer)
    clear()
    return layer
  } catch {
    // Optional, including on devices without an accelerated canvas.
    layer?.remove()
  }
}

// On this machine the long graphics waits started after Windows dimmed
// the display. Ask *before* it dims. A late request need not restore a
// display that's already dim. The browser and OS can always refuse.
export function combatDisplay(host = globalThis) {
  const { navigator, document } = host
  if (!document || !windowsChromium(navigator) || !navigator.wakeLock?.request)
    return () => {}
  let active = false
  let request
  let expiry
  const choices = new Set(['signal', 'prize', 'splice', 'heirloom', 'evolve', 'draft'])
  function cancelExpiry() {
    if (expiry == null) return
    host.clearTimeout(expiry)
    expiry = undefined
  }
  const release = async (lock) => {
    try {
      await lock?.release()
    } catch {
      // The browser may already have withdrawn the lock.
    }
  }
  function stop() {
    cancelExpiry()
    active = false
    const old = request
    request = undefined
    if (old?.lock) void release(old.lock)
  }
  async function acquire(ticket) {
    try {
      const lock = await navigator.wakeLock.request('screen')
      if (ticket !== request || document.hidden || document.hasFocus?.() === false) {
        if (request === ticket) stop()
        await release(lock)
        return
      }
      ticket.lock = lock
      // Respect a system release. Don't request again every frame.
      lock.addEventListener(
        'release',
        () => {
          if (ticket === request) request = undefined
        },
        { once: true },
      )
    } catch {
      if (ticket === request) request = undefined
    }
  }
  host.addEventListener('blur', stop)
  host.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  return (screen, input = false) => {
    if (screen !== 'play') {
      if (!active) return
      // A controller-only crew may never touch a key between levels.
      // Carry an existing request through choices, never start one here.
      if (!request || !choices.has(screen)) return stop()
      if (input) cancelExpiry()
      if (expiry == null) expiry = host.setTimeout(stop, 60000)
      return
    }
    if (active) return cancelExpiry()
    if (document.hidden || document.hasFocus?.() === false) return
    active = true
    request = {}
    void acquire(request)
  }
}
