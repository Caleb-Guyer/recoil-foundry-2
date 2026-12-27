import { rect as r, line as l, disk, ring, mint, cream, gold, red, dark, clamp, R } from './ink.js'
import { kickCorners, kickStamp, risingRail, seat } from './combat-ui.js'
import { mineArt, tideArt, novaArt, chordArt, plungeArt, diveY } from './reprisals.js'
const { abs, min, max, sin, cos, PI, round } = Math
const steel = '#7768a1',
  blue = '#54bdfe',
  ice = '#c8faff',
  rust = '#aa4253',
  amber = '#ed7a30',
  pink = '#ff75a4',
  purple = '#a765ef'
const waves = (x, t) => R(1.5 * sin(x * 0.09 + t * 3) + sin(x * 0.16 - t * 7))
function ray(c, q, angle, long = 475, col = gold, stride = 12, offset = 0, gleam = -Infinity) {
  const dx = cos(angle),
    dy = sin(angle)
  for (let i = 8 + offset; i < long; i += stride) {
    const x = q.x + i * dx,
      y = q.y + i * dy
    if (x < 2 || x > 510 || y < 34 || y > 241) break
    r(c, x - 2, y - 2, 5, 5, dark)
    r(c, x - 1, y - 1, 3, 3, abs(i - gleam) < stride ? cream : col)
  }
}
function dart(c, x, y, d, col) {
  // Lay down both edges before the fill so adjacent steps don't ink
  // over the arrowhead, especially on a dark cavern backdrop.
  for (const side of [-1, 1]) l(c, x - 2, y + side * 5 - 2, x + d * 5 - 2, y - 2, dark, 5)
  for (const side of [-1, 1]) l(c, x - 1, y + side * 5 - 1, x + d * 5 - 1, y - 1, col, 3)
}
function glint(c, x, y, k, col) {
  r(c, x - 1, y - k, 3, 2 * k + 1, col)
  r(c, x - k, y - 1, 2 * k + 1, 3, col)
  r(c, x - 2, y - 2, 5, 5, cream)
}
function gem(c, x, y, col) {
  for (let j = -6; j <= 6; j++) {
    const w = 6 - abs(j)
    r(c, x - w - 2, y + j, 2 * w + 5, 1, dark)
    r(c, x - w, y + j, w + 1, 1, col)
    r(c, x + 1, y + j, w, 1, j < 0 ? cream : steel)
  }
}

// The jaws close around the uppermost block while the drill is in
// range. A missed lock leaves the wall dark for the rest of the pass.
function seam(c, b, x, y, t) {
  const d = b.dir,
    col = b.baited ? mint : gold
  if (!b.baited) {
    for (let j = 0; j < 3; j++)
      dart(c, x - d * (32 + j * 12 - R(5 * sin(t * 8))), y, d, col)
  } else {
    for (const side of [-1, 1]) {
      const h = min(240, y + side * (b.locked ? 21 : 25 + R(3 * sin(t * 8))))
      r(c, x - 12, h - 3, 25, 7, dark)
      r(c, x - 12, h - 1, 25, 3, col)
      r(c, x - d * 13 - 2, min(h, h - side * 9), 5, 10, dark)
      r(c, x - d * 13 - 1, min(h, h - side * 8), 3, 9, cream)
      // The glowing fracture stays on the layer that will fly away.
      l(c, x, y, x + side * 5, y + side * 10, dark, 4)
      l(c, x + side * 5, y + side * 10, x - side * 2, y + side * 18, dark, 4)
      l(c, x + 1, y, x + 1 + side * 5, y + side * 10, col, 2)
      l(c, x + 1 + side * 5, y + side * 10, x + 1 - side * 2, y + side * 18, col, 2)
    }
  }
  disk(c, x, y, 12, dark)
  ring(c, x, y, 10, col, 2)
  gem(c, x, y, b.locked ? cream : col)
}

function heave(c, x, y, col) {
  for (const side of [-1, 1]) l(c, x - 2, y - 2, x + 6 * side - 2, y + 4, dark, 5)
  for (const side of [-1, 1]) l(c, x - 1, y - 1, x + 6 * side - 1, y + 5, col, 3)
}

