import { intel, decide } from './instinct.js'
import { rect, line, ring, disk, label, dark, cream, red, gold } from './ink.js'

// One ticket after each boss carries an optional reprisal. The warning
// and the collision share the same world coordinates, even at high speed.
export const raids = {
  baron: ['Bombing run', 'Weave through the falling bombs.'],
  marshal: ['Firing line', 'Jump over the marked line.'],
  twins: ['Twin saws', 'Dodge two crossing saw blades.'],
  kraken: ['High tide', 'Leap above the rising water.'],
  queen: ['Sting comb', 'Leave the marked honeycomb.'],
  oracle: ['Afterimage', 'Stay ahead of your echoes.'],
  digger: ['Gem drills', 'Step between the rising drills.'],
}
const { sin, cos, abs, PI, hypot, min, max } = Math
// One private roll per assist. Never advance the active boss's choices,
// change the attack budget, or move a marker once its warning appears.
function counterRaid(g, f, p) {
  const r = intel(g, p)
  if (!r) return
  const roll = decide(g, { kind: f.kind, uid: g.raidCount }, 'support')
  const run = r.drift > 0.42 || abs(r.direction) > 0.48
  const air = r.air > 0.47
  const sign = r.slip || Math.sign(r.dx || r.direction) || (p.x < g.cam + 256 ? 1 : -1)
  const shift = run ? sign * (75 + Math.round(roll * 51)) : r.slip ? r.slip * 45 : 0
  const target = max(g.cam + 32, min(g.cam + 480, f.x + shift))
  const top = 36 - g.lift
  switch (f.kind) {
    case 'baron':
      // A bombing run walks in the direction of travel. Against a
      // stationary pilot it closes in from both ends instead.
      f.tactic = run ? 'PURSUIT' : 'PINCER'
      f.hint = run ? 'Reverse after the bombs line up.' : 'Find a gap between the bomb lines.'
      for (const [i, b] of f.bombs.entries()) {
        b.x = target + sign * (i - 1) * (air ? 98 : 88)
        if (!run) b.wait = [0.76, 1.12, 1, 0.88][i]
      }
      break
    case 'marshal':
      f.slope = (air ? 1 : -1) * sign * (0.13 + 0.12 * roll)
      f.limit = g.ceiling + 14
      f.tactic = air ? 'RISE SHOT' : 'BANK SHOT'
      f.hint = 'Cross the tilted line before it fires.'
      break
    case 'twins': {
      // Keep a clear corridor at least 40 pixels tall at the crossing.
      const high = air ? max(top + 16, min(125, p.y)) : 100 + Math.round(roll * 20)
      const low = air ? max(192, high + 85) : 222
      const left = run ? sign > 0 : roll < 0.5
      f.saws[0].y = left ? high : low
      f.saws[1].y = left ? low : high
      f.tactic = air ? 'HIGH SAW' : 'LOW SAW'
      f.hint = 'Slip between the two saw tracks.'
      break
    }
    case 'kraken':
      f.crest = target
      f.height = r.deck > 0.58 ? 55 : 45
      f.tactic = 'HIGH CREST'
      f.hint = 'Jump or move off the tall crest.'
      break
    case 'queen': {
      const wall = run || air
      f.tactic = wall ? 'COMB WALL' : 'COMB ROW'
      f.hint = wall ? 'Clear the vertical hive.' : 'Leave the row of hives.'
      f.cells = []
      for (let i = -3; i <= 3; i++) {
        const x = target + (wall ? 0 : i * 36),
          y = f.y + (wall ? i * 36 : 0)
        if (y <= 230 && y >= g.ceiling + 10)
          f.cells.push({ x, y, angle: wall ? i * PI : PI / 2 + i * PI })
      }
      break
    }
    case 'oracle':
      // Each echo has a full second of warning from its own imprint.
      f.leads = (run ? [0, 23, 44, 67] : [0, 39, -39, 78]).map((v) => v * sign)
      f.tactic = run ? 'FORECAST' : 'STAR CUT'
      f.hint = 'Dodge the four violet circles.'
      break
    case 'digger':
      f.tactic = air ? 'CAVE IN' : 'GEM DRILL'
      f.hint = air ? 'Drop clear of the ceiling drills.' : 'Step between the rising drills.'
      for (const [i, d] of f.drills.entries()) {
        d.x = target + sign * (i - 1) * (r.stack > 0.55 ? 84 : 102)
        if (air) d.from = top
      }
      break
  }
}
const sight = (f, x) => (f.slope ? max(f.limit, min(228, f.y + (x - f.x) * f.slope)) : f.y)
const crest = (f, x) => (f.crest == null ? 42 : max(17, f.height - abs(f.crest - x) * 0.21))
const water = (f, x) => (f.crest == null ? f.water : 244 - crest(f, x) * f.rise)
export function danger(g, living, api) {
  const assists = g.support?.length
  if (!g.raid && !assists) return
  if (
    assists &&
    (g.brake || g.foes.some((f) => f.shroud) || !g.foes.some((f) => f.boss && f.hp > 0))
  ) {
    g.raidEvent = null
    g.raidAt = g.clock + 0.68
    return
  }
  let f = g.raidEvent
  if (!f) {
    // Keep reprisal tickets intact. Only the extra boss summoned as
    // backup during a rival or finale sits out an assisted fight.
    if (g.difficulty === 0 && assists && !g.raid) return
    if (g.difficulty === 1 && assists && !g.raid && (g.clock < 3 || g.enemy.length > 5)) return
    if (g.clock < g.raidAt) return
    if (g.finale && g.totalLegs === 10 && (g.finale.t < 2.2 || g.enemy.length > 5)) return
    if (g.pressure?.fuse || g.pressure?.event || (assists && g.enemy.length > 9)) return
    const kind = g.raid || g.support[g.raidCount % assists]
    const p = living[g.raidCount++ % living.length]
    f = g.raidEvent = {
      t: 0,
      x: p.x,
      y: max(g.ceiling + 14, min(228, p.y)),
      cam: g.cam,
      kind,
    }
    if (f.kind === 'baron')
      f.bombs = [-1, 0, 1, 2].map((i) => ({ x: p.x + i * 85, y: p.y - 195, wait: 0.88 + i * 0.12 }))
    if (f.kind === 'twins')
      f.saws = [
        { x: 0, y: 213 },
        { x: 0, y: 108 },
      ]
    if (f.kind === 'queen') {
      f.cells = [0, 1, 2, 3, 4, 5, 6]
        .map((i) => {
          const a = ((i - 1) * PI) / 3
          return {
            x: f.x + (i ? 37 * cos(a) : 0),
            y: f.y + (i ? 37 * sin(a) : 0),
            angle: i ? a : -PI / 2,
          }
        })
        .filter((q) => q.y <= 230 && q.y >= g.ceiling + 10)
    }
    if (f.kind === 'oracle') {
      f.pilot = p.id
      f.echoes = []
    }
    if (f.kind === 'digger')
      f.drills = [-1, 0, 1].map((i) => ({ x: f.x + i * 102, delay: 1.12 + i * 0.15 }))
    counterRaid(g, f, p)
    api.sound(g, 'warning', p.x)
  }
  f.t += api.dt
  if (f.kind === 'baron') {
    for (const b of f.bombs) {
      if (f.t < b.wait || b.burst) continue
      b.y += api.dt * 410
      if (b.y >= 237 || living.some((p) => hypot(p.x - b.x, p.y - b.y) < 15)) {
        b.burst = true
        api.ring(g, b.x, b.y, 34, red)
        api.burst(g, b.x, b.y, gold, 12)
        api.sound(g, 'blast', b.x)
        for (const p of living) if (hypot(p.x - b.x, p.y - b.y) < 38) api.hurt(g, p, b.x, 1, raids[f.kind][0])
      }
    }
  } else if (f.kind === 'marshal') {
    if (f.t >= 1.1 && !f.fired) {
      f.fired = true
      api.sound(g, 'rail', f.x)
      api.impact(g, 3)
      for (const p of living) if (abs(p.y - sight(f, p.x)) < 14) api.hurt(g, p, g.cam + 516, 1, raids[f.kind][0])
    }
  } else if (f.kind === 'kraken') {
    // A single half-second crest. A standing jump clears it, even without recoil.
    const curve = max(0, sin(PI * min(1, max(0, f.t - 1.1) / 0.67)))
    f.water = 244 - 42 * curve
    if (f.crest != null) f.rise = curve
    if (f.t >= 1.1 && f.t < 1.77)
      for (const p of living) if (p.y + 6 >= water(f, p.x)) api.hurt(g, p, p.x - 12, 1, raids[f.kind][0])
  } else if (f.kind === 'queen') {
    if (f.t >= 1.33 && !f.fired) {
      f.fired = true
      api.sound(g, 'enemy', f.x)
      for (const point of f.cells) api.burst(g, point.x, point.y, gold, 3)
      for (const p of living)
        if (f.cells.some((q) => hypot(p.x - q.x, p.y - q.y) <= 21)) api.hurt(g, p, f.x, 1, raids[f.kind][0])
    }
  } else if (f.kind === 'oracle') {
    const owner = living.find((p) => p.id === f.pilot)
    if (owner && f.echoes.length < 4 && f.t >= f.echoes.length * 0.18) {
      f.echoes.push({
        x: owner.x + (f.leads?.[f.echoes.length] || 0),
        y: owner.y,
        face: owner.face,
        delay: f.t + 1,
      })
    }
    for (const echo of f.echoes) {
      if (echo.fired || f.t < echo.delay) continue
      echo.fired = true
      api.sound(g, 'enemy', echo.x)
      api.ring(g, echo.x, echo.y, 23, '#e688ff')
      for (const p of living) if (hypot(p.x - echo.x, p.y - echo.y) < 23) api.hurt(g, p, echo.x, 1, raids[f.kind][0])
    }
  } else if (f.kind === 'digger') {
    for (const d of f.drills) {
      const t = f.t - d.delay
      d.top = 244 - 166 * max(0, min(1, t / 0.22, (0.66 - t) / 0.36))
      if (t >= 0 && !d.fired) {
        d.fired = true
        api.sound(g, 'slam', d.x)
        api.burst(g, d.x, d.from != null ? d.from + 4 : 240, gold, 6)
      }
      if (d.top < 244)
        for (const p of living)
          if (abs(d.x - p.x) < 16 && (d.from != null ? d.from + 244 - p.y : p.y) + 6 >= d.top)
            api.hurt(g, p, d.x, 1, raids[f.kind][0])
    }
  } else if (f.kind === 'twins') {
    const t = max(0, f.t - 0.95)
    for (const [i, b] of f.saws.entries()) {
      b.x = g.cam + (i ? 22 + t * 265 : 490 - t * 265)
      if (t > 0) for (const p of living) if (hypot(p.x - b.x, p.y - b.y) < 21) api.hurt(g, p, b.x, 1, raids[f.kind][0])
    }
  }
  if (
    f.t >
    {
      baron: 2.45,
      marshal: 1.37,
      twins: 2.9,
      kraken: 1.81,
      queen: 1.54,
      oracle: 1.81,
      digger: 1.98,
    }[f.kind]
  ) {
    g.raidEvent = null
    g.raidAt = g.clock + (g.challenge ? 2.1 : assists && g.players.length > 1 ? 2.62 : 3.9)
    if (g.difficulty === 1 && assists && !g.raid) g.raidAt += 1.3
  }
}
function saw(c, x, y, t) {
  for (let i = 0; i < 9; i++) {
    const a = t * 6 + (i * PI * 2) / 9
    line(c, x + cos(a) * 8, y + sin(a) * 8, x + cos(a + 0.22) * 13, y + sin(a + 0.22) * 13, dark, 4)
    line(
      c,
      x + cos(a) * 8 + 1,
      y + sin(a) * 8 + 1,
      x + cos(a + 0.22) * 13 + 1,
      y + sin(a + 0.22) * 13 + 1,
      cream,
      2,
    )
  }
  disk(c, x + 1, y + 1, 11, dark)
  disk(c, x + 1, y + 1, 9, red)
  ring(c, x + 1, y + 1, 8, cream)
  disk(c, x + 1, y + 1, 5, dark)
  disk(c, x + 1, y + 1, 2, gold)
}
// Callouts can interrupt a dashed guide, but must never hide the moving
// parts of an attack. Match the reflected ceiling drills as well.
export function raidBlocks(f, x, y, half) {
  switch (f.kind) {
    case 'digger':
      return f.drills.some((d) => {
        const v = d.from == null ? y : d.from + 244 - y
        return f.t >= d.delay && abs(x - d.x) < half + 14 && v >= d.top - 6 && v <= 250
      })
    case 'baron':
      return f.bombs.some((b) =>
        !b.burst && f.t >= b.wait && abs(x - b.x) < half + 6 && abs(y - b.y + 4) < 16)
    case 'twins':
      return f.saws.some((b) => abs(x - b.x) < half + 20 && abs(y - b.y) < 24)
    case 'oracle':
      return f.echoes.some((q) => !q.fired && abs(x - q.x) < half + 10 && abs(y - q.y) < 16)
    case 'marshal':
      return f.fired && abs(y - sight(f, x)) < 20 + abs(f.slope || 0) * half
    default:
      return false
  }
}

