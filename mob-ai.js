import { adapt, intel, decide, signal } from './instinct.js'
import { clamp, gold } from './ink.js'
import { burst, sound } from './run.js'
import { tickPatrol, windTime } from './bestiary.js'

// Timings are in simulation seconds. Aiming and movement stop when a tell
// begins. Once a player dodges, the attack cannot turn around to follow.
const tells = { hound: 0.32, bull: 0.66, mole: 0.46, wasp: 0.38, gunner: 0.59, kite: 0.49 }
const waits = { hound: 1.15, bull: 1.72, mole: 1.34, wasp: 1.53, gunner: 1.65, kite: 1.45 }
const reach = { hound: 128, bull: 309, mole: 46, wasp: 289, gunner: 370, kite: 63 }
const veteranReach = { hound: 177, bull: 382, mole: 91, wasp: 328, gunner: 401, kite: 129 }

function leapTell(g, e, attack) {
  let x = e.x,
    y = e.ground
  for (let i = 1; i <= 6; i++) {
    const t = i / 6
    const u = e.x + (e.goal - e.x) * t,
      v = e.ground - e.rise * 4 * t * (1 - t)
    attack.warn(g, x, y, u, v, e.duration / e.rate)
    x = u
    y = v
  }
}

function resetMob(e, delay) {
  e.wind = 0
  e.mode = 'idle'
  e.cd = delay ?? (waits[e.kind] + (e.uid % 4) * 0.06) * (e.elite ? 0.8 : 1)
  e.turn = (e.turn || 0) + 1
}

// Spread idle actors along the deck. Active charges can cross another machine
// but neither a passing ally nor a barrel can knock a locked shot off course.
function steer(g, e, x, y, speed, dt, lo, hi) {
  let vx = clamp((x - e.x) * 3.3, -speed, speed)
  let vy = e.fly ? clamp((y - e.y) * 3.5, -86, 86) : 0
  for (const f of g.foes) {
    if (f === e || f.hp <= 0 || f.boss) continue
    const dx = e.x - f.x,
      dy = e.y - f.y,
      limit = e.r + f.r + 7
    if (Math.abs(dx) >= limit || Math.abs(dy) >= limit) continue
    let dir = Math.sign(dx) || (e.uid > f.uid ? 1 : -1)
    if (e.fly && !f.object) {
      vy += (Math.sign(dy) || (e.uid > f.uid ? 1 : -1)) * (limit - Math.abs(dy)) * 4.5
    } else {
      // An immovable lock or a charging bull can pin a patroller against
      // the edge. Give the patroller the inside lane in that case.
      if (f.object || f.mode !== 'idle' || e.uid > f.uid) {
        if (f.x < lo + limit * 0.62) dir = 1
        if (f.x > hi - limit * 0.62) dir = -1
      }
      vx += dir * (limit - Math.abs(dx)) * 9
    }
  }
  const rate = Math.min(1, dt * 12)
  e.vx += (clamp(vx, -speed, speed) - e.vx) * rate
  e.vy += (clamp(vy, -95, 95) - e.vy) * rate
  e.x = clamp(e.x + dt * e.vx, lo, hi)
  e.y = e.fly ? clamp(e.y + dt * e.vy, 48, 200) : e.ground
}

// Cover the pilot’s last escape or lead their current run. Never
// change the angle, speed or landing point once a warning is drawn.
function route(g, e, p, r, lo, hi) {
  const { abs, sign } = Math
  const old = r.slip && decide(g, e, 'repeat') < 0.7
  const dir = old
    ? r.slip
    : abs(r.direction) > 0.32
      ? sign(r.direction)
      : sign(r.dx) || sign(p.x - e.x) || e.face
  const distance = old ? 69 : clamp(abs(r.dx) * 0.8 + abs(r.direction) * 39, 22, 86)
  const air = r.air > 0.38 || p.y < 145
  const bank = r.kicks > 0.57 || r.stationary > 0.62
  return { old, dir, air, bank, x: clamp(p.x + dir * distance, lo, hi) }
}

