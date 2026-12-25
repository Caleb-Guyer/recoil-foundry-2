import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, home } from '../catalog.js'
import { start, stage, complete, choose, addFoe } from '../run.js'
import { step, api, damage } from '../sim.js'
import { showField, pilotOrder, rivalCue } from '../show-view.js'
import { observeRun } from '../instinct.js'
import { exchange } from '../showdown.js'
import { rivalAct } from '../rival-act.js'
import { startGuardian, stepGuardian } from '../guardians.js'
import { openSpecial } from '../guardian-specials.js'
import { direction, opening } from '../guardian-steps.js'
import { finalOrder } from '../pilot-hud.js'
import { parallax } from '../parallax.js'
import { counterTip } from '../boss-build.js'

test('Ticket previews use the highlighted gear and identify a pilot-specific counter', () => {
  const g = start(413, ['rivet','forge'], fresh(), false, false)
  const before = JSON.stringify(g)
  assert.equal(counterTip(g, 'queen', 'skate'), '')
  assert.match(counterTip(g, 'queen', 'swarm'), /ally/)
  assert.match(counterTip(g, 'digger', 'skate', 'ice'), /drill/)
  assert.match(counterTip(g, 'oracle', 'skate'), /^P2/)
  assert.ok(!counterTip(g, 'oracle', 'impact').startsWith('P2'))
  assert.equal(JSON.stringify(g), before)
})

function fight(job, seats = 1, x = 158, paired = false) {
  const g = start(563452, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true, {
    difficulty: 0,
    totalLegs: 24,
    firstStops: true,
  })
  g.level = 5
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.clock = g.time = 2
  g.drops = []
  for (const p of g.players) {
    p.x = p.id ? 512 - x : x
    p.hp = p.max
    p.inv = 0
  }
  for (let i = 0; i < 60; i++) observeRun(g)
  const bosses = g.foes.filter((b) => b.boss)
  for (const [i, b] of bosses.entries()) b.hp = paired || !i ? Math.ceil(b.max * 0.45) : 0
  exchange(g, api, assert.fail, rivalAct)
  const s = g.show
  const order = (p) => pilotOrder(s, p, rivalCue(g))
  const tick = (input = () => ({})) =>
    step(
      g,
      g.players.map((p) => ({ ...blank(), ...input(p, order(p)) })),
    )
  const until = (done, input) => {
    for (let i = 0; i < 490 && !done(); i++) tick(input)
    assert.ok(done(), job + ' never reached ' + String(done))
  }
  return { g, p: g.players[0], s, e: bosses[0], bosses, t: s.trio, until, order, tick }
}

function draw(g) {
  const before = JSON.stringify(g.show)
  showField(
    {
      fillRect(...v) {
        assert.ok(v.every(Number.isFinite))
      },
    },
    g,
  )
  assert.equal(JSON.stringify(g.show), before)
}

test('A frost hit freezes one locked drill. Further hits cannot keep it frozen or move its target', () => {
  for (const fire of [false, true]) {
    const { g, s, until } = fight('digger', 1, 110)
    const b = s.bore
    const original = b.launch
    g.m.ice = true
    until(
      () => b.locked,
      () => ({ fire }),
    )
    const end = b.end
    if (fire) {
      assert.equal(b.thaw, b.lock + 0.55)
      assert.equal(rivalCue(g).action, 'DRILL FROZEN')
      draw(g)
    }
    assert.equal(b.launch, original + (fire ? 0.55 : 0))
    until(
      () => b.go,
      () => ({ fire }),
    )
    assert.equal(b.end, end)
    assert.ok(s.age >= b.launch && s.age - b.launch < 0.018)
  }
})

test('Vesper hatches one friendly wasp per clutch. It can block one shot and sting once', () => {
  const { g, s, e, tick, until } = fight('queen', 2)
  g.oddities = ['foundry']
  const h = s.hive
  until(
    () => h.ally,
    () => ({ fire: true }),
  )
  const w = h.ally
  const blocked = () => ({ x: w.x, y: w.y, act: true, r: 4, vx: 0, vy: 0, t: 0 })
  const b = blocked(),
    other = blocked()
  g.enemy.push(b, other)
  tick()
  assert.ok(w.blocked)
  assert.ok(b.remove && !other.remove)
  draw(g)
  const stored = e.stored || 0
  until(() => w.stung)
  assert.ok(e.stored > stored)
  until(
    () => h.broken >= 2,
    () => ({ fire: true }),
  )
  assert.equal(h.ally, w)
  assert.equal(h.nests.filter((n) => n.friendly).length, 1)
})

test('Star Reader copies the fired explosive, with a visible return for the correct pilot only', () => {
  const { g, s, e, until, tick } = fight('oracle', 2)
  const [lead, other] = s.sky.tracks
  g.players[0].gun = 'forge'
  tick()
  tick(() => ({ fire: true }))
  until(() => lead.spark && other.spark)
  assert.equal(lead.spark.returnFire, true)
  assert.equal(other.spark.returnFire, false)
  draw(g)
  const stored = e.stored || 0
  const when = lead.spark.when
  until(() => lead.burnt)
  assert.ok(s.age >= when && e.stored > stored)
  assert.ok(!g.enemy.some((b) => b.echoOf === 0))
  assert.ok(!other.burnt)
  until(
    () => lead.spark,
    () => ({ fire: true }),
  )
  assert.equal(lead.spark.returnFire, false)
})

