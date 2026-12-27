import assert from 'node:assert/strict'
import test from 'node:test'
import { start, stage } from '../run.js'
import { fresh, blank, home } from '../catalog.js'
import { observeRun } from '../instinct.js'
import { step } from '../sim.js'
import { stepOutside, outsideDamage, drawOutside } from '../outsiders.js'
import { cream, gold, red } from '../ink.js'

const kinds = { tide: 'kraken', spray: 'kraken', stars: 'oracle', honey: 'queen', quartz: 'digger' }
const ctx = {
  save() {},
  restore() {},
  translate() {},
  scale() {},
  rotate() {},
  beginPath() {},
  clip() {},
  rect() {},
  fillRect(x, y, w, h) {
    assert.ok(Number.isFinite(x + y + w + h))
  },
}
// A late pair with unmodified service pistols. Vary the route seed to
// cover both opening orders without scripting the attack selector.
function scene(kind, mode) {
  const job = kinds[kind]
  for (let seed = 1; seed <= 128; seed++) {
    const g = start(seed, ['rivet', 'rivet'], fresh(), false, false)
    g.level = 17
    if (mode === 'sow') g.players[1].x = 441
    for (let j = 0; j < 98; j++) observeRun(g)
    stage(g, { scene: home[job], job, mod: 'normal' })
    const e = g.foes[0]
    const [p, q] = g.players
    const idle = () => blank()
    step(g, g.players.map(idle))
    if (
      mode === 'sow'
        ? !e.hives.some((h) => h.silk)
        : e.field?.kind !== kind || (mode && e.mode !== mode)
    )
      continue
    const field = e.field
    const hits = [],
      shots = []
    const api = {
      warn() {},
      shot(g, ...shot) {
        shots.push(shot)
      },
      hurt(g, p) {
        hits.push(p.id)
      },
      damage(g, b, n) {
        b.hp -= n
      },
    }
    const tick = () => {
      observeRun(g)
      stepOutside(g, e, p, 1 / 60, api)
    }
    return { g, e, p, q, field, hits, shots, tick }
  }
  assert.fail('Missing opener ' + kind)
}
test('Bell Diver shows both harpoon ranks and keeps the launch tips above the flood', () => {
  const { g, e } = scene('tide')
  const lanes = [214, 330]
  const deck = (t) => {
    const columns = lanes.map(() => [])
    drawOutside({ ...ctx, fillRect(x, y, w, h) {
      for (const [i, lane] of lanes.entries()) {
        if (x > lane || x + w <= lane) continue
        for (let row = Math.max(170, y); row < Math.min(244, y + h); row++)
          columns[i][row] = this.fillStyle
      }
    } }, g, e, t)
    return columns
  }
  Object.assign(e, { lanes, secondWave: [330], mode: 'bubbles', field: null })
  const [early, late] = deck(0)
  assert.equal(early[240], red)
  assert.equal(late[240], gold)
  assert.ok(early.includes(cream) && !late.includes(cream))
  Object.assign(e, { mode: 'flood', highTide: true, span: 2, cd: 1,
    field: { kind: 'hooks', age: 0.7, lead: 1.08, lanes } })
  for (let frame = 0; frame < 20; frame++)
    for (const lane of deck(frame / 60)) {
      assert.equal(lane[240], red)
      assert.ok(lane.slice(186, 237).includes(cream))
    }
})

for (const kind of Object.keys(kinds))
  test(
    kind +
      ' locks its warning, activates once and can be dodged by both pilots with ordinary movement',
    () => {
      const {
        g,
        e,
        p,
        q,
        field: f,
      } = scene(kind, kind === 'quartz' ? 'rev' : kind === 'stars' ? 'read' : null)
      const geometry = () => [f.x, f.y, f.r, f.width, f.lanes, f.cells]
      const initial = structuredClone(geometry())
      assert.ok(f.lead >= 1)
      assert.equal(g.enemy.length, 0)
      let sawLive = false
      for (let frame = 0; frame < 144 && e.field === f; frame++) {
        const inputs = g.players.map((w) => {
          const u = blank()
          if (frame < 12) return u
          const x =
            kind === 'quartz'
              ? f.lanes[0] + 68
              : kind === 'stars'
                ? 239
                : kind === 'honey'
                  ? 228
                  : kind === 'tide'
                    ? e.lanes[0] + 50
                    : w.x
          u.move = w.x < x - 8 ? 1 : 0
          if (kind === 'tide' || kind === 'quartz') {
            u.jump = frame === 42
            u.hold = true
          }
          return u
        })
        step(g, inputs)
        if ((f.live && !sawLive) || frame === 29) drawOutside(ctx, g, e, g.clock)
        if (f.live) {
          assert.ok(f.age >= f.lead)
          sawLive = true
        }
        assert.deepEqual(geometry(), initial)
      }
      assert.ok(sawLive)
      assert.equal(f.struck, 0)
      assert.equal(g.hitsTaken, 0, kind + ' ' + [p.x, p.y, q.x, q.y])
    },
  )

