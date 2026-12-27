import {
  rect as r,
  line as l,
  roundSprite as disk,
  ring,
  dark,
  gold,
  mint,
  red,
  cream,
  clamp,
  R,
  canStamp,
  canvas,
} from './ink.js'
import { kickCorners, kickStamp, kickTint, risingRail } from './combat-ui.js'
import { wingPoint, ingotPoint, kickReady } from './loop-boss.js'

const { min, max, sin, cos, PI, abs, hypot } = Math
const violet = '#5c518b',
  steel = '#878bb5',
  ink = '#28243f',
  shadow = '#393456',
  brass = '#c56e34',
  rust = '#813946',
  orange = '#ff8139',
  yellow = '#ffe589',
  teal = '#198b96',
  ice = '#a1edff',
  blue = '#4773ac',
  white = '#fffde8'
const sides = [-1, 1]
const unit = (x) => clamp(x, 0, 1)
const pulse = (t, speed = 8) => sin(t * speed) > 0

// Centered pin-jointed bars keep the same thickness through a swing.
function bar(c, x, y, X, Y, w, col) {
  const d = (w - 1) >> 1
  l(c, x - d, y - d, X - d, Y - d, col, w)
}
function rivet(c, x, y, body = brass) {
  disk(c, x, y, 6, dark)
  disk(c, x, y, 4, body)
  r(c, x - 2, y - 3, 4, 2, cream)
  r(c, x - 1, y - 1, 3, 3, ink)
}

function blade(c, x, y, X, Y, base, tip) {
  bar(c, x, y, X, Y, 9, dark)
  bar(c, x, y, X, Y, 5, base)
  bar(c, x, y - 1, X, Y - 1, 2, tip)
  const h = 0.77
  bar(c, x + (X - x) * h, y + (Y - y) * h, X, Y, 3, tip)
  r(c, X - 1, Y - 1, 3, 3, cream)
}

// The Kestrel's two flight surfaces articulate at the shoulder and wrist.
// Fold the tips inward at the rail and flatten the stroke near the ceiling.
function kestrel(c, s, e) {
  const t = s.age,
    x = e.x,
    y = e.y,
    d = e.face || -1
  const dive = s.targets.some((q) => q.type === 'dive' && q.live && !q.finished && q.sent == null)
  const beat = sin(t * (s.phase ? 13 : 10))
  const rise = dive ? 0 : beat * 14
  const crown = s.phase ? red : gold,
    edge = s.phase ? orange : ice
  const shine = e.flash > 0.4 ? white : cream
  for (const side of sides) {
    const fold = clamp((side > 0 ? 504 - x : x - 8) / 77, 0.32, 1)
    const a = x + side * 11,
      b = y - 4
    const elbow = x + side * (dive ? 21 : 29) * fold
    const elbowY = max(33, y - 9 + rise * 0.32)
    const wrist = x + side * (dive ? 36 : 49) * fold
    const wristY = clamp(y + (dive ? 1 : -8 + rise), 36, 215)
    for (let i = 0; i < 5; i++) {
      const root = wrist - side * i * 5 * fold
      const tip = root + side * ((dive ? 8 : 24) - i * 2) * fold - (dive ? d * 14 : 0)
      const trailing = clamp(wristY + 8 + i * 4 + (dive ? 0 : beat * 8), 38, 237)
      blade(c, root, wristY + i, tip, trailing, i % 2 ? blue : violet, i % 2 ? steel : edge)
    }
    bar(c, a, b, elbow, elbowY, 15, dark)
    bar(c, elbow, elbowY, wrist, wristY, 13, dark)
    bar(c, a, b, elbow, elbowY, 11, brass)
    bar(c, elbow, elbowY, wrist, wristY, 9, shadow)
    bar(c, elbow, elbowY - 3, wrist, wristY - 3, 3, crown)
    bar(c, a, b - 3, elbow, elbowY - 3, 3, yellow)
    rivet(c, elbow, elbowY, violet)
    // Folded grabbers and the notched tail stay inside the body shadow.
    const foot = x + side * 10,
      drop = min(236, y + 22 + 3 * beat)
    bar(c, x + side * 7, y + 7, foot, drop, 7, dark)
    r(c, foot - 3, drop - 5, 6, 7, brass)
    r(c, foot - 3, drop - 2, 6, 3, gold)
    r(c, foot - 1 + side * 3, drop, 2, 5, cream)
    r(c, x + side * 4 - 3, y + 9, 6, 10, shadow)
  }
  disk(c, x, y, 21, dark)
  disk(c, x, y, 18, shadow)
  disk(c, x, y + 3, 14, blue)
  disk(c, x, y + 3, 10, ink)
  // Copper breastplate and split bronze flying helmet.
  for (let i = 0; i < 3; i++) {
    const w = 13 - i * 3
    r(c, x - w, y + 7 + i * 4, w * 2, 4, i === 1 ? brass : rust)
    r(c, x - w, y + 7 + i * 4, w * 2, 1, gold)
  }
  for (const side of sides) {
    bar(c, x + side * 8, y - 10, x + side * 17, y - 21, 8, dark)
    bar(c, x + side * 8, y - 10, x + side * 17, y - 21, 4, crown)
    r(c, x + side * 17 - 2, y - 23, 5, 2, cream)
  }
  const head = x + d * 3
  r(c, head - 16, y - 13, 33, 18, dark)
  r(c, head - 14, y - 15, 29, 8, brass)
  r(c, head - 9, y - 17, 19, 5, crown)
  r(c, head - 6, y - 17, 13, 2, shine)
  for (const side of sides) {
    const eye = head + side * 8
    bar(c, head + side * 2, y - 7, head + side * 15, y - 12, 4, crown)
    r(c, eye - 4, y - 5, 8, 5, s.phase ? red : mint)
    r(c, eye - 1, y - 5, 3, 4, white)
    r(c, eye - 3, y + 2, 7, 2, steel)
  }
  for (let i = 0; i < 10; i++) {
    const w = R(5 * (1 - i / 10)),
      tip = head + d * R(i / 4)
    r(c, tip - w - 2, y - 2 + i, 2 * w + 5, 1, dark)
    r(c, tip - w, y - 2 + i, 2 * w + 1, 1, i < 3 ? shine : gold)
  }
}

