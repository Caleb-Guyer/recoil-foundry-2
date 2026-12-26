// Standalone 60 Hz Twins encounters. No browser, save access or retries.
// node tests/twins-bench.mjs --workers 4 --out results.json
// --source ../../work/release74-src loads an archived game relative to tests/.
// --suite saved | stack | both. --tier 0..3 selects a single difficulty.
// --sets N rotates partners through N groups of 24 fresh seeds.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

const option = value => ({ type: 'string', default: value })
const { values: o } = parseArgs({ args: workerData?.args, options: {
  suite: option('both'), workers: option('4'), source: option('..'),
  sets: option('1'),
  out: { type: 'string' }, tier: { type: 'string' },
} })
const load = file => import(new URL(o.source + '/' + file, import.meta.url))
const { choose, stage, start } = await load('run.js')
const { blank, fresh, home } = await load('catalog.js')
const { gunPaths } = await load('gun-paths.js')
const { loadCargo } = await load('freight.js')
const { mutationIds } = await load('mutations.js')
const { difficulties } = await load('difficulty.js')
const { step } = await load('sim.js')
const { pilotOrder, rivalCue } = await load('show-view.js')
const { control } = await load('tests/campaign.mjs')
const { react } = await load('tests/human.mjs')
const cap = 110 * 60
const paths = Object.values(gunPaths).flat()
const tickets = ['midboss-starts.json', 'midboss-extra.json']
  .flatMap(file => JSON.parse(readFileSync(new URL(file, import.meta.url))).fights)
  .filter(({ draft, choice }) => draft.choices[choice].job === 'twins')

function setup({ suite, index, tier, crew }) {
  if (suite === 'saved') {
    // These campaign drafts predate evolutions. Give each seat one fixed
    // evolution and keep its actual HP, chosen card, upgrades and core.
    const { draft: g, choice } = structuredClone(tickets[index])
    g.difficulty = tier
    g.challenge = tier === 3
    for (const p of g.players) p.evolution = gunPaths[p.gun][(g.seed + p.id) % 3].id
    choose(g, choice)
    return g
  }
  // Same power budget as the evolution pair test, with fresh seeds and a
  // permutation that puts each path in each co-op seat once per set.
  const seed = 100000 + ((296542 + (index + 100) * 104729) % 900000)
  const set = Math.floor(index / paths.length)
  const kit = [paths[index % paths.length], paths[(index * 5 + 7 + set) % paths.length]].slice(0, crew)
  const g = start(seed, kit.map(p => p.gun), fresh(), false, false,
    { difficulty: tier, cores: ['cr_pack', 'cr_saber'] })
  for (const p of g.players) {
    p.evolution = kit[p.id].id
    p.genes = Object.fromEntries(mutationIds.map(id => [id, 2]))
  }
  for (const branch of gunPaths[kit[0].gun])
    for (let n = 0; n < 3; n++) loadCargo(g, branch.cargo)
  Object.assign(g.m, { split: 1, echo: 1, clock: 1, pierce: 1, big: 1, burst: 1 })
  g.level = 17
  stage(g, { job: 'twins', scene: home.twins, mod: 'normal' })
  return g
}

// Similar cadence to first-trip.mjs. Sample the current attack every 14–23
// frames. Otherwise run across the arena, use auto aim and jump periodically.
function rookie(g, p, f, m) {
  if (!p.hp) return blank()
  if (f % m.poll)
    return { ...m.u, jump: false, drop: false, special: false, kick: false }
  const call = g.show && pilotOrder(g.show, p, rivalCue(g))
  const u = blank()
  if (call && call !== 'MISSED') {
    u.move = call === 'GO RIGHT' ? 1 : call === 'GO LEFT' ? -1 : 0
    u.jump = call === 'JUMP'
    u.drop = call === 'DROP'
    u.kick = call === 'KICK'
    u.fire = call === 'FIRE' || call === 'TAP FIRE'
  } else {
    if (p.x < 80) m.dir = 1
    if (p.x > 432) m.dir = -1
    u.move = m.dir
    u.fire = true
    u.special = f > 130 && !p.usedCore
    u.jump = p.ground && f >= m.next
    if (u.jump) m.next = f + 70 + 15 * p.id
  }
  for (const key of ['jump', 'drop', 'kick', 'special']) if (m.u[key]) u[key] = false
  if (u.jump) m.hold = f + 30
  u.hold = f < m.hold
  m.u = u
  return u
}

