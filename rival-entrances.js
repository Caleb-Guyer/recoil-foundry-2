import { rect, line, ring, disk, clamp, cream, dark, gold, R } from './ink.js'

const { PI, sin, cos, abs } = Math
const turn = 2 * PI
const unit = (p, from, to) => clamp((p - from) / (to - from), 0, 1)
function ease(p, from, to) {
  const u = unit(p, from, to)
  return u * u * (3 - 2 * u)
}
function glint(c, x, y, size, color) {
  const s = R(size)
  if (s < 1) return
  line(c, x - s, y, x + s, y, color)
  line(c, x, y - s, x, y + s, color)
  if (s > 3) disk(c, x, y, 2, cream)
}

// The airship comes down to hook the rail, then winches the anchor
// up into the gondola as the propeller kicks into reverse.
function baron(c, e, p, draw) {
  const pass = ease(p, 0, 0.48)
  const trim = ease(p, 0.43, 0.91)
  const x = e.x + 173 * (1 - pass) - 69 * (pass - trim)
  const y = e.y - 51 * (1 - pass) + 43 * (pass - trim) - 8 * sin(PI * trim)
  const thrust = sin(PI * unit(p, 0.12, 0.81))
  const winch = ease(p, 0.12, 0.404) - ease(p, 0.589, 0.87)
  if (winch > 0) {
    const ax = R(x + 6 + (380 - x - 6) * winch)
    const ay = R(y + (230 - y) * winch)
    const distance = Math.hypot(ax - x - 6, ay - y)
    line(c, x + 4, y, ax - 2, ay, dark, 5)
    for (let j = 0; j < distance; j += 4) {
      const u = j / distance
      rect(c, ax - 1 + (x + 6 - ax) * u, ay - (ay - y) * u, 3, 2, j % 8 ? '#8194b6' : cream)
    }
    for (let i = 0; i < 2; i++) {
      const col = i ? gold : dark,
        w = i ? 3 : 7,
        k = (w - 1) / 2
      line(c, ax - k, ay - k - 5, ax - k, ay - k + 11, col, w)
      line(c, ax - k - 6, ay - k, ax - k + 6, ay - k, col, w)
      for (const d of [-1, 1]) {
        line(c, ax - k, ay - k + 11, ax - k + 10 * d, ay - k + 5, col, w)
        rect(c, ax - k + 10 * d, ay - k + 3, w, w + 3, col)
      }
    }
    if (p > 0.39 && p < 0.58) {
      const u = unit(p, 0.39, 0.58)
      for (let i = 0; i < 10; i++) {
        const sx = ax + (i % 2 ? 1 : -1) * u * (20 + 5 * i)
        const sy = 243 - sin(PI * u) * (4 + i * 2)
        line(c, sx, sy, sx + 4, sy - 1, i % 3 ? gold : cream, 2)
      }
    }
  }
  for (let j = 0; j < 13; j++) {
    const u = (p * 3.1 + j / 13) % 1
    const len = R(thrust * (1 - u) * 23)
    if (!len) continue
    const cx = x + 43 + 98 * u,
      cy = y - 8 + sin(20 * p + 3 * j) * (9 + 17 * u)
    line(c, cx, cy, cx + len, cy - 2, j % 3 ? cream : gold)
  }
  draw(x, y, { wind: thrust, open: thrust * 0.55 })
  if (p > 0.38 && p < 0.83) {
    const u = unit(p, 0.38, 0.83)
    for (const d of [-1, 1]) {
      const len = R(sin(u * PI) * 29)
      const cx = x - 11 + d * (13 + 72 * u)
      const cy = y + 36 + 22 * u
      line(c, cx, cy, cx + len * d, cy - 4, cream)
      line(c, cx + d * 8, cy + 5, cx + d * (8 + len * 0.55), cy + 4, gold)
    }
  }
}

// The hubs are 26 pixels across from centre to tooth. They meet for a
// beat, counter-rotate against one another and bounce to opposite corners.
function saw(e, p) {
  const d = e.id ? 1 : -1
  const u = unit(p, 0.06, 0.405)
  const jump = unit(p, 0.47, 0.92)
  const spring = 1 - (1 - jump) ** 3
  const arc = sin(jump * PI * 1.4) * (1 - jump)
  return [
    367 + (1 - u) * (e.id ? 175 : -43) + (e.x - 367) * spring + d * 47 * arc,
    137 + d * (26 + (1 - u) * (e.id ? 62 : 164)) + (e.y - 137 - d * 26) * spring + d * 45 * arc,
  ]
}

