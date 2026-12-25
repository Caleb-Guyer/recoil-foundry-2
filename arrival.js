import { allBosses } from './catalog.js'

// Only the presentation owns this clock. Checkpoints, recorded fights,
// damage gates and route RNG must see exactly the usual first combat tick.
export function arrivals(a, startScore) {
  let ride, level, guardian, loop
  let prior
  function observe(inputs) {
    const g = a.g
    if (a.screen !== 'play') {
      if (!g) {
        ride = guardian = prior = undefined
        a.arrival = null
      }
      return
    }
    if (ride === g && level === g.level && guardian === g.guardian && loop === g.loop) return
    const inMotion = g === ride && level === g.level && !!g.guardian
    ride = g
    level = g.level
    guardian = g.guardian
    loop = g.loop
    a.arrival = null
    const id = guardian ? g.siding?.id : allBosses.includes(g.job) ? g.job : null
    if (!id || g.finish || g.finale?.phase === 3 || !g.foes.some((e) => e.boss && e.hp > 0)) return
    const frames = startScore(id)
    if (a.opts.calm || a.reduceMotion) return
    // Completing a siding while holding the trigger isn't a request to
    // skip its reveal. A new command from either seat still acts at once.
    prior = inMotion ? inputs : null
    a.arrival = { id, frames, age: 0 }
  }
  function holding(inputs, skip = false, speed = 1) {
    const entry = a.arrival
    if (!entry || a.screen !== 'play') return false
    const action = inputs.some((u, i) => {
      const before = prior?.[i]
      return (
        u.jump ||
        u.drop ||
        u.kick ||
        u.special ||
        (u.fire && !before?.fire) ||
        (u.move && Math.sign(u.move) !== Math.sign(before?.move || 0))
      )
    })
    prior = inputs
    // Practice can run at half speed. Keep this bar at the music tempo.
    entry.age += 1 / speed
    if (skip || action || a.opts.calm || a.reduceMotion || entry.age >= entry.frames) {
      prior = null
      a.arrival = null
      return false
    }
    return true
  }
  return { observe, holding }
}
