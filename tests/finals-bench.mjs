// Offline A/B runs. Use the same cache of actual final drafts on either build.
// Node 24, no canvas or browser. BASE and SOURCE are source directories relative to this script.
//   node tests/finals-bench.mjs --make cache.json --n 24
//   node tests/finals-bench.mjs --use cache.json --base ../../v4-check --out old.json
//   node tests/finals-bench.mjs --use cache.json --out new.json
// --express for 10 legs, --offset 24 for a second set of seeds, --mix for varied crews while recording.
// Limit final replays with --seed 1347, --pilots 2, --job ghost. --detail lists every fight.
// Optional --teamwork aims for marked exits. In pairs it also splits duties.
// --read-tells adds plow, vent, prism and split heart reactions on top of --teamwork.
// --counter also sidesteps red Backfire marks and saves a spring for green.
// --phases breaks out each attack phase, the time from zero HP to the escape and the escape.
// --adapt also leaves venting coils, including the overdrive double vent.
// --react adds responses to mixed diamonds, clustered jets and vertical grounding.
// --split additionally coordinates the approach to the two grounding lanes.
// --rail replays surviving co-op routes with a synthetic, fully armed Rail Spike pair.
// When capturing runs with --make, --exchange adds responses to the earlier
// boss warnings. Use --delayed for the slower version. --cover and --crew add bullet tracking and planning.
// --hybrid also switches between flight and running to avoid high fire.
// --pilot human, learn, watch, grounded, adept, chime, low, deck, runner or turn
// changes how earlier boss exchanges are played. --partner sets P2 separately.
// --armor selects Rival Armor for both seats in new co-op campaigns.
// --co-op-only skips solo. --legacy-holds reproduces the old slow input leak.
// Without these flags,
// all saved drafts come from unmodified tech.
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import assert from 'node:assert/strict'
import { createLegPilot } from './leg-pilot.mjs'

const { values: o } = parseArgs({
  args: workerData?.args,
  options: {
    make: { type: 'string' },
    use: { type: 'string' },
    n: { type: 'string', default: '24' },
    source: { type: 'string', default: '..' },
    base: { type: 'string', default: '..' },
    out: { type: 'string' },
    express: { type: 'boolean' },
    mix: { type: 'boolean' },
    cover: { type: 'boolean' },
    crew: { type: 'boolean' },
    hybrid: { type: 'boolean' },
    pilot: { type: 'string' },
    partner: { type: 'string' },
    'legacy-holds': { type: 'boolean' },
    armor: { type: 'boolean' },
    'co-op-only': { type: 'boolean' },
    exchange: { type: 'boolean' },
    delayed: { type: 'boolean' },
    teamwork: { type: 'boolean' },
    'read-tells': { type: 'boolean' },
    adapt: { type: 'boolean' },
    react: { type: 'boolean' },
    rematch: { type: 'boolean' },
    split: { type: 'boolean' },
    counter: { type: 'boolean' },
    phases: { type: 'boolean' },
    rail: { type: 'boolean' },
    pilots: { type: 'string' },
    seed: { type: 'string' },
    job: { type: 'string' },
    detail: { type: 'boolean' },
    limit: { type: 'string', default: '80' },
    offset: { type: 'string', default: '0' },
  },
})
if (o.rematch) o.react = true
if (o.react) o.adapt = true
if (o.adapt) o.split = true
if (o.split) o.counter = true
if (o.counter) o['read-tells'] = true
if (o['read-tells']) o.teamwork = true
const load = async (root) => ({
  ...(await import(root + '/run.js')),
  ...(await import(root + '/catalog.js')),
  ...(await import(root + '/sim.js')),
  ...(await import(root + '/signals.js')),
})
const sum = (r, get) => r.reduce((s, x) => s + get(x), 0)
const mean = (r, get) => +(sum(r, get) / r.length).toFixed(2)
assert.ok(Number.isInteger(+o.n) && +o.n > 0 && Number.isInteger(+o.offset) && +o.offset >= 0)
const play = createLegPilot(o)

async function build(crew) {
  const src = await load(o.source),
    runs = []
  for (let j = 0; j < Number(o.n); j++) {
    const i = Number(o.offset) + j,
      seed = 1347 + i * 4079
    const guns = Object.keys(src.guns),
      gear = Array(crew).fill(guns[i % guns.length])
    const opts = { totalLegs: o.express ? 10 : 24 }
    if (o.mix) {
      const cores = ['cr_wing', 'cr_saber', 'cr_turret', 'cr_void', 'cr_pack', 'cr_echo']
      opts.cores = [cores[i % 6], cores[(i + 3) % 6]]
      if (crew === 2) gear[1] = guns[(i + 3) % 8]
    }
    if (o.armor && crew === 2) opts.rivalArmor = true
    const g = src.start(seed, gear, src.fresh(), false, !o.mix, opts)
    const result = { crew, seed, legs: [] }
    while (g.mode === 'play') {
      result.legs.push(play(src, g))
      if (g.mode !== 'draft') break
      if (g.signal) src.decide(g, (seed + g.level) % 2)
      if (g.prize) src.claim(g, (seed + g.level) % 2)
      const choice = seed % 3
      src.extra(g, (choice + 1) % 3)
      if (g.level === g.totalLegs - 1) {
        // Keep the real last ticket. The two independent replays change only its destination.
        assert.ok(['boss', 'ghost'].includes(g.choices[choice].job))
        result.choice = choice
        // Discard expired fields as the regular draft checkpoint does. All run flags,
        // HP, counters, career stats, signal rewards and purchases remain unmodified.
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
        result.draft = JSON.parse(JSON.stringify(draft))
        break
      }
      src.choose(g, choice)
    }
    runs.push(result)
    if ((j + 1) % 8 === 0) console.error('Captured', j + 1, 'campaigns for', crew, 'pilot(s)')
  }
  return runs
}

