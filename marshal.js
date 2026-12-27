import { rect, disk, line, ring, R, clamp, dark, gold, cream, mint, red } from './ink.js'
import { addFoe, burst, effect, sound, pop, impact, deck } from './run.js'
import { bullseye } from './combat-ui.js'
import { intel, decide, signal } from './instinct.js'
import { opening, partner, lateStop } from './boss-pressure.js'

const angle = (x, y, a, b) => Math.atan2(b - y, a - x)
const face = (e, x) => (x < e.x ? -1 : 1)
function muzzle(e) {
  return [e.x + 8 * e.face + 29 * Math.cos(e.angle), e.y + 7 + 29 * Math.sin(e.angle)]
}
function enter(e, mode, sec) {
  e.mode = mode
  e.duration = e.cd = sec
  e.wind = 0
}
function tell(g, e, attack, x, y, u, v, sec) {
  const n = g.fx.length
  attack.warn(g, x, y, u, v, sec)
  // If a boot interrupts the draw, remove only this opponent's hints.
  for (let i = n; i < g.fx.length; i++) g.fx[i].marshal = e.uid
}
function sight(g, e, attack, x, y, aim, sec) {
  const dx = Math.cos(aim),
    dy = Math.sin(aim)
  const d = Math.min(
    dx > 0 ? (510 - x) / dx : dx < 0 ? (2 - x) / dx : Infinity,
    dy > 0 ? (deck - y) / dy : dy < 0 ? (17 - y) / dy : Infinity,
  )
  if (d > 0) tell(g, e, attack, x, y, x + d * dx, y + d * dy, sec)
}
// A split coin can ricochet into a second lane. Choose the direction
// before the first sparkle. When the pilots line up with each other,
// cover the high escape instead. A single coin break cancels both.
function bankPair(g, e, p, attack) {
  const other = partner(g, p)
  if (!other || !e.drawFrom || g.raidEvent) return
  const coin = e.coin
  const aimAt = (y) => angle(coin.x, coin.y, other.x, y)
  let side = aimAt(other.y)
  if (Math.cos(side - e.bankAngle) > 0.975) side = aimAt(other.y > 158 ? 119 : 222)
  if (Math.cos(side - e.bankAngle) > 0.975) return
  coin.second = side
  sight(g, e, attack, coin.x, coin.y, side, e.cd)
  signal(g, e, 'SPLIT COIN')
}
function pose(e, p) {
  e.face = face(e, p.x)
  e.angle = angle(e.x + 8 * e.face, e.y + 7, p.x, p.y)
}
// There is still exactly one coin per group of three chambers. The
// Marshal shuffles the chamber at the start of each group, not mid-draw.
function deal(g, e, p, t) {
  const high = e.ammo > 3 ? 6 : 3
  if (e.hand?.high === high) return
  const roll = decide(g, e, 'chamber')
  const odds = t.air > 0.53 || t.stack > 0.51 ? 0.69 : t.fire > 4 ? 0.2 : 0.36
  const bank = Math.min(e.ammo, roll < odds ? high : roll < (1 + odds) * 0.5 ? high - 1 : high - 2)
  e.hand = { high, bank }
  // A running pilot can draw a single pre-emptive hop, even if a
  // previous car supplied the information. Never loop without a shot.
  if (e.ammo === 6 && (t.drift > 0.51 || t.kicks > 0.58) && decide(g, e, 'cutoff') < 0.64)
    e.intercept = true
}
// Record the dodge from sighting to release. A subsequent draw may
// predict that direction. A player can bait it and double back.
function aim(g, e, p, t, bank) {
  const old = e.dodge?.[p.id]
  const memory = old && Math.hypot(old.dx, old.dy) > 38 && decide(g, e, 'bluff') < 0.74
  const moving = t.drift > 0.38 || Math.abs(t.dy) > 33
  const lead = memory || (moving && decide(g, e, 'lead') < 0.81)
  const v = memory ? old : t
  const x = clamp(p.x + (lead ? clamp(v.dx * 0.73, -58, 58) : 0), 14, 498)
  const y = clamp(p.y + (lead ? clamp(v.dy * 0.63, -49, 49) : 0), 37, 234)
  e.drawFrom = { id: p.id, x: p.x, y: p.y }
  signal(g, e, memory ? 'OLD DODGE' : lead ? 'LEAD SHOT' : bank ? 'BANK SHOT' : 'DRAW')
  // A short lead crossing the trolley must never put the muzzle
  // behind the pilot or under the deck.
  if (!bank && (Math.abs(x - e.x) < 47 || (x - e.x) * (p.x - e.x) < 0)) return p
  return { x, y }
}
function readDodge(g, e) {
  const start = e.drawFrom
  if (!start) return
  e.drawFrom = null
  const p = g.players[start.id]
  if (!p?.hp) return
  e.dodge ??= {}
  e.dodge[start.id] = { dx: p.x - start.x, dy: p.y - start.y }
}
function reload(g, e) {
  enter(e, 'reload', e.phase ? 1.32 : 1.64)
  sound(g, 'select', e.x)
  const friends = g.foes.filter((f) => !f.boss && !f.object && f.hp > 0)
  if (friends.length < 2) {
    const x = e.x > 256 ? 37 : 475
    const f = addFoe(g, e.clip % 2 ? 'hound' : 'wasp', x)
    f.warn = 0.7
    f.cd += 0.72
  }
}
function hop(g, e, p, attack) {
  // A first intercept can send a shock down the rails. A full-width
  // mark replaces the ordinary landing mark. The hat still cancels it.
  e.from = e.x
  e.to = clamp(p.x + (e.x > 256 ? 78 : -78), 61, 451)
  if (Math.abs(e.to - e.x) < 120) e.to = e.x > 256 ? 99 : 413
  const t = intel(g, p)
  if (t) {
    const lead = clamp(t.dx * 0.69 + t.direction * 46, -95, 95)
    const cutoff = e.intercept || t.stationary > 0.58 || t.drift > 0.57
    if (cutoff) {
      const target = clamp(p.x + lead, 47, 465)
      if (Math.abs(target - e.x) > 96) e.to = target
    }
    e.intercept = false
    signal(g, e, cutoff ? 'CUT OFF' : 'VAULT')
  }
  const dur = e.phase ? 0.73 : 0.88
  enter(e, 'hop', dur)
  e.shock = t && !g.raidEvent && !e.loop && (lateStop(g) || partner(g, p)) && e.time < 2
  if (e.shock) {
    signal(g, e, 'JUMP THE SLAM')
    for (const y of [205, 235]) tell(g, e, attack, 5, y, 507, y, dur)
  } else tell(g, e, attack, e.to - 29, 237, e.to + 29, 237, dur)
  sound(g, 'jump', e.x)
  burst(g, e.x, deck - 4, gold, 7)
}
function toss(g, e, p) {
  enter(e, 'toss', 0.57)
  e.face = face(e, p.x)
  e.coinFrom = e.x + e.face * 14
  e.coinX = clamp(e.x + e.face * (120 + Math.min(128, Math.abs(p.x - e.x) * 0.27)), 55, 457)
  e.coinY = e.clip % 2 ? 101 : 79
  const t = intel(g, p)
  if (t) {
    // Fliers draw a low bank shooting up from under them. A successful
    // coin break makes the next toss change height. Both remain shootable.
    const low = e.brokeCoin ? !e.lastLow : t.air > 0.48
    e.coinY = low ? 164 : 79
    e.lastLow = low
    e.brokeCoin = false
    const offset = decide(g, e, 'flip') < 0.5 ? -1 : 1
    const lane = clamp(p.x + clamp(t.dx * 0.72, -48, 48) + offset * 65, 46, 466)
    if (Math.abs(lane - e.x) > 86) e.coinX = lane
    // Keep the coin visible for the whole parabola.
    e.face = face(e, e.coinX)
    e.coinFrom = e.x + e.face * 14
    signal(g, e, low ? 'LOW COIN' : 'HIGH COIN')
  }
  e.coin = { x: e.coinFrom, y: e.y - 4 }
  sound(g, 'pickup', e.x)
}
// The brim on an ordinary patrol and the Marshal's brim have the same
// landing window and give back the same jump.
export function stompHat(g, e, who) {
  const dh = who.y + 10 - (e.y - 32)
  if (!(who.hp > 0 && who.vy > 24 && dh >= -2 && dh <= 12 &&
    Math.abs(who.x - (e.x - 5 * e.face)) <= 25)) return false
  who.vy = -248
  who.cut = true
  who.ground = false
  who.stand = null
  who.slam = false
  who.inv = Math.max(who.inv, 0.25)
  who.ready = 0
  who.airJump = 0
  burst(g, e.x, e.y - 28, gold, 18)
  sound(g, 'kick', e.x)
  impact(g, 4, 0.054)
  return true
}
function unhat(g, e, who, attack) {
  e.loop = null
  g.fx = g.fx.filter((f) => f.marshal !== e.uid)
  e.coin = null
  e.drawFrom = null
  e.kickHeat = 0
  e.hatDir = e.x > 256 ? -1 : 1
  e.fallFrom = e.y
  enter(e, 'dazed', 1.36)
  e.hat = 1
  pop(g, e.x, e.y - 40, 'HAT OFF!', mint)
  if (attack.damage) attack.damage(g, e, 166, who, 'stomp')
  if (e.hp > 0) {
    e.mark = Math.max(e.mark, 1.5)
    e.ice = Math.max(e.ice, 1.36)
  }
}
// Read the first movement before throwing. The two nooses
// either join into one patch or leave a gap at least 48 pixels wide.
// A pilot on the deck can clear either one with ordinary movement.
function firstThrow(g, e, p) {
  const peer = partner(g, p)
  if (e.thrown || e.time < 0.41 || e.time > 0.59 || g.raidEvent || !intel(g, p)) return
  if (!peer && !lateStop(g)) return
  if (!['sight', 'toss', 'hop'].includes(e.mode) || (e.mode === 'hop' && e.shock)) return
  e.thrown = true
  const landing = (q) => {
    const t = intel(g, q)
    return {
      x: clamp(q.x + clamp((t?.dx || 0) * 0.46, -54, 54), 24, 488),
      y: clamp(q.y + clamp((t?.dy || 0) * 0.21, -30, 30), 54, 203),
    }
  }
  const a = landing(p),
    b = peer ? landing(peer) : a
  const gap = Math.hypot(a.x - b.x, a.y - b.y)
  const r = lateStop(g) ? 74 : 65
  const span = e.mode === 'toss' ? 1.18 : 1.03
  if (gap < 143) {
    e.loop = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: peer ? r + 9 : r, t: 0, span }
  } else {
    const radius = Math.min(r, (gap - 48) / 2)
    e.loop = { ...a, r: radius, t: 0, span, other: { ...b, r: radius } }
  }
  e.tieAgain = e.time + 1.95
  signal(g, e, 'LASSO')
  sound(g, 'warning', e.loop.x)
}
// Throw a loop around a landing rather than immediately taking another
// shot. A stomp or a coin break cuts the rope. The loop never drags a pilot.
function rope(g, e) {
  const p = g.players[e.drawFrom?.id],
    r = intel(g, p)
  if (!p?.hp || !r || e.loop || e.time < (e.tieAgain || 0) || g.raidEvent) return
  const dx = p.x - e.drawFrom.x,
    dy = p.y - e.drawFrom.y
  const dodge = Math.hypot(dx, dy) > 36
  const rushed = e.hp < e.max * 0.7 && e.time < 3.6
  if (!lateStop(g) && !partner(g, p) && !e.phase && !rushed) return
  if (!dodge && !rushed && r.fire < 2 && r.stationary < 0.48 && r.stack < 0.38) return
  const other = partner(g, p)
  const back = other && r.spread > 0.5 && intel(g, other)?.fire > r.fire
  const q = back ? other : p
  const x = clamp(q.x + (dodge && !back ? clamp(dx * 0.42, -44, 44) : 0), 24, 488)
  const y = clamp(q.y + (dodge && !back ? clamp(dy * 0.35, -26, 26) : 0), 43, 229)
  const coinNext = e.ammo % 3 !== 1 && e.hand?.bank === e.ammo - 1
  e.loop = { x, y, t: 0, span: coinNext ? 1.32 : 0.96, r: r.stack > 0.5 ? 74 : 65 }
  e.tieAgain = e.time + 2.45
  signal(g, e, 'LASSO')
  sound(g, 'warning', x)
}
function cinch(g, e, dt, attack) {
  const h = e.loop
  h.t += dt
  if (h.t < h.span) return
  if (!h.snap) {
    h.snap = true
    sound(g, 'slam', h.x)
    burst(g, h.x, h.y, gold, 9)
    if (h.other) burst(g, h.other.x, h.other.y, gold, 9)
  }
  if (h.t > h.span + 0.23) {
    e.loop = null
    return
  }
  // The contracting loop can catch a late step back into the mark,
  // but never strikes a pilot twice or outside its original radius.
  for (const loop of h.other ? [h, h.other] : [h]) {
    for (const q of g.players)
      if (
        q.hp > 0 &&
        !(h.hit & (1 << q.id)) &&
        Math.hypot(q.x - loop.x, q.y - loop.y) < radius(h, loop)
      ) {
        h.hit |= 1 << q.id
        attack.hurt(g, q, loop.x)
      }
  }
}
function radius(h, loop) {
  return Math.round(loop.r * clamp(1 - (h.t - h.span) * 3, 0, 1))
}
function shoot(g, e, attack) {
  rope(g, e)
  readDodge(g, e)
  const [x, y] = muzzle(e)
  if (e.coin) {
    // The first flash is a harmless bank off the tossed coin. The live
    // bullet leaves the coin along the second, already marked line.
    const { x: u, y: v } = e.coin
    effect(g, 'ray', x, y, gold, 2, 0.16, u, v)
    burst(g, u, v, gold, 9)
    attack.shot(g, u, v, e.bankAngle, e.phase ? 266 : 222, 6)
    if (e.coin.second != null) attack.shot(g, u, v, e.coin.second, e.phase ? 266 : 222, 6)
    e.coin = null
  } else attack.shot(g, x, y, e.angle, e.phase ? 336 : 286, 5)
  e.open = 1
  e.ammo--
  burst(g, x, y, cream, 6)
  sound(g, 'rail', x)
  impact(g, 1.65)
  enter(e, 'kickback', 0.24)
}

