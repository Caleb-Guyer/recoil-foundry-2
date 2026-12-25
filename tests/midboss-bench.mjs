// Matched boss fights. File arguments use your working directory. Module
// arguments (--source, --base and --react) are relative to this script.
// node tests/midboss-bench.mjs --make starts.json --source ../../v8-check --base ../../v8-check --out old.json
// node tests/midboss-bench.mjs --use starts.json --out new.json
// Optionally --react ./dodge.mjs exports react(g, pilot, frame, input) to return revised commands.
// --crew 2, --job queen, --level 18, --seed 898727 or --total 24 select a subset of saved fights.
// Each saved arrival is independent. Losing the leg 6 replay does not remove
// later arrivals from that route. Use finals-bench.mjs to measure entire runs.
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Worker, workerData, isMainThread, parentPort } from 'node:worker_threads'
import { control } from './campaign.mjs'

const string = { type: 'string' }
const { values: o } = parseArgs({
  args: workerData?.args,
  options: {
    source: { ...string, default: '..' },
    base: { ...string, default: '..' },
    offset: { ...string, default: '220' },
    n: { ...string, default: '32' },
    make: string,
    use: string,
    out: string,
    react: string,
    crew: string,
    total: string,
    job: string,
    level: string,
    seed: string,
  },
})
assert.ok(!(o.use && o.make), 'Select either --use or --make.')
assert.ok(Number.isInteger(+o.n) && +o.n > 0 && Number.isInteger(+o.offset) && +o.offset >= 0)
const load = async (root) => ({
  ...(await import(root + '/run.js')),
  ...(await import(root + '/catalog.js')),
  ...(await import(root + '/sim.js')),
  ...(await import(root + '/signals.js')),
})
const round = (v) => Number(v.toFixed(2))
const sum = (a, key) => a.reduce((n, v) => n + v[key], 0)
const health = (g) => sum(g.players, 'hp')
const limit = 80 * 60

// Before boarding, keep the precise draft and ticket. Replaying choose()
// applies the purchase, resets the stage and creates all opponents normally.
// Only discard expired world arrays and entity references from the old stage.
function save(g, choice) {
  const draft = { ...g }
  for (const k of [
    'foes',
    'gates',
    'enemy',
    'shots',
    'blasts',
    'fx',
    'wrecks',
    'drops',
    'tiles',
    'gaps',
    'traps',
    'track',
    'delays',
    'sounds',
    'birds',
    'flora',
  ])
    draft[k] = []
  draft.players = g.players.map((p) =>
    Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v !== 'object')),
  )
  return JSON.parse(JSON.stringify({ draft, choice }))
}
// Same seed, weapon, core and purchase rotation as finals-bench.mjs --mix.
// --react in that script affects only the last leg.
async function capture(crew, totalLegs) {
  const src = await load(o.source)
  const guns = Object.keys(src.guns)
  const cores = ['cr_wing', 'cr_saber', 'cr_turret', 'cr_void', 'cr_pack', 'cr_echo']
  const fights = []
  for (let j = 0; j < +o.n; j++) {
    const i = +o.offset + j,
      seed = 1347 + i * 4079
    const gear = [guns[i % guns.length], guns[(i + 3) % 8]].slice(0, crew)
    const g = src.start(seed, gear, src.fresh(), false, false, {
      totalLegs,
      cores: [cores[i % 6], cores[(i + 3) % 6]],
    })
    while (g.mode === 'play' && g.level < totalLegs) {
      for (let f = 0; f < limit && g.mode === 'play'; f++) {
        src.step(
          g,
          g.players.map((p) => control(g, p, 'tech', f)),
        )
        g.sounds.length = 0
      }
      assert.notEqual(g.mode, 'play', 'Campaign timeout on seed ' + seed + ' leg ' + g.level)
      if (g.mode !== 'draft' || g.level === totalLegs - 1) break
      if (g.signal) src.decide(g, (seed + g.level) % 2)
      if (g.prize) src.claim(g, (seed + g.level) % 2)
      const choice = seed % 3
      src.extra(g, (choice + 1) % 3)
      if (src.midbosses.includes(g.choices[choice].job)) fights.push(save(g, choice))
      src.choose(g, choice)
    }
  }
  return fights
}
function worker(crew, totalLegs) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), {
      workerData: { crew, totalLegs, args: process.argv.slice(2) },
    })
    w.once('message', resolve)
    w.once('error', reject)
    w.once('exit', (code) => {
      if (code) reject(Error('Campaign worker exited ' + code))
    })
  })
}
async function build() {
  const sets = await Promise.all([24, 10].flatMap((n) => [worker(1, n), worker(2, n)]))
  const cache = { format: 1, offset: +o.offset, n: +o.n, fights: sets.flat() }
  for (const { draft } of cache.fights) {
    const index = (draft.seed - 1347) / 4079
    assert.ok(
      Number.isInteger(index) && index >= cache.offset && index < cache.offset + cache.n,
      'Wrong campaign seed',
    )
  }
  if (o.make) writeFileSync(o.make, JSON.stringify(cache))
  return cache
}

