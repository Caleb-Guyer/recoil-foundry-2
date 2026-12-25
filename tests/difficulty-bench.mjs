// Run npm run balance:difficulty from the game directory. Use --json for per-fight data.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { midbosses } from '../catalog.js'
import { difficulties } from '../difficulty.js'
import { choose } from '../run.js'
import { step } from '../sim.js'
import { control } from './campaign.mjs'
import { react } from './human.mjs'

const files = ['midboss-starts.json', 'midboss-extra.json']
const legs = [6, 12, 18]
const limit = 80 * 60
const crews = [1, 2]
const names = difficulties.map(d => d.name)
assert.equal(names.length, 4)
assert.equal(new Set(names).size, 4)
const pool = new Map()
for (const file of files) {
  const path = new URL('./' + file, import.meta.url)
  for (const item of JSON.parse(readFileSync(path)).fights) {
    const { draft: g, choice } = item
    const level = g.level + 1
    const job = g.choices[choice].job
    if (g.totalLegs !== 24 || !legs.includes(level) || !midbosses.includes(job)) continue
    const key = [level, job, g.seed].join('/')
    if (!pool.has(key)) pool.set(key, { level, job, seed: g.seed, tickets: {} })
    const { tickets } = pool.get(key)
    assert.ok(!tickets[g.players.length], 'Duplicate arrival ' + key)
    tickets[g.players.length] = item
  }
}
const selected = []
for (const level of legs) for (const job of midbosses) {
  const [pair] = [...pool.values()]
    .filter(p => p.level === level && p.job === job && crews.every(n => p.tickets[n]))
    .sort((a, b) => a.seed - b.seed)
  assert.ok(pair, 'Missing matched pair for ' + job + ' at ' + level)
  selected.push(pair)
}
assert.equal(selected.length, 21)

function play(ticket, tier, expected) {
  const { draft: g, choice } = structuredClone(ticket)
  assert.ok(!g.rule && !g.practice && !g.rivalArmor)
  g.difficulty = tier
  g.challenge = tier === 3
  choose(g, choice)
  assert.equal(g.mode, 'play')
  assert.equal(g.difficulty, tier)
  assert.equal(g.challenge, tier === 3)
  assert.deepEqual([g.job, g.level, g.seed], [expected.job, expected.level, expected.seed])
  const loadout = structuredClone({
    gear: g.m, cargo: g.cargo,
    pilots: g.players.map(p => [p.gun, p.core, p.second, p.genes]),
  })
  const hp = () => g.players.reduce((sum, p) => sum + p.hp, 0)
  const startHP = hp()
  let frames = 0
  while (g.mode === 'play' && frames < limit) {
    const commands = g.players.map(p => react(g, p, frames, control(g, p, 'tech', frames), 1))
    step(g, commands)
    g.sounds.length = 0
    frames++
  }
  assert.ok(['draft', 'dead', 'play'].includes(g.mode))
  assert.ok(frames > 0 && Number.isFinite(startHP + hp() + g.damageTaken))
  const outcome = { draft: 'win', dead: 'loss', play: 'timeout' }[g.mode]
  return { loadout, result: { outcome, frames, startHP, endHP: hp(), damage: g.damageTaken } }
}

const rows = []
for (const pair of selected) for (const crew of crews) {
  const { level, job, seed, tickets } = pair
  const row = { level, job, crew, seed, results: {} }
  let baseline
  for (const [tier, name] of names.entries()) {
    const { loadout, result } = play(tickets[crew], tier, pair)
    if (!tier) baseline = loadout
    else assert.deepEqual(loadout, baseline, 'Crew build differs between difficulties')
    row.results[name] = result
  }
  rows.push(row)
}
assert.equal(new Set(rows.map(r => [r.level, r.job, r.crew].join('/'))).size, 42)

function summary(group) {
  return Object.fromEntries(names.map(name => {
    const fights = group.map(row => row.results[name])
    const count = outcome => fights.filter(f => f.outcome === outcome).length
    const mean = fn => +(fights.reduce((sum, f) => sum + fn(f), 0) / fights.length).toFixed(2)
    return [name, {
      attempts: fights.length, wins: count('win'), losses: count('loss'), timeouts: count('timeout'),
      startHP: mean(f => f.startHP), damage: mean(f => f.damage), seconds: mean(f => f.frames / 60),
    }]
  }))
}
const report = {
  method: 'Lowest shared solo/co-op seed per Main Line leg and rival. One first attempt on each difficulty per saved draft. Full 60 Hz game, tech controls with human.mjs delays during showdown (15–22 frames to notice each warning and 8–10 between decisions). No retries or extra armor. Gear stays fixed across tiers. Entry HP and pressure follow the selected difficulty. Health and damage are crew means. Timeout at 80 seconds. The results describe separate scripted fights and cannot predict human or full campaign win rates.',
  files,
  uniqueSeeds: new Set(rows.map(row => row.seed)).size,
  attempts: names.length * rows.length,
  all: summary(rows),
  solo: summary(rows.filter(r => r.crew === 1)),
  coop: summary(rows.filter(r => r.crew === 2)),
  levels: Object.fromEntries(legs.map(n => [n, summary(rows.filter(r => r.level === n))])),
  rows,
}
assert.equal(report.attempts, 168)
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2))
else {
  console.log(report.method)
  for (const group of ['all', 'solo', 'coop']) console.log(group, JSON.stringify(report[group]))
}
