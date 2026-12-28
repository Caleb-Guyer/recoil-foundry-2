// Play through the real menus and simulation, with no browser or desktop inputs.
// Each worker owns an isolated in-memory career and reads the same seed schedule.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createLegPilot } from './leg-pilot.mjs'

const { values: args } = parseArgs({ options: {
  first: { type: 'boolean', default: false },
  n: { type: 'string', default: '12' },
  offset: { type: 'string', default: '0' },
  workers: { type: 'string', default: '4' },
  tiers: { type: 'string', default: '0123' },
  pilot: { type: 'string', default: 'human' },
  source: { type: 'string', default: '..' },
  out: { type: 'string' },
} })
const routes = args.first ? [24] : [10, 24]
const load = (file) => import(new URL(args.source + '/' + file + '.js', import.meta.url))
const { act, model, choices, tick, canRetryBoss } = await load('session')
const { bosses, midbosses, fresh } = await load('catalog')
const { extraCost } = await load('signals')
const { difficulties } = await load('difficulty')
const { pace } = await load('pursuit')
const options = { teamwork: true, 'read-tells': true, counter: true, adapt: true,
  react: true, split: true, pilot: args.pilot, limit: 120, offsetFrames: 0 }
const play = createLegPilot(options)
const store = new Map()
const sum = (rows, fn) => rows.reduce((n, v) => n + fn(v), 0)
const mean = (rows, fn) => +(sum(rows, fn) / (rows.length || 1)).toFixed(2)
const kits = [[0,1], [1,0], [2,7], [7,2], [4,0], [3,1], [0,2], [2,1]]
function ride({ i, crew, legs, tier }) {
  const seed = 100000 + (296542 + i * 104729) % 900000
  store.clear()
  // Same veteran profile in each tier. The only controlled variables at
  // departure are route, party size, difficulty and the indexed loadout.
  const profile = { ...fresh(), difficultyClears: 3, wins: 3, runs: 20, xp: 600,
    kills: 600, bosses: 15, kicks: 160, air: 72, chain: 10, contracts: 9 }
  if (!args.first) store.set('rf2.express.1', JSON.stringify({ prof: profile }))
  const a = model()
  a.opts.fullStops = true
  function pick(index, key = 'Enter') {
    assert.notEqual(a.screen, 'play')
    for (let k = 0; k < 20; k++) tick(a)
    act(a, key, index)
  }
  pick(crew - 1)
  assert.equal(a.screen, 'difficulty')
  const random = Math.random
  try {
    Math.random = () => (seed - 100000 + 0.125) / 900000
    pick(tier)
  } finally {
    Math.random = random
  }
  if (args.first) {
    assert.ok(a.g.firstStops)
    assert.equal(a.g.job, 'locks')
  } else {
    if (legs === 10) act(a, 'KeyQ')
    for (const gun of kits[i % kits.length].slice(0, crew)) pick(gun)
    for (let k = 0; k < crew; k++) pick((Math.floor(i / 2) + k) % 3)
  }
  assert.equal(a.screen, 'play')
  assert.equal(a.g.seed, seed)
  assert.equal(a.g.difficulty, tier)
  assert.equal(a.g.totalLegs, legs)
  assert.equal(a.g.players.length, crew)
  const row = { seed, crew, legs, tier, pilot: args.pilot, kit: a.g.players.map(p => p.gun + '/' + p.core),
    starter: a.g.starter, attempts: [] }
  let retry = 0
  while (a.screen === 'play') {
    const g = a.g
    assert.ok(g.level <= legs && row.attempts.length < 3 * legs)
    // A retry gets a different jump cadence and reaction offset. The build,
    // saved RNG, clock, boss and number of available retries are game-owned.
    options.offsetFrames = retry * 37
    const danger = pace(g)
    const result = play({ bosses, step(_, commands) {
      // A sustained burst can pin the pilot above a marked safe. Release
      // fire to fall back into kick range, using only ordinary inputs.
      if (g.job === 'vault' && g.clock > 35 && g.gates.find(q => !q.open)?.target?.mark)
        for (const command of commands) command.fire = false
      // If recoil has kept a pilot outside a distant coil's range, stop
      // firing on the way in and aim directly once back on the screen.
      if (g.job === 'power' && g.clock > 90) {
        const coil = g.gates.find(gate => !gate.open)?.target
        if (coil) commands.forEach((u, i) => {
          const p = g.players[i]
          u.angle = Math.atan2(coil.y - p.y, coil.x - p.x)
          u.fire = p.x > coil.x - 230 && p.y > 45
          u.kick = u.down = false
          u.move = p.x > coil.x - 55 ? -1 : 1
        })
      }
      tick(a, commands)
      g.sounds.length = 0
      a.sounds.length = 0
    } }, g)
    const { level, job, startHP, endHP, max, harm, time, outcome, deathPhase, downs } = result
    const kind = midbosses.includes(job) ? 'rival' : level === legs ? 'final' : 'regular'
    row.attempts.push({ level, job, kind, retry, danger, startHP, endHP, max, harm, time, downs, outcome, deathPhase })
    if (outcome === 'dead' && canRetryBoss(a) && retry < 2) {
      pick(choices(a).indexOf('Retry boss'))
      assert.equal(a.screen, 'play')
      assert.equal(a.g.level, level)
      retry++
      continue
    }
    if (outcome !== 'draft') break
    retry = 0
    while (a.screen === 'splice' || a.screen === 'heirloom') pick(0)
    while (a.screen === 'evolve') pick((seed + g.players.findIndex(p => !p.evolution)) % 3)
    if (a.screen === 'signal') pick(choices(a).length - 1)
    if (a.screen === 'prize') pick((seed + g.level) % 2)
    assert.equal(a.screen, 'draft')
    const target = seed % 3
    if (g.scrap >= extraCost(g)) pick((target + 1) % 3, 'KeyX')
    pick(target)
    assert.equal(a.screen, 'play')
  }
  const last = row.attempts.at(-1)
  row.outcome = last.outcome === 'play' ? 'timeout' : last.outcome
  row.level = last.level
  row.loss = row.outcome === 'dead' ? last.kind : null
  if (row.outcome === 'win') assert.equal(last.level, legs)
  const unlocked = args.first ? Number(row.outcome === 'win') : tier === 3 && row.outcome === 'win' ? 4 : 3
  assert.equal(model().prof.difficultyClears, unlocked)
  return row
}