function sightPatrol(g, e, p, r, lo, hi) {
  const aim = (x, y) => Math.atan2(clamp(y, 42, 234) - e.y, clamp(x, lo, hi) - e.x)
  const plan = route(g, e, p, r, lo, hi)
  const { air, dir, x, bank, old } = plan
  const q = g.players.find((q) => q !== p && q.hp && q.x >= lo && q.x <= hi)
  const angle = aim(p.x, p.y)
  const mate = q && r.spread > 0.38 && Math.hypot(e.x - q.x, e.y - q.y) > 47
  let cue, other
  if (e.kind === 'gunner') {
    // Aim across an airborne pilot’s descent or close the landing lane.
    const y = air ? (r.dy > 8 ? 206 : p.y - 23) : bank ? 156 : p.y
    e.angle = aim(bank ? p.x : x, y)
    other = mate ? aim(q.x, q.y) : angle
    cue = air ? 'FLAK' : bank ? 'JUMP TRAP' : old ? 'LAST DODGE' : 'LEAD SHOT'
  } else if (e.kind === 'wasp') {
    // Planted feet invite a fork, with a gap down the center. Moving
    // pilots can brake to let a crossing shot pass in front of them.
    if (((bank && !air) || r.stack > 0.48) && Math.hypot(e.x - p.x, e.y - p.y) > 77) {
      e.angle = angle - 0.22
      other = angle + 0.22
      cue = 'SPLIT STING'
    } else {
      e.angle = aim(x, p.y + clamp(r.dy * 0.59, -53, 51))
      other = mate ? aim(q.x, q.y) : angle
      cue = old ? 'LAST DODGE' : 'CUT ACROSS'
    }
  } else {
    // A kite can fire up through hovering pilots, or rake the deck on
    // the side they have been using to get under it.
    e.angle = air ? aim(x, p.y) : aim(x, 232)
    other = mate ? aim(q.x, q.y) : aim(p.x - 44 * dir, air ? p.y : 233)
    cue = air ? 'SKY HOOK' : 'FORK DROP'
  }
  // A pilot repeatedly sitting inside a fork can draw a center shot.
  if (bank && !air && (e.tactic === cue || decide(g, e, 'center') < 0.42)) {
    other = e.angle = angle
    cue = 'DEAD CENTER'
  }
  const diff = other - e.angle
  const fork =
    cue === 'SPLIT STING' ||
    ((e.veteran || e.elite || mate || r.stack > 0.48 || e.kind === 'kite') &&
      !(e.again && e.kind === 'gunner'))
  e.volley = fork && Math.cos(diff) < 0.986 ? [0, diff] : [0]
  if (e.kind !== 'kite') e.face = Math.cos(e.angle) >= 0 ? 1 : -1
  signal(g, e, mate && e.volley.length > 1 && cue !== 'SPLIT STING' ? 'CROSSFIRE' : cue)
}
function lineOfFire(g, e, p, attack, lo, hi, r) {
  const gun = e.kind === 'gunner',
    kite = e.kind === 'kite'
  const lead = gun ? clamp(p.vx * 0.16, -23, 23) : 0
  e.angle = kite
    ? Math.PI / 2 - clamp((p.x - e.x) / Math.max(65, p.y - e.y), -0.18, 0.18)
    : Math.atan2(p.y - e.y, p.x + lead - e.x)
  if (!kite) e.face = Math.cos(e.angle) >= 0 ? 1 : -1
  e.volley = kite && e.elite ? [-0.31, 0, 0.31] : e.kind === 'wasp' && e.elite ? [-0.16, 0.16] : [0]
  if (e.veteran) {
    // Reserve a lane for the second pilot if they split up. In solo the
    // wasp catches a continuing strafe, and the gunner covers a jump.
    // Treat coincident sight lines as one shot, including across +/- pi.
    const partner = g.players.find(
      (q) =>
        q !== p && q.hp > 0 && q.x >= lo && q.x <= hi && Math.hypot(q.x - e.x, q.y - e.y) >= 48,
    )
    const sight = (x, y) => Math.atan2(y - e.y, x - e.x)
    const ahead = clamp(p.x + clamp(p.vx * 0.42, -76, 76), lo, hi)
    e.angle = kite ? sight(ahead, Math.max(p.y, e.y + 65)) : sight(p.x, p.y)
    const cover = partner
      ? sight(partner.x, partner.y)
      : gun
        ? sight(p.x, p.y > 167 ? p.y - 67 : 230)
        : kite
          ? Math.PI / 2
          : sight(ahead, p.y + clamp(p.vy * 0.22, -36, 36))
    const diff = cover - e.angle
    e.volley = Math.cos(diff) < 0.985 && (!gun || !e.again) ? [0, diff] : [0]
    if (!kite) e.face = Math.cos(e.angle) >= 0 ? 1 : -1
  }
  if (r) sightPatrol(g, e, p, r, lo, hi)
  for (const offset of e.volley) {
    const dx = Math.cos(e.angle + offset),
      dy = Math.sin(e.angle + offset)
    const len = Math.min(
      gun || e.veteran ? 413 : 284,
      dx === 0 ? Infinity : ((dx > 0 ? hi + 18 : lo - 18) - e.x) / dx,
      dy === 0 ? Infinity : ((dy > 0 ? 244 : 35) - e.y) / dy,
    )
    attack.warn(g, e.x, e.y, e.x + len * dx, e.y + len * dy, e.duration / e.rate)
  }
}

