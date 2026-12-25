import { control } from './campaign.mjs'
import fs from 'node:fs'
// Run in memory with identical inputs on two builds by pointing BASE to
// the other source directory relative to this test. OUT writes optional JSON.
const root = process.env.BASE || '..'
const { start, claim, extra, choose } = await import(root + '/run.js')
const { fresh, guns, bosses } = await import(root + '/catalog.js')
const { step } = await import(root + '/sim.js')
const { decide } = await import(root + '/signals.js')
const out = []
const len = Number(process.env.LEGS || 24),
  runs = Number(process.env.N || 12)
const mode = process.env.MODE || 'tech'
const sum = (rows, f) => rows.reduce((n, m) => n + f(m), 0)
const avg = (rows, f) => +(sum(rows, f) / Math.max(rows.length, 1)).toFixed(2)
const crewList = process.env.P ? [+process.env.P] : [1, 2]
for (const count of crewList) {
  for (let j = 0; j < runs; j++) {
    const i = j + Number(process.env.OFFSET || 0)
    const seed = 1347 + i * 4079
    const gun = Object.keys(guns)[i % 8]
    const opts = { totalLegs: len }
    const loadout = Array(count).fill(gun)
    if (process.env.MIX) {
      const cores = ['cr_wing', 'cr_saber', 'cr_turret', 'cr_void', 'cr_pack', 'cr_echo']
      opts.cores = [cores[i % 6], cores[(i + 3) % 6]]
      if (count === 2) loadout[1] = Object.keys(guns)[(i + 3) % 8]
    }
    const g = start(seed, loadout, fresh(), false, !process.env.MIX, opts)
    while (g.mode === 'play') {
      const boss = bosses.includes(g.job)
      const hp = () => sum(g.players, (p) => p.hp)
      const row = {
        seed,
        count,
        gun,
        level: g.level,
        job: g.job,
        mod: g.mod,
        parts: Object.keys(g.m).length,
        boss,
        arena: g.arena,
        hp: hp(),
        max: sum(g.players, (p) => p.max),
        kills: g.kills,
        downs: 0,
        ups: 0,
        close: 0,
        peak: 0,
        perPilot: g.players.map((p) => 0),
        attackTime: 0,
      }
      let i = 0
      while (g.mode === 'play' && i < 4800) {
        const h = g.players.map((p) => p.hp)
        const orders = g.players.map((p) => control(g, p, mode, i))
        step(g, orders)
        if (
          g.players.length === 2 &&
          Math.hypot(g.players[0].x - g.players[1].x, g.players[0].y - g.players[1].y) < 42
        )
          row.close++
        g.players.forEach((p, k) => {
          if (!p.hp && h[k] > 0) row.downs++
          if (p.hp && !h[k]) row.ups++
          if (p.hp < h[k]) row.perPilot[k] += h[k] - p.hp
        })
        if (g.enemy.length > row.peak) row.peak = g.enemy.length
        if (
          !row.attackTime &&
          g.foes.some((e) => e.boss && e.mode !== 'idle' && e.mode !== 'sleep')
        )
          row.attackTime = g.clock
        i++
        g.sounds.length = 0
      }
      row.time = +g.clock.toFixed(2)
      row.close = +(row.close / i).toFixed(2)
      row.kills = g.kills - row.kills
      row.after = hp()
      row.hits = g.hitsTaken
      row.scrap = g.scrap
      row.harm = g.damageTaken ?? row.hits
      row.heals = row.harm + row.after - row.hp
      row.outcome = g.mode
      if (g.pressure) row.pressure = g.pressure.count
      out.push(row)
      if (g.mode !== 'draft') break
      if (g.signal)
        decide(g, process.env.SIGNAL == null ? (seed + g.level) % 2 : Number(process.env.SIGNAL))
      if (g.prize) claim(g, (seed + g.level) % 2)
      if (mode === 'tech') extra(g, ((seed % 3) + 1) % 3)
      choose(g, seed % 3)
    }
  }
  const rows = out.filter((r) => r.count === count)
  const end = rows.filter((r) => r.outcome !== 'draft')
  console.log(
    'Runs',
    runs,
    'pilots',
    count,
    'wins',
    end.filter((r) => r.outcome === 'win').length,
    'downs',
    sum(rows, (r) => r.downs),
    'revives',
    sum(rows, (r) => r.ups),
    'timeouts',
    end.filter((r) => r.outcome === 'play').length,
  )
  console.log(
    'losses',
    end
      .filter((r) => r.outcome !== 'win')
      .map((r) => r.gun + '-' + r.level + '-' + r.job + '-' + r.outcome)
      .join(' '),
  )
  console.log(
    'type n secs parts hits/pilot harm/pilot heals/pilot hp% (end) flawless% peakShots close%',
  )
  const seg = (name, rows) => {
    if (rows.length)
      console.log(
        name,
        rows.length,
        ...[
          (r) => r.time,
          (r) => r.parts,
          (r) => r.hits / count,
          (r) => r.harm / count,
          (r) => r.heals / count,
          (r) => (100 * r.after) / r.max,
          (r) => 100 * +(r.hits === 0),
          (r) => r.peak,
          (r) => 100 * r.close,
        ].map((f) => avg(rows, f)),
      )
  }
  for (let b = 0; b < 4; b++) {
    const rr = rows.filter((r) => Math.ceil((r.level / len) * 4) === b + 1)
    seg(
      'Q' + (b + 1),
      rr.filter((r) => !r.boss),
    )
    seg(
      'boss' + (b + 1),
      rr.filter((r) => r.boss),
    )
  }
  if (process.env.DETAIL)
    for (let id of new Set(rows.map((r) => r.job)))
      seg(
        id,
        rows.filter((r) => r.job === id),
      )
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out))
