import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh, mods, midbosses, ticketStock, deal } from '../catalog.js'
import { start, canLoop, loopRide, complete, choose, fit, reroll, claim } from '../run.js'
import { model, act, tick, choices } from '../session.js'
import { dispatchOffer, discover, announceLinks } from '../dispatches.js'
import { signal, decide, itinerary } from '../signals.js'
import { worldEvents } from '../world-events.js'
import { oddities, oddityHooks } from '../oddities.js'
import { tier } from '../pressure.js'

function select(a, i = 0, key = 'Enter') {
  a.age = 0.51
  act(a, key, i)
}
function storage(t) {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) }
  t.after(() => delete globalThis.localStorage)
  return data
}
function resume() {
  const a = model()
  assert.equal(choices(a)[0], 'Continue')
  select(a)
  return a
}
test('Caches and line changes fit in vacant slots without moving a scheduled junction', () => {
  const all = new Set()
  for (const totalLegs of [10, 24])
    for (let seed = 1; seed <= 4096; seed++) {
      const g = {
        seed,
        totalLegs,
        stops: itinerary(seed, totalLegs),
        firstStops: seed % 2 === 0,
        players: [{}],
        mode: 'draft',
        rng: 131,
      }
      const found = []
      const keys = []
      for (g.level = 1; g.level < totalLegs; g.level++) {
        const offer = dispatchOffer(g)
        if (!offer) continue
        assert.ok(!g.stops[g.level])
        if (g.firstStops) assert.ok(g.level >= 3)
        assert.deepEqual(dispatchOffer(g), offer)
        assert.equal(g.rng, 131)
        found.push(offer.id)
        for (const c of offer.choices) {
          assert.ok(!keys.includes(c.key))
          keys.push(c.key)
          all.add(c.key)
        }
        g.signal = offer
        assert.equal(decide(g, 2), true)
        assert.equal(decide(g, 0), false)
        assert.equal(g.oddities, undefined)
        assert.equal(g.worldEvents, undefined)
      }
      assert.equal(found.filter((x) => x === 'cache').length, totalLegs === 10 ? 2 : 4)
      assert.equal(found.filter((x) => x === 'current').length, totalLegs === 10 ? 1 : 2)
    }
  assert.deepEqual(all, new Set([...Object.keys(worldEvents), ...Object.keys(oddities)]))
})
test('Corruption deals visible tradeoffs without replacement, including across loops', () => {
  const hands = new Set()
  for (let seed = 1; seed <= 24; seed++) {
    const g = { seed, totalLegs: 10, level: 3, players: [{}], mode: 'draft', line: {}, sounds: [] }
    const table = {}
    for (let i = 0; i < 5; i++) {
      if (i === 2) {
        g.origin = { seed }
        g.seed += 199
        g.loop = 1
      }
      g.signal = dispatchOffer(g)
      const c = g.signal.choices[1]
      assert.equal(c.detail, oddities[c.cost].detail)
      assert.ok(decide(g, 1))
      assert.equal(g.journal.at(-1).detail, c.detail)
      assert.equal(g.faults.at(-1), c.cost)
      table[c.key] = c.cost
    }
    assert.equal(new Set(g.faults).size, 5)
    assert.equal(table.loan, 'loan')
    assert.ok(!g.line.loan)
    hands.add(['guillotine', 'tar', 'thorn', 'zenith'].map((k) => table[k]).join('/'))
  }
  assert.equal(hands.size, 24)
  const g = { oddities: ['guillotine'], faults: ['zenith'] }
  const info = { cd: 0.4 },
    b = { d: 10, r: 1, through: 0 }
  oddityHooks.fire(g, {}, info, {})
  oddityHooks.shot(g, { ground: true }, b)
  assert.equal(info.cd, 0.4)
  assert.equal(b.d, 15)
  assert.equal(b.kind, 'saw')
})
test('A secret found in play shows its recipe once, and remembers which pilots qualify', () => {
  const g = start(9944, ['rivet', 'rail'], fresh(), false, false, {
    mutations: ['plain', 'arsenal'],
  })
  g.oddities = ['foundry', 'loom']
  discover(g)
  discover(g)
  assert.equal(g.journal.length, 1)
  assert.equal(g.journal[0].who, 'P2')
  assert.equal(g.journal[0].line, 'Pocket Foundry + Living Arsenal')
  g.players[0].genes = { arsenal: 1 }
  g.cargo = { ice: 1 }
  g.clock = 0.25
  g.toastT = 0
  announceLinks(g)
  assert.equal(g.journal[0].who, 'Crew')
  assert.equal(g.journal.length, 2)
  assert.equal(g.toast, 'Secret / Armored Column')
  g.clock = 0.5
  announceLinks(g)
  assert.equal(g.newLinks.length, 1)
  g.toastT = 0
  announceLinks(g)
  assert.equal(g.toast, 'Secret / Frost Line')
  assert.equal(g.newLinks.length, 0)
})
for (const totalLegs of [10, 24])
  test('Continue at every counter and bank only the first win on ' + totalLegs + ' legs', (t) => {
    storage(t)
    let a = model()
    a.opts.fullStops = true
    const seed = 327541
    a.g = start(seed, totalLegs === 10 ? ['rivet'] : ['rivet', 'scatter'], a.prof, false, true, {
      totalLegs,
      difficulty: 0,
      firstStops: true,
      mutations: ['heart', 'arsenal'],
    })
    a.screen = 'play'
    let initialTime
    for (let lap = 0; lap <= 3; lap++) {
      const first = a.g.firstBoss
      const opening = a.g.scene
      for (let leg = 1; leg <= totalLegs; leg++) {
        const g = a.g
        assert.equal(a.screen, 'play')
        assert.equal(g.level, leg)
        if (lap && leg === 1) {
          assert.ok(g.pursuers.includes(g.raid))
          assert.equal(tier(g), Math.min(lap, 3))
        }
        // Exercise real rewards and saves, advancing just the combat countdown.
        g.finish = 0.001
        tick(a)
        if (leg === totalLegs) break
        while (a.screen === 'evolve') select(a)
        if (a.screen === 'signal') {
          const offer = g.signal
          a = resume()
          assert.equal(a.screen, 'signal')
          assert.deepEqual(a.g.signal, offer)
          const at =
            offer.id === 'night'
              ? 0
              : offer.id === 'cache'
                ? lap % 2
                : offer.id === 'current'
                  ? 1
                  : 2
          select(a, at)
          const picks = JSON.stringify([a.g.oddities, a.g.faults, a.g.worldEvents])
          a = resume()
          assert.notEqual(a.screen, 'signal')
          assert.equal(JSON.stringify([a.g.oddities, a.g.faults, a.g.worldEvents]), picks)
        }
        if (a.screen === 'prize') select(a)
        assert.equal(a.screen, 'draft')
        const menu = choices(a)
        a = resume()
        assert.deepEqual(choices(a), menu)
        select(a)
      }
      const won = a.g
      assert.equal(won.job, 'ghost')
      assert.equal(a.screen, 'over')
      assert.equal(won.mode, 'win')
      assert.equal(a.prof.runs, 1)
      assert.equal(a.prof.wins, 1)
      assert.equal(a.prof.nightWins, 1)
      assert.equal(a.prof.difficultyClears, 1)
      assert.equal(a.prof.miles, totalLegs * (lap + 1))
      initialTime ??= won.time
      assert.equal(totalLegs === 10 ? a.prof.expressTime : a.prof.bestTime, initialTime)
      assert.ok(canLoop(won))
      assert.equal(model().check, null)
      if (lap === 3) break
      const kit = (g) =>
        JSON.stringify([
          g.m,
          g.cargo,
          g.oddities,
          g.faults,
          g.worldEvents,
          g.players.map((p) => [p.core, p.gun, p.mutation, p.genes]),
          g.scrap,
          g.time,
          g.score,
          g.rideTicks,
        ])
      const before = kit(won)
      select(a, choices(a).indexOf('Loop ' + (lap + 1)))
      assert.equal(a.lastFinal, null)
      a = resume()
      assert.equal(a.g.loop, lap + 1)
      assert.notEqual(a.g.scene, opening)
      assert.notEqual(a.g.firstBoss, first)
      assert.equal(a.g.origin.seed, seed)
      assert.equal(kit(a.g), before)
      assert.equal(a.g.path.length, 1)
      assert.ok(!a.g.line.ghost)
      assert.equal(loopRide(a.g), false)
    }
    select(a, choices(a).indexOf('Same seed'))
    assert.equal(a.screen, 'play')
    assert.equal(a.g.seed, seed)
    assert.equal(a.g.firstStops, true)
    assert.ok(!a.g.oddities?.length && !a.g.worldEvents?.length && !a.g.loop)
    assert.equal(a.prof.runs, 2)
  })
