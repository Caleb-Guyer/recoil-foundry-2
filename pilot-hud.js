import { rect as r, text, clamp, R, cream, mint, gold, red } from './ink.js'
import { seat, fieldOffset, ink, fog } from './combat-ui.js'
import { hasShield, wideCover, inCover } from './showdown.js'
import { rescueState, reviveTime } from './pressure.js'
import { circuit } from './heart.js'
import { canKickPin } from './runaway.js'

const { abs, min, max } = Math
const coral = '#ff7665'

export function rescueCall(g) {
  if (g.spotter) return ''
  const helper = g.players.find((p) => p.hp)
  if (!helper) return ''
  if (!g.rescues) return 'STAND CLOSE'
  if (helper.hp < 2) return 'NEED 2 HP'
  return 'STOP FIRE  GIVE 1 HP'
}

// One hollow sight replaces the disabled rescue badge and body. Leave
// the middle open for the target, with the same one/two seat markings.
export function spotSight(c, s, x, y, room = 0, quiet = false) {
  const lit = s.signal > 0
  const col = seat(s)
  const other = s.linked && seat({ id: 1 - s.id })
  const enter = quiet || lit ? 0 : R(4 * max(0, 1 - (s.age ?? 1) / 0.35) ** 2)
  const d = room + (lit ? (s.route ? 10 : 12) - (s.flash > 0 ? 2 : 0) : 8 + enter)
  if (lit && s.route) {
    // Point inward at the chosen landing. Leave the center open and
    // stay inside the original sight's bounds, even at the screen edge.
    for (const i of [-1, 1]) {
      const a = x + i * (d - 2)
      for (let j = -4; j <= 4; j++) r(c, a + i * abs(j) - 2, y + j - 1, 5, 3, ink)
      for (let j = -4; j <= 4; j++)
        r(c, a + i * abs(j) - 1, y + j, 3, 1, !j || s.flash > 0 ? cream : col)
    }
    return
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const a = x + i * d, b = y + j * d
    const l = i < 0 ? a : a - 4, t = j < 0 ? b : b - 4
    const h = b - (j > 0 ? 1 : 0), v = a - (i > 0 ? 1 : 0)
    r(c, l - 1, h - 1, 7, 4, ink)
    r(c, v - 1, t - 1, 4, 7, ink)
    // Opposite corners pick up the shooter's color while both pilots
    // are using the same weapon. No second reticle or connecting line.
    const color = other && i === j ? other : col
    r(c, l, h, 5, 2, color)
    r(c, v, t, 2, 5, color)
    if (lit) r(c, v, b - j, 2, 1, cream)
  }
  for (let i = 0; i <= s.id; i++) {
    const u = x + i * 4 - 2 * s.id
    r(c, u - 2, y - d - 2, 5, 5, ink)
    r(c, u - 1, y - d - 1, 3, 3, lit ? cream : col)
  }
  if (s.flash > 0 && lit) {
    for (const i of [-1, 1]) {
      r(c, x + i * (d + 3) - 2, y - 1, 5, 3, ink)
      r(c, x + i * (d + 3) - 1, y, 3, 1, cream)
    }
  }
}

// Use the same 9x9 icon in the corner and at the fallen pilot. A
// hollow cross fills in at contact. A barred cross means the hold is
// blocked, even when both pilots are standing in the right spot.
export function rescueCross(c, g, fallen, x, y) {
  const state = rescueState(g, fallen, g.players[1 - fallen.id])
  const col = state === 'blocked' ? coral : mint
  r(c, x, y + 3, 9, 3, col)
  r(c, x + 3, y, 3, 9, col)
  if (state === 'far') {
    r(c, x + 1, y + 4, 7, 1, ink)
    r(c, x + 4, y + 1, 1, 7, ink)
  } else if (state === 'blocked') {
    r(c, x + 3, y + 2, 3, 1, ink)
    r(c, x + 3, y + 6, 3, 1, ink)
  }
  return col
}