function flame(c, x, y, h, col, phase) {
  for (let j = 0; j < h; j += 2) {
    const width = 1 + R(4 * (1 - j / h)),
      left = x + R(sin(phase + j * 0.33) * j * 0.2)
    r(c, left - width, y - j, 2 * width + 1, 2, col)
    if (j < h * 0.55) r(c, left - 2, y - j, 4, 2, yellow)
  }
}
function fist(c, x, y, dir, open) {
  r(c, x - 10, y - 11, 20, 22, dark)
  r(c, x - 8, y - 9, 16, 18, shadow)
  for (let i = 0; i < 3; i++) {
    const left = x - 7 + dir * (i % 2 ? 2 : 0)
    r(c, left, y - 8 + i * 6, 15, 5, brass)
    r(c, left + 1, y - 8 + i * 6, 11, 2, open ? yellow : steel)
  }
  if (open) {
    r(c, x - 12, y - 11, 24, 6, dark)
    r(c, x - 9, y - 10, 18, 4, orange)
    r(c, x - 7, y - 10, 13, 2, cream)
  }
}

// Kiln King walks between casts on two piston shoes. Each arm has its
// own throw, so the raised ladles anticipate the moment metal leaves.
function king(c, s, e) {
  const x = e.x,
    y = e.y,
    t = s.age,
    stride = sin(24 * t) * unit(abs(e.vx) / 100)
  const wind = unit((s.t - s.lock) / (s.launch - s.lock))
  const throwArm = s.t < s.launch ? wind : 1 - unit((s.t - s.launch) / 0.44)
  const fire = s.phase ? red : orange
  for (const side of sides) {
    const foot = x + side * (16 + stride * 5)
    const shoe = 233 - max(0, side * stride * 8)
    bar(c, x + side * 12, y + 14, foot, shoe, 15, dark)
    bar(c, x + side * 12, y + 14, foot, shoe, 9, steel)
    r(c, foot - 14, shoe - 5, 28, 15, dark)
    r(c, foot - 11, shoe - 3, 23, 8, shadow)
    for (let j = -1; j <= 1; j++) r(c, foot - 7 + j * 7, shoe - 3, 4, 7, brass)
    r(c, foot - 12, shoe + 5, 24, 2, steel)
    for (let k of [1, -1]) {
      const a = x + side * 21,
        b = y + k * 13
      const joint = x + side * (37 + k * 2),
        jointY = b + 5 * sin(t * 5 + side + k) - throwArm * 7
      const hand = x + side * (k === 1 ? 51 : 44 + throwArm * 9),
        handY = y + (k === 1 ? 20 - throwArm * 13 : -20 - throwArm * 19) + sin(t * 6 + side) * 2
      bar(c, a, b, joint, jointY, 13, dark)
      bar(c, joint, jointY, hand, handY, 12, dark)
      bar(c, a, b, joint, jointY, 7, brass)
      bar(c, joint, jointY, hand, handY, 6, steel)
      rivet(c, joint, jointY)
      fist(c, hand, handY, side, k < 0 && s.t < s.launch)
    }
  }
  for (const i of [-1, 0, 1]) {
    const chimney = x + i * 15,
      h = i ? 35 : 41
    flame(c, chimney, y - h, 9 + R(6 * (1 + sin(t * 12 + i))) + s.phase * 6, fire, t * 10 + i)
    r(c, chimney - 7, y - h, 14, 20, dark)
    r(c, chimney - 5, y - h + 3, 10, 16, brass)
    r(c, chimney - 5, y - h + 3, 3, 16, gold)
    r(c, chimney - 6, y - h, 12, 4, cream)
  }
  r(c, x - 25, y - 28, 50, 53, dark)
  for (let j = -23; j <= 23; j++) {
    const w = 25 - R(abs(j) * 0.26)
    r(c, x - w, y + j, 2 * w, 1, abs(j) % 8 < 2 ? shadow : rust)
    for (let i = -1; i <= 1; i++) r(c, x + i * 12 + (j % 16 < 8 ? 3 : -3), y + j, 2, 1, shadow)
  }
  for (const yy of [-27, -7, 19]) {
    r(c, x - 28, y + yy, 56, 8, dark)
    r(c, x - 26, y + yy + 2, 52, 4, brass)
    r(c, x - 25, y + yy + 2, 50, 1, gold)
    for (const i of [-21, 21]) r(c, x + i - 1, y + yy + 3, 3, 2, cream)
  }
  r(c, x - 17, y - 19, 34, 12, dark)
  for (const side of sides) {
    bar(c, x + side * 3, y - 12, x + side * 16, y - 16, 5, e.flash > 0.4 ? white : yellow)
    r(c, x + side * 10 - 1, y - 15, 3, 5, fire)
    rivet(c, x + side * 22, y + 9, violet)
  }
  r(c, x - 16, y - 1, 32, 22, dark)
  r(c, x - 13, y + 1, 26, 17, red)
  for (let i = -1; i <= 1; i++)
    flame(c, x + i * 7, y + 15, 10 + R(4 * sin(t * 10 + i)), orange, t * 8 + i)
  for (let i = -1; i <= 1; i++) r(c, x + i * 8 - 1, y, 3, 18, ink)
  r(c, x - 6, y - 22, 12, 4, gold)
}

