import { boots, nearest } from './reaction-pixels.mjs'

function stack(a) {
  const gold = 0xff47bcff, lemon = 0xff8febff, bronze = 0xff3170c5
  for (let i = 512 * 190; i < 512 * 252; i++)
    if (a[i] === gold && a[i + 3] === lemon && a[i + 6] === lemon && a[i + 9] === gold &&
        a[i - 1] === bronze && a[i + 13] !== gold && a[i + 15] === gold)
      return { x: i % 512 + 8, y: Math.floor(i / 512) }
}

function knot(a) {
  const red = 0xff3753ff, dark = 0xff2c1317, cream = 0xffd4f5ff, mint = 0xffcdf449
  for (let i = 512 * 41; i < 512 * 230; i++)
    if (a[i] === red && a[i - 3] === dark && a[i + 3] === dark && a[i - 5] === cream &&
        a[i + 5] === cream && a[i - 5 * 512] === cream && a[i + 5 * 512] === cream &&
        (a[i + 18] === mint || a[i - 18] === mint))
      return true
}

export function scenario(job, seats, { api, openSpecial }) {
  let sent = false
  return {
    limit: 224,
    prepare(g) {
      // Start at the special itself, with no existing shots, momentum or buffs.
      const e = g.foes.find(f => f.guardian)
      const side = g.seed % 2 ? -1 : 1
      const from = 74 + g.seed % 89
      e.x = 256 + 151 * side
      for (const p of g.players) {
        const x = p.id ? 512 - from : from
        p.x = side > 0 ? x : 512 - x
        p.y = 234
      }
      openSpecial(g, e, g.guardian, g.players, api, 0, 1)
    },
    get done() { return sent },
    see(a, pilots) {
      if (job === 'loom') {
        if (!knot(a)) return
        sent = true
        return pilots.map(({ id }) => ({ id, name: 'cut knot', input: { fire: true }, frames: 26 }))
      }
      if (job === 'mint') {
        const prize = stack(a)
        if (!prize) return
        const p = nearest(pilots, prize)
        sent = true
        return [{ id: p.id, name: 'steal', input: { move: Math.sign(prize.x - p.x) }, frames: 32 }]
      }
      const wave = boots(a, 1, true).find(b => b.ready || b.lifted)
      if (!wave) return
      const p = nearest(pilots, wave)
      sent = true
      return [{ id: p.id, name: 'ring back', input: { kick: true, move: Math.sign(wave.x - p.x) } }]
    },
    outcome(g) {
      const h = g.guardian
      if (h.struck || !h.phrase) return 'miss'
      if (h.phrase.returned) return 'hit'
      if (h.live && job !== 'bells') return 'miss'
    },
  }
}
