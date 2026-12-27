import { boots, nearest } from './reaction-pixels.mjs'

const red = 0xff3753ff, orange = 0xff3981ff, gold = 0xff47bcff, cream = 0xffd4f5ff

// Two tall red rails bracketing a pilot. The shadows before a pour
// locks are gold and still follow the crew, so don't flee those early.
function boxed(pixels, p) {
  let left = false, right = false
  for (let x = Math.max(0, p.x - 72); x <= Math.min(511, p.x + 72); x++) {
    const color = pixels[x + 170 * 512]
    if (color !== red && color !== orange) continue
    if (pixels[x + 193 * 512] !== color || pixels[x + 219 * 512] !== color) continue
    if (x < p.x) left = true
    else right = true
  }
  return left && right
}

// Look for the warm signal around the crossed pistol in either hand.
function stopSignal(pixels) {
  for (let i = 512 * 47; i < 512 * 166; i++) {
    const c = pixels[i]
    if (c !== red && c !== gold) continue
    if (pixels[i + 22] === c && pixels[i + 11 + 11 * 512] === c &&
        pixels[i + 11 - 11 * 512] === c && pixels[i + 11] === c) return true
  }
  return false
}

// The spread of the pale talons gives a wind-up before the boot goes mint.
export function opened(pixels, boot) {
  const mid = boot.x + (boot.y + 8) * 512
  for (let d = 11; d <= 16; d++)
    if (pixels[mid - d] === cream && pixels[mid + d] === cream) return true
  return false
}

export function scenario(job, seats) {
  const train = job === 'conductor', bird = job === 'kestrel'
  const moved = new Set(), approached = new Set(), kicked = new Set()
  let released = false
  return {
    limit: 390,
    // Spread out on entry to get separate marks. Hold fire at the
    // station to check whether the paddle gives time to release it.
    base: (t, id) => ({ move: id && t < 56 ? 1 : 0, fire: train }),
    get done() { return kicked.size === seats },
    see(pixels, pilots) {
      const actions = []
      if (train && !released && stopSignal(pixels)) {
        released = true
        for (const { id } of pilots)
          actions.push({ id, name: 'stop firing', input: { fire: false }, frames: 45 })
      }
      if (!bird) for (const p of pilots) {
        if (moved.has(p.id) || !boxed(pixels, p)) continue
        moved.add(p.id)
        actions.push({ id: p.id, name: train ? 'leave punch' : 'leave pour', input: { move: 1 },
          frames: train ? (p.id ? 35 : 15) : 27 })
      }
      for (const b of boots(pixels)) {
        const p = nearest(pilots, b), id = p.id
        if (kicked.has(id)) continue
        if (bird && !moved.has(id)) {
          // Step just off the vertical chain, away from its rightward sweep.
          moved.add(id)
          actions.push({ id, name: 'clear claw', input: { move: -1 }, frames: 11 })
        } else if (!bird && !train && !b.ready && !approached.has(id)) {
          approached.add(id)
          actions.push({ id, name: 'approach cooled iron',
            input: { move: Math.sign(b.x - p.x) }, frames: 16 })
        }
        if (!b.ready && !(bird && opened(pixels, b))) continue
        kicked.add(id)
        actions.push({ id, name: 'kick', input: { kick: true } })
      }
      return actions
    },
    outcome(g) {
      if (train) {
        const s = g.conductor
        if (s.misses || s.round || s.ink.some(h => h.pilot != null) ||
            g.players.some(p => p.hp < p.max)) return 'miss'
        if (s.returned === seats && new Set(s.tickets.map(q => q.by)).size === seats) return 'hit'
      } else {
        const s = g.loopBoss
        if (s.turn || s.contact) return 'miss'
        if (s.answered === (1 << seats) - 1) return 'hit'
      }
    },
  }
}
