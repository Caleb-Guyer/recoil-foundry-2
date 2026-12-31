import { readyCrew } from './boss-checkpoint.js'
import { spotScore } from './spotter.js'
import { setupContraband } from './contraband.js'
import { setupNightCrew } from './night-crew.js'
import { setupRareEvent } from './rare-events.js'
import { setupLoopBoss } from './loop-boss.js'
import { setupConductor } from './conductor.js'
import { startNightShift } from './night-shift.js'
import { setupOddities } from './oddities.js'
import { setupWorldEvents } from './world-events.js'
import { discover } from './dispatches.js'
import { setupApproach } from './final-approach.js'
import { leadIn, setupStrike } from './rival-strike.js'
import { setupForeman } from './foreman.js'
import { guideOpeningDeal, pairHint } from './pairing.js'
import { learning, openingCars, earlyTrack } from './onboarding.js'
import { expressTier, finishDifficulty, validDifficulty } from './difficulty.js'
import { setupSpecimen, openSpecimens } from './specimens.js'
import { setupHeirlooms, spoilsFor } from './heirlooms.js'
import { setupEvolutions, evolved, evolutions } from './evolutions.js'
import { setupSidings, finishSiding, sidingOffer } from './sidings.js'
import { starters as samples, setupMutations, mutationKeys } from './mutations.js'
import { preparePressure, tier, veteran } from './pressure.js'
import { setupFreight, waybills, loadCargo, nextEvolution } from './freight.js'
import { startPursuit } from './pursuit.js'
import { canHunt } from './catalog.js'
import { prepareIncident } from './incidents.js'
import { spoilsHooks } from './spoils.js'
import {
  signalHooks,
  eventStart,
  settle,
  itinerary,
  signal,
  extraCost,
  rollCost,
} from './signals.js'
import { clearTrails } from './instinct.js'
import { setupArea, roster, floorPlan } from './areas.js'
import { outside } from './outsiders.js'
import { beasts } from './bestiary.js'
import { midbosses, pull } from './catalog.js'
import { trophies, trophyHooks } from './trophies.js'
import { coreHooks, cores } from './cores.js'
import { weaponHooks } from './weaponry.js'
import { pathHooks } from './gun-paths.js'
import { relicHooks } from './relics.js'
import { total, coreKeys, hasCore, ranks, rank, training, specialties, success } from './catalog.js'
import { setupTrack } from './track.js'
import {
  sample,
  pick,
  deal,
  unlocked,
  mods,
  allBosses as bosses,
  loopBosses,
  length,
  scenes,
  guns,
  fusions,
} from './catalog.js'
import { mint, gold, cream, red, clamp } from './ink.js'
export const deck = 244
export function sound(g, name, x = g.cam + 256, n = 1) {
  g.sounds.push([name, clamp((x - g.cam - 256) / 285, -1, 1), n])
}
export function effect(g, type, x, y, col = mint, n = 1, dur = 0.28, x2 = 0, y2 = 0) {
  g.fx.push({ type, x, y, col, n, dur, life: dur, x2, y2 })
}
export const pop = (g, x, y, msg, col = gold) => effect(g, 'msg', x, y, col, msg, 0.91)
export const burst = (g, x, y, col = gold, n = 8) => effect(g, 'burst', x, y, col, n, 0.34)
export function impact(g, power, stop = 0) {
  g.shake = Math.max(g.shake, power)
  g.freeze = Math.max(g.freeze, stop)
}
export function record(g, key, n = 1, max = false) {
  let p = g.profile,
    a = Object.keys(guns).filter((k) => !unlocked(p, k))
  const before = coreKeys.map((id, i) => hasCore(p, i))
  p[key] = max ? Math.max(p[key], n) : p[key] + n
  for (let k of a)
    if (unlocked(p, k)) {
      g.unlock.push(k)
      g.toast = guns[k][0] + ' unlocked'
      g.toastT = 2.7
      sound(g, 'pickup')
    }
  for (const [i, id] of coreKeys.entries())
    if (!before[i] && hasCore(p, i)) {
      g.unlock.push(id)
      g.toast = cores[id][0] + ' unlocked'
      g.toastT = 2.7
      sound(g, 'pickup')
    }
  g.dirty = true
}
function player(id, gun) {
  return { id, gun, hp: 7, max: 7, air: 0, kicks: 0, kills: 0, jumps: 0, shield: 0, revived: false }
}
function spawn(p, x) {
  delete p.downAt
  delete p.liftTrial
  delete p.coast
  Object.assign(p, {
    x,
    y: 234,
    vx: 0,
    vy: 0,
    angle: 0,
    launchAngle: null,
    rearAngle: null,
    facingAim: false,
    face: 1,
    ground: true,
    stand: null,
    drop: 0,
    dropGrace: 0,
    downNext: false,
    jumpBuf: 0,
    fireBuf: 0,
    kickBuf: 0,
    kickHeld: false,
    specialHeld: false,
    springs: 2,
    chargeTime: 0,
    dry: 0,
    specialQueued: false,
    fireHeld: false,
    dropQueued: false,
    coyote: 0.1,
    takeoff: 0,
    cut: false,
    ready: 0,
    dash: 0,
    trail: 0,
    hit: 0,
    fireAnim: 0,
    flash: 0,
    dashCD: 0,
    foot: 0,
    boost: 0,
    slam: false,
    inv: 0,
    revive: 0,
    ram: 0,
    jet: 0,
    shots: 0,
    airJump: 0,
    target: 0,
  })
}
// The workbench can predict the first panorama with a private RNG. Draw
// the boss lineup with the same sequence for both the forecast and launch.
export function drawOpening(g, intro, rematch) {
  const mids = midbosses.slice()
  g.firstBoss = intro ? pick(g, mids.slice(3)) : pick(g, mids)
  if (canHunt(g.profile, rematch)) {
    g.rematch = rematch
    g.firstBoss = g.rematch
  }
  mids.splice(mids.indexOf(g.firstBoss), 1)
  g.secondBoss = pull(g, mids)
  g.thirdBoss = pull(g, mids)
  return intro ? 0 : pick(g, [0, 5, 1, 7, 8, 9, 10, 11, 12, 13])
}
export function start(
  seed,
  loadout,
  profile,
  challenge = false,
  intro = profile.runs === 0,
  opts = {},
) {
  const difficulty = challenge ? 3 : validDifficulty(opts.difficulty) ? opts.difficulty : 2
  let g = {
    seed,
    rng: seed,
    intro,
    challenge: difficulty === 3,
    difficulty,
    firstStops: opts.firstStops === true,
    level: 0,
    totalLegs: opts.totalLegs === 10 ? 10 : length,
    rule: opts.rule || 0,
    rivalArmor: opts.rivalArmor === true && loadout.length === 2,
    startXP: profile.xp,
    xpGain: 0,
    sideCount: 0,
    pin: null,

    profile,
    players: loadout.map((k, i) => player(i, k)),
    score: 0,
    scrap: 0,
    chain: 0,
    best: 0,
    chainT: 0,
    kills: 0,
    kicks: 0,
    time: 0,
    m: {},
    sounds: [],
    toast: '',
    toastT: 0,
    unlock: [],
    path: [],
    mode: 'play',
    dirty: true,
    freeRoll: 1,
    bonus: false,
  }
  const opening = drawOpening(g, intro, opts.rematch)
  g.line = {}
  g.journal = []
  g.stops = itinerary(seed, g.totalLegs)
  g.initialKit = g.players.map((p) => p.gun)
  for (let p of g.players) {
    p.mutation = mutationKeys.includes(opts.mutations?.[p.id]) ? opts.mutations[p.id] : 'plain'
    loadCargo(g, samples[p.mutation])
    p.core = opts.cores?.[p.id] || coreKeys[p.id]
    if (g.rule === 3)
      p.second = opts.seconds?.[p.id] || coreKeys[(coreKeys.indexOf(p.core) + 1) % 6]
    if (g.rule === 1) p.hp = p.max = 3
  }
  if (opts.starter) fit(g, opts.starter)
  profile.runs++
  stage(g, {
    scene: opening,
    mod: 'normal',
    job: intro ? 'locks' : pick(g, ['bounty', 'locks', 'power', 'rescue', 'rookery']),
  })
  return g
}
// A loop is the same ride. Keep the real pilots, gear, economy, danger
// clock and the scout's memory. Only route-specific promises expire here.
export const canLoop = g => g?.mode === 'win' && !g.practice && !g.daily && g.level === total(g) &&
  (g.job === 'boss' || g.job === 'ghost' || (g.loop && g.job === 'conductor'))

