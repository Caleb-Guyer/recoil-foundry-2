// node tests/visual-reactions.mjs [--jobs twins,mint] [--seeds 612694] [--delays 15,24]
// Use --source <other checkout> to test exactly the same eyes and inputs against another build.
// A scripted read of one signature per boss. This does not measure human comprehension.
import { parseArgs } from 'node:util'
import { setImmediate } from 'node:timers/promises'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { values } = parseArgs({ options: {
  ...Object.fromEntries(['jobs', 'seats', 'seeds', 'delays', 'source', 'capture'].map(k => [k, { type: 'string' }])),
  debug: { type: 'boolean' },
  mixed: { type: 'boolean' },
  withhold: { type: 'boolean' },
} })
const root = values.source ? pathToFileURL(resolve(values.source) + '/') : new URL('../', import.meta.url)
const load = file => import(new URL(file, root))
const { setup, order, advance } = await load('tests/first-look.mjs')
const { playfield } = await load('view.js')
const { blank } = await load('catalog.js')
const { api } = await load('sim.js')
const { openSpecial } = await load('guardian-specials.js')
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const img = createCanvas(512, 288), c = img.getContext('2d')
if (values.capture) mkdirSync(values.capture, { recursive: true })

function run(job, seats, seed, delay, scenario) {
  const g = setup(job, seats, true, seed)
  const test = scenario(job, seats, { api, openSpecial })
  test.prepare?.(g)
  const queue = []
  let action = null, t = 0
  function finish(status) {
    if (!values.withhold && action === null) status = queue.length ? 'early' : 'unseen'
    const row = { job, seats, seed, delay, first: queue[0]?.seen ?? null, action, events: queue.length, at: t, status }
    if (values.debug) row.queue = queue
    console.log(JSON.stringify(row))
  }
  function capture(label) {
    if (!values.capture) return
    const name = [job, seats, seed, delay, t, label].join('-')
    writeFileSync(join(values.capture, name + '.png'), img.toBuffer('image/png'))
  }
  for (; t < test.limit; t++) {
    advance(g, t, (_, id) => {
      const controls = { ...blank(), ...test.base?.(t, id) }
      for (const e of queue) if (e.id === id && e.start <= t && t < e.start + e.frames) {
        action ??= t
        Object.assign(controls, e.input)
      }
      return controls
    })
    const status = test.outcome(g, t)
    const sample = !values.withhold && !status && !test.done && t % 3 === 0
    if (sample || (values.capture && (action === t || status))) playfield(c, g)
    if (action === t) capture('input')
    if (status || g.mode !== 'play') {
      if (status) capture(status)
      return finish(status ?? 'miss')
    }
    if (sample) {
      // The playfield is opaque. Read the native canvas buffer directly,
      // without allocating and converting another half megabyte per sample.
      const frame = img.data()
      const pixels = new Uint32Array(frame.buffer, frame.byteOffset, 512 * 288)
      const pilots = g.players.map((p, id) => ({ id, x: Math.round(p.x), y: Math.round(p.y + 10) }))
      const riders = job === 'kraken' ? pilots.filter(p => g.players[p.id].hp) : pilots
      const events = test.see(pixels, riders, t) ?? []
      if (events.length) capture('seen')
      for (const { id, name, input, frames = 1, offset = 0 } of events) {
        if (!pilots[id] || !Number.isInteger(offset) || offset < 0 || !(frames > 0)) throw Error('Invalid reaction')
        queue.push({ id, name, input, frames, seen: t, start: t + (Array.isArray(delay) ? delay[id] : delay) + offset })
      }
    }
  }
  finish('timeout')
}

const groups = {
  rivals: ['baron', 'twins', 'marshal', 'kraken'],
  foundry: ['queen', 'oracle', 'digger'],
  engines: ['boss', 'ghost'],
  loop: ['kestrel', 'kiln', 'conductor'],
  guardians: ['loom', 'bells', 'mint'],
}
for (const job of values.jobs?.split(',') ?? order) {
  const group = Object.keys(groups).find(key => groups[key].includes(job))
  if (!group) throw Error('Unknown job ' + job)
  const { scenario } = await import('./reaction-' + group + '.mjs')
  for (const seats of values.seats?.split(',').map(Number) ?? [1, 2]) {
    const delays = values.delays?.split(',').map(Number) ?? [15, 18, 21, 24]
    if (values.mixed && seats === 2) delays.push([15, 24], [24, 15])
    if (!delays.every(d => (Array.isArray(d) ? d : [d]).every(n => Number.isInteger(n) && n > 0)))
      throw Error('Use positive whole frame delays')
    for (const seed of values.seeds?.split(',').map(Number) ?? [612694, 314159, 731252, 11, 44, 848817])
      for (const delay of values.withhold ? [null] : delays) {
        run(job, seats, seed, delay, scenario)
        // Let the native canvas release completed frames between trials.
        await setImmediate()
      }
  }
}