// The in-memory pilot benchmarks use these decisions. The HUD never displays them.
export function finalOrder(g, p, e) {
  const s = g.finale
  if (!s || s.escaped || g.finish || !e) return ''
  if (s.backfire) {
    const h = e.backfire
    if (!h || h.cancelled || h.sealed) return ''
    if (h.split && h.age < h.lead) {
      const other = g.players[1 - p.id]
      if (!other?.hp) return ''
      // Give one direction to each pilot, with a fixed tie-break for a
      // perfectly stacked pair. Once the lead latches both cues go away.
      const axis = h.highLow ? 'y' : 'x'
      const first = p[axis] < other[axis] || (p[axis] === other[axis] && !p.id)
      if (h.highLow) return first ? (p.y <= 162 ? '' : 'JUMP') : p.y >= 186 ? '' : 'DROP'
      return first ? (p.x < 215 ? '' : 'GO LEFT') : p.x > 297 ? '' : 'GO RIGHT'
    }
    if (h.open && (h.first !== p.id || !g.players.some((q) => q !== p && q.hp))) {
      if (!p.springs) return 'EMPTY'
      // A green window still needs an actual target in kick range.
      if (p.target === e.uid && !p.kickHeld && p.dashCD < 0.075) return 'KICK'
    }
  } else if (s.heart && e.heart) {
    const h = e.heart
    const j = circuit(e, p)
    // Once one coil is out, staying in its band can never finish the
    // engine. Point to the live band only during its safe firing window.
    if (h.assisted && !h.cut && !h.live && h.age >= h.lead + 10) {
      const last = !h.hp[0] ? 1 : !h.hp[1] ? 0 : -1
      if (
        last >= 0 &&
        j !== last &&
        h.hp[last] &&
        h.ready[last] &&
        (!h.overdrive || h.unlatched[last] || h.hp[last] > h.max[last] / 2)
      ) {
        if (e.kind === 'ghost') return last ? 'GO RIGHT' : 'GO LEFT'
        return last ? 'DROP' : 'JUMP'
      }
    }
    if (j < 0) return ''
    if ((h.twin || h.vent === j) && h.age < h.lead + 10) return 'MOVE'
    const floor = h.overdrive && !h.unlatched[j] ? h.max[j] / 2 : 0
    if (h.ready[j] && h.hp[j] > floor && h.age >= h.lead + 10 && !h.live && !h.cut && !p.fireHeld)
      return 'FIRE'
  } else if (s.duel && e.duel?.wave?.coupler) {
    if (canKickPin(g, e, p)) return 'KICK'
  } else if (s.duel && e.prism) {
    const r = e.prism
    if (r.age >= r.strike) return ''
    if (r.age < r.flash && r.echoes?.length) {
      if (r.echoes.some((m) => Math.hypot(m.x - p.x, m.y - p.y) <= r.radius)) return 'MOVE'
      return ''
    }
    if (r.stars?.[p.id]) return 'CLEAR'
    if (r.clash >= 0) return 'SPLIT'
    if (r.gems?.some((m) => m.owners?.includes(p.id))) return 'CLEAR'
  } else if (s.phase === 3 && e.kind === 'boss' && s.gaps && s.n < 5 && !s.hit) {
    // The doors keep their initial assignment until the first knockout.
    const gap =
      s.duo && !s.shared
        ? s.gaps[p.id]
        : s.gaps.reduce((a, b) => (abs(p.x - a.x) <= abs(p.x - b.x) ? a : b))
    if (abs(p.x - gap.x) <= gap.half) return 'CLEAR'
    return p.x < gap.x ? 'GO RIGHT' : 'GO LEFT'
  } else if (s.bound) return 'SPLIT'
  return ''
}

// Only identify the pilot and show their condition. Boss tells live on
// the machine or the hazard, so a new attack cannot resize this marker.
function tag(g, p, dx, dy, compact) {
  if (g.spotter?.id === p.id) return
  const shield = p.hp && hasShield(g.show, p)
  const low = p.hp > 0 && p.hp <= 2 && !g.show?.plates?.[p.id]
  const tide = g.show?.tide, spent = tide?.air?.[p.id]
  const air = p.hp && spent > 0.02 && tide.drain == null && g.show.age < tide.time - 0.85 ? spent : 0
  if (g.players.length === 1 && !low && !shield && !air) return
  const x = R(p.x) + dx,
    y = R(p.y) + dy
  if (y > 263 || x < -12 || x > 523) return
  const slim = compact && !!p.hp
  const icons = (low || !p.hp ? 11 : 0) + (shield ? 12 : 0)
  const width = slim ? max(13, 4 + icons) : icons ? 19 + icons : 15
  return { p, x, y, shield, low, slim, width, air }
}

