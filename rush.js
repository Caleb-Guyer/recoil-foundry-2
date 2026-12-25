// Sweeps open with the roof guns. No wave can overlap the
// final counter window. The whole sequence is rolled once, on the warning.
import { mint } from './ink.js'
import { intel } from './instinct.js'
const { min, max, abs } = Math
export const waveSpeed = (w) => (512 + 2 * w.r) / w.span
export function waveX(w, age) {
  const d = -w.r + (age - w.start) * waveSpeed(w)
  return w.from === 1 ? d : 512 - d
}
export const inPath = (w, p) => (w.low ? p.y > 182 : p.y < 187)
export function guardable(s, p) {
  if (!s?.rush || !p.hp || p.springs < 1 || p.dashCD > 0.075) return
  return s.rush.waves.find((w) => {
    if (!w.parry || w.cancelled || w.hit & (1 << p.id) || !inPath(w, p)) return false
    const d = (p.x - w.x) * w.from
    const parryTime = s.easyTier ? 0.3 : s.normal ? 0.24 : 0.185
    return d > -w.r && d < w.r + parryTime * waveSpeed(w)
  })
}
export function guard(g, p, a) {
  const w = guardable(g.show, p)
  if (!w) return false
  // An overlapping partner who also tapped on this frame does not get
  // launched at the boss after the first pilot has already made the save.
  for (const q of g.players) if (q !== p && q.kickBuf && guardable(g.show, q) === w) q.kickBuf = 0
  w.cancelled = true
  g.show.lastGuard = w.low ? 'low' : 'high'
  g.show.guards = (g.show.guards || 0) + 1
  p.kickBuf = 0
  p.dashCD = 0.48
  p.target = 0
  p.springs--
  g.spent = (g.spent || 0) + 1
  a.sound(g, 'chain', p.x)
  a.burst(g, p.x, p.y, mint, 10)
  a.ring(g, p.x, p.y, 31, mint)
  a.pop(g, p.x, p.y - 30, 'PARRY', mint)
  return true
}
export function setRush(g, s, crew, roll) {
  s.rush = null
  const i = s.index
  const pair = crew.length === 2
  const late = !s.early
  if (s.soloOpener ? i !== s.sweepAt : i % 2 !== 0 || ((s.early || s.easyTier) && i === 0)) return
  const focus = crew[(i >> 1) % crew.length]
  const r = intel(g, focus)
  const path = r?.slip || Math.sign(r?.dx || 0)
  const chase = path && Math.abs(r?.dx || 0) > 22 ? -path : focus.x < 256 ? 1 : -1
  let from = roll < 0.27 ? -chase : chase
  const high = r?.air > 0.53
  let low = !high || roll < 0.42
  let echo = null
  const double = s.soloOpener || s.rally || (late && (i === 2 || (s.intense && i % 4 === 0)))
  const span = late ? 0.89 : 0.91
  let radius = late ? 19 : 15
  switch (s.kind) {
    case 'baron':
      // An air raid can come in at either level. A second pass banks high.
      if (double) echo = !low
      break
    case 'twins':
      // The surviving saw can still send the other rim along its last line.
      low = true
      if (double) echo = pair && abs(crew[0].x - crew[1].x) > 152
      break
    case 'marshal':
      // The muzzle tracks the last gap, then the second gun covers the other height.
      from = s.sign
      if (double) echo = !low
      break
    case 'kraken':
      low = true
      radius = 22
      if (double) echo = true
      break
    case 'queen':
      if (s.lastFrom) from = -s.lastFrom
      if (double) echo = roll < 0.65 || !low
      break
    case 'oracle':
      if (s.firstFrom && i >= 4) from = s.firstFrom
      if (double) echo = !low
      break
    case 'digger':
      low = true
      if (double) echo = roll < 0.7
      radius = 21
      break
  }
  s.firstFrom ??= from
  s.lastFrom = from
  const waves = []
  function add(low, start, parry, side = from) {
    const w = { from: side, low, start, span, r: radius, parry, hit: 0, cancelled: false }
    w.x = waveX(w, 0)
    waves.push(w)
  }
  // An opponent that saw a parry can put an armored edge on the next
  // approach at that height. The second wave then stays open to a kick.
  const learned = late && s.lastGuard === (low ? 'low' : 'high')
  const start = s.easyTier ? 1.1 : s.normal ? 0.98 : late ? 0.85 : 0.87
  add(low, start, !late || (!learned && ((!i && !s.last) || roll > 0.65)))
  // A full grounded jump and landing fit between low passes.
  if (echo != null) {
    const space = s.easyTier ? 1.7 : s.normal ? 1.6 : low && echo ? 1.29 : 0.99
    // A return from the far side costs a full traversal. Even at
    // the turn, the first edge clears before the landing interval.
    if (s.rally || s.soloOpener) {
      // Both opening solo edges can be kicked. No armor lesson here.
      add(echo, waves[0].start + span + space, s.soloOpener || !waves[0].parry, -from)
    } else add(echo, waves[0].start + space, !waves[0].parry)
  }
  const end = waves.at(-1).start + span
  s.rush = { waves, end }
  s.guns = []
  s.shot = false
  const rest = s.easyTier ? 1.24 : s.normal ? 1.04 : s.early ? 0.58 : double ? 0.71 : 0.91
  s.lead = max(s.lead, end + rest)
  // The wave, press and sweep back are still distinct dodges. Leave
  // the overhead guns for the alternating volleys on assisted rides.
  if (!s.easyTier && (late || (pair && i > 0))) screen(s, crew)
}

// A sweep covers height only. While it passes, the roof guns shoot down
// marked files. Keeping clear of a file still leaves the full jump arc open.
function screen(s, crew) {
  const tracks = []
  function add(at) {
    if (at < 12 || at > 500 || tracks.some((x) => abs(x - at) < 76)) return
    tracks.push(at)
  }
  if (s.axis === 'x') {
    for (const [l, h] of s.holes) add((l + h) * 0.5)
  }
  for (const p of crew) add(max(14, min(498, p.x)))
  if (s.axis === 'y') {
    const x = tracks[0]
    for (const d of [-1, 1, -2, 2]) add(x + d * 121)
  }
  s.guns = tracks.slice(0, s.normal ? 1 : s.early ? 2 : 4).map((at) => ({ axis: 'x', dir: 1, at }))
  s.fireAt = s.rush.waves[0].start
  s.volley = 0
  s.rounds = s.normal || s.early ? 1 : s.rush.waves.length === 2 ? 2 : 1
  s.cadence = 0.29
}
export function rushTick(g, s, crew, a) {
  const seq = s.rush
  if (!seq) return
  if (s.age > seq.end) {
    s.rush = null
    return
  }
  for (const w of seq.waves) {
    const old = w.x
    w.x = waveX(w, s.age)
    if (w.cancelled || s.age < w.start || s.age > w.start + w.span) continue
    if (!w.played) {
      w.played = true
      a.sound(g, 'rail', w.from === 1 ? 0 : 512)
    }
    for (const p of crew) {
      const bit = 1 << p.id
      if (w.hit & bit || !inPath(w, p) || abs(p.x - w.x) >= w.r) continue
      w.hit |= bit
      // Check cover at contact. A shield never cancels a wave for the
      // other player, while a well timed kick can save both.
      a.hurt(g, p, old, s.rally ? s.force : 2, 'wave')
    }
  }
}