function twins(c, e, p, draw) {
  const scrape = sin(PI * unit(p, 0.28, 0.59))
  const tint = e.id ? '#87efff' : '#ff9949'
  const [x, y] = saw(e, p)
  const [a, b] = saw(e, p - 0.05)
  const [tailX, tailY] = saw(e, p - 0.1)
  for (let i = -1; i <= 1; i++) {
    const offset = i * 12
    if (abs(x - tailX) + abs(y - tailY) > 8) {
      line(c, tailX + offset, tailY - offset, a + offset, b - offset, tint)
      line(c, a + offset, b - offset, x + offset, y - offset, tint, 2)
    }
  }
  draw(x, y, { wind: scrape, open: scrape })
  if (!e.id) return
  const u = unit(p, 0.393, 0.72)
  if (u === 0 || u === 1) return
  for (let i = 0; i < 24; i++) {
    const d = i % 2 ? 1 : -1
    const dx = d * (28 + ((i * 17) % 74))
    const dy = ((i * 23) % 89) - 48
    const sx = 367 + dx * u,
      sy = 137 + dy * u + 27 * u * u
    line(
      c,
      sx,
      sy,
      sx + dx * 0.09 * (1 - u),
      sy + dy * 0.09 * (1 - u),
      i % 3 ? gold : cream,
      i % 4 ? 1 : 2,
    )
  }
  glint(c, 367, 137, 16 * Math.max(0, 1 - 3 * u), cream)
}

// Roll in on locked brakes, spin the six-shooter around its pivot, toss a
// real Marshal coin, then shoot it at the apex. The gun finishes level.
function marshal(c, e, p, draw) {
  const roll = ease(p, 0, 0.395)
  const x = e.x + 152 * (1 - roll) - 9 * sin(PI * unit(p, 0.28, 0.53))
  const toss = unit(p, 0.29, 0.655)
  const cx = x - 21 - 55 * toss
  const cy = e.y - 8 - 126 * toss * (2 - toss)
  const aim = Math.atan2(-141, -68) + turn
  const bang = unit(p, 0.655, 0.83)
  const fire = bang * (1 - bang) ** 4 * 12
  const angle =
    PI +
    turn * ease(p, 0.1, 0.514) +
    (aim - PI) * (ease(p, 0.43, 0.596) - ease(p, 0.75, 0.93)) +
    0.27 * fire
  if (p > 0.11 && p < 0.476) {
    for (let i = 0; i < 12; i++) {
      const u = (i * 0.22 + 5 * p) % 1
      const sx = x + 8 + u * (24 + 4 * i)
      const sy = 242 - sin(u * PI) * (2 + i)
      line(c, sx, sy, sx + 5, sy - 1, i % 2 ? cream : gold)
    }
  }
  draw(x, e.y, {
    angle,
    wind: Math.min(1, fire),
    open: fire,
    coin: toss > 0 && toss < 1 ? { x: cx, y: cy } : null,
  })
  if (bang > 0 && bang < 1) {
    if (bang < 0.3) line(c, x - 8 + cos(aim) * 29, e.y + 7 + sin(aim) * 29, cx, cy, cream, 2)
    glint(c, cx, cy, 14 * (1 - bang) ** 2, cream)
    for (let i = 0; i < 10; i++) {
      const a = (i * turn) / 10
      const dx = cos(a) * (i % 2 ? 25 : 39),
        dy = sin(a) * (i % 2 ? 25 : 39)
      const sx = cx + dx * bang,
        sy = cy + dy * bang + 20 * bang * bang
      line(c, sx, sy, sx + dx * 0.12, sy + dy * 0.12, gold, 2)
    }
  }
  glint(c, x + 10, e.y + 8, 7 * sin(PI * unit(p, 0.79, 0.977)), gold)
}