function play(engine, { draft: g, choice }, react) {
  engine.choose(g, choice)
  assert.ok(engine.midbosses.includes(g.job) && g.mode === 'play')
  const startHP = health(g),
    parts = Object.keys(g.m).length
  const hp = g.players.map((p) => p.hp)
  let frames = 0,
    downs = 0,
    ups = 0,
    peak = 0,
    firstHit = 0,
    firstAttack = 0,
    finish = 0,
    barriers = 0
  let rally = 0,
    hot = 0
  const tactics = {}
  let seen = g.scout?.sequence
  while (g.mode === 'play' && frames < limit) {
    const inputs = g.players.map((p) => {
      const u = control(g, p, 'tech', frames)
      return react ? react(g, p, frames, u) : u
    })
    engine.step(g, inputs)
    if (g.show?.hot && !hot) hot = g.show.index + 1
    if (g.show?.rally && !rally) rally = g.show.index + 1
    if (g.scout?.sequence !== seen && g.scout?.signals) {
      seen = g.scout.sequence
      for (const mark of g.scout.signals) {
        const table = (tactics[mark.kind] ??= {})
        table[mark.cue] = (table[mark.cue] || 0) + 1
      }
    }
    frames++
    g.sounds.length = 0
    for (const p of g.players) {
      if (!p.hp && hp[p.id] > 0) downs++
      if (p.hp && !hp[p.id]) ups++
      hp[p.id] = p.hp
    }
    if (!firstHit && g.hitsTaken) firstHit = g.clock
    if (!finish && g.finish) finish = g.clock
    if (!firstAttack && g.foes.some((e) => e.boss && e.mode !== 'idle' && e.mode !== 'sleep'))
      firstAttack = g.clock
    peak = Math.max(peak, g.enemy.length)
    if (g.brake || g.foes.some((e) => e.shroud)) barriers++
  }
  assert.ok(Number.isFinite(g.clock + health(g) + g.hitsTaken))
  const harm = g.damageTaken ?? g.hitsTaken
  return {
    total: g.totalLegs,
    seed: g.seed,
    crew: g.players.length,
    gun: g.players.map((p) => p.gun).join('/'),
    job: g.job,
    level: g.level,
    parts,
    boss: true,
    outcome: g.mode,
    startHP,
    max: sum(g.players, 'max'),
    endHP: health(g),
    hits: g.hitsTaken,
    harm,
    heals: health(g) - startHP + harm,
    downs,
    ups,
    peak,
    time: round(g.clock),
    combat: round(finish || g.clock),
    frames,
    ...(Object.keys(tactics).length && { tactics }),
    ...(rally && { rally, hot }),
    barrierFrames: barriers,
    firstAttack: round(firstAttack),
    firstHit: round(firstHit),
  }
}
function summary(rows, bosses) {
  console.log('Group      crew    n   lost  won  stall down revive clean   hit   harm  heals   sec')
  function line(label, crew, a) {
    if (!a.length) return
    const count = (mode) => a.filter((r) => r.outcome === mode).length
    const values = [
      a.length,
      count('dead'),
      count('draft'),
      count('play'),
      sum(a, 'downs'),
      sum(a, 'ups'),
      a.filter((r) => !r.harm).length,
      ...['hits', 'harm', 'heals', 'combat'].map((k) => round(sum(a, k) / a.length)),
    ]
    console.log(
      label.padEnd(10),
      String(crew).padStart(3),
      values.map((x, i) => String(x).padStart(i < 7 ? 5 : 6)).join(''),
    )
  }
  for (const crew of [1, 2]) {
    const a = rows.filter((r) => r.crew === crew)
    for (const b of bosses)
      line(
        b,
        crew,
        a.filter((r) => r.job === b),
      )
    for (const n of [4, 7, 6, 12, 18])
      line(
        'Leg ' + n,
        crew,
        a.filter((r) => r.level === n),
      )
    line('All', crew, a)
  }
  line('Combined', 'all', rows)
}
if (!isMainThread) parentPort.postMessage(await capture(workerData.crew, workerData.totalLegs))
else {
  const cache = o.use ? JSON.parse(readFileSync(o.use, 'utf8')) : await build()
  assert.equal(cache.format, 1)
  const engine = await load(o.base)
  const react = o.react ? (await import(o.react)).react : null
  if (o.react) assert.equal(typeof react, 'function')
  const rows = []
  for (const item of cache.fights) {
    const { draft: g, choice } = item
    if (
      (o.crew && g.players.length !== +o.crew) ||
      (o.total && g.totalLegs !== +o.total) ||
      (o.level && g.level + 1 !== +o.level) ||
      (o.job && g.choices[choice].job !== o.job) ||
      (o.seed && g.seed !== +o.seed)
    )
      continue
    rows.push(play(engine, item, react))
  }
  assert.ok(rows.length, 'No matching fights')
  if (o.out) writeFileSync(o.out, JSON.stringify(rows))
  summary(rows, engine.midbosses)
}
