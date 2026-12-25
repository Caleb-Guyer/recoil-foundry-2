import { canvas, rect, line, disk, R, clamp, cream, mint } from './ink.js'
import { ink, sun } from './panels.js'

const width = 512,
  height = 288,
  split = 194,
  lean = 26
const ease = (x) => x * x * (3 - 2 * x)
const ramp = (x, start, span) => ease(clamp((x - start) / span, 0, 1))
const rack = (s) => s === 'arm' || s === 'core'
const blank = () => canvas(width, height, () => {}).getContext('2d')

// One screen can contain multiple distinct stops in the loadout flow.
// Ordinary cursor movement, scrolling and changing a slider stay immediate.
function page(a) {
  switch (a.screen) {
    case 'arm':
      return a.guns.length
    case 'core':
      return a.cores.length + a.seconds.length
    case 'records':
      return a.tab
    case 'book':
      return a.fusionPage ? -1 : a.tab
    case 'mutant':
      return 2 * a.mutantPilot + Number(!!a.mixPage)
    case 'splice':
      return Number(!!a.mixPage)
    case 'journal':
      return a.freightPage || 0
    default:
      return 0
  }
}

function sparks(c, x, y, dir, p, color) {
  for (let i = 0; i < 8; i++) {
    const u = (p * 2.2 + i * 0.317) % 1
    const sx = x + dir * R(4 + u * (12 + i * 5))
    const sy = y + R((i % 2 ? -1 : 1) * u * (4 + ((i * 9) % 21)))
    line(
      c,
      sx,
      sy,
      sx + dir * R(2 + 6 * (1 - u)),
      sy + (i % 2 ? -1 : 1),
      u < 0.27 ? cream : u < 0.68 ? color : '#ed5b38',
    )
  }
}

// Follow the slope of the title poster. The leading edge is a stamped
// rail with two lit strips. Reverse navigation moves in the opposite direction.
function cross(c, old, next, p, motion) {
  const { dir, color } = motion
  const s = ease(p),
    edge = R(580 * s) - 34
  const x = dir > 0 ? width - edge : edge
  motion.x = x
  motion.offset = dir * R((1 - s) * 68)
  rect(c, 0, 0, width, height, ink)
  c.drawImage(old, -dir * R(s * 104), 0)
  c.save()
  c.beginPath()
  c.moveTo(x + lean, 0)
  c.lineTo(dir > 0 ? width : 0, 0)
  c.lineTo(dir > 0 ? width : 0, height)
  c.lineTo(x - lean, height)
  c.closePath()
  c.clip()
  c.drawImage(next, motion.offset, 0)
  c.restore()
  // Draw full rows rather than translucent angled canvas strokes.
  for (let j = 0; j < height; j++) {
    const u = x + R(lean * (1 - (2 * j) / height))
    rect(c, u - 7, j, 15, 1, ink)
    rect(c, u - 5, j, 3, 1, color)
    rect(c, u, j, 1, 1, cream)
    rect(c, u + 3, j, 3, 1, j % 28 < 15 ? '#a74436' : '#542c45')
  }
  sparks(c, x + 14, 66, dir, p, color)
  sparks(c, x - 17, 237, dir, p, color)
}

// The rack and range arrive from opposite sides and meet at their
// existing division. The lip tracks the panels without scaling any text.
function workshop(c, old, next, p, motion) {
  const { color } = motion
  const left = R(split * ramp(p, 0.08, 0.9))
  const right = R((width - split) * ramp(p, 0, 0.86))
  motion.left = left
  motion.right = width - right
  c.drawImage(old, 0, 0)
  c.save()
  c.globalAlpha = ramp(p, 0, 0.55) * 0.94
  rect(c, 0, 0, width, height, ink)
  c.restore()
  if (left) c.drawImage(next, split - left, 0, left, height, 0, 0, left, height)
  if (right) c.drawImage(next, split, 0, right, height, width - right, 0, right, height)
  const gap = width - right - left
  if (gap > 1) {
    const size = Math.min(5, gap >> 1)
    for (const x of [left, width - right - size]) {
      rect(c, x, 0, size, height, ink)
      if (size > 2) {
        rect(c, x + 1, 0, 2, height, color)
        for (let j = 0; j < height; j += 24) rect(c, x + 1, j, 2, 4, cream)
      }
    }
  }
  if (p > 0.44 && p < 0.9) sparks(c, width - right, 140, 1, p, color)
}