if (!isMainThread) parentPort.postMessage(await build(workerData.crew))
else if (o.rematch) {
  const { rematch } = await import('./rematch.mjs')
  rematch(play, Number(o.n), o.out)
} else {
  assert.ok(!o.use || !o.make, 'Choose either --use or --make')
  const cache = o.use
    ? JSON.parse(readFileSync(o.use, 'utf8'))
    : {
        format: 1,
        source: o.source,
        mixed: !!o.mix,
        length: o.express ? 10 : 24,
        runs: (
          await Promise.all(
            (o['co-op-only'] ? [2] : [1, 2]).map(
              (crew) =>
                new Promise((ok, fail) => {
                  const task = new Worker(new URL(import.meta.url), {
                    workerData: { crew, args: process.argv.slice(2) },
                  })
                  task.once('message', ok).once('error', fail)
                }),
            ),
          )
        ).flat(),
      }
  assert.equal(cache.format, 1)
  if (o.make) writeFileSync(o.make, JSON.stringify(cache))
  await report(cache)
}
// Isolated DPS test. Use the actual route and its hazards but a fixed, full-health
// practice pair with every Rail Spike specialization, plus mobility and healing.
function railFight(eng, template, draft, card) {
  const g = eng.start(draft.seed, ['rail', 'rail'], eng.fresh(), false, false, {
    totalLegs: draft.totalLegs,
    cores: template.players.map((p) => p.core),
  })
  const arsenal = Object.keys(eng.mods).filter((id) => eng.mods[id][3] === 'rail')
  assert.ok(arsenal.length >= 6)
  for (const key of [...Object.keys(template.m), ...arsenal, 'heal', 'jet', 'shell', 'shock'])
    eng.fit(g, key)
  g.level = draft.level
  g.path = draft.path
  g.contract = draft.contract
  g.line.ghost = card.job === 'ghost'
  eng.stage(g, card)
  return g
}

function combatReport(name, results) {
  const rows = results.filter((r) => r.beforeWreck)
  if (!rows.length) return
  function print(label, sample, get, died) {
    if (!sample.length) return
    const measurements = sample.map((r) => ({ ...get(r), crew: r.crew, max: r.max }))
    console.log(
      (name + ' ' + label).padEnd(18),
      sample.length,
      sample.filter(died).length,
      mean(measurements, (m) => m.time),
      mean(measurements, (m) => m.hits / m.crew),
      mean(measurements, (m) => m.harm / m.crew),
      mean(measurements, (m) => m.heals / m.crew),
      mean(measurements, (m) => (100 * m.hp) / m.max),
      sum(measurements, (m) => m.downs),
      sum(measurements, (m) => m.ups),
    )
  }
  print(
    'to zero',
    rows,
    (r) => r.beforeWreck,
    (r) => r.outcome === 'dead' && !r.wreck,
  )
  print(
    'to escape',
    rows,
    (r) => r.beforeEscape,
    (r) => r.outcome === 'dead' && !r.escape,
  )
  if (o.phases)
    for (const key of ['p1', 'p2', 'p3', 'heart', 'delay', 'escape'])
      print(
        key,
        rows.filter((r) => r.segments[key]),
        (r) => r.segments[key],
        (r) => r.fatal === key,
      )
  const active = rows.filter((r) => r.signature)
  const counters = rows.filter((r) => r.backfire)
  if (counters.length)
    console.log(
      name,
      'Backfire cancels',
      sum(counters, (r) => r.backfire.canceled) + '/' + sum(counters, (r) => r.backfire.count),
      'harm per pilot across',
      counters.length,
      'fights',
      mean(counters, (r) => r.backfire.harm / r.crew),
    )
  if (active.length)
    console.log(
      name,
      'during signature attacks,',
      active.length,
      'fights,',
      mean(active, (r) => r.signature.time),
      'seconds,',
      mean(active, (r) => r.signature.harm / r.crew),
      'harm per pilot,',
      sum(active, (r) => r.signature.downs),
      'downs,',
      sum(active, (r) => r.signature.ups),
      'revives',
    )
}

