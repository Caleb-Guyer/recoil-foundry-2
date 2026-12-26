import { direction, opening } from './guardian-steps.js'
import { rect as r, text, clamp, R, cream, mint, gold } from './ink.js'
import { seat, fieldOffset, ink, fog } from './combat-ui.js'
import { hasShield, wideCover, inCover } from './showdown.js'
import { pilotOrder } from './show-view.js'
import { reviveTime } from './pressure.js'
import { circuit } from './heart.js'
import { canKickPin } from './runaway.js'

const { abs, min, max } = Math
const coral = '#ff7665'
const arrows = { 'GO LEFT': [-1, 0], 'GO RIGHT': [1, 0], JUMP: [0, -1], DROP: [0, 1] }

export function rescueCall(g) {
  const helper = g.players.find((p) => p.hp)
  if (!helper) return ''
  if (!g.rescues) return 'STAND CLOSE'
  if (helper.hp < 2) return 'NEED 2 HP'
  return 'STOP FIRE  GIVE 1 HP'
}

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

function tag(g, p, cue, e, dx, dy, compact) {
  const team = g.players.length > 1
  const shield = p.hp && hasShield(g.show, p)
  const order = !p.hp
    ? !g.rescues
      ? 'REVIVE'
      : g.players.some((q) => q.hp > 1)
        ? 'GIVE 1 HP'
        : 'NEED 2 HP'
    : g.show
      ? pilotOrder(g.show, p, cue)
      : g.guardian?.phrase && !g.finish
        ? direction(opening(g, p), p)
        : finalOrder(g, p, e)
  const word = order || (p.dry > 0 ? 'EMPTY' : '')
  const low = p.hp > 0 && p.hp <= 2 && !g.show?.plates?.[p.id] && !word
  if (!team && !word && !low) return
  const x = R(p.x) + dx,
    y = R(p.y) + dy
  if (y > 263 || x < -12 || x > 523) return
  const icon = !!arrows[word] || word === 'CLEAR'
  const label = word === 'TAP FIRE' ? 'TAP' : word
  // Keep the rescue cost and progress under a full identity badge.
  const slim = compact && !!p.hp
  const width =
    (slim ? 4 : 19) +
    (low ? 11 : 0) +
    (shield ? 12 : 0) +
    (!word ? 0 : icon || (slim && word === 'SET') ? 13 : label.length * 6 + 5)
  return { p, x, y, label, shield, low, slim, width: Math.max(width, 13) }
}

// A pair hovering in one opening can straddle a pixel boundary for
// several frames. Remember their visual order until they actually pass.
// This belongs to the renderer only. A new crew starts in screen order.
const lastLeft = new WeakMap()
const crossing = new WeakSet()
const belowSeats = new WeakMap()
// The worker preserves the crew array between frames, but each member
// is a fresh snapshot. Carry offsets by seat so the return is smooth.
const sidestep = new WeakMap()
export const shotPadding = (b) => R(b.r) + (b.piercing ? 10 : b.reply ? 5 : 3)