test('A charged valve cuts active harpoons but leaves unrelated shots alone', () => {
  const { g, e, s, until, tick } = fight('kraken', 1, 110)
  g.m.chain = true
  const v = s.tide
  const steer = (p, call) => ({
    move: Math.abs(v.x - p.x) > 11 ? Math.sign(v.x - p.x) : 0,
    jump: call === 'JUMP',
    hold: true,
  })
  until(() => v.open && rivalCue(g).calls[0] === 'KICK', steer)
  const bolt = { act: true, x: 64, y: 126, r: 5, t: 0, vx: 0, vy: 0 },
    other = { ...bolt, act: false }
  g.enemy.push(bolt, other)
  tick(() => ({ kick: true }))
  assert.ok(v.drain && bolt.remove && !other.remove)
  assert.ok(e.stored > 0)
})

test("The Baron's kick destroys only one chained hazard even with two pilots", () => {
  const { g, e, s, t, until, tick } = fight('baron', 2, 256)
  g.m.hot = true
  until(() => rivalCue(g).calls[0] === 'KICK')
  for (const x of [60, 420])
    t.fragments.push({ x, from: x, y: 230, start: s.age + 1, dir: 1, speed: 250 })
  tick(() => ({ kick: true }))
  assert.ok(t.blast && e.stored > 0)
  assert.equal(t.fragments.filter((f) => f.gone).length, 1)
  assert.equal(t.points, 1)
})

test('A heavy stomp shocks both live saws and replenishes a spent spring', () => {
  const { g, p, t, bosses, until, order, tick } = fight('twins', 1, 158, true)
  g.m.stomp = true
  until(() => order(p) === 'JUMP')
  for (let i = 0; i < 9; i++) tick()
  tick(() => ({ jump: true, hold: true }))
  p.springs = 1
  until(
    () => t.crash,
    () => ({ hold: true }),
  )
  assert.equal(p.springs, 2)
  assert.equal(bosses.length, 2)
  assert.ok(t.crushed && bosses.every((b) => b.stored > 0))
})

test('Two Marshal counters in the same draw share one purse', () => {
  const { g, t, until, tick } = fight('marshal', 2)
  g.m.bounce = true
  until(() => t.online)
  const before = g.scrap
  tick(() => ({ fire: true }))
  assert.ok(t.stolen && t.lines.every((l) => l.cut))
  assert.equal(g.scrap, before + 2)
})

function secret(id) {
  const g = start(122334, ['rivet'], fresh(), false, true, { difficulty: 0 })
  g.sidingPass = id
  complete(g)
  choose(g, 0, true)
  g.done = g.total
  const e = startGuardian(g, api, addFoe),
    h = g.guardian,
    p = g.players[0]
  Object.assign(p, { x: 137, y: 234, vx: 0, vy: 0, ground: true, inv: 0 })
  Object.assign(e, { x: 393, y: 91 })
  h.round = 1
  openSpecial(g, e, h, g.players, api, 0, 1)
  return { g, e, h, p, q: h.phrase }
}

test('A returning knot cuts twice, a tuned chime restores its spring, a stolen coin pays once', () => {
  for (const id of ['loom', 'bells', 'mint']) {
    const { g, e, h, p, q } = secret(id)
    g.oddities = [{ loom: 'guillotine', bells: 'loom', mint: 'loan' }[id]]
    const scrap = g.scrap
    if (id === 'loom') g.shots.push({ p, x: q.x, y: q.y, r: 3 })
    if (id === 'mint') p.x = q.x
    for (let f = 0; f < 280 && h.phrase === q; f++) {
      if (id === 'bells') step(g, [{ ...blank(), kick: direction(opening(g, p), p) === 'KICK' }])
      else stepGuardian(g, e, g.players, api)
    }
    assert.ok(q.returned, id)
    assert.equal(e.max - e.hp, id === 'loom' ? 116 : 78)
    if (id === 'bells') assert.equal(p.springs, 2)
    assert.equal(g.scrap, scrap + (id === 'mint' ? (g.mod === 'jackpot' ? 8 : 5) : 0))
  }
})

function finale(job) {
  const g = start(254801, ['rivet'], fresh(), false, false, { totalLegs: 24, difficulty: 0 })
  g.level = 23
  stage(g, { job, scene: home[job], mod: 'normal' })
  g.firstBoss = 'digger'
  const p = g.players[0],
    e = g.foes[0]
  damage(g, e, e.max, p)
  return { g, e, p, tick: (input = {}) => step(g, [{ ...blank(), ...input }]) }
}

test('A coupler reversal grants one repair without bypassing the segment', () => {
  const { g, p, e, tick } = finale('boss')
  g.oddities = ['thorn']
  const b = g.brake
  Object.assign(p, { x: b.x, y: b.y })
  for (let i = 0; i < 160 && finalOrder(g, p, e) !== 'KICK'; i++) tick()
  const before = e.hp
  p.hp-- // Brake heals a solo pilot before the coupler actually opens.
  tick({ kick: true })
  assert.ok(e.patched && b.wave.reversed)
  assert.equal(p.hp, p.max)
  assert.equal(e.hp, before)
})

test('A primed star splits across two lit lamps, leaving the Lantern shrouded', () => {
  const { g, p, e, tick } = finale('ghost')
  g.oddities = ['turntable']
  p.x = 256
  for (let i = 0; i < 120 && !e.prism?.stars[0]; i++) {
    const s = e.prism
    tick({ jump: s && s.age === Math.round(s.strike * 0.61) - 28, hold: true })
  }
  const s = e.prism
  assert.ok(s.stars[0])
  const lamps = g.foes.filter((f) => f.lamp)
  Object.assign(p, { x: 8, y: 38, fireHeld: true })
  while (s.age < s.strike) parallax(g, e, api)
  assert.equal(lamps.filter((f) => f.hp === Math.floor(f.max / 2)).length, 1)
  assert.equal(lamps.filter((f) => f.hp === f.max - Math.ceil(f.max / 4)).length, 1)
  assert.ok(e.shroud)
})
