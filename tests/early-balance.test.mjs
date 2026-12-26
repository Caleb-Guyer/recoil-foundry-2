import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { fresh, midbosses, home, blank } from '../catalog.js'
import { api, step } from '../sim.js'
import { observeRun } from '../instinct.js'
import { stepOutside } from '../outsiders.js'
import { stripeExchange as exchange, inBand } from '../showdown.js'
import { pilotOrder, rivalCue, showField, showBar } from '../show-view.js'
import { mint } from '../ink.js'
import { tickPressure, reviveTime } from '../pressure.js'

function room(job, level = 4, seats = 2, difficulty = 0, totalLegs = 24, seed = 612694) {
  const g = start(seed, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true, {
    difficulty,
    totalLegs,
  })
  g.level = level - 1
  for (const p of g.players) p.hp = 1
  stage(g, { job, scene: home[job] ?? 10, mod: 'normal' })
  return g
}

function fight(job, seats = 1, level = 6, total = 24, seed) {
  const g = room(job, level, seats, 0, total, seed)
  g.clock = 2
  observeRun(g)
  for (const e of g.foes) if (e.boss) e.hp = Math.ceil(0.45 * e.max)
  exchange(g, api, assert.fail)
  return g
}

test('The solo opener leaves the teaching stripe alone, then separates the gates, guns, swings and taps', () => {
  for (const job of midbosses) {
    for (const [level, total] of [
      [4, 10],
      [6, 24],
    ]) {
      const g = fight(job, 1, level, total),
        s = g.show,
        p = g.players[0]
      assert.ok(!s.gate && !s.guns.length && !s.rush && s.need === 3)
      let frames = 0,
        count = 0,
        walks = 0
      while (g.show) {
        assert.ok(++frames < 60 * 43)
        const k = s.gate
        if (k) {
          assert.equal(s.age, 0)
          assert.ok(!s.chimed && !s.live && !s.volley)
          assert.equal(g.enemy.length, 0)
          assert.ok(k.lead >= 1.2)
          if (k.slide) {
            const [[l, h]] = k.holes
            assert.equal(k.holes.length, 1)
            assert.deepEqual(k.bands, [
              { lo: 0, hi: l },
              { lo: h, hi: 512 },
            ])
            assert.equal(!!k.cross, s.index > 1 && k.age < k.lead + 0.22)
            assert.equal(inBand(k, { x: (l + h) / 2, y: 234 }), !!k.cross)
            assert.equal(inBand(k, { x: (l + h) / 2, y: 141 }), false)
          } else assert.ok(k.holes.length >= 2)
          if (!k.age) {
            count++
            assert.ok(k.holes.every(([l, h]) => h - l >= (l && h < 512 ? 76 : 43)))
            const { lo, hi } = k.bands[0]
            p.x = (lo + hi) / 2
            const cue = rivalCue(g)
            assert.equal(cue.action, k.slide ? 'FOLLOW THE GAP' : 'FIND A GAP')
            assert.match(pilotOrder(s, p, cue), /^GO /)
            p.x = (k.holes[0][0] + k.holes[0][1]) / 2
            if (k.slide) {
              walks++
              assert.ok(s.slides.includes(k.beat))
              assert.equal(p.x, k.slide.from)
              assert.equal(rivalCue(g).action, 'FOLLOW THE GAP')
              const dir = Math.sign(k.slide.to - k.slide.from)
              p.x += dir * 58
              assert.equal(pilotOrder(s, p, rivalCue(g)), 'WAIT')
              p.x -= dir * 58
            } else {
              assert.ok(k.holes[0][0] <= 93 && k.holes.at(-1)[1] >= 419)
              assert.equal(rivalCue(g).action, 'HOLD THE GAP')
            }
          }
        } else if (s.rush) {
          const [a, b] = s.rush.waves
          assert.ok(a.parry && b.parry)
          assert.equal(a.from, -b.from)
          assert.ok(b.start - a.start - a.span > 1.6)
        }
        exchange(g, { ...api, hurt() {} }, assert.fail)
      }
      assert.equal(count, 10)
      assert.equal(walks, 5)
      assert.equal(s.returned, 0)
    }
    for (const [level, seats] of [
      [6, 2],
      [12, 1],
      [18, 1],
    ]) {
      const g = fight(job, seats, level)
      assert.equal(g.show.soloOpener, false)
    }
  }
})

