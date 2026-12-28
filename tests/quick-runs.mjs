// node tests/quick-runs.mjs --n 8 --offset 20 --out quick.json
// node tests/quick-runs.mjs --express --difficulty Normal --n 96 --offset 610
// node tests/quick-runs.mjs --express-coop --difficulty Normal --rotate --n 96 --offset 2568
// node tests/quick-runs.mjs --express --difficulty Hard --delayed --night --n 24 --offset 440
// node tests/quick-runs.mjs --main-line --coop --difficulty Normal --rotate --n 24 --offset 2568
// Fixed-input policy, real combat at 60 ticks/sec. Suppress only the optional
// world pickups so accidental contact cannot give one seed an extra reward.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { act, canRetryBoss, choices, model, tick } from '../session.js'
import { bosses, fresh, fusions, guns, specialties } from '../catalog.js'
import { difficulties } from '../difficulty.js'
import { evolved, evolutions } from '../evolutions.js'
import { freightPairs } from '../freight.js'
import { secrets } from '../oddities.js'
import { gunPaths, nextSmith } from '../gun-paths.js'
import { carried } from '../mutations.js'
import { createLegPilot } from './leg-pilot.mjs'

const { values } = parseArgs({
  options: {
    n: { type: 'string', default: '8' },
    offset: { type: 'string', default: '20' },
    difficulty: { type: 'string', default: 'Easy' },
    delayed: { type: 'boolean', default: false },
    night: { type: 'boolean', default: false },
    rotate: { type: 'boolean', default: false },
    solo: { type: 'boolean' },
    coop: { type: 'boolean' },
    'main-line': { type: 'boolean' },
    express: { type: 'boolean' },
    'express-solo': { type: 'boolean' },
    'express-coop': { type: 'boolean' },
    'express-series': { type: 'boolean' },
    out: { type: 'string' },
  },
})
const n = Number(values.n), offset = Number(values.offset)
const series = values['express-series']
const solo = values.solo || values['express-solo']
const coop = values.coop || values['express-coop']
assert.ok(!(solo && coop), 'Omit crew flags to run both crew sizes')
const express = values.express || series || values['express-solo'] || values['express-coop']
const mainLine = values['main-line']
assert.ok(!(mainLine && express), 'Choose either --main-line or an Express option')
const difficulty = difficulties.findIndex(d => d.name.toLowerCase() === values.difficulty.toLowerCase())
assert.ok(difficulty >= 0, 'Choose a difficulty from ' + difficulties.map(d => d.name).join(', '))
assert.ok(Number.isInteger(n) && n > 0 && Number.isInteger(offset) && offset >= 0 && offset + n <= 900000)
const saves = new Map()
globalThis.localStorage = {
  getItem: k => saves.get(k) ?? null,
  setItem: (k, v) => saves.set(k, v),
}

function pick(a, index) {
  assert.ok(a.screen !== 'play' && index >= 0)
  for (let i = 0; i < 20; i++) tick(a)
  act(a, 'Enter', index)
}

const arms = Object.keys(guns)
function launch(seed, crew, legs, index) {
  if (!series) saves.clear()
  const mastery = values.rotate ? Object.fromEntries(arms.map(gun => [gun, 3])) : { rivet: 3 }
  const prof = {
    ...fresh(), mastery, difficultyClears: 3, wins: 3, runs: 20, xp: 600,
    kills: 600, bosses: 15, kicks: 160, air: 72, chain: 10, contracts: 9,
  }
  if (!saves.size) saves.set('rf2.express.1', JSON.stringify({ prof }))
  const a = model()
  assert.equal(a.opts.fullStops, false)
  pick(a, choices(a).indexOf(crew === 1 ? 'Ride solo' : 'Local co-op'))
  if (a.screen === 'replace') pick(a, choices(a).indexOf('New ride'))
  assert.equal(a.screen, 'difficulty')
  const random = Math.random
  try {
    Math.random = () => (seed - 100000 + 0.125) / 900000
    pick(a, difficulty)
  } finally {
    Math.random = random
  }
  if (legs === 10) act(a, 'KeyQ')
  // Skip random starters. With rotation, each gun gets its own first
  // mastery part and the second seat stays three guns ahead.
  a.roll = a.starters.length
  const slots = Array.from({ length: crew }, (_, i) => values.rotate ? (index + 3 * i) % arms.length : i)
  for (const slot of slots) pick(a, slot)
  for (let i = 0; i < crew; i++) pick(a, i)
  assert.equal(a.screen, 'play')
  const g = a.g
  const starter = values.rotate ? specialties(arms[slots[0]])[0] : 'wp_link'
  assert.deepEqual([g.seed, g.difficulty, g.totalLegs, g.starter], [seed, difficulty, legs, starter])
  assert.deepEqual(Object.keys(g.m), [starter])
  assert.deepEqual(g.players.map(p => [p.gun, p.core]),
    slots.map((slot, i) => [arms[slot], i ? 'cr_saber' : 'cr_wing']))
  return a
}

