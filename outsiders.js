import {
  rect as block,
  canvas,
  line,
  disk,
  ring,
  R,
  clamp,
  gold,
  red,
  cream,
  dark,
  mint,
} from './ink.js'
import { intel, decide, signal } from './instinct.js'
import { columns, lateStop, opening, partner } from './boss-pressure.js'
import { bullseye, kickStamp, risingRail } from './combat-ui.js'

export const outside = {
  kraken: ['Bell Diver', 'Kick the valve to stop the flood.', 1840, 38, 393, 132],
  queen: ['Queen Vesper', 'Shoot the hives before they hatch.', 1740, 31, 391, 96],
  oracle: ['Star Reader', 'Keep clear of your past path.', 1830, 32, 382, 107],
  digger: ['Motherlode', 'Leap the drill. Shoot the back.', 1960, 39, 426, 201],
}
const { min, max, abs, sin, cos, PI, hypot, atan2, floor } = Math
const circle = 2 * PI
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
const progress = (e) => clamp(1 - e.cd / e.span, 0, 1)
const aim = (from, to) => atan2(to.y - from.y, to.x - from.x)
const towards = (current, target, speed) => current + clamp(target - current, -speed, speed)
const soloOpening = g =>
  g.players.length === 1 && g.level === (g.totalLegs === 10 ? 4 : 6) && !g.showDone

// The hit resolver never consumes a shot's movement or spoils its recoil.
// A successful interruption is announced only once, in the following AI tick.
export function outsideDamage(g, e, dmg, p, src) {
  if (e.kind === 'kraken') {
    if (e.mode === 'valve' && (src === 'kick' || src === 'wreck')) {
      enter(e, 'vent', 2.15)
      e.field = null
      e.ruptured = true
      return dmg * 3
    }
    if (e.mode === 'vent') return dmg * 1.55
  }
  if (e.kind === 'digger' && p) {
    const rear = (p.x - e.x) * (e.face || -1) < -12
    if (e.mode === 'jam' || rear) return dmg * 1.65
  }
  if (e.kind === 'oracle' && e.mode === 'eclipse') return dmg * 1.4
  return dmg
}
function enter(e, mode, seconds) {
  e.mode = mode
  e.cd = e.span = seconds
  e.wind = 0
}
function windUp(g, e, a, mode, seconds) {
  enter(e, mode, seconds)
  a.sound?.(g, 'warning', e.x)
}
function fan(g, a, x, y, angle, n, width, v, r = 4) {
  for (let i = 0; i < n; i++) a.shot(g, x, y, angle + width * (i - (n - 1) / 2), v, r)
  a.sound?.(g, 'enemy', x)
}
function crew(g, e, a, kind, x, y, cap = 2) {
  if (!a.addFoe || g.foes.filter((f) => !f.boss && !f.object && f.hp > 0).length >= cap) return
  const foe = a.addFoe(g, kind, x, y)
  foe.warn = 0.72
  foe.cd += 0.55
}
function pain(g, a, x, test) {
  for (const who of g.players) if (who.hp > 0 && test(who)) a.hurt(g, who, x)
}

// Pick a point once, before drawing the warning. On a new car there is
// no continuous position trail yet, but a pilot's running bias survives.
function lead(g, p, amount = 0.6) {
  const r = intel(g, p)
  if (!r) return p
  return {
    x: clamp(p.x + clamp((r.dx || r.direction * 65) * amount, -69, 69), 12, 500),
    y: clamp(p.y + clamp(r.dy * amount * 0.5, -32, 32), 42, 234),
  }
}

// Each opening brings one extra obstacle on top of the boss's usual move.
// Mark it in the arena before it can bite. No standing damage, tracking,
// delayed projectiles or persistent effects survive a canceled move.
function prepareField(g, e, p, a, kind) {
  if (g.raidEvent || e.field || g.show || !intel(g, p)) return
  const pair = !!partner(g, p),
    hard = lateStop(g) || pair
  const f = { kind, age: 0, lead: hard ? 1.12 : 1.29, duration: 0.2, struck: 0 }
  if (kind === 'tide') {
    f.lead = max(e.span + 0.44, 1.18)
    f.y = hard ? 182 : 193
    f.duration = 0.18
  }
  if (kind === 'spray') {
    f.lead = 1.04
    f.duration = 0.15
    f.y = 151
  }
  if (kind === 'hooks') {
    f.lanes = columns(g, p, 151)
    f.lead = 1.08
    f.duration = 0.53
  }
  if (kind === 'stars') {
    f.x = 256
    f.y = 126
    // From the far corner the closest safe spot takes a short run.
    // The hands cannot reach the mint central hub.
    f.r = hard ? 153 : 173
    f.lead = e.mode === 'read' ? e.span - 0.19 : 1.32
    f.duration = 0.18
  }
  if (kind === 'quartz') {
    const digging = e.mode === 'tunnel'
    const axis = digging ? e.dest : lead(g, p).x
    const pitch = hard ? 136 : 169
    f.width = pair ? 34 : hard ? 29 : 24
    f.lanes = []
    for (let j = -4; j <= 4; j++) {
      const x = R(axis + j * pitch)
      if (x > 8 && x < 504 && (!digging || j !== 0)) f.lanes.push(x)
    }
    f.lead = digging ? 1.18 : 1.05
    f.duration = 0.32
  }
  if (kind === 'honey') {
    // Live silk has its own firing lane. Never put a comb over it.
    if (e.hives.some((h) => h.silk)) return
    f.r = pair ? 78 : hard ? 74 : 59
    const q = partner(g, p)
    const first = lead(g, p, 0.44)
    const x = clamp(first.x, 39, 473)
    const y = clamp(first.y, 85, 190)
    f.cells = [{ x, y }]
    if (soloOpening(g)) {
      // Forecast one crossing using the last 27 frames. Stack the two
      // visible cells on one file so a stop or reversal clears both.
      const dx = intel(g, p).dx
      const at = clamp(p.x + clamp(dx * f.lead / 0.45, -200, 200), 39, 473)
      f.r = 64
      f.cells = [{ x: at, y: 184 }, { x: at, y: 89 }]
      f.stack = true
    } else if (hard) {
      const next = q ? lead(g, q, 0.46) : first
      // Crowding the same end draws two stacked cells. Either direction
      // is open, and the left/right hint remains true at any height.
      if (q && abs(next.x - x) < 162) {
        f.cells[0].y = 184
        f.cells.push({ x, y: 89 })
        f.lead = 1.23
        f.stack = true
      } else {
        const tx = q ? next.x : x + (x < 256 ? 206 : -206)
        f.cells.push({ x: clamp(tx, 28, 484), y: clamp(next.y, 75, 176) })
      }
    }
    f.duration = 0.32
  }
  e.field = f
  a.sound?.(g, 'warning', p.x)
}
function fieldTick(g, e, a, dt) {
  const f = e.field
  if (!f) return
  f.age += dt
  if (g.show || !e.hp || e.mode === 'idle' || e.mode === 'show' || f.age > f.lead + f.duration) {
    e.field = null
    return
  }
  if (f.age < f.lead) return
  if (!f.live) {
    f.live = true
    a.sound?.(g, 'slam', e.x)
  }
  if (f.kind === 'quartz') f.tip = 32 + 212 * clamp((f.age - f.lead) / 0.22, 0, 1)
  if (f.kind === 'hooks')
    f.tip = 244 - 198 * ease(clamp(min(f.age - f.lead, f.lead + f.duration - f.age) / 0.18, 0, 1))
  for (const w of g.players) {
    if (!w.hp || f.struck & (1 << w.id)) continue
    const hit =
      f.kind === 'stars'
        ? hypot(w.x - f.x, w.y - f.y) > f.r
        : f.kind === 'honey'
          ? f.cells.some((c) => hypot(w.x - c.x, w.y - c.y) < f.r)
          : f.kind === 'tide'
            ? w.y > f.y
            : f.kind === 'spray'
              ? w.y < f.y
              : f.kind === 'hooks'
                ? w.y > f.tip - 5 && f.lanes.some((x) => abs(w.x - x) < 16)
                : w.y < f.tip && f.lanes.some((x) => abs(w.x - x) < f.width)
    if (hit) {
      f.struck |= 1 << w.id
      a.hurt(g, w, e.x)
    }
  }
}

