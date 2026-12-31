import { guns, coreKeys, rules, fresh } from './catalog.js'
import { drawOpening, start } from './run.js'
import { prepareExpress } from './quick-express.js'

// Each pilot gets the whole rack in each eight-day rotation. Keep these
// draws independent of the level generator and the career save.
const rack = Object.keys(guns)
const parts = ['clock', 'jet', 'echo', 'chain', 'shock', 'big', 'cloud', 'hot', 'skate', 'stomp', 'ice']
export function dailyTicket(now = new Date()) {
  const date = now.toISOString().slice(0, 10)
  const day = Math.floor(now.getTime() / 86400000)
  const seed = 100000 + ((Math.imul(day, 0x9e3779b1) >>> 0) % 900000)
  const first = (day * 3) % rack.length
  const cycle = Math.floor(day / rack.length)
  const second = (first + 1 + cycle % (rack.length - 1)) % rack.length
  const core = (day + cycle * 3) % coreKeys.length
  const getCore = i => coreKeys[(core + i) % coreKeys.length]
  return {
    date, seed,
    guns: [rack[first], rack[second]],
    cores: [getCore(0), getCore(3)],
    seconds: [getCore(1), getCore(4)],
    rule: (day + cycle) % rules.length,
    starter: parts[seed % parts.length],
    scene: drawOpening({ rng: seed, profile: fresh() }, false),
  }
}

export function dailyRide(ticket, two) {
  // A private crew keeps unlocks, route history, assists and mastery from
  // changing today's deal. No progression from this crew leaves the ride.
  const profile = { ...fresh(), xp: 720, runs: 1, kills: 90, bosses: 3, contracts: 3,
    chain: 5, air: 35, wins: 1, kicks: 12, mail: 9,
    mastery: Object.fromEntries(rack.map(id => [id, 18])) }
  const g = start(ticket.seed, ticket.guns.slice(0, two ? 2 : 1), profile, false, false,
    { ...ticket, totalLegs: 10, difficulty: 0 })
  g.daily = ticket
  g.starter = ticket.starter
  g.pup = g.startPup = 0
  prepareExpress(g, [])
  return g
}

export function dailyBest(profile, ticket, two) {
  const board = profile.dailyBest
  if (board?.date !== ticket.date) return
  const b = board[two ? 'duo' : 'solo']
  if (b && typeof b.win === 'boolean' && Number.isInteger(b.leg) && b.leg >= 1 && b.leg <= 10 &&
      Number.isSafeInteger(b.score) && b.score >= 0 && Number.isFinite(b.time) && b.time >= 0) return b
}

export function finishDaily(profile, g) {
  const two = g.players.length === 2
  const old = dailyBest(profile, g.daily, two)
  const mark = { win: g.mode === 'win', leg: g.level, score: g.score, time: g.time }
  const gain = !old || (Number(mark.win) - Number(old.win) || mark.leg - old.leg ||
    mark.score - old.score || old.time - mark.time) > 0
  g.dailyRecord = gain
  if (!gain) return
  if (profile.dailyBest?.date !== g.daily.date) profile.dailyBest = { date: g.daily.date }
  profile.dailyBest[two ? 'duo' : 'solo'] = mark
}

export function dailyResult(g) {
  const minutes = Math.floor(g.time / 60)
  const seconds = String(Math.floor(g.time % 60)).padStart(2, '0')
  return ['Recoil Foundry 2', 'Daily Express ' + g.daily.date + ' UTC',
    g.players.length === 2 ? 'Co-op' : 'Solo', rules[g.rule][0],
    g.players.map(p => guns[p.gun][0]).join(' + '),
    g.mode === 'win' ? 'Cleared' : 'Leg ' + g.level + '/10', g.score + ' pts',
    minutes + ':' + seconds, 'Seed ' + g.seed].join(' / ')
}

// Called only by an explicit Copy result press. Never posts to a network.
export async function copyDaily(g, clipboard) {
  try {
    await clipboard.writeText(dailyResult(g))
    g.copyStatus = 'Copied'
  } catch {
    g.copyStatus = 'Clipboard unavailable'
  }
}