export function drawRaid(c, g, prompts) {
  const f = g.raidEvent
  if (!f || g.finish) return
  const flash = Math.floor(f.t * 9) % 2 ? gold : red
  // Telegraph geometry stays at the collision site. Queue the associated
  // lettering with the other warnings, including when the camera overtakes it.
  function warn(word, x, y, color) {
    if (!prompts) return label(c, word, x, y, color)
    prompts.unshift({ word, x, y, color, other: x, row: y + (y < 100 ? 14 : -14), raid: true })
  }
  if (f.kind === 'marshal') {
    if (f.slope) {
      for (let i = 0; i < 512; i += 3) {
        const x = g.cam + i
        const y = sight(f, x)
        if (!f.fired) {
          rect(c, x, y - 14, 3, 28, '#ff2c4538')
          if (i % 15 < 9) rect(c, x, y - 1, 3, 3, flash)
        } else {
          const w = 14 * max(0, 1 - (f.t - 1.1) / 0.27)
          rect(c, x, y - w, 3, 2 * w, red)
          rect(c, x, y - w * 0.4, 3, 0.8 * w, cream)
        }
      }
      if (!f.fired) warn(f.tactic, g.cam + 256, sight(f, g.cam + 256) - 14, cream)
      return
    }
    const y = f.y
    if (!f.fired) {
      rect(c, g.cam, y - 7, 512, 15, '#ff2c4538')
      for (let x = 0; x < 512; x += 14) rect(c, g.cam + x, y, 8, 2, flash)
      warn('FIRING LINE', g.cam + 256, y - 14, cream)
    } else {
      const s = 12 * (1 - (f.t - 1.1) / 0.27)
      rect(c, g.cam, y - s, 512, 2 * s, red)
      rect(c, g.cam, y - s * 0.4, 512, 0.8 * s, cream)
    }
  } else if (f.kind === 'baron') {
    for (const b of f.bombs) {
      if (b.burst) continue
      const y = 42 - g.lift
      if (f.t < b.wait) {
        for (let v = y + 7; v < 242; v += 13) rect(c, b.x, v, 2, 7, flash)
        disk(c, b.x, y, 7, dark)
        warn('!', b.x, y - 4, flash)
      } else {
        rect(c, b.x - 5, b.y - 13, 11, 16, dark)
        rect(c, b.x - 4, b.y - 11, 9, 14, red)
        disk(c, b.x, b.y, 5, dark)
        disk(c, b.x, b.y - 1, 4, gold)
        rect(c, b.x - 1, b.y - 9, 2, 5, cream)
      }
    }
  } else if (f.kind === 'kraken') {
    if (f.t < 1.1) {
      for (let i = 0; i < 512; i += 16) rect(c, g.cam + i, 244 - crest(f, g.cam + i), 9, 2, flash)
      for (let i = 0; i < 512; i += 64) {
        const y = 236 - ((f.t * 40) % 25)
        line(c, g.cam + i + 8, y + 4, g.cam + i + 12, y, flash, 2)
        line(c, g.cam + i + 12, y, g.cam + i + 16, y + 4, flash, 2)
      }
    }
    if (f.crest == null) {
      const y = Math.round(f.water)
      rect(c, g.cam, y, 512, 244 - y, '#266ddead')
    }
    for (let i = 0; i < 512; i += 4) {
      const x = g.cam + i,
        y = Math.round(water(f, x)),
        v = y + sin(i * 0.135 + f.t * 19) * 1.75
      if (f.crest != null) rect(c, x, y, 4, 244 - y, '#266ddead')
      rect(c, x, v, 4, 3, dark)
      rect(c, x, v - 1, 4, 2, '#71e8ff')
      if (i % 20 === 0) rect(c, x, v - 2, 6, 2, cream)
      if (y < 226 && i % 28 === 0) ring(c, x, min(240, y + 8 + sin(i + f.t * 9) * 4), 2, cream)
    }
  } else if (f.kind === 'queen') {
    for (const q of f.cells) {
      const r = f.tactic ? 21 : f.fired ? 19 : 16
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) * PI) / 3,
          b = a + PI / 3
        const x = q.x + r * cos(a),
          y = q.y + r * sin(a)
        const X = q.x + r * cos(b),
          Y = q.y + r * sin(b)
        line(c, x - 1, y - 1, X - 1, Y - 1, dark, 3)
        line(c, x, y, X, Y, f.fired ? cream : flash)
      }
      const t = max(0, 1.33 - f.t)
      const x = q.x + cos(q.angle) * 55 * t * t,
        y = q.y + sin(q.angle) * 55 * t * t
      disk(c, x - 2, y - 4, 3, cream)
      disk(c, x + 2, y - 4, 2, cream)
      disk(c, x, y, 5, dark)
      rect(c, x - 3, y - 3, 2, 7, gold)
      rect(c, x + 1, y - 3, 2, 7, red)
    }
  } else if (f.kind === 'oracle') {
    for (const [i, q] of f.echoes.entries()) {
      if (q.fired) continue
      const sides = q.face || 1
      const end = q.delay - f.t < 0.25
      const color = end ? red : '#d596ff'
      if (i && !f.echoes[i - 1].fired) {
        const prior = f.echoes[i - 1]
        line(c, prior.x, prior.y, q.x, q.y, '#f8dbff99')
      }
      for (let j = 0; j < 16; j++) {
        const a = ((j + f.t * 4) * PI) / 8
        rect(c, q.x + 23 * cos(a), q.y + 23 * sin(a), 2, 2, end ? cream : color)
      }
      disk(c, q.x, q.y - 3, 7, dark)
      disk(c, q.x, q.y - 4, 5, color)
      rect(c, q.x - 3 + sides * 2, q.y - 5, 7, 3, dark)
      rect(c, q.x - 1 + sides * 2, q.y - 4, 4, 1, cream)
      rect(c, q.x - 5, q.y + 2, 11, 6, dark)
      rect(c, q.x - 4, q.y + 2, 9, 3, color)
      for (let v of [-1, 1]) rect(c, q.x + v * 3 - 1, q.y + 6, 3, 4, color)
    }
  } else if (f.kind === 'digger') {
    for (const d of f.drills) {
      const row = (y, h) => (d.from != null ? d.from + 244 - y - h : y)
      if (f.t < d.delay) {
        for (let y = 78; y <= 237; y += 12) {
          rect(c, d.x - (f.tactic ? 16 : 13), row(y, 6), 2, 6, flash)
          rect(c, d.x + (f.tactic ? 15 : 12), row(y, 6), 2, 6, flash)
        }
        warn('!', d.x, row(211, 7), cream)
        rect(c, d.x - 12, row(239, 4), 24, 4, flash)
        continue
      }
      for (let y = d.top; y < 244; y += 3) {
        const half = min(11, 1 + (y - d.top) * 0.42)
        const h = min(3, 244 - y)
        rect(c, d.x - half - 1, row(y, h), 2 * half + 3, h, dark)
        rect(c, d.x - half + 1, row(y, h), 2 * half - 1, h, '#ab68da')
        const x = d.x + (half - 1) * sin((y - d.top) * 0.27 + f.t * 38)
        rect(c, x - 1, row(y, h), 3, h, cream)
        if (half > 9 && Math.floor((y - d.top) / 3) % 4 === 0)
          rect(c, d.x - half, row(y, h), 2 * half, h, red)
      }
    }
  } else if (f.kind === 'twins')
    for (const [i, b] of f.saws.entries()) {
      if (f.t < 0.95) {
        for (let x = 0; x < 512; x += 15) rect(c, g.cam + x, b.y, 7, 1, flash)
        // Clear the blade's 20px radius and the entire arrow caption.
        // Both fallback rows can be inside the high saw's own lane.
        warn(i ? '>>>' : '<<<', b.x + (i ? 36 : -36), b.y - 13, flash)
      }
      saw(c, b.x, b.y, f.t)
    }
}
