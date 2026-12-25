import { rect as box, line, ring, disk, R, clamp, dark, cream, red, gold } from './ink.js'

const { min, max, sin, cos, floor, ceil, PI } = Math
const pale = '#fffdf1',
  steel = '#7689ae',
  ice = '#c4e8ed',
  iron = '#42416a'
const ruby = '#c62846',
  brass = '#d5762d',
  plum = '#792943',
  lemon = '#ffec80'
const violet = '#974ade',
  pink = '#ff93d7',
  lilac = '#dfafff',
  spray = '#5cdcff'
const sides = [-1, 1]

// In local coordinates x runs across a strip and y points downrange.
// Clip every pixel to the committed interval, including on very narrow
// fragments at the arena edges. The mint escape seams stay uncovered.
function strip(c, vertical, dir, lo, hi, center) {
  const length = vertical ? 214 : 512
  const start = ceil(lo) + 1,
    end = floor(hi) - 1
  return {
    length,
    fillStyle: dark,
    fillRect(x, y, w, h) {
      const a = max(start, center + x),
        b = min(end, center + x + w)
      const u = max(0, y),
        v = min(length, y + h)
      if (u >= v || a >= b) return
      const d = dir === 1 ? u : length - v
      if (vertical) box(c, a, 30 + d, b - a, v - u, this.fillStyle)
      else box(c, d, a, v - u, b - a, this.fillStyle)
    },
  }
}
function star(c, x, y, n, color) {
  box(c, x - 1, y - 1, 3, 3, color)
  box(c, x - n, y, 2 * n + 1, 1, color)
  box(c, x, y - n, 1, 2 * n + 1, color)
  box(c, x, y, 1, 1, pale)
}

// The Baron. A brass-nosed shell, striped tail fins and a burning fuze.
function bomb(c, y, t, light) {
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      const x = side * (4 + i)
      box(c, x - 1, y - 12, 3, 9 - i, dark)
      box(c, x, y - 11, 1, 7 - i, i < 2 ? ruby : red)
    }
    box(c, side * 7 - 1, y - 10, 3, 1, cream)
  }
  box(c, -3, y - 14, 7, 6, dark)
  box(c, -2, y - 13, 5, 3, steel)
  box(c, -1, y - 13, 2, 3, cream)
  disk(c, 0, y + 4, 8, dark)
  box(c, -7, y - 9, 15, 14, dark)
  disk(c, 0, y + 4, 6, ruby)
  disk(c, -1, y + 3, 5, red)
  box(c, -5, y - 8, 11, 11, iron)
  box(c, -4, y - 7, 6, 10, steel)
  box(c, -5, y - 8, 11, 2, brass)
  box(c, -3, y - 8, 6, 1, lemon)
  box(c, -6, y - 2, 13, 5, dark)
  for (let i = -5; i <= 3; i += 4) box(c, i, y - 1, 2, 2, cream)
  box(c, -4, y - 5, 2, 3, ice)
  box(c, -5, y + 3, 2, 3, lemon)
  disk(c, 0, y + 10, 3, dark)
  disk(c, 0, y + 10, 2, light)
  star(c, 0, y - 14, 2 + R(1 + sin(t * 23)), gold)
}

// Buzz Brothers. Opposite bevels turn in opposing directions.
function wheel(c, y, t, light, i) {
  const face = i % 2 ? 1 : -1
  for (let j = 0; j < 9; j++) {
    const a = face * t * 5.8 + (j * 2 * PI) / 9
    const x = R(cos(a) * 8),
      v = y + R(sin(a) * 8)
    const X = R(cos(a + face * 0.24) * 13),
      V = y + R(sin(a + face * 0.24) * 13)
    line(c, x - 2, v - 2, X - 2, V - 2, dark, 5)
    line(c, x - 1, v - 1, X - 1, V - 1, steel, 3)
    line(c, x - 1, v - 1, X - 1, V - 1, cream, 2)
  }
  disk(c, 0, y, 10, dark)
  disk(c, 0, y, 9, steel)
  ring(c, 0, y, 8, ice)
  disk(c, 0, y, 7, dark)
  disk(c, 0, y, 6, face > 0 ? violet : ruby)
  for (let j = 0; j < 3; j++) {
    const a = face * t * 9 + (j * 2 * PI) / 3
    box(c, 5 * cos(a) - 1, y + 5 * sin(a) - 1, 2, 2, face > 0 ? pink : gold)
  }
  disk(c, 0, y, 3, dark)
  disk(c, 0, y, 2, light)
  box(c, -1, y - 1, 2, 1, pale)
}

