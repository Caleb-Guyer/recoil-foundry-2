// Listen to the fight independently of sound settings. Ignore offscreen
// packs and projectile count from player builds. A shotgun fired down an
// empty track should never summon the whole band.
function pressure(g) {
  const left = g.cam - 16,
    right = left + 544
  let pack = 0,
    incoming = 0,
    close = 0,
    rush = 0
  for (const e of g.foes) {
    if (e.hp <= 0 || e.object || e.x < left || e.x > right) continue
    pack += e.elite || e.hunter ? 2 : 1
    for (const p of g.players) {
      if (!p.hp) continue
      if (Math.abs(e.x - p.x) < 110 && Math.abs(e.y - p.y) < 74) close = 1
    }
  }
  for (const b of g.enemy) if (b.x > left && b.x < right && b.y > -16 && b.y < 260) incoming++
  for (const b of g.blasts) if (!b.p && b.x > left && b.x < right) incoming += 2
  for (const p of g.players) {
    if (!p.hp) continue
    if (p.dash > 0 || Math.abs(p.vx) > 245 || Math.abs(p.vy) > 320) rush = 0.1
  }
  const danger = g.raidEvent || g.pressure?.event || g.pressure?.fuse
  const chase = g.job === 'escape' || g.job === 'salvo' || g.job === 'pulse'
  return (
    Math.min(0.32, pack * 0.086) +
    Math.min(0.34, incoming * 0.08) +
    close * 0.14 +
    rush +
    Math.min(0.24, g.chain * 0.064) * Math.max(0, (g.chainT - 1) / 1.3) +
    (danger ? 0.18 : chase ? 0.09 : 0)
  )
}

// Shared by the soundtrack and the distant scenery. No new simulation
// state, timers or random draws. Freeze and pause hold the same envelope.
export function trackAction() {
  let ride, level, loop, last, accent, state
  return function observe(g, beat = null) {
    if (!g) {
      ride = state = null
      return null
    }
    if (g !== ride || g.level !== level || g.loop !== loop || g.clock < last) {
      ride = g
      level = g.level
      loop = g.loop
      last = g.clock
      accent = 0
      state = { action: 0, beat }
    }
    state.beat = beat
    const dt = g.clock - last
    if (dt <= 0 || g.finish > 0) return state
    last = g.clock
    accent *= Math.exp(-dt * 2.4)
    for (const cue of g.sounds) {
      switch (cue[0]) {
        case 'kill':
        case 'kick':
        case 'slam':
        case 'hurt':
        case 'blast':
          accent = Math.min(0.42, accent + 0.185)
          break
        case 'hit':
        case 'dash':
          accent = Math.max(accent, 0.13)
      }
    }
    const target = Math.min(1, pressure(g) + accent)
    const rate = target > state.action ? 4.5 : 1.52
    state.action += (target - state.action) * (1 - Math.exp(-dt * rate))
    return state
  }
}
