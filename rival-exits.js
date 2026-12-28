import { canvas, canStamp, rect, line, ring, disk, clamp, cream, dark, gold, R } from './ink.js'
import { drawMarshalHat } from './marshal.js'

const { PI, sin, cos, abs } = Math
const turn = 2 * PI
const sky = '#95eaff',
  violet = '#c1a1ff',
  fire = '#ff7538',
  brass = '#bf6636'
const unit = (p, from, to) => clamp((p - from) / (to - from), 0, 1)
function ease(p, from, to) {
  const u = unit(p, from, to)
  return u * u * (3 - 2 * u)
}

function glint(c, x, y, n, tint) {
  if (n < 1) return
  line(c, x - n, y, x + n, y, tint)
  line(c, x, y - n, x, y + n, tint)
  disk(c, x, y, R(n / 4), cream)
}

function bee(c, x, y, t) {
  const wing = sin(t) > 0 ? 1 : 3
  rect(c, x - 4, y - 2, 9, 5, dark)
  rect(c, x - 2, y - 1, 2, 3, gold)
  rect(c, x + 1, y - 1, 2, 3, gold)
  rect(c, x - 4, y - 2 - wing, 4, wing, cream)
  rect(c, x + 1, y - 2 - wing, 4, wing, sky)
}

function bubbles(c, x, y, p, width, height, n) {
  for (let i = 0; i < n; i++) {
    const u = (p + i / n) % 1
    const a = x + sin(17 * i + u * 3) * (2 + width * u)
    const b = y - u * height
    const r = 1 + (i % 4)
    ring(c, a, b, r, sky)
    rect(c, a - r + 1, b - r + 1, 2, 1, cream)
  }
}

