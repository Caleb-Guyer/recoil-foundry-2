// node tests/late-rivals.mjs [baron,twins,...] [15,24] [1347,5426,...] [--art ../old-build]
// Fork every live exchange at its first frame. No substitutions for HP,
// position, cooldowns, targets, previous mistakes or the partner's state.
// Test a specific response, not survival or whole-fight win rates.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { setImmediate } from 'node:timers/promises'
import { midbosses, blank } from '../catalog.js'
import { advance } from './first-look.mjs'
import { scenario as rival } from './reaction-rivals.mjs'
import { scenario as foundry } from './reaction-foundry.mjs'
import { run } from './full-fights.mjs'
import { finalSeeds } from './full-engines.mjs'

// For comparisons swap only the painter. Keep the simulator, approach,
// pixel detectors, reaction delay and scoring rules identical.
const { values, positionals } = parseArgs({ allowPositionals: true, options: { art: { type: 'string' } } })
const source = values.art ? pathToFileURL(resolve(values.art, 'battle.js')) : new URL('../battle.js', import.meta.url)
const { battle } = await import(source)
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const canvas = createCanvas(512, 288), c = canvas.getContext('2d')

function outcome(s) {
  if (s.kind === 'twins' && !s.trio.won && !s.trio.touched &&
      s.age - s.trio.start >= s.trio.wind + s.trio.run) return 'clear'
  if (s.trio) return s.trio.won ? 'hit' : s.trio.fired ? 'miss' : null
  if (s.tide) return s.tide.drain != null ? 'hit' : null
  if (s.hive) return s.hive.broken === s.hive.nests.length ? 'hit' : s.hive.launched ? 'miss' : null
  if (s.sky) {
    if (s.sky.tracks.some(q => q.hit || q.out)) return 'miss'
    if (s.sky.tracks.every(q => q.caught)) return 'hit'
  }
  if (s.bore) {
    // Even after missing the wall, stay for the moving cab. Dodging
    // the strike is a different result from earning the wall break.
    if (s.bore.hits) return 'miss'
    if (s.bore.stopped) return s.bore.crash ? 'hit' : 'clear'
  }
}

function attempt(g, job, seats, delay) {
  const scenario = ['queen', 'oracle', 'digger'].includes(job) ? foundry : rival
  const test = scenario(job, seats)
  const index = g.show.index, turn = g.show.trio?.turn
  const queue = []
  let t = 0, action = null, status
  for (; t < 420 && g.mode === 'play' && !g.finish; t++) {
    const s = g.show
    if (!s || s.index !== index || s.trio?.turn !== turn) break
    status = outcome(s)
    if (status) break
    if (t % 3 === 0 && !test.done) {
      battle(c, { g, opts: {}, pilotPads: [] })
      const frame = canvas.data()
      const a = new Uint32Array(frame.buffer, frame.byteOffset, 512 * 288)
      // A downed seat has no mobile pilot. Keep the original controller
      // number when P2 is the only rider left on the screen.
      const crew = job === 'kraken' ? g.players.filter(p => p.hp) : g.players
      const pilots = crew.map(p => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y + 10) }))
      for (const event of test.see(a, pilots, t) ?? [])
        queue.push({ ...event, seen: t, start: t + delay + (event.offset ?? 0) })
    }
    advance(g, t, (_, id) => {
      const u = { ...blank(), ...test.base?.(t, id) }
      for (const event of queue) if (event.id === id && t >= event.start && t < event.start + (event.frames ?? 1)) {
        action ??= t
        Object.assign(u, event.input)
      }
      return u
    })
  }
  return { delay, seen: queue[0]?.seen ?? null, action, inputs: [...new Set(queue.map(e => e.name))],
    result: !queue.length ? 'unseen' : action === null ? 'late' : status ?? 'miss' }
}

const jobs = positionals[0]?.split(',') || midbosses
const delays = positionals[1]?.split(',').map(Number) || [15, 24]
const seeds = positionals[2]?.split(',').map(Number) || finalSeeds
if (!delays.every(n => Number.isInteger(n) && n > 0)) throw Error('Expected positive whole tick delays')
if (!jobs.every(job => midbosses.includes(job))) throw Error('Expected a midboss name')
for (const job of jobs) for (const seats of [1, 2]) for (const seed of seeds) {
  const seen = new Set()
  run(job, seats, seed, { observe(g, tick, state, phase) {
    const s = g.show
    if (!s?.act || s.trio?.spike || g.finish) return
    const index = s.index, turn = s.trio?.turn ?? 0
    const key = index + '-' + turn
    if (seen.has(key)) return
    seen.add(key)
    for (const delay of delays) {
      const row = attempt(structuredClone(g), job, seats, delay)
      console.log(JSON.stringify({ job, seats, seed, tick, phase, index, turn, ...row }))
    }
  } })
  await setImmediate()
}