// Dissolve the preview as one piece. The real room is already drawn
// behind it, at native size, as the surrounding panels slide away.
function launch(c, old, p, source, color) {
  const left = source === 'core' ? split : source === 'difficulty' ? 251 : 0
  const top = source === 'core' ? 36 : source === 'difficulty' ? 38 : 134
  const bottom = source === 'core' ? 141 : source === 'difficulty' ? 181 : 134
  const w = R(left * (1 - ramp(p, 0, 0.76)))
  const h = R(top * (1 - ramp(p, 0, 0.82)))
  const base = R((height - bottom) * (1 - ramp(p, 0, 1)))
  if (left && p < 0.31) {
    c.save()
    c.globalAlpha = 1 - ramp(p, 0, 0.31)
    c.drawImage(old, left, top, width - left, bottom - top, left, top, width - left, bottom - top)
    c.restore()
  }
  if (w) c.drawImage(old, left - w, 0, w, height, 0, 0, w, height)
  if (h) c.drawImage(old, left, top - h, width - left, h, left, 0, width - left, h)
  if (base)
    c.drawImage(old, left, bottom, width - left, base, left, height - base, width - left, base)
  if (w) rect(c, w - 2, 0, 2, height, color)
  if (h) rect(c, left, h - 2, width - left, 2, color)
  if (base) rect(c, left, height - base, width - left, 2, color)
  if (base > 5 && p < 0.78) sparks(c, left + R(p * (width - left)), height - base, 1, p, color)
}

// Carry the same trackside signal past the window when the train
// pulls in to the ticket counter and again as it leaves. The arena is
// already painted underneath on departure, including on the worker.
function signalPass(c, old, next, p, motion) {
  const { color } = motion
  const travel = ease(p)
  const x = R(width + 70 - (width + 140) * travel)
  motion.x = x
  if (next) c.drawImage(next, 0, 0)
  if (x > 0) {
    const shift = R(76 * travel)
    const w = Math.min(x, width - shift)
    c.drawImage(old, shift, 0, w, height, 0, 0, w, height)
    if (w < Math.min(width, x)) rect(c, w, 0, x - w, height, ink)
  }
  for (let i = 0; i < 17; i++) {
    const y = 8 + ((i * 71) % 271)
    const len = R((15 + (i % 5) * 14) * Math.sin(p * Math.PI))
    rect(c, x + 9 + ((i * 23) % 59), y, len, 1, i % 3 ? '#ffdf9555' : cream)
  }
  // Steel channel, striped footing and two bolted joints.
  rect(c, x - 12, 0, 24, height, ink)
  rect(c, x - 9, 0, 4, height, '#474160')
  rect(c, x + 4, 0, 5, height, '#754159')
  rect(c, x + 9, 0, 2, height, '#c16952')
  for (let j = 0; j < height; j += 24) {
    line(c, x - 5, j, x + 4, j + 10, '#4b3a55', 2)
    line(c, x + 4, j + 10, x - 5, j + 20, '#4b3a55', 2)
  }
  for (const y of [21, 184]) {
    rect(c, x - 15, y, 30, 13, ink)
    rect(c, x - 13, y + 1, 26, 9, '#573951')
    for (const dx of [-9, 7]) rect(c, x + dx, y + 4, 3, 3, '#c47864')
  }
  for (let j = 0; j < 61; j++) rect(c, x - 9, 221 + j, 18, 1, (j >> 3) & 1 ? ink : sun)
  rect(c, x - 18, 63, 36, 51, ink)
  for (const y of [65, 111]) rect(c, x - 21, y - 2, 42, 4, '#70384b')
  for (const y of [77, 99]) {
    const on = (color === mint) === (y === 99)
    disk(c, x, y, 10, '#3a2c45')
    disk(c, x, y, 8, on ? color : '#662e43')
    if (on) {
      disk(c, x, y, 6, cream)
      rect(c, x - 27, y, 54, 1, color)
    }
  }
  sparks(c, x + 11, 240, 1, p, color)
}

function edge(c, p, color) {
  const x = R(width * ease(p))
  for (let i = 0; i < 4; i++) {
    const w = R((1 - p) * (36 - i * 6))
    rect(c, x - i * 34, 1 + i * 2, w, 1, i ? color : cream)
    rect(c, width - x + i * 34 - w, height - 2 - i * 2, w, 1, i ? color : cream)
  }
}