export function quarry(c, g, s, e) {
  const b = s.bore,
    t = s.age
  for (const d of [-1, 1]) {
    const layers = s.piers[+(d > 0)]
    const x = d < 0 ? 0 : 487
    const cap = 244 - 44 * layers
    r(c, x, cap, 25, 244 - cap, dark)
    for (let j = 0; j < layers; j++) {
      const y = 202 - j * 44
      r(c, x + 2, y, 21, 40, '#703745')
      for (let k = 0; k < 4; k++) {
        r(c, x + 4, y + 2 + k * 9, 17, 7, k % 2 ? '#c26e49' : '#ad5848')
        r(c, x + 5, y + 2 + k * 9, 10, 2, '#e99360')
      }
      r(c, x + 2, y + 2, 3, 36, steel)
      r(c, x + 20, y + 2, 3, 36, steel)
      r(c, x, y, 25, 3, cream)
      for (const h of [5, 17]) r(c, x + h, y + 35, 3, 3, gold)
      gem(c, x + 12, y + 18, steel)
    }
  }
  if (b.plume && !b.fired) {
    for (const n of s.hot || b.plume.wide ? [-0.45, -0.23, 0, 0.23, 0.45] : [-0.28, 0, 0.28])
      ray(c, b.plume, b.plume.theta + n, 355)
    glint(c, b.plume.x, b.plume.y, 9, red)
  }
  if (!b.stopped) {
    const y = 226,
      d = b.dir
    // Charge tests a 46px radius about a point 26px ahead of the cab.
    // Keep the remaining sweep lit only in front of the passing drill.
    const a = (b.go ? e.x : b.from) + d * 26,
      end = b.end + d * 26
    const lo = max(0, min(a, end) - 46),
      hi = min(512, max(a, end) + 46)
    const frozen = t < b.thaw
    const tone = frozen ? blue : b.locked ? red : gold
    r(c, lo, 173, hi - lo, 71, frozen ? '#54bdfe45' : b.locked ? '#f8424b52' : '#eba63426')
    r(c, lo, 241, hi - lo, 3, tone)
    const shift = frozen ? 0 : R(t * (b.locked ? 95 : 54)) % 25
    // Once committed, a ripple lifts the existing lane chevrons ahead
    // of the drill's leading edge. Include the remaining wind-up so the
    // crest sweeps past near and far pilots in turn, even after a thaw.
    const crest = b.locked && !frozen ? b.from + d * (72 + b.speed * (t - b.launch + 0.74)) : null
    for (let i = 9 + shift; i < hi - lo - 9; i += 25) {
      const x = d > 0 ? lo + i : hi - i
      if (x > 35 && x < 477) {
        const ahead = crest == null ? Infinity : d * (x - crest)
        if (ahead > 40) dart(c, x, y, d, frozen ? ice : b.locked ? cream : gold)
        else if (ahead < -40) {
          r(c, x - 3, y - 3, 7, 7, dark)
          r(c, x - 2, y - 2, 5, 5, red)
        }
      }
      r(c, x - 5, 172, 11, 3, dark)
      r(c, x - 4, 173, 9, 1, b.locked && !frozen ? cream : tone)
    }
    const layers = s.piers[b.side]
    if (layers && (!b.locked || b.baited)) {
      const edge = d > 0 ? 482 : 29,
        cap = 244 - 44 * layers
      r(c, edge - 2, cap, 5, 244 - cap, dark)
      r(c, edge - 1, cap + 1, 3, 242 - cap, b.baited ? mint : gold)
      seam(c, b, d > 0 ? 499 : 12, cap + 20, t)
    }
    const stop = clamp(d > 0 ? hi : lo, 3, 508)
    if (!b.baited) {
      r(c, stop - 2, 172, 5, 72, dark)
      r(c, stop - 1, 173, 3, 70, tone)
    }
    if (frozen) {
      for (let j = 0; j < 5; j++) {
        const x = a + d * (j * 6 + 3)
        const top = 180 + j * 3
        const height = 10 + (j % 2) * 6
        for (let k = 0; k < height; k++) {
          const w = R(3 * (1 - k / height))
          r(c, x - w - 1, top + k, 3 + w * 2, 1, dark)
          r(c, x - w, top + k, 1 + w * 2, 1, k < 3 ? ice : blue)
        }
      }
      glint(c, a + 15 * d, 187, R(5 + 2 * sin(21 * t)), ice)
    } else if (b.locked && !b.baited) glint(c, stop, 178, 7, red)
    if (crest != null) {
      // The wall occupies the last 25 pixels, but a pilot can stand
      // eight pixels from the edge. Carry the peak over the locked
      // jaws. Leave the shoulders on the track and the diamond intact.
      const lift = g.players.length > 1 ? 12 : 0
      for (const side of [-1, 1]) {
        const x = crest + side * 22
        if (x > lo + 10 && x < hi - 10 && x > 32 && x < 480)
          heave(c, x, 216 - lift, gold)
      }
      // Hold the last few pixels on the inside lip. At the outer
      // edge, a falling pilot can mask the full width of the peak.
      const atWall = b.baited && d * (crest - b.from) > 0
      if (atWall ? crest > -9 && crest < 521 : crest >= lo && crest <= hi) {
        const edge = clamp((40 - min(crest, 512 - crest)) / 16, 0, 1)
        heave(c, clamp(crest, 22, 490), 205 - max(lift, R(7 * edge)), cream)
      }
    }
  } else {
    const since = t - b.impact
    plungeArt(c, s)
    if (b.crash && since < 0.65) {
      // Start at the seam just removed, even on the final layer.
      const u = since / 0.65,
        origin = 220 - 44 * s.piers[b.side]
      for (let i = 0; i < 5; i++) {
        const x = mix(b.dir > 0 ? 499 : 12, b.crash.x + (i - 2) * 9, u)
        const y = mix(origin, b.crash.y, u) - (48 + i * 5) * sin(PI * u)
        r(c, x - 5, y - 5, 12, 11, dark)
        r(c, x - 3, y - 4, 8, 8, steel)
        r(c, x - 3, y - 4, 8, 2, gold)
      }
    }
    if (b.baited && (s.index > 0 || !s.early) && since < 1.27) {
      const x = b.dir > 0 ? 471 : 41
      for (let j = 0; j < 3; j++)
        dart(c, x - b.dir * (j * 11 + R(since * 24)), 219, -b.dir, since < 0.9 ? gold : red)
    }
    if (b.crack != null)
      for (let j = 0; j < 7; j++) {
        const x = b.crack + b.dir * j * 9,
          h = 30 - j * 4
        for (let i = 0; i < h; i += 2) {
          const w = R((i / h) * 6) + 1
          r(c, x - w - 1, 244 - h + i, w * 2 + 2, 2, dark)
          r(c, x - w, 244 - h + i, w * 2, 2, j === 0 ? cream : i < h * 0.5 ? gold : red)
        }
      }
    for (const k of b.stones)
      if (!k.done) {
        r(c, k.x - 31, 238, 62, 6, dark)
        r(c, k.x - 30, 240, 60, 3, red)
        for (let y = k.y + 16; y < 232; y += 11) r(c, k.x - 1, y, 2, 5, gold)
        disk(c, k.x, k.y, 13, dark)
        disk(c, k.x, k.y, 11, rust)
        gem(c, k.x, k.y, gold)
      }
  }
  mineArt(c, s)
}