function prepare(g, e, p, attack, lo, hi, again = false) {
  e.mode = 'wind'
  e.aimX = e.x
  e.aimRate = e.rate
  e.face = Math.sign(p.x - e.x) || e.face
  e.vx = e.vy = 0
  e.wind = 0.06
  e.again = again
  const r = adapt(g, e, p)
  e.ambush = !!r
  e.hook = false
  e.rise = 0
  e.duration = windTime(e, again ? 0.38 : tells[e.kind])
  if (r) e.duration = Math.max(e.duration, 0.53 * Math.max(1, e.rate))
  e.cd = e.duration
  if (e.fly || e.kind === 'gunner') {
    lineOfFire(g, e, p, attack, lo, hi, r)
    return
  }
  if (r) {
    const { x, air, bank, old } = route(g, e, p, r, lo, hi)
    if (e.kind === 'bull') {
      const dist = Math.abs(p.x - e.x)
      if ((air || bank || r.deck < 0.45) && dist > 52 && !again) {
        e.goal = clamp(2 * p.x - e.x, lo, hi)
        e.rise = air ? clamp(e.ground - p.y, 81, 158) : 72
        signal(g, e, 'VAULT')
        return leapTell(g, e, attack)
      }
      e.hook = !again
      e.goal = clamp(x + e.face * 52, lo, hi)
      signal(g, e, again ? 'RUSH' : 'TURNBACK')
      attack.warn(g, e.x, e.ground, e.goal, e.ground, e.duration / e.rate)
      sound(g, 'warning', e.x)
      return
    }
    if (e.kind === 'mole') {
      const mark = air || r.drift > 0.42 ? x : p.x
      e.goal = clamp(2 * mark - e.x, lo, hi)
      e.rise = air ? clamp(e.ground - p.y + 19, 112, 183) : bank ? 158 : 76
      signal(g, e, air ? 'HIGH BREACH' : bank ? 'DROP IN' : 'UNDERCUT')
    } else {
      e.goal = clamp(air ? 2 * p.x - e.x : x, lo, hi)
      e.rise = air ? clamp(e.ground - p.y, 80, 151) : bank ? 68 : 18
      signal(g, e, air ? 'HIGH POUNCE' : bank ? 'LEAP' : old ? 'LAST DODGE' : 'LOW POUNCE')
    }
    return leapTell(g, e, attack)
  }
  if (e.kind === 'bull') {
    // The horns follow the painted lane straight past the original target.
    e.goal = e.veteran ? (e.face > 0 ? hi : lo) : clamp(p.x + e.face * 94, lo, hi)
    attack.warn(g, e.x, 232, e.goal, 232, e.duration / e.rate)
    sound(g, 'warning', e.x)
  } else if (e.kind === 'mole') {
    // From underneath a ledge: pop straight through it, then fall back down.
    if (e.veteran) {
      e.goal = clamp(2 * p.x - e.x + clamp(p.vx * 0.28, -32, 32), lo, hi)
      e.rise = clamp(e.ground - p.y, 94, 178)
      return leapTell(g, e, attack)
    }
    e.goal = clamp(p.x, lo, hi)
    e.rise = clamp(e.ground - p.y + 29, 83, 171)
    attack.warn(g, e.goal, 240, e.goal, e.ground - e.rise, e.duration / e.rate)
  } else {
    if (e.veteran) {
      e.goal = clamp(p.x + clamp(p.vx * 0.38, -54, 54), lo, hi)
      e.rise = again ? 26 : 61
      return leapTell(g, e, attack)
    }
    e.goal = clamp(p.x + clamp(p.vx * 0.14, -20, 20), lo, hi)
    e.rise = again ? 43 : 23
    attack.warn(g, e.goal - 10, 239, e.goal + 10, 239, e.duration / e.rate)
  }
}

