// node tests/path-campaign.mjs --n 24 --workers 4 --out campaigns.json
// --trained adds weapon-specific inputs to P1 only. The control always
// uses the ordinary pilot. --source is a game directory relative to tests/.
// --rotate varies P2 by seed and P1's gun, never by P1's chosen evolution.
// One attempt per job, no boss retries. No browser or real saves involved.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { createLegPilot } from './leg-pilot.mjs'

const option = value => ({ type: 'string', default: value })
const { values: args } = parseArgs({ options: {
  n: option('4'), offset: option('0'), workers: option('3'), tier: option('1'), legs: option('10'),
  source: option('..'), out: { type: 'string' }, trained: { type: 'boolean', default: false },
  rotate: { type: 'boolean', default: false },
} })
const load = name => import(new URL(args.source + '/' + name + '.js', import.meta.url))
const { act, model, tick, choices, gunList } = await load('session')
const { gunPaths, nextSmith } = await load('gun-paths')
const { bosses, midbosses, fresh } = await load('catalog')
const { extraCost } = await load('signals')
const store = new Map()
const limit = 110
const play = createLegPilot({ teamwork: true, 'read-tells': true, counter: true, adapt: true,
  react: true, split: true, pilot: 'human', limit })

function pick(a, index, key = 'Enter') {
  assert.notEqual(a.screen, 'play')
  assert.ok(index >= 0 && index < choices(a).length, a.screen + ' selection ' + index)
  for (let i = 0; i < 20; i++) tick(a)
  act(a, key, index)
}

function launch({ i, seed, gun, crew, tier, legs, partner }) {
  store.clear()
  const prof = { ...fresh(), difficultyClears: 3, wins: 3, runs: 20, xp: 600,
    kills: 600, bosses: 15, kicks: 160, air: 72, chain: 10, contracts: 9 }
  store.set('rf2.express.1', JSON.stringify({ prof }))
  const a = model()
  a.opts.fullStops = true
  pick(a, crew - 1)
  assert.equal(a.screen, 'difficulty')
  const original = Math.random
  try {
    Math.random = () => (seed - 100000 + 0.125) / 900000
    pick(a, tier)
  } finally {
    Math.random = original
  }
  if (legs === 10) act(a, 'KeyQ')
  pick(a, gunList.indexOf(gun))
  if (crew === 2) pick(a, gunList.indexOf(partner.gun))
  pick(a, i % 3)
  if (crew === 2) pick(a, 2)
  assert.equal(a.screen, 'play')
  const g = a.g
  assert.deepEqual([g.seed, g.difficulty, g.totalLegs, g.players.length, g.players[0].gun],
    [seed, tier, legs, crew, gun])
  return a
}

function depart(a, slot, partner) {
  const g = a.g
  assert.equal(g.mode, 'draft')
  while (a.screen === 'splice' || a.screen === 'heirloom') pick(a, 0)
  for (let i = 0; i < g.players.length && a.screen === 'evolve'; i++) {
    const p = nextSmith(g)
    pick(a, p.id === 1 ? partner.slot : Math.max(0, slot))
  }
  if (a.screen === 'signal') pick(a, choices(a).length - 1)
  if (a.screen === 'prize') pick(a, (g.seed + g.level) % 2)
  assert.equal(a.screen, 'draft')
  const target = g.seed % 3
  if (g.scrap >= extraCost(g)) pick(a, (target + 1) % 3, 'KeyX')
  pick(a, target)
  assert.equal(a.screen, 'play')
  // There is no skip button. The control takes the same menu steps but
  // discards P1's evolution before any gameplay input on every departure.
  if (slot === -1) {
    delete g.players[0].evolution
    delete g.players[0].pathState
  }
}

