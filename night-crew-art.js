import { at, clamp, cream, dark, disk, gold, line, mint, red, rect as box, ring } from './ink.js'

const { floor, sin, cos, hypot, round, PI } = Math
const coral = '#ff537d',
  wine = '#8a285b',
  blue = '#80e9ff',
  iris = '#8870ef'
const plum = '#51385e',
  brass = '#c76b36',
  teal = '#298ba5'

function ripper(c, e, t, lit) {
  const foot = 244 - e.ground
  const tread = floor(t * (e.wind ? 24 : 13)) % 4
  box(c, -12, foot - 8, 22, 7, dark)
  box(c, -10, foot - 7, 18, 4, plum)
  for (let i = 0; i < 4; i++) box(c, -10 + tread + i * 4, foot - 5, 2, 2, gold)
  // Offset armor plates and the pair of opening shears.
  const gap = round(2 + e.wind * 5 + 1.5 * sin(t * 9))
  for (const d of [-1, 1]) {
    line(c, 4, -1, 12, d * gap - 2, dark, 4)
    line(c, 6, 0, 14, d * gap - 1, lit || cream, 2)
    box(c, 13, d * gap - 1, 3, 1, coral)
  }
  box(c, -12, -6, 20, 10, dark)
  box(c, -8, -9, 13, 11, dark)
  box(c, -10, -5, 16, 7, lit || wine)
  box(c, -7, -8, 10, 7, lit || coral)
  box(c, -9, -6, 8, 2, '#ffb077')
  box(c, -1, -5, 9, 5, dark)
  box(c, 1, -4, 5, 2, e.wind ? red : cream)
  box(c, -6, -2, 3, 1, coral)
  disk(c, 7, 1, 3, dark)
  disk(c, 7, 1, 2, gold)
  box(c, 7, 1, 1, 1, dark)
}

function manta(c, e, t, lit) {
  // The fan folds up at rest and opens into two long crystal lenses.
  const lift = round((1 - e.wind) * sin(t * 7) * 4) - 3
  const tip = round(14 + e.wind * 4)
  const tail = round(3 * sin(t * 6))
  line(c, 0, 1, tail, 8, dark, 3)
  line(c, tail, 8, -tail, 12, blue)
  for (const d of [-1, 1]) {
    for (let i = 0; i < tip; i++) {
      const x = i * d
      const a = i / tip
      const y = round(-7 + (lift + 5) * a - sin(a * PI) * 3)
      const h = round(13 * (1 - a))
      box(c, x, y - 1, 1, h + 3, dark)
      box(c, x, y, 1, h + 1, lit || (i % 6 === 4 ? iris : teal))
      box(c, x, y, 1, 2, lit || blue)
      if (h > 4) box(c, x, y + h - 2, 1, 2, plum)
    }
  }
  for (let i = -5; i <= 5; i++) {
    const h = 6 - Math.abs(i)
    box(c, i, -h, 1, 2 * h + 1, dark)
    box(c, i, 2 - h, 1, h, lit || iris)
  }
  disk(c, 0, 0, 3, dark)
  disk(c, 0, 0, 2, e.wind ? coral : cream)
  box(c, -1, -1, 2, 2, cream)
}

function cinder(c, e, t, lit) {
  const foot = e.y > e.ground - 6 ? 244 - e.y : 11
  for (const d of [-1, 1]) {
    const x = 5 * d
    line(c, x, 0, x + d * 2, foot - 5, dark, 3)
    box(c, x - 3, foot - 4, 8, 4, dark)
    box(c, x - 2, foot - 3, 5, 1, brass)
  }
  const lid = round(-8 - e.wind * 4)
  const flame = round(3 + sin(t * 18) * 2)
  box(c, -4, lid - flame, 5, flame + 1, red)
  box(c, -3, lid - flame + 1, 2, flame + 1, gold)
  box(c, -7, lid, 11, 8, dark)
  box(c, -6, lid + 1, 9, 2, lit || gold)
  box(c, -9, -5, 18, 10, dark)
  box(c, -11, -2, 22, 5, dark)
  box(c, -8, -4, 16, 8, lit || brass)
  box(c, -9, -2, 17, 3, lit || red)
  box(c, -8, -4, 14, 1, gold)
  box(c, -4, -3, 12, 5, dark)
  for (const x of [-2, 1, 4]) box(c, x, -2, 2, 3, e.wind ? cream : gold)
  box(c, -5, 3, 11, 2, dark)
}

function locksmith(c, e, t, lit) {
  const span = 10 + round((1 - e.wind) * (sin(t * 5) + 1) * 2)
  for (const d of [-1, 1]) {
    const x = d * span
    box(c, x - 2, -6, 5, 13, dark)
    box(c, x - 1, -5, 3, 11, lit || iris)
    for (const j of [-1, 1]) {
      box(c, x - d * 2 - 2, j * 5 - 2, 5, 5, dark)
      box(c, x - d * 2 - 1, j * 5 - 1, 3, 3, lit || gold)
    }
  }
  const lift = round(2 * e.wind)
  box(c, -6, -11 - lift, 12, 9, dark)
  box(c, -5, -10 - lift, 10, 8, lit || blue)
  box(c, -3, -8 - lift, 6, 5 + lift, dark)
  box(c, -9, -6, 18, 16, dark)
  box(c, -8, -5, 16, 14, lit || plum)
  box(c, -7, -5, 14, 11, lit || iris)
  box(c, -8, -5, 16, 2, lit || gold)
  disk(c, 0, 0, 3, dark)
  box(c, -1, 0, 3, 5, dark)
  box(c, -1, -1, 3, 2, e.wind ? red : cream)
  box(c, -3, 8, 6, 1, blue)
}