// The showdown and its second wind play behind the moving machine. Keep
// the action attached to its hardware so the open lanes stay readable.
export function rivalShift(c, g, e, p, phase) {
  if (p <= 0 || p >= 1) return
  const { x, y } = e
  const hot = phase > 1
  const thrust = ease(p, 0, 0.3) - ease(p, 0.58, 1)
  c.globalAlpha *= ease(p, 0, 0.12) * (1 - ease(p, 0.73, 1))
  switch (e.kind) {
    case 'baron': {
      // Racing streamers give way to two white-hot prop wash trails.
      const f = e.rushDir === 1 ? -1 : 1
      for (const d of [-1, 1]) {
        for (let j = 0; j < 26 * thrust; j++) {
          const u = j / 26
          const a = x + f * (42 + 2 * j)
          const b = y - 10 + d * (8 + 12 * u) + sin(9 * u - p * 24) * (1 + 5 * u)
          const h = R((hot ? 8 : 6) * (1 - u))
          rect(c, a, b, 3, h + 2, hot ? fire : dark)
          rect(c, a, b + 1, 3, h, hot ? gold : j % 10 < 3 ? cream : '#d04648')
          if (hot) rect(c, a, b + 2, 3, h / 2, cream)
        }
      }
      break
    }
    case 'twins': {
      const d = e.id ? -1 : 1,
        color = e.id ? sky : gold
      const count = hot ? 4 : 10
      for (let i = 0; i < count; i++) {
        const a = d * ((turn * i) / count + p * (hot ? 9 : 3))
        if (hot) {
          for (let j = 0; j < 10; j++) {
            const t = a - j * 0.11 * d,
              r = 25 + thrust * (8 + j)
            rect(c, x + r * cos(t), y + r * sin(t), j < 4 ? 3 : 2, 2, j < 2 ? cream : color)
          }
        } else {
          const ax = x + 21 * cos(a - 0.34 * d),
            ay = y + 21 * sin(a - 0.34 * d)
          const bx = x + (22 + 14 * thrust) * cos(a),
            by = y + (22 + 14 * thrust) * sin(a)
          line(c, ax - 3, ay - 3, bx - 3, by - 3, dark, 6)
          line(c, ax - 2, ay - 2, bx - 2, by - 2, color, 4)
          rect(c, bx - 2, by - 2, 3, 2, cream)
        }
      }
      break
    }
    case 'marshal': {
      for (const d of [-1, 1]) {
        if (!hot) {
          const a = x + d * (23 + 22 * thrust),
            b = y - 9 - 8 * thrust
          for (let j = 0; j < 5; j++) {
            const t = (turn * j) / 5 + d * ease(p, 0, 0.61) * PI + PI / 2
            const u = a + 10 * cos(t),
              v = b + 10 * sin(t)
            line(c, a - 2, b - 2, u - 2, v - 2, brass, 4)
            line(c, a - 1, b - 1, u - 1, v - 1, gold, 2)
            disk(c, u, v, 2, cream)
          }
          disk(c, a, b, 6, gold)
          disk(c, a, b, 4, brass)
          glint(c, a, b, 3, cream)
        } else {
          // Three spent shells per side, spinning end over end.
          for (let i = 0; i < 3; i++) {
            const u = unit(p, 0.075 * i, 0.85 + 0.075 * i)
            const a = x + d * (14 + (72 - i * 11) * u),
              b = y - 5 - (49 + i * 10) * sin(PI * u) + 20 * u
            const dx = 6 * cos(17 * u),
              dy = 6 * sin(17 * u)
            line(c, a - 2, b - 2, a + dx - 2, b + dy - 2, dark, 5)
            line(c, a - 1, b - 1, a + dx - 1, b + dy - 1, gold, 3)
            rect(c, a - 2, b - 1, 4, 2, cream)
          }
        }
      }
      break
    }
    case 'kraken': {
      // Vent the helmet first, then blow both ballast tanks.
      if (!hot) bubbles(c, x, y - 42, p * 1.5, 30, 54, 15)
      else
        for (const d of [-1, 1]) {
          for (let j = 0; j < 5; j++) {
            const u = (p * 2 + j / 5) % 1
            const a = x + d * (33 + 33 * u),
              b = y - 10 - 16 * u + sin(11 * u) * 3
            line(c, a, b, a + 11 * d, b - 5, j % 2 ? sky : cream, 2)
          }
          bubbles(c, x + 52 * d, y - 14, p, 19, 50, 8)
        }
      break
    }
    case 'queen': {
      for (const d of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const a = x + d * (33 + thrust * (j % 2 ? 30 : 13)),
            b = y - 25 + (j - 1) * 11
          if (hot) {
            const u = (p + j / 4) % 1
            bee(c, x + d * (26 + 58 * u), y - 16 + 27 * sin(turn * u + 3 * p), u * 39)
          } else {
            for (let i = 0; i < 6; i++) {
              const t = (turn * i) / 6
              line(
                c,
                a + 11 * cos(t),
                b + 11 * sin(t),
                a + 11 * cos(t + turn / 6),
                b + 11 * sin(t + turn / 6),
                i < 3 ? gold : cream,
                2,
              )
            }
          }
        }
      }
      break
    }
    case 'oracle': {
      // The chart unwinds into three bright, counter-rotating clock hands.
      const r = 33 + thrust * (hot ? 36 : 22)
      for (let i = 0; i < 9; i++) {
        const a = (turn * i) / 9 + (hot ? -1 : 1) * ease(p, 0, 0.87) * PI
        const b = a + turn / 9
        const major = i % 3 === 1
        const reach = hot && !major ? r - 17 : r
        const ax = x + reach * cos(a),
          ay = y + reach * sin(a)
        if (hot && major) {
          line(c, x + 32 * cos(a), y + 32 * sin(a), ax, ay, brass, 4)
          line(c, x + 32 * cos(a), y + 32 * sin(a), ax, ay, gold, 2)
          disk(c, ax, ay, 6, dark)
          ring(c, ax, ay, 6, gold)
        }
        if (!hot && i % 3 !== 2) line(c, ax, ay, x + r * cos(b), y + r * sin(b), violet)
        glint(c, ax, ay, major ? 6 : 3, i % 2 ? sky : gold)
      }
      break
    }
    case 'digger': {
      const face = e.face === 1 ? 1 : -1
      if (hot) {
        for (const d of [15, 31]) {
          for (let j = 0; j < 7; j++) {
            const u = (p * 2 + j / 7) % 1
            const a = x - face * (d + 1 + 18 * u) + sin(10 * u) * 4,
              b = y - 31 - d * 0.65 - 49 * u
            const r = R(5 + 5 * sin(u * PI))
            disk(c, a, b, r + 2, dark)
            disk(c, a, b, r, u < 0.28 ? fire : '#866283')
            disk(c, a - 2, b - 3, r - 3, u < 0.28 ? gold : '#c8aac2')
          }
        }
      } else {
        for (let j = -3; j <= 3; j++) {
          const t = j * 0.38,
            reach = (j % 2 ? 65 : 78) * thrust
          for (let i = 0; i < 20; i++) {
            const a = x + (reach * i * sin(t)) / 20,
              b = y - (reach * i * cos(t)) / 20
            const w = R(13 * (1 - i / 20))
            rect(c, a - w - 1, b - 4, w * 2 + 4, 8, dark)
            rect(c, a - w, b - 3, w * 2 + 2, 6, brass)
            rect(c, a - w + 1, b - 3, w, 5, gold)
            rect(c, a - w + 1, b - 3, 2, 5, cream)
          }
        }
      }
      break
    }
  }
}

