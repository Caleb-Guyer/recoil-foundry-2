import { beasts } from './bestiary.js'
import { trophies } from './trophies.js'
import { weapons } from './weaponry.js'
import { coreParts, cores } from './cores.js'
import { relics } from './relics.js'
import { random } from './ink.js'
export const guns = {
  rivet: ['Service', 'Fast, true and built for flight.', 0.22, 130, 24, 1, 750, 0],
  scatter: ['Buckshot', 'Five pellets. One monster kick.', 0.55, 285, 12, 5, 592, 0.116],
  rail: ['Rail spike', 'Punch clean through a crowd.', 0.57, 207, 90, 1, 1210, 0],
  saw: ['Buzz saw', 'Heavy teeth come back for seconds.', 0.4, 152, 40, 1, 494, 0],
  swarm: ['Hornet', 'A hose of tiny homing rockets.', 0.098, 52, 10, 1, 435, 0.21],
  forge: ['Furnace', 'Lobs exploding balls of iron.', 0.46, 208, 51, 1, 438, 0],
  maul: ['Flywheel', 'Spin into close combat. Return fire.', 0.29, 164, 66, 1, 335, 0],
  twin: ['Sidewinder', 'Dual triggers fire in both directions.', 0.18, 111, 19, 1, 778, 0],
}
export const unlocks = {
  rivet: ['', 0],
  scatter: ['', 0],
  rail: ['kills', 15, 'Scrap 15 machines'],
  saw: ['kicks', 12, 'Kick 12 targets'],
  swarm: ['air', 35, '35 airborne kills'],
  forge: ['bosses', 2, 'Beat any 2 bosses'],
  maul: ['chain', 5, 'Chain 5 kills'],
  twin: ['wins', 1, 'Stop the train'],
}
export const pups = ['Off', 'Bolt', 'Pepper', 'Ace']
export const thresholds = [0, 1, 4, 9]
export const companions = (mail) => thresholds.filter((n) => mail >= n).length - 1
export const fresh = () => ({
  mail: 0,
  xp: 0,
  mastery: {},
  defeated: {},
  sidings: {},
  perfectBoss: 0,
  contracts: 0,
  flawless: 0,
  miles: 0,
  longWins: 0,
  nightWins: 0,
  expressTime: 0,
  kills: 0,
  kicks: 0,
  air: 0,
  bosses: 0,
  chain: 0,
  wins: 0,
  difficultyClears: 0,
  loopRank: 0,
  score: 0,
  furthest: 0,
  runs: 0,
  parts: [],
  bestTime: 0,
})
export const unlocked = (prof, key) => !unlocks[key][1] || prof[unlocks[key][0]] >= unlocks[key][1]
export const baseMods = {
  split: ['Wishbone', 'Two angled shots at 50% power.', 'gun'],
  bounce: ['Bank job', 'Rounds rebound twice and get hotter.', 'gun'],
  impact: ['Shell shock', 'Rounds burst for area damage.', 'gun'],
  pierce: ['Hole punch', 'Drill through three more targets.', 'gun'],
  ice: ['Cold steel', 'Chill targets. Hit frozen metal harder.', 'gun'],
  ember: ['Hot lead', 'Leave targets burning for 2 seconds.', 'gun'],
  chain: ['Live wire', 'Hits zap the next machine.', 'gun'],
  orbit: ['Ball bearings', 'Two saws circle you, shredding foes.', 'gun'],
  echo: ['Encore', 'Fire a free delayed copy every shot.', 'gun'],
  return: ['Fish hook', 'Shots curve back through the pack.', 'gun'],
  swarm: ['Fireflies', 'Kills unleash three homing sparks.', 'gun'],
  burst: ['Fan the hammer', 'Every third trigger fires a wide fan.', 'gun'],
  big: ['Big iron', 'Double shot size and add 40% damage.', 'gun'],
  mirror: ['Backfire', 'Shoot behind you on every trigger.', 'gun'],
  smart: ['Bloodhound', 'Each shot steers toward prey.', 'gun'],
  flak: ['Shatter', 'Hits splinter into three hot shards.', 'gun'],
  clock: ['Hair trigger', 'Shoot 35% faster. Same gun recoil.', 'gun'],
  cloud: ['Featherweight', 'Fall slowly. Gain 25% more gun recoil.', 'move'],
  stomp: ['Pile driver', 'Fast landings set off a shock wave.', 'move'],
  jet: ['Afterburner', 'Shooting in midair drops fire bombs.', 'move'],
  skip: ['Spring steel', 'Jump a second time in midair.', 'move'],
  skate: ['Greased boots', 'Run 40% faster. Ram at full tilt.', 'move'],
  wings: ['High noon', 'Midair shots hit 70% harder.', 'move'],
  shock: ['Spark plugs', 'Jump to fire a ring of sparks.', 'move'],
  dive: ['Drop forge', 'Tap down midair to slam and blast.', 'move'],
  charge: ['Slipstream', 'Moving fast triples your fire rate.', 'move'],
  bat: ['Batting cage', 'Kicks reflect bullets in a wide arc.', 'kick'],
  hook: ['Long arm', 'Zip to marks from twice as far.', 'kick'],
  hot: ['Redline', 'Kicks trigger a blast on contact.', 'kick'],
  pool: ['Pinball', 'Wrecks ricochet to hunt more prey.', 'kick'],
  heal: ['Pit crew', 'Restore one heart every 4 kicks.', 'kick'],
  mine: ['Parting gift', 'Leave a live mine where you kicked.', 'kick'],
  twin: ['Double play', 'Launch a second wreck per kick.', 'kick'],
  stun: ['First strike', 'Kick unmarked machines too.', 'kick'],
  shell: ['Spare boiler', 'Gain two heart slots. Fill all hearts.', 'life'],
  shield: ['Cowcatcher', 'Block a hit every 12 seconds.', 'life'],
  steal: ['Oil change', 'Every 12 kills heals one heart.', 'life'],
  rage: ['Last stand', 'Triple damage at two hearts or less.', 'life'],
  clutch: ['Dead switch', 'Revive once with 4 hearts.', 'life'],
  cash: ['Pay dirt', 'Kills pay double. Gain 10 scrap now.', 'life'],
  thorns: ['Blowback', 'Damage clears bullets and blasts foes.', 'life'],
}
export const mods = { ...baseMods, ...weapons, ...coreParts, ...relics, ...trophies }
// Repeatable counter sales only fill empty slots on very long rides.
// They are never pins, permanent parts, or required for the collection.
const supplies = {
  patchKit: ['Repair kit', 'Restore 2 hearts to each pilot.', 'supply'],
  strongbox: ['Strongbox', 'Take 18 scrap.', 'supply'],
  bountyBox: ['Bounty box', 'Bank 1500 points.', 'supply'],
}
export const ticketStock = { ...mods, ...supplies }
export const districts = {
  venom: 'Corrosion',
  acrobat: 'Aerobatics',
  parry: 'Parry',
  debt: 'High stakes',
  medic: 'Recovery',
  weather: 'Weather',
}
export const familyName = (k) =>
  guns[k]?.[0] || cores[k]?.[0] || districts[k] || jobs[k]?.[0] || 'Stock'