// Bell Diver. The grabbers follow the chosen lanes only until their warning
// starts. Jumping alone cannot clear a rising tide for its entire duration:
// the player can occupy a platform, fly, or trip the pressure release.
function tideLevel(e) {
  const s = progress(e)
  return 245 - (e.highTide ? 87 : 59) * min(1, s * 4, (1 - s) * 4)
}
function tendrilHeight(e, x) {
  const s = clamp((e.span - e.cd - (e.secondWave?.includes(x) ? 0.34 : 0)) / 0.74, 0, 1)
  return 197 * ease(min(1, s * 4.4, (1 - s) * 2.2))
}
function soundValve(g, e, p, a) {
  e.highTide = !!e.phase || !!partner(g, p)
  windUp(g, e, a, 'valve', 1.55)
  e.mark = max(e.mark, e.cd + 0.12)
  if (intel(g, p)) signal(g, e, e.tideFirst ? 'EARLY TIDE' : 'VENT NOW')
  if (e.highTide || lateStop(g)) prepareField(g, e, p, a, 'spray')
}
function soundHooks(g, e, p, a) {
  const r = intel(g, p)
  const split =
    r && (r.drift > 0.42 || r.air > 0.48 || r.spread > 0.52 || decide(g, e, 'ripple') < 0.32)
  e.lanes = columns(g, p, split ? (e.phase ? 88 : 111) : e.phase ? 104 : 145)
  // One nozzle row appears at the bell. The marked second row opens
  // a third of a second later, without following a sidestep.
  e.secondWave = []
  if (split) {
    const anchor = e.lanes.findIndex((x) => abs(x - p.x) < 16)
    e.secondWave = e.lanes.filter((_, i) => (i - anchor) % 2 !== 0)
  }
  if (r) signal(g, e, split ? 'TWO WAVES' : 'HARPOONS')
  windUp(g, e, a, 'bubbles', e.opener ? 0.72 : e.phase ? 0.8 : 0.98)
  prepareField(g, e, p, a, 'tide')
}
function diver(g, e, p, dt, a) {
  switch (e.mode) {
    case 'idle':
      e.x = towards(e.x, e.side > 0 ? 397 : 115, dt * 200)
      e.y = towards(e.y, 115 + sin(e.time * 2.9) * 16, dt * 84)
      if (e.cd > 0) return
      {
        const r = intel(g, p)
        // Opening with the valve is a gift to practiced kickers. Prefer
        // the hook pattern against them and flood deck campers instead.
        e.tideFirst = !!(r && r.kicks < 0.6 && decide(g, e, 'tide') < 0.12 + 0.74 * r.deck)
      }
      if (e.tideFirst) soundValve(g, e, p, a)
      else soundHooks(g, e, p, a)
      e.opener = false
      break
    case 'bubbles':
      e.wind = progress(e)
      if (e.cd > 0) return
      enter(e, 'harpoons', e.secondWave.length ? 1.08 : 0.74)
      a.impact?.(g, 3)
      a.sound?.(g, 'slam', p.x)
      break
    case 'harpoons':
      for (const x of e.lanes) {
        const h = tendrilHeight(e, x)
        if (h > 0) pain(g, a, x, (w) => abs(w.x - x) < 16 && w.y > 239 - h)
      }
      if (e.cd > 0) return
      e.from = e.x
      e.side *= -1
      enter(e, 'stroke', lateStop(g) ? 1.39 : 1.9)
      e.fired = 0
      break
    case 'stroke': {
      const s = progress(e)
      e.x = mix(e.from, e.side > 0 ? 388 : 124, ease(s))
      e.y = 136 - 57 * sin(PI * s)
      if ((!e.fired && s >= 0.23) || (e.phase && e.fired === 1 && s >= 0.65)) {
        e.fired++
        fan(g, a, e.x, e.y, aim(e, p), 3, 0.34, 128)
      }
      if (e.cd > 0) return
      if (e.tideFirst) enter(e, 'idle', 0.83)
      else soundValve(g, e, p, a)
      break
    }
    case 'valve':
      e.wind = progress(e)
      e.y = towards(e.y, 171, dt * 88)
      if (e.cd <= 0) {
        enter(e, 'flood', 1.96)
        // If the valve was left intact, harpoons break the surface.
        // The crew gets a full second to pick an unmarked landing.
        if (partner(g, p) || lateStop(g)) prepareField(g, e, p, a, 'hooks')
        a.sound?.(g, 'blast', e.x)
        a.impact?.(g, 3)
      }
      break
    case 'flood':
      e.y = towards(e.y, tideLevel(e) - 51, dt * 170)
      pain(g, a, e.x, (w) => w.y > tideLevel(e))
      if (e.cd <= 0) enter(e, 'vent', 1.33)
      break
    case 'vent':
      if (e.ruptured) {
        e.ruptured = false
        a.burst?.(g, e.x, e.y, mint, 20)
        a.sound?.(g, 'whistle', e.x)
        a.pop?.(g, e.x, e.y - 46, 'VENTED', mint)
        a.impact?.(g, 4, 0.055)
      }
      e.y = towards(e.y, 166, dt * 75)
      if (e.cd > 0) return
      crew(g, e, a, 'kite', e.side > 0 ? 72 : 440, 137)
      if (e.tideFirst) soundHooks(g, e, p, a)
      else enter(e, 'idle', 0.83)
      break
  }
}

// Queen Vesper. Shooting a silk pod before it opens hurts the queen. Keep
// bullets intact so a pass through a hive can also strike something behind it.
// An ignored nest can stretch a strand through a firing position. Only
// one solid strand at once. Destroying its source removes it immediately.
function silk(g, e, h, p, a) {
  const r = intel(g, p)
  if (!r || e.time < (e.weaveAt || 0) || g.raidEvent || e.hives.some((q) => q.silk)) return
  const rushed = e.time < 4 && e.hp < 0.7 * e.max
  if (!lateStop(g) && !partner(g, p) && !rushed && !e.phase) return
  if (!rushed && r.air < 0.4 && r.deck < 0.52 && r.fire < 3 && r.drift < 0.42 && r.stack < 0.42)
    return
  const target = lead(g, p, r.drift > 0.42 ? 0.78 : 0.27)
  const dx = target.x - h.x,
    dy = target.y - h.y,
    d = hypot(dx, dy)
  if (d < 47) return
  const u = dx / d,
    v = dy / d
  const len = min(
    u > 0 ? (508 - h.x) / u : u < 0 ? (4 - h.x) / u : Infinity,
    v > 0 ? (242 - h.y) / v : v < 0 ? (35 - h.y) / v : Infinity,
  )
  h.silk = { u, v, len, span: 1.02 }
  e.weaveAt = e.time + 1.85
  signal(g, e, 'TRIPWIRE')
  a.sound?.(g, 'warning', h.x)
}
export function makeHive(x, y, id) {
  return { x, y, t: 0, life: 2.35, pips: 2, hit: 0, id }
}
export function popHive(h, shot) {
  if (shot.remove || shot.lastHive === h.id || hypot(shot.x - h.x, shot.y - h.y) > 14 + shot.r)
    return false
  shot.lastHive = h.id
  h.hit = 0.1
  return --h.pips === 0
}
function layHive(g, e, p, x, y, a) {
  const hive = makeHive(x, y, ++e.hiveID)
  e.hives.push(hive)
  a.sound?.(g, 'pickup', x)
  const target = hive.id % 2 ? partner(g, p) || p : p
  silk(g, e, hive, target, a)
  if (hive.silk || !lateStop(g)) return
  if (hypot(x - target.x, y - target.y) < 68) return
  hive.sting = aim(hive, lead(g, target))
  const first = g.fx.length
  a.warn(g, x, y, x + cos(hive.sting) * 520, y + sin(hive.sting) * 520, 0.68)
  for (let i = first; i < g.fx.length; i++) g.fx[i].hive = hive.id
}
function hives(g, e, dt, a) {
  for (const h of e.hives) {
    h.t += dt
    for (const shot of g.shots) {
      if (!popHive(h, shot)) continue
      if (h.sting != null) g.fx = g.fx.filter((f) => f.hive !== h.id)
      a.sound?.(g, 'blast', h.x)
      a.burst?.(g, h.x, h.y, gold, 10)
      a.damage(g, e, min(e.max * 0.042, 160), shot.p, 'pod')
      if (e.hp <= 0) return
      break
    }
    h.hit = max(0, h.hit - dt)
    if (h.pips > 0 && h.silk && h.t >= h.silk.span) {
      const { u, v, len, span } = h.silk
      if (!h.silk.live) a.sound?.(g, 'rail', h.x)
      h.silk.live = true
      pain(g, a, h.x, (w) => {
        const dx = w.x - h.x,
          dy = w.y - h.y,
          t = dx * u + dy * v
        return t >= 0 && t <= len && abs(dx * v - dy * u) < 13
      })
      if (h.t >= span + 0.24) {
        h.silk = null
        // The far pilot can cut off a second attack by popping the nest.
        // The new sightline starts only after the live thread goes dark.
        const far = g.players
          .filter((p) => p.hp && hypot(p.x - h.x, p.y - h.y) > 95)
          .sort((p, q) => hypot(q.x - h.x, q.y - h.y) - hypot(p.x - h.x, p.y - h.y))[0]
        if (far && partner(g, far) && !g.raidEvent && !e.field) {
          h.sting = aim(h, lead(g, far))
          h.release = h.t + 0.77
          const first = g.fx.length
          a.warn(g, h.x, h.y, h.x + cos(h.sting) * 520, h.y + sin(h.sting) * 520, 0.77)
          for (let i = first; i < g.fx.length; i++) g.fx[i].hive = h.id
        }
      }
    }
    if (h.pips > 0 && h.sting != null && h.t >= (h.release || 0.68)) {
      fan(g, a, h.x, h.y, h.sting, 1, 0, 239, 5)
      h.sting = null
    }
    if (h.pips > 0 && h.t >= h.life) {
      h.pips = 0
      a.burst?.(g, h.x, h.y, gold, 10)
      crew(g, e, a, 'wasp', h.x, h.y, 3)
      if (e.phase) fan(g, a, h.x, h.y, -PI / 2, 3, 0.6, 102, 3)
    }
  }
  e.hives = e.hives.filter((h) => h.pips > 0)
}
function sting(g, e, p, a, duration) {
  e.angle = aim(e, lead(g, p))
  const splitFire = intel(g, p) && (lateStop(g) || partner(g, p)) && e.volley !== 1 && !g.raidEvent
  if (splitFire) duration = max(duration, 0.62)
  if (!e.volley) windUp(g, e, a, 'stinger', duration)
  else enter(e, 'stinger', duration)
  a.warn(g, e.x, e.y, e.x + cos(e.angle) * 460, e.y + sin(e.angle) * 460, e.cd)
  e.forks = []
  if (splitFire) {
    const other = partner(g, p)
    const cross = other && aim(e, lead(g, other))
    const split = other && cos(cross - e.angle) < 0.96
    e.forks = split ? [cross] : [e.angle - 0.29, e.angle + 0.29]
    for (const theta of e.forks)
      a.warn(g, e.x, e.y, e.x + cos(theta) * 460, e.y + sin(theta) * 460, e.cd)
  }
}
// Deal a three-move flight. Vesper still plants the same number of
// pods, even when she takes a shot before crossing the arena.
function flight(g, e, p, a) {
  const r = intel(g, p)
  const move = e.flight.shift()
  if (!move) {
    enter(e, 'idle', 1)
    return
  }
  e.lastMove = move
  if (move === 'sow') {
    e.from = e.x
    e.side *= -1
    e.laid = 0
    e.brood = e.phase ? 3 : 2
    e.bend = r?.air > 0.48 ? -26 : r?.deck > 0.65 ? 69 : 32
    e.sowStart = e.y
    if (e.nestOwed) {
      if (!e.opener) e.brood--
      e.opener = false
      e.nestOwed = false
    } else if (e.opener) {
      layHive(g, e, p, 234, 124 + e.bend, a)
      e.opener = false
    }
    if (r && !e.hives.some((h) => h.silk))
      signal(g, e, e.bend < 0 ? 'HIGH NEST' : e.bend > 40 ? 'LOW NEST' : 'HIVES')
    enter(e, 'sow', lateStop(g) ? 1.87 : 2.3)
  } else if (move === 'stinger') {
    e.volley = 0
    sting(g, e, p, a, 0.67)
    if (r) signal(g, e, r.drift > 0.45 ? 'LEAD SHOT' : 'STINGERS')
  } else {
    e.angle = aim(e, p)
    e.combStart = e.y
    e.spin = r && abs(r.direction) > 0.35 ? -Math.sign(r.direction) : e.side
    if (r) signal(g, e, 'PINWHEEL')
    windUp(g, e, a, 'warnHive', 0.78)
  }
  prepareField(g, e, p, a, 'honey')
}
function queen(g, e, p, dt, a) {
  hives(g, e, dt, a)
  if (e.hp <= 0) return
  // A hard push can bring one nest forward from a later crossing.
  // This one is just as fragile, and breaking it still hurts Vesper.
  if (
    !e.forwardNest &&
    e.time < 3.6 &&
    e.hp < 0.64 * e.max &&
    e.mode !== 'sow' &&
    !e.hives.length &&
    intel(g, p) &&
    !g.raidEvent
  ) {
    e.forwardNest = true
    e.nestOwed = true
    const x = p.x < 256 ? 430 : 82
    layHive(g, e, p, x, intel(g, p).air > 0.4 ? 181 : 71, a)
  }
  const s = progress(e)
  switch (e.mode) {
    case 'idle':
      e.y = towards(e.y, 91 + sin(e.time * 5) * 11, dt * 75)
      if (e.cd > 0) return
      {
        const r = intel(g, p)
        e.flight = ['sow', 'stinger', 'comb']
        if (r) {
          const roll = decide(g, e, 'flight')
          const first =
            r.kicks > 0.55 || r.stack > 0.6
              ? 'comb'
              : r.drift > 0.48 || r.fire > 4
                ? 'stinger'
                : 'sow'
          if (soloOpening(g)) {
            // Favour the response to the last run but keep both other
            // openings possible, even against a stationary pilot.
            const options = e.flight.filter(move => move !== first)
            const next = roll < 0.54 ? first : options[roll < 0.77 ? 0 : 1]
            e.flight.unshift(...e.flight.splice(e.flight.indexOf(next), 1))
          } else if (roll < 0.81) e.flight.unshift(...e.flight.splice(e.flight.indexOf(first), 1))
          else e.flight.reverse()
          if (e.flight[0] === e.lastMove) e.flight.push(e.flight.shift())
          if (decide(g, e, 'turn') < 0.5) e.flight.push(e.flight.splice(1, 1)[0])
        }
      }
      flight(g, e, p, a)
      break
    case 'sow':
      e.x = mix(e.from, e.side > 0 ? 416 : 96, ease(s))
      e.y = mix(e.sowStart, 91, s) + e.bend * sin(s * PI)
      if (e.laid < e.brood && s >= (e.laid + 0.5) / e.brood) {
        e.laid++
        layHive(g, e, p, e.x, e.y + 34, a)
      }
      if (e.cd > 0) return
      flight(g, e, p, a)
      break
    case 'stinger':
      e.wind = s
      if (e.cd > 0) return
      fan(g, a, e.x, e.y, e.angle, 1, 0, e.phase ? 257 : 211, 6)
      for (const theta of e.forks || []) a.shot(g, e.x, e.y, theta, 228, 5)
      if (++e.volley < 3) {
        sting(g, e, e.volley === 1 ? partner(g, p) || p : p, a, e.phase ? 0.39 : 0.46)
      } else flight(g, e, p, a)
      break
    case 'warnHive':
      e.wind = s
      if (e.cd > 0) return
      enter(e, 'comb', 1.72)
      e.volley = 0
      break
    case 'comb':
      e.y = mix(e.combStart, 91, s) + 89 * sin(s * PI)
      if (e.volley < 3 && s >= e.volley * 0.32) {
        // Stagger the six spokes, leaving generous gaps at melee range.
        fan(
          g,
          a,
          e.x,
          e.y,
          e.angle + PI / 6 + e.spin * e.volley * 0.34,
          6,
          PI / 3,
          e.phase ? 183 : 157,
        )
        e.volley++
      }
      if (e.cd <= 0) flight(g, e, p, a)
      break
  }
}