// Separate existing sprite parts at their actual joints. Keep all clip
// edges on the pixel grid, including on the frame where the joint breaks.
function crop(c, x, y, w, h) {
  c.beginPath()
  c.rect(R(x), R(y), R(w), R(h))
  c.clip()
}

function airship(c, { x, y }, p, draw) {
  const t = unit(p, 0.06, 1),
    split = ease(p, 0.03, 0.29)
  const bx = R(x + (x < 256 ? 1 : -1) * 97 * t * t + sin(16 * t) * 4 * split),
    by = R(y - 12 * split - 118 * t * t)
  const impact = Math.sqrt(Math.max(0, 204 - y) / 239)
  const bounce = unit(t, impact, impact + 0.19)
  const ax = R(x - 23 * t),
    ay = R(Math.min(209, y + 5 * split + 239 * t * t) - 8 * sin(PI * bounce))
  // The gasbag and basket shoot in opposite directions. A snapped
  // suspension cable whips loose on either side of the gondola.
  c.save()
  crop(c, bx - 75, by - 60, 150, 73)
  draw(bx, by)
  c.restore()
  if (t < impact + 0.27) {
    c.save()
    c.globalAlpha *= 1 - ease(t, impact + 0.1, impact + 0.27)
    crop(c, ax - 73, ay + 13, 146, 245 - ay - 13)
    draw(ax, ay)
    c.restore()
    if (t < impact)
      for (const d of [-1, 1]) {
        const a = ax - 4 + d * 13
        const b = a + (d * 5 + sin(21 * t) * 7) * split
        line(c, a, ay + 18, b, ay + 15 - 14 * split, dark, 3)
        line(c, a + 1, ay + 18, b + 1, ay + 15 - 14 * split, cream)
      }
    if (bounce > 0 && bounce < 1)
      for (let i = -4; i <= 4; i++) {
        const a = ax + i * 15 * bounce
        const b = 241 - (12 + 3 * abs(i)) * sin(PI * bounce)
        line(c, a, b, a + 2 * i * (1 - bounce), b - 4, i % 2 ? gold : cream, 2)
      }
  }
  for (let j = 0; j < 12; j++) {
    const u = (2 * p + j / 12) % 1
    const a = bx + sin(u * 9 + 2 * j) * (10 + 12 * u)
    const b = by + 10 + u * 46
    const r = R(10 * split * (1 - u))
    if (r > 0) {
      disk(c, a, b, r + 1, '#c43542')
      disk(c, a, b - 1, r, j % 3 ? fire : gold)
      disk(c, a + 1, b - 2, R(r * 0.6), j % 3 ? gold : cream)
    }
  }
}