function pen(c, x, y, col, size = 3) {
  if (x < 3 || x > 509 || y < 30 || y > 242) return
  r(c, x - size, y - size, size * 2 + 1, size * 2 + 1, dark)
  r(c, x - size + 1, y - size + 1, size * 2 - 1, size * 2 - 1, col)
}
// Show the catch on the moving part. Only the nearest usable one locks on.
function catchPlate(c, g, q, y, radius) {
  const [a, b] = g.players
  const ready = kickTint(g.players, kickReady(g, q, a), b && kickReady(g, q, b))
  if (ready) {
    // Fold the frame at the deck on a low dive. Never lose either
    // corner under the meter when the bird reaches the edge.
    const edge = radius + 2
    kickCorners(c, clamp(q.x, edge, 511 - edge), clamp(q.y, 30 + edge, 244 - edge), radius, ready)
  }
  const s = g.loopBoss
  let wind = false
  if (!ready && (q.type === 'dive' || q.type === 'feather')) {
    const u = (s.t + 0.3 * s.speed - q.start) / q.duration
    if (u >= 0 && u < 1) {
      const at = wingPoint(q, u)
      wind = g.players.some(p => p.hp && !p.kickHeld && p.springs && p.dashCD <= 0.15 &&
        hypot(at.x - p.x, at.y - p.y) < 64)
    }
  }
  kickStamp(c, q.x, y - (wind ? 3 : 0), s.t, ready, 1, wind ? cream : gold)
}
function wingCatch(q, t) {
  return !q.finished && q.sent == null && t >= q.start - 0.15 && t < q.start + q.duration
}
function feather(c, x, y, t, color) {
  const dx = sin(t * 16),
    dy = cos(t * 16)
  blade(c, x - 10 * dx, y - 10 * dy, x + 10 * dx, y + 10 * dy, brass, color)
  for (const side of sides)
    bar(
      c,
      x + side * dx * 3,
      y + side * dy * 3,
      x + side * dx * 8 + dy * 6,
      y + side * dy * 8 - dx * 6,
      3,
      color,
    )
}
function claw(c, x, y, t, color, dropping) {
  // Splay the fingers as the winch drops, then clamp shut at deck
  // height. The boot itself stays gold until a kick can connect.
  const open = dropping ? unit((y - 112) / 60) * unit((219 - y) / 26) : 0
  const w = 10 + R(2 * sin(t * 12) + 8 * open), tip = 6 + R(10 * open)
  for (const side of sides) {
    bar(c, x, y - 6, x + side * w, y, 7, dark)
    bar(c, x + side * w, y, x + side * tip, y + 9, 7, dark)
    bar(c, x, y - 6, x + side * w, y, 3, color)
    bar(c, x + side * w, y, x + side * tip, y + 9, 3, color)
    r(c, x + side * tip - 2, y + 7, 5, 3, cream)
  }
  rivet(c, x, y - 6)
}

