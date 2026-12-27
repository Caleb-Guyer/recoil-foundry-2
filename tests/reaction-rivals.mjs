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
    const rim = a[i]
    if ((rim !== mint && rim !== cream) || a[i + 36] !== rim || a[i - 1] !== rim || a[i + 37] !== rim) continue
    if (a[i - 10 * 512] !== rim || a[i + 10 * 512] !== rim ||
        a[i - 10 * 512 + 36] !== rim || a[i + 10 * 512 + 36] !== rim) continue
    if (rim === cream) {
      let solid = true
      for (let j = -11; j <= 11; j++) {
        const k = i + j * 512
        if (a[k] !== rim || a[k + 36] !== rim || a[k + 1] !== rim || a[k + 35] !== rim) {
          solid = false
          break
        }
      }
      if (!solid) continue
    }
    const c = a[i - 4 - 8 * 512]
    if ((c === cream || c === cyan || c === orange) && a[i + 40 + 8 * 512] === c &&
        (rim === mint || (a[i + 2] === dark && a[i + 34] === dark)))
      return { x: i % 512 + 18, y: Math.floor(i / 512) - (rim === cream ? 2 : 0), ready: rim === mint, lifted: rim === cream }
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
      return pilots.find(p => p.id === Number(color === orange)) ?? nearest(pilots, wheel)
  }
  return nearest(pilots, wheel)
}

// Break off an approach for an urgent trip to the surface when the
// depleted gauge and low-health heart are visible on the same badge.
function shortOfAir(a, p) {
  if (p.y < 237) return false
  const rim = 0xff271312, empty = 0xff533936, heart = 0xff6576ff
  for (let y = p.y - 32; y < p.y - 12; y++) {
    for (let x = Math.max(3, p.x - 16); x <= Math.min(505, p.x + 16); x++) {
      const i = y * 512 + x
      if (a[i] !== empty || a[i - 1] !== 0xff47bcff) continue
      if (a[i - 3] !== a[i - 1] || a[i - 1 + 512] !== a[i - 1] ||
          a[i + 512] !== empty || a[i + 2] !== empty || a[i - 512] !== rim || a[i + 1024] !== rim) continue
      const center = i - 7 * 512
      if (a[center - 3] === heart && a[center - 1] === heart && a[center] === heart) return true
    }
  }
}

// The warning travels up the cable in pairs of cream-tipped red links.
function risingHook(a, p) {
  const red = 0xff3753ff
  for (let y = 50; y <= 210; y += 10) {
    for (let x = Math.max(p.x - 22, 4); x <= Math.min(p.x + 22, 507); x++) {
      const i = y * 512 + x
      if (a[i] !== cream || a[i + 3 * 512] !== red || a[i - 2] !== cream || a[i + 2] !== cream) continue
      if (a[i + 10 * 512] === cream && a[i + 13 * 512] === red && a[i + 3 * 512 - 2] === dark &&
          a[i + 3 * 512 + 2] === dark) return x
    }
  }
}

// A matched pair of folded brass plates under the boot rises like
// the jet tread. Find the center crease and both cream shoulders.
function risingLip(a, w) {
  const gold = 0xff47bcff
  for (let y = w.y + 12; y <= w.y + 23; y++) for (let x = w.x - 2; x <= w.x + 3; x++) {
    const i = y * 512 + x
    if (a[i] !== cream || a[i - 512] !== dark || a[i + 2 * 512] !== gold) continue
    if (a[i + 5 * 512 - 10] === cream && a[i + 5 * 512 + 10] === cream &&
        a[i + 7 * 512 - 10] === gold && a[i + 7 * 512 + 10] === gold) return true
  }
}

// Each pilot has a separate spring. The first surviving pilot steers
// for the valve, and either can ride a jet or kick on a handoff.
function bellCrew() {
  const lifted = [-Infinity, -Infinity], kicked = [-Infinity, -Infinity]
  const dodged = new Set(), previousY = []
  let approach = -Infinity, jumped = -Infinity, lead = 0
  return {
    limit: 335,
    prepare: position,
    base: (t, id) => id === lead ? { fire: true } : { ...buttons(t, id), kick: false },
    see(a, pilots, t) {
      const pilot = pilots[0]
      if (!pilot) return
      lead = pilot.id
      const wheel = boots(a, 2, true)[0] ?? openShutters(a)
      const steps = []
      for (const p of pilots) {
        const last = previousY[p.id]
        previousY[p.id] = p.y
        // If the hook pins us between its cable and a wall, the only
        // way out is through the lane before the barb lifts.
        if (!dodged.has(p.id) && (p.x < 32 || p.x > 480) && risingHook(a, p)) {
          dodged.add(p.id)
          steps.push({ id: p.id, name: 'hook', input: { move: p.x < 256 ? 1 : -1, fire: false }, frames: 16 })
        }
        if (t - lifted[p.id] < 45) continue
        // Ride a fast plume into the rising jaw, or recover from
        // well below it. Judge ascent from consecutive 20 Hz samples.
        const rising = last - p.y > 4
        const surface = shortOfAir(a, p)
        const below = wheel && !wheel.ready && !wheel.lifted && Math.abs(wheel.x - p.x) <= 106 &&
          p.y >= wheel.y && (rising || p.y - wheel.y >= 60)
        if (surface || (below && risingLip(a, wheel))) {
          lifted[p.id] = t
          steps.push({ id: p.id, name: surface ? 'surface' : 'lift', input: { jump: true } },
            { id: p.id, name: 'recoil', input: { down: true, fire: true, hold: true }, frames: 15 })
        }
      }
      if (!wheel) return steps
      const dx = wheel.x - pilot.x
      if (Math.abs(dx) > 64 && t - approach >= 9) {
        approach = t
        steps.unshift({ id: lead, name: 'approach', input: { move: Math.sign(dx), fire: false }, frames: 12 })
      }
      // Both heights can leave a rider on the deck below kick range.
      const overhead = Math.abs(dx) < 116
      if (!wheel.ready && t - jumped > 42 && pilot.y > 237 && (overhead || spentJet(a, pilot))) {
        jumped = t
        steps.push({ id: lead, name: overhead ? 'valve' : 'spent jet', input: { jump: true } },
          { id: lead, name: 'hold', input: { hold: true }, frames: 22 })
      }
      if (wheel.ready || wheel.lifted) {
        const { id } = rider(a, pilots, wheel)
        if (t - kicked[id] >= 42) {
          kicked[id] = t
          steps.push({ id, name: 'drain', input: { kick: true } })
        }
      }
      return steps
    },
    outcome(g) {
      if (g.show?.tide?.drain != null) return 'hit'
    },
  }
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
  if (job === 'kraken') return bellCrew()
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
