import { canvas, rect, line, disk, R, clamp, cream, mint } from './ink.js'
import { ink, sun } from './panels.js'
import { freshCommand } from './arrival.js'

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
      return 2 * (a.g.splices?.[0]?.pilot ?? 0) + Number(!!a.mixPage)
    case 'evolve':
      return a.g.players.filter(p => p.evolution).length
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
  // Keep the outermost labels inside the margin throughout the wipe.
  motion.offset = dir * R((1 - s) * 10)
  rect(c, 0, 0, width, height, ink)
  c.drawImage(old, -dir * R(s * 10), 0)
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

// Only the illustration travels the full distance. Bring the lettering in
// as complete groups, including the footer that spans the two halves.
function workshop(c, old, next, p, motion) {
  const { color } = motion
  const right = R((width - split) * ramp(p, 0, 0.78))
  const enter = ramp(p, 0.22, 0.54)
  const offset = R((1 - enter) * 10)
  motion.offset = offset
  motion.open = enter >= 0.5
  motion.right = width - right
  rect(c, 0, 0, width, height, ink)
  c.save()
  c.globalAlpha = 1 - ramp(p, 0, 0.32)
  if (p < 0.32) c.drawImage(old, 0, 0)
  c.restore()
  if (right) c.drawImage(next, split, 36, right, 105, width - right, 36, right, 105)
  if (p < 0.72) {
    // Confine the moving light to the illustration, clear of fading labels.
    const x = width - right
    rect(c, x, 36, 5, 105, ink)
    rect(c, x + 1, 36, 2, 105, color)
    for (let j = 40; j < 141; j += 24) rect(c, x + 1, j, 2, 4, cream)
    if (p > 0.25) sparks(c, x, 100, 1, p, color)
  }
  if (!enter) return
  c.save()
  c.globalAlpha = enter
  c.drawImage(next, 0, 0, split, 260, -offset, 0, split, 260)
  for (const [y, h] of [[0, 36], [141, 119]])
    c.drawImage(next, split, y, width - split, h, split + offset, y, width - split, h)
  c.drawImage(next, 0, 260, width, 28, 0, 260, width, 28)
  c.restore()
}

// Keep the HUD rails shut until the outgoing panels have cleared them.
// The objective and both control strips then appear together at native size.
function revealHud(c, p) {
  if (p >= 1) return
  c.save()
  c.globalAlpha = 1 - ramp(p, 0.77, 0.23)
  rect(c, 0, 0, width, 33, ink)
  rect(c, 0, 261, width, 27, ink)
  c.restore()
}

// Retract the panel shells around the live arena. The outgoing page
// dissolves whole, so a shutter never shears a word or a keycap in two.
function launch(c, old, p, source, color) {
  const left = source === 'core' ? split : source === 'difficulty' ? 251 : 0
  const top = source === 'core' ? 36 : source === 'difficulty' ? 38 : 134
  const bottom = source === 'core' ? 141 : source === 'difficulty' ? 181 : 134
  const w = R(left * (1 - ramp(p, 0.06, 0.62)))
  const h = R(top * (1 - ramp(p, 0.08, 0.62)))
  const base = R((height - bottom) * (1 - ramp(p, 0.09, 0.68)))
  revealHud(c, p)
  if (w) {
    rect(c, 0, 0, w, height, ink)
    rect(c, w - 3, 0, 3, height, color)
    for (let y = 6; y < height; y += 22) rect(c, w - 3, y, 2, 4, cream)
  }
  if (h) {
    rect(c, left, 0, width - left, h, ink)
    rect(c, left, h - 2, width - left, 2, color)
  }
  if (base) {
    rect(c, left, height - base, width - left, base, ink)
    rect(c, left, height - base, width - left, 2, color)
  }
  if (base > 5) sparks(c, left + R(p * (width - left)), height - base, 1, p, color)
  if (p < 0.28) {
    c.save()
    c.globalAlpha = 1 - ramp(p, 0, 0.28)
    c.drawImage(old, 0, 0)
    c.restore()
  }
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
  else revealHud(c, p)
  const w = Math.min(x, width)
  if (w > 0) c.drawImage(old, 0, 0, w, height, 0, 0, w, height)
  for (let i = 0; i < 17; i++) {
    const y = 43 + ((i * 7) % 40)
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
  sparks(c, x + 11, 90, 1, p, color)
}

function edge(c, p, color) {
  const x = R(width * ease(p))
  for (let i = 0; i < 4; i++) {
    const w = R((1 - p) * (36 - i * 6))
    rect(c, x - i * 34, i % 3, w, 1, i ? color : cream)
    rect(c, width - x + i * 34 - w, height - 1 - (i % 3), w, 1, i ? color : cream)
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
  function sync(key, inputs) {
    const through = screen === 'play' && a.screen === screen && level !== a.g?.level
    if (!active && screen === 'play' && a.screen === screen && !through) return
    const to = a.screen,
      index = page(a)
    if (screen === to && section === index && !through) {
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
    const leaving = through || (to === 'play' && key && a.g.level !== level &&
      ['draft', 'signal', 'prize', 'heirloom', 'splice', 'evolve'].includes(from))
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
      ? through || a.arrival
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
    active = { from, style, start: a.t, frames, dir: back ? -1 : 1, color, prior: through ? inputs : null }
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
    // A fast second selection should leave from the picture on screen,
    // even if the previous menu has only partly arrived.
    last = c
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
      if (y >= 36 && y < 141 && x >= split)
        return x >= active.right ? x + split - active.right : NaN
      if (!active.open) return NaN
      if (y >= 260) return x
      if (x < split - active.offset) return x + active.offset
      if (x >= split + active.offset) return x - active.offset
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
      !freshCommand(inputs, active.prior)
    ) {
      active.prior = inputs
      return true
    }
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