test('The sweep, travel and fixed gates vary across rides and replay on the same seed', () => {
  function sequence(job, seed, dx) {
    const g = fight(job, 1, 6, 24, seed),
      s = g.show,
      p = g.players[0]
    for (let f = 59; f >= 0; --f) {
      p.x = 256 - (dx * f) / 60
      observeRun(g)
    }
    s.age = s.lead + s.duration
    exchange(g, api, assert.fail)
    const pattern = [s.sweepAt, s.slides[0]]
    while (s.gate) {
      const k = s.gate
      if (!k.age) pattern.push(k.slide || k.holes)
      exchange(g, { ...api, hurt() {} }, assert.fail)
    }
    return pattern
  }
  for (const job of midbosses) {
    const seeds = Array.from({ length: 12 }, (_, i) => 612694 + i)
    const rides = seeds.map((seed) => sequence(job, seed, 150))
    assert.deepEqual(rides[0], sequence(job, seeds[0], 150))
    assert.equal(new Set(rides.map((r) => r[0])).size, 2)
    assert.ok(new Set(rides.map((r) => r[1])).size >= 2)
    assert.ok(
      seeds.some(
        (seed, i) => JSON.stringify(sequence(job, seed, -150)) !== JSON.stringify(rides[i]),
      ),
      job,
    )
  }
})

test('The first gun locks where its warning starts, even if the last gate was moving', () => {
  const g = fight('queen'),
    p = g.players[0],
    s = g.show
  const clock = () => exchange(g, { ...api, hurt() {} }, assert.fail)
  // A solo opener always has one sweep and one gun in these two sets.
  for (let i = 1; i <= 2; i++) {
    s.age = s.lead + s.duration
    clock()
    p.y = 125
    p.x = 76
    while (s.gate) clock()
    if (s.rush) continue
    assert.equal(s.age, 0)
    assert.equal(s.guns.length, 1)
    assert.deepEqual(s.guns[0], { axis: 'y', at: 125, dir: -1 })
    p.x = 430
    p.y = 234
    while (!s.volley) {
      assert.ok(s.age < s.fireAt + 0.1)
      clock()
    }
    assert.equal(g.enemy.length, 1)
    assert.equal(g.enemy[0].y, 125)
    assert.ok(g.enemy[0].vx < 0)
    return
  }
  assert.fail('no side gun')
})

test('A marked crossing never retargets, and no single position is safe through its entire pass', () => {
  for (const job of midbosses) {
    const g = fight(job),
      s = g.show,
      p = g.players[0]
    s.age = s.lead + s.duration
    exchange(g, api, assert.fail)
    while (!s.gate.slide) exchange(g, { ...api, hurt() {} }, assert.fail)
    const k = s.gate
    const { from, to } = k.slide
    let low = 0,
      high = 512,
      hits = 0
    p.y = 144
    while (s.gate === k) {
      p.x = from < to ? 8 : 504
      p.vx = -Math.sign(to - from) * 220
      p.inv = 0
      exchange(
        g,
        {
          ...api,
          hurt() {
            hits++
          },
        },
        assert.fail,
      )
      const [l, h] = k.holes[0]
      const expected = from + (to - from) * Math.min(1, k.age / (k.lead + k.duration))
      assert.equal((l + h) / 2, Math.round(expected))
      if (k.live) {
        low = Math.max(low, l)
        high = Math.min(high, h)
      } else if (k.age < k.lead) assert.equal(hits, 0)
    }
    assert.equal(hits, 1)
    assert.ok(low > high)
    assert.ok(!s.missed && !s.lost[0])
  }
})