// A line of bubbles rises first. Water entrained by the bell shears
// away in a crown of spray before the arms settle over the platform.
function kraken(c, e, p, draw) {
  const surge = ease(p, 0.12, 0.52)
  const x = e.x + 9 * sin(PI * surge)
  const y = e.y + 174 * (1 - surge) - 18 * (surge - ease(p, 0.48, 0.83))
  const foam = '#99faff',
    water = '#1988c6'
  for (let i = 0; i < 26; i++) {
    const u = unit(p, i * 0.009, 0.47 + i * 0.014)
    if (!u || u === 1) continue
    const sx = e.x + ((i * 37) % 137) - 68 + 6 * sin(i + u * 9)
    const sy = 237 - (102 + (i % 6) * 17) * u
    const size = 1 + R(4 * sin(PI * u))
    ring(c, sx, sy, size, foam)
    rect(c, sx - 1, sy - size, 2, 1, cream)
  }
  c.save()
  c.beginPath()
  c.rect(0, 0, 512, 244)
  c.clip()
  draw(x, y, { wind: sin(PI * surge) })
  for (let i = 0; i < 38; i++) {
    const u = unit(p, 0.135 + (i % 5) * 0.024, 0.716 + (i % 7) * 0.033)
    if (!u || u === 1) continue
    const d = i % 2 ? 1 : -1
    const dx = d * (29 + ((i * 17) % 67)),
      h = 51 + ((i * 29) % 102)
    const sx = e.x + d * 14 + dx * u,
      sy = 244 - 4 * u * (1 - u) * h
    const w = R((1 - u) * 5) + 1
    const tail = Math.min(u, (1 - u) * 0.27)
    const tx = sx - dx * tail,
      ty = 244 - 4 * (u - tail) * (1 - u + tail) * h
    line(c, tx, ty, sx, sy, water, w)
    line(c, tx, ty, sx, sy, foam)
    disk(c, sx, sy, R(w * 0.7), i % 3 ? foam : cream)
  }
  c.restore()
}

// Five rows of tightly packed wax cells form a royal seal. They hatch
// from the centre out, leaving the queen airborne and the workers free.
function wax(c, x, y, s, i) {
  const h = R(s * 0.87)
  for (let j = -h; j <= h; j++) {
    const w = R(s - abs(j) * 0.56)
    const col =
      j === -h || j === h
        ? dark
        : j < -h + 3
          ? cream
          : j > h - 4
            ? '#cd5731'
            : i % 3
              ? '#ffb232'
              : '#ffda57'
    rect(c, x - w - 1, y + j, w * 2 + 3, 1, dark)
    rect(c, x - w, y + j, w * 2 + 1, 1, col)
  }
  if (s > 8) {
    const w = R(s * 0.53)
    disk(c, x, y, w, '#cf592c')
    disk(c, x, y + 1, w - 1, '#ff892b')
    rect(c, x - 3, y - 4, 4, 2, cream)
  }
}
function queen(c, e, p, draw) {
  const x = e.x,
    y = e.y + 18 - 18 * ease(p, 0.397, 0.815) - 9 * sin(PI * unit(p, 0.4, 0.88))
  if (p > 0.36) {
    c.save()
    c.globalAlpha *= ease(p, 0.36, 0.47)
    draw(x, y)
    c.restore()
  }
  let i = 0
  for (let col = -2; col <= 2; col++) {
    const limit = 2 - abs(col) * 0.5
    for (let row = -limit; row <= limit; row++, i++) {
      const dx = 24 * col,
        dy = 28 * row
      const dep = Math.max(abs(col), abs(row) + abs(col) / 2)
      const build = ease(p, dep * 0.065, 0.189 + dep * 0.065)
      const hatch = ease(p, 0.35 + dep * 0.045, 0.58 + dep * 0.045)
      const size = R(16 * build * (1 - hatch))
      if (size > 0)
        wax(c, e.x + dx * (1 + hatch * 0.72), e.y + 18 + dy * (1 + hatch * 0.72), size, i)
    }
  }
  for (let j = 0; j < 8; j++) {
    const u = unit(p, 0.465 + j * 0.019, 0.813 + j * 0.022)
    if (!u || u === 1) continue
    const a = (turn * j) / 8 + 2.5 * u
    const sx = e.x + cos(a) * (40 + 79 * u),
      sy = e.y + 18 + sin(a) * (38 + 39 * u)
    const flap = R(2 * sin(72 * p + j))
    c.save()
    c.globalAlpha *= Math.min(1, 8 * u, 4 * (1 - u))
    rect(c, sx - 3, sy - 1, 8, 5, dark)
    rect(c, sx - 2, sy, 2, 3, gold)
    rect(c, sx + 1, sy, 2, 3, gold)
    rect(c, sx - 4, sy - 3 + flap, 4, 2, cream)
    rect(c, sx + 1, sy - 3 + flap, 4, 2, '#b5f1ff')
    c.restore()
  }
}