// A pair hovering in one opening can straddle a pixel boundary for
// several frames. Remember their visual order until they actually pass.
// This belongs to the renderer only. A new crew starts in screen order.
const markers = new WeakMap()
// Marker placement is the only per-crew history needed by a replacement
// draw. Keep it separate from both the save and the simulation snapshot.
export function markerState(crew, previous) {
  if (previous) markers.set(crew, previous)
  if (!markers.has(crew)) markers.set(crew, {})
  return markers.get(crew)
}
export const shotPadding = (b) => R(b.r) + (b.piercing ? 10 : b.reply ? 5 : 3)

// Hostile rounds always draw in front. Slide the plate along its current
// row, keeping the pointer over the pilot and clear of the other seat.
function clearShots(t, tags, g, dx, dy, offsets) {
  const id = t.p.id
  const v = g.show?.tide
  const lock = v && v.drain == null && g.show.age < v.time - 0.85 &&
    abs(v.x - t.p.x) < 72 && abs(v.y - t.p.y) < 88
  if (locator(t) && !lock) {
    offsets[id] = null
    return
  }
  const home = t.left,
    row = t.top
  let left = home,
    right = home
  for (const b of g.enemy) {
    const pad = shotPadding(b)
    if (abs(R(b.y) + dy - t.top - 7) > pad + 7) continue
    const x = R(b.x) + dx
    if (x + pad < home || x - pad >= home + t.width) continue
    left = min(left, x - pad - t.width)
    right = max(right, x + pad + 1)
  }
  // Keep the boot and both shutter edges visible during a close pass.
  const cx = lock && R(v.x) + dx, cy = lock && R(v.y) + dy
  const obscures = (x, y) => lock && abs(cy - y - 7) <= 19 &&
    x <= cx + 20 && x + t.width > cx - 20
  if (obscures(home, row)) {
    left = min(left, cx - 21 - t.width)
    right = max(right, cx + 21)
  }
  const last = offsets[id]
  const passing = lock && t.slim && abs(cy - row - 7) < 39 && abs(cx - t.x) <= 28 &&
    (last?.edge || abs(t.p.vy) > abs(t.p.vx))
  if (left === right && !last && !passing) return
  const fits = (x, y = t.top, side = 0) =>
    x >= 2 &&
    x + t.width <= 510 &&
    (side || (x <= t.x + 10 && x + t.width >= t.x - 10)) &&
    !obscures(x, y) &&
    !tags.some(
      (o) =>
        o !== t &&
        ((abs(y - o.top) < 20 && x < o.left + o.width + 4 && x + t.width + 4 > o.left) ||
          (abs(y + 7 - o.y) < 23 && x < o.x + 15 && x + t.width > o.x - 15)),
    ) &&
    !g.enemy.some((b) => {
      const pad = shotPadding(b)
      return (
        abs(R(b.y) + dy - y - 7) <= pad + 7 &&
        R(b.x) + dx + pad >= x &&
        R(b.x) + dx - pad < x + t.width
      )
    })
  // Ease back after the shot passes. A nearby pilot always takes priority.
  const elapsed = last ? g.clock - last.time : 0
  const bias =
    last && last.width === t.width && elapsed >= 0
      ? Math.sign(last.offset) * max(0, abs(last.offset) - R(elapsed * 300))
      : 0
  const minY = g.pressure?.event || g.pressure?.fuse ? 43 : 35
  const drift =
    last?.width === t.width && elapsed >= 0 ? max(0, abs(last.rise) - R(elapsed * 300)) : 0
  const next = row + (t.below ? drift : -drift)
  // Sweep around the shutter instead of jumping between opposite rows.
  // Stay on the same edge while the pilot is passing behind the plate.
  if (passing) {
    const side = last?.edge || (t.x < cx ? -1 : 1)
    const stop = side < 0 ? cx - 21 - t.width : cx + 21
    const travel = R((39 - abs(cy - row - 7)) * 1.5)
    const x = home + side * clamp(side * (stop - home), 0, travel)
    if (x !== home && abs(x - home) <= 32 && fits(x, row, side)) {
      t.left = x
      offsets[id] = { offset: x - home, rise: 0, edge: side, time: g.clock, width: t.width }
      return
    }
  }
  if (drift && next >= minY && next <= 239 && fits(home, next)) t.top = next
  else if (bias && fits(home + bias)) t.left = home + bias
  else if (left !== right) {
    const [near, far] = home + bias - left <= right - home - bias ? [left, right] : [right, left]
    // Ride over a shot that would otherwise throw the marker across
    // the pilot. Stay on the same side until the round passes.
    let lift = 0
    const blocked = abs(near - home) > 8 || !fits(near)
    const opposite = t.below ? t.y - 34 : t.y + 16
    if ((t.slim || t.width === 15) && (last?.rise || blocked)) {
      for (let i = 4; i <= (t.below ? 20 : 32); i += 4) {
        const y = row + (t.below ? i : -i)
        if (y < minY || y > 239) break
        if (fits(home, y)) {
          lift = y
          break
        }
      }
    }
    if (lift) t.top = lift
    else if (t.slim && blocked && opposite >= minY && opposite <= 239 && fits(home, opposite)) {
      t.top = opposite
      t.below = !t.below
    } else if (fits(near)) t.left = near
    else if (fits(far)) t.left = far
    else {
      // A fan of shots can close both ends of the same row. Keep the
      // warning level with the helmet and turn its pointer toward it.
      const y = clamp(t.y - 7, minY + (t.slim || !id ? 0 : 2), 239)
      const first = last?.side || (near === right ? 1 : -1)
      for (const side of [first, -first]) {
        const x = side > 0 ? t.x + 20 : t.x - 20 - t.width
        // Stacked pilots may be a few pixels apart. Keep the pointer
        // within the helmet while leaving room for the other badge.
        const row = [y, y - 4, y + 4].find((v) => v >= minY && v <= 239 && fits(x, v, side))
        if (row == null) continue
        t.left = x
        t.top = row
        t.side = side
        break
      }
    }
  }
  if (t.left !== home || t.top !== row) {
    offsets[id] = {
      rise: t.side || abs(t.top - row) > 32 ? 0 : t.top - row,
      offset: t.side ? 0 : t.left - home,
      side: t.side,
      time: g.clock,
      width: t.width,
    }
  } else offsets[id] = null
}