// Forecast the next landscape without advancing the current route's RNG.
// Use the same seed and opening draws when the crew actually boards.
const loopSeed = (seed, loop) => 100000 + ((seed + loop * 364771) % 900000)
function returnScene(g, previous) {
  const opening = drawOpening(g, false)
  return opening === previous ? (previous + 5) % scenes.length : opening
}
export function nextLoopScene(g) {
  const rng = loopSeed(g.origin?.seed ?? g.seed, (g.loop || 0) + 1)
  return returnScene({ rng, profile: g.profile }, g.path[0].scene)
}

export function loopRide(g) {
  if (!canLoop(g)) return false
  g.origin ??= { seed: g.seed, intro: g.intro, firstStops: g.firstStops, rematch: g.rematch }
  g.loop = (g.loop || 0) + 1
  g.profile.loopRank = Math.max(1, g.profile.loopRank || 0)
  g.pursuers = [...new Set([...g.path.map(t => t.job).filter(id => midbosses.includes(id)),
    ...(g.pursuers || [])])]
  const last = g.firstBoss
  const scene = g.path[0].scene
  const carry = ['pilot','nurse','hunt','decoy','storm','sky','union','mortar','lance',
    'reverse','stop','thief','nextCart','wild','due']
  g.line = Object.fromEntries(Object.entries(g.line).filter(([k]) => carry.includes(k)))
  // Retain permanent finds and at most one record per ongoing contract.
  const kept = new Map()
  for (const row of g.journal) {
    if (['cache','current','discovery','outlaw'].includes(row.id) || (g.line[row.key] && carry.includes(row.key)))
      kept.set(row.id + '/' + row.key, row)
  }
  g.journal = [...kept.values()]
  g.seed = g.rng = loopSeed(g.origin.seed, g.loop)
  g.level = 0
  g.path = []
  g.unlock = []
  g.choices = []
  g.stops = itinerary(g.seed, total(g))
  g.seenOffers = []
  g.firstStops = g.intro = false
  g.rematch = g.signal = g.prize = g.chest = null
  g.fittedPair = null
  g.lastSample = g.nextPin = 0
  delete g.offeredPass
  delete g.lastShop
  delete g.lastDecision
  delete g.clearedTier
  const opening = returnScene(g, scene)
  const hawkFirst = last === 'kiln' || (last !== 'kestrel' && (g.seed & 1))
  g.firstBoss = hawkFirst ? 'kestrel' : 'kiln'
  g[total(g) === 10 ? 'secondBoss' : 'thirdBoss'] = hawkFirst ? 'kiln' : 'kestrel'
  // A switch thief cannot trade away the two return bosses.
  for (const leg of Object.keys(g.stops)) if (g.stops[leg] === 'switch')
    g.stops[leg] = ['time','hunt','cannon','stow','weather','cross','mail','shop']
      .find(id => !Object.values(g.stops).includes(id))
  g.nightDeck = null
  g.nightAt = 0
  g.toast = 'Loop ' + g.loop + ' / The rivals are back'
  g.toastT = 2.5
  if (g.rule !== 2) for (const p of g.players) p.hp = p.max
  stage(g, {
    scene: opening,
    job: pick(g, ['bounty', 'power', 'rookery', 'rescue', 'heist']),
    mod: pick(g, ['fast','frost','spring','light']),
    raid: pick(g, g.pursuers),
  })
  return true
}
const stats = (index) =>
  Object.fromEntries(
    Object.entries({ ...outside, ...beasts }).map(([key, row]) => [key, row[index]]),
  )