test('The last item and fully exhausted supply racks never leave an empty counter', () => {
  const g = start(234567, ['rivet'], fresh(), false, false)
  g.loop = 7
  g.pursuers = midbosses.slice(0, 2)
  for (const id of Object.keys(mods)) fit(g, id)
  g.oddities = Object.keys(oddities).slice(1)
  g.level = 19
  complete(g)
  assert.equal(g.signal.choices[0].key, 'bobbin')
  assert.ok(decide(g, 0))
  assert.equal(dispatchOffer(g), null)
  for (let i = 0; i < 3; i++) {
    if (i) deal(g)
    g.freeRoll = 1
    reroll(g)
    assert.deepEqual(
      new Set(g.choices.map((c) => c.id)),
      new Set(['patchKit', 'strongbox', 'bountyBox']),
    )
    assert.ok(g.choices.every((c) => ticketStock[c.id] && !g.m[c.id]))
    assert.ok(g.choices.every((c) => g.raid || c.raid))
  }
  choose(g, 0)
  assert.equal(g.mode, 'play')
  assert.equal(g.level, 20)
  assert.ok(!g.m[g.path.at(-1).part])
})
test('Permanent effects, duplicate trophies and exhausted shops pay out instead of charging twice', () => {
  const g = start(43, ['rivet'], fresh(), false, false)
  complete(g)
  g.loop = 1
  g.line.pilot = true
  g.scrap = 35
  for (const id of Object.keys(mods)) fit(g, id)
  const hp = g.players[0].max,
    cash = g.scrap
  for (const [key, index] of [
    ['shop', 0],
    ['shop', 1],
    ['stow', 0],
  ]) {
    g.signal = signal(g, key)
    assert.equal(g.signal.choices[index].key, 'spare')
    assert.ok(decide(g, index))
  }
  g.job = 'queen'
  g.prize = Object.keys(mods).filter((k) => mods[k][2] === 'trophy' && mods[k][3] === g.job)
  claim(g, 1)
  claim(g, 1)
  assert.equal(g.scrap, cash + 96)
  assert.equal(g.players[0].max, hp)
  g.mode = 'win'
  g.level = g.totalLegs
  g.job = 'ghost'
  g.practice = true
  assert.equal(loopRide(g), false)
})
