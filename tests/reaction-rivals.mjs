import { boots, nearest } from './reaction-pixels.mjs'
import { buttons } from './first-look.mjs'

const mint = 0xffcdf449, dark = 0xff2c1317, cream = 0xffd4f5ff
// Alternate launch sides and include both shared and separate targets.
function position(g) {
  const mirror = g.seed % 2
  const start = 70 + g.seed % 71
  g.players.forEach((p, i) => {
    const x = i && g.seed % 3 ? 512 - start : start + 27 * i
    p.x = mirror ? 512 - x : x
  })
}

function clearance(a) {
  const red = 0xff3753ff
  let teeth = 0
  for (let y = 165; y < 207; y++) for (let x = 4; x < 508; x++) {
    const i = x + y * 512
    if (a[i] === cream && a[i - 1] === cream && a[i + 1] === cream &&
        a[i - 3 - 512] === red && a[i + 3 - 512] === red && a[i + 512] === dark &&
        ++teeth >= 3) return y
  }
}
// Follow the rising tread through shallow hops. A pilot falling into
// a corner may still be on the way down as it reaches the wall.
function lift(a, p) {
  const center = Math.max(25, Math.min(487, p.x))
  for (let y = 133; y <= 225; y++) {
    if (y < 170 && (p.y < 116 || p.y > 194)) continue
    for (let x = center - 13; x <= center + 13; x++) {
      const i = y * 512 + x
      if (a[i] === mint && a[i + 512] === mint && a[i - 4 + 4 * 512] === mint &&
          a[i + 4 + 4 * 512] === mint && a[i - 1 - 512] === dark && a[i + 1 - 512] === dark)
        return true
    }
  }
}

// A single submerged gold chevron means the other pilot spent the
// pressure. Jump manually if crossing it before the foam returns.
function spentJet(a, p) {
  const gold = 0xff47bcff
  for (let y = 159; y < 230; y++) {
    for (let x = Math.max(6, p.x - 40); x <= Math.min(505, p.x + 40); x++) {
      const i = y * 512 + x
      if (a[i] === gold && a[i - 512] === dark && a[i + 2 * 512] === gold &&
          a[i + 6 * 512 - 6] === gold && a[i + 6 * 512 + 6] === gold &&
          a[i + 3 * 512 - 3] === gold && a[i + 3 * 512 + 3] === gold) return true
    }
  }
}

// If a rider covers the boot, read the two lit shutter edges on either
// side. Their inner spacing and two rows of rivets exclude the jets.
function openShutters(a) {
  for (let i = 512 * 70; i < 512 * 188; i++) {
    if (a[i] !== mint || a[i + 36] !== mint || a[i - 1] !== mint || a[i + 37] !== mint) continue
    if (a[i - 10 * 512] !== mint || a[i + 10 * 512] !== mint ||
        a[i - 10 * 512 + 36] !== mint || a[i + 10 * 512 + 36] !== mint) continue
    const c = a[i - 4 - 8 * 512]
    if ((c === cream || c === cyan || c === orange) && a[i + 40 + 8 * 512] === c)
      return { x: i % 512 + 18, y: Math.floor(i / 512), ready: true }
  }
}

const cyan = 0xfffce353, orange = 0xff3c9cff
function rider(a, pilots, wheel) {
  if (pilots.length === 1) return pilots[0]
  // Read both studs rather than guessing by proximity when crossing.
  // The moving heel can be several pixels off the housing's center.
  for (let dx = -5; dx <= 5; dx++) {
    const i = (wheel.y + (wheel.lifted ? 2 : 0)) * 512 + wheel.x + dx
    const color = a[i - 22 - 8 * 512]
    if ((color === cyan || color === orange) && a[i + 22 + 8 * 512] === color)
      return pilots[Number(color === orange)]
  }
  return nearest(pilots, wheel)
}