// The six chambers are visible on the cylinder. The old draw still
// teaches the third and sixth banks on a cold start. A hat stomp can
// interrupt any shot, even if a coin is already in the air.
export function stepMarshal(g, e, p, dt, attack) {
  if (!p || p.hp <= 0 || e.hp <= 0 || dt <= 0) return
  const floorY = deck - 32
  if (!e.duel) {
    e.duel = true
    e.y = floorY
    e.ammo = 6
    e.clip = 0
    e.hat = 0
    e.time = 0
    e.open = 0
    e.speed = 0
    enter(e, 'idle', opening(g, p, 0.8) || dt)
  }
  const lastX = e.x,
    lastY = e.y
  e.time += dt
  e.cd = Math.max(0, e.cd - dt)
  e.open = Math.max(0, e.open - 6 * dt)
  const u = clamp(1 - e.cd / e.duration, 0, 1)
  if (!e.phase && e.hp < e.max * 0.53) {
    e.phase = 1
    burst(g, e.x, e.y, red, 12)
    sound(g, 'whistle', e.x)
  }
  if (e.mode !== 'dazed' && e.mode !== 'recover') {
    for (const who of g.players) {
      if (stompHat(g, e, who)) {
        unhat(g, e, who, attack)
        e.vx = e.vy = e.speed = 0
        return
      }
    }
  }
  if (e.loop) cinch(g, e, dt, attack)
  else firstThrow(g, e, p)
  switch (e.mode) {
    case 'idle':
      // A second shot covers the partner, but never retarget after the
      // sights are visible. The hat and coin still interrupt either shot.
      if (e.ammo % 3 === 2) p = partner(g, p) || p
      pose(e, p)
      if (e.cd <= 0) {
        const t = intel(g, p)
        if (t && e.ammo) deal(g, e, p, t)
        if (e.ammo === 0) reload(g, e)
        else if (e.intercept) hop(g, e, p, attack)
        else if (e.hand ? e.ammo === e.hand.bank : e.ammo === 4 || e.ammo === 1) toss(g, e, p)
        // Make room to draw. At point blank the end of the revolver
        // would be behind the runner or pointing through the deck.
        else if (Math.hypot(e.x - p.x, e.y - p.y) < 46) hop(g, e, p, attack)
        else {
          if (t) pose(e, aim(g, e, p, t, false))
          const wait =
            (e.ammo % 3 === 0 ? 0.71 : 0.5) -
            (e.phase ? 0.09 : 0) +
            (t ? 0.12 * decide(g, e, 'draw') : 0)
          enter(e, 'sight', wait)
          const [x, y] = muzzle(e)
          sight(g, e, attack, x, y, e.angle, wait)
          sound(g, 'warning', x)
        }
      }
      break
    case 'sight':
      e.wind = u
      if (e.cd <= 0) shoot(g, e, attack)
      break
    case 'kickback':
      e.x = clamp(e.x - e.face * 102 * (1 - u) * dt, 45, 467)
      if (e.cd <= 0) {
        if (e.ammo === 3 || e.ammo === 0) hop(g, e, p, attack)
        else enter(e, 'idle', 0.09)
      }
      break
    case 'toss':
      e.coin.x = e.coinFrom + u * (e.coinX - e.coinFrom)
      e.coin.y = e.y - 4 + (e.coinY - e.y + 4) * u - 43 * 4 * u * (1 - u)
      pose(e, e.coin)
      if (e.cd <= 0) {
        const wait = e.phase ? 0.63 : 0.8
        enter(e, 'bank', wait)
        const t = intel(g, p)
        const target = t ? aim(g, e, p, t, true) : p
        e.bankAngle = angle(e.coinX, e.coinY, target.x, target.y)
        sight(g, e, attack, e.coinX, e.coinY, e.bankAngle, wait)
        bankPair(g, e, p, attack)
        burst(g, e.coinX, e.coinY, gold, 4)
        sound(g, 'warning', e.coinX)
      }
      break
    case 'bank':
      e.wind = u
      // Shoot the coin first to break the bank shot. The coin's own
      // sparkle is the target. It cannot consume a friendly projectile.
      if (g.shots.some((s) => !s.remove && Math.hypot(s.x - e.coinX, s.y - e.coinY) < s.r + 8)) {
        burst(g, e.coinX, e.coinY, mint, 10)
        g.fx = g.fx.filter((f) => f.marshal !== e.uid)
        sound(g, 'chain', e.coinX)
        e.coin = null
        e.drawFrom = null
        e.brokeCoin = true
        e.loop = null
        e.ammo--
        enter(e, 'kickback', 0.39)
      } else if (e.cd <= 0) shoot(g, e, attack)
      break
    case 'hop':
      e.x = e.from + (e.to - e.from) * u
      e.y = floorY - 104 * 4 * u * (1 - u)
      pose(e, p)
      if (e.cd <= 0) {
        e.y = floorY
        for (const who of g.players) {
          const zone = e.shock ? who.y >= 205 : Math.abs(who.x - e.x) < 29 && who.y > 193
          if (who.hp > 0 && zone) attack.hurt(g, who, e.x)
        }
        if (e.shock) {
          for (const v of [208, 219, 231]) effect(g, 'ray', 5, v, gold, 3, 0.16, 507, v)
          for (let k = 18; k < 511; k += 27) burst(g, k, 235, red, 4)
          e.shock = false
        }
        sound(g, 'slam', e.x)
        burst(g, e.x, 239, gold, 13)
        impact(g, 3)
        if (!e.ammo) reload(g, e)
        else enter(e, 'idle', 0.39)
      }
      break
    case 'reload':
      e.angle = e.face < 0 ? Math.PI - 0.32 : 0.32
      if (e.ammo < Math.floor(u * 6)) {
        e.ammo++
        sound(g, 'select', e.x)
      }
      if (e.cd <= 0) {
        e.ammo = 6
        e.hand = null
        e.clip++
        enter(e, 'idle', 0.12)
      }
      break
    case 'dazed':
      e.y = Math.min(floorY, e.fallFrom + 680 * u * u)
      e.angle = e.face < 0 ? Math.PI - 0.4 : 0.4
      e.hat = 1 - u
      if (e.cd <= 0) {
        e.hat = 0
        enter(e, 'recover', 0.28)
      }
      break
    case 'recover':
      if (e.cd <= 0) hop(g, e, p, attack)
      break
  }
  e.vx = (e.x - lastX) / dt
  e.vy = (e.y - lastY) / dt
  e.speed = clamp(Math.abs(e.vx) / 440, 0, 1)
}