export function leftSeat({ players }) {
  const [a, b] = players
  const dx = R(b.x) - R(a.x)
  const state = markerState(players)
  const previous = state.left
  if (previous != null && a.hp && b.hp && abs(dx) < 3 && abs(a.y - b.y) < 20) return previous
  const left = dx < 0 ? 1 : 0
  state.left = left
  return left
}

const locator = (t) => t.slim && !t.low && !t.shield

// Each crossing chevron gets a 13px slot.
// A single dark pixel between slots lets them follow the helmets, even
// when the pilots lean apart and trade sides in one simulation tick.
function placePair(g, tags, visible, top, last) {
  const [a, b] = leftSeat(g) === 0 ? tags : [tags[1], tags[0]]
  const both = visible.length === 2
  const quiet = both && last.crossing && locator(a) && locator(b)
  const gap = abs(a.y - b.y)
  const high = a.y < b.y ? a : b
  const low = high === a ? b : a
  const collide = both && abs(a.top - b.top) < 20 && a.left + a.width >= b.left
  // At a glancing pass, an eight-pixel correction can keep the
  // marker on its own row instead of flipping it over both heads.
  let hidden = false
  for (const t of visible) {
    const o = t === a ? b : a
    if (abs(t.top + 7 - o.y) >= 23 || t.left >= o.x + 15 || t.left + t.width <= o.x - 15) continue
    const x = t === a ? o.x - 15 - t.width : o.x + 15
    if (gap < 18 || x < 2 || x + t.width > 510 || abs(x - t.left) > 8) {
      hidden = true
      break
    }
    t.left = x
  }
  const crossing = both && a.below === b.below && (quiet || (gap <= 18 && b.x - a.x <= 34))
  if (!collide && !hidden && !crossing) return

  // A vertical pass usually leaves two open rows. At the floor or
  // ceiling, move just one badge if the other fits between the pilots.
  if (!quiet && gap > (high.below === low.below ? 24 : 18)) {
    if (high.y >= top + (high.below ? 50 : 34)) {
      high.below = false
      high.top = high.y - 34
    }
    if (low.y <= (low.below ? 223 : 207)) {
      low.below = true
      low.top = low.y + 16
    }
    if (!high.below && low.below) return
    if (gap >= 48) {
      if (!high.below) low.top = max(low.top, high.y + 16)
      else high.top = min(high.top, low.y - 30)
      return
    }
  }

  // Share a row outside both silhouettes. If two badges would trade
  // places or push a pointer off its pilot, give them separate rows.
  const mid = clamp(R((a.x + b.x) / 2 + (a.width - b.width) / 4), a.width + 2, 509 - b.width)
  const left = min(a.left, mid - a.width)
  const right = max(b.left, mid + 1)
  const shifts = (t, x) => {
    const prior = last[t.p.id]
    const off = x + (t.width >> 1) - t.x
    return abs(off) > 16 || (prior && abs(t.p.x - prior.x) < 64 && abs(off - prior.offset) > 10)
  }
  const stack =
    both && max(a.width, b.width) > 15 &&
    (shifts(a, left) || shifts(b, right) || (last.stack && a.left + a.width + 4 >= b.left))
  const extra = stack ? 19 : 0
  a.below = b.below =
    low.y + 16 + extra <= 239 && (high.below || low.below || high.y - 34 - extra < top)
  a.top = b.top = a.below ? low.y + 16 : high.y - 34
  if (!both) return
  if (stack) {
    const outer = gap > 9 ? (a.below ? low : high) : tags[last.outer ?? 1]
    outer.top += a.below ? extra : -extra
    outer.outer = true
    return
  }
  a.left = left
  b.left = right
  if (quiet) {
    // Once a marker clears the other helmet, close the vertical gap
    // over the last ten pixels of the crossing.
    const t = a.below ? high : low
    const o = t === a ? b : a
    const space = max(t.left - o.x - 15, o.x - 15 - t.left - t.width)
    t.top += (a.below ? -1 : 1) * R(clamp(space / 10, 0, 1) * gap)
  }
}

