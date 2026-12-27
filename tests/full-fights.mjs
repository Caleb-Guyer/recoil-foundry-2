// node tests/full-fights.mjs [--seeds 1347,13584] [--jobs twins,queen] [--save dir] [--encores] [--check]
// Real encounters from the entry spawn through defeat, including the escape.
// The filming pilots read game state. Their clears measure coverage, not readability.
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setImmediate } from 'node:timers/promises'
import { advance, order, setup } from './first-look.mjs'
import { bossSequence } from '../boss-sequence.js'
import { isFinal, phaseName } from '../finale.js'
import { guardianNames } from '../guardians.js'
import { loopBosses, blank } from '../catalog.js'
import { pilot as rival } from './full-rivals.mjs'
import { pilot as guardian } from './full-guardians.mjs'
import { pilot as loop } from './full-loop.mjs'
import { pilot as engine, finalSeeds, setupFinal } from './full-engines.mjs'

export function entry(job, seats, seed, late = false) {
  if (isFinal(job)) {
    if (!finalSeeds.includes(seed)) throw Error('No matched final draft for seed ' + seed)
    return setupFinal(job, seats, seed)
  }
  return setup(job, seats, false, seed, late)
}

function director(job) {
  if (isFinal(job)) return engine
  if (job in guardianNames) return guardian
  return loopBosses.includes(job) ? loop : rival
}

function chapter(g, job) {
  if (g.finish) return 'Finish'
  if (isFinal(job)) return phaseName(g)
  const h = g.guardian, s = g.loopBoss || g.conductor
  if (h?.encore) return 'Encore'
  if (h) return h.round < 2 ? 'Opening' : h.round < (h.late ? 4 : 3) ? 'Phase 2' : 'Phase 3'
  if (s) return 'Phase ' + (s.phase + 1)
  if (g.show) return g.show.index < 2 ? 'Takeover' : g.show.hot ? 'Rally' : 'Last exchange'
  if (g.showDone) return 'Recovery'
  return 'Opening'
}

function move(g) {
  const h = g.guardian, s = g.show, e = g.foes.find(b => b.boss && b.hp > 0)
  if (g.finish) return 'fall'
  if (h) return h.phrase ? (h.phrase.returned ? 'return' : h.phrase.signature || 'beat') :
    e?.mode === 'idle' ? 'travel' : h.attack
  if (g.loopBoss) return g.loopBoss.move
  if (g.conductor) return 'tickets ' + (g.conductor.round + 1)
  if (s) {
    const t = s.trio, v = s.tide, b = s.bore, c = s.hive, m = s.sky
    let action = s.name
    if (t) action = t.spike ? 'spikes' : t.redAt && !t.fanned ? 'feint' : t.won ? 'counter' : s.name
    if (v) action = v.drain ? 'drain' : v.open ? 'valve' : 'flood'
    if (c) action = c.sting ? c.sting.spokes ? 'spin' : 'dive' : c.launched ? 'hatch' : 'brood'
    if (b) action = b.crash ? 'impact' : b.locked ? 'charge' : 'lure'
    if (m) action = m.rewind ? 'rewind' : m.frame >= m.delay ? 'replay' : 'record'
    return (s.index + 1) + ' · ' + action
  }
  return e?.mode ?? 'escape'
}

export function run(job, seats, seed, options = {}) {
  const late = !!options.late && job in guardianNames
  const g = entry(job, seats, seed, late)
  const observe = bossSequence()
  const drive = options.drive ?? director(job)(job, seats)
  const phases = [], moves = [], hits = []
  const tape = options.save && { initial: structuredClone(g), keys: [], frames: [] }
  const commands = new Map()
  let phase, action, lastHP = g.players.map(p => p.hp), finish = null, t = 0
  for (; t < 10800 && g.mode === 'play'; t++) {
    const inputs = g.players.map((_, i) => g.finish ? blank() : drive(g, t, i))
    if (tape) {
      const key = JSON.stringify(inputs)
      if (!commands.has(key)) {
        commands.set(key, commands.size)
        tape.keys.push(JSON.parse(key))
      }
      tape.frames.push(commands.get(key))
    }
    advance(g, t, (_, i) => inputs[i])
    if (g.mode !== 'play') break
    const state = observe(g)
    if (g.finish) finish ??= t
    const ch = chapter(g, job), next = move(g)
    if (ch !== phase) phases.push([t, ch])
    if (next !== action || ch !== phase) moves.push([t, next])
    phase = ch
    action = next
    for (const p of g.players) {
      if (lastHP[p.id] > p.hp) hits.push([t, p.id, lastHP[p.id] - p.hp])
      lastHP[p.id] = p.hp
    }
    options.observe?.(g, t, state, phase, action)
  }
  const cleared = finish != null && g.mode !== 'dead' && g.mode !== 'play'
  const row = { job, seats, seed, late, ticks: t, finish, cleared, hp: lastHP, phases, moves, hits }
  if (tape) {
    const file = join(options.save, [job, seats, seed].join('-') + (late ? '-late.json' : '.json'))
    writeFileSync(file, JSON.stringify({ ...tape, ...row }))
  }
  return row
}

// A fast clear can end during the last exchange, skip recovery, or
// trade the second half of the engine for an overdrive. Require the
// actual encounters, not an exact timing or a single scripted branch.
function check(row) {
  const { job, seats, late, phases, ticks, finish } = row
  const where = [job, seats, row.seed, late ? 'late' : 'early'].join('/')
  const names = phases.map(p => p[1])
  assert.ok(row.cleared && finish > 0 && ticks > finish, where)
  assert.equal(names.at(-1), 'Finish', where)
  const required = job === 'ghost' ? ['Parallax', 'Midnight'] :
    job === 'boss' ? ['Runaway', 'Last exit'] :
    job in guardianNames ? ['Opening', 'Phase 2', late ? 'Encore' : 'Phase 3'] :
    job === 'conductor' ? ['Phase 1', 'Phase 2', 'Phase 3'] :
    loopBosses.includes(job) ? ['Phase 1', 'Phase 2'] :
    ['Opening', 'Takeover', seats === 2 ? 'Rally' : 'Last exchange']
  // The encore opens phase three. Some pilots finish during it.
  if (isFinal(job)) {
    const heart = job === 'ghost' ? 'Twin stars' : 'Split boiler'
    assert.ok(names.includes(heart) || names.includes('Overdrive'), where + ' missing heart')
  }
  for (const name of required) assert.ok(names.includes(name), where + ' missing ' + name)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const str = { type: 'string' }
  const flag = { type: 'boolean' }
  const { values } = parseArgs({ options: { jobs: str, seats: str, seeds: str, save: str, encores: flag, check: flag } })
  if (values.save) mkdirSync(values.save, { recursive: true })
  for (const job of values.jobs?.split(',') ?? order) {
    if (!order.includes(job)) throw Error('Unknown boss ' + job)
    for (const late of values.encores && job in guardianNames ? [false, true] : [false])
      for (const seats of values.seats?.split(',').map(Number) ?? [1, 2])
        for (const seed of values.seeds?.split(',').map(Number) ?? finalSeeds) {
          const row = run(job, seats, seed, { ...values, late })
          console.log(JSON.stringify(row))
          if (values.check) check(row)
          await setImmediate()
        }
  }
}