// Star Reader. Paint a dotted constellation first. Its bright star traverses
// the route from its marked endpoint, then the clock hands become blades.
function sweep(g, e, a) {
  for (const direction of [1, -1]) {
    const reach = direction > 0 ? 285 : 205
    const u = direction * cos(e.angle),
      v = direction * sin(e.angle)
    pain(g, a, e.x, (w) => {
      const x = w.x - e.x,
        y = w.y - e.y,
        t = x * u + y * v
      // A short dead zone at the hub rewards closing in.
      return t >= 45 && t <= reach && abs(x * v - y * u) < 10
    })
  }
}
function windClock(g, e, p, a, opening) {
  const r = intel(g, p)
  e.startAngle = e.angle = aim(e, p)
  e.arc = opening ? 1.26 : e.side * (e.phase ? 1.68 : 1.12)
  if (r) {
    const dest = lead(g, p)
    const rotation = (p.x - e.x) * (dest.y - p.y) - (p.y - e.y) * (dest.x - p.x)
    // Sweep along the pilot's orbit, or toward their usual height when
    // they have stopped moving. The dotted arc commits to the direction.
    const d = Math.sign(rotation) || Math.sign((p.x - e.x) * (r.air > 0.45 ? -1 : 1)) || e.side
    e.arc =
      (abs(e.arc) + (partner(g, p) ? 0.83 : lateStop(g) ? 0.41 : 0)) *
      d *
      (decide(g, e, 'orbit') < 0.8 ? 1 : -1)
    signal(g, e, e.arc > 0 ? 'CLOCKWISE' : 'REVERSE')
  }
  windUp(g, e, a, 'dial', opening ? 0.76 : 1.01)
  prepareField(g, e, p, a, 'stars')
}
function sealChart(g, e, chart) {
  const r = intel(g, g.players[chart.id])
  if (!r) return
  const points = chart.route
  const [x, y] = points.at(-1)
  // A small knot left by camping becomes a line towards the center.
  // The whole new line is visible throughout the seal warning.
  if (r.stationary > 0.58 && points.every(([u, v]) => hypot(u - x, v - y) < 42)) {
    chart.cut = true
    chart.route = points.map((_, i) => [
      x + (x < 256 ? 1 : -1) * 88 * (1 - i / max(1, points.length - 1)),
      y,
    ])
  } else if (decide(g, e, 'start') < (r.drift > 0.45 ? 0.76 : 0.29)) {
    // Draw and test the same array. In a forward trace the start of
    // the run is lit first, then the star chases the pilot's route.
    chart.forward = true
    chart.route.reverse()
  }
}
function oracle(g, e, p, dt, a) {
  const s = progress(e)
  switch (e.mode) {
    case 'idle':
      // Keep the usual arrival pause. The flight to the center gives
      // away a clock opening before its marked arc starts winding up.
      if (e.clockFirst) {
        e.x = towards(e.x, 256, dt * 180)
        e.y = towards(e.y, 126, dt * 86)
        if (e.cd <= 0) {
          e.clockFirst = false
          windClock(g, e, p, a, false)
        }
        return
      }
      if (e.opener) {
        e.opener = false
        const r = intel(g, p)
        if (!r || decide(g, e, 'start read') >= 0.12 + 0.63 * r.drift) {
          windClock(g, e, p, a, true)
          return
        }
      }
      e.y = towards(e.y, 113 + 18 * sin(e.time * 2.3), dt * 100)
      e.x = towards(e.x, e.side > 0 ? 389 : 123, dt * 178)
      if (e.cd > 0) return
      e.charts = g.players.filter((w) => w.hp > 0).map((w) => ({ id: w.id, route: [] }))
      if (intel(g, p)) signal(g, e, 'TRACKING')
      windUp(g, e, a, 'read', lateStop(g) ? 1.21 : 1.65)
      prepareField(g, e, p, a, 'stars')
      break
    case 'read':
      e.wind = s
      for (const chart of e.charts) {
        const who = g.players[chart.id]
        if (who?.hp > 0) chart.route.push([who.x, who.y])
      }
      e.x = towards(e.x, 256, dt * 160)
      e.y = towards(e.y, 128, dt * 86)
      if (e.cd <= 0) {
        e.charts = e.charts.filter((chart) => chart.route.length)
        for (const chart of e.charts) sealChart(g, e, chart)
        if (intel(g, p))
          signal(
            g,
            e,
            e.charts.some((c) => c.cut)
              ? 'STAR CUT'
              : e.charts.some((c) => c.forward)
                ? 'CHASE'
                : 'RETRACE',
          )
        windUp(g, e, a, 'seal', 0.74)
      }
      break
    case 'seal':
      if (e.cd > 0) return
      enter(e, 'retrace', lateStop(g) ? 1.21 : 1.65)
      a.sound?.(g, 'dash', p.x)
      break
    case 'retrace':
      for (const chart of e.charts) {
        const i = floor((1 - s) * (chart.route.length - 1))
        const [x, y] = chart.route[i]
        chart.at = i
        chart.tail = partner(g, p) ? min(i + 14, chart.route.length - 1) : i
        pain(g, a, x, (w) => {
          for (let j = i; j <= chart.tail; j++) {
            const [u, v] = chart.route[j]
            if (hypot(w.x - u, w.y - v) < 17) return true
          }
          return false
        })
        if (e.phase && s > 0.42 && !chart.fired) {
          chart.fired = true
          fan(g, a, x, y, atan2(e.y - y, e.x - x), 3, 0.42, 108, 3)
        }
      }
      if (e.cd > 0) return
      e.side *= -1
      windClock(g, e, p, a, false)
      break
    case 'dial':
      e.wind = s
      if (e.cd <= 0) {
        a.sound?.(g, 'rail', e.x)
        enter(e, 'hands', 1.32)
      }
      break
    case 'hands':
      e.angle = e.startAngle + ease(s) * e.arc
      sweep(g, e, a)
      if (e.cd <= 0) {
        crew(g, e, a, 'mole', e.side > 0 ? 60 : 450, 236)
        enter(e, 'eclipse', 1.17)
      }
      break
    case 'eclipse':
      if (e.cd <= 0) enter(e, 'idle', lateStop(g) ? 0.37 : 1.1)
      break
  }
}