// Worker snapshots replace the pilots inside the same crew array.
// Track offsets by seat and start fresh after a restart or level change.
export function pilotTags(g, dx, dy, compact = false) {
  const crew = g.players
  const [p, q] = crew
  const state = markerState(crew)
  if (!p?.hp && !q?.hp) {
    state.layout = undefined
    return []
  }
  let last = state.layout
  if (!last || last.level !== g.level || last.loop !== g.loop || last.time > g.clock) {
    state.left = undefined
    last = { level: g.level, loop: g.loop, shots: [] }
    state.layout = last
  }
  last.time = g.clock
  const extra = last.crossing ? 6 : 0
  last.crossing = q?.hp && p.hp && abs(p.x - q.x) < 34 + extra && abs(p.y - q.y) < 26 + extra
  const tags = crew.map((p) => tag(g, p, dx, dy, compact)).filter(Boolean)
  const visible = compact && !last.crossing ? tags.filter(t => {
    if (!locator(t)) return true
    if (!t.air) return false
    t.airOnly = true
    return true
  }) : tags
  const pair = tags.length === 2
  // Ignore camera shake when choosing a side. Keep paired markers on
  // their row through a crossing until they really need the other edge.
  const offset = R(g.lift || 0) + fieldOffset(g)
  const top = g.pressure?.event || g.pressure?.fuse ? 43 : 35
  for (const t of tags) {
    const prev = last[t.p.id]?.below
    let limit = top + 41 + (prev ? 10 : 0)
    if (visible.length === 2) limit = prev == null ? 145 : prev ? 212 : top + 41
    t.below = R(t.p.y) + offset < limit
    t.left = clamp(t.x - (t.width >> 1), 2, 510 - t.width)
    t.top = clamp(t.below ? t.y + 15 : t.y - 34, top, 239)
  }
  if (pair && visible.length) placePair(g, tags, visible, top, last)

  last.stack = false
  last[0] = last[1] = null
  for (const t of visible) {
    const id = t.p.id
    if (g.enemy && (g.enemy.length || last.shots[id] || g.show?.tide))
      clearShots(t, tags, g, dx, dy, last.shots)
    if (t.outer) {
      last.stack = true
      last.outer = id
    }
    last[id] = { x: t.p.x, offset: t.left + (t.width >> 1) - t.x, below: t.below }
  }
  for (const pilot of crew) if (!last[pilot.id]) last.shots[pilot.id] = null
  return visible
}