// The Marshal. A coin wobbles on its rim before the bank shot.
function dollar(c, y, t, light) {
  const w = 7 + R(3 * cos(t * 10))
  for (let i = -10; i <= 10; i++) {
    const x = R(w * Math.sqrt(1 - (i * i) / 110))
    box(c, -x - 1, y + i - 1, x * 2 + 3, 6, dark)
    box(c, -x, y + i, x * 2 + 1, 4, plum)
  }
  for (let i = -10; i <= 10; i++) {
    const x = R(w * Math.sqrt(1 - (i * i) / 110))
    box(c, -x, y + i, 2 * x + 1, 1, i < 0 ? lemon : gold)
    box(c, -x + 1, y + i, 2 * x - 1, 1, brass)
    box(c, -x + 2, y + i, 2 * x - 3, 1, plum)
    if (x > 6 && i > 6) box(c, -x, y + i + 3, 1, 1, brass)
  }
  for (let j = 0; j < 5; j++) {
    const a = (j * PI * 2) / 5 - PI / 2,
      b = a + PI * 0.8
    line(
      c,
      cos(a) * (w - 3) - 1,
      y + sin(a) * 6 - 1,
      cos(b) * (w - 3) - 1,
      y + sin(b) * 6 - 1,
      light,
      2,
    )
  }
  disk(c, 0, y - 1, 2, lemon)
  star(c, -w + 2, y - 7, 3, pale)
}

// Bell Diver. A forked hook winds back against a crest of foam.
function anchor(c, y, t, light) {
  for (let i = -14; i < 15; i += 2) {
    const depth = R(y - 8 + 3 * sin(t * 9 + i * 0.43))
    box(c, i, depth - 4, 2, 6, dark)
    box(c, i, depth - 4, 2, 4, '#3166bd')
    box(c, i, depth - 1, 2, 2, spray)
    if (i % 6 === 0) box(c, i - 1, depth, 4, 1, pale)
  }
  box(c, -3, y - 10, 7, 20, dark)
  box(c, -1, y - 9, 3, 18, steel)
  box(c, -1, y - 9, 1, 18, ice)
  ring(c, 0, y - 10, 4, dark, 2)
  ring(c, 0, y - 10, 3, gold)
  box(c, -6, y - 6, 13, 5, dark)
  box(c, -5, y - 5, 11, 3, brass)
  box(c, -5, y - 5, 10, 1, lemon)
  for (const d of sides) {
    line(c, -2, y + 7, d * 8 - 2, y + 1, dark, 5)
    line(c, -1, y + 7, d * 8 - 1, y + 1, spray, 3)
    line(c, 0, y + 9, d * 8, y + 3, cream)
    box(c, d * 8 - 2, y - 2, 5, 5, dark)
    box(c, d * 8 - 1, y - 1, 3, 3, ice)
    box(c, d * 6, y + 1, 1, 2, steel)
  }
  disk(c, 0, y + 8, 4, dark)
  disk(c, 0, y + 8, 2, light)
  box(c, 0, y + 11, 1, 3, steel)
}

// Vesper. The abdomen extends and the two pairs of wings beat apart.
function stinger(c, y, t, light) {
  const span = R(2 * sin(t * 31))
  for (const d of sides) {
    line(c, d * 2, y - 7, d * 6, y - 12, dark, 2)
    box(c, d * 6, y - 12, 1, 1, gold)
    for (const a of sides) {
      const x = d * (10 + span),
        v = y + a * (4 - span)
      line(c, d * 4 - 3, y - 3, x - 3, v - 3, dark, 7)
      line(c, d * 4 - 2, y - 2, x - 2, v - 2, steel, 5)
      line(c, d * 5 - 1, y - 1, x - 1, v - 1, ice, 3)
      box(c, x - 1, v - 1, 2, 2, pale)
    }
  }
  disk(c, 0, y - 5, 6, dark)
  disk(c, 0, y + 2, 6, dark)
  for (const d of sides) line(c, d * 4 - 1, y - 7, d * 2 - 1, y - 5, light, 2)
  for (let i = 0; i < 3; i++) {
    const w = 5 - i
    box(c, -w, y - 2 + 3 * i, 2 * w + 1, 2, brass)
    box(c, -w, y - 2 + 3 * i, 2 * w - 2, 2, gold)
    box(c, -w + 1, y - 2 + 3 * i, 2, 1, lemon)
  }
  for (let i = 0; i < 5; i++) box(c, -2 + floor(i / 2), y + 8 + i, 5 - 2 * floor(i / 2), 1, dark)
  box(c, 0, y + 8, 1, 4, cream)
}