async function report(cache) {
  const eng = await load(o.base)
  const template = o.rail && (await import(o.base + '/practice.js')).practiceFight('boss', true, 1)
  const selection = cache.runs.filter(
    (r) =>
      (!o.rail || r.crew === 2) &&
      (!o.pilots || r.crew === Number(o.pilots)) &&
      (!o.seed || r.seed === Number(o.seed)),
  )
  assert.ok(selection.length, 'No matching campaigns')
  const jobs = ['boss', 'ghost'].filter((id) => !o.job || o.job === id)
  assert.ok(jobs.length, '--job must be boss or ghost')
  const finals = []
  for (const { draft, choice } of selection) {
    if (!draft) continue
    for (const job of jobs) {
      let g = structuredClone(draft)
      const planned = g.choices[choice].job
      Object.assign(g.choices[choice], { job, scene: eng.home[job] })
      if (o.rail) g = railFight(eng, template, g, g.choices[choice])
      else eng.choose(g, choice)
      assert.equal(g.job, job)
      assert.equal(g.level, cache.length || 24)
      const row = {
        ...play(eng, g),
        planned,
        teamwork: !!o.teamwork,
        ...(o.rail && { rail: true }),
      }
      finals.push(row)
    }
  }
  console.log(
    'Drafts from',
    cache.source,
    '| Finals on',
    o.base,
    '| tech |',
    cache.mixed ? 'mixed gear' : 'standard rotation',
  )
  if (o.teamwork)
    console.log('Replay strategy targets exits. Co-op pilots split duties and attempt rescues.')
  if (o['read-tells'])
    console.log('Pilots also read plow, steam, prism and split heart warnings after a delay.')
  if (o.counter) console.log('Pilots evade red Backfire marks and trade kicks on green.')
  if (o.react)
    console.log('Pilots also read mixed diamonds, clustered jets and vertical grounding.')
  if (o.rail)
    console.log(
      'Synthetic finals only. Full-health Rail Spike pairs replay the regular co-op routes.',
    )
  console.log(
    'Hits, heart damage, and net healing per pilot. Times in game seconds. HP and flawless in percent. Downs and revivals are totals.',
  )
  function line(name, rows) {
    if (!rows.length) return
    const deaths = rows.filter((r) => r.outcome === 'dead').length
    const stalled = rows.filter((r) => r.outcome === 'play').length
    const fields = [
      (r) => r.time,
      (r) => r.parts,
      (r) => r.hits / r.crew,
      (r) => (r.harm ?? r.hits) / r.crew,
      (r) => r.heals / r.crew,
      (r) => (r.startHP * 100) / r.max,
      (r) => (r.endHP * 100) / r.max,
      (r) => Number(!r.hits) * 100,
      (r) => r.peak,
    ]
    console.log(
      name.padEnd(12),
      rows.length,
      deaths,
      stalled,
      ...fields.map((f) => mean(rows, f)),
      sum(rows, (r) => r.downs),
      sum(rows, (r) => r.ups),
    )
  }
  for (const crew of [...new Set(selection.map((r) => r.crew))]) {
    const runs = selection.filter((r) => r.crew === crew)
    const passed = runs.filter((r) => r.draft)
    const earlier = passed.flatMap((r) => r.legs)
    const results = finals.filter((r) => r.crew === crew)
    console.log(
      crew,
      'pilot(s),',
      passed.length + '/' + runs.length,
      'reached the last draft. Earlier rows follow those survivors.',
    )
    console.log(
      'stage        n deaths timeout sec parts hits harm heal entry% exit% clean% peak downs ups',
    )
    const short = cache.length === 10,
      first = short ? 8 : 19
    for (const n of short ? [4, 7] : [6, 12, 18])
      line(
        'boss ' + n,
        earlier.filter((r) => r.level === n),
      )
    line(
      'regular ' + first + '+',
      earlier.filter((r) => r.level >= first && !r.boss),
    )
    line(
      'natural ' + (cache.length || 24),
      results.filter((r) => r.planned === r.job),
    )
    for (const job of jobs) {
      const subset = results.filter((r) => r.job === job)
      line('all ' + job, subset)
      const exits = sum(subset, (r) => r.exits)
      if (exits) console.log('Door misses', sum(subset, (r) => r.missedExits) + '/' + exits)
    }
    if (results.some((r) => r.beforeWreck)) {
      console.log(
        'Cumulative through zero and escape start, including earlier deaths and timeouts.',
      )
      if (o.phases)
        console.log(
          'Individual phase rows are changes among entrants. Escape excludes the victory pause.',
        )
      console.log('stage              n deaths sec hits harm heal HP% downs ups')
      combatReport(
        'natural',
        results.filter((r) => r.planned === r.job),
      )
      for (const job of jobs)
        combatReport(
          job,
          results.filter((r) => r.job === job),
        )
    }
    for (const r of results)
      if (o.detail || r.outcome !== 'win')
        console.log(
          r.seed,
          r.gun,
          r.job,
          r.outcome,
          'HP',
          r.startHP,
          '->',
          r.endHP,
          'hits',
          r.hits,
          'harm',
          r.harm,
          'net healing',
          r.heals,
          'seconds',
          r.time,
          'shield frames',
          r.barrierFrames,
          'first hit',
          r.firstHit || '-',
        )
  }
  if (o.out) writeFileSync(o.out, JSON.stringify(finals, null, 2))
}