test('a kicked valve cancels the spray and the unbroken valve calls marked harpoons', () => {
  const safe = scene('spray')
  outsideDamage(safe.g, safe.e, 10, safe.p, 'kick')
  assert.equal(safe.e.field, null)
  assert.equal(safe.e.mode, 'vent')
  const { g, e, p, tick } = scene('spray')
  for (let i = 0; i < 110 && e.mode !== 'flood'; i++) tick()
  const f = e.field
  assert.equal(f.kind, 'hooks')
  const lanes = f.lanes.slice()
  for (let j = 1; j < lanes.length; j++) assert.ok(lanes[j] - lanes[j - 1] >= 74)
  p.x = lanes[0] + 47
  p.y = 102
  drawOutside(ctx, g, e, g.clock)
  for (let j = 0; j < 74; j++) tick()
  assert.deepEqual(f.lanes, lanes)
  assert.ok(f.live)
  assert.equal(f.struck & 1, 0)
  drawOutside(ctx, g, e, g.clock)
})

test('an airborne pilot struck by a collapsing crystal column is counted once per curtain', () => {
  const { p, q, hits, field: f, tick } = scene('quartz', 'rev')
  p.x = f.lanes[0]
  q.x = f.lanes[0] + 68
  p.y = q.y = 60
  for (let i = 0; i < 54; i++) tick()
  assert.deepEqual(hits, [])
  for (let i = 0; i < 33; i++) tick()
  assert.deepEqual(hits, [p.id])
  assert.equal(f.struck, 1)
})

test('ordinary fields never survive the showdown or leave a dormant hit on return', () => {
  for (const kind of Object.keys(kinds)) {
    const { e, g, field, tick, hits } = scene(kind)
    e.mode = 'show'
    g.show = { kind: e.kind }
    field.age = field.lead
    tick()
    assert.equal(e.field, null)
    g.show = null
    e.mode = 'idle'
    e.phase = 1
    e.cd = 0.77
    tick()
    assert.equal(e.field, null)
    assert.deepEqual(hits, [])
  }
})

test('a silk pod marks a new shot before firing and can still be broken after its thread burns out', () => {
  for (const destroy of [true, false]) {
    const { g, e, p, tick, shots } = scene('honey', 'sow')
    const h = e.hives.find((h) => h.silk)
    for (let j = 0; j < 84 && !h.release; j++) tick()
    assert.ok(!h.silk && h.release - h.t > 0.74)
    const angle = h.sting
    p.x = 448
    p.y = 103
    if (destroy)
      g.shots = [
        { x: h.x, y: h.y, r: 2, p },
        { x: h.x, y: h.y, r: 2, p },
      ]
    for (let j = 0; j < 52; j++) tick()
    const live = shots.filter(([x, y]) => x === h.x && y === h.y)
    if (destroy) {
      assert.ok(!e.hives.includes(h))
      assert.equal(live.length, 0)
    } else {
      assert.equal(live.length, 1)
      assert.equal(live[0][2], angle)
    }
  }
})

test('Star Reader leaves a safe hub for the full turn of both clock hands', () => {
  const { p, q, e, hits, tick } = scene('stars', 'dial')
  p.x = e.x - 32
  p.y = e.y + 11
  q.x = e.x + 32
  q.y = e.y - 11
  for (let j = 0; j < 130; j++) tick()
  assert.deepEqual(hits, [])
  assert.equal(e.mode, 'eclipse')
})
