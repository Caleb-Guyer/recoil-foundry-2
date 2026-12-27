const W = 512, gold = 0xff47bcff, mint = 0xffcdf449, cream = 0xffd4f5ff
const dark = 0xff2c1317, red = 0xff3753ff, rust = 0xff5342aa

function openHive(pixels) {
  // Pair of cream eyes in a dark opening, with wax above and below.
  for (let i = W * 42; i < W * 225; i++) {
    if (pixels[i] !== dark || pixels[i - 4] !== cream || pixels[i + 4] !== cream) continue
    if (pixels[i - 2 * W - 4] === cream && pixels[i + 2 * W + 4] === cream &&
        pixels[i - 9 * W] === rust && pixels[i + 11 * W] === rust) return true
  }
}

function star(pixels, color) {
  // Bright shoulder stripe above a matching pair of split points.
  for (let i = W * 35; i < W * 246; i++) {
    if (pixels[i] !== cream || pixels[i - 12] !== cream || pixels[i + 12] !== cream) continue
    if (pixels[i - 13] === dark && pixels[i + 13] === dark &&
        pixels[i + 5 * W - 4] === color && pixels[i + 5 * W + 4] === color &&
        pixels[i + 12 * W - 7] === color && pixels[i + 12 * W + 7] === color &&
        pixels[i + 12 * W] === dark) return { x: i % W, y: Math.floor(i / W) + 3 }
  }
}

function seam(pixels) {
  // The seam is already mint when the new turn finds us at the wall.
  for (const x of [12, 499]) for (let i = W * 40 + x; i < W * 249; i += W) {
    const col = pixels[i]
    if ((col === gold || col === mint) && pixels[i - 4] === col &&
        pixels[i - 10] === col && pixels[i + 10] === col &&
        pixels[i - W * 10] === col && pixels[i + W * 10] === col) return x
  }
}

function lift(pixels, x) {
  for (let y = 195; y <= 224; y++) {
    for (let i = y * W + Math.max(7, x - 15); i <= y * W + Math.min(504, x + 15); i++) {
      if (pixels[i] === cream && pixels[i + 5 * W - 5] === cream &&
          pixels[i + 5 * W + 5] === cream && pixels[i + 5 * W] === dark &&
          pixels[i - 2 * W] === dark) return true
    }
  }
}

function closing(pixels, x, wall) {
  // In the absence of a lift, jump when the moving red edge closes to
  // two drill lengths. Ignore the line while the cab is parked.
  const lane = pixels.subarray(251 * W, 252 * W)
  const edge = wall < 256 ? lane.lastIndexOf(red) : lane.indexOf(red)
  // A red spark can occupy this row during impact shake. Require
  // a solid strip extending from the edge toward the wall.
  if (edge <= 115 || edge >= 397 || Math.abs(edge - x) > 220) return false
  const dir = wall < 256 ? -1 : 1
  for (let i = 1; i < 14; i++) if (lane[edge + i * dir] !== red) return false
  return true
}

export function scenario(job, seats) {
  const responded = new Set()
  const stars = new Map()
  let wall
  return {
    limit: job === 'digger' ? 300 : 260,
    prepare(g) {
      // Alternate sides. Start the drill out of lure range, with both pilots
      // on the floor. Start the star chase outside both stars.
      if (job === 'queen') return
      for (const p of g.players) {
        const x = job === 'digger' ? (p.id ? 262 : 192) + g.seed % 41 : (p.id ? 420 : 92)
        p.x = g.seed & 1 ? W - x : x
      }
    },
    get done() { return job !== 'oracle' && responded.size === seats },
    see(pixels, pilots, t) {
      const orders = []
      if (job === 'queen') {
        if (!openHive(pixels)) return []
        for (const { id } of pilots) {
          responded.add(id)
          orders.push({ id, name: 'open hive', input: { fire: true }, frames: 200 })
        }
      } else if (job === 'oracle') {
        for (const { id, x, y } of pilots) {
          const target = star(pixels, id ? gold : mint)
          if (!target) continue
          const aim = Math.sign(target.x - x)
          const key = [target.x, target.y, aim].join(':')
          // A pilot can sail past a low star without touching it. Keep
          // steering from the latest sighting until it becomes a visor.
          const last = stars.get(id)
          if (last?.key === key && t < last.until) continue
          const travel = Math.ceil(Math.abs(target.x - x) / 3)
          stars.set(id, { key, until: t + Math.max(12, travel - 5) })
          const high = target.y < y - 32
          orders.push({ id, name: 'cross star', input: { move: aim, drop: target.y > y + 32 }, frames: travel + 19 })
          if (high && last?.key !== key) {
            const offset = Math.max(0, travel - 20)
            orders.push({ id, name: 'high star', input: { jump: true }, offset },
              { id, name: 'hold', input: { hold: true }, frames: 34, offset })
          }
        }
      } else if (wall == null) {
        wall = seam(pixels)
        if (wall == null) return []
        for (const { id, x } of pilots) {
          // Stop short of the jaws. A prior pass can leave the pilot
          // already standing on the lit side or across the entire deck.
          const distance = Math.abs(wall - x)
          const frames = distance < 170 ? Math.ceil((distance - 55) / 3) :
            distance > 300 ? Math.ceil((distance - 104) / 3) : 42
          if (frames > 0) orders.push({ id, name: 'lure', input: { move: Math.sign(wall - x) }, frames })
        }
      } else {
        for (const { id, x } of pilots) {
          if (responded.has(id)) continue
          const rise = lift(pixels, x)
          if (!rise && !closing(pixels, x, wall)) continue
          responded.add(id)
          orders.push({ id, name: rise ? 'lift' : 'approaching cab', input: { jump: true } },
            { id, name: 'hold', input: { hold: true }, frames: 42 })
        }
      }
      return orders
    },
    outcome(g) {
      const s = g.show
      if (!s || s.index > 0) return 'miss'
      if (s.hive) {
        if (s.hive.launched) return 'miss'
        if (s.hive.broken === s.hive.nests.length && g.players.every(p => p.shots)) return 'hit'
      } else if (s.sky) {
        if (s.sky.tracks.some(q => q.hit || q.out)) return 'miss'
        if (s.sky.tracks.every(q => q.caught)) return 'hit'
      } else if (s.bore) {
        if (s.bore.hits || (s.bore.locked && !s.bore.baited)) return 'miss'
        if (s.bore.crash && g.players.every(p => p.jumps)) return 'hit'
      }
    },
  }
}
