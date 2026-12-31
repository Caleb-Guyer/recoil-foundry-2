import { bossFight, readyCrew, fightTotals, reconcileAttempt } from './boss-checkpoint.js'
import { pairResults } from './ride-feedback.js'
import { dailyTicket, dailyRide, finishDaily } from './daily.js'
import { browseBreakdown } from './ride-breakdown.js'
import { difficulties, validDifficulty, clearCount, highestUnlocked, normalExpressPair, rulesFor, loopRank } from './difficulty.js'
import { newcomer, atDeparture } from './onboarding.js'
import { takeSpecimen } from './specimens.js'
import { planStop, boardingTicket, announceTicket } from './quick-stops.js'
import { quickLoad } from './quick-builds.js'
import { prepareExpress, rememberExpress } from './quick-express.js'
import { gunPaths, nextSmith, evolveGun, pathFor } from './gun-paths.js'
import { heirlooms } from './heirlooms.js'
import { mutationKeys, mutations, carried } from './mutations.js'
import { sidingOffer, visitedSidings } from './sidings.js'
import { drills, practiceFight, practiceBosses, practiceLegs } from './practice.js'
import { decide, itinerary } from './signals.js'
import { loadSaves, saveCareer, saveRun, discardRun, checkSaves } from './saves.js'
import { backup } from './career.js'
import { freightItems, freightPairs } from './freight.js'
import {
  regular,
  bosses,
  midbosses,
  canHunt,
  coreKeys,
  hasCore,
  starters,
  rank,
  rules,
  compatible,
  familyName,
  baseMods,
  ticketStock,
  fusions,
  total,
} from './catalog.js'
import { cores } from './cores.js'
import { start, choose, extra, reroll, claim, claimHeirloom, canLoop, loopRide } from './run.js'
import { fresh, guns, mods, allJobs as jobs, companions, unlocked, blank, pick } from './catalog.js'
import { step } from './sim.js'
import { wardrobe, equipped, dress } from './looks.js'
import { skinRows, skinItems, editSkin, equipSkin, fittedIndex, moveShop, moveTile, testGun } from './fitting.js'
import { earned, enforce, updateRewards } from './cosmetics.js'
export const gunList = Object.keys(guns)
export const timeText = (t) =>
  Math.floor(t / 60) + '.' + String(Math.floor(t % 60)).padStart(2, '0')
const config = {
  pup: 0,
  music: 5,
  fx: 8,
  calm: false,
  contrast: false,
  fullStops: false,
  assist: true,
}