function saw(c, e, p, draw) {
  const t = unit(p, 0.06, 0.8),
    f = e.id ? -1 : 1,
    tint = e.id ? sky : gold
  // Two sheared rims leave a free-spinning axle. Stay near the
  // defeated twin in case its partner is still in combat.
  for (const d of [-1, 1]) {
    const x = R(e.x + d * t * 35),
      y = R(e.y + d * f * 9 * t + 41 * t * t - 19 * t)
    c.save()
    c.globalAlpha *= 1 - ease(t, 0.44, 1)
    crop(c, x - (d < 0 ? 32 : 0), y - 32, 32, 64)
    draw(x, y)
    const height = R(20 * ease(p, 0, 0.08))
    line(c, x + (d < 0 ? -1 : 0), y - height, x + (d < 0 ? -1 : 0), y + height, tint)
    c.restore()
  }
  const u = ease(p, 0.02, 0.19) - ease(p, 0.64, 0.92)
  const r = R(12 * u)
  if (!r) return
  disk(c, e.x, e.y, r + 1, dark)
  ring(c, e.x, e.y, r, tint, 2)
  for (let i = 0; i < 4; i++) {
    const a = f * p * 16 + (PI * i) / 2
    line(c, e.x, e.y, e.x + r * cos(a), e.y + r * sin(a), tint, 2)
  }
  glint(c, e.x, e.y, 7 * sin(PI * u) + 2, cream)
}

function sheriff(c, e, p, draw) {
  const f = e.face === 1 ? 1 : -1,
    toward = e.x > 256 ? -1 : 1
  const t = unit(p, 0, 0.75),
    drop = ease(p, 0, 0.45)
  const x = R(e.x - 9 * f * sin(PI * drop)),
    y = R(e.y + (212 - e.y) * drop)
  const tilt = e.angle ?? (f > 0 ? 0 : PI)
  const down = f > 0 ? 0.41 : PI - 0.41
  const arc = Math.atan2(sin(down - tilt), cos(down - tilt))
  c.save()
  c.globalAlpha *= 1 - ease(p, 0.5, 0.79)
  draw(x, y, { hp: 0, angle: tilt + arc * drop })
  c.restore()
  const a = e.x + toward * (76 * t + 13 * (p - t * 0.75))
  const b = e.y - 22 + (256 - e.y) * t - 76 * sin(t * PI) - 11 * sin(unit(p, 0.75, 1) * PI)
  c.save()
  c.translate(R(a), R(b))
  c.rotate(toward * (turn * t - 0.31 * sin(unit(p, 0.75, 1) * PI)))
  c.scale(-f, 1)
  c.translate(0, 22)
  drawMarshalHat(c)
  c.restore()
  if (p > 0.73)
    for (const d of [-1, 1]) {
      const u = unit(p, 0.73, 0.97)
      glint(c, a + 29 * d, 233 - 13 * u, 6 * sin(PI * u), gold)
    }
}

function diver(c, { x, y }, p, draw) {
  const sink = ease(p, 0.14, 0.79)
  const a = R(x + 8 * sin(13 * sink)),
    b = R(y + 88 * sink)
  const sea = R(Math.min(243, y + 63) - 41 * sink)
  c.save()
  crop(c, x - 99, 0, 198, sea)
  draw(a, b)
  // Fractures spread across the porthole before it goes under.
  for (let i = 0; i < 5; i++) {
    const t = (i * turn) / 5 + 0.3,
      r = 18 * ease(p, 0.02 * i, 0.15 + 0.025 * i)
    const ax = a + r * 0.5 * cos(t + 0.32),
      ay = b + 2 + r * 0.5 * sin(t + 0.32)
    line(c, a, b + 2, ax, ay, cream)
    line(c, ax, ay, a + r * cos(t), b + 2 + r * sin(t), sky)
  }
  c.restore()
  const size = ease(p, 0, 0.2) - ease(p, 0.69, 1)
  for (let i = -7; i < 7; i++) {
    const crest = sin(i * 2 + 18 * p)
    const u = x + 10 * i * size
    line(
      c,
      u,
      sea + crest * 2,
      u + 10 * size,
      sea + sin(i * 2 + 2 + 18 * p) * 2,
      i % 3 ? sky : cream,
      2,
    )
    rect(c, u + 3, sea + 5, 7 * size, 1, '#29b4df')
  }
  bubbles(c, x, Math.min(b, sea), p * 1.4, 49, 71, 19)
}