function hawkField(c, g, s) {
  for (const q of s.targets) {
    if (q.finished) continue
    const t = s.t,
      spent = q.sent != null
    const live = t >= q.start,
      color = spent ? mint : live ? red : s.locked ? gold : cream
    if (!spent) {
      const count = q.type === 'claw' ? 32 : 28
      if (q.rebound && live) {
        for (let j = 0; j <= count; j += 2) {
          const v = wingPoint(q.rebound, j / count)
          pen(c, v.x, v.y, steel, 2)
        }
      }
      const u = unit((t - q.start) / q.duration)
      for (let i = 0; i <= count; i++) {
        const step = u + i / count
        if (step > 1) break
        const v = wingPoint(q, step)
        // Both winches retract toward the same perch. Keep their
        // overlapping sweeps in the background until the claws drop,
        // just as the second dive waits for the bird to turn.
        const sweep = q.type === 'claw' && !live && step > 0.46
        if (sweep || (q.extra && q.type === 'dive' && !s.targets[0].finished)) {
          if (i % 2 === 0) pen(c, v.x, v.y, steel, 2)
        } else pen(c, v.x, v.y, i % 4 === 0 ? color : gold, i % 4 === 0 ? 3 : 2)
      }
      if (q.type === 'claw') {
        r(c, q.to - 20, 238, 40, 5, dark)
        r(c, q.to - 18, 239, 36, 3, color)
        const hookX = s.locked ? q.x : q.to,
          hookY = s.locked ? q.y : 38
        l(c, hookX, 29, hookX, hookY, dark, 4)
        for (let j = 32; j < hookY - 6; j += 8) r(c, hookX - 1, j, 4, 5, steel)
      }
    }
    if (!s.locked) continue
    if (q.type !== 'dive') {
      const x = q.x,
        y = q.y
      if (q.type === 'claw') claw(c, x, y, t, color, live && !spent && x === q.to)
      else feather(c, x, y, t, color)
    }
    // A 30px frame put the lower claw corners under the attack meter
    // just as the winch touched down. Fit the open jaws above the deck.
    if (q.type !== 'dive' && wingCatch(q, t))
      catchPlate(c, g, q, q.y, q.type === 'claw' ? 23 : q.r + 3)
  }
}

function ingot(c, x, y, cool, t, rolling, stompable) {
  if (rolling) {
    disk(c, x, y, 17, dark)
    disk(c, x, y, 14, red)
    disk(c, x, y, 10, orange)
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + t * 7
      r(c, x + cos(a) * 11 - 2, y + sin(a) * 11 - 2, 5, 5, gold)
    }
    rivet(c, x, y)
    return
  }
  const top = cool ? mint : yellow,
    mid = cool ? teal : orange
  for (let i = -11; i <= 11; i++) {
    const w = 12 + R((i + 11) * 0.3)
    r(c, x - w - 2, y + i, 2 * w + 5, 1, dark)
    if (abs(i) < 10) r(c, x - w, y + i, 2 * w + 1, 1, i < -5 ? top : mid)
  }
  r(c, x - 10, y - 5, 20, 1, cream)
  for (let j = -4; j <= 4; j++) r(c, x - 4 + abs(j), y + j + 1, 9 - 2 * abs(j), 1, top)
  if (stompable) {
    const a = R(2 * sin(12 * t))
    for (const d of sides) l(c, x, y - 20 + a, x + d * 6, y - 26 + a, mint, 3)
  }
}

