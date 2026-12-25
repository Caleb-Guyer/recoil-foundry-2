import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, observe } from '../read.js'
import { backfire, drawBackfire } from '../backfire.js'
import { aimReturn, stepReturn, drawReturn } from '../returnfire.js'
import { model, act, tick } from '../session.js'
import { practiceFight } from '../practice.js'
import { splitHeart, heartStep } from '../heart.js'

const surface = {
  fillRect(...args) {
    assert.ok(args.every(Number.isFinite))
  },
}
const noop = () => {}
const hits = []
const api = {
  sound: noop,
  ring: noop,
  impact: noop,
  burst: noop,
  hurt: (g, p, x, n) => hits.push([p.id, n]),
  dt: 1 / 60,
}
function pose(job = 'boss', seed = 324) {
  const g = practiceFight(job, true, 3)
  g.seed = seed
  const e = g.foes[0],
    [p, q] = g.players
  Object.assign(p, { x: 93, y: 234, vx: 0, vy: 0 })
  Object.assign(q, { x: 405, y: 234, vx: 0, vy: 0 })
  for (let i = 0; i < 110; i++) observe(g, e)
  return { g, e, p, q, s: { phase: 1, duo: true } }
}
test('Running history forgets the deck, tracks completed motion and starts fresh on a revive', () => {
  const { g, e, p, q } = pose()
  const r = e.read
  assert.equal(r.spread, 1)
  assert.equal(r.deck, 1)
  for (let f = 0; f < 180; f++) {
    p.x = q.x = 100 + f
    p.y = q.y = 84
    if (f % 10 === 0) p.shots++
    p.dash = f > 169 && f < 176 ? 0.1 : 0
    observe(g, e)
  }
  assert.equal(r.deck, 0)
  assert.equal(r.air, 1)
  assert.ok(r.stack > 0.94 && r.spread < 0.06)
  assert.ok(r.fire > 2.6 && r.fire < 3.4)
  assert.equal(r.pilots[0].dx, 27)
  assert.equal(r.pilots[0].dashes, 1)
  assert.equal(r.tracks[0].samples.length, 96)
  p.hp = 0
  observe(g, e)
  assert.deepEqual(
    r.pilots.map((p) => p.id),
    [1],
  )
  p.hp = 1
  p.x = 24
  observe(g, e)
  assert.equal(r.pilots[0].dx, 0)
  assert.equal(r.pilots[0].shots, 0)
})
test('Tactic rolls are deterministic, isolated from drafts and unique to an attempt and opponent', () => {
  function toss(kind, attempt) {
    const { g, e } = pose(kind)
    g.attempt = attempt
    const rng = g.rng
    const rolls = Array.from({ length: 20 }, () => choose(g, e, 'track'))
    assert.ok(rolls.every((v) => v >= 0 && v < 1))
    assert.equal(g.rng, rng)
    return rolls
  }
  assert.deepEqual(toss('boss', 0), toss('boss', 0))
  assert.notDeepEqual(toss('boss', 0), toss('ghost', 0))
  assert.notDeepEqual(toss('boss', 1), toss('boss', 0))
})
test('Pause retry preserves the kit and campaign seed but deals another set of boss choices', () => {
  const a = model()
  const press = (key, i) => {
    a.age = 0.5
    act(a, key, i)
  }
  press('KeyX')
  press('KeyX')
  press('ArrowLeft')
  press('Enter')
  const first = JSON.stringify(a.g)
  tick(a)
  const seq = a.g.foes[0].read
  assert.ok(seq)
  press('Escape')
  press('Enter', 3)
  assert.deepEqual(JSON.parse(JSON.stringify(a.g)), JSON.parse(first))
  tick(a)
  assert.equal(a.g.attempt, 1)
  assert.equal(a.g.foes[0].read.frames, 1)
})
for (const job of ['boss', 'ghost']) {
  test(
    job +
      ' Backfire locks aim, gives exactly one green in each pair and can only rebound once per red',
    () => {
      let eyes = 0,
        vertical = 0,
        replies = 0
      const timings = new Set()
      for (let seed = 0; seed < 32; seed++) {
        const { g, e, p, q, s } = pose(job, seed)
        const beats = []
        let locked
        for (let i = 0; i < 600; i++) {
          if (backfire(g, e, s, api)) break
          const h = e.backfire
          if (!h.age) {
            locked = structuredClone(h.marks)
            if (h.reply) {
              assert.ok(h.sealed)
              replies++
            } else beats.push(h.sealed)
            timings.add(h.lead)
            eyes += Number(h.eye > 0)
            vertical += Number(h.highLow)
            drawBackfire(surface, e)
            if (h.sealed) {
              const gap = [24, 97, 172, 258, 350, 430, 490].find((x) =>
                h.marks.every((m) => Math.abs(x - m.x) >= 48),
              )
              const band = [46, 93, 138, 184, 234].find((y) =>
                h.marks.every((m) => Math.abs(y - m.y) >= 32),
              )
              assert.ok(gap && band)
              p.x = q.x = gap
              p.y = q.y = band
            } else {
              p.x = 95
              q.x = 407
              p.y = 158
              q.y = 234
            }
          }
          assert.deepEqual(h.marks, locked)
          if (h.live) {
            assert.ok(h.age >= h.lead)
            assert.ok(!h.open)
            // The clock and the warning share the exact impact frame.
            assert.ok(h.age < h.lead + 9)
          } else if (h.age < h.lead - 17) assert.ok(!h.open)
          if (h.open) assert.ok(!h.sealed && h.age < h.lead)
          observe(g, e)
        }
        assert.equal(beats.length, 5)
        assert.notEqual(beats[0], beats[1])
        assert.notEqual(beats[2], beats[3])
        assert.ok(beats[4])
      }
      assert.ok(vertical && replies && replies <= 64)
      assert.ok(timings.size >= 8)
      if (job === 'ghost') assert.ok(eyes)
    },
  )
  test(
    job +
      ' takes the last safe position, warns for the full delay and leaves the firing windows intact',
    () => {
      const { g, e, p, q, s } = pose(job)
      const h = {
        overdrive: true,
        age: 60,
        lead: 50,
        dodges: { 0: { dx: 67, dy: 22 } },
        ready: [true, false],
        hp: [4, 3],
      }
      aimReturn(g, e, h, api)
      const target = h.cut
      assert.ok(target.lead >= 42)
      assert.equal(target.x, p.x)
      p.x = q.x = 256
      p.y = q.y = 81
      hits.length = 0
      for (let age = 0; age <= target.lead + 7; age++) {
        h.age = 60 + age
        if (age === target.lead - 1) {
          q.x = target.x
          q.y = target.y
        }
        observe(g, e)
        stepReturn(g, h, s, api)
        drawReturn(surface, h)
        assert.equal(target.x, 93)
        assert.equal(target.y, 234)
        assert.equal(hits.length, age < target.lead ? 0 : 1)
      }
      assert.deepEqual(hits, [[1, 2]])
      assert.deepEqual(h.ready, [true, false])
    },
  )
  test(job + ' Overdrive survives a down and restores paired pressure at the next lock', () => {
    const { g, e, q, s } = pose(job)
    e.overloads = 2
    q.hp = 0
    splitHeart(g, e, api)
    s.duo = false
    heartStep(g, e, s, api)
    const h = e.heart
    assert.ok(h.overdrive && !h.twin)
    assert.equal(h.lead, 56)
    const locked = structuredClone(h.targets)
    q.hp = 1
    observe(g, e)
    while (h.age < h.lead) {
      heartStep(g, e, s, api)
      assert.deepEqual(h.targets, locked)
    }
    for (let i = 0; i < 140 && h.turn === 0; i++) heartStep(g, e, s, api)
    assert.equal(h.turn, 1)
    assert.ok(h.lead < 56 && h.vent >= 0)
  })
}
test('Lantern’s mint eye protects the core but the surrounding annulus still hits', () => {
  const { g, e, p, q, s } = pose('ghost')
  for (let i = 0; i < 30; i++) {
    backfire(g, e, s, api)
    if (e.backfire.eye) break
  }
  const h = e.backfire
  assert.ok(h.eye > 0)
  hits.length = 0
  q.x -= h.eye + 6
  for (let i = 0; i < 65; i++) backfire(g, e, s, api)
  assert.deepEqual(hits, [[1, 2]])
})
test('An Ironsides rebound locks its slant to the dodge and keeps an open gap on every row', () => {
  const { g, e, p, q, s } = pose('boss')
  // Stage the last instant of a red warning. P1 dodged up and right.
  p.x = 208
  p.y = 123
  q.x = 388
  q.y = 234
  e.backfire = {
    beat: 0,
    age: 58,
    tick: 59,
    lead: 50,
    period: 76,
    sealed: true,
    kind: 'cross',
    hits: [false, true],
    escape: [{ dx: 91, dy: -105 }],
    marks: [],
  }
  backfire(g, e, s, api)
  const h = e.backfire
  assert.ok(h.reply && h.slope > 0 && h.extra)
  const lock = structuredClone(h.marks)
  assert.ok(Math.abs(h.extra - h.marks[0].y) >= 108)
  const center = (m, y) => m.x + (y - m.y) * h.slope
  for (let y = 36; y <= 234; y++) {
    for (let j = 1; j < lock.length; j++)
      assert.ok(center(lock[j], y) - center(lock[j - 1], y) >= 143.99)
  }
  const y = 174
  const mark = lock.find((m) => center(m, y) > 85 && center(m, y) < 342)
  p.x = center(mark, y)
  q.x = p.x + 72
  p.y = q.y = y
  hits.length = 0
  for (let i = 0; i < h.lead + 8; i++) {
    observe(g, e)
    backfire(g, e, s, api)
    assert.deepEqual(h.marks, lock)
    if (i < h.lead - 1) assert.equal(hits.length, 0)
    if (i === h.lead) drawBackfire(surface, e)
  }
  assert.deepEqual(hits, [[0, 2]])
})