export const coreKeys = Object.keys(cores)
export const coreGoals = [
  ['', 0],
  ['', 0],
  ['', 0],
  ['contracts', 3, 'Finish 3 side jobs'],
  ['kills', 90, 'Scrap 90 machines'],
  ['bosses', 3, 'Defeat 3 bosses'],
]
export function hasCore(p, i) {
  const [stat, n] = coreGoals[i]
  return !n || p[stat] >= n
}
export const ranks = [
  [0, 'Stoker', 'Choose a gun and a core'],
  [30, 'Hand', 'Pin a part in the parts book'],
  [90, 'Brakeman', 'Gain a free redraw after each boss'],
  [165, 'Engineer', 'Unlock the Glass cannon rule'],
  [285, 'Conductor', 'A fourth starter part to choose from'],
  [460, 'Foreman', 'Unlock the Salvage rule'],
  [720, 'Chief', 'Unlock the Double shift rule'],
]
export const rank = (p) => ranks.filter(([n]) => p.xp >= n).length - 1
export const rules = [
  ['Standard', 0, 'Choose the route and build your kit.'],
  ['Glass cannon', 3, '3 hearts. Gunshots deal double damage.'],
  ['Salvage', 5, 'No repairs between legs. Kills pay 3x.'],
  ['Double shift', 6, 'Equip two cores. One button fires both.'],
]
export const training = [3, 9, 18]
export const specialties = (id) =>
  Object.keys(weapons).filter((k) => weapons[k][3] === id && !weapons[k][4])
