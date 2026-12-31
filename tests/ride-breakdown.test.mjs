import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, mods, blank } from '../catalog.js'
import { start, addFoe } from '../run.js'
import { act, choices, model } from '../session.js'
import { damage, api, step } from '../sim.js'
import { resolveBullet, rescue, reviveTime } from '../pressure.js'
import { mutationIds } from '../mutations.js'
import { freightItems, tickFreight } from '../freight.js'
import { danger, raids } from '../raids.js'
import { tickTrack } from '../track.js'
import { stepBeast } from '../bestiary.js'
import { tickNightCrew } from '../night-crew.js'
import { worldStep } from '../world-events.js'
import { areaTick } from '../areas.js'
import { feedbackURL } from '../beta.js'
import { noteKnockout, ridePages, drawBreakdown, detailsButton } from '../ride-breakdown.js'

const ride = (duo = true) => start(810009, duo ? ['rivet', 'scatter'] : ['rivet'], fresh(),
  false, false, { rule: 3 })

test('A chain counts real adjacent finishers, includes both pilots and never joins two legs', () => {
  const g = ride()
  const [a, b] = g.players
  const pick = () => Object.assign(addFoe(g, 'hound', 220, 233), { warn: 0 })
  const first = pick()
  damage(g, first, 1, b, 'shot')
  assert.equal(g.rideStats, undefined)
  damage(g, first, 1000, a, 'shot')
  assert.equal(b.setups, 1)
  damage(g, pick(), 1000, b, 'kick')
  g.time += 0.96
  damage(g, pick(), 1000, a, 'shot')
  damage(g, pick(), 1000, b, 'kick')
  g.time += 0.05
  damage(g, pick(), 1000, a, 'blast')
  const stats = g.rideStats
  assert.equal(stats.top, 'P1 Service > P2 Kick')
  assert.equal(stats.pairs[stats.top], 2)
  assert.equal(stats.burst, 4)
  assert.equal(stats.bestAt, 'Leg 1')
  assert.equal(stats.window.length, 3)
  g.loop = 1
  g.chain = 0
  damage(g, pick(), 1000, b, 'wreck')
  assert.equal(stats.window.length, 1)
  assert.equal(stats.bestAt, 'Leg 1')
  assert.equal(stats.pairs['P1 Blast > P2 Wreck'], undefined)
  assert.deepEqual(JSON.parse(JSON.stringify(stats)), stats)
})

test('Knockouts come after self-revives, credit a real rescue, and keep each seat separate', () => {
  const g = ride()
  const [p, q] = g.players
  p.hp = 1
  g.m.clutch = true
  api.hurt(g, p, p.x, 1, 'Gap')
  assert.equal(p.hp, 4)
  assert.equal(p.lastKO, undefined)
  p.inv = 0
  p.hp = 1
  resolveBullet(g, { x: p.x, y: p.y, r: 4 }, [p], api)
  assert.deepEqual(p.lastKO, { cause: 'Enemy shot', at: 'Leg 1' })
  assert.equal(p.hp, 0)
  q.x = p.x
  rescue(g, p, [q], reviveTime - 0.01, api)
  assert.equal(q.savesMade, undefined)
  rescue(g, p, [q], 0.01, api)
  assert.equal(q.savesMade, 1)
  assert.ok(p.hp > 0)
  g.job = 'kraken'
  g.level = 7
  delete g.m.clutch
  q.hp = 1
  api.hurt(g, q, q.x, 1, 'press')
  assert.deepEqual(q.lastKO, { cause: 'Bell Diver / Press', at: 'Leg 7' })
  assert.equal(p.lastKO.at, 'Leg 1')
})

test('Track, attack and reprisal names survive actual hits without changing damage', () => {
  for (const [kind, label] of [['saw', 'Track saw'], ['arc', 'Rail arc'], ['lift', 'Hammer lift']]) {
    const g = ride(false), p = g.players[0]
    p.hp = 1
    g.track = [{ x: p.x, kind, timer: 0.7, mode: 'on', phase: 0, slide: 0, h: 50 }]
    tickTrack(g, [p], 1 / 60, api)
    assert.equal(p.lastKO.cause, label)
    assert.equal(g.damageTaken, 1)
  }
  const g = ride(false), p = g.players[0]
  g.raid = 'kraken'
  g.raidAt = 0
  p.hp = 1
  for (let t = 0; t < 124 && p.hp; t++) danger(g, [p], api)
  assert.equal(p.lastKO.cause, raids.kraken[0])
  assert.equal(g.damageTaken, 1)
  for (const [src, name] of [['return', 'Return shot'], ['wave', 'Shockwave'], ['link', 'Link'],
    ['posts', 'Pillars'], ['charge', 'Charge'], ['beam', 'Beam'], ['Lightning', 'Lightning']]) {
    noteKnockout(g, p, src)
    assert.equal(p.lastKO.cause, name)
  }
})