function lava(c, x, w, top, t) {
  for (let i = 0; i < w; i += 5) {
    const h = R(top + sin((x + i) * 0.15 + t * 11) * 2),
      width = min(w - i, 5)
    r(c, x + i, h, width, 244 - h, '#d72f3ddd')
    r(c, x + i, h, width, min(244 - h, 8), orange)
    r(c, x + i, h, width, 2, yellow)
    if (i % 20 === 0) r(c, x + i, min(240, h + 11 + sin(t * 13 + i) * 7), 3, 3, gold)
  }
}

function kilnField(c, g, s) {
  const t = s.t,
    land = t >= s.land,
    hot = land && t < s.cool
  const col = s.locked ? (pulse(t, 11) ? red : orange) : gold
  if (s.move === 'tide' && t < s.cool) {
    if (hot) lava(c, 0, 512, s.heat, t)
    else {
      r(c, 0, 240, 512, 4, col)
      for (let j = 8; j < 512; j += 17) pen(c, j, 187, col, 2)
      for (let j = 12; j < 512; j += 32) {
        const y = 231 - R((t * 22) % 24)
        for (const d of sides) l(c, j, y, j + d * 4, y + 5, col, 2)
      }
    }
  }
  for (const q of s.targets) {
    if (q.finished) continue
    if (!land) {
      for (let i = 0; i <= 24; i++) {
        const when = s.launch + ((s.land - s.launch) * i) / 24
        if (when < t) continue
        const v = ingotPoint(s, q, when)
        pen(c, v.x, v.y, gold, 2)
      }
      if (s.move !== 'tide') {
        const y = s.move === 'wheel' ? 198 : 144
        r(c, q.to - q.r, y, 2 * q.r, 244 - y, '#ff533729')
        r(c, q.to - q.r, 240, 2 * q.r, 4, col)
        for (let i = -q.r; i < q.r; i += 10) pen(c, q.to + i, y, col, 2)
        for (const side of sides) r(c, q.to + side * q.r, y, 2, 244 - y, col)
      }
    }
    if (hot && s.move !== 'tide') lava(c, q.to - q.r, q.r * 2, s.move === 'wheel' ? 198 : 144, t)
    if (t >= s.launch || (s.move === 'wheel' && s.locked)) {
      // Draw the rolling mould in front of the King's feet below.
      if (s.move === 'wheel' && !land) continue
      const cool = t >= s.cool
      // A kicked ingot stays cool on its way back. Retire the stomp
      // chevron with the boot as soon as it leaves the mould.
      const stompable = cool && t < s.end && q.sent == null
      ingot(c, q.x, q.y, cool, t, false, stompable)
      if (stompable) catchPlate(c, g, q, q.y, 21)
      // Steam vents before the mould unlocks. The ingot stays orange
      // and keeps the full lava boundary until the actual cooling tick.
      if (hot && s.cool - t < 0.38) {
        const rise = (0.38 - s.cool + t) * 64
        for (const d of sides) {
          const x = q.x + d * 8 + R(2 * sin(t * 27))
          r(c, x, q.y - 15 - rise, 3, 5, cream)
          r(c, x - d * 2, q.y - 10 - rise, 2, 4, yellow)
        }
      }
    }
  }
}
// Worker snapshots clone the strike objects every frame. Cache the exact
// art inputs across snapshots and bound the number of retained surfaces.
const barbRims = new Map()
function barbRim(c, q, color) {
  const { x, y, r } = q
  const paint = (ctx) => {
    ring(ctx, x - 2, y - 2, r, dark, 5)
    ring(ctx, x - 1, y - 1, r, '#ff234d', 3)
    ring(ctx, x, y, r, color)
  }
  if (!canStamp(c) || c.globalAlpha !== 1) return paint(c)
  // Reuse only the opaque rim. The translucent fill still blends
  // directly into the fight at the original damage radius.
  const key = [x, y, r, color].join(':')
  let rim = barbRims.get(key)
  if (!rim) {
    const half = Math.ceil(r) + 4
    const left = R(x) - half,
      top = R(y) - half
    const image = canvas(2 * half, 2 * half, (ctx) => {
      ctx.translate(-left, -top)
      paint(ctx)
    })
    rim = { image, left, top }
    if (barbRims.size >= 12) barbRims.delete(barbRims.keys().next().value)
    barbRims.set(key, rim)
  }
  c.drawImage(rim.image, rim.left, rim.top)
}
function barbs(c, s, q) {
  const u = unit((s.t - q.at) / (q.due - q.at))
  // The marked position may be right on the deck. Give the visible arc
  // a filled interior and a steady boundary at the damage radius. Only
  // the closing barbs move. Counterable feathers keep their open halos.
  disk(c, q.x, q.y, q.r, u > 0.78 ? '#ff174a55' : '#f9184933')
  barbRim(c, q, u > 0.78 ? white : '#ff9573')
  const radius = q.r + 7 + R((1 - u) * 21)
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5 + u * 0.47,
      x = q.x + cos(a) * radius,
      y = q.y + sin(a) * radius
    if (y < 31 || y > 240) continue
    bar(c, x, y, x - cos(a) * 9, y - sin(a) * 9, 5, dark)
    bar(c, x, y, x - cos(a) * 9, y - sin(a) * 9, 3, u > 0.78 ? white : red)
  }
  pen(c, q.x, q.y, red, 4)
}
function wave(c, s, q) {
  if (!q.live) {
    const x = q.from,
      y = q.extra ? 189 : 207
    for (let i = 0; i < 4; i++) {
      const at = x + q.dir * (8 + i * 11 + R(sin(12 * s.t) * 4))
      // A crest can be winding up behind the orange lava surface.
      for (const d of sides) bar(c, at, y + 5 * d, at + q.dir * 5, y, 5, dark)
      for (const d of sides) bar(c, at, y + 5 * d, at + q.dir * 5, y, 3, i % 2 ? red : cream)
    }
    return
  }
  for (let i = 0; i <= 7; i++) {
    const x = q.x - 3 * i * q.dir,
      height = 32 - i * 4
    r(c, x - 2, 243 - height, 5, height, dark)
    r(c, x, 245 - height, 3, height - 3, i % 2 ? red : orange)
  }
  for (let j = 0; j < 3; j++)
    bar(c, q.x - 4 * q.dir, 210 + j * 10, q.x + 6 * q.dir, 215 + j * 10, 3, cream)
  // Anchor the crest to the actual clearance height, with a bright
  // leading edge that stays visible as the pilots cross the front.
  for (const [w, col] of [
    [7, dark],
    [5, '#ff234d'],
    [1, cream],
  ]) {
    bar(c, q.x - 9 * q.dir, 208, q.x + 4 * q.dir, 208, w, col)
    bar(c, q.x + 4 * q.dir, 208, q.x + 14 * q.dir, 218, w, col)
    bar(c, q.x + 14 * q.dir, 218, q.x + 14 * q.dir, 240, w, col)
  }
}