// Avoid getting suspended by recoil above a safe or out of coil range.
function aim(g, commands) {
  if (g.job === 'vault' && g.clock > 35 && g.gates.find(q => !q.open)?.target?.mark)
    for (const u of commands) u.fire = false
  if (g.job !== 'power' || g.clock <= 90) return
  const coil = g.gates.find(q => !q.open)?.target
  if (!coil) return
  for (const [i, u] of commands.entries()) {
    const p = g.players[i]
    u.angle = Math.atan2(coil.y - p.y, coil.x - p.x)
    u.fire = p.x > coil.x - 230 && p.y > 45
    u.kick = u.down = false
    u.move = p.x > coil.x - 55 ? -1 : 1
  }
}

// Count each object visible after a combat tick once. A shot that hits
// and vanishes in the same tick is deliberately absent. These are counts
// of visible effects, not damage, hits or inferred credit for a kill.
function observe(g, seen, s) {
  for (const b of g.shots) {
    if (seen.has(b)) continue
    seen.add(b)
    if (b.main) {
      s.main++
      if (b.side) s.side++
    } else if (b.kind === 'saw') s.saws++
    else if (b.kind === 'forge') s.bombs++
  }
  for (const w of g.wrecks) if (!seen.has(w)) {
    seen.add(w)
    s.wrecks++
  }
  for (const b of g.blasts) if (b.p && !seen.has(b)) {
    seen.add(b)
    s.mines++
  }
}

const options = {
  teamwork: true, 'read-tells': true, counter: true, adapt: true,
  react: true, split: true, pilot: 'tech', delayed: values.delayed, limit: 180,
}
const play = createLegPilot(options)
const departed = Symbol('automatic departure')
function attempt(a, retry) {
  const g = a.g
  const level = g.level
  const seen = new WeakSet()
  const s = {
    level, retry, job: g.job, frames: 0, main: 0, side: 0, saws: 0, bombs: 0, wrecks: 0, mines: 0,
    startHP: g.players.map(p => p.hp), harm: 0,
    parts: Object.keys(g.m),
    fused: fusions.filter(([x, y]) => g.m[x] && g.m[y]).map(pair => pair[2]),
    linked: freightPairs.filter(([x, y]) => g.cargo?.[x] && g.cargo?.[y]).map(pair => pair[2]),
    evolved: evolutions.filter((_, i) => evolved(g, i)).map(pair => pair[0]),
    secret: secrets.filter(s => g.players.some(p => s.active(g, p))).map(s => s.name),
  }
  g.specimen = g.freight = g.nextLocker = null
  options.offsetFrames = retry * 37
  function step(_, commands) {
    assert.ok(!g.specimen && !g.freight && !g.nextLocker && !g.sampleTaken && !g.lastSample)
    aim(g, commands)
    tick(a, commands)
    g.sounds.length = a.sounds.length = 0
    s.frames++
    // The controller normally stops when g.mode leaves play. A Quick
    // departure can instead start the next leg and reset its counters.
    if (g.level !== level) throw departed
    s.harm = g.damageTaken ?? g.hitsTaken
    if (!g.finish) observe(g, seen, s)
  }
  try {
    const result = play({ bosses, step }, g)
    s.outcome = result.outcome === 'play' ? 'timeout' : result.outcome
  } catch (error) {
    if (error !== departed) throw error
    s.outcome = 'automatic'
  }
  return s
}