// Hostile rounds always draw in front. Slide the plate along its current
// row, keeping the pointer over the pilot and clear of the other seat.
function clearShots(t, tags, g, dx, dy, offsets) {
  const id = t.p.id
  if (t.slim && !t.label && !t.low && !t.shield) {
    if (offsets) offsets[id] = null
    return
  }
  const home = t.left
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
  const last = offsets?.[id]
  if (left === right && !last) return
  const fits = (x, y = t.top, side = 0) =>
    x >= 2 &&
    x + t.width <= 510 &&
    (side || (x <= t.x + 10 && x + t.width >= t.x - 10)) &&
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
  if (bias && fits(home + bias)) t.left = home + bias
  else if (left !== right) {
    const [near, far] = home + bias - left <= right - home - bias ? [left, right] : [right, left]
    if (fits(near)) t.left = near
    else if (fits(far)) t.left = far
    else {
      // A fan of shots can close both ends of the same row. Keep the
      // warning level with the helmet and turn its pointer toward it.
      const minY = g.pressure?.event || g.pressure?.fuse ? 43 : 35
      const y = clamp(t.y - 7, minY, 239)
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
  if (t.left !== home) {
    if (!offsets) sidestep.set(g.players, (offsets = []))
    offsets[id] = { offset: t.side ? 0 : t.left - home, side: t.side, time: g.clock, width: t.width }
  } else if (offsets) offsets[id] = null
}

export function leftSeat({ players }) {
  const [a, b] = players
  const dx = R(b.x) - R(a.x)
  const previous = lastLeft.get(players)
  if (previous != null && a.hp && b.hp && abs(dx) < 3 && abs(a.y - b.y) < 20) return previous
  const left = dx < 0 ? 1 : 0
  lastLeft.set(players, left)
  return left
}

// Stay above the helmet whenever possible. At the ceiling, flip the
// pointer. Separate overlapping pilots' tags side by side, including
// at either wall, without snapping around in response to particles.
export function pilotTags(g, cue, e, dx, dy, compact = false) {
  if (!g.players.some((p) => p.hp > 0)) return []
  const tags = g.players.map((p) => tag(g, p, cue, e, dx, dy, compact)).filter(Boolean)
  // Keep the choice of side independent of impact shake. Leave room
  // for the seven-pixel kick and for the raised exhausts on P2.
  const offset = R(g.lift || 0) + fieldOffset(g)
  const top = g.pressure?.event || g.pressure?.fuse ? 43 : 35
  // A pilot hovering at the ceiling can cross the cutoff on successive
  // ticks. Leave space for the helmet to drop before moving a cue back up.
  let below = belowSeats.get(g.players)
  if (!below || below.level !== g.level) belowSeats.set(g.players, (below = { level: g.level }))
  for (const t of tags) {
    t.left = clamp(t.x - (t.width >> 1), 2, 510 - t.width)
    t.below = R(t.p.y) + offset < top + 34 + 7 + (below[t.p.id] ? 10 : 0)
    below[t.p.id] = t.below
    t.top = clamp(t.below ? t.y + 15 : t.y - 34, top, 239)
  }
  if (tags.length === 2) {
    const [a, b] = leftSeat(g) === 0 ? tags : [tags[1], tags[0]]
    // Share a row outside both helmets while crossing. At a wall, even
    // a one-pixel overlap can otherwise shove both badges past one pilot.
    if (a.below === b.below && abs(a.y - b.y) < 20 && abs(a.x - b.x) < 54)
      a.top = b.top = a.below ? max(a.y, b.y) + 16 : min(a.top, b.top)
    // If the upper tag would run into a helmet, use the open side of
    // that helmet. Tags at nearly the same height share a boundary.
    const avoid = (t, o) => {
      if (abs(t.top + 7 - o.y) >= 23 || t.left >= o.x + 15 || t.left + t.width <= o.x - 15) return
      const l = o.x - 15 - t.width,
        r = o.x + 15
      t.left = l < 2 || (r + t.width <= 510 && t === b) ? r : l
    }
    avoid(a, b)
    avoid(b, a)
    if (abs(a.top - b.top) < 20 && a.left + a.width + 4 > b.left && b.left + b.width + 4 > a.left) {
      const mid = clamp(R((a.x + b.x) / 2), a.width + 4, 508 - b.width)
      a.left = min(a.left, mid - 2 - a.width)
      b.left = max(b.left, mid + 2)
      // At a wall the only available space can lie to one side of
      // both helmets. Anchor the outer seat first, then its partner.
      if (abs(a.top + 7 - b.y) < 23 && a.left + a.width > b.x - 15) {
        a.left = b.x + 15
        b.left = a.left + a.width + 4
      } else if (abs(b.top + 7 - a.y) < 23 && b.left < a.x + 15) {
        b.left = a.x - 15 - b.width
        a.left = b.left - a.width - 4
      }
    }
  }
  if (g.enemy && (g.enemy.length || sidestep.has(g.players)))
    for (const t of tags) clearShots(t, tags, g, dx, dy, sidestep.get(g.players))
  if (!compact) return tags
  // Tags are laid out against both pilots even when only one has
  // instructions. A quiet pilot gets a locator only while crossing.
  const [p, q] = g.players
  const extra = crossing.has(g.players) ? 6 : 0
  const overlap = q?.hp && p.hp && abs(p.x - q.x) < 34 + extra && abs(p.y - q.y) < 26 + extra
  if (overlap) crossing.add(g.players)
  else crossing.delete(g.players)
  return tags.filter((t) => t.label || t.shield || t.low || overlap)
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
function arrow(c, x, y, dx, dy) {
  for (let i = -4; i <= 4; i++) {
    const h = i < 0 ? 1 : 4 - i
    for (let j = -h; j <= h; j++) r(c, x + i * dx + j * dy, y + i * dy + j * dx, 1, 1, cream)
  }
}

// Repeat the round dome and twin exhausts on the badge. The number
// stays legible as a fallback even when a projectile covers the sprite.
export function pilotBadge(c, p, x, y) {
  if (p.id) {
    r(c, x, y, 17, 10, seat(p))
    for (const u of [x + 1, x + 12]) {
      r(c, u - 1, y - 3, 6, 3, ink)
      r(c, u, y - 2, 4, 2, seat(p))
    }
  } else {
    r(c, x, y + 2, 17, 7, seat(p))
    r(c, x + 1, y + 1, 15, 9, seat(p))
    r(c, x + 3, y, 11, 10, seat(p))
  }
  text(c, 'P' + (p.id + 1), x + 3, y + 2, ink)
}

export function drawTags(c, g, tags) {
  for (const t of tags) {
    const { p, left: x, top: y, width: w, label, shield } = t
    const tone = seat(p)
    const prompt = label === 'KICK' || label === 'TAP' || label === 'FIRE'
    const bad = label === 'MISSED' || label === 'EMPTY' || label === 'MOVE'
    if (t.slim && !label && !shield && !t.low) {
      // Two vents, one dome. No names covering a stacked partner.
      const cx = x + (w >> 1),
        cy = t.below ? y + 5 : y + 11
      const d = t.below ? -1 : 1
      for (let i = 0; i < 5; i++) {
        r(c, cx - 6 + i, cy + d * i - 1, 13 - i * 2, 3, ink)
        if (i > 0) r(c, cx - 6 + i, cy + d * (i - 1), 13 - i * 2, 1, tone)
      }
      if (p.id) for (const dx of [-4, 2]) r(c, cx + dx, cy - d * 2, 3, 2, tone)
      continue
    }
    r(c, x, y, w, 15, ink)
    if (!t.slim) pilotBadge(c, p, x + 1, y + 1)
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
    if (arrows[label]) arrow(c, u + 5, y + 6, ...arrows[label])
    else if (label === 'CLEAR' || (t.slim && label === 'SET')) {
      for (let i = 0; i < 3; i++) r(c, u + 1 + i, y + 6 + i, 2, 2, mint)
      for (let i = 0; i < 6; i++) r(c, u + 4 + i, y + 8 - i, 2, 2, mint)
    } else if (label) {
      if (prompt) r(c, u, y + 1, w - (u - x) - 1, 10, mint)
      text(c, label, u + 2, y + 3, prompt ? ink : bad ? coral : label === 'SET' ? mint : cream)
    }
    if (!p.hp) {
      r(c, x + 2, y + 12, w - 4, 2, '#65627c')
      r(c, x + 2, y + 12, (w - 4) * min(1, p.revive / reviveTime), 2, mint)
    } else if (t.slim) {
      const s = g.show?.gate || g.show
      const timed = s && !g.show.act && label && !bad && !prompt && !shield
      const end = s?.press && !s.press.done ? s.press.at : s?.lead
      const fill = timed && Number.isFinite(end) ? clamp(1 - (end - s.age) / 0.74, 0, 1) : 1
      r(c, x + 2, y + 12, w - 4, 2, '#413959')
      r(c, x + 2, y + 12, (w - 4) * fill, 2, tone)
    } else {
      for (let i = 0; i < 2; i++)
        r(c, x + 2 + i * 8, y + 12, 7, 2, i < p.springs ? (p.dashCD > 0 ? fog : tone) : '#553d5c')
      if (g.show && !g.show.act && label && !bad && !prompt && !shield) {
        const s = g.show.gate || g.show
        const age = s.age,
          end = s.press && !s.press.done ? s.press.at : s.lead
        r(
          c,
          x + 19,
          y + 12,
          (w - 21) * clamp(1 - (end - age) / 0.74, 0, 1),
          2,
          s.chimed ? mint : gold,
        )
      }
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
