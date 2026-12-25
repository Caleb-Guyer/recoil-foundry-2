import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe, fit, complete, extra, choose } from '../run.js'
import { step, api, damage } from '../sim.js'
import { blank, fresh, home, bosses, midbosses } from '../catalog.js'
import { extraCost } from '../signals.js'
import {
  tier,
  markPilot,
  tickPressure,
  resolveBullet,
  rescue,
  separation,
  reviveTime,
} from '../pressure.js'
const make = (job = 'tower', count = 2, level = 19, length = 24) => {
  const g = start(7789, Array(count).fill('rivet'), fresh(), false, false, { totalLegs: length })
  g.level = level - 1
  stage(g, { job, scene: home[job] ?? 3, mod: 'normal' })
  g.left = 8
  g.right = 504
  if (!bosses.includes(job)) g.foes = []
  g.drops = []
  g.nextWave = 500
  return g
}
const frames = (g, n, input = blank()) => {
  for (let i = 0; i < n; i++)
    step(
      g,
      g.players.map(() => input),
    )
}
const ticks = (g, n) => {
  for (let i = 0; i < n; i++) {
    g.clock += api.dt
    tickPressure(g, g.players, api)
  }
}
test('The schedule leaves training and set pieces alone and scales on both routes', () => {
  for (const count of [1, 2])
    for (const length of [10, 24]) {
      const g = make('tower', count, 2, length)
      assert.equal(tier(g), 0)
      assert.equal(g.pressure, null)
      const end = make('tower', count, length - 1, length)
      assert.equal(end.pressure.tier, 3)
      for (const job of ['pulse', 'salvo', 'escape', 'boss', 'ghost'])
        assert.equal(make(job, count, length - 1, length).pressure, null)
    }
})
test('Equipment, career and kill rate never scale the enemies or the stage clock', () => {
  const a = make(),
    b = make()
  ;['echo', 'clock', 'pierce', 'bounce', 'big', 'burst', 'wings'].forEach((k) => fit(b, k))
  b.profile.xp = 10000
  b.kills = 600
  for (const g of [a, b]) stage(g, { scene: 12, job: 'bounty', mod: 'normal' })
  assert.deepEqual(a.pressure, b.pressure)
  assert.deepEqual(a.foes, b.foes)
  assert.ok(a.foes.some((x) => x.veteran))
  assert.ok(a.foes.filter((x) => x.object).every((x) => !x.veteran))
})
test('Co-op aim splits ranged enemies, stays with a committed boss, and switches off a fallen pilot', () => {
  const g = make(),
    [p, q] = g.players
  const a = addFoe(g, 'wasp', 215, 140),
    b = addFoe(g, 'gunner', 225, 234)
  assert.notEqual(markPilot(g, a, g.players), markPilot(g, b, g.players))
  const boss = addFoe(g, 'queen', 270, 110)
  const first = markPilot(g, boss, g.players)
  boss.mode = 'sow'
  assert.equal(markPilot(g, boss, g.players), first)
  boss.mode = 'idle'
  assert.notEqual(markPilot(g, boss, g.players), first)
  q.hp = 0
  assert.equal(markPilot(g, boss, g.players), p)
})
test('A dashing or invulnerable teammate cannot swallow shots. A normal hit is still single-target', () => {
  const g = make(),
    [p, q] = g.players
  p.x = q.x = 182
  const shot = () => ({ x: 182, y: 234, r: 5, t: 0, vx: 0, vy: 0 })
  p.inv = 1
  const b = shot()
  resolveBullet(g, b, g.players, api)
  assert.equal(b.remove, true)
  assert.deepEqual([p.hp, q.hp], [7, 6])
  p.inv = 0
  p.dash = 0.1
  const c = shot()
  resolveBullet(g, c, g.players, api)
  assert.ok(!c.remove)
  p.dash = 0
  q.inv = 0
  resolveBullet(g, c, g.players, api)
  assert.equal(p.hp + q.hp, 12)
})
test('One free rescue. A later transfer requires ceasefire and never spends the last heart', () => {
  const g = make(),
    [p, q] = g.players
  const help = (n) => {
    for (let i = 0; i < n; i++) rescue(g, p, [q], api.dt, api)
  }
  p.hp = 0
  help(25)
  q.x = 360
  help(1)
  assert.equal(p.revive, 0)
  q.x = p.x
  help(Math.ceil(reviveTime * 60))
  assert.deepEqual([p.hp, q.hp, g.rescues], [2, 7, 1])
  p.hp = 0
  q.fireHeld = true
  help(120)
  assert.equal(p.hp, 0)
  q.fireHeld = false
  q.hp = 1
  help(120)
  assert.equal(p.hp, 0)
  q.hp = 3
  help(65)
  assert.deepEqual([p.hp, q.hp], [1, 2])
  stage(g, { job: 'tower', scene: 1, mod: 'normal' })
  assert.equal(g.rescues, 0)
})
test('The electric link cancels on separation or a knockout and threatens a stacked team after the tell', () => {
  for (const answer of ['split', 'down', 'wait']) {
    const g = make()
    g.pressure.at = 0.7
    const [p, q] = g.players
    ticks(g, 45)
    assert.equal(g.pressure.event.type, 'link')
    ticks(g, 60)
    assert.equal(g.hitsTaken, 0)
    if (answer === 'split') q.x = p.x + separation
    if (answer === 'down') q.hp = 0
    ticks(g, 27)
    assert.equal(g.pressure.event, null)
    assert.equal(g.hitsTaken, answer === 'wait' ? 2 : 0)
  }
})
test('Charges and beams lock before impact. A normal standing jump clears the low lane', () => {
  for (const cycle of [0, 2]) {
    for (const dodge of [true, false]) {
      const g = make('tower', 1)
      g.pressure.at = 0
      g.pressure.cycle = cycle
      frames(g, 34)
      assert.equal(g.pressure.event.type, cycle ? 'charge' : 'beam')
      const event = JSON.stringify(g.pressure.event.lanes || g.pressure.event.circles)
      frames(g, 1, { ...blank(), jump: dodge, hold: dodge })
      frames(g, 20, { ...blank(), hold: dodge })
      assert.equal(g.hitsTaken, 0)
      assert.equal(JSON.stringify(g.pressure.event.lanes || g.pressure.event.circles), event)
      frames(g, 20, { ...blank(), hold: dodge })
      assert.equal(g.hitsTaken, dodge ? 0 : 1)
    }
  }
})
test('Late cannons fire along both indicated heights with a full escape lane', () => {
  const g = make('tower', 1)
  g.pressure.at = 0
  g.pressure.cycle = 1
  ticks(g, 46)
  const rows = g.pressure.event.rows
  assert.ok(Math.abs(rows[0] - rows[1]) >= 78)
  assert.equal(g.enemy.length, 0)
  ticks(g, 7)
  assert.equal(g.enemy.length, 4)
  assert.deepEqual(new Set(g.enemy.map((b) => b.y)), new Set(rows))
})
test('Kicking an armed wreck converts it to a normal projectile before its five sparks fire', () => {
  for (const kick of [true, false]) {
    const g = make('tower', 1),
      p = g.players[0]
    g.pressure.at = 5
    const e = addFoe(g, 'hound', 178, 229)
    e.veteran = true
    damage(g, e, 1e6, p)
    assert.equal(g.pressure.fuse.uid, e.uid)
    frames(g, 24)
    if (kick) {
      frames(g, 1, { ...blank(), kick: true })
      assert.equal(g.wrecks.length, 1)
    }
    assert.equal(g.enemy.length, 0)
    frames(g, 50)
    assert.equal(g.pressure.fuse, null)
    assert.equal(g.enemy.length, kick ? 0 : 5)
    assert.equal(p.springs, kick ? 1 : 2)
  }
})
test('Repeated paid picks rise in price. A free pick preserves the next rate', () => {
  const g = make('tower', 2, 3)
  g.scrap = 500
  complete(g)
  assert.equal(extraCost(g), 30)
  extra(g, 0)
  extra(g, 1)
  assert.equal(extraCost(g), 46)
  choose(g, 2)
  complete(g)
  g.line.free = true
  extra(g, 0)
  assert.equal(extraCost(g), 46)
  g.line.union = true
  assert.equal(extraCost(g), 22)
  g.purchases = 100
  assert.equal(extraCost(g), 102)
})
test('Boss support follows actual past fights, respects cover and leaves shield mechanics clear', () => {
  const g = make('queen', 2, 12)
  stage(g, { job: 'ghost', scene: 10, mod: 'normal' })
  assert.deepEqual(g.support, ['queen'])
  frames(g, 90)
  assert.equal(g.raidEvent.kind, 'queen')
  damage(g, g.foes[0], 1e6, g.players[0])
  frames(g, 12)
  assert.equal(g.raidEvent, null)
  g.line.hideUntil = 16
  stage(g, { job: 'marshal', scene: 1, mod: 'normal' })
  assert.deepEqual(g.support, [])
})
test('Long-range co-op brakes can be cleared simultaneously, in either order, or by a lone survivor', () => {
  for (const order of ['both', 'main', 'aux', 'alone']) {
    const g = make('boss', 2, 24),
      [p, q] = g.players
    const reach = (p, b) => {
      p.x = b.x
      p.y = b.y
      p.vx = p.vy = 0
    }
    damage(g, g.foes[0], 999999, p)
    const aux = g.brake.twin
    assert.ok(aux)
    reach(p, order === 'aux' || order === 'alone' ? aux : g.brake)
    if (order === 'both') reach(q, aux)
    if (order === 'alone') q.hp = 0
    frames(g, 9)
    if (order === 'main' || order === 'aux') {
      assert.ok(g.brake && !g.brake.twin)
      reach(p, g.brake)
      frames(g, 4)
    }
    assert.equal(g.brake, null)
  }
})
test('Native pellets, fresh triggers, teammates and separate targets each get full first impacts', () => {
  const g = make('tower', 2, 2),
    [p, q] = g.players
  const hit = (foe, owner, volley) =>
    api.round(g, owner, foe.x, foe.y, 0, 400, 20, 'rivet', { main: true, volley, nativeCount: 5 })
  const e = addFoe(g, 'baron', 289, 119),
    other = addFoe(g, 'baron', 455, 109),
    normal = addFoe(g, 'bull', 393, 234)
  const volley = {}
  for (let i = 0; i < 6; i++) hit(e, p, volley)
  hit(other, p, volley)
  hit(e, q, {})
  hit(e, p, {})
  for (let i = 0; i < 6; i++) hit(normal, p, volley)
  frames(g, 1)
  assert.equal(e.max - e.hp, 5 * 20 + 11 + 40)
  assert.equal(other.max - other.hp, 20)
  assert.equal(normal.max - normal.hp, 120)
})
test('Banking and echoes keep the original pilot’s trigger, a fresh shot starts a new one', () => {
  const g = make('tower', 2, 2)
  fit(g, 'echo')
  fit(g, 'clock')
  fit(g, 'split')
  fit(g, 'bounce')
  const fire = { ...blank(), fire: true, angle: 0 }
  frames(g, 1, fire)
  assert.equal(g.delays.length, 4)
  const [a, , b] = g.delays
  assert.notEqual(a.volley, b.volley)
  for (const bullet of g.shots) assert.equal(bullet.volley, bullet.p.id ? b.volley : a.volley)
  frames(g, 8)
  for (const bullet of g.shots) assert.equal(bullet.volley, bullet.p.id ? b.volley : a.volley)
  frames(g, 14, fire)
  assert.ok(g.shots.some((s) => s.p.id === 0 && s.volley !== a.volley))
})
test('A late crew shares one emergency repair and shield cooldowns carry across stops', () => {
  const g = make()
  const [p, q] = g.players
  p.hp = 3
  q.hp = 5
  p.shield = 7
  stage(g, { job: 'tower', scene: 1, mod: 'normal' })
  assert.deepEqual([p.hp, q.hp, p.shield], [4, 5, 7])
  stage(g, { job: 'tower', scene: 1, mod: 'normal' })
  assert.deepEqual([p.hp, q.hp], [4, 5])
  stage(g, { job: 'twins', scene: 4, mod: 'normal' })
  assert.deepEqual([p.hp, q.hp], [5, 6])
})
test('Two upgraded Rail spikes still charge the full health bar but cannot skip the exchange', () => {
  for (const job of midbosses) {
    const g = start(6543, ['rail', 'rail'], fresh(), false, false)
    for (const id of [
      'echo',
      'clock',
      'smart',
      'split',
      'burst',
      'big',
      'bounce',
      'pierce',
      'return',
      'ice',
    ])
      fit(g, id)
    g.level = 17
    stage(g, { job, scene: home[job] || 0, mod: 'normal' })
    let opened = false,
      charged = false,
      rounds = 0,
      act
    // Isolate incoming weapon damage from the crew's ability to dodge.
    for (const p of g.players) p.inv = 72
    // Each late rival has its own number of actions per round.
    for (let i = 0; i < 72 * 60 && !g.finish && g.mode === 'play'; i++) {
      frames(g, 1, { ...blank(), fire: true })
      if (g.foes.some((e) => e.boss && e.hp > 0 && !['idle', 'sleep', 'show'].includes(e.mode)))
        opened = true
      if (g.show) {
        rounds = Math.max(rounds, g.show.index + 1)
        act = g.show
        assert.equal(g.show.rally, g.show.index >= 2)
        assert.ok(g.show.act)
        assert.ok(g.show.returned <= g.show.index)
        if (g.foes.some((e) => e.hp > 0 && e.stored === e.hp)) charged = true
      }
    }
    assert.ok(opened, job + ' never got to start its pattern')
    assert.ok(charged, job + ' did not retain lethal charge')
    assert.ok(act.count >= 5 && act.count <= 7, job)
    assert.equal(rounds, act.index, job)
    assert.ok(rounds === act.count || act.returned === act.need, job)
    assert.ok(g.finish && g.showDone && g.clock < 72, job + ' did not release its charge')
  }
})