// A hit on either rider freezes the whole arena. During a close
// approach, check whether a round will catch the partner first.
function partnerImpact(g, s, p) {
  const q = g.players[1 - p.id]
  if (!q?.hp || g.timeLock || q.inv >= 0.25 || q.dash >= 0.25) return false
  for (const b of g.enemy) {
    if (b.remove || (b.reply && s.lost?.[q.id])) continue
    const dx = b.x - q.x, dy = b.y - q.y
    const vx = b.vx - q.vx, vy = b.vy - q.vy
    const speed2 = vx * vx + vy * vy
    if (!speed2) continue
    const t = -(dx * vx + dy * vy) / speed2
    if (t <= 0 || t > 0.25 || q.inv >= t || q.dash >= t) continue
    if ((dx + vx * t) ** 2 + (dy + vy * t) ** 2 < (b.r + 7) ** 2) return true
  }
  return false
}

// The heel can start to lift before the rider reaches the valve. Trace a
// third of a second of coasting, including decks and the next jet. This
// forecast never fires a kick. Only the live proximity test lights mint.
function crossing(g, s, p) {
  if (!p.hp || p.kickHeld || !p.springs || p.dashCD > 1 / 3) return false
  const v = s.tide, base = v.surge || v
  // A gunner dropping under the boot can catch the release itself.
  // Check that landing before projecting the later swing.
  const braced = p.fireHeld && !v.open && p.vy >= 0 && p.y >= v.y &&
    (p.x - v.x) ** 2 + (p.y - v.y) ** 2 < 56 ** 2
  const release = v.surge?.at ?? v.rise + 1.13
  const gravity = (400 / 60) * (g.m.cloud ? 0.81 : 1) * (g.mod === 'light' ? 0.73 : 1)
  let { x, y, vx, vy, ground } = p
  // The launch is still visible while the rider rises out of the nozzle.
  // Carry its forecast through ignition instead of dropping the white heel.
  const rising = v.open && p.vy < 0 && p.y > v.y && v.jets.some(j =>
    j.cd > 0.72 - 0.25 && abs(j.x - base.x) <= 58 && abs(p.x - j.x) < 24)
  let spent
  for (let i = 1; i <= 20; i++) {
    const dt = i / 60, at = s.age + dt
    if (at >= v.time - 0.85) break
    // Carry a running stride across the lip. A braced rider's recoil
    // slows on contact with the shelf, even at full running speed.
    if (ground && (braced || abs(vx) < 130)) vx *= g.mod === 'frost' ? 0.957 : 0.72
    vx *= 0.992
    vy = vy * 0.992 + gravity
    x = clamp(x + vx / 60, g.left, g.right)
    const old = y
    y += vy / 60
    if (y < g.ceiling) {
      y = g.ceiling
      vy = 0
    }
    let floor = 234
    if (vy >= 0 && !(p.drop > dt)) for (const tile of g.tiles) {
      if (x > tile.x - 4 && x < tile.x + tile.w + 4 && old + 10 <= tile.y + 0.02 && y + 10 >= tile.y)
        floor = min(floor, tile.y - 10)
    }
    ground = y >= floor
    if (ground) {
      y = floor
      vy = 0
    }
    if (v.pressure && y >= v.water - 7) for (const j of v.jets) {
      if (spent === j || j.cd > dt || abs(x - j.x) >= 24) continue
      spent = j
      vy = -292
      ground = false
      break
    }
    if (y > v.water + 6) vy = min(vy, 125)
    // A net falling across the approach can knock the rider off course.
    // It hits below its teeth until the leading edge passes the deck.
    if (v.net && p.inv <= dt && p.dash <= dt) for (const k of v.net) {
      const fall = at - k.at - 0.88
      if (k.hit || fall <= 0 || abs(x - k.x) >= 27) continue
      const teeth = 42 + fall * 420
      if (teeth - 420 / 60 <= 240 && y < teeth) return false
    }
    // Do not start a windup through an incoming harpoon. The live
    // shutters still light instantly if the rider dodges or parries it.
    if (p.inv <= dt && p.dash <= dt && !g.timeLock) for (const b of g.enemy) {
      if (b.remove || (b.reply && s.lost?.[p.id])) continue
      const dx = x - b.x - b.vx * dt, dy = y - b.y - b.vy * dt
      if (dx * dx + dy * dy < (b.r + 7) ** 2) return false
    }
    // The usual quarter-second approach loses four ticks if the partner
    // is hit. This extra check can defer a windup, never start one.
    const checkPause = i === 15 - 4 && v.open && s.team && !rising
    if (at <= release || p.dashCD > dt || (i < 15 && !braced && !rising && !checkPause)) continue
    const stroke = sin((at - release) * s.scale * 3)
    const dx = x - (base.x + v.side * 58 * stroke), dy = y - (base.y - 21 * stroke)
    const distance = dx * dx + dy * dy
    // A jet under the swing can bring the rider into reach from below.
    // Follow the launch to contact instead of stopping at its first frame.
    const lift = rising || (spent && v.open && abs(spent.x - base.x) <= 58)
    if (checkPause) {
      if (!lift && distance > 72 * 72 && partnerImpact(g, s, p)) return false
      continue
    }
    if (i === 15 && !lift && distance > 72 * 72) return false
    const margin = lift ? 72 : p.fireHeld && p.ready <= dt ? 56 : 66
    if (distance < margin * margin) return true
  }
  return false
}

// The bottom of the valve is a sprung jaw. It bows up like the jet
// tread on the way into the first lift and each return. The bright rim
// takes the place of the existing amber trim, below the boot.
function springLip(c, x, y, age) {
  const rise = clamp(age / 0.32, 0, 1)
  const lift = R(8 * (1 - rise) ** 2)
  for (let i = -12; i <= 12; i++) {
    const h = y + 13 + lift + R(abs(i) / 2)
    r(c, x + i, y + 13, 1, h - y - 7, dark)
    r(c, x + i, h, 1, 4, gold)
    r(c, x + i, h, 1, 2, cream)
  }
}