function shardHeight(e) {
  return 95 * ease(min(1, progress(e) * 5, (1 - progress(e)) * 2.4))
}
function rev(g, e, p, a) {
  e.face = e.x > 256 ? -1 : 1
  windUp(g, e, a, 'rev', e.opener ? 0.72 : e.phase ? 0.76 : 0.94)
  e.opener = false
  a.warn(g, e.x, e.y, e.face < 0 ? 6 : 506, 201, e.cd)
  if (intel(g, p)) signal(g, e, 'LOW DRILL')
  prepareField(g, e, p, a, 'quartz')
}
function dig(g, e, p, a) {
  const r = intel(g, p)
  const forecast = r && (r.drift > 0.35 || abs(r.dx) > 37)
  e.from = e.x
  e.dest = clamp(forecast ? R(lead(g, p, 0.9).x) : p.x, 42, 470)
  windUp(g, e, a, 'tunnel', 1.12)
  e.face = e.dest > 256 ? -1 : 1
  if (r) signal(g, e, forecast ? 'CUT OFF' : 'BURROW')
  prepareField(g, e, p, a, 'quartz')
}
function drill(g, e, p, dt, a) {
  const s = progress(e)
  if (e.jet && (e.jet.t -= dt) <= 0) {
    fan(g, a, e.jet.x, 243, -PI / 2, 1, 0, 240, 6)
    e.jet = null
  }
  switch (e.mode) {
    case 'idle':
      if (e.cd > 0) return
      {
        const r = intel(g, p)
        e.tunnelFirst = !!(r && decide(g, e, 'burrow') < 0.12 + 0.66 * r.air + 0.21 * r.drift)
      }
      if (e.tunnelFirst) dig(g, e, p, a)
      else rev(g, e, p, a)
      e.opener = false
      break
    case 'rev':
      e.wind = s
      if (e.cd <= 0) {
        e.from = e.x
        enter(e, 'charge', e.phase ? 0.92 : 1.18)
        if (lateStop(g)) {
          // The bore vents behind it, leaving the front half open for a jump.
          const r = intel(g, p)
          const where = r && r.air > 0.4 ? clamp(e.face * (lead(g, p).x - e.x), 62, 158) : 86
          e.jet = { x: e.x + e.face * where, t: 0.93 }
          a.warn(g, e.jet.x, 243, e.jet.x, 32, e.jet.t)
        }
        a.sound?.(g, 'dash', e.x)
      }
      break
    case 'charge':
      e.x = mix(e.from, e.face < 0 ? 59 : 453, s)
      pain(g, a, e.x, (w) => abs(w.x - e.x - e.face * 19) < 51 && w.y > 169)
      if (e.cd <= 0) {
        enter(e, 'jam', 1.31)
        if (partner(g, p) || lateStop(g)) prepareField(g, e, p, a, 'quartz')
        a.impact?.(g, 5, 0.052)
        a.sound?.(g, 'slam', e.x)
        a.burst?.(g, e.x + e.face * 47, 209, gold, 18)
      }
      break
    case 'jam':
      if (!e.exhaust && s > 0.14) {
        e.exhaust = true
        const r = intel(g, p)
        const origin = { x: e.x - e.face * 42, y: 232 }
        const dest = r && r.air > 0.4 ? lead(g, p) : { x: e.face < 0 ? 510 : 2, y: 232 }
        e.exhaustAngle = aim(origin, dest)
        a.warn(
          g,
          origin.x,
          232,
          origin.x + cos(e.exhaustAngle) * 530,
          232 + sin(e.exhaustAngle) * 530,
          0.7,
        )
        if (r) signal(g, e, r.air > 0.4 ? 'HIGH VENT' : 'LOW VENT')
      }
      if (e.exhaust === true && s > 0.69) {
        e.exhaust = 'fired'
        fan(g, a, e.x - e.face * 42, 232, e.exhaustAngle, 1, 0, 245, 7)
      }
      if (e.cd <= 0) {
        e.exhaust = false
        if (e.tunnelFirst) enter(e, 'idle', 0.37)
        else dig(g, e, p, a)
      }
      break
    case 'tunnel':
      // Even at the bottom of the dive, the armored canopy is above deck
      // and takes ordinary damage. The marked exit never tracks a dodging pilot.
      e.wind = s
      e.x = mix(e.from, e.dest, ease(s))
      e.y = 201 + 30 * min(1, s * 3)
      if (e.cd <= 0) {
        enter(e, 'erupt', 1.25)
        a.sound?.(g, 'blast', e.x)
        a.impact?.(g, 4)
      }
      break
    case 'erupt':
      e.y = mix(231, 201, s) - 126 * sin(s * PI)
      pain(g, a, e.x, (w) => abs(w.x - e.x) < 38 && abs(w.y - e.y) < 46)
      if (s > 0.47 && !e.splinter) {
        e.splinter = true
        fan(g, a, e.x, e.y, PI / 2, e.phase ? 5 : 3, 0.5, 129, 5)
      }
      if (e.cd > 0) return
      e.splinter = false
      {
        const r = intel(g, p)
        e.caveIn = !!(r && decide(g, e, 'crystals') < 0.08 + 0.86 * r.air)
        if (r) signal(g, e, e.caveIn ? 'CAVE IN' : 'FISSURE')
      }
      e.lanes = columns(g, p, e.phase ? 95 : 138)
      windUp(g, e, a, 'fissure', 0.94)
      break
    case 'fissure':
      e.wind = s
      if (e.cd > 0) return
      enter(e, 'shards', 1.11)
      a.sound?.(g, 'slam', e.x)
      a.impact?.(g, 3)
      break
    case 'shards':
      for (const x of e.lanes)
        pain(
          g,
          a,
          x,
          (w) => abs(w.x - x) < 18 && (e.caveIn ? 280 - w.y : w.y) > 241 - shardHeight(e),
        )
      if (e.cd <= 0) {
        crew(g, e, a, 'mole', e.x > 256 ? 66 : 446, 236)
        e.from = e.x
        enter(e, 'return', 0.88)
      }
      break
    case 'return':
      e.x = mix(e.from, e.from > 256 ? 434 : 78, ease(s))
      if (e.cd <= 0) {
        if (e.tunnelFirst) rev(g, e, p, a)
        else enter(e, 'idle', 0.37)
      }
      break
  }
}
const minds = { kraken: diver, queen, oracle, digger: drill }
export function stepOutside(g, e, p, dt, attack) {
  if (!p || !e.hp || dt <= 0) return
  if (e.mode === 'idle' || g.show || e.mode === 'show') e.field = null
  if (g.show || e.mode === 'show') return
  if (!e.cued) {
    e.cued = true
    e.opener = lateStop(g)
    if (e.kind === 'oracle' && soloOpening(g) && intel(g, p))
      e.clockFirst = decide(g, e, 'orbitFirst') < 0.48
    if (e.opener && e.kind === 'oracle') {
      e.x = 256
      e.y = 126
    }
    e.span = e.cd = max(dt, opening(g, p, 0.94))
    e.side = 1
    e.time = 0
    e.hives = []
    e.hiveID = 0
    e.charts = []
    e.lanes = []
  }
  if (e.hp < e.max * 0.51 && e.phase === 0) {
    e.phase = 1
    attack.burst?.(g, e.x, e.y, gold, 14)
    attack.sound?.(g, 'whistle', e.x)
    attack.impact?.(g, 3)
  }
  const x = e.x,
    y = e.y
  e.time += dt
  e.cd -= dt
  fieldTick(g, e, attack, dt)
  minds[e.kind](g, e, p, dt, attack)
  e.vx = (e.x - x) / dt
  e.vy = (e.y - y) / dt
  e.speed = clamp(hypot(e.vx, e.vy) / 460, 0, 1)
}
// All sprite edges stay on the 512 x 288 display grid. Convex facets
// and hand-placed 1px glints are layered back to front for each mechanism.
const brass = '#d67b32',
  honey = '#ffcc58',
  copper = '#914034',
  rust = '#602641'
const shade = '#382746',
  steel = '#746080',
  chrome = '#95d3dc',
  foam = '#d5ffff',
  sky = '#44cbfd'
const violet = '#8251db',
  pink = '#ff6499',
  wine = '#9c254c',
  tomato = '#ff6336'