// Optional sensitivity test. Act on visible charges, turn points and a
// simple cadence. Do not aim at enemies or alter mandatory counter inputs.
function useWeapon(g, p, u) {
  if (!p.hp || !u.fire || u.down || u.angle != null || u.kick || g.brake ||
      g.show?.act || g.finale?.phase === 3 || g.job === 'vault' || g.job === 'power') return
  const s = p.pathState
  switch (p.evolution) {
    case 'quickdraw': u.fire = s.marks?.length >= 2 || g.clock % 0.7 > 0.6; break
    case 'stormloom': u.fire = !s.pins?.length || g.clock % 0.9 < 0.8; break
    case 'tetherwheel': u.fire = !s.arm || g.clock - s.arm.start < 0.55; break
    case 'chainbreaker': u.fire = !s.pin || g.clock - s.pin.start < 0.46; break
    case 'hotstreak': u.fire = !(s.spin >= 4); break
    case 'sunskip': if (p.ground && !u.jump) u.down = true; break
    case 'ripcord': if (s.pins?.length && g.arena && g.clock % 1 < 0.08) u.move = -p.face; break
    case 'relay': case 'scissorlift': case 'skyforge': case 'railrain':
    case 'airraid': case 'bankheist': case 'aftershock':
      if (p.ground && g.clock % 1.35 < 0.08 && !g.show && !g.finale) u.jump = true
      break
    case 'swarmhalo': case 'stampede': case 'hitchhiker': case 'demolition':
      if (p.springs > 1 && !p.dashCD && !p.kickHeld &&
          (s.count >= 4 || s.wind >= 3 || s.pack?.length || s.sites?.length >= 2)) u.kick = true
      break
  }
}

function leg(a) {
  const g = a.g
  const r = play({ bosses, step(_, inputs) {
    if (args.trained && g.players[0].evolution) useWeapon(g, g.players[0], inputs[0])
    // As in route-bench, drop into kicking range if recoil pins the pilot.
    if (g.job === 'vault' && g.clock > 35 && g.gates.find(q => !q.open)?.target?.mark)
      for (const command of inputs) command.fire = false
    tick(a, inputs)
    g.sounds.length = a.sounds.length = 0
  } }, g)
  const { level, job, startHP, endHP, harm, combat, downs, deathPhase } = r
  const kind = midbosses.includes(job) ? 'rival' : level === g.totalLegs ? 'final' : 'regular'
  const outcome = r.outcome === 'play' ? 'timeout' : r.outcome
  assert.ok(['draft', 'win', 'dead', 'timeout'].includes(outcome))
  return { level, job, kind, outcome, startHP, endHP, harm, combat, downs, deathPhase,
    parts: Object.keys(g.m).sort(), kills: g.players[0].kills }
}

function campaign(spec) {
  const { gun, crew, legs } = spec
  const opening = launch(spec)
  const first = []
  for (let i = 1; i <= 3; i++) {
    const r = leg(opening)
    first.push(r)
    assert.equal(r.level, i)
    if (r.outcome !== 'draft') return { ...spec, first, runs: [] }
    if (i < 3) depart(opening, 0)
  }
  const checkpoint = [...store]
  let expected
  const runs = [null, ...gunPaths[gun]].map((path, index) => {
    store.clear()
    for (const [key, value] of checkpoint) store.set(key, value)
    const a = model()
    pick(a, choices(a).indexOf('Continue'))
    const g = a.g, attempts = []
    assert.equal(g.level, 3)
    for (let level = 4; level <= legs; level++) {
      depart(a, index - 1, spec.partner)
      assert.equal(g.level, level)
      assert.equal(g.players[0].evolution, path?.id)
      if (crew === 2) assert.equal(g.players[1].evolution, spec.partner.id)
      if (level === 4) {
        const initial = [g.rng, g.job, g.scene, g.m, g.cargo, g.scrap,
          g.players.map(p => [p.x, p.y, p.hp, p.gun, p.core, p.genes])]
        expected ??= structuredClone(initial)
        assert.deepEqual(initial, expected)
      }
      const r = leg(a)
      attempts.push(r)
      if (r.outcome !== 'draft') break
    }
    const last = attempts.at(-1)
    assert.notEqual(last.outcome, 'draft')
    if (last.outcome === 'win') assert.equal(last.level, legs)
    return { path: path?.id ?? 'base', attempts, outcome: last.outcome,
      cleared: last.level - Number(last.outcome !== 'win') }
  })
  return { ...spec, first, runs }
}