// Feed the last links through the moving cleat. Its brass end travels
// along the bell's actual stroke, so it turns back before the valve does.
// The chain keeps the same number of links, even on a double reversal.
function valve(c, g, s, e, ready, near) {
  const v = s.tide, t = s.age, swings = s.index > 0
  const x = R(v.x), y = R(v.y)
  const drained = v.drain != null
  const pull = drained ? clamp((t - v.drain) / 0.42, 0, 1) : 0
  if (pull === 1) return
  const openAt = v.rise + 1.13
  // Judge the overhang at the anchor. The moving housing crosses the
  // edge repeatedly, but the shutters must never close mid-stroke.
  const swing = v.surge || v
  const edge = swings && g.tiles.find(tile => {
    const inset = min(swing.x - tile.x, tile.x + tile.w - swing.x)
    return abs(tile.y - swing.y) < 12 && abs(inset) < 24
  })
  const overhang = edge && swing.x >= edge.x && swing.x <= edge.x + edge.w
  // Both halves of the housing can obscure the end of a shared ledge.
  // Let the hooks pass there. In open water a cable through the middle
  // of the boot needs the opposite timing so the rider can jump clear.
  const crowded = edge && s.team && g.players.every(p => p.hp || (s.hits & (1 << p.id)))
  const pinned = v.hooks?.length === 2 && v.hooks.some(k => abs(k.x - swing.x) < 12)
  let reveal = swings ? v.rise * 0.4 : openAt - 1
  if (crowded) reveal = v.rise * 0.8
  else if (swings && pinned) reveal = v.rise * 0.25
  const primed = !drained && t >= reveal && t < v.time - 0.85
  const beat = ((t - openAt + 10) * 1.6) % 1
  const strike = clamp(min((beat - 0.12) * 8, (0.51 - beat) * 5), 0, 1)
  const flash = 1 - clamp((beat - 0.24) * 1.45, 0, 1)
  const remaining = v.time - 0.85 - t
  const lead = 1 / 3
  const ahead = t + min(lead, remaining) - (v.surge?.at ?? openAt)
  const stroke = swings && primed ? sin(max(0, ahead) * s.scale * 3) : 0
  const tipX = swings && primed ? swing.x + v.side * 58 * stroke : x
  const tipY = swings && primed ? swing.y - 21 * stroke : y
  const reach = abs(tipX - x)
  const links = 20 - R(reach / 9)
  for (let j = 0; j <= links; j++) {
    const u = j / links
    if (u > 1 - pull) break
    const xx = e.x + (tipX - e.x) * u
    const yy = e.y + (tipY - e.y) * u + (50 - 42 * pull) * sin(u * PI)
    const lit = drained || (ready && beat > 0.24 && abs(u - flash) < 0.09)
    disk(c, xx, yy, 5, dark)
    disk(c, xx, yy, 3, lit ? mint : j % 2 ? blue : steel)
  }
  if (drained) {
    // The latch flies back up its chain as the water falls away.
    const xx = e.x + (x - e.x) * (1 - pull)
    const yy = e.y + (y - e.y) * (1 - pull) + (50 - 42 * pull) * sin(pull * PI)
    disk(c, xx, yy, 10, dark)
    ring(c, xx, yy, 8, mint, 2)
    glint(c, xx, yy, 4, ice)
    return
  }
  for (let j = links + 1; j < 20; j++) {
    const u = (j - links) / (20 - links)
    const xx = tipX + (x - tipX) * u, yy = tipY + (y - tipY) * u
    disk(c, xx, yy, 5, dark)
    disk(c, xx, yy, 3, steel)
  }
  if (links < 20) {
    // A square brass collar with a hollow pin, distinct from the
    // round, bright-centered shots crossing the chain.
    r(c, tipX - 7, tipY - 7, 15, 15, dark)
    r(c, tipX - 5, tipY - 5, 11, 11, gold)
    r(c, tipX - 5, tipY - 5, 11, 2, cream)
    r(c, tipX - 2, tipY - 2, 5, 5, dark)
  }
  // Bolted corners hold the housing still as the kick plate moves.
  for (let j = -19; j <= 19; j++) {
    const w = 24 - max(0, abs(j) - 11)
    r(c, x - w, y + j, 2 * w + 1, 1, dark)
    if (abs(j) < 17) r(c, x - w + 3, y + j, 2 * w - 5, 1, j < -12 ? cream : amber)
  }
  r(c, x - 20, y - 13, 41, 27, dark)
  // The lip catches the light on the pulling side of every swing.
  // The last reflection contracts into the housing before it shuts.
  if (swings && primed) {
    const travel = v.open ? R(13 * clamp((tipX - x) / 30, -1, 1)) :
      R((1 - 2 * clamp((openAt - t) / 0.92, 0, 1)) * 13) * v.side
    const width = R(16 * min(1, remaining / lead))
    r(c, x - 16, y - 16, 33, 3, amber)
    r(c, x - width, y - 16, 2 * width + 1, 3, gold)
    if (width > 3) r(c, x + clamp(travel, 3 - width, width - 3) - 3, y - 16, 7, 3, cream)
  }
  let cock = false
  let studs = ready && ready !== mint ? ready : cream
  if (primed || v.open) {
    cock = !swings && near && t >= openAt - 0.22 && t <= openAt
    if (swings && t > openAt - 0.25 && !ready && remaining > 0.25) {
      for (const p of g.players) {
        if (crossing(g, s, p)) {
          studs = !cock && g.players.length === 2 ? seat(p) : cream
          cock = true
        }
      }
    }
    const shove = ready ? R(6 * strike) : cock ? 0 : 3
    kickStamp(c, x - 3 + shove, y - (cock ? 2 : 0), t, ready, 2, cock ? cream : gold)
    if (ready && strike > 0.82) for (const side of [-1, 1])
      l(c, x + 17, y + 3 + side * 3, x + 21, y + 3 + side * 7, cream, 2)
  }
  const spread = v.open ? 1 : primed ? clamp((t - reveal) / 0.18, 0, 1) : 0
  for (const side of [-1, 1]) {
    const edge = x + side * (1 + R(17 * spread))
    const w = max(1, 20 - abs(edge - x))
    r(c, side < 0 ? edge - w + 1 : edge, y - 11, w, 23, rust)
    r(c, edge - 1, y - 11, 3, 23, ready ? mint : cock ? cream : gold)
    for (const dy of [-8, 8]) disk(c, x + side * 22, y + dy, 2, studs)
  }
  const cycle = PI / (3 * s.scale)
  // Let both harpoon fans establish their aim before the jaw lifts.
  // Spray is latched for this tide, even if a rider falls or revives.
  const paired = v.spray?.length === 2
  // On repeat solo swings, an unobstructed jet carries the rider past
  // the boot early. Start the upstroke with the spray windup. Keep the
  // later beat if the rider has to rise through a submerged platform.
  let start = openAt - 0.85
  if (paired) start = openAt - 0.55
  else if (overhang) start = v.rise
  else if (!s.team && s.index > 1) {
    const jet = v.jets[0]
    const submerged = g.tiles.some(tile =>
      tile.y >= v.top && jet.x >= tile.x && jet.x <= tile.x + tile.w)
    if (!submerged) start = v.rise - 0.18
  }
  const age = t - start
  // On the first moving bell a lone jet rider can crest before the
  // upstroke. Compress the same tread, then release it on the normal beat.
  const compress = !paired && s.index === 1 && t >= v.rise && age < 0
  if (swings && primed && !ready && !cock && remaining > 0.55) {
    if (compress) springLip(c, x, y, 0.32 * -age / (start - v.rise))
    else if (age >= 0 && age % cycle < 0.58) springLip(c, x, y, age % cycle)
  }
  if (!spread) {
    disk(c, x, y, 9, dark)
    gem(c, x, y, gold)
  }
  if (ready) kickCorners(c, x, y, 24, ready)
}