// A compound clip gets applied to every stroke of the animated boss.
// Instead, draw once at world scale, then copy the disjoint integer spans.
// One shared plate covers both the full comb and the open eye.
let plate
const ox = 60, oy = 58
function reveal(c, x, y, draw, spans) {
  if (!canStamp(c)) return draw()
  plate ??= canvas(132, 123, () => {}).getContext('2d')
  const left = R(x) - ox, top = R(y) - oy
  plate.clearRect(0, 0, plate.canvas.width, plate.canvas.height)
  plate.save()
  plate.translate(-left, -top)
  draw(x, y, undefined, plate)
  plate.restore()
  spans((dx, dy, w, h) => {
    c.drawImage(plate.canvas, ox + dx, oy + dy, w, h, R(x) + dx, R(y) + dy, w, h)
  })
}

function colony(c, g, { x, y, phase }, p, draw) {
  const f = (g.players.find((a) => a.hp > 0) || g.players[0]).x > x ? 1 : -1
  // A honeycomb of holes opens in the shell, each releasing a worker.
  const t = ease(p, 0.03, 0.46)
  if (t < 1) {
    reveal(c, x, y, draw, (copy) => {
      // Remove the crown at the headband before it starts tumbling.
      plate.clearRect(ox + 10 * f - 18, oy - 53, 36, 33)
      for (let i = -5; i <= 5; i++)
        for (let j = -4; j <= 4; j++) {
          const w = R(12 * (1 - t ** (1 + abs((i * 7 + j * 5) % 4))))
          const inset = R((12 - w) / 2)
          if (w) copy(12 * i + inset, 12 * j + (i % 2) * 5 + inset, w, w)
        }
    })
  }
  for (let i = 0; i < 24; i++) {
    const u = unit(p, (i % 7) * 0.04, 1)
    if (!u) continue
    const dir = i % 2 ? 1 : -1,
      a = i * 2.4 + 4 * u
    const dx = cos(a) * (20 + 21 * u) + dir * 113 * u * u
    const dy = sin(a) * (22 + 27 * u) - u * 55
    bee(c, x + dx, y + dy, p * 45 + i)
  }
  const s = unit(p, 0, 0.78),
    hop = unit(p, 0.78, 1)
  const a = x + f * (10 + 29 * s + 16 * hop),
    b = y - 23 + (259 - y) * s * s - 24 * sin(PI * s) - 15 * sin(PI * hop)
  c.save()
  c.translate(R(a), R(b))
  c.rotate(f * (0.7 * sin(turn * s) - 0.25 * sin(PI * hop)))
  for (let i = -1; i <= 1; i++) {
    const h = i ? 13 : 22
    for (let j = 0; j < h; j++) {
      const w = R(9 * (1 - j / h))
      rect(c, i * 14 - w, -j, w * 2 + 1, 1, dark)
      rect(c, i * 14 - w + 3, -j, w * 2 - 5, 1, phase ? fire : gold)
    }
    disk(c, i * 14, -h, 3, dark)
    disk(c, i * 14, -h, 1, '#ff81ae')
  }
  rect(c, -17, -2, 35, 8, dark)
  rect(c, -15, 0, 31, 3, gold)
  disk(c, 0, 1, 6, dark)
  disk(c, 0, 1, 4, '#d83b58')
  rect(c, -2, -2, 2, 3, cream)
  c.restore()
}