// Every campaign uses full-speed movement. Only drills have a slow clock.
export function playSpeed(a) {
  return a.screen === 'play' && a.g?.practice && a.practiceSlow ? 0.5 : 1
}
const nextSeed = () => Math.floor(Math.random() * 900000) + 100000
export function save(a) {
  const { looks, ...opts } = a.opts
  updateRewards(a)
  const seenRewards = [...a.owned].filter(k => !a.newRewards?.includes(k))
  saveCareer(a, { prof: a.prof, opts, wardrobe: a.wardrobe, seenRewards })
  if (a.g) a.g.dirty = false
}
// Most departures are replaced by the next ticket before anyone uses the
// retry. Keep the already detached JSON until Continue, a retry or an edit
// needs it. Repeated reads must share the same object for lastFinal.
function rememberCheckpoint(a, json) {
  let snapshot
  Object.defineProperty(a, 'check', {
    enumerable: true,
    configurable: true,
    get() {
      if (json !== undefined) {
        snapshot = JSON.parse(json)
        json = undefined
      }
      return snapshot
    },
    set(value) {
      snapshot = value
      json = undefined
    },
  })
}
// Keep one snapshot at each departure and at the ticket counter.
// Remove transient effects and references to expired targets between legs.
function checkpoint(a) {
  const g = a.g
  if (g.daily) return
  const copy = { ...g, profile: null, sounds: [] }
  if (g.mode === 'play' && bossFight(g)) {
    copy.bossBase = fightTotals(g.profile)
    if (g.guardian) {
      // The secret job is finished. Keep its loot and the guardian's
      // opening, without serializing every live bullet's player references.
      for (const key of ['shots', 'delays', 'blasts', 'fx', 'wrecks']) copy[key] = []
    }
  }
  if (g.mode === 'draft') {
    for (const key of [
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
    ])
      copy[key] = []
    copy.players = g.players.map((p) =>
      Object.fromEntries(
        Object.entries(p).filter(([k, v]) => k === 'genes' || typeof v !== 'object'),
      ),
    )
  }
  // One serialization serves both Continue and the detached retry snapshot.
  // Keep the in-memory retry even when the browser refuses the storage write.
  const json = JSON.stringify(copy)
  rememberCheckpoint(a, json)
  saveRun(a, json)
}
// Resuming a ticket can land between two pilots' picks. Each accepted
// choice checkpoints the remaining queue before the next screen opens.
function nextStop(g) {
  if (g.mode !== 'draft') return g.mode
  if (g.chest) return 'heirloom'
  if (g.splices?.length) return 'splice'
  if (nextSmith(g)) return 'evolve'
  return g.signal ? 'signal' : g.prize ? 'prize' : 'draft'
}
function board(a, index, automatic = false) {
  const g = a.g
  const bonus = g.quickStop?.bonus
  const load = automatic ? quickLoad(g, index) : undefined
  choose(g, index, g.boardSiding, load)
  if (g.mode !== 'play') return
  delete g.quickStop
  if (a.screen !== 'play') g.lastDecision = g.level - 1
  if (!automatic) g.lastShop = g.level - 1
  if (automatic) {
    rememberExpress(g, g.daily ? g.profile : a.prof, load.id)
    announceTicket(g, load.id, bonus)
  }
  open(a, 'play')
  checkpoint(a)
  save(a)
}
function continueStop(a, changed = true) {
  const g = a.g
  const screen = nextStop(g)
  if (screen === 'draft') {
    const ticket = boardingTicket(g)
    if (ticket >= 0) return board(a, ticket, true)
  }
  checkpoint(a)
  if (changed) save(a)
  open(a, screen)
}
function restore(a) {
  let g = (a.g = JSON.parse(JSON.stringify(a.check)))
  g.profile = a.prof
  a.difficulty = g.difficulty
  dress(g, a.opts.looks)
  if (g.mode === 'play' && bossFight(g)) {
    if (g.guardian) {
      g.guardian.assist = g.difficulty === 0
      g.guardian.normal = g.difficulty === 1
    }
    readyCrew(g)
    // Old saves have no fight totals. Anchor the first retry to today's
    // counters, so restoring cannot roll back an existing career.
    if (!g.bossBase || !['kills', 'air', 'kicks', 'bosses'].every((k) => Number.isFinite(g.bossBase[k]))) {
      g.bossBase = a.check.bossBase = fightTotals(a.prof)
      saveRun(a, JSON.stringify(a.check))
    }
    g.profile = { ...a.prof, ...fightTotals(g.bossBase) }
    delete g.bossBase
  }
  g.totalLegs = total(g)
  g.rule ??= 0
  g.journal ??= []
  g.stops ??= itinerary(g.seed, total(g))
  if (!g.line) {
    g.line = {}
    for (const p of g.players) p.radio = { rest: 0, heals: 0, hold: 0, decoy: null }
  }
  a.rule = g.rule
  a.totalLegs = g.totalLegs
  g.casts ??= 0
  g.spent ??= 0
  g.initialMail = a.prof.mail
  if (!g.guardian) g.initialAir = g.profile.air
  if (g.mode === 'play' && g.letterCredited) g.pup = a.opts.pup
  g.xpGain ??= 0
  g.sideCount ??= 0
  for (let p of g.players) {
    p.core ??= coreKeys[p.id]
    p.springs ??= 2
    p.chargeTime ??= 0
  }
  for (const d of g.gates)
    d.target =
      d.target.kind === 'key'
        ? g.drops.find((q) => q.kind === 'key' && q.x === d.target.x)
        : g.foes.find((e) => e.uid === d.target.uid)
  a.two = g.players.length === 2
  open(a, nextStop(g))
}
export function model() {
  const a = { offline: false }
  const { prefs, check } = loadSaves(a)
  Object.assign(a, {
    g: null,
    prof: { ...fresh(), ...prefs?.prof, difficultyClears: clearCount(prefs?.prof) },
    opts: { ...config, ...prefs?.opts },
    check,
    screen: 'title',
    cursor: 0,
    t: 0,
    age: 0,
    sounds: [],
    bounds: [],
    two: false,
    difficulty: 0,
    mouse: null,
    seed: 0,
    totalLegs: 24,
    rule: 0,
    tab: 0,
    mutations: [],
    practiceDuo: false,
    practiceSlow: false,
    practiceLeg: practiceLegs[0],
    drill: 0,
  })
  if (!prefs?.prof?.mastery) {
    a.prof.expressTime = a.prof.bestTime || 0
    a.prof.bestTime = 0
  }
  const g = a.check
  // Old saves predate the ladder. Preserve an in-progress Overtime ride,
  // but never turn it into an unlock for a tier the crew has not cleared.
  if (a.check) {
    if (!validDifficulty(g.difficulty)) {
      g.difficulty = g.challenge ? 3 : g.bossAssist === false ? Math.min(2, highestUnlocked(a.prof)) : 0
    }
    g.challenge = g.difficulty === 3
    delete g.bossAssist
    delete g.nextAssist
    g.rivalArmor = false
  }
  delete a.opts.rivalPace
  delete a.opts.bossAssist
  if (!Number.isInteger(a.opts.pup) || a.opts.pup > companions(a.prof.mail) || a.opts.pup < 0)
    a.opts.pup = 0
  if (!Array.isArray(a.prof.parts)) a.prof.parts = []
  a.prof.parts = a.prof.parts.filter((id) => mods[id])
  if (!a.prof.mastery || typeof a.prof.mastery !== 'object') a.prof.mastery = {}
  a.prof.sidings = visitedSidings(a.prof, a.check)
  a.prof.loopRank = loopRank(prefs?.prof, a.check)
  a.owned = earned(a.prof)
  const seen = Array.isArray(prefs?.seenRewards) ? prefs.seenRewards : []
  a.newRewards = [...a.owned].filter(k => !seen.includes(k))
  a.wardrobe = enforce(wardrobe(prefs?.wardrobe), a.owned)
  a.opts.looks = equipped(a.wardrobe)
  save(a)
  return a
}
const open = (a, name, cursor = 0) => {
  if (a.screen === 'over') {
    a.showPair = false
    a.ridePage = 0
  }
  if (name === 'title' || name === 'play') a.pausedStop = null
  if (name === 'splice') a.mixPage = false
  if (name === 'book') a.fusionPage = false
  a.screen = name
  a.age = 0
  a.cursor = name === 'draft' ? freeTicket(a.g, cursor) : cursor
  a.bounds = []
}
// A bought extra stays visible as a receipt. A keyboard or controller
// confirmation should always have an available destination to board.
function freeTicket(g, cursor, dir = 1) {
  const cards = g.choices
  for (let i = 0; i < cards.length; i++) {
    const index = (cursor + cards.length + dir * i) % cards.length
    if (!g.m[cards[index].id]) return index
  }
  return cursor
}
const click = (a, s = 'select') => a.sounds.push([s, 0, 1])
// Put recipes needing just one more part at the top. Catalog order breaks ties.
export function fusionList(g) {
  const fitted = (id) => !!g?.m[id]
  const status = ([l, r]) => (fitted(l) !== fitted(r) ? 0 : fitted(l) ? 1 : 2)
  return [...fusions].sort((a, b) => status(a) - status(b))
}
export function fusionPart(a, pair = fusionList(a.g)[a.cursor]) {
  const [l, r] = pair
  const missing = a.g?.m[l] && !a.g.m[r] ? 1 : 0
  return [l, r][missing ^ Number(!!a.swapPart)]
}
export function groups(a) {
  let g = a.g,
    list = []
  if (g && Object.keys(g.m).length) list.push(['Fitted', Object.keys(g.m)])
  for (const f of [
    ...new Set(
      Object.keys(mods)
        .map((k) => mods[k][3])
        .filter(Boolean),
    ),
  ]) {
    const keys = Object.keys(mods).filter((k) => mods[k][3] === f && (!g || compatible(g, k)))
    if (keys.length) list.push([familyName(f), keys])
  }
  for (const [key, name] of Object.entries({
    gun: 'Guns',
    move: 'Mobility',
    kick: 'Kicks',
    life: 'Survival',
  })) {
    const pool = Object.keys(baseMods).filter((k) => mods[k][2] === key && (!g || compatible(g, k)))
    list.push([name, pool])
  }
  return list
}
export const cargoIds = (g) => Object.keys(freightItems).filter((id) => g.cargo?.[id] > 0)
export const pairsPerPage = 3
export const cargoPages = Math.ceil(freightPairs.length / pairsPerPage)
export const hasFreightEntry = (a) => a.freightPreview || cargoIds(a.g).length > 0
export const links = (g) => freightPairs.filter(([l, r]) => g.cargo?.[l] && g.cargo[r]).length