export function loopField(c, g) {
  const s = g.loopBoss
  if (!s || s.finished) return
  if (s.kind === 'kestrel') hawkField(c, g, s)
  else kilnField(c, g, s)
  if (s.kind === 'kestrel') for (const q of s.hazards) {
    if (!q.spent) barbs(c, s, q)
  }
}

// The King's chassis used to cover the rolling wheel and the entire
// first part of the wave. Keep both in front, but behind the crew.
function kilnStrike(c, s) {
  if (s.move === 'wheel' && s.locked && s.t < s.land)
    for (const q of s.targets) ingot(c, q.x, q.y, false, s.t, true)
  for (const q of s.hazards) {
    if (q.spent) continue
    if (!q.extra || s.hazards[0].spent) {
      const front = q.from + q.dir * (19 + q.v * (s.t - q.due))
      const crest = front + q.dir * q.v * s.speed * 0.65
      for (let x = 8; x < 512; x += 17) {
        if ((x - front) * q.dir > 0 && abs(x - crest) > 26) pen(c, x, 207, orange, 2)
      }
      risingRail(c, crest, 207)
    }
    wave(c, s, q)
  }
}

export function drawLoopBoss(c, g, e) {
  const s = g.loopBoss
  if (!s || s.finished || e.hp <= 0) return
  if (s.kind === 'kestrel') {
    kestrel(c, s, e)
    if (s.locked) for (const q of s.targets)
      if (q.type === 'dive' && wingCatch(q, s.t)) catchPlate(c, g, q, q.y + 12, q.r + 3)
  } else {
    king(c, s, e)
    kilnStrike(c, s)
  }
}
