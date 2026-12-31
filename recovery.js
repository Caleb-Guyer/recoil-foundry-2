import { allJobs, coreKeys, fresh, guns, loopBosses, mods, scenes, ticketStock, total } from './catalog.js'
import { validDispatch } from './dispatches.js'
import { spoilsFor } from './heirlooms.js'
import { incidents } from './incidents.js'
import { mutationIds } from './mutations.js'
import { stories } from './signals.js'

const record = v => !!v && typeof v === 'object' && !Array.isArray(v)
const known = (table, key) => typeof key === 'string' && Object.hasOwn(table, key)
const records = v => Array.isArray(v) && v.every(record)
const count = v => Number.isSafeInteger(v) && v >= 0

// Recover only the bad fields. In particular, missing mastery, difficultyClears
// and loopRank have specific meanings to the pre-ladder save migrations.
export function recoverPreferences(raw) {
  if (!record(raw)) return null
  const prof = record(raw.prof) ? { ...raw.prof } : {}
  // A partial modern record can lose its mastery map independently of its
  // two best times. Only an old record with a single clock needs migration.
  if (!Object.hasOwn(prof, 'mastery') && Object.hasOwn(prof, 'expressTime')) prof.mastery = {}
  for (const [k, value] of Object.entries(fresh())) {
    if (typeof value !== 'number' || k === 'difficultyClears' || k === 'loopRank') continue
    const n = prof[k]
    if (!Number.isFinite(n) || n < 0 || n > Number.MAX_SAFE_INTEGER) delete prof[k]
  }
  for (const k of ['mastery', 'defeated']) {
    if (!Object.hasOwn(prof, k)) continue
    const entries = record(prof[k]) ? Object.entries(prof[k]) : []
    prof[k] = Object.fromEntries(entries.filter(([key, n]) =>
      count(n) && (k === 'mastery' ? known(guns, key) : !Object.hasOwn(Object.prototype, key))))
  }
  if (Array.isArray(prof.parts)) prof.parts = [...new Set(prof.parts.filter(id => known(mods, id)))]
  const opts = record(raw.opts) ? { ...raw.opts } : {}
  for (const key of ['music', 'fx']) if (!count(opts[key]) || opts[key] > 10) delete opts[key]
  for (const key of ['calm', 'contrast', 'fullStops', 'assist'])
    if (typeof opts[key] !== 'boolean') delete opts[key]
  return { ...raw, prof, opts }
}

function validPilot(p, i) {
  return p.id === i && known(guns, p.gun) &&
    [p.x, p.y, p.hp, p.max].every(Number.isFinite) && p.max > 0 &&
    (p.takeoff == null || p.takeoff === 0 || p.takeoff === 1) &&
    (p.dropGrace == null || (Number.isInteger(p.dropGrace) && p.dropGrace >= 0 && p.dropGrace <= 6)) &&
    (p.downNext == null || typeof p.downNext === 'boolean') &&
    (p.launchAngle == null || Number.isFinite(p.launchAngle)) &&
    (p.rearAngle == null || Number.isFinite(p.rearAngle)) &&
    (p.facingAim == null || typeof p.facingAim === 'boolean') &&
    (p.core == null || coreKeys.includes(p.core)) &&
    (p.second == null || coreKeys.includes(p.second)) &&
    (p.genes == null || record(p.genes))
}

function validOffers(g) {
  if (g.mode === 'draft' && (!Array.isArray(g.choices) || g.choices.length !== 3)) return false
  if (g.choices != null && (!records(g.choices) || !g.choices.every(c =>
    known(ticketStock, c.id) && known(allJobs, c.job) && count(c.scene) && c.scene < scenes.length &&
    (g.loop || !loopBosses.includes(c.job)))))
    return false
  if (g.prize && !(Array.isArray(g.prize) && g.prize.length === 2 &&
    g.prize.every(k => known(mods, k) && mods[k][2] === 'trophy'))) return false
  if (g.chest && !(Array.isArray(g.chest) && g.chest.length === 2 && g.guardian?.defeated &&
    g.chest.every(k => spoilsFor[g.siding?.id]?.includes(k)))) return false
  if (g.splices != null && !(records(g.splices) && g.splices.every(s =>
    count(s.pilot) && g.players[s.pilot] && Array.isArray(s.options) && s.options.length &&
    s.options.every(id => mutationIds.includes(id))))) return false
  const s = g.signal
  return !s || (records(s.choices) && s.choices.length === 2 &&
    s.choices.every(c => typeof c.key === 'string' && typeof c.name === 'string') &&
    (known(stories, s.id) || validDispatch(g, s)))
}