export function starters(a, id) {
  return [
    ...a.starters,
    ...specialties(id).filter((k, i) => (a.prof.mastery[id] || 0) >= training[i]),
  ]
}
export const contracts = {
  untouched: ['Take no hits', (g) => !g.hitsTaken],
  aerial: ['4 aerial kills', (g) => g.profile.air - g.initialAir >= 4],
  chain: ['Chain 6 kills', (g) => g.legChain >= 6],
  pacer: ['Finish in 24s', (g) => g.clock <= 24.51],
  mail: ['Find air mail', (g) => g.collectedMail],
  boots: ['No kicks or dashes', (g) => !g.spent],
  ace: ['Use your core twice', (g) => g.casts >= 2],
}
export const success = (g) => !!contracts[g.contract]?.[1](g)
export const total = (g) => g.totalLegs || 10
// Some pairs change a rule of their own.
export const fusions = [
  ['ice', 'ember', 'Thermal shock', 'Ignite chilled metal for a blast.'],
  ['chain', 'bounce', 'Storm drain', 'Rebounds zap nearby targets.'],
  ['split', 'smart', 'Hunting season', 'Tracking rounds gain full damage.'],
  ['jet', 'stomp', 'Meteor', 'Landings launch six rockets.'],
  ['hot', 'pool', 'Fireball', 'Wrecks explode every time they hit.'],
  ['bat', 'hook', 'Catch all', 'Kicks reflect the whole screen.'],
  ['clock', 'echo', 'Triplet', 'Each trigger has two echoes.'],
  ['orbit', 'shield', 'Iron halo', 'Saws stop bullets too.'],
  ['wings', 'cloud', 'Stratosphere', 'Near the sky, shots deal double.'],
  ['shell', 'heal', 'Rebuild', 'Kicks repair twice as often.'],
  ['pierce', 'flak', 'Split rail', 'A second hit fires saws sideways.'],
  ['burst', 'mirror', 'Backdraft', 'Fan shots launch saws behind you.'],
  ['swarm', 'cash', 'Gold bugs', 'Homing sparks bounce and hunt again.'],
  ['shock', 'mine', 'Fuse box', 'Mines fire a ring of sparks.'],
  ['big', 'impact', 'Cinder rain', 'Blasts toss burning cinders.'],
  ['twin', 'thorns', 'Rip saw', 'Wreck hits send a saw back to you.'],
]
export const scenes = [
  'Red Mesa',
  'Moss Creek',
  'Frostline',
  'Switch City',
  'Iron Hollow',
  'Whitecaps',
  'The Kilns',
  'Rose Valley',
  'Midnight Reef',
  'Glowcap Grove',
  'Sunless Court',
  'Prism Quarry',
  'Squall Ridge',
  'Maple Pass',
]
export const jobs = {
  locks: ['Jailbreak', 'Break the red locks. Run right.'],
  bounty: ['Most wanted', 'Hunt the crowned machines.'],
  power: ['Blackout', 'Shoot the high voltage coils.'],
  escape: ['Fuse lit', 'Outrun the fire to the right!'],
  siege: ['Hold the roof', 'Clear three boarding crews.'],
  heist: ['Gold rush', 'Grab the mint cogs.'],
  bridge: ['Bridge out', 'Fly over the missing cars!'],
  vault: ['Safecracker', 'Kick the lock or launch a wreck.'],
  relay: ['Night mail', 'Grab five moving cogs. Follow mint.'],
  duel: ['High rollers', 'Hunt the four crowned machines.'],
  salvo: ['Firestorm', 'Dodge the shelling for 18 seconds.'],
  tower: ['Signal hill', 'Hold each striped pad for 2 seconds.'],
  rescue: ['Jailbirds', 'Break cages to recruit gunbirds.'],
  airlift: ['Sky freight', 'Ride the lifts to each mint cog.'],
  rookery: ['Hatchery', 'Crack nests before the next hatch.'],
  pulse: ['Hot rail', 'Dodge the waves for 18 seconds.'],
  convoy: ['Crosswind', 'Fly through six moving hoops.'],
  quarry: ['Gold vein', 'Break ore and grab 9 gold nuggets.'],
  kraken: ['Bell Diver', 'Kick the valve to stop the flood.'],
  queen: ['Queen Vesper', 'Shoot the hives before they hatch.'],
  oracle: ['Star Reader', 'Keep clear of your past path.'],
  digger: ['Motherlode', 'Leap the drill. Shoot the back.'],
  ghost: ['Last Lantern', 'Break the lamps. Survive midnight.'],
  marshal: ['The Marshal', 'Stomp his hat to stop the draw.'],
  baron: ['The Baron', 'Ground the airship.'],
  twins: ['Buzz brothers', 'Crack both saws.'],
  boss: ['Old Ironsides', 'Grab the brakes. Escape the wreck.'],
}
export const weather = {
  normal: '',
  light: 'Low gravity',
  storm: 'Mortar rain',
  fast: 'Fast foes',
  hard: 'Armored',
  jackpot: 'Double pay',
  spring: 'Jump pads',
  frost: 'Less grip',
}
export const midbosses = ['baron', 'twins', 'marshal', 'kraken', 'queen', 'oracle', 'digger']
export const bosses = [...midbosses, 'boss', 'ghost']
// Keep the first-ride deck and the practice/bounty boards independent
// of the machines that can only be met on the return journey.
export const loopBosses = ['kestrel', 'kiln', 'conductor']
export const allBosses = [...bosses, ...loopBosses]
export const allJobs = {
  ...jobs,
  kestrel: ['The Kestrel', 'Kick the feathers back at the hawk.'],
  kiln: ['Kiln King', 'Kick the cooled ingots at the king.'],
  conductor: ['The Conductor', 'Charge a ticket. Punch it with a kick.'],
}
export const home = {
  kestrel: 7,
  kiln: 3,
  conductor: 10,
  boss: 6,
  ghost: 10,
  marshal: 0,
  baron: 7,
  twins: 4,
  kraken: 8,
  queen: 9,
  oracle: 10,
  digger: 11,
}
export const regular = {
  hound: ['Hound', 'Jump the pounce or clear the landing mark.', 0],
  wasp: ['Wasp', 'Move off the dotted line when it stops.', 1],
  gunner: ['Gunner', 'Change direction after it takes aim.', 3],
  bull: ['Bull', 'Jump over the horns. Fire down as it passes.', 4],
  kite: ['Kite', 'Run under it to bait a shot. Keep moving.', 5],
  mole: ['Mole', 'Move sideways when the deck lights up.', 2],
  ...Object.fromEntries(
    Object.entries(beasts).map(([id, [name, hint]], i) => [
      id,
      [name, hint, [8, 9, 10, 11, 12, 13, 0, 1][i]],
    ]),
  ),
}
export function canHunt(p, id) {
  return (
    midbosses.includes(id) &&
    !!(p.defeated?.[id] || p.parts.some((k) => mods[k]?.[2] === 'trophy' && mods[k][3] === id))
  )
}
export const length = 24
export function sample(g) {
  let a = (g.rng = (Math.imul(1664525, g.rng) + 1013904223) >>> 0)
  return a / 4294967296
}
export function pick(g, list) {
  return list[Math.floor(sample(g) * list.length)]
}
export function pull(g, list) {
  return list.splice(Math.floor(sample(g) * list.length), 1)[0]
}
// Both the ticket office and the crew on the approach use the live
// schedule. Looking ahead must never consume a route or a random draw.
export function scheduledBoss(g, n) {
  if (g.line?.duelAt === n) return g.line.rival
  if (n === total(g)) return g.loop && g.line?.conductor ? 'conductor' : g.line?.ghost ? 'ghost' : 'boss'
  if (total(g) === 10) return n === 4 ? g.firstBoss : n === 7 ? g.secondBoss : null
  return { 6: g.firstBoss, 12: g.secondBoss, 18: g.thirdBoss }[n]
}
export function route(g, i) {
  const n = g.level + 1, boss = scheduledBoss(g, n)
  if (boss)
    return {
      job: boss,
      scene: home[boss],
      mod: 'normal',
    }
  const job = pull(g, g.jobPool),
    scene = pull(g, g.scenePool)
  const mod =
    n === 1
      ? 'normal'
      : pick(
          g,
          i === 0
            ? ['normal', 'spring', 'light', 'jackpot']
            : ['fast', 'storm', 'hard', 'frost', 'light', 'jackpot'],
        )
  // Use only defeated bosses, and no extra random draws in the deal stream.
  const seen = g.path.filter((x) => midbosses.includes(x.job)).map((x) => x.job)
  if (g.loop) for (const id of g.pursuers) if (!seen.includes(id)) seen.push(id)
  const hazard = (g.seed + g.level) % 3
  const raid =
    !(g.line?.hideUntil >= n) &&
    seen.length &&
    (i === hazard || ((g.challenge || g.loop) && i === (hazard + 1) % 3) ||
      g.loop >= (g.challenge ? 1 : 2))
      ? seen[(g.level + scene + i) % seen.length]
      : null
  return { job, scene, mod, raid }
}
// A parent points to a single, real prerequisite. A pin walks that chain.
export function compatible(g, id) {
  const [, , type, family] = mods[id]
  if (type === 'trophy') return false
  if (!family || type === 'relic') return true
  return g.players.some((p) => p.gun === family || p.core === family || p.second === family)
}
export function toward(g, id) {
  if (!mods[id] || g.m[id] || !compatible(g, id)) return null
  let k = id
  while (mods[k][4] && !g.m[mods[k][4]]) k = mods[k][4]
  return k
}
export function deal(g) {
  const recent = g.path.slice(-8).map((e) => e.job)
  g.jobPool = Object.keys(jobs).filter((x) => !bosses.includes(x) && !recent.includes(x))
  g.scenePool = scenes.map((s, i) => i).filter((i) => !g.path.slice(-4).some((j) => j.scene === i))
  if (g.line?.mapRemaining > 0) {
    const value = g.line.mapped
    g.scenePool = g.scenePool.filter((k) => k !== value)
    g.scenePool.push(value)
  }
  const previous = (g.choices || []).map((c) => c.id)
  const pool = Object.keys(mods).filter((k) => toward(g, k) === k)
  const mates = fusions.flatMap(([a, b]) => (g.m[a] ? [b] : g.m[b] ? [a] : []))
  const focus = g.level >= (g.nextPin || 0) ? toward(g, g.pin) : null
  const family = new Set(
    Object.keys(g.m)
      .map((k) => mods[k]?.[3])
      .filter(Boolean),
  )
  const signatures = (k) => !!mods[k][3] && mods[k][2] !== 'relic'
  const lean = (k) => !!mods[k][4] || mates.includes(k)
  const pickOne = (f) => {
    let group = pool.filter(f)
    if (!group.length) group = pool.filter((k) => k !== focus)
    const fresh = group.filter((k) => !previous.includes(k))
    if (fresh.length) group = fresh
    const next = group.filter(lean)
    const theme = group.filter((k) => family.has(mods[k][3]))
    if (next.length && sample(g) < 0.57) return pick(g, next)
    if (theme.length && sample(g) < 0.42) return pick(g, theme)
    return pick(g, group)
  }
  const types = [signatures, (k) => mods[k][2] === 'relic', (k) => !mods[k][3]]
  const pinSlot = focus ? (signatures(focus) ? 0 : mods[focus][3] ? 1 : 2) : -1
  g.choices = types.map((f, i) => {
    if (!pool.some(k => k !== focus) && pinSlot !== i)
      return { id: Object.keys(supplies)[i], ...route(g, i) }
    const id = pinSlot === i ? focus : pickOne((k) => k !== focus && f(k))
    pool.splice(pool.indexOf(id), 1)
    return { id, ...route(g, i) }
  })
  if (!allBosses.includes(g.choices[0].job)) {
    const seat = (g.seed + g.level) % 3
    if (g.line?.mapRemaining > 0 && !g.choices.some((c) => c.scene === g.line.mapped))
      g.choices[seat].scene = g.line.mapped
    if (g.line?.sky) g.choices[seat].mod = 'light'
    if (g.line?.storm) g.choices[(seat + 1) % 3].mod = 'storm'
  }
  // Shuffle the rewards independently from the route risk.
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(sample(g) * (i + 1))
    const a = g.choices[i],
      b = g.choices[j]
    ;[a.id, b.id] = [b.id, a.id]
  }
  g.cursor = 0
}
export const blank = () => ({
  special: false,
  jump: false,
  hold: false,
  drop: false,
  fire: false,
  kick: false,
  down: false,
  move: 0,
  angle: null,
})