test('A stock pilot can clear the gates on foot with a 350 ms start delay and ordinary jumps', () => {
  const orders = new Set()
  for (const job of midbosses) {
    for (const [level, total, x] of [
      [6, 24, 8],
      [4, 10, 504],
      [6, 24, 256],
    ]) {
      const g = fight(job, 1, level, total, 612694 + x),
        s = g.show,
        p = g.players[0]
      if (x === 256) g.tiles = []
      g.drops = []
      p.hp = p.max
      const hearts = p.hp
      for (let i = 1; i < s.count; i++) {
        // Isolate the approach with the real movement, friction and collision code.
        // The other attacks are checked by the existing full-stripe clock tests.
        p.x = x
        p.y = 234
        p.ground = true
        p.stand = null
        p.vx = p.vy = 0
        s.age = s.lead + s.duration
        exchange(g, api, assert.fail)
        if (i > 1) orders.add(s.slides.join())
        while (s.gate) {
          const k = s.gate
          const locked = JSON.stringify(k.slide || k.bands)
          let move = 0,
            held = 0
          for (let f = 0; s.gate === k; f++) {
            assert.ok(f < (k.slide ? 180 : 105))
            let jump = false
            if (f >= 21 && (f - 21) % 6 === 0) {
              const order = pilotOrder(s, p, rivalCue(g))
              move = order === 'GO RIGHT' ? 1 : order === 'GO LEFT' ? -1 : 0
              if (order === 'JUMP' && p.ground) {
                jump = true
                held = 40
              }
            }
            step(g, [{ ...blank(), move, jump, hold: held-- > 0 }])
            assert.equal(JSON.stringify(k.slide || k.bands), locked)
            if (k.live) assert.ok(!inBand(k, p), job + ' ' + k.beat)
            assert.equal(p.hp, hearts, job)
          }
        }
      }
    }
  }
  assert.equal(orders.size, 6)
})

test('A gate can hit only once and cannot cancel the following chime', () => {
  const g = fight('queen'),
    s = g.show,
    p = g.players[0]
  s.age = s.lead + s.duration
  exchange(g, api, assert.fail)
  const k = s.gate
  p.x = (k.bands[0].lo + k.bands[0].hi) / 2
  const hp = p.hp
  while (s.gate === k) {
    p.inv = 0
    exchange(g, api, assert.fail)
    if (k.age < k.lead) assert.equal(p.hp, hp)
  }
  assert.equal(p.hp, hp - 1)
  assert.ok(!s.missed && !s.lost[0])
})

test('The gate shows a single movement cue, no counter tick, and the same low edge as its hit test', () => {
  for (const job of midbosses) {
    const g = fight(job),
      s = g.show,
      p = g.players[0]
    s.age = s.lead + s.duration
    exchange(g, api, assert.fail)
    while (s.gate.slide) exchange(g, { ...api, hurt() {} }, assert.fail)
    const k = s.gate
    p.x = (k.holes[0][0] + k.holes[0][1]) / 2
    p.y = 234
    assert.equal(rivalCue(g).action, 'HOLD THE GAP')
    assert.equal(pilotOrder(s, p, rivalCue(g)), 'WAIT')
    for (const age of [0.55, k.lead, k.lead + 0.1]) {
      k.age = age
      k.live = age >= k.lead
      const cue = rivalCue(g)
      assert.equal(pilotOrder(s, p, cue), 'JUMP')
      let edge = false
      const c = {
        fillRect(x, y, w, h) {
          if (y === k.cross.bands[0].lo && w === 512) edge = true
          assert.ok(!(y === 259 && w === 2 && h === 4 && this.fillStyle === mint))
        },
      }
      showField(c, g)
      showBar(c, g, cue)
      assert.ok(edge)
    }
    p.y = 182
    assert.ok(!inBand(k, p))
    assert.equal(pilotOrder(s, p, rivalCue(g)), 'CLEAR')
  }
})

