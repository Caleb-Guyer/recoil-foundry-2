import assert from 'node:assert/strict'
import test from 'node:test'
import { act, model, tick, choices } from '../session.js'
import { start, complete } from '../run.js'
import { blank, ticketStock } from '../catalog.js'
import { signal } from '../signals.js'
import { boardingTicket, planStop } from '../quick-stops.js'
import { mutationRank } from '../mutations.js'

test.beforeEach(t => {
  const data = new Map()
  const saved = globalThis.localStorage
  globalThis.localStorage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v), clear: () => data.clear() }
  t.after(() => {
    if (saved) globalThis.localStorage = saved
    else delete globalThis.localStorage
  })
})

function ride(seats = 1, totalLegs = 24, seed = 396542) {
  const a = model()
  a.two = seats === 2
  a.screen = 'play'
  a.g = start(seed, ['rivet', 'scatter'].slice(0, seats), a.prof, false, true,
    { totalLegs, difficulty: 0, firstStops: true })
  return a
}
function pick(a, i = 0, key = 'Enter') {
  a.age = 1
  act(a, key, i)
}
function resume() {
  const a = model()
  pick(a, choices(a).indexOf('Continue'))
  return a
}
function clear(a) {
  a.g.finish = 0.001
  a.g.freeze = 0
  tick(a, a.g.players.map(blank))
}

test('Quick is the default and switching to Full via pause restores every counter', () => {
  const a = ride()
  assert.equal(a.opts.fullStops, false)
  act(a, 'Escape')
  pick(a, choices(a).indexOf('Options'))
  pick(a, choices(a).indexOf('Stops'), 'ArrowRight')
  assert.equal(model().opts.fullStops, true)
  act(a, 'Escape')
  act(a, 'Escape')
  assert.equal(a.screen, 'play')
  a.g.stops[1] = 'stow'
  clear(a)
  assert.equal(a.screen, 'signal')
  pick(a)
  assert.equal(resume().screen, 'draft')
  pick(a)
  assert.equal(a.g.level, 2)
})

test('quiet legs bank one real ticket with no redraw, extra purchase or stale draft on Continue', () => {
  const a = ride()
  clear(a)
  assert.equal(a.screen, 'draft')
  pick(a)
  const g = a.g
  g.stops[2] = 'stow'
  g.scrap = 124
  const rolls = g.freeRoll
  clear(a)
  assert.equal(a.screen, 'play')
  assert.equal(g.level, 3)
  assert.equal(g.freeRoll, rolls)
  assert.ok(!g.purchases && g.scrap >= 124)
  assert.equal(g.journal.at(-1).id, 'stow')
  const b = resume()
  assert.equal(b.screen, 'play')
  assert.equal(b.g.level, 3)
  assert.equal(b.g.journal.length, g.journal.length)
  assert.equal(b.g.path.length, 3)
  assert.ok(b.g.m[g.path.at(-1).part])
  assert.equal(b.g.quickStop, undefined)
  assert.deepEqual(b.g.m, g.m)
  assert.equal(b.g.rng, g.rng)
  assert.equal(b.g.time, g.time)
})

test('an upgrade for one pilot does not cost the other their mutation choice', () => {
  const a = ride(2)
  const g = a.g
  g.players[1].genes = { arsenal: 1 }
  g.sampleTaken = true
  clear(a)
  assert.equal(a.screen, 'splice')
  assert.deepEqual(g.splices.map(q => q.pilot), [0])
  const b = resume()
  assert.equal(mutationRank(b.g.players[1], 'arsenal'), 2)
  const id = b.g.splices[0].options[1]
  pick(b, 1)
  const c = resume()
  assert.equal(c.screen, 'play')
  assert.equal(mutationRank(c.g.players[0], id), 1)
  assert.equal(mutationRank(c.g.players[1], 'arsenal'), 2)
})

