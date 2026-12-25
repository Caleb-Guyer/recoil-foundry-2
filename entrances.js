import { allJobs, midbosses } from './catalog.js'
import { at, canvas, clamp, cream, gold, rect, R, line } from './ink.js'
import { measure, type, ink } from './panels.js'
import { rivalEntrance } from './rival-entrances.js'
import { returnEntrance } from './return-entrances.js'
import { ironsides, lastLantern } from './final-entrances.js'

const colors = {
  baron: '#ff7357',
  twins: '#81dfea',
  marshal: gold,
  queen: '#ffd14b',
  kraken: '#79fff6',
  digger: '#ff9637',
  oracle: '#ebb5ff',
  boss: '#ff6237',
  ghost: '#7df4da',
  loom: '#ff8cbd',
  bells: '#aed6ff',
  mint: '#ffe075',
  kestrel: '#8ee8fb',
  kiln: '#ff9458',
  conductor: '#6fe7bc',
}
function fade(p, start, end) {
  const v = clamp((p - start) / (end - start), 0, 1)
  return v * v * (3 - 2 * v)
}

// Print the two lines once on native pixels. Moving the stamp never
// resamples the letters, including on the drawing worker.
const stamps = new Map()
function nameplate(id, name) {
  if (stamps.has(id)) return stamps.get(id)
  const accent = colors[id]
  const words = name.toUpperCase().split(' ')
  const lower = words.pop(),
    upper = words.join(' ')
  const size = Math.min(4, Math.floor(224 / measure(lower)))
  const top = upper ? 28 : 5
  const h = top + 11 * size + 12,
    w = Math.max(2 * measure(upper), size * measure(lower)) + 30
  const typeplate = canvas(w, h, (b) => {
    function print(str, y, k, color) {
      at(b, 3, y, k, () => {
        type(b, str, 0, 1, '#622f4e')
        type(b, str, 0, 0, color)
      })
    }
    if (upper) print(upper, 1, 2, cream)
    print(lower, top, size, accent)
  })
  const plate = canvas(w, h, (b) => {
    for (let j = 0; j < h; j += 4)
      b.drawImage(
        typeplate,
        0,
        j,
        w - 22,
        Math.min(4, h - j),
        Math.floor((h - j) / 4),
        j,
        w - 22,
        Math.min(4, h - j),
      )
  })
  stamps.set(id, plate)
  return plate
}

function billing(c, g, id, p, left) {
  const name = g.guardian?.name || allJobs[id][0]
  const plate = nameplate(id, name)
  const accent = colors[id]
  const slide = fade(p, 0.115, 0.32) - fade(p, 0.76, 0.94)
  if (!slide) return
  const w = plate.width + 40,
    h = plate.height + 18
  const dir = left ? 1 : -1
  const x = left ? R(512 - slide * w) : R((slide - 1) * w)
  const y = R(138 - h / 2)
  c.save()
  c.translate(x, y)
  // A cut end like the shop ticket, with a bright edge and two flyaway strips.
  for (let j = 0; j < h; j++) {
    const notch = R((h - j) / 4)
    const tail = left ? notch : w - 24 + notch
    const edge = j === 0 || j === h - 1
    rect(
      c,
      left ? tail : 0,
      j,
      left ? w - tail : tail,
      1,
      edge ? '#5c445f' : j < 3 || j >= h - 3 ? '#382740' : ink,
    )
    rect(c, left ? tail : tail - 5, j, 5, 1, accent)
    rect(c, tail + dir * -10 - (left ? 0 : 3), j, 3, 1, accent)
  }
  const dx = (left ? 32 : 16) + dir * R((1 - slide) ** 2 * 40)
  c.drawImage(plate, dx, 9)
  for (let j = 0; j < 5; j++) {
    const len = R((20 + j * 9) * Math.sin(Math.PI * slide))
    rect(c, left ? -len : w, 12 + j * 14, len, 2, j % 2 ? cream : accent)
  }
  c.restore()
}

// Called after the actual scenery and rails, in the arena's world space.
// Boss art is posed on copies. Neither AI nor the first warning advances.
export function entrance(c, g, entry, machine, heroes, offset) {
  const { age, frames, id } = entry
  const p = clamp(age / frames, 0, 1)
  const shade = fade(p, 0, 0.17) * (1 - fade(p, 0.8, 1))
  const t = g.clock + (age - frames) / 60
  c.save()
  c.globalAlpha = shade * (id === 'ghost' ? 0.78 : 0.46)
  rect(c, 0, -offset, 512, 288, '#100d29')
  c.restore()
  const scene = g.loopBoss
    ? { ...g, loopBoss: { ...g.loopBoss, age: g.loopBoss.age + (age - frames) / 60 } }
    : g
  const bosses = g.foes.filter((e) => e.boss)
  for (const e of bosses) {
    const draw = (x = e.x, y = e.y, patch) =>
      machine(c, scene, { ...e, x: R(x), y: R(y), warn: 0, ...patch }, t)
    c.save()
    if (id === 'boss') ironsides(c, e, p, draw)
    else if (id === 'ghost') lastLantern(c, e, p, draw)
    else if (midbosses.includes(id)) rivalEntrance(c, g, e, p, draw)
    else returnEntrance(c, g, e, p, draw)
    c.restore()
  }
  heroes()
  c.save()
  c.translate(0, -offset)
  const bar = R(shade * 22)
  rect(c, 0, 0, 512, bar, ink)
  rect(c, 0, 288 - bar, 512, bar, ink)
  if (bar > 0) {
    const span = R(shade * 105)
    for (const side of [0, 1]) {
      const y = side ? 288 - bar : bar - 1
      rect(c, side ? 512 - span : 0, y, span, 1, colors[id])
    }
  }
  billing(c, g, id, p, bosses[0]?.x < 256)
  c.restore()
}

// Mark the finished leg on a punched ticket during its existing victory
// pause. No additional stop is inserted before the reward.
export function cleared(c, g, quiet) {
  const escape = !!g.finale?.escaped
  const word = escape ? 'Escaped' : 'Clear'
  const w = measure(word) * 2 + 84
  const x = R((512 - w) / 2),
    y = 112
  const accent = g.loop ? '#80efe5' : gold
  const punch = quiet ? 1 : 1 - fade(g.finish, 0.09, 0.35)
  const slide = quiet ? 0 : fade(g.finish, 0.11, 0)
  c.save()
  c.translate(x - R(slide * 344), y)
  for (let j = 0; j < 38; j++) {
    const notch = Math.max(0, 5 - Math.abs(19 - j))
    rect(c, notch, j, w - 2 * notch, 1, ink)
    if (j >= 3 && j < 35) rect(c, notch + 3, j, w - 6 - 2 * notch, 1, accent)
  }
  for (let j = 4; j < 34; j += 5) rect(c, 54, j, 1, 3, ink)
  at(c, 65, 8, 2, () => type(c, word, 0, 0, ink))
  if (!punch) at(c, 28, 8, 2, () => type(c, String(g.level).padStart(2, '0'), 0, 0, ink, 'center'))
  else {
    const s = R((1 - punch) * 6)
    line(c, 15 - s, 18, 23, 26 + s, ink, 4)
    line(c, 23, 26 + s, 38 + s, 10 - s, ink, 4)
  }
  c.restore()
}