function coin(a) {
  // Mint rim, ivory sight and black shutter. Holding fire has closed the sight.
  for (let i = 512 * 39; i < 512 * 228; i++) {
    if (a[i] === mint && a[i + 1] === dark && a[i + 9] === dark &&
        a[i + 17] === dark && a[i + 18] === mint &&
        a[i + 9 - 5 * 512] === cream && a[i + 9 + 5 * 512] === cream) return true
  }
}

export function scenario(job, seats) {
  const sent = new Set()
  const lastY = [], still = []
  const lastBoot = []
  let approach = -Infinity, jumped = -Infinity, kicked = -Infinity
  if (job === 'kraken') return {
    limit: 335,
    prepare: position,
    base: (t, id) => id ? { ...buttons(t, id), kick: false } : { fire: true },
    see(a, pilots, t) {
      const wheel = boots(a, 2, true)[0] ?? openShutters(a)
      if (!wheel) return
      const steps = []
      const dx = wheel.x - pilots[0].x
      // Keep walking until the valve is about one reaction away. Check
      // again as the pilot gets pushed back or carried up by the water.
      if (Math.abs(dx) > 64 && t - approach >= 9) {
        approach = t
        steps.push({ id: 0, name: 'approach', input: { move: Math.sign(dx), fire: false }, frames: 12 })
      }
      // A high bell can swing back above a grounded rider after the
      // jet has launched or after a harpoon has knocked them down.
      const high = wheel.y < 135 && Math.abs(dx) < 116
      if (!wheel.ready && t - jumped > 42 && pilots[0].y > 237 && (high || spentJet(a, pilots[0]))) {
        jumped = t
        steps.push({ id: 0, name: high ? 'high valve' : 'spent jet', input: { jump: true } },
          { id: 0, name: 'hold', input: { hold: true }, frames: 22 })
      }
      if ((wheel.ready || wheel.lifted) && t - kicked >= 42) {
        const { id } = rider(a, pilots, wheel)
        kicked = t
        steps.push({ id, name: 'drain', input: { kick: true } })
      }
      return steps
    },
    outcome(g) {
      const v = g.show?.tide
      if (v?.drain != null) return 'hit'
    },
  }
  return {
    limit: 250,
    prepare: position,
    base: () => ({ fire: job === 'marshal' }),
    see(a, pilots, t) {
      const list = []
      if (job === 'baron') {
        // One pilot can intercept a crossing bomb, then catch the one
        // left behind. Require the mint boot to actually go dark and
        // light again. A flicker under a gun isn't a second signal.
        for (const boot of boots(a)) if (boot.ready) {
          const { id } = nearest(pilots, boot)
          if (lastBoot[id] == null || t - lastBoot[id] > 15)
            list.push({ id, name: 'return', input: { kick: true } })
          lastBoot[id] = t
        }
      } else if (job === 'twins') {
        const lowEdge = clearance(a)
        for (const p of pilots) {
          if (sent.has(p.id)) continue
          // A falling pilot can pause briefly at the apex of a jump.
          still[p.id] = lastY[p.id] === p.y ? still[p.id] + 1 : 0
          lastY[p.id] = p.y
          if (lowEdge && still[p.id] >= 3 && (p.y > lowEdge + 20 || p.y < lowEdge - 80)) {
            list.push({ id: p.id, name: p.y < lowEdge ? 'stay above' : 'hold low', input: { hold: false } })
            continue
          }
          if (!lift(a, p)) continue
          list.push({ id: p.id, name: 'spring', input: { jump: true } },
            { id: p.id, name: 'hold', input: { hold: true }, frames: 15 })
        }
      } else if (coin(a)) {
        for (const { id } of pilots) list.push({ id, name: 're-tap', input: { fire: false }, frames: 2 })
      }
      for (const e of list) sent.add(e.id)
      return list
    },
    get done() { return job !== 'baron' && sent.size === seats },
    outcome(g) {
      const t = g.show?.trio
      if (!t) return
      if (t.won) return 'hit'
      if (t.turn || t.burnt || t.fired || t.touched) return 'miss'
    },
  }
}