function ride(seed, crew, legs, index) {
  const a = launch(seed, crew, legs, index)
  const path = values.rotate ? Math.floor(index / arms.length) % 3 : 0
  const kit = a.g.players.map(p => [p.gun, p.core])
  const paths = values.rotate
    ? kit.map(([gun], i) => gunPaths[gun][(path + i) % 3].id)
    : ['quickdraw', 'dragon'].slice(0, crew)
  const attempts = []
  let retry = 0, decisions = 0
  while (a.screen === 'play') {
    const g = a.g
    assert.ok(g.level <= legs && attempts.length < 3 * legs)
    assert.ok(g.players.every(p => !carried(p).length))
    if (g.level > 3) assert.deepEqual(g.players.map(p => p.evolution), paths)
    const s = attempt(a, retry)
    attempts.push(s)
    assert.ok(!g.lastSample && g.players.every(p => !carried(p).length))
    if (s.outcome === 'dead' && canRetryBoss(a) && retry < 2) {
      pick(a, choices(a).indexOf('Retry boss'))
      assert.equal(a.g.level, s.level)
      retry++
      continue
    }
    if (s.outcome !== 'draft' && s.outcome !== 'automatic') break
    retry = 0
    while (a.screen !== 'play') {
      assert.ok(++decisions <= 5 * legs)
      assert.notEqual(a.screen, 'splice')
      // Pass side deals unless testing the alternate finale.
      if (a.screen === 'signal') pick(a, values.night && g.signal.id === 'night' ? 0 : 2)
      else pick(a, a.screen === 'evolve' ? (path + nextSmith(g).id) % 3 : 0)
    }
    assert.equal(a.g.level, s.level + 1)
  }
  const { outcome, level } = attempts.at(-1)
  if (outcome === 'win') assert.equal(level, legs)
  const sum = key => attempts.reduce((n, s) => n + s[key], 0)
  const sidePct = Math.round(100 * sum('side') / Math.max(1, sum('main')))
  return {
    seed, crew, legs, difficulty, delayed: values.delayed, night: values.night,
    kit, starter: a.g.starter, paths: a.g.players.map(p => p.evolution),
    outcome, level, decisions, sidePct,
    saws: sum('saws'), bombs: sum('bombs'), wrecks: sum('wrecks'), mines: sum('mines'), attempts,
  }
}

const runs = []
console.log('seed crew legs outcome level choices side% saws bombs wrecks mines')
const crews = solo ? [1] : coop ? [2] : [1, 2]
const lengths = mainLine ? [24] : express ? [10] : [10, 24]
for (const legs of lengths) for (const crew of crews) {
  saves.clear()
  let wins = 0
  for (let i = offset; i < offset + n; i++) {
    const r = ride(100000 + (296542 + i * 104729) % 900000, crew, legs, i)
    runs.push(r)
    if (r.outcome === 'win') wins++
    console.log(r.seed, crew, legs, r.outcome, r.level, r.decisions, r.sidePct,
      r.saws, r.bombs, r.wrecks, r.mines)
  }
  console.log(crew + 'P ' + legs + ' legs won ' + wins + '/' + n)
  if (express || mainLine || solo || coop) {
    const bossLegs = legs === 10 ? [4, 7, 10] : [6, 12, 18, 24]
    const group = runs.slice(-n)
    const finished = group.filter(r => r.outcome === 'win')
    const clean = finished.filter(r => r.attempts.every(s => !s.retry))
    console.log(difficulties[difficulty].name + ' clears without retries ' + clean.length +
      ', timeouts ' + group.filter(r => r.outcome === 'timeout').length)
    for (const level of bossLegs) {
      const reached = group.filter(r => r.level >= level)
      const retries = reached.filter(r => r.attempts.some(s => s.level === level && s.retry))
      const lost = reached.filter(r => r.level === level && r.outcome === 'dead')
      console.log('Leg ' + level + ' reached ' + reached.length +
        ', retried ' + retries.length + ', lost ' + lost.length)
    }
    const builds = new Set(finished.map(r => {
      const last = r.attempts.at(-1)
      return [...last.fused, ...last.evolved].sort().join('/')
    }))
    const two = finished.filter(r => r.attempts.find(s => s.level === bossLegs[1]).fused.length >= 2)
    console.log(builds.size + ' distinct fusion and freight evolution sets, ' +
      two.length + ' with two fusions by leg ' + bossLegs[1])
    const mixes = new Set(finished.map(r => {
      const last = r.attempts.at(-1)
      return [...last.fused, ...last.evolved, ...last.secret].sort().join('/')
    }))
    console.log(mixes.size + ' distinct sets including secret links')
  }
}
if (values.out) writeFileSync(values.out, JSON.stringify(runs) + '\n')