function shieldIcon(c, s, p, x, y) {
  const col = seat(p),
    on = inCover(s, p)
  r(c, x - 4, y - 4, 9, 6, col)
  r(c, x - 3, y + 2, 7, 1, col)
  r(c, x - 1, y + 3, 3, 1, col)
  if (!on) {
    r(c, x - 3, y - 3, 7, 4, ink)
    r(c, x - 2, y + 1, 5, 1, ink)
    r(c, x - 1, y + 2, 3, 1, ink)
  }
  if (wideCover(s, p)) {
    r(c, x - 2, y - 1, 5, 1, on ? ink : cream)
    r(c, x, y - 3, 1, 5, on ? ink : cream)
  } else if (on) r(c, x - 3, y - 3, 2, 3, cream)
}

// Repeat the round dome and twin exhausts on the badge. The number
// stays legible as a fallback even when a projectile covers the sprite.
export function pilotBadge(c, p, x, y, w = 17) {
  if (p.id) {
    r(c, x, y, w, 10, seat(p))
    for (const u of [x + 1, x + w - 5]) {
      r(c, u - 1, y - 3, 6, 3, ink)
      r(c, u, y - 2, 4, 2, seat(p))
    }
  } else {
    r(c, x, y + 2, w, 7, seat(p))
    r(c, x + 1, y + 1, w - 2, 9, seat(p))
    r(c, x + 3, y, w - 6, 10, seat(p))
  }
  text(c, 'P' + (p.id + 1), x + ((w - 11) >> 1), y + 2, ink)
}

// The old underfoot gauge could disappear behind a grounded rider.
// Keep it in the same protected slot as the pilot's other indicators.
function airGauge(c, t, y) {
  const w = t.width - 4, x = t.left + 2
  r(c, x - 2, y - 1, w + 4, 4, ink)
  // At low air the empty part carries the warning. A one-pixel
  // remainder alone gets lost next to a heart or a partner's rescue.
  const critical = t.air > 0.62
  r(c, x, y, w, 2, critical ? red : '#363953')
  r(c, x, y, max(1, R(w * (1 - t.air))), 2, critical ? cream : t.air > 0.32 ? gold : '#c8faff')
}

// Point only to a teammate's own call. No hazard or safe-gap lookup.
// Shutters span the whole deck, so height is irrelevant there.
export function routeDirection(g, p) {
  const s = g.spotter
  const exit = g.finale?.phase === 3
  if (!p.hp || !s?.signal || (!exit && !s.route)) return
  const door = exit && g.job === 'boss'
  const dx = s.x - p.x, dy = door ? 0 : s.y - p.y
  if ((door && g.finale.hit) || Math.hypot(dx, dy) < 30) return
  return abs(dx) >= abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
}

// The five rows below the heart already belong to the seat stripe.
function routeArrow(c, x, y, col, dir) {
  const horizontal = dir === 'left' || dir === 'right'
  const d = dir === 'left' || dir === 'up' ? -1 : 1
  for (let i = -2; i <= 2; i++) {
    if (horizontal) {
      for (const offset of [-2, 2]) r(c, x + offset + d * (1 - abs(i)) - 1, y + i, 2, 1, col)
    } else r(c, x + i, y + d * (abs(i) - 1) - 1, 1, 2, col)
  }
}

