import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, guns } from '../catalog.js'
import { waybills } from '../freight.js'
import { quickTicket, safePart } from '../quick-ticket.js'
import { start, complete, choose } from '../run.js'

function deal(...ids) {
  return {
    players: [{ gun: 'rivet', core: 'cr_wing', hp: 5, max: 5 }],
    m: {}, level: 8, seed: 5793, mode: 'draft',
    choices: ids.map(id => ({ id, job: 'locks', mod: 'normal' })),
  }
}

test('a pin never authorizes a change to movement, aim, trigger behavior or scrap spending', () => {
  const g = deal('rl_purse', 'cloud', 'dive')
  g.pin = 'rl_purse'
  assert.equal(quickTicket(g), -1)
  g.players.push({ gun: 'scatter', core: 'cr_saber' })
  for (const id of ['smart', 'return', 'stun', 'hook', 'charge', 'skate', 'skip', 'clock',
    'wp_choke', 'rl_glide', 'rl_spring', 'rl_wall', 'rl_purse', 'cloud', 'dive'])
    assert.equal(safePart(g, id), false, id)
})

test('a co-op gun or secondary core qualifies only if the part is new and its parent is fitted', () => {
  const g = deal('wp_mine', 'cr_frost', 'wp_link2')
  assert.equal(quickTicket(g), -1)
  g.players.push({ gun: 'scatter', core: 'cr_saber', second: 'cr_void' })
  assert.equal(quickTicket(g), 0)
  g.m.wp_mine = true
  assert.equal(quickTicket(g), 1)
  g.m.wp_link = true
  assert.equal(quickTicket(g), 2)
  g.m.cr_frost = g.m.wp_link2 = true
  assert.equal(quickTicket(g), -1)
})

test('avoid extra route hazards before considering pins, fusions and family parts', () => {
  const g = deal('rl_acid', 'ember', 'wp_link')
  g.m.ice = true
  assert.equal(quickTicket(g), 1)
  g.pin = 'wp_link2'
  assert.equal(quickTicket(g), 2)
  g.choices[2].raid = 'twins'
  assert.equal(quickTicket(g), 1)
  for (const mod of ['fast', 'storm', 'hard', 'frost']) {
    g.choices[1].mod = mod
    assert.equal(quickTicket(g), 0)
  }
  g.m.rl_acid = true
  assert.equal(quickTicket(g), 1)
  g.choices[1].raid = 'oracle'
  assert.equal(quickTicket(g), 2)
})

test('the first ride recognizes the same starter pairs as the ticket screen', () => {
  const g = deal('wp_link', 'flak', 'cash')
  Object.assign(g, { firstStops: true, level: 1, m: { big: true } })
  assert.equal(quickTicket(g), 1)
})

test('a linked freight evolution can tip an otherwise weaker free ticket', () => {
  const g = deal('bat', 'cash', 'wp_salute')
  g.arena = true
  g.cargo = { fuse: 3 }
  assert.equal(waybills(g)[0], 'whistle')
  assert.equal(quickTicket(g), 0)
  const before = structuredClone(g)
  assert.equal(quickTicket(g), 0)
  assert.deepEqual(g, before)
})

test('repeatable supplies only repair a crew that needs it', () => {
  const g = deal('patchKit', 'strongbox', 'bountyBox')
  assert.equal(quickTicket(g), 1)
  g.players[0].hp--
  assert.equal(quickTicket(g), 0)
})

test('seeded departures preserve the original ticket, route and scrap', () => {
  const arms = Object.keys(guns)
  const routes = new Set(), parts = new Set()
  for (let n = 0; n < 64; n++) {
    const crew = [arms[n % 8], arms[(n + 3) % 8]].slice(0, 1 + (n % 2))
    const g = start(n * 719 + 43, crew, fresh(), false, true)
    complete(g)
    const before = structuredClone(g)
    const i = quickTicket(g)
    assert.deepEqual(g, before)
    assert.equal(i, quickTicket(g))
    if (i === -1) {
      assert.ok(g.choices.every(c => !safePart(g, c.id)))
      continue
    }
    const { id, job, mod, scene } = g.choices[i]
    choose(g, i)
    assert.equal(g.level, 2)
    assert.ok(g.m[id])
    assert.ok(g.scrap >= before.scrap)
    assert.equal(g.job, job)
    assert.equal(g.mod, mod)
    assert.equal(g.scene, scene)
    routes.add(job)
    parts.add(id)
  }
  assert.ok(routes.size > 8)
  assert.ok(parts.size > 12)
})
