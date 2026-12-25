import { allBosses } from './catalog.js'

// Separate the score and animation clock from combat. A shot can be
// banked for several rounds before the boss loses HP. Follow the actual
// exchange, including the last live brother, rather than that stored hit.
function readFight(g, boss, damage, surviving, state) {
  let phase = 0,
    progress = damage
  const final = g.job === 'boss' || g.job === 'ghost'
  if (g.guardian) {
    const h = g.guardian
    phase = h.round >= (h.late ? 4 : 3) ? 2 : h.round >= 2 ? 1 : 0
    progress = Math.max(progress, (0.93 * h.round) / h.cuts.length)
  } else if (g.conductor || g.loopBoss) {
    const s = g.conductor || g.loopBoss
    phase = s.seals <= 1 ? 2 : s.phase
    progress = Math.max(progress, 1 - s.seals / 6)
  } else if (final) {
    phase = boss.heart ? 3 : g.job === 'boss' ? boss.brakes || 0 : boss.phase || 0
    progress = Math.max(progress, [0, 0.36, 0.72, 0.96][phase])
  } else {
    const duel = g.show
    const soloWheel = g.job === 'twins' && surviving === 1
    if (g.showDone || (duel && (duel.index >= 2 || duel.hot))) {
      phase = 2
      progress = Math.max(progress, g.showDone ? 0.96 : 0.84)
    } else if (duel || soloWheel || boss.phase) {
      phase = 1
      progress = Math.max(progress, duel ? 0.56 : 0.43)
    }
    if (duel) {
      const rounds = Math.max(1, (duel.count || 2) - 1)
      progress = Math.max(progress, 0.56 + (0.4 * (duel.index || 0)) / rounds)
    }
  }
  // Long standoffs build a pulse too. Reserve the peak for the last
  // stage and never drop a layer if the target or counter changes.
  const time = Math.min(0.46, (g.clock - state.start) / 66)
  state.progress = Math.max(state.progress, Math.min(1, progress + time * (1 - progress)))
  if (phase > state.phase) {
    state.phase = phase
    state.shiftAt = g.clock
  }
}

// The worker receives one small snapshot. No clocks, visual debris or
// phase markers are written to the run or included in checkpoints.
export function bossSequence() {
  let ride, leg, loop, state, lastClock
  return function observe(g) {
    if (!g || (!g.guardian && !allBosses.includes(g.job))) {
      state = ride = null
      return null
    }
    const id = g.guardian ? (g.siding?.id ?? g.guardian.id) : g.job
    if (
      !state ||
      ride !== g ||
      leg !== g.level ||
      loop !== g.loop ||
      id !== state.id ||
      g.clock < lastClock
    ) {
      ride = g
      leg = g.level
      loop = g.loop
      state = { id, phase: 0, progress: 0, start: g.clock, shiftAt: null, endAt: null, falls: {} }
    }
    lastClock = g.clock
    let hp = 0,
      max = 0,
      surviving = 0,
      boss
    for (const e of g.foes) {
      if (!e.boss) continue
      max += e.max
      if (e.hp > 0) {
        hp += e.hp
        surviving++
        if (!boss || e.phase > boss.phase) boss = e
      } else if (state.falls[e.uid] == null) {
        state.falls[e.uid] = g.wreckAt ?? g.clock
      }
    }
    if (!max) return null
    if (!surviving) {
      state.progress = 1
      state.endAt ??= g.wreckAt ?? g.clock
    } else {
      readFight(g, boss, 1 - hp / max, surviving, state)
    }
    return state
  }
}