const alertCol = (t) => (floor(t * 10) % 2 ? gold : red)
function plate(c, col, ...xy) {
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < xy.length; i += 2) {
    xy[i] = R(xy[i])
    xy[i + 1] = R(xy[i + 1])
    lo = min(lo, xy[i + 1])
    hi = max(hi, xy[i + 1])
  }
  c.fillStyle = col
  for (let y = lo; y <= hi; y++) {
    let left = Infinity,
      right = -Infinity
    for (let i = 0, j = xy.length - 2; i < xy.length; j = i, i += 2) {
      const v = xy[i + 1],
        w = xy[j + 1]
      if (y < min(v, w) || y > max(v, w) || v === w) continue
      const x = R(xy[i] + ((xy[j] - xy[i]) * (y - v)) / (w - v))
      left = min(left, x)
      right = max(right, x)
    }
    if (left <= right) c.fillRect(left, y, right - left + 1, 1)
  }
}
function oval(c, x, y, w, h, col) {
  w = max(1, R(w))
  h = max(1, R(h))
  x = R(x)
  y = R(y)
  c.fillStyle = col
  for (let j = -h; j <= h; j++) {
    const half = R(w * Math.sqrt(1 - (j * j) / ((h + 0.18) * (h + 0.18))))
    c.fillRect(x - half, y + j, half * 2 + 1, 1)
  }
}
function mirror(c, x, y, face, draw) {
  c.save()
  c.translate(R(x), R(y))
  c.scale(face, 1)
  draw()
  c.restore()
}
function bolt(c, x, y, col = cream) {
  block(c, x - 2, y - 1, 5, 3, dark)
  block(c, x - 1, y - 2, 3, 5, dark)
  block(c, x - 1, y - 1, 3, 3, copper)
  block(c, x - 1, y - 1, 2, 2, col)
}
function glint(c, x, y, w, col = cream) {
  block(c, x - w, y, 2 * w + 1, 1, col)
  block(c, x, y - w, 1, 2 * w + 1, col)
  block(c, x - 1, y - 1, 3, 3, col)
}
function diamond(c, x, y, w, h, col) {
  plate(c, col, x - w, y, x, y - h, x + w, y, x, y + h)
}
// Each chevron keeps a continuous outline, even against bright quartz
// or foam. A cave-in flips this whole rail with its collision geometry.
function lane(c, x, top, w, t, waiting = false) {
  const color = waiting ? gold : red
  const stride = 18
  const shift = floor(t * (waiting ? 27 : 54)) % stride
  block(c, x - w, top, 2 * w, 244 - top, '#ff37422b')
  for (let y = 231 - shift; y >= top; y -= stride) {
    if (waiting && y > 198) continue
    for (const d of [-1, 1]) line(c, x - 2, y - 1, x + d * 5 - 2, y + 4, dark, 4)
    for (const d of [-1, 1]) line(c, x - 1, y, x + d * 5 - 1, y + 5, color, 2)
    if (!waiting) block(c, x - 1, y, 2, 2, cream)
  }
  block(c, x - w, 238, 2 * w, 6, dark)
  block(c, x - w + 2, 240, 2 * w - 4, 2, color)
}
// The gold second rank gathers at the nozzle until the first throw.
function harpoonLane(c, x, t, waiting = false) {
  lane(c, x, 42, 16, t, waiting)
}
function harpoon(c, x, y, t) {
  const h = 244 - y
  if (h < 4) return
  const w = min(8, floor(h * 0.27))
  block(c, x - w, y + 2, w * 2, h - 2, dark)
  block(c, x - w + 2, y + 7, w * 2 - 4, h - 7, violet)
  for (let v = y + 18; v < 242; v += 9) {
    block(c, x - w, v, w * 2, 8, dark)
    block(c, x - w + 2, v + 1, w * 2 - 4, 6, '#644278')
    block(c, x - w + 3, v + 1, 2, 5, chrome)
    block(c, x + w - 4, v + 2, 2, 3, rust)
    block(c, x - 1, v + 2, 2, 3, red)
  }
  plate(c, dark, x, y - 5, x + 12, y + 16, x, y + 22, x - 12, y + 16)
  plate(c, red, x, y - 2, x + 9, y + 15, x, y + 18, x - 9, y + 15)
  plate(c, cream, x, y - 2, x - 7, y + 13, x - 1, y + 10)
  block(c, x - 8, y + 18, 17, 3, copper)
  glint(c, x, y + 12, 3, alertCol(t))
}
function sea(c, e, t) {
  if (e.mode === 'bubbles') {
    for (const x of e.lanes) {
      const waiting = e.secondWave?.includes(x)
      harpoonLane(c, x, t, waiting)
      if (waiting) {
        ring(c, x, 219, 10, gold, 2)
        ring(c, x, 219, 5, gold, 2)
      }
      for (const d of [-1, 1]) {
        const u = (t * 1.6 + d * 0.25 + 1) % 1
        ring(c, x + d * 13, 237 - 48 * u, 2, foam)
      }
    }
  } else if (e.mode === 'harpoons') {
    for (const x of e.lanes) {
      if (e.secondWave?.includes(x) && e.span - e.cd < 0.34) {
        harpoonLane(c, x, t, true)
        ring(c, x, 219, 5 + R(18 * (0.34 - e.span + e.cd)), gold, 2)
      } else harpoon(c, x, 244 - tendrilHeight(e, x), t)
    }
  } else if (e.mode === 'valve') {
    const y = e.highTide ? 158 : 186
    // The overhead spray lands first, just seven pixels above high
    // tide. Leave the future waterline cool until the spray clears.
    const next = e.field?.kind === 'spray'
    const color = next ? sky : e.cd > 0.36 ? gold : red
    for (let x = 0; x < 512; x += 16) {
      block(c, x, y - 1, 11, 4, dark)
      block(c, x + 1, y, 9, 2, color)
    }
    // Bubbles rise to the actual high-water mark before the surge.
    for (let i = 0; i < 16; i++) {
      const u = (t * 1.4 + i * 0.37) % 1
      ring(c, 16 + i * 32 + 3 * sin(t * 4 + i), 240 + (y - 237) * u, 2 + i % 2, foam)
    }
  } else if (e.mode === 'flood') {
    const y = tideLevel(e)
    block(c, 0, y, 512, 246 - y, '#2d2a71bb')
    for (let i = 0; i < 512; i += 4) {
      const h = R(sin(t * 8 + i / 9) * 2)
      block(c, i, y + h, 4, 7, sky)
      block(c, i, y + h, 4, 2, foam)
      if (i % 16 === 0) {
        block(c, i, y + 12 + 3 * h, 7, 1, sky)
        ring(c, i + 9, y + 11 + ((t * 38 + i * 7) % 58), 2, chrome)
      }
    }
  }
}
// Flexible suction arms made from overlapping armored carriers.
function arm(c, t, id, spread) {
  let joints = []
  for (let i = 0; i <= 11; i++) {
    const s = i / 11
    const a = s * (id === 0 ? 1.08 : 1.55) * PI
    const x = (id === 0 ? 14 : 22) + s * (id === 0 ? 20 : 39) + sin(a - 1.5) * 9
    const y =
      (id === 0 ? 15 : 5) + s * (id === 0 ? 40 : 7) + sin(a + t * 3 + id) * s * 14 + sin(a) * 18
    joints.push({ x: x + s * spread, y, r: 7 - floor(s * 4) })
  }
  for (const [i, { x, y, r }] of joints.entries()) disk(c, x, y, r + 2, dark)
  for (const [i, { x, y, r }] of joints.entries()) {
    disk(c, x, y, r, '#76345c')
    disk(c, x + 1, y - 2, max(1, r - 1), i % 3 === 0 ? brass : '#be4557')
    block(c, x - 1, y - r - 1, 3, 2, i % 3 === 0 ? cream : pink)
    if (i % 2 === 0) disk(c, x - 2, y + r - 1, 2, chrome)
  }
}
export function drawValve(c, t, color = mint) {
  for (let i = 0; i < 5; i++) {
    const a = t * 3 + (i * circle) / 5
    line(c, -1, 1, 19 * cos(a), 1 + 19 * sin(a), color, 3)
  }
  disk(c, 0, 2, 6, dark)
  disk(c, 0, 2, 4, color)
  ring(c, -1, 1, 20, color, 3)
}
function bell(c, e, t, who, players) {
  const x = e.x,
    y = e.y,
    flash = e.flash > 0.69
  const light = flash ? cream : e.phase ? tomato : honey
  const blink = sin(t * 2.3) < -0.983 ? 3 : e.mode === 'vent' ? 10 : 15
  const grn = '#0d759c'
  for (const side of [-1, 1])
    mirror(c, x, y, side, () => {
      arm(c, t + side * 0.17, 0, e.wind * 5)
      arm(c, t + side * 0.24, 1, e.wind * 11)
      block(c, 30, -8, 14, 22, dark)
      block(c, 31, -5, 11, 15, copper)
      block(c, 38, -5, 3, 14, brass)
      for (let v = -8; v < 14; v += 6) block(c, 37, v, 6, 2, light)
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.8 + i * 0.34) % 1
        ring(c, 42 + 4 * cos(u * 6), -11 - u * 35, i + 1, chrome)
      }
    })
  mirror(c, x, y, 1, () => {
    // Diver's helmet, iron neck seal, beaten-copper brow and brass porthole.
    block(c, -11, -48, 23, 16, dark)
    block(c, -7, -46, 15, 12, brass)
    block(c, -12, -47, 25, 4, dark)
    block(c, -10, -46, 21, 2, light)
    plate(
      c,
      dark,
      -37,
      8,
      -35,
      -15,
      -23,
      -30,
      -11,
      -36,
      12,
      -36,
      27,
      -28,
      36,
      -13,
      38,
      14,
      30,
      31,
      -29,
      31,
    )
    plate(
      c,
      flash ? cream : rust,
      -34,
      9,
      -32,
      -14,
      -21,
      -28,
      -10,
      -33,
      11,
      -33,
      24,
      -26,
      33,
      -12,
      35,
      13,
      26,
      27,
      -29,
      27,
    )
    plate(c, copper, -31, -12, -20, -26, -8, -31, 11, -31, 28, -20, 32, -8, 23, 0, -21, 0)
    plate(c, light, -31, -13, -20, -26, -9, -32, 10, -32, 18, -28, -9, -28, -20, -23)
    block(c, -23, 27, 47, 10, dark)
    block(c, -20, 29, 41, 5, copper)
    block(c, -19, 29, 27, 2, light)
    for (let u = -15; u <= 15; u += 5) block(c, u, 29, 2, 6, dark)
    for (let i = 0; i < 3; i++) block(c, -12 + i * 10, -32, 5, 7, dark)
    disk(c, 0, 2, 29, dark)
    disk(c, 0, 2, 26, flash ? cream : brass)
    disk(c, 0, 1, 25, light)
    disk(c, 0, 2, 22, copper)
    for (let i = 0; i < 10; i++) bolt(c, 24 * cos((i * PI) / 5), 2 + 24 * sin((i * PI) / 5), cream)
    disk(c, 0, 2, 20, dark)
    disk(c, 0, 2, 17, '#372448')
    oval(c, 2, 6, 14, 11, grn)
    const dx = clamp((who.x - e.x) / 36, -6, 6),
      dy = clamp((who.y - e.y) / 29, -4, 4)
    oval(c, dx, dy + 2, 10, blink, flash ? cream : e.phase ? red : sky)
    oval(c, dx, dy + 2, 5, blink * 0.73, dark)
    block(c, dx - 5, dy - 3, 3, 4, cream)
    plate(c, foam, -14, -6, -9, -13, -3, -14, -5, -10, -11, -5)
    block(c, 10, 12, 3, 2, chrome)
    if (e.mode === 'valve') {
      // The wheel and boot change together, just like the later flood latch.
      const ready = e.mark > 0 && !(e.kickHeat > 0) && players.some(p =>
        p.hp && p.target === e.uid && p.springs && !p.kickHeld && p.dashCD <= 0.075)
      drawValve(c, t, ready ? mint : gold)
      disk(c, 0, 2, 15, dark)
      kickStamp(c, 0, 2, t, ready, 2)
    } else if (e.mode === 'vent') {
      for (let i = 0; i < 7; i++) {
        const u = (t * 2 + i / 7) % 1
        ring(c, (i % 2 ? 1 : -1) * u * 14, -47 - u * 25, 1 + R(u * 4), foam)
      }
    }
  })
}
export function pod(c, h, t) {
  const x = h.x,
    y = h.y
  const glow = h.hit > 0 ? cream : h.life - h.t < 0.53 ? alertCol(t) : honey
  for (let i = 0; i < 2; i++) {
    const u = (t * 1.4 + i / 2) % 1
    block(c, x - 3 + i * 7, y + 12 + u * 10, 2, 3, honey)
  }
  plate(c, dark, x - 13, y - 7, x, y - 15, x + 13, y - 7, x + 13, y + 7, x, y + 15, x - 13, y + 7)
  plate(c, glow, x - 10, y - 6, x, y - 12, x + 10, y - 6, x + 10, y + 6, x, y + 12, x - 10, y + 6)
  plate(c, copper, x - 8, y - 5, x, y - 9, x + 8, y - 5, x + 8, y + 5, x, y + 9, x - 8, y + 5)
  oval(c, x, y + 1, 6, 7, dark)
  if (h.silk) {
    // The line's anchor can be shot even after the strand goes live.
    bullseye(c, x, y, true)
  } else {
    const lift = sin(t * 11)
    block(c, x - 4, y - 3 + lift, 3, 4, glow)
    block(c, x + 2, y - 3 + lift, 3, 4, glow)
  }
  block(c, x - 10, y - 20, 21, 4, dark)
  block(c, x - 9, y - 19, max(1, 19 * (1 - h.t / h.life)), 2, glow)
  if (h.sting != null) {
    const u = cos(h.sting),
      v = sin(h.sting)
    line(c, x + u * 9, y + v * 9, x + u * 20, y + v * 20, dark, 6)
    line(c, x + u * 9, y + v * 9, x + u * 20, y + v * 20, alertCol(t), 3)
    const left = h.release ? (h.release - h.t) / 0.77 : 1 - h.t / 0.68
    ring(c, x, y, 15 + R(8 * max(0, left)), red)
  }
  if (h.pips === 1) {
    line(c, x - 10, y + 3, x - 3, y + 5, dark, 2)
    line(c, x - 3, y + 5, x - 1, y + 12, dark, 2)
  }
}
function wing(c, t, side) {
  const flap = sin(t * 33)
  const top = R(-29 - 18 * flap),
    tip = 49 - 10 * flap
  const edge = '#9b91ef'
  mirror(c, 5, -6, side, () => {
    plate(
      c,
      dark,
      1,
      0,
      tip - 22,
      top - 3,
      tip - 5,
      top - 4,
      tip + 4,
      top + 4,
      tip + 4,
      top + 15,
      tip - 12,
      top + 21,
      10,
      5,
    )
    plate(
      c,
      edge,
      3,
      0,
      tip - 22,
      top,
      tip - 6,
      top - 1,
      tip + 1,
      top + 5,
      tip + 1,
      top + 14,
      tip - 10,
      top + 18,
      10,
      3,
    )
    plate(c, foam, 4, 0, tip - 22, top, tip - 6, top - 1, tip + 1, top + 5, tip - 6, top + 8)
    line(c, 7, 1, tip - 2, top + 6, chrome)
    line(c, 7, 1, tip - 13, top + 18, chrome)
    const lo = 11 + flap * 11
    plate(c, dark, 5, 0, 32, lo - 7, 40, lo - 2, 35, lo + 10, 24, lo + 11, 13, lo + 5)
    plate(c, edge, 9, 2, 32, lo - 4, 37, lo - 1, 33, lo + 7, 25, lo + 9)
    line(c, 11, 3, 34, lo + 5, cream)
  })
}
function empress(c, e, t, who) {
  for (const h of e.hives || [])
    if (e.hp > 0 && h.silk) {
      const { u, v, len, span, live } = h.silk
      const x = h.x + len * u,
        y = h.y + len * v
      if (live) {
        line(c, h.x - 9, h.y - 9, x - 9, y - 9, dark, 19)
        line(c, h.x - 7, h.y - 7, x - 7, y - 7, red, 15)
        line(c, h.x - 2, h.y - 2, x - 2, y - 2, cream, 5)
      } else {
        const q = h.t / span
        // Draw two fine edges at the exact hit distance. Keep the
        // space between them transparent for the pilots and platforms.
        for (const d of [-13, 13]) {
          line(c, h.x - v * d, h.y + u * d, x - v * d, y + u * d, '#ff738baa')
        }
        const col = q > 0.7 ? red : gold
        for (let j = 0; j < len; j += 12) {
          const l = min(j + 6, len)
          line(c, h.x + u * j, h.y + v * j, h.x + u * l, h.y + v * l, dark, 4)
          line(c, h.x + u * j, h.y + v * j, h.x + u * l, h.y + v * l, col, 2)
        }
        const end = q * len
        glint(c, h.x + u * end, h.y + v * end, 5, cream)
        ring(c, h.x, h.y, 16 + R(15 * (1 - q)), col, 2)
      }
    }
  if (e.hp > 0) for (const h of e.hives || []) pod(c, h, t)
  const x = e.x,
    y = e.y,
    f = e.flash > 0.69,
    glow = f ? foam : e.phase ? red : honey
  if (e.mode === 'warnHive') {
    for (let i = 0; i < 6; i++) {
      const a = e.angle + PI / 6 + ((i - 2.5) * PI) / 3
      for (let r = 39; r < 94; r += 9) disk(c, x + cos(a) * r, y + sin(a) * r, 1, alertCol(t))
    }
  }
  mirror(c, x, y, who.x > x ? -1 : 1, () => {
    // Long wing before the bee's body, short wing behind the abdomen.
    wing(c, t, -1)
    wing(c, t, 1)
    const bob = R(sin(t * 6) * 4)
    const lift = e.mode === 'stinger' ? R(e.wind * 6) : 0
    mirror(c, 11, 6 + bob + lift, 1, () => {
      plate(c, dark, -12, 0, -4, -16, 17, -13, 26, -6, 31, 9, 27, 20, 15, 24, -4, 21)
      plate(c, shade, -9, 1, -2, -13, 15, -10, 24, -5, 28, 9, 24, 18, 14, 21, -2, 18)
      plate(c, brass, 10, -10, 18, -8, 24, 0, 25, 9, 21, 18, 12, 21, 16, 10, 16, 0)
      plate(c, glow, 10, -10, 18, -8, 23, -2, 16, 2)
      plate(c, glow, -3, -10, 5, -12, 10, -3, 11, 6, 6, 18, -1, 18, 2, 5)
      plate(c, dark, 21, 17, 35, 9, 43, 27)
      plate(c, cream, 26, 17, 34, 13, 39, 23)
      block(c, 31, 16, 4, 2, glow)
    })
    for (const j of [0, 1, 2]) {
      const u = 9 + j * 6,
        h = 31 + R(3 * sin(9 * t + j))
      line(c, u - 2, 10, u - 10, h - 6, dark, 3)
      line(c, u - 10, h - 6, u - 17, h, dark, 3)
      line(c, u - 9, h - 5, u - 13, h - 2, honey)
    }
    // Gold epaulettes on black enamel. Separate foreleg recoils with the sting.
    disk(c, 0, 4, 20, dark)
    disk(c, 1, 3, 16, f ? cream : shade)
    plate(c, dark, -8, 1, 5, -12, 17, -9, 22, 4, 6, 14, -6, 11)
    plate(c, brass, -4, 0, 5, -9, 15, -6, 18, 3, 6, 11, -3, 9)
    plate(c, glow, -4, 0, 5, -9, 15, -6, 18, 3, 13, 3, 4, 0)
    bolt(c, 8, 2)
    const jx = -20 - lift,
      jy = 13 + R(sin(t * 5) * 2)
    line(c, -13, 6, jx, jy, dark, 8)
    line(c, jx, jy, jx - 13, jy - 2, dark, 8)
    line(c, jx + 2, jy + 2, jx - 12, jy, glow, 3)
    disk(c, jx + 3, jy + 3, 5, dark)
    disk(c, jx + 3, jy + 3, 3, copper)
    block(c, jx - 14, jy - 3, 6, 11, dark)
    block(c, jx - 14, jy, 2, 5, cream)
    if (e.mode === 'stinger') glint(c, jx - 18, jy + 2, 2 + R(lift * 0.7), glow)
    // Two arched feelers, high crown and a slanted compound eye.
    mirror(c, -12, -10, 1, () => {
      for (let side of [-1, 1]) {
        const ax = 27 * side,
          ay = -26 + side * R(sin(7 * t) * 3)
        line(c, side * 10, -6, ax, ay, dark, 3)
        disk(c, ax + 1, ay + 1, 4, dark)
        disk(c, ax + 1, ay, 2, glow)
      }
      plate(c, dark, -23, -5, -16, -17, 2, -21, 15, -13, 20, -1, 14, 12, 0, 17, -19, 11)
      plate(c, f ? cream : brass, -20, -5, -14, -15, 1, -18, 13, -11, 17, -1, 12, 10, 0, 14, -16, 9)
      plate(c, glow, -20, -5, -14, -15, 1, -18, 13, -11, 17, -1, -5, -4)
      plate(c, dark, -20, -6, -9, -9, 12, -3, 4, 9, -15, 10, -21, 4)
      plate(c, e.phase ? sky : pink, -18, -3, -12, -4, 0, -1, -5, 5, -14, 6)
      block(c, -13, -2, 3, 6, cream)
      block(c, -8, 0, 1, 3, cream)
      plate(c, dark, -19, 7, -13, 10, -17, 17)
      plate(c, cream, -18, 9, -15, 10, -17, 13)
      bolt(c, 10, 1)
      for (let i = -1; i <= 1; i++) {
        const ax = 2 + 14 * i,
          ay = i === 0 ? -36 : -27
        plate(c, dark, ax - 10, -14, ax, ay, ax + 9, -14)
        plate(c, glow, ax - 6, -14, ax, ay + 5, ax + 5, -14)
        disk(c, ax, ay, 3, dark)
        disk(c, ax, ay, 1, pink)
      }
      block(c, -14, -16, 32, 7, dark)
      block(c, -13, -15, 30, 3, honey)
      diamond(c, 2, -14, 6, 7, dark)
      diamond(c, 2, -14, 4, 5, red)
      block(c, 1, -17, 2, 3, cream)
    })
  })
}
function star(c, x, y, r, col) {
  diamond(c, x, y, r + 2, R(r * 0.4) + 2, dark)
  diamond(c, x, y, R(r * 0.4) + 2, r + 2, dark)
  diamond(c, x, y, r, R(r * 0.4), col)
  diamond(c, x, y, R(r * 0.4), r, col)
  glint(c, x, y, R(r * 0.3))
}
export function clockFace(c, e, t, preview = true) {
  if (e.hp <= 0) return
  if (e.mode === 'read' || e.mode === 'seal' || e.mode === 'retrace') {
    for (const { route, at, tail } of e.charts || []) {
      const end = at ?? route.length - 1
      if (end < 0) continue
      let prev = null
      for (let i = 0; i <= end; i += 3) {
        const v = route[i]
        if (!prev || hypot(v[0] - prev[0], v[1] - prev[1]) > 9) {
          if (prev && hypot(v[0] - prev[0], v[1] - prev[1]) < 32)
            line(c, prev[0], prev[1], v[0], v[1], dark)
          disk(c, v[0], v[1], 3, dark)
          disk(c, v[0], v[1], 2, e.mode === 'read' ? pink : gold)
          prev = v
        }
      }
      const [x, y] = route[end]
      if (e.mode === 'read') ring(c, x, y, 15, pink)
      if (e.mode === 'seal') {
        ring(c, x, y, 14 + R(9 * (1 - progress(e))), alertCol(t))
        // Preview the actual playback order, including reversed paths
        // and straight cuts, before the damaging star starts moving.
        if (preview) {
          const [u, v] = route[floor((1 - progress(e)) * end)]
          disk(c, u, v, 5, dark)
          star(c, u, v, 5, gold)
        }
      }
      if (e.mode === 'retrace') {
        for (let j = tail; j > end; j -= 2) {
          const [u, v] = route[j]
          disk(c, u, v, 15, '#ff265756')
          star(c, u, v, 6, pink)
        }
        star(c, x, y, 15, red)
      }
    }
  }
  if (e.mode === 'hands' || e.mode === 'dial') {
    ring(c, e.x, e.y, 44, mint, 2)
    for (const d of [-1, 1]) {
      const reach = d > 0 ? 285 : 205
      const u = d * cos(e.angle),
        v = d * sin(e.angle)
      if (e.mode === 'dial') {
        // The still hand marks the start. Run a single highlight round
        // the existing arc in the actual direction of the upcoming sweep.
        const lead = R(16 * progress(e))
        for (let i = 45; i <= reach; i += 10) {
          const x = e.x + u * i, y = e.y + v * i
          disk(c, x, y, 3, dark)
          disk(c, x, y, 2, e.cd < 0.3 ? red : gold)
        }
        for (let j = 0; j < 17; j++) {
          const ang = e.angle + e.arc * (j / 16)
          const x = e.x + cos(ang) * d * 73,
            y = e.y + sin(ang) * d * 73
          disk(c, x, y, j === lead ? 5 : 3, dark)
          disk(c, x, y, j === lead ? 4 : 2, j === lead ? cream : j < lead ? gold : pink)
        }
      } else {
        const x = e.x + u * reach,
          y = e.y + v * reach
        line(c, e.x - 4, e.y - 4, x - 4, y - 4, dark, 9)
        line(c, e.x - 2, e.y - 2, x - 2, y - 2, red, 5)
        line(c, e.x, e.y, x, y, cream, 2)
        for (let i = 60; i < reach; i += 31) diamond(c, e.x + u * i, e.y + v * i, 3, 3, honey)
        star(c, x, y, 8, honey)
      }
    }
  }
}
let clockRim
const stars = []
function clockStar(c, x, y, k) {
  diamond(c, x, y, k ? 7 : 4, k ? 9 : 4, dark)
  diamond(c, x, y, k ? 5 : 2, k ? 7 : 2, k ? honey : brass)
}
function drawRim(c, x, y) {
  disk(c, x, y, 36, dark)
  disk(c, x, y, 33, copper)
  disk(c, x, y, 31, honey)
  disk(c, x, y, 29, dark)
  disk(c, x, y, 27, '#3a2a79')
}
function astral(c, e, t, who) {
  clockFace(c, e, t)
  const gl = e.flash > 0.68 ? cream : e.phase ? pink : '#80ecff'
  const f = e.flash > 0.68 ? foam : violet
  mirror(c, e.x, e.y, 1, () => {
    // A gold orrery rotates independently behind the hood. The open eye
    // follows the closest pilot while both hands are out.
    const sprites = typeof document !== 'undefined' || globalThis.OffscreenCanvas
    const roll = t * (e.phase ? 1 : 0.51)
    for (let i = 0; i < 12; i++) {
      const a = (i * circle) / 12 + roll,
        x = cos(a) * 37,
        y = sin(a) * 37
      const k = i % 3 === 0
      if (sprites) {
        const star = (stars[+k] ??= canvas(15, 19, (s) => clockStar(s, 7, 9, k)))
        c.drawImage(star, R(x) - 7, R(y) - 9)
      } else clockStar(c, x, y, k)
    }
    if (sprites) {
      clockRim ??= canvas(73, 73, (s) => drawRim(s, 36, 36))
      c.drawImage(clockRim, -36, -36)
    } else drawRim(c, 0, 0)
    for (let i = 0; i < 24; i++) {
      const u = cos((i * PI) / 12 + roll),
        v = sin((i * PI) / 12 + roll)
      line(c, u * 30, v * 30, u * 25, v * 25, i % 2 ? brass : cream, 2)
    }
    for (let d of [-1, 1])
      mirror(c, 0, 0, d, () => {
        // Carved mantle, star inlay and free-floating knuckles.
        plate(c, dark, 2, 10, 18, 5, 29, 12, 36, 35, 22, 29, 12, 43)
        plate(c, f, 6, 13, 18, 9, 26, 14, 32, 30, 20, 24, 14, 37)
        line(c, 12, 17, 16, 31, honey, 2)
        line(c, 26, 18, 29, 26, pink, 2)
        const xp = 43 + R(e.wind * 5),
          yp = 9 + R(6 * sin(t * 3 + d))
        diamond(c, xp, yp, 9, 13, dark)
        diamond(c, xp, yp, 6, 10, brass)
        diamond(c, xp, yp - 1, 4, 7, gl)
        for (let i = 0; i < 3; i++) {
          const h = yp - 20 + abs(i - 1) * 4
          block(c, xp - 8 + 6 * i, h, 5, 11, dark)
          block(c, xp - 7 + 6 * i, h + 2, 3, 7, i === 1 ? cream : gold)
        }
        plate(c, dark, 3, -9, 13, -18, 29, -25, 24, -5, 6, 9)
        plate(c, brass, 6, -8, 14, -16, 26, -21, 21, -6, 8, 4)
        plate(c, honey, 6, -8, 14, -16, 26, -21, 17, -10)
      })
    diamond(c, 0, 21, 11, 23, dark)
    diamond(c, 0, 21, 8, 18, f)
    diamond(c, 0, 21, 5, 14, gl)
    diamond(c, 0, 20, 2, 8, cream)
    diamond(c, 0, -20, 14, 26, dark)
    diamond(c, 0, -20, 10, 20, violet)
    diamond(c, 0, -24, 7, 14, gold)
    diamond(c, 0, -24, 4, 10, dark)
    diamond(c, 0, -24, 2, 6, pink)
    const h = e.mode === 'eclipse' ? 17 : 12
    oval(c, 0, 0, 24, h + 4, dark)
    oval(c, 0, 0, 21, h + 1, f)
    oval(c, 0, 0, 19, h, gl)
    oval(c, 0, 0, 15, h - 3, foam)
    const dx = R(clamp((who.x - e.x) * 0.066, -7, 7)),
      dy = R(clamp((who.y - e.y) * 0.04, -4, 4))
    disk(c, dx, dy, 10, dark)
    disk(c, dx, dy, 7, e.phase ? wine : '#521f82')
    star(c, dx, dy, e.mode === 'eclipse' ? 10 : 6, gl)
    block(c, dx - 6, dy - 7, 3, 3, cream)
  })
}
function quartz(c, x, y, lean, w, col) {
  const body = 244 - y,
    m = x + lean * body
  plate(c, dark, x - w, 245, x - w, 245 - body * 0.5, m, y, x + w, 245 - body * 0.54, x + w, 245)
  plate(
    c,
    col,
    x - w + 2,
    244,
    x - w + 3,
    245 - body * 0.47,
    m,
    y + 5,
    x + w - 3,
    245 - body * 0.52,
    x + w - 2,
    244,
  )
  plate(c, cream, m, y + 5, x - w + 3, 245 - body * 0.47, x - 2, 245 - body * 0.32)
  plate(c, wine, x - 2, 245 - body * 0.32, x + w - 3, 245 - body * 0.52, x + w - 2, 244)
}
function boreWarnings(c, e, t) {
  if (e.hp <= 0) return
  if (e.mode === 'rev' || e.mode === 'charge') {
    const y = 168
    const charging = e.mode === 'charge'
    const dir = e.face, from = charging ? e.from : e.x
    const span = charging ? e.span : e.phase ? 0.92 : 1.18
    const to = dir < 0 ? 59 : 453
    const elapsed = charging ? span - e.cd : -e.cd
    // The nose is 70 pixels ahead of the axle. Lift the old arrows at
    // the next section of rail instead of pinning them to the cab.
    const nose = e.x + dir * 70
    for (let x = 4; x <= 504; x += 14) {
      if ((x - nose) * dir <= 0) continue
      block(c, x - 1, y - 1, 10, 4, dark)
      block(c, x, y, 8, 2, charging ? cream : e.cd < 0.35 ? red : gold)
    }
    const crest = mix(from, to, (elapsed + 0.84) / span) + dir * 70
    risingRail(c, crest, 202)
  } else if (e.mode === 'tunnel') {
    lane(c, e.dest, 39, 38, t)
  }
}
function drillBit(c, t, col) {
  // The front of the cab points left. Offset rows form a traveling screw.
  plate(c, dark, -26, -20, -33, -20, -73, 0, -33, 20, -26, 20)
  plate(c, steel, -32, -18, -68, 0, -32, 18)
  plate(c, chrome, -32, -18, -65, 0, -32, 3)
  plate(c, foam, -32, -16, -61, -1, -32, -5)
  const offset = floor(t * 42) % 9
  for (let j = 0; j < 5; j++) {
    const x = -30 - j * 9 - offset
    if (x < -64) continue
    const h = R((69 + x) * 0.46)
    line(c, x - 3, -h - 2, x + 3, h - 2, dark, 4)
    line(c, x - 4, -h - 2, x + 2, h - 2, col, 2)
    line(c, x - 3, -h + 1, x - 2, -h + 3, cream, 2)
  }
  block(c, -36, -22, 10, 45, dark)
  block(c, -34, -20, 7, 41, brass)
  for (let i = 0; i < 7; i++) {
    const y = -20 + ((i * 6 + offset) % 37)
    block(c, -34, y, 7, 3, i % 2 ? col : copper)
  }
}
export function drawRadiator(c, x, y, hot) {
  block(c, x - 9, y - 13, 19, 26, dark)
  for (let j = 0; j < 5; j++) {
    block(c, x - 6, y + j * 4 - 10, 13, 3, hot ? cream : tomato)
    block(c, x - 5, y + j * 4 - 9, 9, 1, hot ? mint : gold)
  }
}
function excavator(c, e, t, who) {
  boreWarnings(c, e, t)
  const lamp = e.flash > 0.68 ? cream : e.phase ? tomato : honey
  const hot = e.mode === 'jam'
  const fast = e.mode === 'charge' || e.mode === 'rev' || e.mode === 'erupt'
  const spin = t * (fast ? 3 : 1)
  c.save()
  c.beginPath()
  c.rect(0, 20, 512, 225)
  c.clip()
  mirror(c, e.x, e.y, -e.face, () => {
    if (e.mode === 'erupt' || e.mode === 'tunnel') c.rotate(PI / 2)
    // Caterpillar track with nickel rollers and separate treads.
    plate(c, dark, -36, 20, -29, 10, 32, 10, 44, 20, 44, 30, 35, 42, -26, 42, -36, 34)
    block(c, -30, 14, 66, 25, shade)
    block(c, -30, 16, 68, 20, steel)
    block(c, -31, 18, 71, 17, dark)
    for (let i = 0; i < 4; i++) {
      const x = -24 + 18 * i
      disk(c, x, 27, 8, steel)
      disk(c, x, 27, 6, shade)
      disk(c, x, 27, 3, copper)
      line(c, x - 1, 26, x + 5 * cos(-spin * 5) - 1, 26 + 5 * sin(-spin * 5), honey, 2)
      bolt(c, x, 27)
    }
    for (let i = 0; i < 8; i++) {
      const x = -27 + ((i * 8 + floor(spin * 41)) % 64)
      block(c, x, 37, 6, 3, i % 3 === 1 ? steel : shade)
    }
    for (let u of [15, 31]) {
      const h = u === 15 ? -37 : -47
      block(c, u - 4, h, 11, 33, dark)
      block(c, u - 2, h, 7, 33, steel)
      block(c, u, h, 2, 25, chrome)
      block(c, u - 6, h - 5, 15, 10, dark)
      block(c, u - 4, h - 3, 11, 3, brass)
      if (fast || hot)
        for (let j = 0; j < 4; j++) {
          const f = (t * 2.2 + j * 0.25) % 1
          const x = u + 1 + R(f * 12),
            y = h - 6 - 22 * f,
            r = R(4 * f) + 1
          disk(c, x, y, r, hot ? foam : steel)
        }
    }
    plate(c, dark, -32, -17, -19, -31, 10, -31, 25, -20, 37, -18, 45, -9, 45, 16, -33, 16)
    plate(
      c,
      e.flash > 0.68 ? cream : rust,
      -29,
      -15,
      -16,
      -28,
      8,
      -28,
      22,
      -17,
      35,
      -16,
      42,
      -8,
      42,
      11,
      -29,
      11,
    )
    plate(
      c,
      e.flash > 0.68 ? cream : '#dd4334',
      -29,
      -14,
      -16,
      -26,
      8,
      -26,
      20,
      -15,
      34,
      -15,
      40,
      -9,
      40,
      -2,
      -26,
      -2,
    )
    plate(c, dark, -27, -19, -16, -34, 6, -34, 15, -12, -27, -10)
    plate(c, '#1d5674', -23, -21, -14, -31, 3, -31, 10, -15, -23, -13)
    plate(c, sky, -21, -21, -14, -30, -5, -30, -13, -19)
    plate(c, foam, -21, -21, -14, -30, -10, -30, -18, -21)
    block(c, -12, -28, 2, 13, dark)
    block(c, -21, -38, 33, 6, dark)
    block(c, -19, -37, 30, 3, tomato)
    block(c, -15, -34, 20, 1, brass)
    block(c, -6, -45, 9, 7, dark)
    block(c, -4, -43, 5, 4, fast ? alertCol(t) : red)
    if (fast) glint(c, -2, -42, 6, honey)
    // Amber grille and single cutting eye.
    block(c, -26, -12, 31, 17, dark)
    plate(c, lamp, -23, -8, -2, -7, -7, -1, -23, 1)
    block(c, -22, -7, 9, 5, cream)
    block(c, -26, 6, 35, 9, copper)
    for (let j = 0; j < 5; j++) line(c, -25 + 7 * j, 13, -21 + 7 * j, 7, dark, 3)
    block(c, -29, 13, 72, 5, dark)
    block(c, -27, 14, 69, 2, brass)
    for (let j = 0; j < 4; j++) block(c, 10 + j * 5, -10, 3, 8, dark)
    // The radiator glows when an impact has jammed the drill.
    drawRadiator(c, 39, 2, hot)
    if (hot) {
      for (let i = 0; i < 5; i++) glint(c, 30 + sin(t * 9 + i) * 14, cos(t * 13 + i) * 16, 2, mint)
    }
    disk(c, 17, 5, 8, dark)
    disk(c, 17, 5, 6, brass)
    bolt(c, 17, 5, chrome)
    drillBit(c, spin, hot ? mint : lamp)
    if (hot)
      for (let i = 0; i < 6; i++) {
        const u = (t * 2 + i / 6) % 1
        block(c, -51 + u * 27, -5 - 62 * u + 45 * u * u, 3, 3, alertCol(t + i * 0.25))
      }
  })
  // The ceiling row is the same crystal profile reflected about y=140,
  // exactly matching the collision transform.
  if (e.caveIn) {
    c.translate(0, 280)
    c.scale(1, -1)
  }
  // Keep the cave-in tell in front of the cab even if the player hugs its rear.
  if (e.hp > 0 && e.mode === 'fissure') {
    for (const x of e.lanes) lane(c, x, 146, 18, t)
  } else if (e.hp > 0 && e.mode === 'shards') {
    const size = shardHeight(e)
    if (size > 7)
      for (const x of e.lanes) {
        for (const d of [-1, 1]) quartz(c, x + d * 8, 243 - size * 0.56, d * 0.19, 8, pink)
        quartz(c, x, 244 - size, 0, 11, red)
        glint(c, x - 3, 251 - size, 3)
      }
  }
  c.restore()
}
const art = { kraken: bell, queen: empress, oracle: astral, digger: excavator }
function fieldArt(c, f, t) {
  const q = min(1, f.age / f.lead),
    color = f.live ? cream : q > 0.72 ? red : gold
  const wash = f.live ? '#ff244987' : '#ff294835'
  if (f.kind === 'stars') {
    // The safe disk and the swept outer edge use the same origin and
    // radius for the entire collapse, even while the orrery moves.
    for (let y = 32; y < 244; y += 4) {
      const half = R(Math.sqrt(f.r * f.r - (y + 2 - f.y) ** 2))
      for (const d of [-1, 1]) {
        const x = f.x + d * half
        block(c, d < 0 ? 0 : x, y, 256 - half, 4, wash)
        block(c, x - 2, y, 5, 4, dark)
        block(c, x - 1, y, 3, 4, color)
      }
    }
    for (const d of [-1, 1]) {
      for (const y of [69, 126, 183]) {
        const x = f.x + d * (Math.sqrt(f.r * f.r - (y - f.y) ** 2) + max(0, 1 - q) * 72)
        star(c, x, y, 5, color)
      }
      const x = 256 + d * (f.r - 14)
      for (const m of [-1, 1]) line(c, x, f.y, x + 6 * d, f.y + m * 5, mint, 2)
    }
  } else if (f.kind === 'honey') {
    for (const h of f.cells) {
      const { x, y } = h
      disk(c, x, y, f.r, wash)
      ring(c, x - 1, y - 1, f.r, dark, 3)
      ring(c, x, y, f.r, color)
      for (let j = 0; j < 6; j++) {
        const angle = (j * PI) / 3
        const r = f.r * (1 - q * 0.88)
        const u = x + cos(angle) * r,
          v = y + sin(angle) * r
        diamond(c, u, v, 5, 5, dark)
        diamond(c, u, v, 4, 4, color)
        diamond(c, u, v, 2, 2, brass)
      }
      if (f.live) {
        for (let j = 0; j < 6; j++) {
          const rad = (PI / 3) * j
          line(c, x, y, x + cos(rad) * f.r, y + sin(rad) * f.r, cream, 2)
        }
      }
    }
  } else if (f.kind === 'spray') {
    block(c, 0, 32, 512, f.y - 32, f.live ? '#0759cfba' : wash)
    for (let x = 0; x < 512; x += 12) {
      block(c, x, f.y - 2, 10, 4, dark)
      block(c, x + 1, f.y - 1, 8, 2, color)
      const y = 32 + (f.y - 32) * q
      block(c, x, y, 12, 5, sky)
      block(c, x, y, 10, 2, foam)
      ring(c, x + 5, y - 8, 2, foam)
    }
  } else if (f.kind === 'hooks') {
    for (const x of f.lanes) {
      if (f.live) harpoon(c, x, f.tip, t)
      else harpoonLane(c, x, t)
    }
  } else if (f.kind === 'tide') {
    block(c, 0, f.y, 512, 245 - f.y, f.live ? '#0759cfba' : wash)
    for (let x = 0; x < 512; x += 12) {
      block(c, x, f.y - 2, 10, 4, dark)
      block(c, x + 1, f.y - 1, 8, 2, color)
      const y = f.y + (244 - f.y) * (1 - q)
      block(c, x, y, 12, 5, sky)
      block(c, x, y, 10, 2, foam)
      ring(c, x + 5, y + 8, 2, foam)
    }
  } else if (f.kind === 'quartz') {
    for (const x of f.lanes) {
      const half = f.width
      block(c, x - half, 32, 2 * half, 212, wash)
      for (const side of [-1, 1])
        for (let y = 39; y < 244; y += 12) {
          block(c, x + half * side - 1, y, 3, 8, dark)
          block(c, x + half * side, y + 1, 1, 6, color)
        }
      if (f.live) {
        block(c, x - half, 32, half * 2, f.tip - 32, '#88295ea8')
        for (const d of [-1, 0, 1]) {
          const u = x + half * d * 0.64
          plate(c, dark, u - 10, 32, u + 10, 32, u + 9, f.tip - 10, u, f.tip + 2, u - 9, f.tip - 10)
          plate(c, red, u - 8, 32, u + 8, 32, u + 7, f.tip - 12, u, f.tip, u - 7, f.tip - 12)
          line(c, u, 32, u, f.tip, cream, 2)
        }
      } else {
        const y = 40 + (1 - q) * 21
        for (const d of [-1, 0, 1]) {
          const u = x + half * d * 0.64
          diamond(c, u, y, 9, 15, dark)
          diamond(c, u, y, 7, 13, color)
          glint(c, u - 2, y - 2, 2, cream)
        }
        for (let y = 77; y < 238; y += 38) {
          const v = y + R(16 * q)
          for (const d of [-1, 1]) line(c, x - 1, v - 1, x + d * 5 - 1, v - 6, dark, 4)
          for (const d of [-1, 1]) line(c, x, v, x + d * 5, v - 5, color, 2)
        }
      }
    }
  }
}
export function drawOutside(c, g, e, t) {
  const who = g.players.find((p) => p.hp > 0) || g.players[0]
  c.save()
  if (e.hp <= 0) c.globalAlpha = clamp(g.finish, 0, 0.6)
  // The rising water must never tint its own submerged hook warnings.
  // Keep the overhead spray behind the separate high-water mark.
  if (e.kind === 'kraken' && e.mode === 'flood') sea(c, e, t)
  if (e.hp > 0 && e.field && !g.show && !['idle', 'show'].includes(e.mode))
    fieldArt(c, e.field, t)
  if (e.kind === 'kraken' && e.mode !== 'flood') sea(c, e, t)
  art[e.kind](c, e, t, who, g.players)
  c.restore()
}
