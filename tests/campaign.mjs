import { decide } from '../signals.js'
// In-memory input experiments. Run node tests/campaign.mjs first areas campaign heist.
// N changes the seed count, HARD=1 enables challenge campaigns, GUN pins one weapon.
// Timeouts are inconclusive: bots can keep trying an ineffective input forever.
import { start, stage, claim, choose, extra } from '../run.js'
import { step } from '../sim.js'
import { fresh, guns, blank } from '../catalog.js'
import assert from 'node:assert/strict'

const keys = Object.keys(guns)
const seedCount = Number(process.env.N || 12)
const runId = (i) => 1347 + i * 4079
const trials = Array.from({ length: seedCount }, (_, i) => runId(i))
const load = (seed, gun, crew = 1, hard = false) =>
  start(seed, Array(crew).fill(gun), fresh(), hard, true, {
    totalLegs: Number(process.env.LEGS || 24),
    cores: [process.env.CORE, process.env.CORE],
  })
const sum = (a, f) => a.reduce((s, g) => s + f(g), 0)
const avg = (a, f) => Math.round((sum(a, f) / Math.max(1, a.length)) * 10) / 10
function stats(group) {
  const win = group.filter((g) => g.mode === 'draft' || g.mode === 'win')
  return {
    wins: win.length + '/' + group.length,
    hp: avg(win, (g) => g.players[0].hp),
    clearTime: avg(win, (g) => g.clock),
    kills: avg(group, (g) => g.kills),
    kicks: avg(group, (g) => g.kicks),
    timeouts: group.filter((g) => g.mode === 'play').length,
  }
}
const check = (g) => {
  assert.ok(Number.isFinite(g.cam + g.clock + g.time + g.score + g.scrap + g.left + g.right))
  for (const a of [g.players, g.foes, g.shots, g.enemy, g.wrecks, g.drops, g.fx]) {
    for (const o of a) {
      if (!Number.isFinite(o.x + o.y + (o.vx ?? 0) + (o.vy ?? 0) + (o.angle ?? 0) + (o.hp ?? 0))) {
        throw Error('Invalid object ' + JSON.stringify(o) + ' ' + g.job + ' ' + g.seed)
      }
    }
  }
}
export function control(g, p, mode, i) {
  const u = { ...blank(), move: 1, fire: true }
  if (mode === 'hold' || p.hp <= 0) return u
  const target = g.foes.find((f) => f.uid === p.target)
  const key =
    g.brake ||
    g.drops.find((f) => f.kind === 'ore') ||
    g.drops.find((f) => f.kind === 'key') ||
    (g.job === 'tower' && g.post)
  const alive = g.foes.filter((f) => f.hp > 0 && f.x >= g.cam && f.x < g.cam + 512)
  const danger = alive.some((f) => f.wind > 0.6 && f.kind !== 'wasp' && Math.abs(f.x - p.x) < 190)
  const bullet = g.enemy.some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 55)
  u.kick = !!target && !p.dashCD && (g.arena || target.x > p.x - 15 || g.right - p.x < 51)
  if (mode === 'mash') {
    u.kick = i % 6 === 0
    return u
  }
  if (mode === 'kick') return u
  u.special = !p.coreCD && alive.length > 0 && !key && g.job !== 'vault'
  if (!alive.some((e) => e.kind !== 'can')) u.fire = false
  if (p.gun === 'maul' && !alive.some((e) => Math.hypot(p.x - e.x, p.y - e.y) < 88 + e.r)) {
    u.fire = false
    if (!p.dashCD && alive.length) {
      const enemy = alive
        .filter((e) => e.kind !== 'can')
        .sort((l, r) => Math.hypot(p.x - l.x, p.y - l.y) - Math.hypot(p.x - r.x, p.y - r.y))[0]
      if (enemy) {
        u.kick = true
        u.angle = Math.atan2(enemy.y - p.y, enemy.x - p.x)
      }
    }
  }
  if (g.arena) {
    u.move = p.x < 131 ? 1 : p.x > 395 ? -1 : Math.sin(g.clock * 2) > 0.1 ? 1 : -1
    u.kick = !!target && !p.dashCD
  }
  u.jump = p.ground && (danger || bullet || i % 95 === 0)
  u.hold = true
  if (key && (g.brake || g.arena || p.x > key.x - 67)) {
    let dx = key.x - p.x,
      dy = key.y - p.y
    u.move = Math.abs(dx - p.vx * 0.15) > 9 ? Math.sign(dx - p.vx * 0.15) : 0
    u.jump = p.ground && dy < -20
    u.drop = p.ground && p.stand && dy > 17
    u.down = dy < -19 && (u.jump || p.vy > -157)
    if (u.down) {
      u.angle = Math.PI / 2
      u.fire = true
    }
    if (!u.down) u.fire = false
    u.kick = false
  }
  const safe = g.job === 'vault' && g.gates.find((q) => !q.open)?.target
  if (safe && safe.x - p.x < 178) {
    // Drop through platforms and mark the safe before attempting a kick.
    u.kick = p.target === safe.uid
    u.move = p.x < safe.x - 38 ? 1 : p.x > safe.x - 18 ? -1 : 0
    u.drop = !!p.stand || p.y < 35
    u.angle = Math.atan2(safe.y - p.y, safe.x - p.x)
    u.jump = false
    u.hold = false
    u.fire = !safe.mark && p.y > 135
    return u
  }
  if (key && p.y < key.y - 17) {
    u.hold = false
    u.fire = false
    if (p.stand || p.y < 35) u.drop = true
  }
  if (g.job === 'pulse' && g.clock % 3 > 0.9 && g.clock % 3 < 1.4) u.jump = p.ground
  if (bullet && !p.dashCD && !u.kick && !key && !p.ground) {
    u.kick = true
    u.angle = Math.atan2(p.y > 143 ? -1 : 1, u.move)
  }
  // A short-range pilot needs to chase the bounty when it retreats behind the crew.
  if (p.gun === 'maul' && g.job === 'bounty') {
    const crown = g.gates.find((gate) => !gate.open)?.target
    if (crown && crown.x < p.x - 65 && p.x > g.right - 60) u.move = -1
    if (p.kickHeld) u.kick = false
  }
  return u
}
function test(g, mode, max = 80) {
  let i = 0
  while (g.mode === 'play' && i < max * 60) {
    if (process.env.TRACE && i > 42 * 60 && i % 30 === 0) {
      console.log(
        'trace',
        g.job,
        g.clock.toFixed(1),
        g.players.map((p) =>
          [p.x, p.y, p.vx, p.vy, p.hp, p.aim || p.angle].map((n) => Math.round(n)),
        ),
        g.cam,
      )
    }
    step(
      g,
      g.players.map((p) => control(g, p, mode, i)),
    )
    if (i % 20 === 0) check(g)
    g.sounds.length = 0
    i++
  }
  return g
}
function inspect(g) {
  const p = g.players[0],
    key = g.gates.find((q) => !q.open)?.target
  if (g.mode !== 'play') return
  console.log(
    'timeout',
    g.seed,
    g.job,
    g.level,
    g.mod,
    p.gun,
    p.x.toFixed(1),
    p.y.toFixed(1),
    'hp',
    p.hp,
    'goal',
    key?.kind,
    key?.x,
    key?.y,
    'left',
    g.left,
    'right',
    g.right,
    'enemies',
    g.foes.map((e) => e.kind + ':' + e.hp).join(' '),
  )
}
function first() {
  for (let gun of keys) {
    const results = {}
    for (let mode of ['hold', 'kick', 'tech']) {
      const games = trials.map((seed) => test(load(seed, gun), mode))
      results[mode] = stats(games)
    }
    console.log(gun, JSON.stringify(results))
  }
}
function areas() {
  for (let job of [
    'locks',
    'bounty',
    'power',
    'escape',
    'siege',
    'baron',
    'twins',
    'boss',
    'heist',
    'tower',
    'relay',
    'duel',
    'salvo',
  ]) {
    const results = {}
    for (let mode of ['hold', 'kick', 'tech']) {
      const games = trials.map((seed) => {
        const g = load(seed, process.env.GUN || 'rivet')
        g.level = job === 'boss' ? 9 : job === 'twins' ? 6 : job === 'baron' ? 3 : 1
        stage(g, { scene: 3, job, mod: process.env.MOD || 'normal' })
        return test(g, mode)
      })
      results[mode] = stats(games)
    }
    console.log(job, JSON.stringify(results))
  }
}
if (process.argv.includes('first')) first()
if (process.argv.includes('areas')) areas()
function campaign(seed, gun, mode, crew = 1, hard = false) {
  const g = load(seed, gun, crew, hard)
  for (let i = 0; i < g.totalLegs; i++) {
    test(g, mode)
    if (g.mode !== 'draft') break
    if (g.signal)
      decide(g, process.env.SIGNAL == null ? (seed + g.level) % 2 : Number(process.env.SIGNAL))
    if (g.prize) claim(g, (seed + g.level) % 2)
    let route = g.choices.findIndex((c) => c.job !== 'heist')
    if (mode === 'tech') route = seed % 3
    if (mode === 'tech') extra(g, (route + 1) % 3)
    choose(g, Math.max(0, route))
  }
  inspect(g)
  if (process.env.TRACE) console.log(g.path, g.m, g.players)
  return g
}
function campaigns() {
  for (let mode of process.env.MODE ? [process.env.MODE] : ['hold', 'mash', 'kick', 'tech']) {
    for (let players of process.env.P ? [Number(process.env.P)] : [1, 2]) {
      const games = trials.map((seed, i) =>
        campaign(seed, process.env.GUN || keys[i % keys.length], mode, players, !!process.env.HARD),
      )
      console.log(
        mode,
        players,
        stats(games),
        'reached finale',
        games.filter((g) => g.level === g.totalLegs).length,
        'avg level',
        avg(games, (g) => g.level),
        'avg gameplay seconds',
        avg(games, (g) => g.time),
        'dead',
        games.filter((g) => g.mode === 'dead').map((g) => g.job + ':' + g.level),
      )
    }
  }
}
if (process.argv.includes('campaign')) campaigns()
if (process.argv.includes('trace'))
  campaign(
    +process.env.SEED || 1347,
    process.env.GUN || 'rivet',
    process.env.MODE || 'tech',
    +process.env.P || 2,
  )
if (process.argv.includes('heist')) {
  for (let gun of keys) {
    const games = trials.map((seed) => {
      const g = load(seed, gun)
      g.level = 1
      stage(g, { scene: 3, job: 'heist', mod: process.env.MOD || 'normal' })
      test(g, 'tech')
      inspect(g)
      return g
    })
    console.log(gun, stats(games))
  }
}