// The lasso stays in world space when the trolley jumps or turns.
export function drawLoop(c, b) {
  if (b.hp > 0 && b.loop) {
    if (b.loop.other) drawNoose(c, b, b.loop.other)
    drawNoose(c, b, b.loop)
  }
}
function drawNoose(c, b, loop) {
  const { x, y } = loop
  const r = radius(b.loop, loop)
  const { span, t: age, snap } = b.loop
  const q = Math.min(1, age / span),
    sag = 14 * (1 - q)
  const col = snap ? cream : q > 0.72 ? red : gold
  const end = x + (b.x > x ? r : -r)
  for (const w of [3, 1]) {
    const a = w === 3 ? dark : col
    line(c, b.x, b.y, (b.x + end) / 2, (b.y + y) / 2 + sag, a, w)
    line(c, (b.x + end) / 2, (b.y + y) / 2 + sag, end, y, a, w)
  }
  disk(c, x, y, r, snap ? '#ff304d85' : '#ff143c32')
  ring(c, x, y, r, dark, 3)
  ring(c, x, y, r, col, snap ? 3 : 1)
  for (let j = 0; j < 16; j++) {
    const angle = (j * Math.PI) / 8 + q * 1.5,
      rad = r + (1 - q) * 20
    const u = x + Math.cos(angle) * rad,
      v = y + Math.sin(angle) * rad
    disk(c, u, v, 2, dark)
    disk(c, u, v, 1, col)
  }
}
function marshalPalette(b) {
  const shock = b.flash > 0.32
  const ink = dark,
    soot = shock ? '#ad5461' : '#2d2038',
    rust = shock ? '#fd9762' : '#67354a'
  const hide = shock ? '#ffcc71' : '#ac5140',
    leather = shock ? cream : '#d87b3d'
  const brass = shock ? cream : '#ffb440',
    yellow = '#ffdf72'
  const iron = shock ? '#f9b375' : '#464667',
    steel = shock ? cream : '#777d9c',
    edge = shock ? cream : '#abc5cc'
  const coat = b.phase ? '#b31749' : '#902746',
    scarlet = b.phase ? '#ff2843' : '#dd3842'
  return { ink, soot, rust, hide, leather, brass, yellow, iron, steel, edge, coat, scarlet }
}
export function drawMarshalHat(c, palette = marshalPalette({})) {
  const { ink, soot, rust, hide, leather, brass, yellow, coat, scarlet } = palette
  const r = (x, y, w, h, k) => rect(c, x, y, w, h, k)
  const l = (x, y, X, Y, k, w = 1) => line(c, x, y, X, Y, k, w)
  r(-12, -29, 34, 15, ink)
  r(-9, -32, 29, 5, ink)
  r(-10, -28, 30, 12, hide)
  r(-8, -30, 26, 5, leather)
  r(-5, -29, 21, 4, hide)
  r(-5, -28, 16, 2, rust)
  r(-10, -26, 4, 6, leather)
  r(-9, -28, 1, 5, gold)
  r(16, -29, 3, 8, rust)
  r(18, -27, 2, 6, soot)
  l(17, -19, 27, -30, ink, 3)
  l(18, -19, 28, -30, scarlet, 2)
  r(19, -24, 6, 3, red)
  r(23, -27, 4, 3, scarlet)
  r(-12, -23, 34, 7, ink)
  r(-10, -22, 31, 4, coat)
  r(-8, -22, 25, 1, scarlet)
  r(0, -23, 9, 7, ink)
  r(1, -22, 7, 5, brass)
  r(2, -21, 5, 3, rust)
  r(4, -20, 3, 1, yellow)
  r(-19, -18, 46, 6, ink)
  r(-23, -20, 12, 6, ink)
  r(23, -19, 9, 5, ink)
  l(-23, -21, -12, -17, ink, 4)
  l(24, -17, 32, -22, ink, 4)
  r(-18, -17, 46, 3, hide)
  r(-16, -17, 39, 1, gold)
  l(-22, -19, -14, -16, leather, 2)
  l(26, -16, 33, -20, leather, 2)
  l(-21, -19, -17, -18, gold)
  l(27, -16, 33, -20, gold)
}