if (!isMainThread) {
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  for (const spec of workerData) parentPort.postMessage(ride(spec))
} else {
  const tasks = []
  const tiers = args.first ? [0] : Array.from(args.tiers, Number)
  assert.ok(tiers.length && tiers.every(t => difficulties[t]))
  assert.ok(['human', 'learn', 'chime', 'adept', 'runner'].includes(args.pilot))
  for (const x of [args.offset, args.n, args.workers]) assert.ok(Number.isInteger(+x) && +x >= 0)
  assert.ok(+args.n && +args.workers)
  for (let i = +args.offset; i < +args.offset + +args.n; i++)
    for (const tier of tiers) for (const crew of [1, 2]) for (const legs of routes)
      tasks.push({ i, crew, legs, tier })
  const rows = []
  const count = Math.min(+args.workers, tasks.length)
  // Rotate the assignments so each worker sees short trips and long ones.
  const batches = Array.from({ length: count }, () => [])
  tasks.forEach((t, i) => batches[(i + Math.floor(i / count)) % count].push(t))
  await Promise.all(batches.map(batch => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: batch, argv: process.argv.slice(2) })
    worker.on('message', row => rows.push(row))
    worker.once('error', reject)
    worker.once('exit', code => code ? reject(new Error('Worker ' + code)) : resolve())
  })))
  assert.equal(rows.length, tasks.length)
  assert.ok(rows.every(row => row.pilot === args.pilot))
  rows.sort((a,b) => a.seed - b.seed || a.legs - b.legs || a.crew - b.crew || a.tier - b.tier)
  console.log('route crew difficulty starts won regularLoss rivalLoss finalLoss timeouts meanCleared retries')
  for (const legs of routes) for (const crew of [1,2]) for (const t of tiers) {
    const group = rows.filter(r => r.legs === legs && r.crew === crew && r.tier === t)
    const n = fn => group.filter(fn).length
    console.log(legs, crew, difficulties[t].name, group.length, n(r => r.outcome === 'win'),
      ...['regular','rival','final'].map(k => n(r => r.loss === k)), n(r => r.outcome === 'timeout'),
      mean(group, r => r.level - Number(r.outcome !== 'win')), sum(group, r => r.attempts.length - r.level))
  }
  if (args.out) writeFileSync(args.out, JSON.stringify(rows))
}