// A constellation winds backwards to form the twelve points of the
// orrery. The minute hand wipes the image into place in discrete ticks.
function oracle(c, e, p, draw) {
  const { x, y } = e
  const sky = ease(p, 0, 0.18) * (1 - ease(p, 0.72, 0.937))
  const clock = unit(p, 0.255, 0.753)
  const violet = '#c6abff',
    ice = '#80ecff'
  c.save()
  c.globalAlpha *= sky
  disk(c, x, y, 56, '#1d1643bd')
  ring(c, x, y, 54, violet)
  for (let i = 0; i < 12; i++) {
    const u = ease(p, 0.011 * i, 0.605 + 0.012 * i)
    const angle = (i * PI) / 6 + 3.4 * (1 - u)
    const r = 37 + (i % 2 ? 88 : 56) * (1 - u)
    const sx = x + cos(angle) * r,
      sy = y + sin(angle) * r
    const color = i % 2 ? violet : ice
    for (let j = 3; j; j--) {
      const a = angle + 0.067 * j
      disk(c, x + cos(a) * (r + j * 2), y + sin(a) * (r + j * 2), j === 1 ? 2 : 1, color)
    }
    glint(c, sx, sy, i % 3 ? 4 : 7, color)
    const h = (i * PI) / 6
    line(
      c,
      x + 48 * cos(h),
      y + 48 * sin(h),
      x + 54 * cos(h),
      y + 54 * sin(h),
      i % 3 ? violet : gold,
      2,
    )
  }
  c.restore()
  const ticks = 12 * clock,
    whole = Math.floor(ticks)
  const a = -PI / 2 + ((whole + ease(ticks - whole, 0, 0.68)) * PI) / 6
  if (clock === 1) draw()
  else if (clock > 0) {
    c.save()
    c.beginPath()
    c.moveTo(x, y)
    for (let i = 0; i <= whole; i++) {
      const h = -PI / 2 + (i * PI) / 6
      c.lineTo(x + R(82 * cos(h)), y + R(82 * sin(h)))
    }
    c.lineTo(x + R(82 * cos(a)), y + R(82 * sin(a)))
    c.closePath()
    c.clip()
    draw()
    c.restore()
  }
  if (sky > 0) {
    c.save()
    c.globalAlpha *= sky
    line(c, x - 1, y - 1, x - 1 + cos(a) * 55, y - 1 + sin(a) * 55, dark, 3)
    line(c, x, y, x + cos(a) * 55, y + sin(a) * 55, gold)
    glint(c, x + cos(a) * 55, y + sin(a) * 55, 5, cream)
    glint(c, x, y, 9 * sin(clock * PI), ice)
    c.restore()
  }
}

// Lead with the drill. The machine bursts out of the deck, pitches
// forward at the top of the jump, then lands on its tracks.
function digger(c, e, p, draw) {
  const u = unit(p, 0.085, 0.706)
  const hop = sin(PI * unit(p, 0.706, 0.85))
  const x = R(e.x + 25 * (1 - u) - 5 * hop)
  const y = R(e.y + 126 * (1 - u) - 4 * u * (1 - u) * 139 - 7 * hop)
  c.save()
  c.beginPath()
  c.rect(0, 0, 512, 244)
  c.clip()
  for (let i = 0; i < 19; i++) {
    const k = unit(p, 0.04 + (i % 4) * 0.036, 0.575 + (i % 7) * 0.032)
    if (!k || k === 1) continue
    const d = i % 2 ? 1 : -1
    const sx = e.x + 17 + d * (8 + (43 + ((i * 19) % 82)) * k)
    const sy = 244 - 4 * k * (1 - k) * (31 + ((i * 17) % 64))
    const size = 3 + (i % 4)
    disk(c, sx, sy, size, dark)
    disk(c, sx, sy - 1, size - 1, i % 2 ? '#d5547c' : '#9c73ed')
    rect(c, sx - 1, sy - size, 2, 2, cream)
  }
  c.save()
  c.translate(x, y)
  c.rotate(PI * 0.5 * (1 - ease(p, 0.34, 0.596)))
  c.translate(-x, -y)
  draw(x, y)
  c.restore()
  for (let i = 0; i < 24; i++) {
    const d = i % 2 ? 1 : -1
    const landing = i > 11
    const v = unit(
      p,
      landing ? 0.7 : 0.08,
      landing ? 0.88 + (i % 5) * 0.022 : 0.46 + (i % 4) * 0.07,
    )
    if (!v || v === 1) continue
    const r = R((9 + (i % 5)) * sin(PI * v))
    const sx = e.x + (landing ? 0 : 17) + d * (9 + (i % 4) * 8 + v * (39 + (i % 3) * 10))
    const sy = 244 - v * (landing ? 12 : 38)
    disk(c, sx, sy, r, '#9a5271')
    disk(c, sx, sy - 2, R(r * 0.77), '#f1a873')
    rect(c, sx - r * 0.5, sy - r, r, 2, cream)
  }
  c.restore()
}

const entrances = { baron, twins, marshal, kraken, queen, oracle, digger }
export function rivalEntrance(c, g, e, p, draw) {
  const entrance = entrances[e.kind]
  if (!entrance || p >= 1) return draw()
  entrance(c, e, p, draw)
}