// The foam is attached to the waterline, not the camera. Bubbles trace
// each jet up from its nozzle and the wheel is tethered to the bell.
export function ocean(c, g, s, e, ready, near) {
  const v = s.tide,
    y = R(v.water),
    t = s.age
  if (y < 244) {
    r(c, 0, y + 3, 512, max(0, 241 - y), '#1056a08a')
    for (let x = 0; x < 512; x += 4) {
      const h = y + waves(x, t)
      r(c, x, h, 4, 4, blue)
      r(c, x, h, 4, 2, ice)
      if ((x >> 2) % 5 < 3) r(c, x, h + 5, 4, 2, '#349ede')
    }
    for (let j = 0; j < 37; j++) {
      const x = (j * 131 + R(7 * t)) % 510,
        h = y + 12 + ((j * 17 + R(-9 * t) + 4080) % max(2, 240 - y))
      if (h < 242) r(c, x, h, 3 + (j % 12), 1, '#9fefed59')
    }
  }
  for (const jet of v.jets) {
    const x = jet.x
    const active = v.pressure && jet.cd === 0 && v.drain == null
    if (active) {
      const bottom = min(241, y + 3)
      for (let j = 0; j < 3; j++) {
        const u = (t * 1.34 + j / 3) % 1,
          h = bottom - 44 * u
        for (const d of [-1, 1]) l(c, x - 1, h, x + d * 8 - 1, h + 6, dark, 4)
        for (const d of [-1, 1]) l(c, x, h, x + d * 8, h + 6, mint, 2)
      }
      for (let j = 0; j < 7; j++) {
        const h = 237 - ((t * 0.74 + j / 7) % 1) * (246 - bottom)
        ring(c, x + R(10 * sin(j * 42 + t * 3)), h, 2 + (j % 3), ice)
      }
    }
    // On a shared vent, let the next rider see pressure rebuilding
    // below the water. It only breaks the surface once the jet can lift.
    if (v.pressure && jet.cd > 0 && v.drain == null) {
      const fill = clamp(1 - jet.cd / 0.72, 0, 1)
      const high = min(211, y + 7)
      const tip = 215 - R((215 - high) * fill)
      for (let d = -6; d <= 6; d++) r(c, x + d - 1, tip + abs(d) - 1, 3, 5, dark)
      for (let d = -6; d <= 6; d++) r(c, x + d, tip + abs(d), 1, 3, gold)
    }
    r(c, x - 18, 233, 36, 11, dark)
    r(c, x - 16, 235, 32, 3, active ? mint : steel)
    for (let i = -2; i <= 2; i++) r(c, x + i * 6 - 2, 239, 4, 4, steel)
  }
  if (v.net)
    for (const k of v.net) {
      if (k.y > 240 || k.hit) continue
      for (let h = k.y + 12; h < 236; h += 12) r(c, k.x - 1, h, 3, 6, gold)
      r(c, k.x - 25, k.y - 5, 50, 10, dark)
      for (let dx = -20; dx <= 20; dx += 10)
        for (let i = 0; i <= 4; i++)
          r(c, k.x + dx - 4 + i, k.y + 3 + 2 * i, 9 - i * 2, 2, i > 2 ? cream : red)
      r(c, k.x - 23, k.y - 3, 46, 4, red)
    }
  if (v.hooks)
    for (const k of v.hooks) {
      if (k.y < 18) continue
      // The existing dashed cable pulls upward before the barb. Its
      // leading links stay visible even with a rider over the anchor.
      const wind = clamp((t - 1.46 / s.scale + 0.85) / 0.85, 0, 1)
      const head = 226 - 186 * wind
      for (let h = 40; h < k.y - 10; h += 10) {
        const hot = h >= head
        if (hot) r(c, k.x - 3, h - 1, 7, 7, dark)
        r(c, k.x - 1, h, 3, 5, hot ? red : gold)
        if (hot && h - head < 30) r(c, k.x - 2, h, 5, 2, cream)
      }
      r(c, k.x - 2, k.y, 5, 246 - k.y, dark)
      r(c, k.x, k.y, 2, 246 - k.y, steel)
      for (const d of [-1, 1]) {
        l(c, k.x - 2, k.y - 11, k.x + 14 * d - 2, k.y + 6, dark, 5)
        l(c, k.x, k.y - 11, k.x + 14 * d, k.y + 6, red, 2)
        r(c, k.x + 13 * d - 2, k.y, 5, 7, cream)
      }
    }
  if (v.spray && !v.fired && !v.drain) {
    // Trace both spreads from the bell. Light the existing dots at the
    // relative speeds of the bolts. Coincident paths share one trace.
    const travel = (t - v.rise + 0.18) * s.scale
    const paired = v.spray.length > 1
    if (s.hot || s.index)
      for (const q of v.spray)
        for (const d of [-1, 1])
          ray(c, q, q.theta + d * 0.36, 475, red, paired ? 16 : 12, 0, 228 * travel)
    for (const q of v.spray) {
      ray(c, q, q.theta, 475, gold, 12, 0, 278 * travel)
      glint(c, q.x, q.y, 7, red)
    }
  }
  tideArt(c, s, v)
  valve(c, g, s, e, ready, near)
}

