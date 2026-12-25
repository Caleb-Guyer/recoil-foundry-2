// Use a fixed set of fresh arrivals so repairs and earlier fights cannot
// change the comparison. Run the room in the target build. Keep original weapons, upgrades and entry HP.
import assert from 'node:assert/strict'
export async function firestorm(starts, source) {
  const load = (file) => import(new URL(source + '/' + file + '.js', import.meta.url))
  const { step } = await load('sim')
  const { stage } = await load('run')
  const { blank } = await load('catalog')
  const hp = (g) => g.players.map((p) => p.hp)
  const sum = (a) => a.reduce((s, v) => s + v, 0)
  const round = (n) => +n.toFixed(2)
  const natural = ({ g }) => g.job === 'salvo'
  const low = ({ g }) => sum(hp(g)) <= 10
  const styles = {
    still: 'Both do nothing, no fire',
    fire: 'Both fire with no movement input',
    right: 'Both hold right and fire',
    jump: 'Both hold right and fire, jump every 90 frames after reaching the wall',
    slow: 'Both hold right and fire, retreat for 30 frames after a 36-41 frame reaction to a nearby shell',
    partial: 'As slow, only P1 responds',
    staggered: 'As slow, both miss the first nearby shell and react only to every second one',
    early: 'As slow, with a 24-29 frame reaction',
    sweep: 'Both fire and reverse between 80 and 432, looking every 14-23 frames',
  }
  function setup(r) {
    const g = structuredClone(r.g)
    assert.ok(
      g.firstStops && g.level === 4 && g.players.length === 2 && g.difficulty === 0 && !g.clock,
    )
    if (!natural(r)) {
      // Counterfactual only. Replace the job but preserve scene, modifier,
      // selected part, loadout, actual HP and prior itinerary. No second heal.
      const saved = hp(g)
      const last = g.path.pop()
      g.level--
      stage(g, { ...last, id: last.part, job: 'salvo' })
      g.players.forEach((p, j) => (p.hp = saved[j]))
    }
    assert.deepEqual(hp(g), hp(r.g))
    return g
  }
  function simulate(r, style) {
    const g = setup(r),
      start = hp(g)
    const state = g.players.map((p) => ({
      reaction: (style === 'early' ? 24 : 36) + ((r.i * 7 + p.id * 3) % 6),
      poll: 14 + ((r.i * 7 + p.id * 3) % 10),
      dir: 1,
      jumpAt: null,
      next: Infinity,
      count: 0,
      until: 0,
      retreats: 0,
    }))
    // A group of simultaneously marked columns counts as one visible warning.
    // Do not consult the shell's remaining time, future attacks or aim.
    const seen = new WeakSet()
    let timeAtWall = 0,
      bothHit = 0,
      firstDown = null,
      eightSeconds = null
    for (let f = 0; f < 60 * 45 && g.mode === 'play' && !g.finish; f++) {
      const fresh = g.blasts.filter((b) => !b.p && !seen.has(b))
      for (const b of fresh) seen.add(b)
      const commands = g.players.map((p) => {
        if (!p.hp || style === 'still') return blank()
        const u = { ...blank(), fire: true, move: style === 'fire' ? 0 : 1 }
        const s = state[p.id]
        if (style === 'sweep') {
          if (f % s.poll === 0) {
            if (p.x > 432) s.dir = -1
            if (p.x < 80) s.dir = 1
          }
          u.move = s.dir
        }
        if (style === 'jump') {
          if (p.x > 460 && s.jumpAt === null) s.jumpAt = f
          if (s.jumpAt !== null) {
            u.jump = (f - s.jumpAt) % 90 === 0
            u.hold = (f - s.jumpAt) % 90 < 30
          }
        }
        if (['slow', 'early', 'staggered'].includes(style) || (style === 'partial' && p.id === 0)) {
          if (fresh.some((b) => Math.abs(b.x - p.x) < 26)) {
            s.count++
            if (style !== 'staggered' || s.count % 2 === 0) s.next = f + s.reaction
          }
          if (f >= s.next) {
            s.until = f + 30
            s.next = Infinity
            s.retreats++
          }
          if (f < s.until) u.move = -1
        }
        return u
      })
      const before = hp(g),
        t = g.clock
      step(g, commands)
      g.sounds.length = 0
      if (g.players.every((p) => p.hp > 0 && p.x >= 462)) timeAtWall += g.clock - t
      if (g.players.every((p, i) => p.hp < before[i])) bothHit++
      if (!firstDown && hp(g).includes(0)) firstDown = round(g.clock)
      if (g.clock >= 8 && !eightSeconds) eightSeconds = hp(g)
    }
    assert.ok(g.finish || g.mode === 'dead')
    const end = hp(g)
    return {
      i: r.i,
      seed: g.seed,
      natural: natural(r),
      low: low(r),
      start,
      mod: g.mod,
      scene: g.scene,
      clear: !!g.finish && end.some(Boolean),
      end,
      time: round(g.clock),
      firstDown,
      eightSeconds,
      losses: g.damageTaken,
      bothHit,
      timeAtWall: round(timeAtWall),
      retreats: state.map((s) => s.retreats),
    }
  }
  const runs = {},
    summary = []
  const selected = starts.filter((r) => natural(r) || low(r))
  for (const style of Object.keys(styles)) {
    const cases = (runs[style] = selected.map((r) => simulate(r, style)))
    for (const group of ['natural', 'low'])
      for (const cohort of ['primary', 'holdout']) {
        const rows = cases.filter((r) => r[group] && (r.i < 64) === (cohort === 'primary'))
        if (!rows.length) continue
        const avg = (fn) => round(sum(rows.map(fn)) / rows.length)
        summary.push({
          style,
          group,
          cohort,
          n: rows.length,
          cleared: rows.filter((r) => r.clear).length,
          bothUp: rows.filter((r) => r.end.every(Boolean)).length,
          meanTime: avg((r) => r.time),
          meanDamage: avg((r) => r.losses),
          meanTeamHP: avg((r) => sum(r.end)),
          meanSharedHits: avg((r) => r.bothHit),
        })
      }
  }
  return {
    styles,
    summary,
    runs,
    notes:
      'Natural includes only actual Firestorm tickets. Low includes crews with at most 10 HP combined, with other jobs restaged as Firestorm. Groups may overlap.',
  }
}