export const hpTable = {
  kestrel: 1200,
  kiln: 1300,
  conductor: 1600,
  ...stats(2),
  ghost: 3050,
  wasp: 40,
  hound: 48,
  gunner: 76,
  mole: 50,
  kite: 60,
  bull: 119,
  lock: 96,
  coil: 72,
  can: 20,
  baron: 1600,
  twins: 1200,
  boss: 3760,
  marshal: 1700,
}
export const radii = {
  kestrel: 21,
  kiln: 25,
  conductor: 22,
  ...stats(3),
  ghost: 41,
  wasp: 11,
  hound: 12,
  gunner: 12,
  mole: 11,
  kite: 13,
  bull: 17,
  lock: 15,
  coil: 14,
  can: 9,
  baron: 44,
  twins: 26,
  boss: 51,
  marshal: 32,
}
export const objects = ['lock', 'coil', 'can']
export function addFoe(g, kind, x, y, elite = false, idx = 0) {
  let boss = bosses.includes(kind),
    object = objects.includes(kind),
    r = radii[kind],
    fly = beasts[kind]?.[4] ?? ['wasp', 'kite'].includes(kind)
  let ground =
    beasts[kind]?.[5] ??
    (kind === 'hound' ? 235 : kind === 'mole' ? 236 : kind === 'bull' ? 231 : 232)
  y = y ?? (fly ? pick(g, [76, 100, 136, 152]) : ground)
  let max = Math.ceil(
    hpTable[kind] *
      (elite ? 2.3 : 1) *
      (g.players.length === 2 ? (boss ? 1.58 : 1.26) : 1) *
      (g.mod === 'hard' && !object ? 1.38 : 1) *
      (boss ? 1 + 0.11 * (g.level - 2) : object ? 1 : 1 + 0.085 * (g.level - 1)),
  )
  let e = {
    uid: ++g.uid,
    veteran: !object && !boss && veteran(g, g.uid),
    kind,
    x,
    y,
    home: x,
    base: y,
    id: idx,
    hp: max,
    max,
    r: elite ? r * 1.25 : r,
    elite,
    boss,
    object,
    fly,
    ground,
    vx: 0,
    vy: 0,
    face: -1,
    angle: Math.PI,
    wind: 0,
    open: 0,
    phase: 0,
    time: sample(g) * 3,
    cd: boss ? 0.95 + idx * 0.65 : 0.59 + sample(g) * 0.88,
    mark: 0,
    flash: 0,
    ice: 0,
    burn: 0,
    ram: 0,
    mode: 'idle',
    awake: boss || object,
    hot: 0,
    active: 0,
    warn: 0,
    hitT: 0,
  }
  g.foes.push(e)
  return e
}
const plans = [
  [
    [64, 180, 81],
    [179, 118, 70],
    [320, 178, 93],
    [336, 62, 63],
  ],
  [
    [17, 133, 88],
    [135, 189, 65],
    [256, 146, 90],
    [350, 84, 77],
  ],
  [
    [32, 181, 117],
    [136, 62, 64],
    [216, 125, 109],
    [365, 186, 75],
  ],
  [
    [68, 160, 63],
    [146, 94, 103],
    [282, 183, 136],
  ],
  [
    [30, 184, 81],
    [159, 123, 109],
    [304, 62, 89],
    [385, 172, 55],
  ],
  [
    [18, 94, 75],
    [180, 167, 85],
    [310, 106, 122],
  ],
  [
    [19, 180, 56],
    [98, 130, 76],
    [208, 67, 68],
    [306, 128, 50],
    [370, 184, 72],
  ],
  [
    [40, 129, 120],
    [162, 182, 66],
    [275, 118, 55],
    [363, 65, 70],
  ],
]
const arenas = {
  kraken: [
    [22, 184, 74],
    [115, 140, 86],
    [243, 103, 75],
    [358, 178, 111],
  ],
  queen: [
    [35, 183, 91],
    [149, 109, 68],
    [283, 108, 67],
    [397, 183, 83],
  ],
  oracle: [
    [55, 173, 97],
    [206, 106, 101],
    [358, 174, 97],
  ],
  digger: [
    [34, 175, 48],
    [134, 122, 96],
    [283, 162, 86],
    [408, 109, 64],
  ],
  boss: [
    [25, 181, 83],
    [151, 123, 78],
    [269, 179, 76],
  ],
  marshal: [
    [18, 130, 88],
    [174, 180, 92],
    [324, 112, 100],
  ],
  baron: [
    [26, 183, 66],
    [135, 116, 70],
    [264, 169, 100],
    [401, 100, 73],
  ],
  twins: [
    [54, 169, 126],
    [190, 84, 97],
    [334, 169, 126],
  ],
  ghost: [
    [16, 159, 110],
    [146, 96, 75],
    [269, 182, 81],
    [381, 126, 112],
  ],
}
const fieldLayouts = [
  [
    [25, 181, 83],
    [151, 123, 78],
    [269, 179, 76],
    [392, 120, 85],
  ],
  [
    [16, 102, 87],
    [126, 161, 89],
    [247, 107, 102],
    [379, 185, 110],
  ],
  [
    [25, 180, 67],
    [140, 115, 102],
    [273, 116, 92],
    [397, 180, 85],
    [212, 62, 84],
  ],
  [
    [46, 161, 92],
    [155, 98, 73],
    [276, 169, 107],
    [445, 105, 56],
  ],
  [
    [12, 118, 81],
    [126, 184, 120],
    [274, 184, 110],
    [409, 118, 90],
    [195, 77, 109],
  ],
  [
    [56, 181, 96],
    [134, 96, 85],
    [290, 181, 85],
    [372, 103, 85],
  ],
]
export function pack(g, n = 4, wave = 0) {
  let kinds = roster(g, n, wave)
  for (let i = 0; i < n; i++) {
    const x = i % 2 === 0 ? 480 - i * 15 : 12 + i * 12
    let e = addFoe(g, kinds[i % kinds.length], x, null, wave === 2 && i === 0)
    e.cd += 0.65
    e.warn = 0.68
  }
}
// Called before boarding. The draft and the stage use the same eligibility
// check, including optional rivals and back-to-back boss destinations.
export function rebuildHP(g, job) {
  const earned =
    g.players.length === 2 &&
    (!g.challenge || g.totalLegs === 10) &&
    !g.rule &&
    !g.practice &&
    (midbosses.includes(g.path.at(-1)?.job) || loopBosses.includes(g.path.at(-1)?.job)) &&
    !bosses.includes(job)
  // Only two regular stops separate the Express rivals. Overtime pays
  // a smaller repair there, shown on the ticket before boarding.
  if (!earned) return 0
  return g.challenge ? 1 : 8
}