const sprites = { ripper, manta, cinder, locksmith }
export function drawNightCrew(c, g, e, t) {
  at(c, e.x, e.y, 1, () => {
    c.scale(e.face, 1)
    sprites[e.night](c, e, t, e.flash > 0.63 ? cream : null)
  })
}

// All warning geometry uses the same locked endpoints as the simulation.
function trace(c, x, y, X, Y, col, firing) {
  if (firing) {
    line(c, x - 2, y - 2, X - 2, Y - 2, red, 5)
    line(c, x - 1, y - 1, X - 1, Y - 1, cream, 2)
    return
  }
  const count = Math.max(1, round(hypot(X - x, Y - y) / 7))
  for (let i = 0; i <= count; i++) {
    const u = x + ((X - x) * i) / count,
      v = y + ((Y - y) * i) / count
    box(c, u - 2, v - 2, 5, 5, dark)
    box(c, u - 1, v - 1, 3, 3, col)
  }
}
function saw(c, x, y, t, col) {
  for (let i = 0; i < 6; i++) {
    const a = t * 9 + (i * PI) / 3
    const X = x + cos(a) * 6,
      Y = y + sin(a) * 6
    box(c, X - 2, Y - 2, 5, 5, dark)
    box(c, X - 1, Y - 1, 3, 3, col)
  }
  disk(c, x, y, 6, dark)
  disk(c, x, y, 5, col)
  disk(c, x, y, 3, wine)
  disk(c, x, y, 1, cream)
}
function boxFrame(c, x, y, r, col, w) {
  box(c, x - r, y - r, r * 2, w, col)
  box(c, x - r, y + r - w, r * 2, w, col)
  box(c, x - r, y - r, w, r * 2, col)
  box(c, x + r - w, y - r, w, r * 2, col)
}

export function drawNightField(c, g) {
  const f = g.nightWatch?.attack
  if (!f || g.finish || g.guardian) return
  const { x, y, reach } = f
  const u = clamp(f.age / f.lead, 0, 1)
  const firing = u >= 1
  const col = u > 0.78 ? cream : red
  // Use the veteran wreck's shrinking fuse. The usual mint cog and
  // kick brackets are painted on top, even in a pile of other wrecks.
  const source = g.foes.find((e) => e.uid === f.uid)
  if (source?.hot > 0) {
    const radius = round(25 - u * 12)
    ring(c, source.x - 1, source.y - 1, radius, dark, 4)
    ring(c, source.x, source.y, radius, u > 0.7 ? red : gold, 2)
  }
  if (f.kind === 'ripper') {
    if (!firing) trace(c, x - reach, y, x + reach, y, col)
    for (const d of [-1, 1]) {
      saw(c, x + d * reach, y, d * f.age, col)
      if (!firing)
        for (let i = 0; i < 4; i++) {
          const X = x + d * (reach - 13 - i - ((u * 32) % 16))
          box(c, X - 1, y + 3 - i, 3, 2, gold)
          box(c, X - 1, y - 3 + i, 3, 2, gold)
        }
    }
  } else if (f.kind === 'manta') {
    trace(c, f.ax, f.ay, f.bx, f.by, col, firing)
    trace(c, f.bx, f.by, x, y, col, firing)
    box(c, f.bx - 8, f.by - 3, 17, 6, dark)
    box(c, f.bx - 6, f.by - 2, 13, 3, blue)
    box(c, x - 4, y - 4, 8, 8, red)
    box(c, x - 2, y - 2, 4, 4, cream)
  } else if (f.kind === 'cinder') {
    const X = f.ax + (x - f.ax) * u
    const Y = Math.max(37 - g.lift, f.ay + (y - f.ay) * u - 136 * u * (1 - u))
    for (const d of [-1, 0, 1]) {
      const a = f.dir + 0.57 * d
      trace(c, x, y, x + cos(a) * 47, y + sin(a) * 47, col)
    }
    disk(c, x, y, 6, dark)
    disk(c, x, y, 5, mint)
    disk(c, x, y, 3, dark)
    disk(c, X, Y, 5, dark)
    disk(c, X, Y, 3, gold)
    box(c, X - 1, Y - 1, 2, 2, cream)
  } else {
    if (!firing) {
      boxFrame(c, x, y, 68, '#ec214526', 40)
      boxFrame(c, x, y, 27, mint, 1)
      boxFrame(c, x, y, 68 - u * 40, gold, 1)
    }
    boxFrame(c, x, y, reach + 2, dark, 5)
    boxFrame(c, x, y, reach + 1, firing ? red : col, 3)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const X = x + a * reach,
          Y = y + b * reach
        box(c, X - 4, Y - 4, 9, 9, dark)
        box(c, X - 3, Y - 3, 7, 7, gold)
        box(c, X - 1, Y - 1, 3, 3, cream)
      }
  }
}