test('both pilots evolve independently and keep one free cache after reloading each choice', () => {
  const a = ride(2, 10)
  a.g.level = 3
  clear(a)
  assert.equal(a.screen, 'evolve')
  assert.equal(a.g.oddities.length, 1)
  assert.ok(!a.g.faults?.length)
  pick(a, 1)
  const b = resume()
  assert.equal(b.screen, 'evolve')
  assert.equal(b.g.players[0].evolution, 'redshift')
  pick(b, 2)
  const c = resume()
  assert.equal(c.screen, 'play')
  assert.equal(c.g.level, 4)
  assert.deepEqual(c.g.players.map(p => p.evolution), ['redshift', 'aftershock'])
  assert.deepEqual(c.g.oddities, a.g.oddities)
  clear(c)
  assert.equal(c.screen, 'signal')
  assert.equal(c.g.signal.id, 'current')
  const won = Object.keys(c.g.m).filter(k => ticketStock[k][2] === 'trophy')
  assert.equal(won.length, 1)
  assert.equal(c.g.prize, null)
  pick(c, 1)
  assert.ok(c.g.m[won[0]])
  assert.equal(c.g.worldEvents.length, 1)
})

test('a secret key opens the first eligible counter once, and free extras always get a counter', () => {
  const a = ride()
  a.g.sidingPass = 'loom'
  clear(a)
  const b = resume()
  assert.equal(b.screen, 'draft')
  assert.equal(b.g.offeredPass, 'loom')
  pick(b)
  b.g.stops[2] = 'stow'
  clear(b)
  assert.equal(b.screen, 'play')
  assert.equal(b.g.sidingPass, 'loom')
  b.g.line.free = true
  clear(b)
  assert.equal(b.screen, 'evolve')
  pick(b)
  assert.equal(b.screen, 'draft')
  const funds = b.g.scrap
  pick(b, 0, 'KeyX')
  assert.equal(b.g.scrap, funds)
  assert.ok(b.g.bonus)
  act(b, 'ArrowUp')
  pick(b, b.cursor)
  assert.equal(b.g.siding.id, 'loom')
})

test('early risky deals pass instead of charging the pilot or replacing a scheduled rival', () => {
  for (const id of ['shop', 'debt', 'switch', 'weather']) {
    const g = ride().g
    g.level = 2
    complete(g)
    g.signal = signal(g, id)
    const before = [g.scrap, g.firstBoss, g.players[0].max, g.freeRoll, g.rng]
    planStop(g)
    assert.equal(g.signal, null)
    assert.equal(g.journal.at(-1).key, 'pass')
    assert.deepEqual([g.scrap, g.firstBoss, g.players[0].max, g.freeRoll, g.rng], before)
    for (const [i, key] of ['rl_purse', 'skate', 'cloud'].entries()) g.choices[i].id = key
    assert.equal(boardingTicket(g), -1)
  }
})

for (const legs of [10, 24]) for (const seats of [1, 2])
  test('Quick and Full retain the same reward slots through two laps, ' + legs + ' legs / ' + seats + 'P', () => {
    function campaign(full) {
      localStorage.clear()
      const a = ride(seats, legs, 86571)
      a.opts.fullStops = full
      let decisions = 0
      for (let lap = 0; lap < 2; lap++) {
        if (lap) pick(a, 1)
        for (let level = 1; level <= legs; level++) {
          assert.equal(a.screen, 'play')
          assert.equal(a.g.level, level)
          assert.equal(a.g.path.length, level)
          if (a.g.specimen) { a.g.sampleTaken = true; a.g.lastSample = level }
          clear(a)
          if (level === legs) break
          for (let j = 0; j < 8 && a.screen !== 'play'; j++) {
            decisions++
            pick(a, a.screen === 'signal' && a.g.signal.id === 'night' && lap ? 1 : 0)
          }
          assert.equal(a.check.mode, 'play')
          assert.equal(a.check.level, level + 1)
          assert.ok(ticketStock[a.g.path.at(-1).part])
          assert.ok(!a.g.signal && !a.g.prize && !a.g.chest && !a.g.splices?.length)
        }
        assert.equal(a.g.mode, 'win')
        assert.ok(a.g.players.every(p => p.evolution))
        assert.equal(a.g.profile.wins, 1)
      }
      assert.equal(a.g.job, 'conductor')
      assert.equal(a.g.contraband.length, 3)
      assert.equal(a.g.profile.miles, 2 * legs)
      return decisions
    }
    assert.ok(campaign(false) <= 0.65 * campaign(true))
  })