function summarize(rows) {
  const full = rows.filter(r => r.runs.length)
  const all = full.flatMap(r => r.runs)
  const early = rows.filter(r => !r.runs.length).map(r => r.first.at(-1))
  const losses = runs => runs.filter(r => r.outcome === 'dead').length + ' deaths, ' +
    runs.filter(r => r.outcome === 'timeout').length + ' timeouts'
  console.log(rows.length + ' starts, ' + losses(early) + ' before the pick.')
  console.log(all.length + ' branches, ' + losses(all) + '. No retries. Limit ' + limit + 's.')
  // Later offers and draws may diverge. Compare only matching jobs on
  // the same leg and seed where all four branches finished successfully.
  console.log('Times are mean combat seconds on matched clears. Lower is faster.')
  const mean = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : '-'
  for (const crew of [1, 2]) {
    console.log(crew + 'P Gun     Path             Wins     Mean legs   Matched legs   Seconds')
    for (const gun of gunList) {
      const group = full.filter(r => r.crew === crew && r.gun === gun)
      const matched = group.flatMap(({ runs }) => runs[0].attempts.flatMap((leg, i) => {
        const batch = runs.map(r => r.attempts[i])
        return batch.every(r => r?.job === leg.job && ['draft', 'win'].includes(r.outcome))
          ? [batch] : []
      }))
      for (const [i, path] of [null, ...gunPaths[gun]].entries()) {
        const here = group.map(r => r.runs[i])
        const win = here.filter(r => r.outcome === 'win').length
        console.log('  ', gun.padEnd(7), (path?.name ?? 'Base').padEnd(16),
          (win + '/' + here.length).padEnd(8), mean(here.map(r => r.cleared)).padEnd(11),
          String(matched.length).padEnd(14), mean(matched.map(batch => batch[i].combat)))
      }
    }
  }
}

if (isMainThread) {
  const n = +args.n, offset = +args.offset, workers = +args.workers
  const tier = +args.tier, legs = +args.legs
  assert.ok([n, offset, workers].every(v => Number.isSafeInteger(v) && v >= 0))
  assert.ok(n && workers && [10, 24].includes(legs) && [0, 1, 2, 3].includes(tier))
  const tasks = []
  for (let i = offset; i < offset + n; i++) {
    const seed = 100000 + (296542 + i * 104729) % 900000
    for (const gun of gunList) for (const crew of [1, 2]) {
      const other = args.rotate ? gunList[i % gunList.length] : 'rivet'
      const slot = args.rotate ? (i + gunList.indexOf(gun)) % 3 : 2
      const partner = crew === 2 ? { gun: other, slot, id: gunPaths[other][slot].id } : null
      tasks.push({ i, seed, gun, crew, tier, legs, partner })
    }
  }
  const rows = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(workers, tasks.length) }, () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) })
      const dispatch = () => worker.postMessage(tasks[next++])
      worker.on('message', row => { rows.push(row); dispatch() })
      worker.on('error', reject)
      worker.on('exit', code => code ? reject(Error('Worker exited ' + code)) : resolve())
      dispatch()
    })))
  assert.equal(rows.length, tasks.length)
  rows.sort((a, b) => a.i - b.i || gunList.indexOf(a.gun) - gunList.indexOf(b.gun) || a.crew - b.crew)
  if (args.out) writeFileSync(args.out, JSON.stringify({ trained: args.trained, retries: 0, limit, rows }))
  summarize(rows)
} else {
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, v) => store.set(key, v) }
  parentPort.on('message', spec => spec ? parentPort.postMessage(campaign(spec)) : parentPort.close())
}
