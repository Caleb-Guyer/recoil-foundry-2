import { markBacklash } from './backlash.js'
import { clamp, mint, gold, red } from './ink.js'

const { min, max, sin, abs, hypot, PI, round } = Math
const unit = (v) => clamp(v, 0, 1)
const ease = (v) => v * v * (3 - 2 * v)
const mix = (a, b, u) => a + (b - a) * u
const living = (g) => g.players.filter((p) => p.hp > 0)
const distance = (a, b) => hypot(a.x - b.x, a.y - b.y)
const seat = (p) => 1 << p.id
const near = (q, p) => distance(q, p) < (q.type === 'ingot' ? 57 : 64)

// A private stream survives a JSON checkpoint. Cosmetic particles, builds
// and the number of times a pilot fires don't decide the next attack.
function roll(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function setupLoopBoss(g, e) {
  const s = (g.loopBoss = {
    kind: e.kind,
    uid: e.uid,
    seed: (g.seed ^ Math.imul(g.level, 3449) ^ Math.imul(g.loop || 1, 345679)) >>> 0,
    age: 0,
    turn: 0,
    seals: 6,
    parries: 0,
    misses: 0,
    speed: 0.96 + (g.difficulty ?? 1) * 0.045 + min(0.06, max(0, (g.loop || 1) - 1) * 0.02),
    patterns: [0, 1, 2, 0, 1, 2],
    difficulty: g.difficulty ?? 1,
    loop: g.loop || 1,
  })
  if (s.loop === 1) {
    if (roll(s) < 0.5) [s.patterns[3], s.patterns[4]] = [1, 0]
  } else {
    // One of each attack per phase, with a new order each ride.
    for (const i of [0, 3]) {
      const deck = [0, 1, 2]
      for (let j = 0; j < 3; j++)
        s.patterns[i + j] = deck.splice(Math.floor(roll(s) * deck.length), 1)[0]
    }
    if (s.patterns[2] === s.patterns[3])
      [s.patterns[3], s.patterns[4]] = [s.patterns[4], s.patterns[3]]
  }
  e.loopBoss = true
  e.stored = 0
  e.mark = 0
  begin(g, e, s)
  return s
}

function begin(g, e, s) {
  s.t = 0
  s.start = { x: e.x, y: e.y }
  s.answered = 0
  s.contact = 0
  s.phase = e.phase = s.seals <= 3 ? 1 : 0
  s.finished = false
  const pilots = living(g)
  const focus = pilots[s.turn % pilots.length]
  const side = (s.side = focus.x < 256 ? 1 : -1)
  s.pattern = s.patterns[s.turn % 6]
  s.lock = (s.turn ? 0.64 : 0.96) + roll(s) * 0.18
  s.launch = s.lock + (s.phase ? 0.96 : 1.14) + roll(s) * 0.16
  s.perch = s.kind === 'kestrel' ? 256 + side * 175 : 256 + side * 155
  s.aim = focus.id
  s.targets = []
  s.hazards = []
  s.armed = s.echo = false
  s.follow = null
  s.locked = false
  if (s.kind === 'kestrel') {
    s.move = ['claw', 'feather', 'dive'][s.pattern]
    s.end = s.launch + (s.phase ? 2.52 : 2.26)
    s.height = 86 + roll(s) * 34
  } else {
    s.move = ['pour', 'wheel', 'tide'][s.pattern]
    s.land = s.launch + (s.move === 'wheel' ? 1.14 : 0.68)
    s.cool = s.land + (s.phase ? 0.78 : 0.92)
    s.end = s.cool + (s.phase ? 1.66 : 1.92)
    s.height = 197
    s.spread = 52 + round(roll(s) * 12)
  }
  e.mode = 'wind'
  e.wind = 0
  preview(g, s)
}

// A marked pilot can change where the strike lands, but not once the
// warning turns solid. Merge nearby props so the picture stays legible.
function preview(g, s) {
  const pilots = living(g)
  const p = pilots.find((p) => p.id === s.aim) || pilots[0]
  const partners = [p, ...pilots.filter((q) => q !== p)]
  const targets = []
  for (const q of partners) {
    const x = clamp(q.x + clamp(q.vx * (s.phase ? 0.28 : 0.1), -56, 56), 40, 472)
    const y = clamp(q.y + clamp(q.vy * 0.14, -25, 25), 48, 221)
    const dir = -s.side
    if (s.kind === 'kiln') {
      // The King must never conceal a challenge behind his own feet.
      const stop = s.side > 0 ? clamp(x, 68, s.perch - 84) : clamp(x, s.perch + 84, 444)
      if (targets.some((b) => abs(b.to - stop) < 146)) continue
      const origin = s.move === 'wheel' ? 256 - dir * 237 : s.perch - s.side * 44
      targets.push({
        type: 'ingot',
        owner: q.id,
        from: origin,
        to: stop,
        x: origin,
        y: s.move === 'wheel' ? 219 : 169,
        r: s.spread,
      })
    } else if (s.move === 'dive') {
      targets.push({
        type: 'dive',
        owner: q.id,
        from: s.perch,
        to: 512 - s.perch,
        x: s.perch,
        y: s.height,
        level: y,
        aim: x,
        start: s.launch,
        duration: 1.06,
        r: 32,
      })
      break // One bird. The return swoop picks the other pilot.
    } else if (s.move === 'claw') {
      if (targets.some((b) => abs(b.to - x) < 100)) continue
      targets.push({
        type: 'claw',
        owner: q.id,
        from: s.perch,
        to: x,
        x: s.perch,
        y: s.height + 12,
        level: y,
        start: s.launch,
        duration: 1.68,
        r: 27,
      })
    } else {
      if (targets.some((b) => abs(b.level - y) < 64)) continue
      const from = s.perch
      targets.push({
        type: 'feather',
        owner: q.id,
        from,
        to: 256 + dir * 246,
        x: from,
        y: s.height,
        level: y,
        start: s.launch + targets.length * 0.26,
        duration: 1.02,
        r: 23,
        bend: 0,
      })
    }
  }
  s.targets = targets
}

// Both the warning dots and contact test use this path. The winch drops
// vertically before scraping back along the rail. Wing blades climb or
// descend on the rebound. The actual Kestrel rolls through its own dive.
export function wingPoint(q, u) {
  u = unit(u)
  if (q.type === 'claw') {
    if (u < 0.46) return { x: q.to, y: mix(38, 219, ease(u / 0.46)) }
    const k = ease((u - 0.46) / 0.54)
    return { x: mix(q.to, q.from, k), y: 219 - sin(k * PI) * 9 }
  }
  const x = mix(q.from, q.to, u)
  if (q.type === 'feather')
    return { x, y: mix(q.level, q.endY ?? q.level, u) - sin(PI * u) * q.bend }
  // A shallow hooked trajectory still reaches both edge positions, with
  // the target's current altitude at the point of closest approach.
  const d = unit(abs(x - q.aim) / 280)
  return { x, y: mix(q.level, 103, ease(d)) }
}
function lockWing(s) {
  for (const q of s.targets) {
    if (q.type === 'feather') q.bend = s.phase ? (q.level > 146 ? 1 : -1) * (24 + roll(s) * 30) : 0
    if (q.type === 'dive') q.to = 256 - s.side * 227
    const pos = wingPoint(q, 0)
    q.x = pos.x
    q.y = pos.y
  }
}

// Damage is genuine and never discarded, even when a boss's whole life
// is already striped. One well-played response can release one section.
// Neither a billion damage in one volley nor standing still to regenerate
// can remove the remaining mechanical locks.
export function loopBossDamage(g, e, dmg, p, src, a) {
  const s = g.loopBoss
  // The resolver may have applied frost before calling us. This volley
  // was already priced on impact, so don't multiply it a second time.
  if (src === 'loopBreak') return min(e.hp, s.release || 0)
  if (!(dmg > 0) || s.finished) return 0
  if (e.stored < e.hp) {
    e.stored = min(e.hp, e.stored + dmg)
    e.flash = 1
    if (!(e.hitT > 0)) {
      a.sound(g, 'hit', e.x)
      e.hitT = 0.12
    }
    if (p) s.credit = p.id
  }
  return 0
}

function place(e, x, y, dt) {
  e.vx = (x - e.x) / dt
  e.vy = (y - e.y) / dt
  e.x = x
  e.y = y
}

function touch(g, s, q, p, a, power = 1) {
  const mask = seat(p)
  if (q.hit & mask) return
  q.hit = (q.hit || 0) | mask
  // Invulnerability can save a heart, but a clean pass means actually
  // evading the steel. A timed dash counts as an intentional dodge.
  if (!p.dash) s.contact |= mask
  markBacklash(g, s, p, a)
  a.hurt(g, p, q.x, power)
}

function canSend(s, q, p) {
  if (q.sent != null || q.finished || !p.hp) return false
  if (q.type === 'ingot') return s.t >= s.cool && s.t < s.end && near(q, p)
  return s.t >= q.start - 0.15 && s.t < q.start + q.duration && near(q, p)
}

function send(g, s, q, p, a, kick) {
  if (kick) {
    p.springs--
    p.dashCD = 0.46
    p.kickBuf = p.target = 0
    a.counter(g, p)
  } else {
    p.vy = -208
    p.ground = false
    p.slam = false
    p.cut = true
    p.airJump = 0
  }
  if (q.type === 'dive' && !q.extra) for (const r of s.targets) if (r.extra) r.finished = true
  q.sent = s.t
  q.owner = p.id
  q.launchX = q.x
  q.launchY = q.y
  const paired = a.teamReturn(g, s, p)
  if (!(s.answered & seat(p))) a.mend(g, p, paired)
  s.answered |= seat(p)
  s.parries++
  s.credit = p.id
  a.sound(g, 'kick', q.x)
  a.ring(g, q.x, q.y, 26, mint)
  if (paired) g.fx.at(-1).paired = true
  a.burst(g, q.x, q.y, mint, 8)
}
function closestProp(s, p) {
  let best
  for (const q of s.targets)
    if (canSend(s, q, p) && (!best || distance(q, p) < distance(best, p))) best = q
  return best
}
export function kickLoopBoss(g, p, a) {
  const s = g.loopBoss
  if (!s || s.finished || !s.locked || !p.hp || !p.springs || p.dashCD > 0) return false
  const best = closestProp(s, p)
  if (best) {
    send(g, s, best, p, a, true)
    return true
  }
  // Simultaneous auto-kicks on the same prop cost one spring.
  return !p.directAim && s.targets.some((q) => q.sent === s.t && near(q, p))
}

function returnProp(g, e, s, q, a) {
  const u = unit((s.t - q.sent) / 0.42)
  if (q.type !== 'dive') {
    q.x = mix(q.launchX, e.x, u)
    q.y = mix(q.launchY, e.y, u) - sin(PI * u) * min(48, q.launchY - 29)
  } else {
    // A parry throws the bird back along its own flight path.
    q.x = mix(q.launchX, q.from, ease(u))
    q.y = mix(q.launchY, s.height, ease(u))
    place(e, q.x, q.y, a.dt)
  }
  if (u >= 1) {
    q.finished = true
    a.sound(g, 'slam', e.x)
    a.ring(g, e.x, e.y, 35, mint)
    a.burst(g, e.x, e.y, gold, 13)
    a.impact(g, 3, 0.03)
    e.flash = 1
  }
}

// The return direction, altitude and launch delay are committed as the
// outbound flight starts. A caught projectile has no second hitbox.
function trail(g, e, s, a) {
  const crew = living(g)
  const initial = s.targets[0]
  const pilot = crew.find((p) => p.id !== initial.owner) || crew[0]
  if (s.move === 'claw') {
    // In the second phase a wing knife crosses the snagging chains.
    if (!s.phase) return
    const level = pilot.y > 164 ? 194 : clamp(pilot.y, 58, 145)
    s.targets.push({
      type: 'feather',
      from: s.perch,
      to: 256 - s.side * 242,
      owner: pilot.id,
      x: s.perch,
      y: level,
      level,
      bend: 0,
      start: s.launch + 1.16,
      duration: 1.03,
      r: 23,
      extra: true,
    })
  } else if (s.move === 'feather') {
    for (const q of s.targets) {
      q.rebound = {
        type: 'feather',
        from: q.to,
        to: 256 + s.side * 244,
        owner: q.owner,
        x: q.to,
        y: q.level,
        level: q.level,
        endY: s.phase ? clamp(258 - q.level, 50, 218) : q.level,
        bend: -q.bend,
        start: q.start + 1.29,
        duration: 0.93,
        r: q.r,
        extra: true,
      }
    }
  } else if (s.phase && initial.sent == null) {
    const level = clamp(pilot.y, 48, 220)
    const q = {
      type: 'dive',
      from: initial.to,
      to: 256 + s.side * 227,
      owner: pilot.id,
      aim: pilot.x,
      level,
      start: s.launch + 1.42,
      duration: 1.02,
      r: initial.r,
      extra: true,
    }
    Object.assign(q, wingPoint(q, 0))
    s.targets.push(q)
  }
  a.sound(g, 'warning', e.x)
}

// No extra warning for the first demonstration. Later the bird drops
// a ring of barbs at the pilot's last position. The king drives a low
// shock across the deck as his cast cools. Neither can be auto-cleared
// by bullet eaters. The warning and the impact own the same shape.
function pressure(g, e, s, a) {
  const t = s.t
  const hard = s.difficulty >= 2 || s.loop > 1
  if (!s.phase && (!hard || s.turn === 0)) return
  if (s.kind === 'kestrel') {
    const double = hard && (s.phase || (s.loop >= 3 && s.turn >= 2))
    const at = !double && (s.move === 'claw' || s.turn % 2) ? s.launch + 0.16 : s.lock
    // Unfold a fresh set of barbs on the rebound. The first set has
    // already gone off, and the return is telegraphed from scratch.
    const echo = double && !s.echo && t >= s.launch + 0.85
    if ((!s.armed && t >= at) || echo) {
      s.armed = true
      if (echo) s.echo = true
      for (const p of living(g)) {
        if (s.hazards.some((q) => !q.spent && distance(q, p) < 93)) continue
        const due = t + 1.18 + roll(s) * 0.19
        s.hazards.push({ x: p.x, y: p.y, due, r: hard ? 56 : 45, at: t })
        if (!(hard && (s.phase || s.loop > 1))) break
      }
      a.sound(g, 'warning', e.x)
    }
    for (const q of s.hazards) {
      if (q.spent || t < q.due) continue
      q.spent = true
      a.burst(g, q.x, q.y, red, 10)
      a.ring(g, q.x, q.y, q.r, red)
      a.sound(g, 'blast', q.x)
      for (const p of living(g)) if (distance(q, p) < q.r) touch(g, s, q, p, a, hard ? 2 : 1)
    }
  } else {
    if (!s.armed && t >= s.land - 0.36) {
      s.armed = true
      const dir = roll(s) < 0.55 ? s.side : -s.side
      const from = 256 - dir * 256
      const due = s.cool + 0.12
      const v = hard ? 391 : 341
      s.hazards.push({ x: from, y: 227, from, dir, v, due })
      // On the way back the King double-strikes. Allow a full stock
      // jump and landing between crests, even with the lighter chassis.
      if (hard && s.phase && (s.move !== 'tide' || s.loop > 1)) {
        const delay = s.loop > 1 ? 1.48 + roll(s) * 0.45 : 1.55
        s.hazards.push({ x: from, y: 227, from, dir, v, due: due + delay, extra: true })
      }
      s.end = max(s.end, s.hazards.at(-1).due + 512 / v + 0.16)
      a.sound(g, 'warning', from)
    }
    for (const q of s.hazards) {
      if (t < q.due || q.spent) continue
      if (!q.live) {
        q.live = true
        a.sound(g, 'slam', q.from)
      }
      q.x = q.from + q.dir * (t - q.due) * q.v
      for (const p of g.players)
        if (p.hp && abs(p.x - q.x) < 19 && p.y > 208) touch(g, s, q, p, a, hard ? 2 : 1)
      if (abs(q.x - 256) > 274) q.spent = true
    }
  }
}

function wingStep(g, e, s, a) {
  const t = s.t
  if (t >= s.launch && !s.follow) {
    s.follow = true
    trail(g, e, s, a)
  }
  for (const q of s.targets) {
    if (q.finished) continue
    if (q.sent != null) {
      returnProp(g, e, s, q, a)
      continue
    }
    if (t < q.start) {
      if (q.type === 'dive' && (!q.extra || s.targets[0].finished)) {
        const u = unit((t - s.lock) / (q.start - s.lock))
        place(e, mix(e.x, q.x, u * 0.2), mix(e.y, q.y, u * 0.2), a.dt)
      }
      continue
    }
    if (!q.live) {
      q.live = true
      a.sound(g, 'dash', q.x)
    }
    const u = unit((t - q.start) / q.duration)
    const { x, y } = wingPoint(q, u)
    q.x = x
    q.y = y
    if (q.type === 'dive') {
      place(e, x, y, a.dt)
      e.face = Math.sign(q.to - q.from)
    }
    for (const p of g.players)
      if (p.hp && distance(q, p) < q.r)
        touch(g, s, q, p, a, s.phase && q.type !== 'feather' ? 2 : 1)
    if (u >= 1) {
      q.finished = true
      if (q.rebound) {
        s.targets.push(q.rebound)
        s.end = max(s.end, q.rebound.start + q.rebound.duration)
      } else a.burst(g, x, y, gold, 5)
    }
  }
}

// A fan of hot iron, a rolling mould, and a venting floor use the same
// cooling cue. A player can catch the return on foot or land on top.
export function ingotPoint(s, q, t) {
  if (s.move === 'wheel') {
    const u = unit((t - s.launch) / (s.land - s.launch))
    return { x: mix(q.from, q.to, ease(u)), y: 221 }
  }
  const u = unit((t - s.launch) / (s.land - s.launch))
  return { x: mix(q.from, q.to, u), y: mix(155, 227, u) - sin(PI * u) * 83 }
}

function ironStep(g, e, s, a) {
  const t = s.t
  if (t >= s.launch && !s.follow) {
    s.follow = true
    a.sound(g, 'dash', e.x)
  }
  if (s.move === 'tide' && t >= s.land && t < s.cool) {
    const u = unit((t - s.land) / (s.cool - s.land))
    s.heat = 244 - sin(u * PI) * 57
    for (const p of g.players)
      if (p.hp && p.y + 8 >= s.heat) touch(g, s, s.tide, p, a, s.phase ? 2 : 1)
  } else s.heat = null

  for (const q of s.targets) {
    if (q.finished) continue
    if (q.sent != null) {
      returnProp(g, e, s, q, a)
      continue
    }
    if (t < s.launch) continue
    const { x, y } = ingotPoint(s, q, t)
    q.x = x
    q.y = y
    if (t < s.land) {
      if (s.move === 'wheel') {
        for (const p of g.players) if (p.hp && distance(p, q) < 31) touch(g, s, q, p, a)
      }
      continue
    }
    if (!q.landed) {
      q.landed = true
      a.burst(g, x, 235, gold, 12)
      a.sound(g, 'slam', x)
    }
    if (t < s.cool) {
      if (s.move !== 'tide') {
        const rise = s.move === 'pour' ? 100 : 46
        for (const p of g.players)
          if (p.hp && abs(p.x - x) < q.r && p.y > 244 - rise) touch(g, s, q, p, a, s.phase ? 2 : 1)
      }
      continue
    }
    if (!q.ready) {
      q.ready = true
      a.sound(g, 'select', x)
      a.ring(g, x, y, 25, mint)
    }
    for (const p of g.players)
      if (p.hp && !p.ground && p.vy > 0 && abs(p.x - x) < 30 && p.y >= y - 42 && p.y <= y - 18) {
        send(g, s, q, p, a, false)
        break
      }
  }
}

function bank(g, e, s, a) {
  const caught = !!s.answered
  const evaded = s.kind === 'kestrel' && !s.contact
  const crew = living(g)
  const p = crew.find((p) => p.id === s.credit) || crew[0]
  if (!caught && !evaded) {
    s.misses++
    a.pop(g, e.x, e.y - 37, s.kind === 'kiln' ? 'RECAST' : 'RELOAD', gold)
    return
  }
  const floor = Math.ceil((e.max * (s.seals - 1)) / 6)
  const chunk = e.hp - floor
  const bonus = ((caught ? 0.76 : 0) * e.max) / 6
  const paid = min(chunk, e.stored + bonus)
  if (paid > 0) {
    e.stored = max(0, min(e.hp - paid, e.stored - max(0, paid - bonus)))
    s.release = paid
    a.damage(g, e, paid, p, 'loopBreak')
    s.release = 0
    a.ring(g, e.x, e.y, 43, mint)
    a.sound(g, 'blast', e.x)
    if (e.hp <= floor + 0.00001) s.seals--
  }
}

export function stepLoopBoss(g, e, a) {
  const s = g.loopBoss
  if (!s || s.finished || !g.players.some((p) => p.hp > 0)) return
  const dt = a.dt * s.speed
  s.t += dt
  s.age += a.dt
  e.time += a.dt
  const t = s.t
  const intro = ease(unit(t / s.lock))
  if (!s.locked) {
    preview(g, s)
    place(e, mix(s.start.x, s.perch, intro), mix(s.start.y, s.height, intro), a.dt)
    if (t >= s.lock) {
      s.locked = true
      if (s.kind === 'kestrel') lockWing(s)
      else s.tide = { x: s.perch }
      e.face = -s.side
      a.sound(g, 'warning', e.x)
    }
  }
  e.wind = unit((t - s.lock) / (s.launch - s.lock))
  pressure(g, e, s, a)
  if (!g.players.some((p) => p.hp > 0)) return
  if (s.kind === 'kestrel') wingStep(g, e, s, a)
  else ironStep(g, e, s, a)
  if (!g.players.some((p) => p.hp)) return
  // A successful reversal gets the pilot back into play quickly. Keep a
  // simultaneous partner's turn alive until all visible returns resolve.
  const early =
    s.answered &&
    s.targets.every((q) => q.finished) &&
    t >= s.launch + 1.91 &&
    s.hazards.every((q) => q.spent)
  if (t < s.end && !early) return
  if (s.targets.some((q) => q.sent != null && !q.finished)) return
  bank(g, e, s, a)
  if (!e.hp || !s.seals) {
    s.finished = true
    return
  }
  s.turn++
  begin(g, e, s)
}

export function kickReady(g, q, pilot) {
  const s = g.loopBoss
  if (!s.locked || s.finished) return false
  const ready = (p) => !p.kickHeld && p.springs > 0 && p.dashCD <= 0 && closestProp(s, p) === q
  return pilot ? ready(pilot) : !!g.players?.some(ready)
}

export function loopCue(g, shared = false) {
  const s = g.loopBoss
  if (!s || s.finished) return ''
  if (!shared && s.targets.some(q => kickReady(g, q))) return 'KICK NOW'
  // In co-op the first return doesn't retire the other pilot's ingot.
  const returned = s.answered && s.targets.every(q => q.sent != null || q.finished)
  if (s.hazards.some((q) => !q.spent)) {
    if (s.kind === 'kestrel') return 'LEAVE THE RED RING'
    if (s.t >= s.cool) return returned ? 'JUMP THE WAVE' : 'JUMP THE WAVE / KICK THE INGOT'
  }
  // On a fast parry the bird can still be winding up its first ring.
  // Keep the dodge call until pressure() places that ring on the field.
  const pendingRing = shared && s.kind === 'kestrel' && !s.armed &&
    (s.phase || (s.turn && (s.difficulty >= 2 || s.loop > 1)))
  if (returned && !pendingRing) return 'FIRE'
  if (s.move === 'claw') return s.locked ? 'DODGE THE HOOK OR KICK IT BACK' : 'BAIT THE CLAW'
  if (s.move === 'feather') return 'DODGE OR KICK THE FEATHERS BACK'
  if (s.move === 'dive') return 'JUMP OR KICK THE DIVE'
  // Preview the first return during cooling, before the pilots land.
  // Subsequent shock waves still own the shared instruction.
  if (shared && s.move === 'pour' && !s.hazards.length && s.t >= s.land)
    return 'KICK OR STOMP MINT'
  if (s.t >= s.cool) return 'KICK OR STOMP THE MINT INGOT'
  if (s.move === 'wheel') return 'JUMP THE ROLLING IRON'
  if (s.move === 'tide') return 'JUMP THE MOLTEN FLOOR'
  return s.locked ? 'MOVE AWAY FROM THE POUR' : 'BAIT THE POUR'
}