test('Live deck hazards, specialist and loop enemies name the hit that actually cost the last heart', () => {
  function hit(label, attack) {
    const g = ride(false), p = g.players[0]
    g.foes = []
    g.gates = []
    p.hp = 1
    attack(g, p)
    assert.equal(p.lastKO?.cause, label)
    assert.equal(g.damageTaken, 1)
  }
  hit('Lightning', (g, p) => {
    g.world = { livewire: true, bolt: { x: p.x, at: 0, owner: 0 } }
    worldStep(g, api)
  })
  hit('Pulse', g => {
    g.job = 'pulse'
    g.clock = 1.4
    areaTick(g, g.players, api)
  })
  hit('Locker cable', (g, p) => {
    g.freight = { x: p.x, y: p.y, charge: 0, phase: 1, time: 0, flash: 0, active: true,
      alarm: 3, cable: { x: p.x, y: p.y, X: p.x, Y: 0, nx: 1, ny: 0, offset: 0, left: 0 } }
    tickFreight(g, api, addFoe)
  })
  hit('Puffcap', (g, p) => {
    const e = addFoe(g, 'spore', 220, 233)
    Object.assign(e, { mode: 'pod', cd: 0, to: { x: p.x, y: p.y } })
    stepBeast(g, e, p, api.dt, api)
  })
  hit('Rail Shears', (g, p) => {
    const e = addFoe(g, 'hound', 220, 233)
    Object.assign(e, { mode: 'night', night: 'ripper', warn: 0 })
    g.nightWatch = { attack: { uid: e.uid, hit: 0, age: 0.8, lead: 0.8, active: 0.42,
      kind: 'ripper', x: p.x + 65, y: p.y } }
    tickNightCrew(g, api)
  })
})

test('Both complete loadouts, stacks, fusions and evolved items fit even in a long loop', () => {
  const g = ride()
  g.loop = 3
  g.m = Object.fromEntries(Object.keys(mods).map(id => [id, true]))
  g.cargo = Object.fromEntries(Object.keys(freightItems).map(id => [id, 8]))
  g.heirlooms = ['mantle']
  g.contraband = ['winch']
  g.worldEvents = ['pinball']
  g.oddities = ['loom']
  for (const p of g.players) {
    p.genes = Object.fromEntries(mutationIds.map(id => [id, 3]))
    p.evolution = p.id ? 'dragon' : 'quickdraw'
  }
  const pages = ridePages(g)
  assert.equal(pages[1].title, 'P1 build')
  assert.equal(pages[2].title, 'P2 build')
  assert.equal(pages[1].rows[1][0], 'Quickdraw')
  assert.equal(pages[2].rows[1][0], "Dragon's Breath")
  const all = pages.flatMap(page => page.rows || [])
  for (const page of pages) assert.ok((page.rows?.length || 0) <= 10)
  for (const [name, label] of all) assert.ok(name.length + label.length <= 32, name)
  for (const name of ['Boiler room', 'Return trip', 'Moth Mantle', 'Thermal shock', 'Recoil Winch',
    'Pinball Palace', 'Arc Loom', ...Object.values(mods).map(m => m[0])])
    assert.ok(all.some(row => row[0] === name), name)
  assert.equal(all.filter(row => row[1] === 'x8').length, Object.keys(freightItems).length)
})

test('Details only replaces the score panel. Restart still works on every page in both modes', () => {
  const c = { fillRect(x, y, w, h) {
    assert.ok(x >= 20 && x + w <= 230 && y >= 38 && y + h <= 280, [x,y,w,h].join(','))
  } }
  for (const duo of [false, true]) {
    const a = model(), g = ride(duo)
    g.mode = 'dead'
    Object.assign(a, { screen: 'over', age: 0.2, two: duo, g })
    act(a, 'KeyB')
    assert.ok(!a.ridePage)
    const menu = choices(a)
    a.age = 1
    a.cursor = 1
    const live = structuredClone(g)
    act(a, 'KeyB')
    for (let i = 1; i <= ridePages(g).length; i++) {
      assert.equal(a.ridePage, i)
      drawBreakdown(c, a)
      detailsButton(c, a)
      assert.deepEqual(a.bounds.map(b => b.key), ['ArrowLeft', 'KeyB', 'ArrowRight'])
      assert.ok(a.bounds.every(b => b.x >= 129 && b.x + b.w <= 229))
      assert.equal(a.cursor, 1)
      assert.deepEqual(choices(a), menu)
      act(a, 'ArrowRight')
    }
    assert.equal(a.ridePage, 0)
    act(a, 'KeyA')
    assert.equal(a.ridePage, ridePages(g).length)
    act(a, 'KeyD')
    if (duo && feedbackURL) {
      act(a, 'KeyQ')
      assert.ok(a.showPair)
    }
    act(a, 'KeyB')
    assert.equal(a.ridePage, 1)
    assert.ok(!a.showPair)
    assert.deepEqual(g, live)
    act(a, 'Enter')
    assert.equal(a.ridePage, 0)
    assert.equal(a.screen, 'play')
    assert.equal(a.g.seed, g.seed)
    step(a.g, a.g.players.map(() => blank()))
    assert.equal(a.g.rideStats, undefined)
  }
})