function play(spec) {
  const g = setup(spec)
  assert.deepEqual([g.job, g.mode, g.players.length, g.difficulty],
    ['twins', 'play', spec.crew, spec.tier])
  const pilots = spec.seats.split('/')
  assert.equal(pilots.length, spec.crew)
  const memory = g.players.map(p => ({ u: blank(), dir: 1, next: 80 + 23 * p.id,
    poll: 14 + ((spec.index * 7 + p.id * 3) % 10), hold: 0 }))
  const health = () => g.players.map(p => p.hp)
  const startHP = health()
  let hp = startHP, frames = 0, downs = 0
  while (g.mode === 'play' && frames < cap) {
    const buttons = g.players.map(p => {
      const mode = pilots[p.id]
      if (mode === 'rookie') return rookie(g, p, frames, memory[p.id])
      // Speed up only the cue reader. Simulation time never changes.
      return react(g, p, frames, control(g, p, 'tech', frames), mode === 'fast' ? 0.55 : 1)
    })
    step(g, buttons)
    g.sounds.length = 0
    for (const p of g.players) if (hp[p.id] && !p.hp) downs++
    hp = health()
    frames++
  }
  const outcome = { draft: 'win', dead: 'dead', play: 'timeout' }[g.mode]
  assert.ok(outcome && Number.isFinite(g.damageTaken))
  return { ...spec, seed: g.seed, route: g.totalLegs, level: g.level,
    paths: g.players.map(p => p.evolution), outcome, frames, startHP, endHP: hp,
    harm: g.damageTaken, downs }
}

function trials() {
  const jobs = []
  function add(suite, index, tier, crew) {
    const modes = suite === 'saved' ? ['rookie', 'standard', 'fast'] : ['standard', 'fast']
    const seats = modes.map(name => Array(crew).fill(name).join('/'))
    if (crew === 2 && suite === 'saved') seats.push('rookie/fast', 'fast/rookie')
    for (const pair of seats) jobs.push({ suite, index, tier, crew, seats: pair })
  }
  for (const tier of difficulties.keys()) {
    if (o.tier != null && +o.tier !== tier) continue
    if (o.suite !== 'stack')
      tickets.forEach(({ draft }, i) => add('saved', i, tier, draft.players.length))
    if (o.suite !== 'saved' && tier >= 2)
      for (let i = 0; i < paths.length * +o.sets; i++)
        for (const crew of [1, 2]) add('stack', i, tier, crew)
  }
  return jobs
}

function report(rows) {
  console.log('Suite Tier     Pilots              Won  Dead Timeout  Harm Downs')
  for (const batch of Object.values(Object.groupBy(rows, r => [r.suite, r.tier, r.seats]))) {
    const { suite, tier, seats } = batch[0]
    const count = outcome => batch.filter(r => r.outcome === outcome).length
    const mean = k => (batch.reduce((n, r) => n + r[k], 0) / batch.length).toFixed(2)
    console.log(suite, difficulties[tier].name.padEnd(8), seats.padEnd(17),
      (count('win') + '/' + batch.length).padStart(5), String(count('dead')).padStart(4),
      String(count('timeout')).padStart(7), mean('harm').padStart(5), mean('downs'))
  }
}

if (isMainThread) {
  assert.ok(Number.isSafeInteger(+o.workers) && +o.workers > 0)
  assert.ok(Number.isSafeInteger(+o.sets) && +o.sets > 0)
  assert.ok(['both', 'saved', 'stack'].includes(o.suite))
  const jobs = trials(), rows = []
  assert.ok(jobs.length, 'No fights selected')
  let next = 0
  await Promise.all(Array.from({ length: Math.min(+o.workers, jobs.length) }, () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url),
        { workerData: { args: process.argv.slice(2) } })
      const dispatch = () => worker.postMessage(jobs[next++])
      worker.on('message', row => { rows.push(row); dispatch() })
      worker.on('error', reject)
      worker.on('exit', code => code ? reject(Error('Worker exited ' + code)) : resolve())
      dispatch()
    })))
  assert.equal(rows.length, jobs.length)
  rows.sort((a, b) => a.suite.localeCompare(b.suite) || a.tier - b.tier ||
    a.crew - b.crew || a.seats.localeCompare(b.seats) || a.index - b.index)
  if (o.out) writeFileSync(o.out, JSON.stringify(rows))
  report(rows)
} else {
  parentPort.on('message', spec => spec ? parentPort.postMessage(play(spec)) : parentPort.close())
}