function launch(g, e, attack) {
  e.wind = 0
  if (e.fly || e.kind === 'gunner') {
    const gun = e.kind === 'gunner',
      kite = e.kind === 'kite'
    for (const offset of e.volley) {
      const angle = e.angle + offset
      const barrel = gun ? 16 : kite ? 12 : 8
      attack.shot(
        g,
        e.x + Math.cos(angle) * barrel,
        e.y + Math.sin(angle) * barrel,
        angle,
        e.veteran ? (gun ? 293 : kite ? 202 : 176) : gun ? 221 : kite ? 151 : 134,
        gun ? 4.5 : kite ? 6 : 3.5,
      )
    }
    sound(g, 'enemy', e.x)
    e.vx = -Math.cos(e.angle) * (gun ? 102 : 123)
    e.vy = e.fly ? -Math.sin(e.angle) * 94 : 0
    if (gun && e.elite && !e.again) {
      // A second independently sighted shot after the recoil slide.
      e.mode = 'reload'
      e.cd = 0.23
    } else resetMob(e)
    return
  }
  const bull = e.kind === 'bull',
    mole = e.kind === 'mole'
  e.mode = 'rush'
  e.from = e.x
  e.duration = bull
    ? Math.max(e.rise ? 0.59 : 0.18, Math.abs(e.goal - e.from) / (e.elite ? 357 : 313))
    : mole
      ? 0.9
      : clamp(Math.abs(e.goal - e.from) / 227, e.rise > 73 ? 0.54 : 0.32, 0.58)
  e.cd = e.duration
  e.vx = (e.goal - e.from) / e.duration
  burst(g, e.x, 239, gold, bull ? 7 : 3)
  sound(g, bull ? 'dash' : 'jump', e.x)
}

function rush(g, e, attack, lo, hi) {
  const t = clamp(1 - e.cd / e.duration, 0, 1)
  const bull = e.kind === 'bull',
    mole = e.kind === 'mole'
  e.x = clamp(e.from + (e.goal - e.from) * t, lo, hi)
  if (!bull || e.rise) {
    e.y = e.ground - e.rise * 4 * t * (1 - t)
    e.vy = (e.rise * (8 * t - 4)) / e.duration
  }
  for (const q of g.players) {
    if (q.hp > 0 && Math.hypot(e.x - q.x, e.y - q.y) < e.r + 6) attack.hurt(g, q, e.x, 1, e.kind)
  }
  if (e.cd > 0) return
  e.y = e.ground
  e.vy = 0
  e.vx *= 0.23
  burst(g, e.x, 240, gold, bull ? 8 : 4)
  sound(g, bull ? 'slam' : 'land', e.x)
  if ((e.hook || e.veteran) && bull && !e.again) {
    // Brake at the edge, turn and paint the full return lane before moving.
    e.mode = 'reload'
    e.cd = 0.2
    e.vx = 0
  } else if (e.elite && (bull || mole)) {
    // An elite's stop throws sparks along the floor after a brief skid.
    for (const dir of [-1, 1]) {
      if (dir < 0 ? e.x - lo > 46 : hi - e.x > 46) {
        attack.warn(g, e.x, 236, e.x + dir * 46, 236, windTime(e, 0.35) / e.rate)
      }
    }
    e.mode = 'spark'
    e.aimX = e.x
    e.aimRate = e.rate
    e.cd = e.duration = windTime(e, 0.35)
    e.vx = 0
  } else if (e.elite && e.kind === 'hound' && !e.again) {
    e.mode = 'reload'
    e.cd = 0.17
  } else resetMob(e)
}