// Motherlode. Fluting travels around the rock bit as it drills.
function bit(c, y, t, light) {
  box(c, -10, y - 12, 21, 9, dark)
  box(c, -8, y - 11, 17, 6, iron)
  for (let i = -7; i < 9; i += 4) box(c, i, y - 11, 2, 6, steel)
  box(c, -11, y - 8, 23, 5, dark)
  box(c, -10, y - 7, 21, 3, brass)
  box(c, -9, y - 7, 16, 1, light)
  for (let i = 0; i < 18; i++) {
    const x = R((18 - i) * 0.47)
    box(c, -x - 1, y - 3 + i, 2 * x + 3, 1, dark)
    const k = (i + floor(t * 24)) % 5
    if (!k) continue
    box(c, -x, y - 3 + i, 2 * x + 1, 1, k === 4 ? pink : violet)
    box(c, -x, y - 3 + i, x + 1, 1, k === 4 ? pale : lilac)
    box(c, -x + 1, y - 3 + i, 1, 1, pale)
  }
}
function astral(c, y, t, light) {
  disk(c, 0, y, 11, dark)
  ring(c, 0, y, 10, brass)
  ring(c, 0, y, 8, violet)
  for (let j = 0; j < 4; j++) {
    const a = t * 3 + (j * PI) / 2
    const x = R(11 * cos(a)),
      v = y + R(11 * sin(a))
    disk(c, x, v, 3, dark)
    disk(c, x, v, 2, j % 2 ? gold : light)
    box(c, x, v, 1, 1, pale)
  }
  for (let i = -9; i <= 9; i++) {
    const x = R(7 * (1 - Math.sqrt(Math.abs(i) / 9)))
    box(c, -x, y + i, 2 * x + 1, 1, pink)
  }
  star(c, 0, y, 5, pale)
}

const tools = {
  baron: bomb,
  twins: wheel,
  marshal: dollar,
  kraken: anchor,
  queen: stinger,
  digger: bit,
  oracle: astral,
}
const flares = {
  baron: red,
  twins: ice,
  marshal: lemon,
  kraken: spray,
  queen: gold,
  digger: lilac,
  oracle: pink,
}

// All of a strike is hot from the first active frame. The flash joins
// source to impact immediately, even while the hardware is in flight.
function wake(c, kind, travel, i) {
  const length = c.length
  const color = flares[kind]
  const w = travel < 0.3 ? 5 : 3
  box(c, -w, 0, 2 * w + 1, length, color + '78')
  box(c, -1, 0, 3, length, travel < 0.26 ? cream : color)
  const shift = R(20 * travel)
  let prev = 0
  for (let n = 0, v = shift - 20; v < length; n++, v += 20) {
    const d = (n + i) % 2 ? 1 : -1
    const x = R(d * (6 + 3 * sin(n * 12 + i)))
    switch (kind) {
      case 'baron':
        box(c, x - 1, v, 3, 11, red)
        box(c, x, v, 1, 8, lemon)
        break
      case 'twins':
        line(c, 0, v, x, v - 8, cream)
        box(c, x, v - 9, 2, 2, gold)
        break
      case 'marshal':
        line(c, x, v, x, v + 9, cream)
        box(c, -4, v + 5, 9, 2, brass)
        box(c, -3, v + 5, 7, 1, lemon)
        break
      case 'kraken':
        ring(c, x, v, 2 + (n % 3), spray)
        box(c, x - 1, v - 2, 2, 1, pale)
        break
      case 'queen':
        for (const side of sides) {
          line(c, x, v - 5, x + 4 * side, v - 2, lemon)
          box(c, x + 4 * side, v - 2, 1, 5, lemon)
          line(c, x, v + 5, x + 4 * side, v + 2, gold)
        }
        break
      case 'digger':
        line(c, x, v, x - d * 6, v + 11, violet, 3)
        line(c, x, v, x - d * 6, v + 11, lilac)
        break
      case 'oracle':
        line(c, prev, v - 20, x, v, lilac)
        star(c, x, v, 3, cream)
        prev = x
        break
    }
  }
  for (const side of sides) {
    line(c, 0, length - 1, side * 12, length - 11, color, 2)
    line(c, 0, length - 1, side * 6, length - 16, pale)
  }
}

export function drawTools(c, g, s) {
  const tool = tools[s.kind]
  if (!tool) return
  const vertical = s.axis === 'x',
    live = s.live
  const charge = clamp(s.age / s.lead, 0, 1)
  const travel = live ? clamp((s.age - s.lead) / s.duration, 0, 1) : 0
  const light = live ? cream : charge > 0.72 ? red : gold
  let id = s.index || 0
  for (const { lo, hi } of s.bands) {
    const width = hi - lo
    if (width < 5) continue
    // Pin one tool to each travelling edge. Re-tiling the growing
    // column would pop an extra sprite into the scene halfway through.
    const count = s.slide ? 1 : clamp(R(width / 92), 1, 4)
    for (let j = 0; j < count; j++, id++) {
      const inset = min(20, R(width / 2))
      const x = s.slide ? (lo ? lo + inset : hi - inset) : R(lo + (width * (j + 0.5)) / count)
      const local = strip(c, vertical, s.dir, lo, hi, x)
      const time = s.age + id * 0.47
      const at = live
        ? R(16 + (local.length - 32) * travel)
        : R(16 + 2 * sin(time * 8) + 5 * charge * charge)
      if (live) wake(local, s.kind, travel, id)
      else if (charge > 0.6) {
        for (const d of sides) {
          const v = R(at + 18 + 8 * (1 - charge))
          line(local, 0, v, d * 4, v - 4, dark, 3)
          line(local, 1, v + 1, 1 + d * 4, v - 3, light)
        }
      }
      tool(local, at, time, light, id)
    }
  }
}
