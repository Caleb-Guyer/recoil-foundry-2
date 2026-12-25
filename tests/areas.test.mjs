import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh } from '../catalog.js'
import { step, damage, api } from '../sim.js'
import { motion, areaHooks } from '../areas.js'

function tick(g, frames = 1) {
  for (let i = 0; i < frames; i++) step(g, [])
}
function land(g, { x, y }) {
  for (const p of g.players) Object.assign(p, { x, y, vx: 0, vy: 0, ground: false, stand: null })
}
function setup(crew, job, scene) {
  const g = start(123, Array(crew).fill('rivet'), fresh(), false, false)
  stage(g, { job, scene, mod: 'normal' })
  // Isolate objectives from the ordinary enemy packs.
  g.foes = g.foes.filter((e) => e.ore || e.cage || e.nest)
  g.nextWave = 100
  for (const p of g.players) p.inv = 90
  return g
}
function finish(g) {
  assert.equal(g.done, g.total)
  if (!g.arena) land(g, { x: g.width - 18, y: 216 })
  tick(g, 65)
  assert.equal(g.mode, 'draft')
}

for (const crew of [1, 2]) {
  for (const job of ['rescue', 'rookery', 'airlift'])
    test(job + ' opens every gate with ' + crew + (crew === 1 ? ' player' : ' players'), () => {
      const g = setup(crew, job, job === 'rescue' ? 8 : job === 'rookery' ? 9 : 12)
      if (job === 'rookery') {
        tick(g, 62)
        assert.ok(g.foes.some((e) => e.kind === g.gates[0].target.hatchType))
      }
      for (const [i, gate] of g.gates.entries()) {
        const target = gate.target
        if (job === 'airlift') {
          const lift = g.tiles.find((t) => t.elevator && t.keyX === target.x)
          assert.ok(lift)
          land(g, { x: gate.x - 10, y: 232 })
          tick(g, 30)
          assert.ok(g.left < target.x && target.x < g.right)
          assert.equal(target.y, lift.y - 19)
          land(g, target)
        } else {
          land(g, { x: target.x - 44, y: 212 })
          damage(g, target, 1e6, g.players[i % crew], 'shot')
        }
        tick(g, 8)
        assert.ok(gate.open)
        assert.equal(g.done, i + 1)
        if (job === 'rescue') assert.equal(g.birds[i].owner, i % crew)
      }
      finish(g)
    })

  test(
    'quarry recovers all nine shards once with ' + crew + (crew === 1 ? ' player' : ' players'),
    () => {
      const g = setup(crew, 'quarry', 11)
      for (const ore of g.foes) damage(g, ore, 1e6, g.players[0], 'shot')
      assert.equal(g.drops.filter((d) => d.kind === 'ore').length, 9)
      tick(g, 100)
      for (const item of g.drops.filter((d) => d.kind === 'ore')) {
        land(g, item)
        tick(g)
      }
      finish(g)
    },
  )

  test(
    'convoy moves through six hoops with ' + crew + (crew === 1 ? ' player' : ' players'),
    () => {
      const g = setup(crew, 'convoy', 10)
      for (let i = 0; i < 6; i++) {
        motion(g)
        const hoops = g.drops.filter((t) => t.hoop)
        assert.equal(hoops.length, 1)
        land(g, hoops[0])
        tick(g)
        assert.equal(g.done, i + 1)
      }
      finish(g)
    },
  )

  test('pulse survives six sweeps with ' + crew + (crew === 1 ? ' player' : ' players'), () => {
    const g = setup(crew, 'pulse', 13)
    tick(g, 1090)
    finish(g)
  })
}

test('mushroom landing fires spores only on hard landings', () => {
  const g = setup(1, 'convoy', 9)
  const p = g.players[0],
    pad = g.tiles.find((t) => t.cap)
  land(g, { x: pad.x + pad.w / 2, y: pad.y - 11 })
  p.vy = 160
  tick(g)
  assert.equal(p.stand, pad)
  assert.ok(p.capCD > 0)
})

for (const scene of [10, 11])
  test((scene === 10 ? 'Star gate' : 'Gem') + ' reacts only once per round', () => {
    const g = setup(1, 'convoy', scene)
    const z = g.flora[0]
    const b = { x: z.x, y: z.y, p: g.players[0], vx: 200, vy: 0, d: 30 }
    areaHooks.travel(g, b, api)
    assert.ok(b.refracted && z.cd > 0)
    z.cd = 0
    areaHooks.travel(g, b, api)
    assert.equal(z.cd, 0)
  })