// The cylinder, articulated barrel and brim are all rendered on the same
// pixel grid as the trolley. The coin is drawn in absolute world direction.
export function drawMarshal(c, b, t) {
  if (b.hp > 0 && b.mode === 'hop' && b.shock) {
    const left = -R(b.x),
      top = 205 - R(b.y)
    rect(c, left, top, 512, 35, b.cd < 0.3 ? '#ff1b4566' : '#ff1b4537')
    for (let i = 15; i < 507; i += 28) {
      const x = left + i,
        y = top + 9 + R((11 * b.cd) / b.duration)
      for (const d of [-1, 1]) {
        line(c, x - 1, y - 1, x - 1 + 5 * d, y + 4, dark, 3)
        line(c, x, y, x + 5 * d, y + 5, b.cd < 0.3 ? cream : gold)
      }
    }
  }
  const f = b.face === 1 ? 1 : -1
  const palette = marshalPalette(b)
  const { ink, soot, rust, hide, leather, brass, yellow, iron, steel, edge, coat, scarlet } = palette
  const r = (x, y, w, h, k) => rect(c, x, y, w, h, k)
  const l = (x, y, X, Y, k, w = 1) => line(c, x, y, X, Y, k, w)
  const d = (x, y, a, k) => disk(c, x, y, a, k)
  const bolt = (x, y) => {
    r(x - 1, y - 1, 3, 3, ink)
    r(x - 1, y - 1, 2, 1, edge)
    r(x, y, 1, 1, rust)
  }
  const badge = (x, y) => {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / 5
      const u = R(x + 6 * Math.cos(a)),
        v = R(y + 6 * Math.sin(a))
      l(x - 1, y - 1, u - 1, v - 1, ink, 3)
      d(u, v, 1, ink)
    }
    d(x, y, 5, ink)
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / 5
      const u = R(x + 6 * Math.cos(a)),
        v = R(y + 6 * Math.sin(a))
      l(x - 1, y - 1, u - 1, v - 1, gold, 2)
      r(u, v, 1, 1, cream)
    }
    d(x, y, 4, brass)
    d(x, y, 3, yellow)
    d(x, y, 2, rust)
    d(x, y, 1, b.wind > 0.54 ? cream : red)
    r(x - 2, y - 3, 3, 1, cream)
  }
  c.save()
  c.scale(-f, 1)

  // Running gear and buffers.
  r(-26, 16, 55, 9, ink)
  r(-24, 17, 51, 3, iron)
  r(-23, 18, 47, 1, edge)
  r(-29, 17, 5, 7, ink)
  r(-28, 18, 2, 4, scarlet)
  r(27, 18, 5, 5, ink)
  r(28, 19, 3, 2, steel)
  const roll = b.dead ? 0 : t * 8 + (b.x || 0) * 0.12
  for (let i = 0; i < 3; i++) {
    const x = -17 + i * 18
    d(x, 24, 7, ink)
    d(x, 24, 5, steel)
    d(x, 24, 4, soot)
    for (let j = 0; j < 4; j++) {
      const a = roll + (j * Math.PI) / 2
      l(x, 24, x + R(4 * Math.cos(a)), 24 + R(4 * Math.sin(a)), rust)
    }
    d(x, 24, 2, hide)
  }
  const crank = R(2 * Math.sin(roll))
  r(-19, 22 + crank, 42, 5, ink)
  r(-17, 23 + crank, 38, 2, steel)
  r(-17, 23 + crank, 38, 1, edge)
  for (let i = 0; i < 3; i++) bolt(-17 + i * 18, 24 + crank)

  c.save()
  c.translate(0, b.dead ? 8 : R(Math.sin(t * 9) * (b.speed || 0)))
  // Flying tails of the duster and the heavy cast-iron chassis.
  for (let j = 0; j < 2; j++) {
    const u = R(4 * Math.sin(t * 12 + j))
    l(16, 3 + 6 * j, 31 + 3 * j, u + 3 * j - 1, ink, 5)
    l(17, 4 + 6 * j, 32 + 3 * j, u + 3 * j, coat, 3)
    l(17, 4 + 6 * j, 32 + 3 * j, u + 3 * j, scarlet)
  }
  r(-15, 0, 41, 18, ink)
  r(-13, 2, 37, 13, rust)
  r(-9, 4, 31, 11, hide)
  r(-9, 5, 24, 11, soot)
  r(-5, 6, 19, 10, iron)
  d(20, 7, 8, ink)
  d(20, 7, 6, iron)
  d(19, 6, 5, steel)
  d(21, 7, 4, rust)
  d(21, 7, 3, ink)
  d(21, 7, 2, hide)
  bolt(20, 6)
  r(19, 13, 8, 5, ink)
  r(21, 13, 4, 3, steel)
  l(-3, 15, 13, 2, ink, 4)
  for (let i = 0; i < 5; i++) {
    l(0 + i * 3, 14 - 2 * i, 1 + i * 3, 16 - 2 * i, leather, 2)
    r(i * 3, 14 - 2 * i, 2, 1, yellow)
  }
  r(-13, 16, 31, 3, ink)
  r(-11, 16, 28, 1, rust)

  // Glowering visor under a felt brim. Reveal the coiled spring if
  // the brim was knocked off.
  const stunned = b.hat > 0
  if (stunned) {
    l(2, -18, 2, -25, ink, 4)
    r(3, -25, 2, 8, steel)
    for (let i = 0; i < 3; i++) l(0, -18 - i * 2, 6, -19 - i * 2, edge)
    d(3, -26, 4, ink)
    d(3, -26, 3, red)
    d(3, -26, 2, gold)
  }
  r(-10, -16, 30, 17, ink)
  r(-7, -19, 24, 19, ink)
  r(-8, -15, 25, 14, iron)
  r(-6, -17, 20, 15, steel)
  r(-6, -17, 16, 2, edge)
  r(-10, -13, 28, 10, ink)
  r(-8, -11, 23, 7, soot)
  r(15, -13, 7, 12, ink)
  r(16, -12, 5, 9, hide)
  r(17, -11, 2, 7, brass)
  r(18, -9, 2, 2, ink)
  for (const [x, dir] of [
    [-7, 1],
    [5, -1],
  ]) {
    if (b.dead || stunned) {
      l(x, -11, x + 4, -7, cream, 2)
      l(x, -7, x + 4, -11, cream, 2)
    } else {
      r(x, -10, 7, 4, b.phase ? red : gold)
      r(x + 1, -9, b.wind > 0.52 ? 6 : 4, 2, cream)
      l(x, -13 - dir, x + 6, -13 + dir, ink, 3)
    }
  }
  r(-1, -8, 4, 5, ink)
  r(-1, -6, 4, 2, steel)
  // Red kerchief.
  r(-11, -4, 29, 6, ink)
  r(-10, -3, 27, 4, coat)
  r(-8, -3, 21, 2, scarlet)
  l(-6, 0, 2, 4, ink, 3)
  l(2, 4, 14, -1, ink, 3)
  l(-5, 0, 2, 3, coat, 2)
  l(2, 3, 12, -1, scarlet, 2)
  l(-5, -1, 7, -2, red)
  badge(10, 9)
  if (b.health < 0.45) {
    l(18, 2, 22, 6, ink, 2)
    l(21, 6, 19, 11, ink, 2)
    l(20, 4, 22, 6, red)
    for (let i = 0; i < 4; i++) {
      const u = (t * 1.7 + i * 0.27) % 1
      r(23 + i + u * 7, 6 - u * 24, 1, 2, i % 2 ? yellow : red)
    }
  }

  // Wide brim, buckled hat band, pinched crown and a stray feather.
  c.save()
  if (stunned) {
    const fwd = 1 - b.hat
    const sky = 4 * fwd * (1 - fwd)
    c.translate(R(-f * b.hatDir * 44 * sky), R(-74 * sky))
  }
  if (!b.dead) drawMarshalHat(c, palette)
  c.restore()

  // The revolver is articulated in pixel space. Barrel line and muzzle
  // glint use the same transform as the live projectile.
  const a = b.angle ?? Math.PI
  const vx = -f * Math.cos(a),
    vy = Math.sin(a),
    kick = R((b.open || 0) * 4)
  const part = (u, v) => [-8 + R((u - kick) * vx - v * vy), 7 + R((u - kick) * vy + v * vx)]
  const stripe = (u1, u2, v, k, w = 1) => l(...part(u1, v), ...part(u2, v), k, w)
  r(-14, 4, 15, 13, ink)
  r(-12, 6, 10, 9, hide)
  r(-10, 12, 7, 3, leather)
  l(...part(0, 0), ...part(-4, -8), ink, 6)
  l(...part(0, 0), ...part(-4, -8), leather, 3)
  for (let h = -5; h <= 5; h++) stripe(-2, 29, h, ink, 2)
  for (let h = -3; h <= 3; h++) stripe(0, 27, h, h < 0 ? iron : steel, 2)
  stripe(1, 27, 3, edge)
  stripe(11, 26, 0, ink, 2)
  stripe(14, 26, 0, brass)
  for (let h = -4; h <= 4; h++) stripe(22, 25, h, ink, 2)
  for (let h = -3; h <= 3; h++) stripe(22, 24, h, hide, 2)
  stripe(22, 24, 2, gold, 2)
  stripe(25, 27, 5, ink, 2)
  const [cx, cy] = part(5, 0)
  d(cx, cy, 9, ink)
  d(cx, cy, 7, steel)
  d(cx, cy, 6, rust)
  for (let i = 0; i < 6; i++) {
    const q = (i * Math.PI) / 3 - ((b.ammo ?? 6) * Math.PI) / 3
    const x = cx + R(Math.cos(q) * 5),
      y = cy + R(Math.sin(q) * 5)
    d(x, y, 2, ink)
    if (i < (b.ammo ?? 6)) d(x, y, 1, yellow)
  }
  d(cx, cy, 2, iron)
  d(cx, cy, 1, edge)
  if (b.wind > 0.05 && !b.dead) {
    const [x, y] = part(29, 0)
    const v = R(2 + b.wind * 5)
    d(x, y, v - 1, red)
    d(x, y, R(v * 0.58), gold)
    l(x - v, y, x + v, y, cream)
    l(x, y - v, x, y + v, cream)
    if (b.wind > 0.65) r(x - 1, y - 1, 3, 3, cream)
  }
  c.restore()
  c.restore()

  if (b.coin && !b.dead) {
    const x = b.coin.x - b.x,
      y = b.coin.y - b.y
    const w = 1 + R(4 * Math.abs(Math.sin(13 * t)))
    if (b.mode === 'bank') {
      const radius = 15 - R(4 * b.wind)
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          const u = x + dx * radius,
            v = y + dy * radius
          l(u - 1, v - 1, u - 1 - dx * 4, v - 1, dark, 3)
          l(u - 1, v - 1, u - 1, v - 1 - dy * 4, dark, 3)
          l(u, v, u - dx * 4, v, mint)
          l(u, v, u, v - dy * 4, mint)
        }
    }
    // A face-up bank is a real eight-pixel target. Use the inlay from
    // Quick Draw only while ordinary shots can interrupt this ricochet.
    if (b.mode === 'bank') {
      d(x, y, 9, mint)
      bullseye(c, x, y, true)
      return
    }
    d(x, y, 8, dark)
    r(x - w, y - 5, w * 2 + 1, 11, brass)
    r(x - w + 1, y - 6, w * 2 - 1, 13, yellow)
    r(x - w + 1, y - 3, w * 2 - 1, 7, hide)
    r(x, y - 3, 1, 7, cream)
    const s = 4 + R(2 * Math.sin(t * 16))
    l(x - 4 - s, y - 4, x - 4 + s, y - 4, cream)
    l(x - 4, y - 4 - s, x - 4, y - 4 + s, cream)
  }
}
