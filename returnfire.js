// Overdrive learns the landing after a successful dodge. The rail
// fires across the saw columns. Lantern stamps a cross on its landing.
// Only the *shots* extend across the field. Coils stay open throughout.
import { rect, line, disk, ring, cream, red, gold, dark } from './ink.js'
import { choose } from './read.js'
const { abs, min, max, round } = Math
export function aimReturn(g, e, h, a) {
  const r = e.read
  if (!r || !h.overdrive) return
  const crew = r.pilots.filter((p) => h.dodges[p.id])
  if (!crew.length) return
  // Favour the pilot who spent the most time firing. Either player
  // can bait the shot. Nothing here tracks them after this warning.
  crew.sort((p, q) => q.shots - p.shots)
  const p = crew.length > 1 && choose(g, e, 'hunter') < 0.26 ? crew[1] : crew[0]
  const night = e.kind === 'ghost'
  const lead = 42 + Math.floor(choose(g, e, 'crosscut') * 6)
  const cut = (h.cut = { age: 0, lead, night, hits: [], x: round(p.x), y: round(p.y) })
  if (!night) {
    // Catch a pair who have landed at different heights.
    const q = crew.find((q) => abs(q.y - p.y) > 102)
    if (q) cut.y2 = round(q.y)
  }
  h.period = h.age + lead + 13
  r.cue = 'P' + (p.id + 1) + ' RETURN'
  a.sound(g, 'warning', cut.x)
}
export function stepReturn(g, h, s, a) {
  const cut = h.cut
  const age = (cut.age = h.age - h.lead - 10)
  cut.live = age >= cut.lead && age < cut.lead + 7
  s.progress = min(1, age / cut.lead)
  s.hint =
    (cut.night ? 'DODGE THE CROSS' : 'CLEAR RED RAILS') +
    (h.ready.some((ready, j) => ready && h.hp[j]) ? ' / FIRE FROM MINT' : '')
  if (!cut.live) return
  if (age === cut.lead) {
    a.sound(g, 'rail', cut.x)
    a.impact(g, 3)
  }
  for (const p of g.players) {
    if (!p.hp || cut.hits[p.id]) continue
    if (
      abs(p.y - cut.y) < 33 ||
      (cut.y2 != null && abs(p.y - cut.y2) < 33) ||
      (cut.night && abs(p.x - cut.x) < 45)
    ) {
      cut.hits[p.id] = true
      a.hurt(g, p, cut.x, 2)
    }
  }
}
export function drawReturn(c, h) {
  const m = h.cut
  if (!m || m.age >= m.lead + 7) return
  const q = min(1, m.age / m.lead)
  function stripe(vertical, center, w) {
    const band = (x, y, width, height, col) =>
      vertical ? rect(c, y, x, height, width, col) : rect(c, x, y, width, height, col)
    const start = vertical ? 36 : 0,
      end = vertical ? 244 : 512
    band(start, center - w, end - start, w * 2, m.live ? '#ff9a69b0' : '#ec193c55')
    for (const d of [-1, 1]) {
      for (let x = start; x < end; x += 13) band(x, center + d * w - 1, 8, 3, m.live ? cream : red)
      band(start, center + d * w * q, end - start, 2, gold)
      const x = d > 0 ? end - 11 : start + 11
      const lamp = (a, b, r, col) => (vertical ? disk(c, b, a, r, col) : disk(c, a, b, r, col))
      lamp(x, center, 10, dark)
      lamp(x, center, 7, red)
      lamp(x, center, 2 + round(4 * q), cream)
      for (let j = 0; j < 3; j++) {
        const u = x - d * (14 + j * 9 + ((m.age * 0.5) % 9))
        for (const k of [-1, 1]) {
          const v = center + k * 5
          if (vertical) line(c, v, u, center, u - d * 5, cream, 2)
          else line(c, u, v, u - d * 5, center, cream, 2)
        }
      }
    }
    if (m.live) band(start, center - 4, end - start, 8, cream)
  }
  stripe(false, m.y, 33)
  if (m.y2 != null) stripe(false, m.y2, 33)
  if (m.night) stripe(true, m.x, 45)
  if (!m.live) ring(c, m.x, m.y, round(19 - 11 * q), cream, 2)
}