export function stepMob(g, e, p, dt, attack) {
  if (!p || p.hp <= 0 || dt <= 0 || e.hp <= 0) return
  const range = (e.veteran ? veteranReach : reach)[e.kind]
  const edge = Math.max(g.left ?? g.cam, g.cam) + e.r + 3
  // A bounty target stays on the car. Ordinary pursuers must keep up with
  // the camera on their own, otherwise they get left behind.
  const lo = e.elite || !g.cam ? edge : Math.min(edge, e.x)
  const hi = Math.max(lo, Math.min(g.right ?? g.cam + 512, g.cam + 512) - e.r - 3)
  const winding = e.mode === 'wind' || e.mode === 'spark'
  // A pushed machine loses its lock. Slowing down may delay a shot,
  // but a thaw cannot launch it earlier than the initial dotted line.
  e.x = clamp(e.x, lo, hi)
  if (winding && e.aimX != null && Math.abs(e.x - e.aimX) > 0.01) {
    e.flareUntil = 0
    return resetMob(e, 0.26)
  }
  tickPatrol(e, winding && e.aimRate ? Math.min(dt, e.aimRate / 60) : dt, winding)
  if (e.mode === 'rush') return rush(g, e, attack, lo, hi)
  if (e.mode === 'wind') {
    e.wind = clamp(1 - e.cd / e.duration, 0.06, 1)
    if (e.cd <= 0) launch(g, e, attack)
    return
  }
  if (e.mode === 'spark') {
    e.wind = 1 - e.cd / (e.veteran ? e.duration : 0.35)
    if (e.cd <= 0) {
      for (const dir of [-1, 1]) {
        if (dir < 0 ? e.x - lo > 46 : hi - e.x > 46)
          attack.shot(g, e.x, 236, dir < 0 ? Math.PI : 0, 154, 4)
      }
      sound(g, 'enemy', e.x)
      resetMob(e)
    }
    return
  }
  if (e.mode === 'reload') {
    e.x = clamp(e.x + e.vx * dt, lo, hi)
    e.vx *= Math.exp(-10 * dt)
    if (e.cd <= 0) {
      if (Math.abs(e.x - p.x) < range + 26) prepare(g, e, p, attack, lo, hi, true)
      else resetMob(e, 0.42)
    }
    return
  }

  const side = Math.sign(e.x - p.x) || -e.face
  const t = e.time,
    dx = Math.abs(p.x - e.x)
  const room = side < 0 ? p.x - lo : hi - p.x
  const off = room < 62 ? -side : side
  let x = p.x,
    y = e.ground,
    speed = 80
  switch (e.kind) {
    case 'hound':
      x += side * (54 + 12 * Math.sin(t * 5))
      speed = 116
      break
    case 'mole':
      x += clamp(p.vx * 0.24, -29, 29)
      speed = 127
      break
    case 'bull':
      x += side * (134 + 32 * Math.cos(t * 3))
      speed = 81
      break
    case 'gunner':
      x += off * (171 + 47 * Math.sin(t * 2.3))
      speed = 66
      break
    case 'wasp':
      x += off * (113 + 47 * Math.sin(t * 3.2))
      y = clamp(p.y - 74, 92, 157) + 31 * Math.sin(4.7 * t)
      speed = 132
      break
    case 'kite':
      x += clamp(p.vx * 0.3, -38, 38) + 18 * Math.sin(t * 3)
      y = (e.elite ? 118 : 88) + 25 * Math.cos(t * 2.1)
      speed = 112
      break
  }
  const r = intel(g, p)
  // An approach can change freely until the weapon is committed.
  if (r) {
    if (r.kicks > 0.53 && (e.kind === 'wasp' || e.kind === 'gunner')) x += off * 53
    if (r.air > 0.43 && e.kind === 'kite') y = clamp(p.y + 47, 88, 191)
    if (r.stationary > 0.59 && e.kind === 'hound') x = p.x + side * 83
    if (r.drift > 0.4 && (e.kind === 'mole' || e.kind === 'kite')) x += clamp(r.dx * 0.62, -42, 42)
  }
  steer(g, e, clamp(x, lo, hi), y, speed, dt, lo, hi)
  e.face = e.kind === 'kite' ? Math.sign(e.vx) || e.face : -side
  e.angle = Math.atan2(p.y - e.y, p.x - e.x)
  if (e.cd > 0 || dx > range || e.x < g.cam + e.r * 0.5) return
  if ((e.kind === 'wasp' || e.kind === 'gunner') && Math.hypot(e.x - p.x, e.y - p.y) < 45) return
  if (e.kind === 'hound' && p.y < 185 && dx < 35) return
  // Separate identical wind-ups and give any overlapping patrol a chance
  // to step clear before it plants its feet for an attack.
  for (const f of g.foes) {
    if (f === e || f.hp <= 0 || f.boss) continue
    if (Math.hypot(e.x - f.x, e.y - f.y) < (e.r + f.r) * 0.63) return
    if (f.kind === e.kind && f.mode === 'wind' && Math.abs(e.x - f.x) < 143) return
  }
  prepare(g, e, p, attack, lo, hi)
}