// A malformed ride must not take the title screen or the career down with it.
// Validate containers before looking up targets or trying to resume a choice.
const lists = [
  'gates', 'foes', 'tiles', 'players', 'shots', 'wrecks', 'enemy', 'delays',
  'fx', 'blasts', 'path', 'gaps', 'drops', 'traps', 'track',
]
// Older rides have neither an event nor a pursuit. A pending fragment
// stores the seat number, never a detached copy of the firing pilot.
function validRareEvent(g) {
  if (g.heistDebt != null && (!count(g.heistDebt) || g.heistDebt > 2)) return false
  const s = g.rare
  if (s == null) return true
  if (!record(s)) return false
  if (s.id === 'hunter') return g.heistDebt > 0
  const time = v => Number.isFinite(v) && v >= 0
  const point = v => Number.isFinite(v.x) && Number.isFinite(v.y)
  if (!time(s.t)) return false
  if (s.id === 'market' || s.id === 'heist') return point(s) && time(s.charge)
  if (s.id === 'unstable')
    return Array.isArray(s.ready) && s.ready.length === 2 && s.ready.every(time) &&
      records(s.moons) && s.moons.every(m => point(m) && time(m.at) && count(m.skip) &&
        count(m.owner) && m.owner < g.players.length)
  if (s.id === 'trouble') {
    const rival = id => id === 'marshal' || id === 'queen'
    return Array.isArray(s.visits) && s.visits.length <= 2 && s.visits.every(rival) &&
      (s.active == null ? s.visits.length > 0 : rival(s.active)) && (s.next == null || time(s.next))
  }
  return s.id === 'runaway' &&
    (s.wave == null ? s.x == null && s.y == null : count(s.wave) && s.wave < 3 && point(s)) &&
    (s.speedTime == null || time(s.speedTime)) && (s.broken == null || time(s.broken))
}
// Older rides omit newer hazards. When present, these are dereferenced
// immediately on the first simulation tick after Continue.
function validStage(g) {
  if (!validRareEvent(g)) return false
  for (const k of ['line', 'guardian', 'brake', 'rivalStrike', 'freight', 'finale'])
    if (g[k] != null && !record(g[k])) return false
  for (const k of ['journal', 'flora', 'birds', 'freightFX'])
    if (g[k] != null && !records(g[k])) return false
  if (g.incident && !known(incidents, g.incident.id)) return false
  if (g.pressure && (!count(g.pressure.cycle) || g.pressure.cycle > 2)) return false
  if (g.treasury && !records(g.treasury.seats)) return false
  if (g.show && (!records(g.show.goals) || !records(g.show.guns))) return false
  if (g.conductor && !records(g.conductor.ink)) return false
  if (g.loopBoss && !record(g.loopBoss.start)) return false
  return true
}

export function validCheckpoint(g) {
  // The daily crew has its own temporary profile. Continue must never
  // attach that crew to the persistent career.
  if (!record(g) || g.daily != null || !['draft', 'play'].includes(g.mode) || !known(allJobs, g.job) ||
    !count(g.scene) || g.scene >= scenes.length || !Number.isSafeInteger(g.seed) ||
    !record(g.m) || !Object.keys(g.m).every(k => known(mods, k)) ||
    ![10, 24].includes(total(g)) || !count(g.level) || g.level < 1 || g.level > total(g) ||
    !lists.every(k => records(g[k])) || !Array.isArray(g.sounds) || !Array.isArray(g.unlock) ||
    !g.path.length || ![1, 2].includes(g.players.length) || !g.players.every(validPilot)) return false
  if (g.loop && (!count(g.loop) || !record(g.origin) || !Array.isArray(g.pursuers))) return false
  if (!g.loop && (loopBosses.includes(g.job) || g.contraband?.length || g.signal?.id === 'outlaw'))
    return false
  if (g.siding && !known(spoilsFor, g.siding.id)) return false
  for (const k of ['contraband', 'worldEvents', 'oddities', 'faults'])
    if (g[k] != null && !Array.isArray(g[k])) return false
  return validStage(g) && validOffers(g) && g.gates.every(d => record(d.target) && (d.target.kind === 'key'
    ? g.drops.some(v => v.kind === 'key' && v.x === d.target.x)
    : g.foes.some(e => e.uid === d.target.uid)))
}

// A broken optional results panel must never cost the crew its checkpoint.
export function recoverRideStats(g) {
  const s = g?.rideStats
  if (s != null && (!record(s) || !Array.isArray(s.window) || !s.window.every(Number.isFinite) ||
      !record(s.pairs) || !Object.values(s.pairs).every(count) || !count(s.burst) ||
      ['at', 'prev', 'top', 'bestAt', 'burstAt'].some(k => s[k] != null && typeof s[k] !== 'string')))
    delete g.rideStats
}