// Each honey cell empties from the bottom. The same pair of eyes
// hatches into the stinger that flies down the dotted line.
function wasp(c, x, y, t, friendly) {
  const coat = friendly ? mint : gold
  const stripe = friendly ? steel : rust
  for (const d of [-1, 1]) {
    const wingX = x + d * 10,
      wingY = y - 8 + R(3 * cos(t * 54))
    disk(c, wingX, wingY, 6, dark)
    disk(c, wingX, wingY, 4, friendly ? mint : ice)
    if (friendly) r(c, wingX - 2, wingY - 2, 4, 2, cream)
    r(c, x + d * 9, y, 2, 5, coat)
  }
  disk(c, x, y, 11, dark)
  disk(c, x, y, 8, coat)
  r(c, x - 8, y, 16, 3, stripe)
  r(c, x - 6, y + 6, 12, 2, stripe)
  disk(c, x, y - 1, 8, dark)
  if (friendly) {
    // Joined visor and forked contrail keep it distinct without color.
    r(c, x - 6, y - 4, 12, 4, mint)
    r(c, x - 3, y - 4, 6, 2, cream)
    for (const d of [-1, 1]) {
      l(c, x + d * 3, y + 8, x + d * 6, y + 17, dark, 4)
      l(c, x + d * 3, y + 8, x + d * 6, y + 17, mint, 2)
    }
  } else for (const d of [-1, 1]) r(c, x + d * 4 - 1, y - 4, 3, 5, red)
}
function honeyCell(c, n, age, hatch) {
  const { x, y } = n
  const left = 1 - clamp(age / hatch, 0, 1)
  const urgent = left < 0.3
  const rim = n.flash ? cream : n.ready ? gold : amber
  for (let j = -19; j <= 19; j++) {
    const w = 16 - max(0, abs(j) - 9)
    r(c, x - w - 2, y + j, 2 * w + 5, 1, dark)
    if (abs(j) < 18)
      r(c, x - w, y + j, 2 * w + 1, 1, n.flash || abs(j) > 15 ? rim : amber)
  }
  for (let j = -12; j <= 12; j += 6) {
    const w = 15 - max(0, abs(j) - 6)
    r(c, x - w, y + j, w * 2, 4, rust)
    r(c, x - w, y + j - 2, w * 2, 2, rim)
    if (n.ready) r(c, x - w + 2, y + j - 2, 5, 2, cream)
  }
  // Broken wax records damage. The strip below measures time to hatch.
  if (n.hp * 3 <= n.max * 2) {
    l(c, x + 12, y - 14, x + 8, y - 10, dark, 2)
    l(c, x + 8, y - 10, x + 11, y - 7, dark, 2)
    l(c, x + 11, y - 7, x + 6, y - 2, dark, 2)
  }
  if (n.hp * 3 <= n.max) {
    l(c, x - 10, y + 16, x - 6, y + 12, dark, 2)
    l(c, x - 6, y + 12, x - 10, y + 8, dark, 2)
    l(c, x - 10, y + 8, x - 5, y + 3, dark, 2)
  }
  r(c, x - 15, y + 21, 30, 5, dark)
  r(c, x - 13, y + 22, max(1, R(26 * left)), 3, urgent ? red : gold)
  if (!n.ready) {
    r(c, x - 7, y - 2, 15, 3, dark)
    return
  }
  // The eyes open on the first hittable frame. A single blink turns
  // them into the red eyes of the wasp just before it emerges.
  disk(c, x, y - 1, 8, dark)
  const blink = urgent && left > 0.27
  for (const d of [-1, 1]) {
    r(c, x + d * 4 - 1, y - (blink ? 2 : 4), 3, blink ? 1 : 5, urgent ? red : cream)
    if (age < 0.84) {
      const dx = R(9 + 10 * (0.84 - age))
      for (let j = -3; j <= 3; j++) r(c, x + d * (dx + abs(j)) - 1, y + j - 1, 3, 1, cream)
    }
  }
}
export function colony(c, g, s, e) {
  const h = s.hive,
    t = s.age
  if (h.sting) {
    const q = h.sting,
      u = t - q.at
    if (q.spokes && (!q.sent || (!q.twist && s.index))) {
      // Both volleys have their own windup. Chase the existing dots
      // outward once, restarting on the offset spokes after release.
      const spin = u - q.lead - q.span
      const wind = q.sent ? (spin - 0.84) / 0.73 : spin / 0.84
      for (const angle of q.spokes)
        ray(
          c,
          { x: q.from + q.side * 412, y: 146 },
          angle + (q.sent ? q.side * (s.hot ? 0.12 : 0.145) : 0),
          184,
          q.sent ? red : gold,
          12, 0, 54 + wind * 124,
        )
    }
    for (const k of q.brood || []) {
      if (k.x < 0 || k.y < 28 || k.x > 512 || k.y > 244) continue
      if (t < k.at) {
        ray(c, k, k.angle, 456, red)
        ring(c, k.x, k.y, 15 + R(12 * (k.at - t)), red, 2)
      }
      for (const d of [-1, 1]) {
        const y = k.y - 10 + R(4 * cos(t * 44))
        disk(c, k.x + d * 12, y, 6, dark)
        disk(c, k.x + d * 12, y, 4, ice)
      }
      disk(c, k.x, k.y, 14, dark)
      disk(c, k.x, k.y, 11, red)
      r(c, k.x - 11, k.y, 23, 4, dark)
      for (const d of [-1, 1]) r(c, k.x + 4 * d - 1, k.y - 5, 3, 6, cream)
    }
    if (u < q.lead + q.span) {
      // Only a straight low pass has a jump cue. The crest travels with
      // the front of the dive, leaving the upper and banked paths alone.
      const lift = !q.high && !q.bank
      const crest = q.from + 412 * q.side * (u - q.lead + 0.87) / q.span
      for (let j = 0; j <= 34; j++) {
        const v = j / 34,
          x = q.from + 412 * q.side * v
        const y = diveY(q, v)
        if (v * q.span + q.lead < u) continue
        if (!lift || abs(x - crest) >= 30) {
          if (j % 4 === 1) dart(c, x, y, q.side, red)
          else {
            r(c, x - 2, y - 2, 5, 5, dark)
            r(c, x - 1, y - 1, 3, 3, gold)
          }
        }
        for (const d of [-1, 1]) {
          const edge = y + d * (q.high ? 48 : 45)
          if (edge > 245) continue
          r(c, x - 3, edge - 2, 7, 4, dark)
          r(c, x - 2, edge - 1, 5, 2, red)
        }
      }
      if (lift) risingRail(c, crest, 198)
    }
  }
  if (h.aim && !h.shot)
    for (const q of h.aim) {
      ray(c, q, q.theta)
      const spread = s.hot || !s.early ? 3 : s.index ? 2 : 1
      for (let i = 1; i <= spread; i++)
        for (const d of [-1, 1]) ray(c, q, q.theta + 0.37 * d * i, 205, red, 18, R(t * 36) % 18)
      glint(c, q.x, q.y, 7, red)
    }
  const ally = h.ally
  if (ally && !ally.stung) {
    wasp(c, ally.x, ally.y, t, true)
  }
  for (const n of h.nests) {
    const { x, y } = n
    if (n.gone || n.friendly || t < n.delay) continue
    if (!n.hp) {
      const u = clamp((t - n.popped) / 0.48, 0, 1)
      if (u < 1) glint(c, x + (e.x - x) * u, y + (e.y - y) * u - sin(u * PI) * 28, 5, mint)
      continue
    }
    if (n.hatched) {
      if (t < h.at + n.delay + 0.86) ray(c, n.aim, n.aim.angle, 418, red)
      wasp(c, x, y, t, false)
      continue
    }
    if (n.swing) {
      l(c, n.anchor, 30, x, y, dark, 3)
      l(c, n.anchor, 30, x, y, amber, 1)
    } else {
      r(c, x - 1, 30, 3, max(0, y - 36), dark)
      r(c, x, 30, 1, max(0, y - 36), amber)
    }
    honeyCell(c, n, t - n.delay, h.at)
  }
}