export function drawTags(c, g, tags) {
  for (const t of tags) {
    const { p, left: x, top: y, width: w, shield } = t
    const tone = seat(p)
    if (t.airOnly) {
      airGauge(c, t, y + (t.below ? 3 : 12))
      continue
    }
    if (locator(t)) {
      // Two vents, one dome. No names covering a stacked partner.
      const cx = x + (w >> 1),
        cy = t.below ? y + 5 : y + 11
      const d = t.below ? -1 : 1
      for (let i = 0; i < 5; i++) {
        r(c, cx - 6 + i, cy + d * i - 1, 13 - i * 2, 3, ink)
        if (i > 0) r(c, cx - 6 + i, cy + d * (i - 1), 13 - i * 2, 1, tone)
      }
      if (p.id) for (const dx of [-4, 2]) r(c, cx + dx, cy - d * 2, 3, 2, tone)
      if (t.air) airGauge(c, t, y + (t.below ? 10 : 3))
      continue
    }
    r(c, x, y, w, 15, ink)
    if (!t.slim) pilotBadge(c, p, x + 1, y + 1, w === 15 ? 13 : 17)
    let u = x + (t.slim ? 2 : 19)
    if (shield) {
      shieldIcon(c, g.show, p, u + 5, y + 6)
      u += 12
    }
    if (t.low) {
      r(c, u + 1, y + 3, 3, 2, coral)
      r(c, u + 5, y + 3, 3, 2, coral)
      r(c, u + 1, y + 5, 7, 2, coral)
      r(c, u + 2, y + 7, 5, 1, coral)
      r(c, u + 3, y + 8, 3, 1, coral)
      r(c, u + 4, y + 9, 1, 1, coral)
    }
    const dir = !t.air && routeDirection(g, p)
    if (dir) routeArrow(c, x + (w >> 1), y + 12, seat(g.spotter), dir)
    else if (!t.air && t.low && t.slim && g.spotter?.signal && !g.spotter.route) {
      // Reuse the accent below the heart for the same hollow sight.
      // A linked shot fills its center. Keep the air gauge unobstructed.
      const center = x + (w >> 1)
      for (const i of [-1, 1]) {
        const col = g.spotter.linked && i > 0 ? tone : seat(g.spotter)
        r(c, center + 4 * i, y + 10, 1, 5, col)
        for (const j of [10, 14]) r(c, center + 3 * i, y + j, 1, 1, col)
      }
      if (g.spotter.linked) r(c, center - 1, y + 11, 3, 3, p.fireAnim > 0 ? cream : tone)
    } else if (!p.hp) {
      // Cost and controls stay in the corner panel. The cross marks
      // the actual rescue location, with progress immediately below.
      rescueCross(c, g, p, u + 1, y + 2)
      r(c, x + 2, y + 12, w - 4, 2, '#65627c')
      r(c, x + 2, y + 12, (w - 4) * min(1, p.revive / reviveTime), 2, mint)
    } else if (t.air) {
      airGauge(c, t, y + 12)
    } else if (t.slim) {
      r(c, x + 2, y + 12, w - 4, 2, tone)
    } else {
      const pip = w === 15 ? 5 : 7
      for (let i = 0; i < 2; i++)
        r(c, x + 2 + i * (pip + 1), y + 12, pip, 2, i < p.springs ? (p.dashCD > 0 ? fog : tone) : '#553d5c')
    }
    if (t.side) {
      const edge = t.side > 0 ? x - 1 : x + w
      for (let i = 0; i < 4; i++) {
        const col = edge - t.side * i
        r(c, col, y + 3 + i, 1, 9 - i * 2, ink)
        if (i < 3) r(c, col, y + 5 + i, 1, 5 - i * 2, tone)
      }
      continue
    }
    const cx = clamp(t.x, x + 4, x + w - 5)
    for (let i = 0; i < 4; i++) {
      const row = t.below ? y - 1 - i : y + 15 + i
      r(c, cx - 4 + i, row, 9 - i * 2, 1, ink)
      if (i < 3) r(c, cx - 2 + i, row, 5 - i * 2, 1, tone)
    }
  }
}
