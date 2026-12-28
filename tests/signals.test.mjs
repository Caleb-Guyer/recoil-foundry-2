import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, complete, choose, claim, reroll, extra } from '../run.js'
import { fresh, blank, deal, bosses, mods, midbosses } from '../catalog.js'
import { exportCareer, mergeCareer } from '../career.js'
import { step, damage } from '../sim.js'
import { act, model, tick } from '../session.js'
import { stories, signal, itinerary, decide, settle } from '../signals.js'

const game = (seed = 712003) => start(seed, ['rivet'], fresh(), false, false)
const exec = (id, i) => {
  const g = game()
  complete(g)
  g.signal = signal(g, id)
  assert.ok(decide(g, i))
  assert.ok(!decide(g, i))
  return g
}
test('Seeded junctions avoid scheduled fights and never repeat within a ride', () => {
  for (const len of [10, 24]) {
    const all = new Set()
    const dates = len === 10 ? [4, 7, 10] : [6, 12, 18, 24]
    for (let i = 0; i < 512; i++) {
      const plan = itinerary(i, len),
        ids = Object.values(plan)
      assert.deepEqual(plan, itinerary(i, len))
      assert.equal(new Set(ids).size, len === 10 ? 3 : 7)
      assert.equal(ids.at(-1), 'night')
      for (const [leg, id] of Object.entries(plan)) {
        assert.ok(!dates.includes(+leg))
        if (id === 'duel') assert.ok(!dates.includes(+leg + 1))
        all.add(id)
      }
    }
    assert.deepEqual(all, new Set(Object.keys(stories)))
  }
})
test('All 24 branches survive a departure and every event can be declined', () => {
  for (const id of Object.keys(stories)) {
    for (let i = 0; i < 3; i++) {
      const g = exec(id, i)
      assert.equal(g.signal, null)
      assert.equal(g.journal.length, 1)
      const k = g.journal[0].key
      if (i === 2) {
        assert.equal(k, 'pass')
        assert.deepEqual(g.line, { free: false })
      } else assert.equal(g.line[k], true)
      for (const c of g.choices) assert.ok(mods[c.id] && !g.m[c.id])
      choose(g, 0)
      assert.equal(g.mode, 'play', id)
      for (let f = 0; f < 120; f++) step(g, [{ ...blank(), move: 1, fire: f < 62, jump: f === 16 }])
      assert.ok(Number.isFinite(g.players[0].x))
    }
  }
})
test('Route promise lasts for three normal drafts, skipping a rival and scheduled bosses', () => {
  for (const seed of [174, 2]) {
    const g = game(seed)
    let count = 0,
      mapped,
      rival = false
    while (g.mode === 'play') {
      complete(g)
      if (g.signal) {
        const id = g.signal.id
        decide(g, 0)
        if (id === 'switch') mapped = g.line.mapped
        if (id === 'duel') rival = true
      }
      if (g.prize) claim(g, 0)
      if (g.mode === 'win') break
      if (g.line.mapRemaining > 0 && !bosses.includes(g.choices[0].job)) {
        for (let i = 0; i < 4; i++) {
          assert.ok(g.choices.some((c) => c.scene === mapped))
          deal(g)
        }
        count++
      }
      choose(g, 0)
    }
    assert.equal(count, 3)
    if (seed === 174) assert.ok(rival)
    assert.equal(g.line.mapRemaining, 0)
  }
})
test('The loan cannot kill, Union rates change prices, day ticket covers exactly one purchase', () => {
  const g = exec('debt', 0)
  assert.ok(g.scrap >= 95)
  g.scrap = 0
  g.players[0].hp = 2
  for (let n = 0; n < 6; n++) settle(g)
  assert.equal(g.players[0].hp, 1)
  assert.equal(g.line.due, 0)
  const u = exec('debt', 1)
  u.scrap = 30
  reroll(u)
  assert.equal(u.scrap, 15)
  extra(u, 0)
  assert.equal(u.scrap, 1)
  const d = exec('night', 1)
  d.scrap = 0
  extra(d, 0)
  assert.equal(d.scrap, 0)
  assert.equal(d.line.free, false)
  assert.ok(d.m[d.choices[0].id])
})
test('Mail and aerial contracts pay their unique rewards just once', () => {
  for (const i of [0, 1]) {
    const g = exec('mail', i),
      max = g.players[0].max
    for (let j = 0; j < 3; j++) {
      choose(g, 0)
      g.collectedMail = true
      g.profile.air += 10
      complete(g)
      if (g.signal) decide(g, 2)
      assert.equal(!!g.line.delivered, j >= 1)
    }
    for (const k of i ? ['wings', 'cloud'] : ['clock', 'echo']) assert.ok(g.m[k])
    assert.equal(g.players[0].max, max + (!i ? 2 : 0) + (g.m.shell ? 2 : 0))
  }
})
test('Signal choices resume on the same screen, then commit once and appear in journal', () => {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) }
  let a = model()
  a.opts.fullStops = true
  for (let i = 0; i < 4; i++) act(a, 'Enter')
  a.g.stops[1] = 'debt'
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'signal')
  const offer = a.g.signal,
    price = a.g.scrap
  a = model()
  act(a, 'Enter', 0)
  assert.equal(a.screen, 'signal')
  assert.deepEqual(a.g.signal, offer)
  a.age = 0.45
  act(a, 'Enter', 0)
  assert.equal(a.g.scrap, price + 95)
  a = model()
  act(a, 'Enter', 0)
  assert.equal(a.screen, 'draft')
  assert.equal(a.g.scrap, price + 95)
  assert.equal(a.g.line.due, 4)
  act(a, 'KeyR')
  assert.equal(a.screen, 'journal')
  assert.equal(a.g.journal[0].key, 'loan')
  act(a, 'KeyR')
  assert.equal(a.screen, 'draft')
})
test('First ride has a new midboss and later rides draw all seven without repeats', () => {
  const seen = new Set()
  for (let i = 0; i < 100; i++) {
    assert.ok(midbosses.slice(3).includes(start(i, ['rivet'], fresh()).firstBoss))
    const g = game(i * 5537)
    const set = new Set([g.firstBoss, g.secondBoss, g.thirdBoss])
    assert.equal(set.size, 3)
    for (const b of set) seen.add(b)
  }
  assert.deepEqual(seen, new Set(midbosses))
})
test('Last Lantern resists overkill through both shields, then all five lamps become vulnerable', () => {
  const g = game()
  g.level = 23
  stage(g, { scene: 10, job: 'ghost', mod: 'normal' })
  const p = g.players[0],
    e = g.foes.find((f) => f.kind === 'ghost')
  const wait = (n) => {
    for (let f = 0; f < n; f++) step(g, [blank()])
  }
  for (const [i, hp] of [0.69, 0.34].entries()) {
    e.ice = 1
    damage(g, e, 1e6, p)
    assert.ok(e.shroud)
    damage(g, e, 1e6, p)
    assert.equal(e.hp, Math.ceil(e.max * hp))
    const lamps = g.foes.filter((f) => f.lamp && f.hp > 0)
    assert.equal(lamps.length, i + 2)
    for (const l of lamps) {
      damage(g, l, 1e6, p)
      assert.equal(l.hp, l.max)
    }
    wait(50)
    for (const l of lamps) {
      assert.ok(l.warn <= 0)
      damage(g, l, 1e6, p)
      assert.ok(l.hp <= 0)
    }
    wait(16)
    assert.ok(!e.shroud)
    assert.ok(e.duel)
    p.inv = 7
    for (let n = 0; e.duel && n < 330; n++) step(g, [blank()])
    assert.ok(e.prism.done)
    p.inv = 0
  }
  damage(g, e, 1e6, p)
  assert.ok(e.heart)
  p.inv = 4
  for (let n = 0; n < 170 && !e.heart.ready.every(Boolean); n++) step(g, [blank()])
  assert.ok(e.heart.ready.every(Boolean))
  p.inv = 0
  p.x = 405
  damage(g, e, 1e6, p)
  p.x = 90
  damage(g, e, 1e6, p)
  assert.equal(e.hp, 0)
  // Shattering the heart starts Midnight. The night bonus requires escaping.
  assert.equal(g.profile.nightWins, 0)
  for (let i = 0; i < 600 && g.mode === 'play'; i++) {
    const frame = Math.round((g.finale?.phase === 3 ? g.finale.t : 0) * 60)
    const move = frame % 70 >= 4 && frame % 70 < 41 ? (Math.floor(frame / 70) % 2 ? -1 : 1) : 0
    step(g, [{ ...blank(), move }])
    if (i === 125) {
      assert.equal(g.mode, 'play')
      assert.equal(g.profile.nightWins, 0)
    }
  }
  assert.equal(g.mode, 'win')
  assert.equal(g.profile.nightWins, 1)
  assert.ok(g.earned >= 120)
  assert.equal(g.profile.xp, g.earned)
})
test('One rematch per request, preserved on replay and available from legacy trophies', () => {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) }
  let a = model()
  act(a, 'Enter', 2)
  act(a, 'ArrowLeft')
  assert.equal(a.tab, 4)
  act(a, 'Enter', 4)
  assert.ok(!a.opts.rematch)
  a.prof.parts.push(
    Object.keys(mods).find((k) => mods[k][2] === 'trophy' && mods[k][3] === 'queen'),
  )
  act(a, 'Enter', 4)
  assert.equal(a.opts.rematch, 'queen')
  a = model()
  act(a, 'Enter')
  assert.equal(a.screen, 'difficulty')
  act(a, 'Enter')
  assert.equal(a.screen, 'play')
  assert.equal(a.g.firstBoss, 'queen')
  assert.equal(a.opts.rematch, null)
  assert.equal(new Set([a.g.firstBoss, a.g.secondBoss, a.g.thirdBoss]).size, 3)
  a.g.mode = 'lose'
  a.screen = 'over'
  a.age = 0.9
  act(a, 'Enter', 1)
  assert.equal(a.g.firstBoss, 'queen')
  assert.equal(a.g.rematch, 'queen')
})
test('Career keeps distinct kills, only counts the second twin, and merges the higher figure', () => {
  const g = game(),
    p = g.players[0]
  stage(g, { scene: 4, job: 'twins', mod: 'normal' })
  const pair = g.foes.filter((e) => e.boss)
  damage(g, pair[0], 1e7, p)
  assert.equal(g.profile.defeated.twins, undefined)
  damage(g, pair[1], 1e7, p)
  // Both hits have landed but the second wheel can still finish its
  // counterattack. Only the surviving crew earns the bounty.
  assert.equal(g.profile.defeated.twins, undefined)
  p.inv = 60
  for (let i = 0; i < 60 * 60 && !g.finish; i++) step(g, [blank()])
  assert.ok(g.finish)
  assert.equal(g.profile.defeated.twins, 1)
  const own = fresh()
  own.defeated.hound = 7
  g.profile.defeated.hound = 5
  g.profile.defeated.invalid = 10
  assert.deepEqual(mergeCareer(own, exportCareer(g.profile)).defeated, { hound: 7, twins: 1 })
})