export function canRetryBoss(a) {
  return a.g?.mode === 'dead' && !a.g.practice && !a.g.daily && !!a.check && a.lastFinal === a.check
}
export function choices(a) {
  const g = a.g
  switch (a.screen) {
    case 'daily':
      return ['Ride solo', 'Local co-op']
    case 'title':
      return [
        ...(a.check ? ['Continue'] : []),
        'Ride solo',
        'Local co-op',
        'Career',
        'Skins',
        'Controls',
        'Options',
        'Boss practice',
      ]
    case 'skins':
      return skinRows
    case 'skinGrid':
      return skinItems(a.fitting.category)
    case 'finals':
      return practiceBosses.map((id) => jobs[id][0])
    case 'signal':
      return [...a.g.signal.choices.map((c) => c.name), 'Pass']
    case 'journal': {
      const rows = [...(a.g.journal || [])]
      if (hasFreightEntry(a)) rows.push('Hot freight')
      if (a.g.scout) rows.push('Patrol report')
      return rows.length ? rows : ['Fresh start']
    }
    case 'heirloom':
      return g.chest.map((id) => heirlooms[id][0])
    case 'vaultbook':
      return g.heirlooms.map((id) => heirlooms[id][0])
    case 'splice':
      return g.splices[0].options.map((id) => mutations[id][0])
    case 'evolve':
      return gunPaths[nextSmith(g).gun].map(path => path.name)
    case 'prize':
      return a.g.prize.map((k) => mods[k][0])
    case 'book':
      return a.fusionPage ? fusionList(g).map((pair) => fusionPart(a, pair)) : groups(a)[a.tab][1]
    case 'records':
      return a.tab === 3
        ? Object.keys(regular)
        : a.tab === 4
          ? bosses
          : a.tab === 1
            ? gunList
            : ['Back']
    case 'mutant': {
      const rows = Object.values(mutations).map((row) => row[0])
      const path = a.inspectMutation && pathFor(g.players[a.mutantPilot])
      if (path) rows[0] = path.name
      return rows
    }
    case 'core':
      return coreKeys.map((k) => cores[k][0])
    case 'difficulty':
      return difficulties.map((level) => level.name)
    case 'arm':
      return gunList.map((k) => guns[k][0])
    case 'pause':
      if (g.daily) return ['Resume', 'Controls', 'Options', 'End daily']
      if (a.g?.practice) return ['Resume', 'Controls', 'Options', 'Retry', 'Exit drill']
      return ['Resume', 'Controls', 'Options', 'Save + quit', 'End ride']
    case 'draft':
      return a.g.choices.map((c) => ticketStock[c.id][0])
    case 'over':
      if (g.daily) return ['Retry daily', 'Daily menu', 'Title']
      if (a.g?.practice) return ['Retry', 'Boss list', 'Title']
      if (canLoop(g)) return ['New ride', 'Loop ' + ((g.loop || 0) + 1), 'Same seed', 'Title']
      if (canRetryBoss(a)) return ['Retry boss', 'New ride', 'Same seed', 'Title']
      return ['New ride', 'Same seed', 'Title']
    case 'options':
      return ['Music', 'Effects', 'Motion', 'Auto aim', 'Contrast', 'Stops', 'Back']
    case 'confirm':
      return ['Keep riding', 'End ride']
    case 'replace':
      return ['Continue', 'New ride']
    default:
      return ['Back']
  }
}
function launchDaily(a, ticket, two) {
  a.g = dailyRide(ticket, two)
  a.two = two
  a.receipt = a.lastFinal = null
  dress(a.g, a.opts.looks)
  open(a, 'play')
  click(a, 'start')
}
function pickDifficulty(a, two) {
  a.two = two
  a.g = null
  open(a, 'difficulty', highestUnlocked(a.prof))
}
function arm(a, difficulty) {
  a.difficulty = difficulty
  a.guns = []
  a.mutations = []
  a.cores = []
  a.seconds = []
  a.seed = nextSeed()
  a.roll = 0
  let random = { rng: a.seed },
    pool = [
      'split',
      'bounce',
      'wings',
      'skip',
      'ember',
      'chain',
      'skate',
      'jet',
      'hot',
      'pierce',
      'orbit',
      'shell',
      'stomp',
      'hook',
      'ice',
      'burst',
      'flak',
      'mine',
      'smart',
      'shock',
      'swarm',
      'big',
      'impact',
      'mirror',
    ]
  a.starters = []
  while (a.starters.length < (rank(a.prof) >= 4 ? 4 : 3)) {
    let k = pick(random, pool)
    a.starters.push(k)
    pool.splice(pool.indexOf(k), 1)
  }
  open(a, 'arm')
}
function launch(
  a,
  seed,
  guns,
  part,
  intro,
  pup = a.opts.pup,
  kit = {
    rematch: a.opts.rematch,
    mutations: a.mutations,
    cores: a.cores,
    seconds: a.seconds,
    totalLegs: a.totalLegs,
    rule: a.rule,
  },
) {
  a.starter = part
  if (!validDifficulty(a.difficulty) || a.difficulty > highestUnlocked(a.prof))
    return pickDifficulty(a, a.two)
  const g = (a.g = start(seed, guns, a.prof, false, intro, {
    ...kit, starter: part, difficulty: a.difficulty,
  }))
  // Store the rule at departure. An older checkpoint still has the
  // finale retry that was offered when the crew picked its route.
  if (normalExpressPair(g)) g.singleFinale = true
  if (g.rematch && g.rematch === a.opts.rematch) a.opts.rematch = null
  dress(g, a.opts.looks)
  g.starter = part
  prepareExpress(g, kit.expressPast)
  a.receipt = null
  g.pup = pup
  g.startPup = pup
  open(a, 'play')
  checkpoint(a)
  save(a)
}
function enterPractice(a, job, recording = null) {
  if (!recording) a.lastFinal = null
  const g = recording
    ? JSON.parse(JSON.stringify(recording))
    : practiceFight(job, a.practiceDuo, a.drill, a.practiceLeg, highestUnlocked(a.prof))
  g.practice = true
  if (!g.profile) g.profile = JSON.parse(JSON.stringify(a.prof))
  a.two = g.players.length === 2
  if (!midbosses.includes(g.job)) a.drillAttempt = (a.drillAttempt ?? (recording ? 0 : -1)) + 1
  else a.earlyAttempt = recording && recording !== a.lastFinal ? (a.earlyAttempt || 0) + 1 : 0
  dress(g, a.opts.looks)
  a.practiceStart = JSON.stringify(g)
  a.g = g
  open(a, 'play')
}
function exitPractice(a, title = false) {
  const cursor = Math.max(0, practiceBosses.indexOf(a.g?.job))
  a.g = null
  a.practiceStart = null
  a.two = false
  open(a, title ? 'title' : 'finals', title ? 0 : cursor)
}
export function pause(a) {
  if (a.screen === 'play' && a.g?.mode === 'play') {
    open(a, 'pause')
    if (!a.g.practice) save(a)
  }
}
function resume(a) {
  const stop = a.pausedStop
  if (stop) {
    a.pausedStop = null
    open(a, stop[0], stop[1])
    if (stop[2]) a.mixPage = true
  } else open(a, 'play')
}
function browseSkins(a, category) {
  const fit = a.fitting
  const items = skinItems(category)
  fit.category = category
  // Mark only the unlocks actually on display. A Mythic set shares
  // one key across its helmet, scene and all three effects.
  fit.highlights = a.newRewards.filter(k => items.some(v => v.reward?.key === k))
  const first = items.findIndex(v => fit.highlights.includes(v.reward?.key))
  open(a, 'skinGrid', first < 0 ? Math.max(0, fittedIndex(fit, category)) : first)
  if (first >= 0) {
    a.newRewards = a.newRewards.filter(k => !fit.highlights.includes(k))
    save(a)
  }
}