// Reuse each car's three coins as a line through the jump. The deck
// challenge and its reward should never suggest opposite routes.
function openingRoute(g, count) {
  const bridge = g.job === 'bridge'
  // Introduce one floor hazard at a time. Leave a run-out after each
  // blade, including when stopping at a vault or racing the fire.
  const first = openingCars(g)
  // Keep the first co-op rehearsal clear and alternate hazards with
  // rests. The next stop teaches jumping the blade to reach a split.
  const paired = first && g.players.length === 2 && g.level === 4
  const machine = i => !first ? i % 3 !== 1 : paired ? i % 2 === 1 :
    g.level <= 3 ? i === 1 : i === 0 || i === 3 || (g.level === 5 && i === 2)
  const car = d => Math.floor(d.x / 448)
  g.track = g.track.filter(a => machine(car(a)))
  g.traps = g.traps.filter(a => !machine(car(a)) &&
    (!first || a.kind === 'spring' || (!paired && car(a) % 2 === 0)))
  for (let i = 0; i < count; i++) {
    const obstacle = g.track.find(a => car(a) === i) || g.traps.find(a => car(a) === i)
    if (!bridge && !obstacle) continue
    const x = bridge ? g.gaps[i].x + 48 : obstacle.x
    const coins = g.drops.filter(d => d.kind === 'coin' && car(d) === i)
    coins.slice(0, 3).forEach((d, j) => {
      d.x = x + (j - 1) * (bridge ? 55 : 46)
      d.y = (bridge ? 140 : 151) + (j === 1 ? 0 : 23)
    })
  }
}
function departure(g, card) {
  g.left = 8
  g.right = Math.min(504, (g.gates[0]?.x ?? Infinity) - 8)
  setupFreight(g)
  setupEvolutions(g)
  setupMutations(g)
  setupSidings(g, card)
  setupSpecimen(g)
  setupHeirlooms(g)
  setupOddities(g)
  setupContraband(g)
  setupWorldEvents(g)
  discover(g)
  // The first Easy roof is the same with custom gear. Reposition the
  // existing coins without changing any loot rolls or the optional bag.
  if (g.level === 1 && g.intro && g.job === 'locks' && (g.firstStops || earlyTrack(g))) {
    const coins = g.drops.filter(d => d.kind === 'coin' && d.x < 448)
    const arc = [[295, 136], [322, 97], [344, 82]]
    coins.slice(0, arc.length).forEach((d, i) => {
      ;[d.x, d.y] = arc[i]
    })
  }
  // Only Ride now staggers the optional discoveries.
  if (g.firstStops) {
    if (g.level === 1) g.specimen = null
    if (g.level < 3) g.freight = g.nextLocker = null
    if (g.level < 4) g.switchKey = null
  }
  setupApproach(g)
  const upcoming = leadIn(g)
  if (upcoming && !g.approach) {
    const { kind, ahead } = upcoming
    if (ahead <= 2) setupStrike(g, kind, ahead)
    // Express has just two stops to spare. A later car can carry
    // the weak spot once the opening volley is safely behind us.
    if (ahead === 3 || (ahead === 2 && total(g) === 10))
      g.foremanId = setupForeman(g, kind)?.uid
  }
  startNightShift(g)
  setupNightCrew(g)
  setupRareEvent(g)
}
export function stage(g, card) {
  clearTrails(g)
  const { scene, job, mod } = card
  const rebuild = rebuildHP(g, job)
  g.level++
  g.bossRetries = 0
  g.shotCursor = 0
  g.guardian = null
  g.loopBoss = g.conductor = null
  g.boardSiding = false
  g.signal = null
  if (g.line) g.line.free = false
  if (g.line?.mapRemaining > 0 && !bosses.includes(job)) g.line.mapRemaining--
  g.rng = (g.seed ^ Math.imul(g.level, 0x917e49bd)) >>> 0
  g.path.push({ scene, job, mod, raid: card.raid, part: card.id })
  let arena =
    bosses.includes(job) ||
    ['siege', 'relay', 'duel', 'salvo', 'tower', 'convoy', 'pulse', 'quarry'].includes(job)
  let count = arena
    ? 1
    : job === 'escape'
      ? g.level < 6
        ? 7
        : 10
      : g.level === 1
        ? 4
        : Math.min(7, 4 + Math.floor(g.level / 4))
  Object.assign(g, {
    mode: 'play',
    raid: card.raid || null,
    raidEvent: null,
    raidAt: 1.5,
    raidCount: 0,
    letterCredited: false,
    collectedMail: false,
    spent: 0,
    hitsTaken: 0,
    damageTaken: 0,
    repairCD: 0,
    spotter: null,
    spotPlays: 0,
    exitCalls: 0,
    legChain: 0,
    casts: 0,
    initialAir: g.profile.air,
    initialMail: g.profile.mail,
    brake: null,
    rivalStrike: null,
    foremanId: null,
    replacedPulse: false,
    show: null,
    showDone: false,
    rally: false,
    finale: null,
    wreckAt: null,
    nextWave: 3,
    holdTime: 0,
    post: null,
    scene,
    job,
    mod,
    arena,
    cam: 0,
    lift: 0,
    ceiling: arena || g.players.length > 1 ? 32 : -103,
    pupTime: 1,
    width: arena ? 512 : count * 448 + 80,
    clock: 0,
    boardingTime: 0,
    shake: 0,
    freeze: 0,
    uid: 0,
    foes: [],
    shots: [],
    enemy: [],
    wrecks: [],
    drops: [],
    tiles: [],
    gates: [],
    fx: [],
    blasts: [],
    delays: [],
    traps: [],
    gaps: [],
    track: [],
    chain: 0,
    chainT: 0,
    fire: -230,
    waves: 0,
    finish: 0,
    mortar: 2.4,
    salvoBeat: 0,
    lastSalvo: null,
    done: 0,
    total: 0,
    flash: 0,
    bonus: false,
    close: 0,
  })
  g.pressure = preparePressure(g, bosses.includes(job))
  startPursuit(g, bosses.includes(job))
  // A boss can call back a rival the crew actually beat this ride.
  g.support =
    bosses.includes(job) && !(g.line?.hideUntil >= g.level) && g.level >= (total(g) === 10 ? 7 : 12)
      ? g.path
          .slice(0, -1)
          .filter((stop) => midbosses.includes(stop.job))
          .map((stop) => stop.job)
          .reverse()
      : []
  // A previously beaten rival can join even the first rematch. The
  // regular warning budget and pauses during set pieces still apply.
  if (g.loop && bosses.includes(job) && !(g.line?.hideUntil >= g.level))
    for (const id of g.pursuers)
      if (id !== job && !g.support.includes(id)) g.support.push(id)
  if (loopBosses.includes(job)) g.support = []
  if (g.support.length) g.raidAt = g.players.length > 1 ? 1.22 : 1.9
  const offers = bosses.includes(job)
    ? ['untouched', 'boots', 'ace']
    : ['untouched', 'aerial', 'chain', 'ace']
  if (!arena) offers.push('mail')
  // Never offer "No kicks or dashes" while showing how to kick.
  if (job !== 'vault' && !learning(g)) offers.push('boots')
  if (!['salvo', 'tower', 'pulse'].includes(job)) offers.push('pacer')
  g.contract = pick(
    g,
    offers.filter((s) => s !== g.contract && (!loopBosses.includes(job) || (s !== 'boots' && s !== 'pacer'))),
  )
  const paired = g.players.length > 1,
    later = tier(g) >= 2
  // Carry some of the approach into a short solo fight. The checkpoint
  // below still guarantees the tier's minimum, even on a bad approach.
  const express = expressTier(g)
  const soloRepair = express ? Number(express === 1) : later ? 2 : 3
  // The first veteran crews appear before the first rival in co-op.
  // Give each Easy pilot the solo starting floor on those approaches.
  const firstVeterans = g.difficulty === 0 && !g.practice && openingCars(g) && tier(g) === 1
  const wounded = g.players.slice().sort((a, b) => a.hp - b.hp || b.max - a.max)[0]
  for (let p of g.players) {
    spawn(p, 70 + p.id * 27)
    p.cracks = 0
    const repair =
      g.rule === 2
        ? 0
        : bosses.includes(job)
          ? paired
            ? 1
            : soloRepair
          : g.challenge
            ? 0
            : paired && g.level > 2
              ? p === wounded && (!later || p.hp < 4)
                ? 1
                : 0
              : 1
    // Overtime skips routine repairs, but a fresh leg should not start
    // one light hit away from defeat. Salvage keeps its own repair rule.
    const minimum = g.rule === 2 ? 1 : g.challenge || (paired && !firstVeterans) ? 2 : 3
    p.hp = Math.min(p.max, Math.max(minimum, p.hp + repair + rebuild))
    p.shield ??= 0
    p.dogX = p.x - 25
    p.dogY = p.y - 23
  }
  if (bosses.includes(job)) readyCrew(g)
  for (const system of [signalHooks, spoilsHooks, coreHooks, weaponHooks, relicHooks, trophyHooks, pathHooks])
    system.stage?.(g)
  sound(g, arena ? 'boss' : g.level === 1 ? 'start' : 'whistle')
  const tile = (x, y, w, i) => g.tiles.push({ x, y, w, style: i % 4 })
  const reward = (x, y, kind = 'coin') => g.drops.push({ x, y, kind, t: 0 })
  if (arena) {
    if (loopBosses.includes(job)) {
      const e = job === 'kestrel' ? addFoe(g, job, 392, 105)
        : job === 'kiln' ? addFoe(g, job, 398, 215) : addFoe(g, job, 392, 120)
      if (job === 'conductor') setupConductor(g, e)
      else setupLoopBoss(g, e)
      eventStart(g)
      departure(g, card)
      return
    }
    const shape = arenas[job] || fieldLayouts[(g.level + g.seed + g.scene) % fieldLayouts.length]
    shape.forEach(([x, y, w], i) => tile(x, y, w, (i + scene) % 4))
    if (outside[job]) addFoe(g, job, ...outside[job].slice(4, 6))
    if (job === 'ghost') addFoe(g, 'ghost', 396, 124)
    if (job === 'relay' || job === 'tower') {
      g.total = job === 'relay' ? 5 : 4
      g.order = pick(g, [
        [2, 0, 3, 1, 2],
        [1, 3, 0, 2, 1],
        [3, 1, 2, 0, 3],
      ])
      nextPost(g)
      pack(g, 3)
    }
    if (job === 'duel') {
      g.total = 4
      for (const [i, k] of roster(g, 4, 0).entries()) {
        const e = addFoe(g, k, 200 + 92 * i, null, true)
        e.warn = 0.48 + i * 0.37
      }
    }
    if (['pulse', 'convoy', 'quarry'].includes(job)) pack(g, 3)
    if (job === 'salvo') {
      g.total = 18
      g.mortar = 1
      pack(g, 2)
    }
    if (job === 'siege') {
      pack(g, 4)
      g.waves = 1
      g.total = 3
    }
    if (job === 'twins') {
      addFoe(g, job, 335, 79)
      addFoe(g, job, 460, 190, false, 1)
    }
    if (job === 'marshal') addFoe(g, job, 415, 212)
    if (job === 'baron') addFoe(g, job, 413, 96)
    if (job === 'boss') addFoe(g, job, 449, 202)
    reward(job === 'tower' ? 285 : 190, job === 'tower' ? 62 : 84, 'heart')
    setupArea(g)
    eventStart(g)
    prepareIncident(g)
    departure(g, card)
    return
  }
  for (let i = 0; i < count; i++) {
    const x = i * 448,
      a = g.level === 1 && i === 0 && g.intro ? plans[0] : floorPlan(g, i, plans)
    let k = pick(g, [0, 1, 2, 3])
    for (let [u, v, w] of a) tile(x + u, v, w, k++)
    const [u, v, w] = a.reduce((q, j) => (q[1] < j[1] ? q : j))
    if (job !== 'heist' || i % 2)
      reward(x + u + w / 2, v - 16, i === 1 ? 'heart' : i % 3 === 2 ? 'speed' : 'bag')
    for (let j = 0; j < 3; j++) reward(x + a[0][0] + 12 + j * 14, a[0][1] - 14)
    if ((g.level > 1 || i > 0) && job !== 'bridge') addFoe(g, 'can', x + 175, 234)
    let n = (job === 'escape' ? 2 : 3) + (g.level > 4 ? 1 : 0) + (g.challenge ? 1 : 0)
    const kinds =
      g.intro && g.level === 1
        ? ['wasp', 'hound', 'gunner', 'kite']
        : roster(g, n, i, job === 'bridge')
    for (let j = 0; j < n; j++) {
      let kind =
        i === 0 && g.level === 1 && g.intro ? ['hound', 'wasp', 'gunner', 'kite'][j] : kinds[j]
      let e = addFoe(
        g,
        kind,
        x + 151 + j * (221 / (n - 1)) + sample(g) * 25,
        kind === 'wasp' && g.level === 1 ? 146 : null,
        false,
      )
      if (j === 0 && i === 0) {
        e.x = e.home = 197
        e.cd = 1.65
      }
    }
    let door = x + 438,
      target = null
    if (job === 'locks' || job === 'vault') {
      target = addFoe(g, 'lock', door - 20, 222)
      target.vault = job === 'vault'
    }
    if (job === 'power') target = addFoe(g, 'coil', door - 20, pick(g, [74, 113, 137]))
    if (job === 'bounty')
      target = addFoe(g, pick(g, ['bull', 'gunner', 'kite', 'hound']), door - 73, null, true)
    if (job === 'rescue' || job === 'rookery') {
      target = addFoe(g, 'coil', door - 73, job === 'rescue' ? 143 : pick(g, [87, 146, 205]))
      target.cage = job === 'rescue'
      target.nest = !target.cage
      target.hatch = 0.9
      target.hatchType = pick(g, ['wisp', 'wasp', 'kite'])
      if (target.nest) target.hp = target.max = 154 + g.level * 4
    }
    if (job === 'heist' || job === 'airlift') {
      let high = i % 2 === 0 || job === 'airlift'
      target = { x: x + (high ? u + w / 2 : 355), y: high ? v - 20 : 214, kind: 'key', hp: 1 }
      g.drops.push(target)
      target.t = 0
    }
    if (target) {
      g.gates.push({ x: door, target, open: false })
      g.total++
    }
    if ((g.level >= 2 || job === 'escape') && job !== 'bridge') {
      g.traps.push({
        x: x + pick(g, [116, 244, 288]),
        t: sample(g) * 2.4,
        kind: mod === 'spring' ? 'spring' : 'vent',
      })
    }
  }
  const parcel = Math.floor(count / 2) * 448 - 138
  g.drops.push({ x: parcel, y: g.players.length > 1 ? 43 : -47, kind: 'mail', t: 0 })
  if (g.players.length === 1) tile(parcel - 53, -28, 104, 1)
  if (job === 'bridge') {
    g.tiles = g.tiles.filter((t) => t.y < 0)
    for (let i = 0; i < count; i++) {
      const x = 448 * i,
        w = pick(g, [172, 217, 241]),
        left = x + 130
      const top = pick(g, [115, 134]), high = pick(g, [72, 165])
      if (earlyTrack(g)) {
        // A running jump can reach the lower span. Recoil takes the high
        // line. Keep enough runway even for the forward player in co-op.
        const first = openingCars(g)
        g.gaps.push(first ? { x: x + 162, w: Math.min(w, 202) } : { x: left, w })
        tile(x + 64, 169, 60, 1)
        tile(x + 144, 194, first ? 103 : 83, 2)
        tile(x + 216, high === 72 ? high : top, 62, 1)
        tile(x + 262, 206, first ? 89 : 68, 2)
      } else {
        g.gaps.push({ x: left, w })
        tile(x + 52, 182, 68, 1)
        tile(x + 135, top, 55, 2)
        tile(x + 228, high, 62, 1)
        tile(x + 317, 127, 51, 2)
      }
    }
  } else setupTrack(g)
  if (g.level > 1 && earlyTrack(g)) openingRoute(g, count)
  // One fuel tank under the rising coins. Keep the hound, the first
  // kick and every subsequent layout and loot roll on the original seed.
  if (g.level === 1 && g.intro && job === 'locks') {
    const rng = g.rng
    addFoe(g, 'can', 298, 234)
    g.rng = rng
  }
  setupArea(g)
  eventStart(g)
  prepareIncident(g)
  departure(g, card)
}
export function nextPost(g) {
  if (g.done >= g.total) {
    g.post = null
    return
  }
  const { x, y, w } = g.tiles[g.order[g.done]]
  g.post = { x: x + w / 2, y: y - 10 }
  if (g.job === 'relay') g.drops.push({ kind: 'key', x: g.post.x, y: y - 26, t: 0, hp: 1 })
}
export function fit(g, id) {
  if (id === 'patchKit') {
    for (const p of g.players) p.hp = Math.min(p.max, p.hp + 2)
    return
  }
  if (id === 'strongbox') { g.scrap += 18; return }
  if (id === 'bountyBox') { g.score += 1500; return }
  if (g.m[id]) return
  // An extra can complete the pair before the free ticket is chosen.
  if (g.mode === 'draft' && learning(g)) {
    const pair = pairHint(g, id)
    if (pair) g.fittedPair = { ...pair, leg: g.level + 1 }
  }
  g.m[id] = true
  if (id === g.pin) {
    g.pin = null
    g.nextPin = g.level + 3
  }
  if (!g.profile.parts.includes(id)) g.profile.parts.push(id)
  if (id === 'shell') for (let p of g.players) p.hp = p.max += 2
  if (id === 'cash') g.scrap += 10
  g.dirty = true
}
export function claim(g, i) {
  const id = g.prize?.[i]
  if (!id || !trophies[id] || trophies[id][3] !== g.job) return
  if (g.m[id]) g.scrap += 24
  else fit(g, id)
  g.prize = null
  sound(g, 'pickup')
}
export function claimHeirloom(g, i) {
  const id = g.chest?.[i]
  if (!id || !g.guardian?.defeated || g.mode !== 'draft' || !spoilsFor[g.siding?.id]?.includes(id))
    return false
  if (!(g.heirlooms ??= []).includes(id)) g.heirlooms.push(id)
  else g.scrap += 24
  g.chest = null
  sound(g, 'pickup')
  return true
}
export function choose(g, i, secret = false, load) {
  if (g.prize || g.chest || !g.choices[i]) return
  const card = load ? { ...g.choices[i], id: load.id } : g.choices[i]
  if (g.m[card.id]) return
  const route = secret && sidingOffer(g)
  const cargo = load ? load.cargo : waybills(g)[i],
    growth = evolutions[nextEvolution(g, cargo)]
  loadCargo(g, cargo)
  if (growth) {
    g.toast = 'Evolved / ' + growth[0]
    g.toastT = 2.1
  }
  fit(g, card.id)
  stage(g, route ? { ...card, ...route } : card)
  if (g.extraPart) {
    g.path.at(-1).extra = g.extraPart
    delete g.extraPart
  }
}
export function extra(g, i) {
  let card = g.choices[i]
  if (g.prize || !card || g.scrap < extraCost(g) || g.m[card.id] || g.bonus) return
  const price = extraCost(g)
  g.scrap -= price
  if (price > 0) g.purchases = (g.purchases || 0) + 1
  if (g.line) g.line.free = false
  fit(g, card.id)
  g.extraPart = card.id
  g.bonus = true
  sound(g, 'pickup')
}
export function reroll(g) {
  if (g.prize) return
  if (g.freeRoll > 0) g.freeRoll--
  else if (g.scrap >= rollCost(g)) g.scrap -= rollCost(g)
  else return
  deal(g)
  sound(g, 'select')
}
export function complete(g) {
  clearTrails(g)
  for (const p of g.players) p.cracks = 0
  g.score += 200 * g.level + g.players.reduce((n, p) => n + Math.max(0, p.hp) * 25, 0) + spotScore(g)
  record(g, 'furthest', g.level, true)
  record(g, 'score', g.score, true)
  g.rng = (g.seed ^ Math.imul(g.level, 0x6c8e9cf5)) >>> 0
  const profile = g.profile
  const oldRank = rank(profile)
  const passed = success(g)
  if (g.raid) g.scrap += 15
  g.earned =
    10 +
    (g.raid ? 10 : 0) +
    (bosses.includes(g.job) ? 20 : 0) +
    (passed ? 10 : 0) +
    (g.challenge ? 5 : 0)
  g.xpGain = (g.xpGain || 0) + g.earned
  g.lastJob = passed
  g.awards = []
  if (g.siding) {
    const before = evolutions.map((_, i) => evolved(g, i))
    finishSiding(g)
    for (const [i, [name]] of evolutions.entries())
      if (!before[i] && evolved(g, i)) g.awards.unshift('Evolved / ' + name)
  }
  if (g.freeSale) {
    g.freeSale = false
    g.line.free = true
    // The ticket shows when the free extra is still available.
    g.awards.push('Skyhook   /   Free extra earned')
  }
  if (g.rally && !g.practice) {
    g.scrap += 15
    if (g.rally === 'break') {
      ;(g.line ??= {}).free = true
      g.awards.push('Rally   +15 scrap   Free extra earned')
    } else g.awards.push('Rally   +15 scrap')
    g.rally = false
  }
  if (passed) {
    record(g, 'contracts')
    g.sideCount = (g.sideCount || 0) + 1
    g.scrap += 9
  }
  if (!g.hitsTaken) {
    record(g, 'flawless')
    if (!g.practice && (bosses.includes(g.job) || g.guardian?.defeated)) profile.perfectBoss = 1
  }
  record(g, 'xp', g.earned)
  record(g, 'miles')
  for (const gun of new Set(g.players.map((p) => p.gun))) {
    const count = (profile.mastery[gun] = (profile.mastery[gun] || 0) + 1)
    const tier = training.indexOf(count)
    if (tier >= 0) g.awards.push('Start with ' + mods[specialties(gun)[tier]][0])
  }
  settle(g)
  if (rank(profile) > oldRank) g.awards.push('Rank up - ' + ranks[rank(profile)][1])
  if (bosses.includes(g.job) && !g.line?.union && rank(profile) >= 2) g.freeRoll++
  if (g.level === total(g)) {
    if (!g.loop) {
      finishDifficulty(g)
      record(g, 'wins')
      if (total(g) === 10) profile.expressTime = Math.min(profile.expressTime || Infinity, g.time)
      else {
        record(g, 'longWins')
        profile.bestTime = Math.min(profile.bestTime || Infinity, g.time)
      }
    } else if (!g.practice) {
      profile.loopRank = Math.max(profile.loopRank || 0, g.difficulty === 3 ? 3 : 2)
    }
    g.mode = 'win'
    sound(g, 'win')
  } else {
    deal(g)
    guideOpeningDeal(g)
    g.prize = midbosses.includes(g.job)
      ? Object.keys(trophies).filter((k) => trophies[k][3] === g.job)
      : null
    g.mode = 'draft'
    if (g.siding && g.guardian?.defeated) g.chest = [...spoilsFor[g.siding.id]]
    openSpecimens(g)
    g.signal = signal(g)
    sound(g, 'pickup')
  }
}