// The same visor marks the echo and the star waiting to catch it.
function visor(c, x, y, face, id) {
  r(c, x - 9, y - 6, 18, 13, dark)
  r(c, x - 6, y - 7, 12, 3, id ? gold : mint)
  r(c, x - 8, y - 4, 16, 4, purple)
  r(c, x + face * 3 - 6, y, 12, 4, pink)
  r(c, x + face * 5 - 2, y, 3, 3, cream)
}

// Half-spans of a five-point star, with a split between the lower tips.
const starRows = [0, 1, 1, 2, 2, 2, 3, 3, 4, 12, 11, 10, 9, 8, 7, 6, 6, 6, 7, 7, 7, 8, 8]
function traceStar(c, p, q, m, t, col) {
  const { x, y } = q
  if (q.tag != null) {
    // The jaws close on the exact recorded frame, even if the pilot
    // only clipped the star on their way past it.
    const left = clamp(1 - (m.frame - q.tag) / m.delay, 0, 1)
    disk(c, x, y, 15, dark)
    ring(c, x, y, 14, col, 2)
    visor(c, x, y, q.frames[q.tag].face, q.id)
    for (const d of [-1, 1]) {
      const edge = x + d * (11 + R(14 * left))
      r(c, edge - 2, y - 10, 5, 21, dark)
      r(c, edge - 1, y - 9, 3, 19, pink)
      for (const side of [-1, 1]) {
        const h = y + side * 9
        r(c, min(edge, edge - d * 6) - 2, h - 2, 11, 5, dark)
        r(c, min(edge, edge - d * 6) - 1, h - 1, 9, 3, cream)
      }
    }
    return
  }
  // Leave room for a partner approaching the other star head-on.
  const d = p.x < x ? 1 : -1
  const close = m.tracks.some((k) => {
    const gap = (x - k.x) * d
    return !k.out && !k.caught && abs(y - k.y) < 30 && gap > 0 && gap < 102
  })
  // Fold the approach arrows up underneath a high star or down
  // from the ledge. Don't point across empty air on the wrong level.
  const dy = y - p.y
  if (abs(dy) > 34) {
    const down = Math.sign(dy)
    for (let j = 0; j < (close ? 1 : 2); j++) {
      const h = y - down * (26 + j * 10 - R(t * 30) % 10)
      for (const w of [5, 3])
        for (const side of [-1, 1]) {
          const a = (w - 1) / 2
          l(c, x - a, h - a, x + side * 5 - a, h - down * 5 - a, w === 5 ? dark : j ? col : cream, w)
        }
    }
  } else if (close || x - 45 * d < 0 || x - 45 * d > 511)
    dart(c, x - d * (24 + R(2 * sin(t * 10))), y, d, col)
  else
    for (let j = 0; j < 2; j++)
      dart(c, x - d * (30 + 11 * j - R(t * 33) % 11), y, d, j ? col : cream)
  for (const pad of [2, 0])
    for (let j = 0; j < starRows.length; j++) {
      const w = starRows[j],
        split = max(0, 2 * (j - 18)),
        len = 1 + w - split + 2 * pad
      const color = pad ? dark : j <= 9 ? cream : col
      r(c, x - w - pad, y + j - 12 - pad, len, 1 + 2 * pad, !pad && j < 9 ? col : color)
      r(c, x + split - pad, y + j - 12 - pad, len, 1 + 2 * pad, color)
    }
  r(c, x - 3, y - 3, 3, 5, cream)
  r(c, x, y - 3, 3, 2, cream)
  for (const side of [-1, 1]) {
    const h = y + side * 13
    const w = d * (15 + R(2 * sin(t * 8)))
    r(c, x + w - 2, h - 2, 5, 5, dark)
    r(c, x + w - 1, h - 1, 3, 3, col)
  }
}

