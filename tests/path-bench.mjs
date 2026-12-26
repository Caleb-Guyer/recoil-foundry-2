// Paired weapon trials. Run from the repo with Node. No browser or save access.
// node tests/path-bench.mjs --out path-results.json --workers 4
// --suite range | fights | both | pairs | twins    --n 3    --offset 0    --source ..
// pairs runs all 24 P2 builds against every P1 choice and base gun.
// twins replays the stacked half of pairs with the same 110-second limit.
// A source directory relative to tests/ permits replaying an earlier build.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createLegPilot } from './leg-pilot.mjs'

const option = (value) => ({ type: 'string', default: value })
const { values: o } = parseArgs({ args: workerData?.args, options: {
  n: option('3'), offset: option('0'), workers: option('4'), out: { type: 'string' },
  suite: option('both'), source: option('..'),
} })
const load = file => import(new URL(o.source + '/' + file + '.js', import.meta.url))
const { start, addFoe, stage } = await load('run')
const { step } = await load('sim')
const { fresh, guns, bosses, home, blank } = await load('catalog')
const { gunPaths } = await load('gun-paths')
const { loadCargo } = await load('freight')
const { mutationIds } = await load('mutations')
const names = Object.keys(guns)
const sections = ['range', 'fights', 'pairs', 'twins']
const pairs = o.suite === 'pairs' || o.suite === 'twins'
const avg = (rows, fn) => rows.reduce((sum, row) => sum + fn(row), 0) / rows.length
const sum = (rows, fn) => rows.reduce((n, r) => n + fn(r), 0)
const round = x => +x.toFixed(2)
const paths = gun => [null, ...gunPaths[gun]]
const play = createLegPilot({ teamwork: true, 'read-tells': true, counter: true, split: true,
  pilot: 'human', adapt: true, react: true, limit: pairs ? 110 : 55 })

// Each block is replayed four times. Even a kit built around one branch is
// tested with its two siblings and its unmodified gun. A co-op range uses
// matching weapons to expose doubling effects. Real fights keep P2 fixed.
function setup(trial, path) {
  const { seed, gun, crew, job, level, kit, suite } = trial
  const range = suite === 'range'
  const partner = trial.partner ?? (gun === 'rivet' ? 'scatter' : 'rivet')
  const g = start(seed, [gun, range ? gun : partner].slice(0, crew), fresh(), false, false,
    { difficulty: 2, cores: ['cr_pack', 'cr_saber'] })
  const link = gunPaths[gun][kit]
  for (const p of g.players) {
    if (p.id === 0 || range) p.evolution = path?.id
    else p.evolution = trial.partnerPath ?? gunPaths[partner][seed % 3].id
    if (link) p.genes = { [link.gene]: 1 }
    if (kit === 'stack') p.genes = Object.fromEntries(mutationIds.map(id => [id, 2]))
  }
  if (link) loadCargo(g, link.cargo)
  if (kit === 'stack') {
    for (const branch of gunPaths[gun]) for (let j = 0; j < 3; j++) loadCargo(g, branch.cargo)
    Object.assign(g.m, { split: 1, echo: 1, clock: 1, pierce: 1, big: 1, burst: 1 })
  }
  g.level = level - 1
  if (trial.style === 'dive') g.m.dive = true
  stage(g, { job, scene: home[job] ?? seed % 14, mod: 'normal' })
  return g
}

// Non-attacking target machines use the game's stationary AI mode. Keep
// damage, projectiles, gravity, recoil, cooldowns and collision resolution.
// Compare sustained output without HP caps, kill chains, cores or incoming
// damage. A single armored dummy and a mixed group reward different guns.
function range(g, { shape, style, seed }) {
  Object.assign(g, { foes: [], traps: [], gaps: [], tiles: [], drops: [], freight: null })
  const single = shape === 'single'
  const targets = single ? [[257, 221]] :
    [[121, 233], [219, 231], [268, 190], [348, 229], [408, 131]]
  for (const [x,y] of targets) {
    const e = addFoe(g, y >= 230 ? 'hound' : 'wasp', x, y)
    Object.assign(e, { hp: 1e7, max: 1e7, mode: 'foreman', warn: 0, r: single ? 21 : 12 })
  }
  for (const p of g.players) {
    p.x = p.id ? 345 : 169
    p.inv = 60
  }
  let peak = 0, crowded = 0
  const frames = 600
  for (let i = 0; i < frames; i++) {
    const commands = g.players.map(p => {
      const frame = i + p.id * 33 + seed % 41
      const u = blank()
      const direction = Math.sign(256 - p.x)
      const close = Math.abs(256 - p.x) < 94
      u.move = close ? (frame % 116 < 58 ? 1 : -1) : direction
      u.fire = style === 'tap' ? frame % 19 === 0 : style === 'hold' || frame % 59 < 43
      u.jump = p.ground && frame % 76 < 6
      u.hold = frame % 76 < 13
      if (style === 'hop' || style === 'dive') {
        u.jump = p.ground
        u.hold = false
        u.fire = !u.jump
        u.drop = style === 'dive' && !p.ground && p.y < 217 && p.vy < 0
        u.down = u.drop
      }
      u.kick = frame % 143 === 44
      if (u.kick) u.angle = direction < 0 ? Math.PI : 0
      return u
    })
    step(g, commands)
    g.sounds.length = 0
    peak = Math.max(peak, g.shots.length)
    crowded += Number(g.shots.length >= 165)
  }
  assert.equal(g.mode, 'play')
  assert.equal(g.foes.length, targets.length)
  const damage = sum(g.foes, e => e.max - e.hp)
  assert.ok(Number.isFinite(damage) && damage >= 0)
  return { dps: round(damage / (frames / 60) / g.players.length), peak,
    crowded, shots: sum(g.players, p => p.shots), jumps: sum(g.players, p => p.jumps || 0) }
}