test('Vesper and Star Reader vary their opening without skipping the Easy arrival warning', () => {
  for (const job of ['queen', 'oracle']) {
    const openings = new Set()
    for (let i = 0; i < 32; i++) {
      const g = room(job, 6, 1, 0, 24, 73918 + i),
        p = g.players[0],
        e = g.foes.find((b) => b.boss)
      for (let t = 0; t < 60; t++) {
        p.vx = 60
        p.x = 120 + t
        observeRun(g)
      }
      let frames = 0
      const attacks = { ...api, warn() {}, shot() {} }
      do {
        stepOutside(g, e, p, 1 / 60, attacks)
        assert.ok(++frames < 75)
      } while (e.mode === 'idle')
      assert.ok(frames >= 66)
      openings.add(e.mode)
      if (job === 'queen') {
        const field = e.field,
          cells = structuredClone(field.cells)
        assert.equal(field.kind, 'honey')
        assert.equal(cells.length, 2)
        assert.equal(cells[0].x, cells[1].x)
        assert.ok(cells[0].x > p.x)
        assert.ok(field.lead > 1.2)
        p.x = 425
        for (let t = 0; t < 60; t++) {
          observeRun(g)
          stepOutside(g, e, p, 1 / 60, attacks)
          assert.deepEqual(field.cells, cells)
          assert.ok(!field.live)
        }
      } else if (e.mode === 'dial') {
        assert.equal(e.x, 256)
        assert.equal(e.y, 126)
        assert.ok(e.cd >= 1)
      }
    }
    assert.deepEqual(
      openings,
      new Set(job === 'queen' ? ['stinger', 'sow', 'warnHive'] : ['read', 'dial']),
    )
  }
})

test('Opening Firestorm locks the lane, leaves room for a step inward and a recovery beat for a rescue', () => {
  for (const x of [8, 504]) {
    const g = room('salvo')
    g.foes = []
    g.drops = []
    g.nextWave = 120
    g.rivalStrike = null
    g.mortar = 0
    for (const p of g.players) p.x = x
    const tick = () => step(g, [blank(), blank()])
    tick()
    const aimed = g.blasts.at(-1)
    assert.equal(aimed.x, x)
    assert.equal(aimed.exit, x === 8 ? 1 : -1)
    assert.equal(aimed.duration, 1)
    assert.ok(g.mortar > reviveTime + 0.16)
    assert.ok(g.blasts.every((b) => b === aimed || Math.abs(b.x - x) >= 96))
    assert.ok(!g.fx.some((f) => f.type === 'warn'))
    const [p, q] = g.players
    p.x = x + aimed.exit * 16
    const hp = p.hp
    while (g.blasts.length) tick()
    assert.equal(p.hp, hp)
    assert.equal(q.hp, hp - 1)
    p.x = q.x = 256
    while (g.salvoBeat === 1) tick()
    assert.ok(g.blasts.every((b) => Math.abs(b.x - x) >= 96 && Math.abs(b.x - 256) >= 96))
    assert.equal(g.salvoBeat, 2)
    for (const [level, seats, difficulty] of [
      [4, 1, 0],
      [4, 2, 1],
      [7, 2, 0],
    ]) {
      const other = room('salvo', level, seats, difficulty)
      other.mortar = 0
      step(other, [blank(), blank()])
      assert.equal(other.blasts.length, 3)
      assert.equal(other.blasts.at(-1).duration, 0.78)
    }
  }
})

test('Easy veteran approaches start with clear track, three hearts and one split warning for a pair', () => {
  for (const level of [4, 5]) {
    const g = room('rookery', level)
    assert.deepEqual(
      g.players.map((p) => p.hp),
      [3, 3],
    )
    if (level === 4) {
      assert.ok(g.track.length && g.track.every((a) => Math.floor(a.x / 448) % 2 === 1))
      assert.ok(g.traps.every((a) => a.kind === 'spring'))
    } else assert.ok(g.track[0].x < 448)
    assert.deepEqual(
      room('rookery', level, 2, 1).players.map((p) => p.hp),
      [2, 2],
    )
    const s = g.pressure
    Object.assign(g, { raid: null, incident: null, freight: null, enemy: [], fx: [], blasts: [] })
    for (const p of g.players) {
      p.inv = 0
      p.x = 70
    }
    for (let i = 0; i < 3; i++) {
      Object.assign(s, { event: null, at: 0, overlap: 1 })
      tickPressure(g, g.players, api)
      assert.equal(s.event.type === 'link', i === 0)
      if (!i) assert.ok(s.event.span >= 1.7)
    }
  }
  assert.deepEqual(
    room('rookery', 7).players.map((p) => p.hp),
    [2, 2],
  )
})
