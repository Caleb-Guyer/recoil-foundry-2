// Optional saturated co-op check. No desktop input, browser or save data.
// node tests/path-stress.mjs
import assert from 'node:assert/strict'
import { startReplay } from './tour-kit.js'
import { addFoe } from '../run.js'
import { blank } from '../catalog.js'
import { gunPaths, pathHooks } from '../gun-paths.js'
import { api, step } from '../sim.js'

const echo = { echo: true, clock: true, split: true, mirror: true }
const full = { ...echo, flak: true, smart: true, burst: true, return: true,
  pierce: true, charge: true, bounce: true, impact: true }
const fresh = new Set()
const pathRound = api.pathRound
let ticks = 0, peak = 0, fired = 0
api.pathRound = (...args) => {
  const b = pathRound(...args)
  assert.ok(b, 'Evolution spent a release without spawning its projectile')
  fresh.add(b)
  return b
}

function check(gun, path, mods, seed) {
  const g = startReplay(seed, [gun, gun], {}, true)
  Object.assign(g.m, mods)
  Object.assign(g, { foes: [], enemy: [], shots: [], cam: 0, left: 8, right: 504,
    arena: true, ceiling: 25, lift: 0 })
  for (const p of g.players)
    Object.assign(p, { x: 75 + p.id * 200, y: 190, evolution: path.id, inv: 100 })
  for (let i = 0; i < 6; i++) {
    const e = addFoe(g, 'wasp', 95 + 70 * i, 116 + 12 * i)
    Object.assign(e, { hp: 1e8, max: 1e8, warn: 0 })
  }
  pathHooks.stage(g)
  for (let i = 0; i < 1200; i++) {
    const inputs = g.players.map((p, j) => ({
      ...blank(), fire: (i + j * 33) % 130 < 103, jump: (i + j * 9) % 87 === 0,
      hold: true, move: (i + j * 21) % 104 < 52 ? 1 : -1,
      down: i % 109 < 11, kick: (i + j * 9) % 112 === 65,
    }))
    fresh.clear()
    step(g, inputs)
    g.sounds.length = 0
    assert.equal(g.mode, 'play')
    assert.ok(g.shots.length <= 300)
    for (const b of fresh) {
      assert.ok(b.t || b.remove || g.shots.includes(b),
        path.name + ' lost a fresh projectile before its first step at tick ' + i)
    }
    fired += fresh.size
    ticks++
    peak = Math.max(peak, g.shots.length)
  }
}
try {
  for (const mods of [{}, echo, full])
    for (const [gun, paths] of Object.entries(gunPaths))
      for (const path of paths)
        for (const seed of [3717316, 727]) check(gun, path, mods, seed)
} finally {
  api.pathRound = pathRound
}
assert.ok(fired > 0)
console.log({ ticks, fired, peak })
