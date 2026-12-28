import { mergeCareer, exportCareer } from '../career.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, complete, choose, extra, claim, reroll, addFoe } from '../run.js'
import {
  fresh,
  mods,
  deal,
  compatible,
  toward,
  rank,
  coreKeys,
  hasCore,
  starters,
  training,
  specialties,
  blank,
} from '../catalog.js'
import { act, tick, model, save, groups } from '../session.js'
import { danger } from '../raids.js'
import { step, api } from '../sim.js'
const game = () => start(314023, ['rivet'], fresh())
function app() {
  const data = {}
  globalThis.localStorage = { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) }
  return [model(), data]
}
const keys = (a, ...ks) => ks.forEach((k) => act(a, k))
const go = (a) => keys(a, 'Enter', 'Enter', 'Enter', 'Enter')
const clear = (a) => {
  a.g.finish = 0.001
  tick(a)
  a.age = 0.5
}
test('Every part has a distinct name and a reachable legal path, with 14 trophy exceptions', () => {
  const all = Object.keys(mods)
  assert.equal(new Set(all.map((k) => mods[k][0].toLowerCase())).size, 199)
  for (const id of all) {
    const [name, desc, type, fam] = mods[id]
    assert.ok(name.length <= 16 && desc.length <= 39)
    const g = start(34124, [type === 'gun' && fam ? fam : 'rivet'], fresh(), false, true, {
      cores: [type === 'core' ? fam : coreKeys[0]],
    })
    g.pin = id
    if (type === 'trophy') {
      assert.ok(!compatible(g, id))
      stage(g, { scene: 0, job: fam, mod: 'normal' })
      complete(g)
      assert.ok(g.prize.includes(id))
      claim(g, g.prize.indexOf(id))
    } else {
      for (let i = 0; i < 4 && !g.m[id]; i++) {
        complete(g)
        let k = toward(g, id)
        assert.ok(k, g.pin)
        let j = g.choices.findIndex((c) => c.id === k)
        assert.ok(j >= 0, id)
        choose(g, j)
      }
    }
    assert.ok(g.m[id], name)
  }
})
test('Signatures respect each equipped gun and core even in Double shift co-op', () => {
  const g = start(211, ['saw', 'swarm'], fresh(), false, false, {
    rule: 3,
    cores: ['cr_wing', 'cr_void'],
    seconds: ['cr_pack', 'cr_echo'],
  })
  const offers = new Set()
  for (let i = 0; i < 180; i++) {
    deal(g)
    assert.equal(new Set(g.choices.map((c) => c.id)).size, 3)
    for (let { id } of g.choices) {
      assert.equal(toward(g, id), id)
      offers.add(mods[id][3])
    }
  }
  for (let key of ['saw', 'swarm', 'cr_wing', 'cr_void', 'cr_echo', 'cr_pack'])
    assert.ok(offers.has(key))
  for (let key of ['rail', 'cr_saber', 'baron']) assert.ok(!offers.has(key))
})
test('Depleted gear pool never steals a pinned slot or duplicates the third card', () => {
  const g = game()
  for (const [k, [, , type, fam]] of Object.entries(mods))
    if (type === 'core' || (type === 'gun' && fam)) g.m[k] = true
  g.pin = 'rl_mist'
  for (let i = 0; i < 200; i++) {
    deal(g)
    assert.equal(new Set(g.choices.map((c) => c.id)).size, 3)
    assert.ok(g.choices.some((c) => c.id === 'rl_acid'))
  }
})
test('A side job and boss increase career XP, same-gun co-op advances one mastery per leg', () => {
  const prof = fresh()
  const g = start(88, ['rail', 'rail'], prof)
  for (let i = 1; i <= 18; i++) {
    g.contract = 'untouched'
    complete(g)
    assert.equal(prof.mastery.rail, i)
    assert.equal(
      prof.xp,
      i * 20 + Math.floor(i / 6) * 20 + g.path.filter((c) => c.raid).length * 10,
    )
    assert.equal(prof.contracts, i)
    assert.equal(hasCore(prof, 3), i >= 3)
    assert.equal(
      starters({ prof, starters: [] }, 'rail').length,
      training.filter((n) => n <= i).length,
    )
    if (g.prize) claim(g, 0)
    choose(g, 1)
  }
  assert.ok(rank(prof) >= 4)
  assert.equal(g.freeRoll, 4)
  assert.deepEqual(starters({ prof, starters: [] }, 'rail'), specialties('rail'))
})
test('Express with Full stops keeps ten legs and two one-time salvage choices, separate time and records', () => {
  const [a] = app()
  a.opts.fullStops = true
  keys(a, 'Enter', 'KeyX', 'KeyQ', 'Enter', 'Enter')
  assert.equal(a.g.totalLegs, 10)
  let n = 0
  for (let i = 1; i <= 10; i++) {
    clear(a)
    if (a.screen === 'evolve') {
      act(a, 'Enter')
      a.age = 0.41
    }
    if (a.screen === 'signal') {
      act(a, 'Enter', 2)
      a.age = 0.41
    }
    if (a.screen === 'prize') {
      n++
      const picks = a.g.prize
      assert.equal(picks.length, 2)
      const b = model()
      act(b, 'Enter')
      assert.equal(b.screen, 'prize')
      keys(a, 'ArrowDown', 'Enter')
      assert.ok(a.g.m[picks[1]])
      claim(a.g, 0)
      assert.ok(!a.g.m[picks[0]])
      a.age = 0.4
    }
    if (i < 10) act(a, 'Enter')
  }
  assert.equal(n, 2)
  assert.equal(a.g.mode, 'win')
  assert.ok(a.prof.expressTime > 0)
  assert.equal(a.prof.longWins, 0)
  assert.equal(a.prof.bestTime, 0)
})
test('Continue at the ticket counter preserves spend, pin, offer and XP without replay', () => {
  let [a] = app()
  a.prof.xp = 45
  go(a)
  a.g.scrap = 100
  clear(a)
  act(a, 'KeyB')
  const tab = groups(a).findIndex(([name]) => name === 'Corrosion')
  for (let i = 0; i < tab; i++) act(a, 'ArrowRight')
  act(a, 'Enter', 7)
  act(a, 'Escape')
  a.age = 1
  assert.equal(a.g.pin, 'rl_mist')
  act(a, 'KeyQ')
  const k = a.g.choices.findIndex((c) => c.id === 'rl_acid')
  assert.ok(k >= 0)
  act(a, 'KeyX', k)
  const b = model()
  act(b, 'Enter')
  assert.equal(b.screen, 'draft')
  assert.equal(b.prof.xp, a.prof.xp)
  assert.equal(b.g.scrap, a.g.scrap)
  assert.ok(b.g.m.rl_acid)
  assert.equal(b.g.pin, 'rl_mist')
  assert.deepEqual(b.g.choices, a.g.choices)
  b.age = 1
  act(b, 'Enter', (k + 1) % 3)
  clear(b)
  assert.ok(b.g.choices.some((c) => c.id === 'rl_spores'))
})
test('Pre-expansion runs load as Express with a starter core and complete a leg', () => {
  const [a, data] = app()
  go(a)
  const old = JSON.parse(data['rf2.express.1.run'])
  for (let k of ['rule', 'totalLegs', 'casts', 'spent', 'xpGain', 'sideCount', 'difficulty']) delete old[k]
  for (let k of ['core', 'coreState', 'specialHeld', 'springs', 'chargeTime', 'tr'])
    delete old.players[0][k]
  data['rf2.express.1.run'] = JSON.stringify(old)
  data['rf2.express.1'] = JSON.stringify({
    prof: { runs: 1, mail: 2, bestTime: 100, parts: ['jet'] },
  })
  const b = model()
  act(b, 'Enter')
  tick(b, [{ ...blank(), special: true }])
  assert.ok(b.g.players[0].coreCD > 0)
  assert.equal(b.g.totalLegs, 10)
  assert.equal(b.prof.expressTime, 100)
  assert.equal(b.prof.bestTime, 0)
  b.opts.fullStops = true
  clear(b)
  assert.equal(b.screen, 'draft')
})
test('Bounty leader cannot leave the living gate target behind the camera', () => {
  const g = start(64, ['rivet', 'scatter'], fresh())
  stage(g, { scene: 0, mod: 'normal', job: 'bounty' })
  const first = g.gates[0],
    target = g.gates[1].target
  first.open = true
  first.target.hp = 0
  g.players[0].x = 865
  g.players[1].x = 380
  g.cam = 365
  target.x = 391.22
  step(g, [blank(), blank()])
  assert.ok(target.x >= g.left)
  assert.ok(g.foes.includes(target))
})
test('Glass cannon and Dead switch respect max HP. No overlapping claim on a heart.', () => {
  const g = start(51, ['rivet', 'scatter'], fresh(), false, true, { rule: 1 })
  const [a, b] = g.players
  a.hp = 1
  g.m.clutch = true
  g.enemy = [{ x: a.x, y: a.y, t: 0, r: 4, vx: 0, vy: 0 }]
  step(g, [blank(), blank()])
  assert.equal(a.hp, a.max)
  g.freeze = 0
  a.inv = 0
  // Remove recoil from the first impact so both pilots overlap exactly.
  a.vx = a.vy = 0
  a.hp = 1
  b.hp = 1
  b.x = a.x
  g.enemy = [{ x: a.x, y: a.y, t: 0, r: 4, vx: 0, vy: 0 }]
  g.drops = [{ x: b.x, y: b.y, t: 0, kind: 'heart' }]
  step(g, [blank(), blank()])
  assert.equal(a.hp, 0)
  assert.equal(b.hp, 3)
})
test('Double shift is selected through the actual hangar with backtracking', () => {
  const [a] = app()
  a.prof.xp = 750
  save(a)
  keys(
    a,
    'ArrowDown',
    'Enter',
    'Enter',
    'Enter',
    'Enter',
    'ArrowLeft',
    'Enter',
    'Enter',
    'Escape',
    'Enter',
    'Enter',
    'Enter',
  )
  assert.equal(a.screen, 'play')
  assert.equal(a.g.rule, 3)
  for (let p of a.g.players) assert.notEqual(p.core, p.second)
  tick(a, [
    { ...blank(), special: true },
    { ...blank(), special: true },
  ])
  assert.equal(a.g.casts, 2)
})
test('Reprisals name an already defeated boss and leave a safe option on every nonboss draft', () => {
  for (const hard of [true, false]) {
    const g = start(1781, ['rail'], fresh(), hard)
    for (let j = 1; j < 24; j++) {
      complete(g)
      if (g.prize) claim(g, 0)
      const risks = g.choices.filter((c) => c.raid)
      assert.equal(risks.length, j < 6 || (j + 1) % 6 === 0 ? 0 : hard ? 2 : 1)
      for (let c of risks) assert.ok(g.path.some((x) => x.job === c.raid))
      choose(g, 0)
    }
  }
})
test('Each reprisal warns before contact, can hit a stationary pilot and can be dodged', () => {
  for (let raid of ['baron', 'marshal', 'twins'])
    for (let dodge of [true, false]) {
      let g = game()
      stage(g, { job: 'duel', scene: 1, mod: 'normal', raid })
      const p = g.players[0]
      p.x = 212
      p.y = 222
      for (let i = 0; i < 280; i++) {
        g.clock = i / 60
        danger(g, [p], api)
        if (i < 135) assert.equal(g.hitsTaken, 0, raid)
        if (dodge && i === 131) {
          p.x = 8
          p.y = 54
        }
      }
      assert.equal(g.hitsTaken, dodge ? 0 : 1, raid)
      assert.equal(g.raidEvent, null)
      const old = g.scrap
      g.contract = null
      complete(g)
      assert.equal(g.scrap - old, 15)
      assert.equal(g.earned, 20)
    }
})
test('A restored checkpoint cannot farm the same air mail', () => {
  const [a] = app()
  go(a)
  const give = (b) => {
    const p = b.g.players[0]
    b.g.drops = [{ x: p.x, y: p.y, t: 0, kind: 'mail' }]
    tick(b, [blank()])
  }
  give(a)
  assert.equal(a.prof.mail, 1)
  const b = model()
  act(b, 'Enter')
  give(b)
  assert.equal(b.prof.mail, 1)
  assert.ok(b.g.collectedMail)
})
test('Career export and import keep best scores, fastest times, gun mastery and unique parts', () => {
  const p = fresh(),
    b = fresh()
  Object.assign(p, {
    xp: 420,
    score: 120,
    bestTime: 390,
    mastery: { rail: 22, forge: 3 },
    parts: ['ice', 'stomp'],
  })
  Object.assign(b, {
    xp: 175,
    score: 350,
    bestTime: 300,
    mastery: { rail: 3, saw: 6 },
    parts: ['stomp', 'bat', '__proto__'],
  })
  const m = mergeCareer(p, exportCareer(b))
  assert.deepEqual(m.parts, ['ice', 'stomp', 'bat'])
  assert.deepEqual(m.mastery, { rail: 22, forge: 3, saw: 6 })
  assert.equal(m.xp, 420)
  assert.equal(m.score, 350)
  assert.equal(m.bestTime, 300)
  assert.throws(() => mergeCareer(p, '{}'))
  assert.deepEqual(mergeCareer(m, exportCareer(m)), m)
})
test('Fish Hook improves a returning saw and brings Flywheel back before it expires', () => {
  function trace(gun, hook, frames) {
    const g = start(1129, [gun], fresh())
    for (const key of ['foes', 'tiles', 'traps', 'track', 'drops', 'gates']) g[key] = []
    g.m.return = hook
    for (let i = 0; i < frames; i++) step(g, [{ ...blank(), fire: !i, angle: 0 }])
    return g.shots[0]
  }
  assert.ok(trace('maul', true, 7).vx < 0)
  assert.ok(trace('maul', false, 7).vx > 0)
  assert.equal(trace('saw', true, 19).d, trace('saw', false, 19).d * 1.65)
})