function fight(g) {
  const r = play({ bosses, step(g, inputs) {
    step(g, inputs)
    g.sounds.length = 0
  } }, g)
  return { time: r.combat, harm: r.harm, downs: r.downs, outcome: r.outcome,
    win: ['draft', 'win'].includes(r.outcome) }
}

function blocks() {
  const rows = []
  for (let i = +o.offset; i < +o.offset + +o.n; i++) {
    const seed = 100000 + (296542 + i * 104729) % 900000
    for (const crew of [1, 2]) for (const gun of names) {
      const common = { seed, crew, gun }
      if (pairs) {
        if (crew === 2)
          for (const partner of names) for (const { id: partnerPath } of gunPaths[partner])
            for (const [level, job, kit] of [[6, 'baron', 'plain'], [18, 'twins', 'stack']]) {
              if (o.suite === 'twins' && job !== 'twins') continue
              rows.push({ ...common, suite: 'pairs', level, job, kit, partner, partnerPath })
            }
        continue
      }
      if (o.suite !== 'fights')
        for (const kit of ['plain', 0, 1, 2, 'stack'])
          for (const shape of ['single', 'group'])
            for (const style of ['hold', 'burst', 'tap', 'hop', 'dive'])
            rows.push({ ...common, suite: 'range', job: 'siege', level: 8, kit, shape, style })
      if (o.suite !== 'range')
        for (const [level, job, kit] of [[4,'siege','plain'], [6,'baron','plain'],
          [11,'siege',i % 3], [12,'queen',i % 3], [18,'twins','stack']])
          rows.push({ ...common, suite: 'fights', level, job, kit })
    }
  }
  return rows
}

function summarize(rows) {
  // Worker results stay in block order. Give tied damage leaders equal
  // credit and keep the control out of the three-way comparison.
  for (let i = 0; i < rows.length; i += 4) {
    const [control, ...choices] = rows.slice(i, i + 4)
    if (control.suite !== 'range') continue
    assert.equal(control.id, 'base')
    const best = Math.max(...choices.map(c => c.dps))
    const ties = choices.filter(c => c.dps === best).length
    for (const c of choices) {
      c.lead = c.dps === best ? 1 / ties : 0
      c.above = Number(c.dps > control.dps)
    }
  }
  for (const crew of [1, 2]) {
    if (!rows.some(r => r.crew === crew)) continue
    console.log(crew + 'P    range DPS per pilot (plain single / group, own combo, stack), lead share, above base, fight clears / total, timeouts, seconds on wins, mean harm')
    for (const gun of names) for (const path of paths(gun)) {
      const here = rows.filter(r => r.crew === crew && r.gun === gun && r.id === (path?.id ?? 'base'))
      const physical = here.filter(r => r.suite === 'range')
      const fights = here.filter(r => r.suite !== 'range')
      const wins = fights.filter(r => r.win)
      const dps = (kit, shape) => Math.round(avg(physical.filter(r =>
        r.kit === kit && (!shape || shape === r.shape)), r => r.dps)) || '-'
      console.log(gun.padEnd(8), (path?.name || 'Base').padEnd(16),
        dps('plain','single'), dps('plain','group'), dps(path?.slot), dps('stack'),
        path && physical.length ? Math.round(100 * avg(physical, r => r.lead)) + '%' : '-',
        path && physical.length ? sum(physical, r => r.above) + '/' + physical.length : '-',
        fights.length ? wins.length + '/' + fights.length : '-',
        fights.length ? fights.filter(r => r.outcome === 'play').length : '-',
        wins.length ? round(avg(wins, r => r.time)) : '-', fights.length ? round(avg(fights, r => r.harm)) : '-')
    }
  }
}
if (isMainThread) {
  assert.ok([o.n, o.workers].every(v => Number.isSafeInteger(+v) && +v > 0))
  assert.ok(Number.isSafeInteger(+o.offset) && +o.offset >= 0)
  assert.ok([...sections, 'both'].includes(o.suite))
  const jobs = blocks(), results = Array(jobs.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(+o.workers, jobs.length) }, () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { args: process.argv.slice(2) } })
      function dispatch() {
        const i = next++
        worker.postMessage(i < jobs.length ? { i, trial: jobs[i] } : null)
      }
      worker.on('message', ({ i, rows }) => { results[i] = rows; dispatch() })
      worker.on('error', reject)
      worker.on('exit', code => code ? reject(Error('Worker exited ' + code)) : resolve())
      dispatch()
    })))
  const rows = results.flat()
  assert.equal(rows.length, jobs.length * 4)
  if (o.out) writeFileSync(o.out, JSON.stringify(rows))
  summarize(rows)
} else {
  parentPort.on('message', job => {
    if (!job) return parentPort.close()
    const { i, trial } = job
    const rows = paths(trial.gun).map(path => {
      const g = setup(trial, path)
      const stats = trial.suite === 'range' ? range(g, trial) : fight(g)
      return { ...trial, id: path?.id ?? 'base', ...stats }
    })
    parentPort.postMessage({ i, rows })
  })
}
