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

function spring(a) {
  for (let i = 512 * 44; i < 512 * 230; i++) {
    if (a[i] === mint && a[i + 54] === mint && a[i + 26] === mint &&
        a[i + 10] === mint && a[i - 1] === dark && a[i + 55] === dark) return i % 512 + 27
  }
}
// An upward ripple reaches the pilot before the saw. Without one, judge
// the distance by eye from the moving spring, as in the three-boss probe.
function lift(a, p) {
  for (let y = p.y - 38; y <= p.y - 22; y++) {
    for (let x = p.x - 12; x <= p.x + 12; x++) {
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
  let approach = -Infinity, jumped = false
  if (job === 'kraken') return {
    limit: 335,
    prepare: position,
    base: (t, id) => id ? { ...buttons(t, id), kick: false } : { fire: true },
    see(a, pilots, t) {
      const [wheel] = boots(a, 2, true)
      if (!wheel) return
      const steps = []
      const dx = wheel.x - pilots[0].x
      // Keep walking until the valve is about one reaction away. Check
      // again as the pilot gets pushed back or carried up by the water.
      if (Math.abs(dx) > 64 && t - approach >= 9) {
        approach = t
        steps.push({ id: 0, name: 'approach', input: { move: Math.sign(dx), fire: false }, frames: 12 })
      }
      if (!wheel.ready && !jumped && pilots[0].y > 237 && spentJet(a, pilots[0])) {
        jumped = true
        steps.push({ id: 0, name: 'spent jet', input: { jump: true } },
          { id: 0, name: 'hold', input: { hold: true }, frames: 22 })
      }
      if (wheel.ready || wheel.lifted) {
        const { id } = nearest(pilots, wheel)
        sent.add(id)
        steps.push({ id, name: 'drain', input: { kick: true } })
      }
      return steps
    },
    get done() { return sent.size > 0 },
    outcome(g) {
      const v = g.show?.tide
      if (v?.drain != null) return 'hit'
    },
  }
  return {
    limit: 250,
    prepare: position,
    base: () => ({ fire: job === 'marshal' }),
    see(a, pilots) {
      const list = []
      if (job === 'baron') {
        for (const boot of boots(a)) if (boot.ready) {
          const { id } = nearest(pilots, boot)
          if (!sent.has(id)) list.push({ id, name: 'return', input: { kick: true } })
        }
      } else if (job === 'twins') {
        const x = spring(a)
        for (const p of pilots) {
          if (sent.has(p.id)) continue
          if (!lift(a, p) && (x == null || Math.abs(p.x - x) > 260)) continue
          list.push({ id: p.id, name: 'spring', input: { jump: true } },
            { id: p.id, name: 'hold', input: { hold: true }, frames: 15 })
        }
      } else if (coin(a)) {
        for (const { id } of pilots) list.push({ id, name: 're-tap', input: { fire: false }, frames: 2 })
      }
      for (const e of list) sent.add(e.id)
      return list
    },
    get done() { return sent.size === seats },
    outcome(g) {
      const t = g.show?.trio
      if (!t) return
      if (t.won) return 'hit'
      if (t.turn || t.burnt || t.fired || t.touched) return 'miss'
    },
  }
}
