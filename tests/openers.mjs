// Same-seed A/B test. The previous leg supplies only the observation history.
// The following fight runs with real physics, neutral controls and the same gear.
import assert from 'node:assert/strict'
import { fresh, blank, home, midbosses } from '../catalog.js'
import { start, stage } from '../run.js'
import { observeRun } from '../instinct.js'
import { step } from '../sim.js'

function trial(job, seed, crew, style) {
  const g = start(seed, Array(crew).fill('rivet'), fresh(), false, false)
  g.level = 17
  const inputs = g.players.map(() => blank())
  for (let frame = 0; frame < 108; frame++) {
    for (const p of g.players) {
      const run = style === 'run'
      p.vx = run ? 150 : 0
      p.x = run ? 48 + frame * 2.5 + 28 * p.id : 92 + p.id * (style === 'split' ? 290 : 30)
      p.y = style === 'air' ? 85 : 234
    }
    observeRun(g)
  }
  stage(g, { scene: home[job], job, mod: 'normal' })
  const pose = ({ x, y, vx, vy, hp }) => [x, y, vx, vy, hp]
  const opening = [g.rng, ...g.players.map(pose), ...g.foes.map(pose)]
  const trace = []
  for (let n = 0; n < 180; n++) {
    step(g, inputs)
    if (n % 4 === 0)
      trace.push([
        g.foes
          .filter((e) => e.boss)
          .map((e) => [e.x, e.y, e.coin?.x, e.coin?.y, e.hives?.map((h) => [h.x, h.y])]),
        g.enemy.map((b) => [b.x, b.y, b.vx, b.vy]),
        g.fx.filter((f) => f.type === 'warn').map((f) => [f.x, f.y, f.x2, f.y2]),
      ])
  }
  return { opening, motion: JSON.stringify(trace) }
}
for (const crew of [1, 2]) {
  let varied = 0
  const styles = crew === 1 ? ['air', 'run'] : ['air', 'run', 'split']
  for (const job of midbosses) {
    let changed = 0
    for (let i = 0; i < 32; i++) {
      const run = (style) => trial(job, 1347 + (220 + i) * 4079, crew, style)
      const base = run('deck')
      assert.deepEqual(run('deck'), base)
      const tests = styles.map(run)
      for (const sample of tests) assert.deepEqual(sample.opening, base.opening)
      if (tests.some((sample) => sample.motion !== base.motion)) changed++
    }
    assert.ok(changed > 0, job)
    varied += changed
    console.log(crew, job, changed + '/32')
  }
  console.log(crew, 'changed', varied, 'of', 32 * midbosses.length)
}