export function menuMotion(c, a) {
  let screen = a.screen,
    section = page(a),
    active,
    old,
    incoming
  let last = c,
    level = a.g?.level
  function sync(key) {
    if (!active && screen === 'play' && a.screen === screen) return
    const to = a.screen,
      index = page(a)
    if (screen === to && section === index) {
      if (
        active &&
        (a.t < active.start ||
          (a.t - active.start) * 60 >= active.frames - 1 - 1e-7 ||
          a.opts.calm ||
          a.reduceMotion)
      )
        active = null
      return
    }
    const from = screen,
      same = from === to
    const back =
      key === 'Escape' ||
      key === 'Backspace' ||
      key === 'ArrowLeft' ||
      key === 'KeyA' ||
      to === 'title' ||
      (same && index < section && rack(to))
    screen = to
    section = index
    const leaving = to === 'play' && key && from === 'draft' && a.g.level !== level
    const stopping = from === 'play' && a.g?.mode === 'draft' && to !== 'play'
    level = a.g?.level
    active = null
    a.bounds = []
    if (a.opts.calm || a.reduceMotion || a.intro) return
    // Resume only skims the border. Only a new leg or a fresh departure
    // can cover the incoming playfield.
    const entering =
      to === 'play' &&
      !a.g.finish &&
      key &&
      ['title', 'replace', 'difficulty', 'core', 'finals', 'over'].includes(from)
    const trim = (to === 'play' && !entering && !leaving) || (to === 'pause' && from === 'play')
    const style =
      leaving || stopping
        ? 'signal'
        : trim
          ? 'edge'
          : entering
            ? 'launch'
            : rack(to) && !back
              ? 'shop'
              : 'cross'
    const frames = leaving
      ? a.arrival
        ? 14
        : 22
      : stopping
        ? 13
        : trim
          ? 8
          : entering
            ? 18
            : same
              ? 9
              : rack(to) || to === 'difficulty'
                ? 16
                : to === 'title'
                  ? 14
                  : 11
    const firstPilot = to === 'arm' ? index === 0 : to === 'core' && index < (a.rule === 3 ? 2 : 1)
    const color = leaving
      ? a.arrival
        ? '#ff613e'
        : mint
      : (a.two && firstPilot) || to === 'mutant'
        ? mint
        : sun
    if (!trim) {
      old ??= blank()
      old.drawImage(last.canvas, 0, 0)
    }
    active = { from, style, start: a.t, frames, dir: back ? -1 : 1, color }
  }
  function target() {
    if (!active || screen === 'play' || active.style === 'edge') return c
    incoming ??= blank()
    return incoming
  }
  function present() {
    if (!active) {
      last = c
      return
    }
    last = target()
    if (a.screen !== screen) return
    const { start, frames, style, color, from } = active
    const p = clamp(((a.t - start) * 60 + 1) / frames, 0, 1)
    if (style === 'edge') edge(c, p, color)
    else if (style === 'signal')
      signalPass(c, old.canvas, screen === 'play' ? null : incoming.canvas, p, active)
    else if (style === 'launch') launch(c, old.canvas, p, from, color)
    else if (style === 'shop') workshop(c, old.canvas, incoming.canvas, p, active)
    else cross(c, old.canvas, incoming.canvas, p, active)
  }
  // Hit-test the last visible position. Clicking the outgoing page or
  // the rail itself can finish the transition but never select hidden gear.
  function pointerX(x, y) {
    if (active?.style === 'signal' && screen !== 'play') return x > active.x + 21 ? x : NaN
    if (active?.style === 'shop') {
      if (x < active.left - 2) return x + split - active.left
      if (x >= active.right + 2) return x + split - active.right
      return NaN
    }
    if (active?.style === 'cross') {
      const seam = active.x + R(lean * (1 - (2 * y) / height))
      return (x - seam) * active.dir > 7 ? x - active.offset : NaN
    }
    return x
  }
  function boarding(inputs, skip = false) {
    if (a.screen !== 'play' || (active?.style !== 'launch' && active?.style !== 'signal'))
      return false
    if (
      !skip &&
      (a.t - active.start) * 60 < active.frames - 1 - 1e-7 &&
      !inputs.some((u) => u.move || u.fire || u.jump || u.drop || u.kick || u.special)
    )
      return true
    active = null
    return false
  }
  function interact() {
    if (screen !== 'play') active = null
  }
  return {
    sync,
    target,
    present,
    boarding,
    interact,
    pointerX,
    get changing() {
      return !!active
    },
  }
}
