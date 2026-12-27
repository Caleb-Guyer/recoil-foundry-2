// node tests/escape-reactions.mjs
// State-aware campaign pilots reach the wreck. For the escape, sample
// the rendered arena at 20 Hz and steer from pixels and pilot positions.
// The Easy fixtures use shared doors and a five-stroke Lantern finale.
// This is an automated cue and timing check, independent of human testing.
import { createRequire } from 'node:module'
import { setupFinal, finalSeeds, pilot } from './full-engines.mjs'
import { advance } from './first-look.mjs'
import { playfield } from '../view.js'
import { blank } from '../catalog.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const image = createCanvas(512, 288),
  c = image.getContext('2d')

// Ignore the countdown and HUD. Both vertical seams must be readable.
function doors(a, crew) {
  const bars = []
  for (let x = 0; x < 512; x++) {
    let n = 0
    for (let y = 60; y < 244; y++) if (a[x + y * 512] === 0xffcdf449) n++
    if (n > 92 && x - (bars.at(-1) ?? -5) > 2) bars.push(x)
  }
  if (bars.length !== crew.length * 2) return
  const centers = []
  for (let i = 0; i < bars.length; i += 2) centers.push((bars[i] + bars[i + 1]) / 2)
  return {
    name: 'doors',
    goals: crew.map((p) => centers.reduce((a, b) => (Math.abs(a - p.x) < Math.abs(b - p.x) ? a : b))),
  }
}

const red = 0xff3753ff,
  ember = 0xff6279ff
const circle = [27, 54, 68].map((r) =>
  Array.from({ length: r === 27 ? 24 : 32 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / (r === 27 ? 24 : 32)
    return [Math.round(r * Math.cos(angle)), Math.round(r * Math.sin(angle))]
  }),
)
function seeMark(a, p) {
  const at = (x, y) =>
    p.x + x >= 0 && p.x + x < 512 && p.y + y >= 28 && p.y + y <= 258 && a[(p.y + y) * 512 + p.x + x]
  for (const slope of [-0.59, 0.59]) {
    let n = 0
    for (let y = -140; y <= 140; y += 4)
      for (const d of [-19, 19]) {
        const x = Math.round(y * slope + d)
        for (let j = -2; j <= 2; j++)
          if (at(x + j, y) === ember) {
            n++
            break
          }
      }
    if (n > 16) return 'blades'
  }
  for (const [i, points] of circle.entries()) {
    let n = 0
    for (const [x, y] of points) {
      for (let j = -2; j <= 2; j++)
        if (at(x + j, y) === red || at(x, y + j) === red) {
          n++
          break
        }
    }
    if (n >= 6) return ['echo', 'moon', 'dawn'][i]
  }
}
function eclipse(a, crew) {
  // Search around both pilots. A merged echo stays behind as they slide
  // forward, especially if screen shake obscures the very first frame.
  let name
  for (const dx of [0, -4, 4, -8, 8, -12, 12]) {
    name = crew.map(({ x, y }) => seeMark(a, { x: x + dx, y })).find(Boolean)
    if (name) break
  }
  if (!name) return
  const goals = crew.map((p) => {
    const direction = p.x < 256 ? 1 : -1
    const options = [direction, -direction].map((d) => p.x + d * 121)
    return (
      options.find((x) => x > 10 && x < 502 && crew.every((q) => Math.abs(q.x - x) > 87)) ?? options[0]
    )
  })
  return { name, goals }
}
function escape(job, seats, seed, delay) {
  const g = setupFinal(job, seats, seed),
    go = pilot(job, seats)
  let previous,
    queue,
    target,
    hits,
    until = 0
  const events = [],
    checks = new Set(),
    misses = new Set()
  for (let t = 0; t < 7500 && !g.finish && g.mode === 'play'; t++) {
    if (g.finale?.phase !== 3) {
      advance(g, t, (f, id) => go(g, t, id))
      continue
    }
    hits ??= g.hitsTaken
    if (queue && t >= queue.start) {
      target = queue.goals
      queue = null
    }
    advance(g, t, (_, id) => {
      const dx = (target?.[id] ?? g.players[id].x) - g.players[id].x
      return { ...blank(), move: Math.abs(dx) > 10 ? Math.sign(dx) : 0 }
    })
    const s = g.finale
    const train = job === 'boss'
    if (t % 3 === 0 && t >= until && !s.escaped) {
      playfield(c, g)
      const data = image.data()
      const pixels = new Uint32Array(data.buffer, data.byteOffset, 512 * 288)
      const crew = g.players.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y + 10) }))
      const seen = (train ? doors : eclipse)(pixels, crew)
      // React once per warning, even if the old marks are still visible
      // after a second. Consecutive doorways shift across the arena.
      const changed = seen && (!previous || seen.name !== previous.name ||
        (train && Math.abs(seen.goals[0] - previous.goals[0]) > 28))
      if (changed) {
        queue = { ...seen, start: t + delay }
        previous = seen
        until = t + 60
        events.push({
          name: seen.name,
          index: train ? s.n : s.cycle,
          lead: train ? Math.round(s.until * 60) : s.lead - s.age,
        })
      }
    }
    // Score actual positions throughout contact. An invulnerability
    // window or surviving a hit cannot turn a failed dodge into a pass.
    if (train && s.hit && s.n < 5) {
      if (!checks.has(s.n) && g.players.some((p) => !s.gaps.some((b) => Math.abs(p.x - b.x) <= b.half)))
        misses.add(s.n)
      checks.add(s.n)
    } else if (!train) {
      const span = { echo: 6, blades: 7, moon: 10, dawn: 11 }[s.kind]
      for (const m of s.marks)
        if (s.age >= m.at && s.age < m.at + span) {
          checks.add(s.cycle)
          for (const p of g.players)
            if (
              m.slope
                ? Math.abs(p.x - m.x - (p.y - m.y) * m.slope) <= m.width
                : Math.hypot(m.x - p.x, m.y - p.y) <= m.r
            )
              misses.add(s.cycle)
        }
    }
  }

  const hitsTaken = g.hitsTaken - hits
  const expected = job === 'boss' ? Array(5).fill('doors') : ['echo', 'blades', 'moon', 'echo', 'dawn']
  const read =
    events.length === 5 &&
    events.every(({ name, index, lead }, i) => index === i && expected[i] === name && lead > delay)
  if (!read || !g.finale?.escaped || !g.finish || hitsTaken !== 0 || misses.size || checks.size !== 5) {
    console.error(
      JSON.stringify({
        job,
        seats,
        seed,
        delay,
        hitsTaken,
        events,
        checks: checks.size,
        misses: [...misses],
        escaped: !!g.finale?.escaped,
      }),
    )
    return false
  }
  return true
}
for (const job of ['boss', 'ghost'])
  for (const seats of [1, 2]) {
    let runs = 0,
      clear = 0
    for (const seed of finalSeeds)
      for (const delay of [15, 18, 21, 24]) {
        runs++
        if (escape(job, seats, seed, delay)) clear++
      }
    console.log({ job, seats, runs, clear })
    if (clear !== runs) process.exitCode = 1
  }