export function act(a, key, index) {
  let s = a.screen,
    g = a.g,
    items = choices(a),
    n = items.length
  if (s === 'over' && browseBreakdown(a, key)) return click(a)
  if (s === 'title' && key === 'KeyQ') {
    a.dailyReturn = a.cursor
    a.dailyCard = dailyTicket()
    open(a, 'daily')
    return click(a)
  }
  if (s === 'over' && (key === 'KeyQ' || key === 'feedback') && pairResults(a)) {
    if (a.age > 0.3) {
      a.showPair = !a.showPair
      a.ridePage = 0
      a.bounds = []
      click(a)
    }
    return
  }
  if (s === 'play') {
    if (key === 'Escape' || key === 'KeyP') pause(a)
    return
  }
  if (s === 'draft' && Number.isInteger(index) && g.m[g.choices[index]?.id]) return
  if ((s === 'skins' || s === 'skinGrid') && a.fitting.preview) {
    a.fitting.preview = false
    a.bounds = []
    click(a)
    return
  }
  if (Number.isInteger(index)) a.cursor = index
  if (s === 'draft' && (key === 'ArrowUp' || key === 'KeyW') && sidingOffer(g)) {
    g.boardSiding = !g.boardSiding
    checkpoint(a)
    click(a)
    return
  }
  if (key === 'ArrowDown' || key === 'KeyS' || key === 'ArrowUp' || key === 'KeyW') {
    const dir = key === 'ArrowUp' || key === 'KeyW' ? -1 : 1
    if (s === 'book' && a.fusionPage) a.swapPart = false
    if (s === 'skins') a.cursor = moveShop(a.fitting, a.cursor, 0, dir)
    else if (s === 'skinGrid') a.cursor = moveTile(a.fitting.category, a.cursor, 0, dir)
    else a.cursor = (a.cursor + n + dir) % n
    if (s === 'draft') a.cursor = freeTicket(g, a.cursor, dir)
    click(a)
    return
  }
  let k = a.cursor,
    row = items[k],
    back = key === 'Escape' || key === 'Backspace',
    ok = key === 'Enter' || key === 'Space' || key === 'click'
  const sideways =
    key === 'ArrowLeft' || key === 'KeyA' ? -1 : key === 'ArrowRight' || key === 'KeyD' ? 1 : 0
  if (s === 'daily') {
    if (ok) return launchDaily(a, a.dailyCard, k === 1)
    if (back) open(a, 'title', a.dailyReturn || 0)
    else if (sideways) a.cursor = 1 - k
    else return
    return click(a)
  }
  if (s === 'skinGrid') {
    const fit = a.fitting
    const label = fit.category
    if (back || ok) {
      if (ok && !equipSkin(fit, label, row)) return click(a, 'warning')
      open(a, 'skins', skinRows.indexOf(label))
    } else if (sideways) a.cursor = moveTile(label, k, sideways, 0)
    else if (key === 'KeyX' && testGun(label))
      fit.weapon = ((fit.weapon || 0) + 1) % gunList.length
    else if (['KeyB', 'KeyQ', 'pilot1', 'pilot2'].includes(key)) editSkin(fit, label, key, 0)
    else return
    click(a)
    return
  }
  if (s === 'skins') {
    if (sideways && row !== 'Outfit') {
      if (row !== 'Save') {
        a.cursor = moveShop(a.fitting, k, sideways, 0)
        click(a)
      }
    } else if (ok && key !== 'Space' && skinItems(row)) {
      browseSkins(a, row)
      click(a)
    } else if (back || key === 'Space' || (ok && row === 'Save')) {
      if (!back) {
        a.wardrobe = enforce(a.fitting.rack, a.owned)
        a.opts.looks = equipped(a.wardrobe)
        save(a)
      }
      a.fitting = null
      open(a, ...a.ret)
      click(a, back ? 'select' : 'pickup')
    } else {
      const step = key === 'previousPart' ? -1 : key === 'nextPart' || ok ? 1 : sideways
      if (editSkin(a.fitting, row, key, step)) click(a)
    }
    return
  }
  const pilotKey =
    s === 'pause' &&
    (key === 'pilot1' ||
      (a.two && key === 'pilot2') ||
      (key === 'heirlooms' && g.heirlooms?.length))
  if (pilotKey || ((s === 'core' || s === 'pause') && key === 'KeyQ')) {
    a.inspectMutation = s === 'pause'
    a.mixPage = false
    a.fromMutation = [s, k]
    if (a.inspectMutation) a.mutations = g.players.map((p) => carried(p)[0] || 'plain')
    const second = a.rule === 3 && a.seconds?.length < a.cores?.length
    a.mutantPilot = a.inspectMutation ? Number(key === 'pilot2') : a.cores.length - Number(second)
    const gear = a.inspectMutation && pathFor(g.players[a.mutantPilot])
    open(a, 'mutant', gear ? 0 : Math.max(0, mutationKeys.indexOf(a.mutations[a.mutantPilot])))
    if (key === 'heirlooms') {
      a.inspectRow = a.cursor
      open(a, 'vaultbook')
    }
    click(a)
    return
  }
  // A stop is already checkpointed. Pause over the pending decision
  // without accepting it, replaying its rewards or starting a new leg.
  if ((back || key === 'KeyP') && ['draft', 'signal', 'prize', 'evolve', 'heirloom', 'splice'].includes(s)
      && !(back && s === 'splice' && a.mixPage)) {
    a.pausedStop = [s, k, s === 'splice' && a.mixPage]
    open(a, 'pause')
    click(a)
    return
  }
  if (s === 'evolve') {
    if (sideways) {
      a.cursor = (k + sideways + n) % n
      click(a)
    } else if (ok && a.age >= 0.18 && evolveGun(g, k)) {
      click(a, 'pickup')
      continueStop(a, false)
    }
    return
  }
  if (s === 'splice' && (key === 'KeyB' || (back && a.mixPage))) {
    a.mixPage = !a.mixPage
    click(a)
    return
  }
  if (s === 'splice' || s === 'heirloom') {
    if (sideways) {
      a.cursor = (k + sideways + n) % n
      click(a)
    } else if (a.age >= 0.18 && (ok || (s === 'splice' && key === 'KeyX'))) {
      const accepted = s === 'splice' ? takeSpecimen(g, ok ? k : -1) : claimHeirloom(g, k)
      if (accepted) {
        click(a, 'pickup')
        continueStop(a)
      }
    }
    return
  }
  if (s === 'vaultbook') {
    if (back || ok || key === 'KeyX') open(a, 'mutant', a.inspectRow)
    else if (key === 'KeyQ' && n > 3) a.cursor = k < 3 ? 3 : 0
    else if (sideways) a.cursor = (k + sideways + n) % n
    click(a)
    return
  }
  if (s === 'mutant') {
    if (a.inspectMutation && key === 'click' && Number.isInteger(index)) {
      click(a)
      return
    }
    if (a.inspectMutation && key === 'KeyX' && g.heirlooms?.length) {
      a.inspectRow = k
      open(a, 'vaultbook')
      click(a)
      return
    }
    if ((a.inspectMutation && sideways) || (key === 'KeyB' && k !== 0)) {
      a.mixPage = !a.mixPage
      click(a)
      return
    }
    if (a.inspectMutation && a.two && key === 'KeyQ') {
      a.mutantPilot = 1 - a.mutantPilot
      a.cursor = pathFor(g.players[a.mutantPilot])
        ? 0 : Math.max(0, mutationKeys.indexOf(a.mutations[a.mutantPilot]))
    } else if (back || ok) {
      if (ok && !a.inspectMutation) a.mutations[a.mutantPilot] = mutationKeys[k]
      open(a, ...a.fromMutation)
    } else return
    click(a, ok && !a.inspectMutation ? 'pickup' : 'select')
    return
  }
  if (s === 'title' && (key === 'KeyX' || (ok && row === 'Boss practice'))) {
    a.practiceReturn = a.cursor
    open(a, 'finals')
    click(a)
    return
  }
  if (s === 'finals') {
    if (back) open(a, 'title', a.practiceReturn || 0)
    else if (key === 'KeyX') a.practiceDuo = !a.practiceDuo
    else if (key === 'KeyB') a.practiceSlow = !a.practiceSlow
    else if (key === 'KeyR' && midbosses.includes(practiceBosses[k]))
      a.practiceLeg = practiceLegs[(practiceLegs.indexOf(a.practiceLeg) + 1) % practiceLegs.length]
    else if (key === 'KeyQ' || sideways)
      a.drill = (a.drill + drills.length + (sideways || 1)) % drills.length
    else if (ok) enterPractice(a, practiceBosses[k])
    click(a)
    return
  }
  if (s === 'over' && key === 'KeyX' && !g.practice && a.lastFinal && a.age > 0.3) {
    a.practiceReturn = 0
    enterPractice(a, g.job, a.lastFinal)
    return
  }
  if (s === 'signal') {
    if (sideways) {
      a.cursor = (3 + k + sideways) % 3
      click(a)
    }
    if (ok && a.age > 0.22 && decide(g, k)) {
      click(a)
      continueStop(a)
    }
    return
  }
  if (s === 'journal') {
    if (back || ok || key === 'KeyR') open(a, ...a.fromJournal)
    else if (key === 'older' || key === 'newer') {
      const last = g.journal.length - 1
      const page = Math.floor(Math.min(k, last) / 6)
      const pages = Math.ceil(g.journal.length / 6)
      a.cursor = ((page + pages + (key === 'older' ? -1 : 1)) % pages) * 6
    } else if (key === 'KeyX') {
      a.freightPreview = true
      a.cursor = g.journal?.length || 0
    } else if (sideways && row === 'Hot freight') {
      a.freightPage = ((a.freightPage || 0) + sideways + cargoPages) % cargoPages
    } else if (sideways) a.cursor = (n + k + sideways) % n
    click(a)
    return
  }
  const freight = s === 'pause' && (key === 'KeyX' || key === 'freight') && !g.practice
  if (freight || (key === 'KeyR' && ['pause', 'draft', 'over'].includes(s))) {
    a.fromJournal = [s, k]
    a.freightPreview = freight
    a.freightPage = 0
    const calls = g.journal?.length || 0
    open(a, 'journal', freight ? calls : Math.max(0, calls - 1))
    click(a)
    return
  }
  if (s === 'prize') {
    if (sideways) {
      a.cursor = 1 - k
      click(a)
    }
    if (ok && a.age > 0.2) {
      claim(g, k)
      continueStop(a)
    }
    return
  }
  if (key === 'KeyB' && ['pause', 'draft', 'records'].includes(s)) {
    a.previous = [s, k, a.tab]
    a.tab = 0
    open(a, 'book')
    click(a)
    return
  }
  if (s === 'book') {
    if (key === 'KeyX' || (back && a.fusionPage)) {
      if (a.fusionPage) {
        a.fusionPage = false
        a.cursor = a.partRow
      } else {
        a.partRow = k
        a.fusionPage = true
        a.swapPart = false
        a.cursor = Math.max(
          0,
          fusionList(g).findIndex(([l, r]) => l === row || r === row),
        )
      }
    } else if (back || key === 'KeyB') {
      let [screen, j, t] = a.previous
      a.tab = t
      open(a, screen, j)
    } else if (sideways && a.fusionPage) {
      a.swapPart = !a.swapPart
    } else if (sideways) {
      const n = groups(a).length
      a.tab = (a.tab + sideways + n) % n
      a.cursor = 0
    } else if (ok && g && !g.practice && !g.daily && rank(a.prof) >= 1 && !g.m[row]) {
      g.pin = g.pin === row ? null : row
      if (a.check) {
        a.check.pin = g.pin
        saveRun(a, JSON.stringify(a.check))
      }
    }
    click(a)
    return
  }
  if (s === 'records' && ['KeyI', 'KeyO'].includes(key)) {
    backup(a, key, save)
    return
  }
  if (s === 'records' && a.tab >= 3 && ok) {
    if (a.tab === 4 && canHunt(a.prof, row)) {
      a.opts.rematch = a.opts.rematch === row ? null : row
      save(a)
      click(a, 'pickup')
    } else click(a, 'warning')
    return
  }
  if (s === 'records' && (sideways || /^tab:[0-4]$/.test(key))) {
    a.tab = sideways ? (a.tab + sideways + 5) % 5 : Number(key.slice(4))
    a.cursor = 0
    click(a)
    return
  }
  if (s === 'difficulty') {
    const fresh = newcomer(a.prof)
    const rideNow = k === 0 && (fresh ? ok : key === 'KeyQ')
    if (back) open(a, 'title', Number(!!a.check) + Number(a.two))
    else if (sideways) a.cursor = (k + n + sideways) % n
    else if (ok || rideNow || (key === 'KeyX' && k === 0 && fresh)) {
      if (!validDifficulty(k) || k > highestUnlocked(a.prof)) {
        click(a, 'warning')
        return
      }
      arm(a, k)
      if (rideNow) {
        // Give each seat a distinct weapon and power. Keep the seeded
        // part roll, so a fresh ride can feel different.
        const seats = a.two ? 2 : 1
        a.guns = ['rivet', 'scatter'].slice(0, seats)
        a.cores = coreKeys.slice(0, seats)
        a.rule = 0
        launch(a, a.seed, a.guns, starters(a, 'rivet')[0], true, a.opts.pup, {
          cores: a.cores, totalLegs: a.totalLegs, rematch: a.opts.rematch, firstStops: true,
        })
        return
      }
    } else return
    click(a)
    return
  }
  if (s === 'core') {
    const i = a.cores.length
    if (back) {
      if (i && a.rule === 3 && a.seconds.length === i) a.cursor = coreKeys.indexOf(a.seconds.pop())
      else if (i) a.cursor = coreKeys.indexOf(a.cores.pop())
      else {
        open(a, 'arm', gunList.indexOf(a.guns.pop()))
        a.roll = Math.max(0, starters(a, gunList[a.cursor]).indexOf(a.starter))
      }
    } else if (sideways && !i) {
      const n = rules.filter(([, need]) => need <= rank(a.prof)).length
      a.rule = (a.rule + n + sideways) % n
    } else if (ok) {
      let second = a.rule === 3 && a.seconds.length < i
      if (!hasCore(a.prof, k) || (second && a.cores[i - 1] === coreKeys[k])) {
        click(a, 'warning')
        return
      }
      if (second) a.seconds.push(coreKeys[k])
      else a.cores.push(coreKeys[k])
      if (
        a.cores.length === a.guns.length &&
        (a.rule !== 3 || a.seconds.length === a.cores.length)
      ) {
        launch(a, a.seed, a.guns, a.starter)
        return
      }
      a.cursor = (k + 1) % 3
    }
    click(a)
    return
  }
  if (s === 'arm' && sideways) {
    if (a.guns.length) return
    const n = starters(a, gunList[k]).length
    a.roll = ((a.roll % n) + n + sideways) % n
    click(a)
    return
  }
  if (s === 'arm' && key === 'KeyX') {
    a.opts.pup = (a.opts.pup + 1) % (companions(a.prof.mail) + 1)
    click(a)
    save(a)
    return
  }
  if (s === 'arm' && key === 'KeyQ') {
    a.totalLegs = a.totalLegs === 10 ? 24 : 10
    click(a)
    return
  }
  if (s === 'draft') {
    if (a.age < 0.17) return
    if (sideways) {
      a.cursor = freeTicket(g, k + sideways, sideways)
      click(a)
    }
    if (key === 'KeyQ') {
      reroll(g)
      a.cursor = freeTicket(g, k)
      checkpoint(a)
    }
    if (key === 'KeyX') {
      extra(g, k)
      a.cursor = freeTicket(g, k)
      checkpoint(a)
      save(a)
    }
    if (ok && !g.m[g.choices[k].id]) board(a, k)
    return
  }
  if (s === 'options' && k < 6 && !back) {
    const name = ['music', 'fx', 'calm', 'assist', 'contrast', 'fullStops'][k]
    if (k < 2 && (key === 'quieter' || key === 'louder')) {
      const change = key === 'quieter' ? -1 : 1
      a.opts[name] = Math.min(10, Math.max(0, a.opts[name] + change))
    } else if (k < 2 && /^set:(10|[0-9])$/.test(key)) a.opts[name] = Number(key.slice(4))
    else if (k >= 2 && (key === 'set:0' || key === 'set:1')) a.opts[name] = key === 'set:1'
    else if (ok || sideways) {
      if (k < 2) a.opts[name] = (a.opts[name] + (sideways || 1) + 11) % 11
      else a.opts[name] = !a.opts[name]
    } else return
    save(a)
    click(a)
    return
  }
  if (s === 'title' && ok) {
    if (row === 'Continue') {
      restore(a)
      click(a, 'start')
      return
    }
    if (row === 'Ride solo' || row === 'Local co-op') {
      if (a.check) {
        a.requestTwo = row === 'Local co-op'
        open(a, 'replace')
      } else pickDifficulty(a, row === 'Local co-op')
    } else {
      a.tab = 0
      a.ret = ['title', k]
      if (row === 'Skins') a.fitting = {
        pilot: a.wardrobe.cover, rack: wardrobe(a.wardrobe), owned: a.owned,
      }
      open(a, row === 'Career' ? 'records' : row.toLowerCase())
    }
    click(a)
    return
  }
  if (s === 'replace' && (ok || back)) {
    if (back) open(a, 'title', a.requestTwo ? 2 : 1)
    else if (k === 0) restore(a)
    else pickDifficulty(a, a.requestTwo)
    click(a)
    return
  }
  if (s === 'arm' && ok) {
    const id = gunList[k]
    if (!unlocked(a.prof, id)) {
      click(a, 'warning')
      return
    }
    const pool = starters(a, id)
    if (!a.guns.length) a.starter = pool[a.roll % pool.length]
    a.guns.push(id)
    if (a.guns.length === (a.two ? 2 : 1)) {
      open(a, 'core')
      click(a)
    } else {
      a.cursor = k === 0 ? 1 : 0
      click(a)
    }
    return
  }
  if (s === 'arm' && back) {
    if (a.guns.length) {
      a.cursor = gunList.indexOf(a.guns.pop())
      a.roll = Math.max(0, starters(a, gunList[a.cursor]).indexOf(a.starter))
    } else open(a, 'difficulty', a.difficulty)
    click(a)
    return
  }
  if ((s === 'controls' || s === 'options' || s === 'records') && (ok || back)) {
    open(a, ...a.ret)
    click(a)
    return
  }
  if (s === 'pause' && (ok || back)) {
    if (back || k === 0) resume(a)
    else if (g.daily && k === 3) open(a, 'confirm')
    else if (g.practice && k === 3) enterPractice(a, g.job, JSON.parse(a.practiceStart))
    else if (g.practice && k === 4) exitPractice(a)
    else if (k === 3) {
      save(a)
      // Verify the persisted pair after retrying any pending checkpoint.
      // Do not replace a departure with a half-completed combat frame.
      if (!a.offline && checkSaves(a)) {
        a.g = null
        open(a, 'title')
      } else return click(a, 'warning')
    } else if (k === 4) open(a, 'confirm')
    else {
      a.ret = ['pause', k]
      open(a, row.toLowerCase())
    }
    click(a)
    return
  }
  if (s === 'confirm' && (ok || back)) {
    if (back) open(a, 'pause', g.daily ? 3 : 4)
    else if (k === 0) resume(a)
    else if (g.daily) {
      a.g = null
      open(a, 'title')
    } else if (discardRun(a)) {
      a.g = null
      a.check = null
      open(a, 'title')
    } else {
      open(a, 'pause', 4)
      click(a, 'warning')
      return
    }
    click(a)
    return
  }
  if (s === 'over' && (ok || back) && a.age > 0.3) {
    if (g.daily && !back && k !== 2) {
      if (k === 0) return launchDaily(a, g.daily, g.players.length === 2)
      a.dailyCard = dailyTicket()
      a.g = null
      open(a, 'daily', Number(a.two))
      return click(a)
    }
    if (g.practice) {
      if (!back && k === 0) enterPractice(a, g.job, JSON.parse(a.practiceStart))
      else exitPractice(a, back || k === 2)
      return
    }
    if (back || row === 'Title') {
      a.g = null
      open(a, 'title')
      click(a)
      return
    }
    if (row === 'Retry boss') {
      restore(a)
      click(a, 'start')
      return
    }
    if (k === 1 && loopRide(g)) {
      dress(g, a.opts.looks)
      a.lastFinal = null
      open(a, 'play')
      checkpoint(a)
      save(a)
      return
    }
    const original = g.origin || g
    if (row === 'New ride') pickDifficulty(a, a.two)
    else
      launch(
        a,
        original.seed,
        g.initialKit || g.players.map((p) => p.gun),
        g.starter,
        original.intro,
        g.startPup,
        {
          mutations: g.players.map((p) => p.mutation),
          cores: g.players.map((p) => p.core),
          seconds: g.players.map((p) => p.second),
          rule: g.rule,
          totalLegs: total(g),
          firstStops: original.firstStops,
          rematch: original.rematch,
          expressPast: g.expressPast ?? [],
        },
      )
  }
}
export function tick(a, commands = [], boarding = false) {
  a.t += 1 / 60
  a.age += 1 / 60
  const g = a.g
  if (a.screen !== 'play' || boarding) return
  // Give a new crew the platform until someone acts. Looking around,
  // a held menu confirm and a partner reading their keys cost no time.
  // Run the very first command through the usual fixed step immediately.
  if (atDeparture(g, commands)) {
    g.boardingTime = (g.boardingTime || 0) + 1 / 60
    return
  }
  if (g.practice && !g.clock) {
    const early = midbosses.includes(g.job)
    if (!early && a.drillAttempt) g.attempt = a.drillAttempt
    // The first replay retains the real departure, including its exact
    // random stream. A retry only advances the rival's private choices.
    if (early && a.earlyAttempt) for (const e of g.foes) if (e.boss) e.decision = a.earlyAttempt
  }
  const hadGuardian = !!g.guardian
  step(g, commands)
  if (g.daily) {
    if (g.mode === 'draft') {
      planStop(g)
      return continueStop(a)
    }
    if (g.mode === 'dead' || g.mode === 'win') {
      finishDaily(a.prof, g)
      save(a)
      open(a, 'over')
    }
    return
  }
  if (g.practice) {
    if (g.mode === 'draft') g.mode = 'win'
    if (g.mode === 'dead' || g.mode === 'win') open(a, 'over')
    return
  }
  if (!hadGuardian && g.guardian && rulesFor(g).retries) checkpoint(a)
  if (g.profile !== a.prof && bossFight(g) && (g.dirty || g.mode !== 'play'))
    reconcileAttempt(g, a.prof)
  if (g.newPup) {
    a.opts.pup = g.newPup
    g.newPup = 0
  }
  if (g.letterCredited && !a.check?.letterCredited && a.check) {
    a.check.letterCredited = true
    saveRun(a, JSON.stringify(a.check))
  }
  if (g.mode === 'draft') {
    if (!a.opts.fullStops) planStop(g)
    return continueStop(a)
  }
  if (g.dirty) save(a)
  if (g.mode === 'dead' || g.mode === 'win') {
    // Spend the retry at defeat so reloading the saved departure cannot
    // refresh Normal's single chance. Practice never reaches this branch.
    a.lastFinal =
      bossFight(g) && a.check?.mode === 'play' && a.check.seed === g.seed &&
      a.check.level === g.level && a.check.job === g.job &&
      (!g.guardian || a.check.guardian?.name === g.guardian.name) ? a.check : null
    const finale = g.singleFinale && !g.loop && (g.job === 'boss' || g.job === 'ghost')
    const retries = finale ? 0 : rulesFor(g).retries
    if (a.lastFinal && g.mode === 'dead' && (g.bossRetries || 0) < retries) {
      if (Number.isFinite(retries)) {
        a.check.bossRetries = (g.bossRetries || 0) + 1
        saveRun(a, JSON.stringify(a.check))
      }
    } else {
      a.check = null
      saveRun(a, 'null')
    }
    open(a, 'over')
  }
}