function eclipse(c, { x, y }, p, draw) {
  // Keep the orrery turning as the eye shuts. Twelve loose hour
  // markers wind backward into one star and then vanish.
  const t = ease(p, 0, 0.56)
  const r = R(58 * (1 - t))
  if (r) {
    reveal(c, x, y, draw, (copy) => {
      for (let i = -24; i < 24; i++) {
        const h = R(r * (1 - ((i + 0.5) / 24) ** 2))
        if (h) copy(2 * i, -h, 2, 2 * h)
      }
    })
    for (let i = -24; i < 24; i++) {
      const h = R(r * (1 - ((i + 0.5) / 24) ** 2))
      const w = R(3 * t)
      rect(c, x + i * 2, y + h, 2, w, violet)
      rect(c, x + i * 2, y - h - w, 2, w, sky)
    }
  }
  const orbit = 38 + 32 * sin(PI * ease(p, 0.04, 0.74)) - 38 * ease(p, 0.49, 0.8)
  for (let j = 0; j < 12; j++) {
    const a = (j * turn) / 12 - p * p * turn
    const dx = orbit * cos(a),
      dy = orbit * sin(a)
    const u = x + dx,
      v = y + dy
    line(c, u, v, u - dy * 0.18, v + dx * 0.18, violet)
    glint(c, u, v, 2 + 3 * sin(PI * p), j % 3 ? sky : gold)
  }
  glint(c, x, y, 28 * sin(PI * unit(p, 0.57, 0.97)), cream)
}

function quarry(c, e, p, draw) {
  const f = e.face === 1 ? 1 : -1,
    split = ease(p, 0.05, 0.34)
  const t = unit(p, 0.04, 0.67)
  const x = R(e.x - 14 * f * split),
    y = R(e.y + (225 - e.y) * t * t)
  // The auger snaps at the bearing while the chassis sinks onto its
  // track. Keep the front tread with the chassis below the bearing.
  // Two rectangular scissors avoid a path mask on every stroke. Keep
  // the fade on the strokes themselves so overlapping parts still blend.
  if (p < 0.72) {
    const opacity = 1 - ease(p, 0.4, 0.72)
    c.save()
    c.globalAlpha *= opacity
    crop(c, x + (f === 1 ? -82 : -26), 0, 108, y + 23)
    draw(x, y)
    c.restore()
    c.save()
    c.globalAlpha *= opacity
    crop(c, x - 82, y + 23, 164, 23)
    draw(x, y)
    c.restore()
  }
  const bounce = unit(p, 0.67, 0.84)
  const a = R(e.x + 38 * f * t + 8 * f * bounce),
    b = R(e.y + (221 - e.y) * t - 39 * sin(PI * t) - 7 * sin(PI * bounce))
  c.save()
  c.globalAlpha *= 1 - ease(p, 0.59, 0.84)
  crop(c, a + (f === 1 ? 26 : -90), b - 22, 64, 45)
  draw(a, b)
  c.restore()
  if (bounce > 0 && bounce < 1)
    for (let i = -3; i <= 3; i++) {
      const ax = a + f * 30 + i * 9 * bounce
      const ay = 242 - (28 - 5 * abs(i)) * sin(PI * bounce)
      line(c, ax, ay, ax + i, ay - 5, i % 2 ? gold : cream, 2)
    }
  for (let i = 0; i < 4; i++) {
    const u = unit(p, 0.13 + 0.052 * i, 0.85 + 0.05 * i)
    if (!u) continue
    const d = i < 2 ? 1 : -1
    const ax = e.x + (24 - 18 * i) * f + d * f * u * (i % 2 ? 54 : 75)
    const ay = e.y + 27 + (208 - e.y) * u - (i % 2 ? 43 : 27) * abs(sin(u * PI * 1.6)) * (1 - u)
    const r = R(8 * (1 - ease(u, 0.74, 1)))
    if (!r) continue
    disk(c, ax, ay, r + 1, dark)
    ring(c, ax, ay, r, '#8b95b3', 2)
    disk(c, ax, ay, R(r / 3), brass)
    line(c, ax, ay, ax + r * cos(d * u * 13), ay + r * sin(d * u * 13), gold, 2)
  }
}

export function rivalFall(c, g, e, p, draw) {
  if (p >= 1) return
  c.globalAlpha *= 1 - ease(p, 0.8, 1)
  switch (e.kind) {
    case 'baron':
      return airship(c, e, p, draw)
    case 'twins':
      return saw(c, e, p, draw)
    case 'marshal':
      return sheriff(c, e, p, draw)
    case 'kraken':
      return diver(c, e, p, draw)
    case 'queen':
      return colony(c, g, e, p, draw)
    case 'oracle':
      return eclipse(c, e, p, draw)
    case 'digger':
      return quarry(c, e, p, draw)
  }
}