function shade(c, v, t, id) {
  const x = v.x,
    y = v.y
  const stride = v.ground ? (v.run ? R(sin(t * 19) * 3) : 0) : 3
  for (const d of [-1, 1]) {
    r(c, x + 4 * d - 2 + stride * d, y + 4, 6, 7, dark)
    r(c, x + 4 * d - 1 + stride * d, y + 7, 4, 2, purple)
  }
  r(c, x - 8, y - 4, 16, 11, dark)
  r(c, x - 6, y - 3, 12, 8, '#6f355e')
  const dx = cos(v.angle),
    dy = sin(v.angle)
  l(c, x - 1, y - 1, x + dx * 15 - 1, y + dy * 15 - 1, dark, 5)
  l(c, x, y, x + dx * 15, y + dy * 15, pink, 2)
  l(c, x - 5 * v.face, y, x - 18 * v.face, y + R(3 * sin(t * 19)) - 3, purple, 2)
  visor(c, x, y - 6, v.face, id)
}
export function constellation(c, g, s, e) {
  const m = s.sky,
    t = s.age
  if (m.rewind) {
    for (const q of m.rewind) {
      if (q.safe) {
        const u = clamp((m.frame - m.back) / 55, 0, 1)
        for (let j = 0; j < q.trail.length; j += 8) {
          const f = q.trail[j]
          const a = clamp(1.46 * u - (0.46 * j) / q.trail.length, 0, 1)
          glint(c, mix(f.x, e.x, a), mix(f.y, e.y, a) - 32 * sin(PI * a), 3, mint)
        }
        continue
      }
      if (!q.shade) continue
      const v = q.shade
      for (let j = max(0, q.at); j < q.trail.length; j += 7) {
        const u = q.trail[j]
        r(c, u.x - 2, u.y - 2, 5, 5, dark)
        r(c, u.x - 1, u.y - 1, 3, 3, j % 2 ? red : pink)
      }
      if (q.at < 0) ring(c, v.x, v.y, 18 + R(5 * sin(t * 12)), red, 2)
      shade(c, v, t, q.id)
    }
    return
  }
  for (const q of m.tracks) {
    if (q.out) continue
    const { x, y } = q
    const col = q.id ? gold : mint
    novaArt(c, m, q)
    chordArt(c, m, q)
    for (const k of [q.firstFlare, q.flare])
      if (k) {
        for (const theta of k.angles) ray(c, k, theta, s.sky.goal === 3 ? 100 : 256, red)
        // The rim must survive a low flare crossing the sunset or a
        // second pilot's recording. Hold its center on the shot origin.
        const radius = 9 + R((12 * (k.at - m.frame)) / m.delay)
        ring(c, k.x - 1, k.y - 1, radius, dark, 4)
        ring(c, k.x, k.y, radius, red, 2)
        glint(c, k.x, k.y, 8, pink)
      }
    if (q.caught) {
      const u = clamp((m.frame - q.tag - m.delay) / 28, 0, 1)
      if (u < 1) glint(c, mix(x, e.x, u), mix(y, e.y, u) - 45 * sin(PI * u), 6, col)
      continue
    }
    const j = max(0, (m.frame || 0) - m.delay)
    // A tagged echo disappears at the catch. Don't draw footsteps
    // ahead of it that the copy can never reach.
    const last = q.tag ?? q.frames.length - 1
    for (let i = j; i <= last; i += 5) {
      const f = q.frames[i]
      r(c, f.x - 2, f.y - 2, 5, 5, dark)
      r(c, f.x - 1, f.y - 1, 3, 3, i % 3 === 0 ? col : pink)
    }
    if (m.frame == null || m.frame < m.length || q.tag != null)
      traceStar(c, g.players[q.id], q, m, t, col)
    if (q.shade) shade(c, q.shade, t, q.id)
    else if (q.frames.length) {
      const v = q.frames[0]
      ring(c, v.x, v.y, 14 + R(9 * (1 - m.frame / m.delay)), pink)
    }
    if (q.spark) {
      if (q.spark.returnFire) {
        const { x, y, when } = q.spark
        const u = clamp(1 - (when - t) / 0.27, 0, 1)
        const dx = e.x - x, dy = e.y - y
        const tipX = x + dx * u, tipY = y + dy * u
        ray(c, { x: tipX, y: tipY }, Math.atan2(dy, dx), Math.hypot(dx, dy) * (1 - u), mint)
        for (let j = 3; j > 0; j--) {
          const v = max(0, u - j * 0.045)
          disk(c, x + dx * v, y + dy * v, 5 - j, j === 1 ? gold : amber)
        }
        disk(c, tipX, tipY, 8, dark)
        disk(c, tipX, tipY, 6, mint)
        glint(c, tipX, tipY, 4, cream)
      } else {
        ray(c, q.spark, q.spark.angle, 112, pink)
        glint(c, q.spark.x, q.spark.y, 5, red)
      }
    }
  }
}
const mix = (a, b, t) => a + (b - a) * t
