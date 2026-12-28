import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, ticketStock } from '../catalog.js'
import { gunPaths } from '../gun-paths.js'
import { choose, complete, extra, start } from '../run.js'
import { nextEvolution, waybills } from '../freight.js'
import { quickLoad } from '../quick-builds.js'
import { announceTicket, planStop } from '../quick-stops.js'
import { quickTicket, safeGoal, safePart } from '../quick-ticket.js'

function stop(seed = 4121) {
  const g = start(seed, ['rivet', 'scatter'], fresh(), false, false)
  g.level = 7
  g.players[0].evolution = 'redshift'
  g.players[1].evolution = 'aftershock'
  g.arena = true
  g.job = 'siege'
  g.mode = 'draft'
  g.choices = ['cash', 'flak', 'shield'].map(id => ({ id, job: 'locks', scene: 2, mod: 'normal' }))
  g.path = Array.from({ length: 7 }, () => ({ job: 'locks' }))
  g.signal = g.prize = null
  g.m = {}
  g.cargo = {}
  return g
}

test('same seed, different shop picks, different fusion. No route or redraw changes', () => {
  for (const [part, mate, name] of [['ice', 'ember', 'Thermal shock'], ['jet', 'stomp', 'Meteor'],
    ['orbit', 'shield', 'Iron halo'], ['hot', 'pool', 'Fireball']]) {
    const g = stop()
    g.m[part] = true
    g.lastShop = 6
    g.path[6].part = part
    const snapshot = structuredClone(g)
    const load = quickLoad(g, 0)
    assert.equal(load.id, mate)
    assert.deepEqual(quickLoad(JSON.parse(JSON.stringify(g)), 0), load)
    assert.deepEqual(g, snapshot)
    choose(g, 0, false, load)
    assert.equal(g.path.at(-1).part, mate)
    assert.equal(g.m[mate], true)
    assert.equal(g.job, 'locks')
    assert.equal(g.scene, 2)
    assert.equal(g.freeRoll, snapshot.freeRoll)
    assert.equal(g.scrap, snapshot.scrap)
    assert.equal(g.cargo[load.cargo], 1)
    g.toastT = 0
    announceTicket(g, mate)
    assert.ok(g.toast.includes(name))
  }
})

test('a bought extra and the free part can both grow, even after a save', () => {
  const g = stop()
  g.scrap = 150
  g.choices[0].id = 'ice'
  g.choices[1].id = 'wp_mine'
  extra(g, 1)
  const saved = JSON.parse(JSON.stringify(g))
  choose(saved, 0)
  assert.equal(saved.path.at(-1).extra, 'wp_mine')
  assert.equal(saved.extraPart, undefined)
  saved.lastShop = 7
  complete(saved)
  assert.equal(quickLoad(saved, 0).id, 'wp_mine2')
  saved.m.wp_mine2 = true
  saved.level++
  assert.equal(quickLoad(saved, 0).id, 'ember')
})

test('a dealt pin follows real prerequisites without following a raid or forcing a manual part', () => {
  const g = stop()
  g.pin = 'wp_link2'
  Object.assign(g.choices[2], { id: 'wp_link', raid: 'queen' })
  const i = quickTicket(g)
  assert.notEqual(i, 2)
  assert.equal(quickLoad(g, i).id, 'wp_link')
  g.m.wp_link = true
  g.choices[2].id = 'wp_link2'
  assert.equal(quickLoad(g, i).id, 'wp_link2')
  g.pin = g.choices[2].id = 'smart'
  g.m.split = true
  g.lastShop = 6
  g.path[6].part = 'split'
  assert.notEqual(quickLoad(g, i).id, 'smart')
})

test('fresh mutation offers can follow every evolution without silently installing a second passive', () => {
  for (const path of Object.values(gunPaths).flat()) {
    const g = stop()
    const p = g.players[1]
    p.gun = path.gun
    p.evolution = path.id
    const passive = path.gene === 'heart' ? 'scrap' : 'heart'
    p.genes = { [passive]: 3 }
    g.splices = [{ pilot: 1, options: ['echo', 'wraith', 'scrap', 'heart', 'boiler']
      .filter(id => id !== passive && id !== path.gene).slice(0, 3) }]
    planStop(g)
    assert.deepEqual(p.genes, { [passive]: 3 })
    assert.ok(g.splices[0].options.includes(path.gene), path.id)
    assert.equal(new Set(g.splices[0].options).size, 3)
  }
})

test('manual prerequisites need an explicit choice before pursuing their upgrades', () => {
  const g = stop()
  assert.equal(safeGoal(g, 'wp_choke2'), false)
  assert.equal(safeGoal(g, 'rl_drums'), false)
  assert.equal(safeGoal(g, 'cr_skip'), false)
  g.m.wp_choke = g.m.rl_spring = true
  assert.equal(safeGoal(g, 'wp_choke2'), true)
  assert.equal(safeGoal(g, 'rl_drums'), true)
  assert.equal(safePart(g, 'rl_drums'), false)
})

test('a short Express ride can branch or specialize on the same specimen without a menu', () => {
  const results = new Set()
  for (let seed = 100; seed < 132; seed++) {
    const g = stop(seed)
    g.totalLegs = 10
    g.players[1].genes = { echo: 2 }
    g.splices = [{ pilot: 1, options: ['boiler', 'echo', 'scrap'] }]
    planStop(g)
    assert.deepEqual(g.splices, [])
    const genes = g.players[1].genes
    assert.ok(!genes.boiler)
    assert.equal(genes.echo + (genes.scrap || 0), 3)
    results.add(genes.echo)
  }
  assert.deepEqual(results, new Set([2, 3]))
})

test('a pilot with no matching ingredient goes first. Freight stays on paid-out legs', () => {
  for (const seat of [0, 1]) {
    const g = stop()
    const [a, b] = [gunPaths.rivet[1], gunPaths.scatter[2]]
    const paths = [a, b]
    g.players[1 - seat].genes = { [paths[1 - seat].gene]: 1 }
    const tally = {}
    for (let n = 0; n < 128; n++) {
      g.seed = 20000 + n * 109
      const { cargo } = quickLoad(g, 0)
      tally[cargo] = (tally[cargo] || 0) + 1
    }
    assert.ok(tally[paths[seat].cargo] > 40)
    assert.ok(tally[paths[seat].cargo] > (tally[paths[1 - seat].cargo] || 0))
    g.arena = false
    assert.equal(quickLoad(g, 0).cargo, undefined)
    g.job = 'escape'
    g.cargo = { fuse: 3 }
    assert.ok(nextEvolution(g, quickLoad(g, 0).cargo) >= 0)
  }
})

test('varied seeds change the build on identical deals without adding loot or losing eligibility', () => {
  const g = stop()
  const parts = new Set(), cargo = new Set()
  for (let n = 0; n < 256; n++) {
    g.seed = 100000 + n * 239
    const i = quickTicket(g)
    const load = quickLoad(g, i)
    assert.ok(safePart(g, load.id))
    assert.ok(ticketStock[load.id])
    assert.ok(waybills(g)[i] && load.cargo)
    assert.deepEqual(quickLoad(g, i), load)
    parts.add(load.id)
    cargo.add(load.cargo)
  }
  assert.ok(parts.size > 24)
  assert.ok(cargo.size > 12)
})
