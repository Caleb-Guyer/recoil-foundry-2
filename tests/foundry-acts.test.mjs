import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, stage, addFoe } from '../run.js'
import { fresh, home, blank } from '../catalog.js'
import { step, api } from '../sim.js'
import { resolveBullet } from '../pressure.js'
import { rivalCue, pilotOrder, showBar, showField } from '../show-view.js'

const stages = { queen: 'hive', digger: 'bore', kraken: 'tide', oracle: 'sky' }
function room(job, seats = 1, x = 110) {
  const g = start(612694, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true, {
    difficulty: 0,
    totalLegs: 24,
  })
  g.level = 5
  stage(g, { job, scene: home[job] ?? 0, mod: 'normal' })
  g.clock = 2
  g.players.forEach((p, i) => {
    p.x = i ? 402 : x
    p.hp = p.max
    p.inv = 0
  })
  return g
}

// Only the setup advances to the break point. Everything afterwards,
// including hitstop, goes through the same inputs as a live game.
function fight(job, seats, x) {
  const g = room(job, seats, x)
  const e = g.foes.find((e) => e.boss)
  e.hp = Math.ceil(e.max * 0.45)
  step(g, [])
  assert.ok(g.show?.act && g.show[stages[job]], job)
  return g
}
function until(g, event, controls = () => ({})) {
  for (let i = 0; i < 640; i++) {
    if (event()) return
    assert.equal(g.mode, 'play', g.job)
    assert.ok(g.show, g.job + ' ended before ' + event)
    step(
      g,
      g.players.map((p) => ({ ...blank(), ...controls(p, rivalCue(g).calls[p.id]) })),
    )
  }
  assert.fail(g.job + ' timed out waiting for ' + event)
}

test('The new acts wait for a real boss break, even if a rival appears as a visitor', () => {
  for (const job of Object.keys(stages)) {
    const normal = room(job)
    step(normal, [])
    assert.ok(!normal.show)
    const g = room('locks')
    const extra = addFoe(g, job, 310, 140)
    extra.hp = 1
    step(g, [])
    assert.ok(!g.show)
  }
})

test('Vesper’s hanging cells take real auto-aimed shots and a clean clutch prevents every dive', () => {
  const g = fight('queen')
  const s = g.show,
    h = s.hive
  until(g, () => h.nests.some((n) => n.ready))
  until(g, () => h.broken === h.nests.length, followCue)
  assert.ok(g.players[0].shots > 0)
  assert.ok(h.nests.every((n) => n.popped && !n.hp && !n.hatched))
  until(g, () => h.sting, followCue)
  until(g, () => s.index > 0, followCue)
  assert.equal(h.launched, 0)
  assert.equal(s.returned, 1)
})

test('Surviving cells commit to a visible dive line even if the pilot runs away', () => {
  const g = fight('queen')
  const s = g.show,
    h = s.hive
  until(g, () => h.launched)
  const n = h.nests.find((n) => n.hatched)
  const aim = { ...n.aim }
  const x = g.players[0].x
  until(
    g,
    () => Math.hypot(n.x - aim.x, n.y - aim.y) > 6,
    () => ({ move: 1 }),
  )
  assert.ok(g.players[0].x > x + 30)
  assert.deepEqual(n.aim, aim)
  assert.ok(Math.abs(Math.atan2(n.y - aim.y, n.x - aim.x) - aim.angle) < 1e-6)
  until(g, () => s.index > 0)
  assert.equal(s.returned, 0)
})

test('Motherlode leaves a real one-way ledge when the pilot jumps the baited drill', () => {
  const g = fight('digger')
  const s = g.show,
    b = s.bore,
    p = g.players[0],
    deck = p.y,
    hp = p.hp
  until(g, () => b.locked)
  assert.ok(b.baited)
  until(
    g,
    () => p.stand?.rubble,
    (p, call) => ({ jump: call === 'JUMP', hold: true }),
  )
  assert.ok(b.crash)
  assert.equal(b.hits, 0)
  assert.equal(p.hp, hp)
  const ledge = p.stand
  assert.ok(g.tiles.includes(ledge) && p.y < deck)
  assert.equal(ledge.y, b.crash.y)
  step(g, [{ ...blank(), drop: true }])
  until(g, () => p.ground && p.y === deck)
  until(g, () => s.index > 0)
  assert.ok(g.tiles.includes(ledge))
  assert.equal(s.returned, 1)
})

test('Taking the drill hit still banks the collision damage but costs the clean break', () => {
  const g = fight('digger')
  const s = g.show,
    b = s.bore,
    pilot = g.players[0],
    boss = g.foes.find((e) => e.boss)
  const initial = boss.stored || 0
  until(g, () => s.index > 0)
  assert.ok(b.crash && b.hits && pilot.hp < pilot.max)
  assert.ok(boss.stored > initial)
  assert.equal(s.returned, 0)
})

test('A late lure cannot steer a committed charge or turn its falling rocks into steps', () => {
  const g = fight('digger', 1, 256)
  const s = g.show,
    b = s.bore
  until(g, () => b.locked)
  const end = b.end
  assert.ok(!b.baited)
  until(
    g,
    () => b.stopped,
    () => ({ move: b.dir }),
  )
  assert.equal(b.end, end)
  assert.ok(b.stones.length)
  assert.ok(!g.tiles.some((t) => t.rubble))
  until(g, () => s.index > 0)
  assert.equal(s.returned, 0)
})

test('Bell Diver launches one partner on a jet while the other spends one kick to drain the arena', () => {
  const g = fight('kraken', 2)
  const s = g.show,
    v = s.tide,
    [p, q] = g.players,
    jet = v.jets[0]
  const spent = g.spent || 0
  const steer = (pilot, call) => {
    const d = (pilot === p ? v.x : jet.x) - pilot.x
    return {
      move: Math.abs(d) > 11 ? Math.sign(d) : 0,
      jump: pilot === p && call === 'JUMP',
      hold: true,
      kick: pilot === p && call === 'KICK',
    }
  }
  until(g, () => jet.cd > 0, steer)
  assert.ok(q.vy < 0 && !q.ground && !q.jumps)
  assert.ok(!v.open && v.drain == null)
  until(g, () => v.drain != null, steer)
  assert.equal(v.turn, p.id)
  assert.equal(p.kicks, 1)
  assert.equal(g.spent, spent + 1)
  assert.ok(!v.open && v.water < 234)
  assert.deepEqual(rivalCue(g).calls, ['FIRE', 'FIRE'])
  until(g, () => s.index > 0)
  assert.ok(v.water > 234)
  assert.ok(
    g.foes.find((e) => e.boss).stored > 0,
    'the valve banks damage even without firing a shot',
  )
})

test('Star Reader records a real shot, warns before replay, then follows the pilot into the star', () => {
  const g = fight('oracle', 2)
  const s = g.show,
    m = s.sky,
    [lead, idle] = m.tracks
  const follow = (p) => ({ move: p.id ? 0 : lead.dir })
  until(g, () => lead.frames.length > 0, follow)
  step(g, [{ ...blank(), move: lead.dir, fire: true }, blank()])
  until(g, () => lead.tag != null, follow)
  const recorded = lead.frames.find((f) => f.fire)
  assert.ok(recorded && !lead.caught)
  until(g, () => lead.spark, follow)
  assert.equal(lead.spark.angle, recorded.angle)
  assert.equal(lead.spark.x, recorded.x)
  const when = lead.spark.when
  assert.ok(when > s.age && !g.enemy.some((b) => b.act))
  until(g, () => g.enemy.some((b) => b.act), follow)
  assert.ok(s.age >= when)
  assert.equal(g.enemy.find((b) => b.act).echoOf, lead.id)
  until(g, () => lead.caught, follow)
  assert.equal(m.frame, lead.tag + m.delay)
  assert.deepEqual(lead.shade, lead.frames[lead.tag])
  assert.ok(!g.enemy.some((b) => b.echoOf === lead.id && !b.remove))
  assert.ok(idle.hit & 2)
  assert.ok(g.players[1].hp < g.players[1].max)
  until(g, () => m.rewind)
  assert.deepEqual(
    m.rewind.map((r) => r.safe),
    [true, false],
  )
  until(g, () => s.index > 0)
  assert.equal(s.returned, 0, 'one trapped echo does not count for both pilots')
})

test('Two pilots can catch their own echoes and earn a joint break', () => {
  const g = fight('oracle', 2)
  const s = g.show,
    m = s.sky
  // Cross in the middle, jumping over the other pilot's emerging echo.
  const cross = (p, call) => {
    const track = m.tracks[p.id]
    const apart = Math.abs(p.x - g.players[1 - p.id].x) > 130
    return {
      move: m.rewind ? 0 : track.dir,
      jump: p.ground && ((track.tag != null && apart && !track.shade) || call === 'JUMP'),
      hold: true,
    }
  }
  until(g, () => m.rewind, cross)
  assert.ok(m.tracks.every((r) => r.caught))
  for (const replay of m.rewind) {
    assert.ok(replay.at < 0 && !replay.hit, 'warning precedes replay collision')
    assert.deepEqual(replay.trail, [...m.tracks[replay.id].frames].reverse())
  }
  assert.ok(m.rewind.every((r) => r.safe))
  assert.equal(rivalCue(g).action, 'ECHO TRAPPED')
  until(g, () => m.rewind.some((r) => r.at > 0), cross)
  until(g, () => s.index > 0, cross)
  assert.ok(g.players.every((p) => p.hp === p.max))
  assert.equal(s.returned, 1)
})

test('Echo shots pass the other pilot and only strike the original shooter', () => {
  for (const id of [0, 1]) {
    const g = fight('oracle', 2)
    const p = g.players[id]
    const q = g.players[1 - id]
    const shot = { x: q.x, y: q.y, r: 5, echoOf: id }
    resolveBullet(g, shot, g.players, api)
    assert.ok(!shot.remove)
    assert.equal(q.hp, q.max)
    shot.x = p.x
    shot.y = p.y
    resolveBullet(g, shot, g.players, api)
    assert.ok(shot.remove)
    assert.equal(p.hp, p.max - 1)
  }
})

test('The high star fixes its rays before the echo touches the old star', () => {
  const g = fight('oracle')
  const s = g.show
  until(g, () => s.index === 1, followCue)
  const r = s.sky.tracks[0]
  const first = { x: r.x, y: r.y }
  assert.equal(s.sky.goal, 2)
  until(g, () => r.flare, followCue)
  const k = r.flare
  assert.ok(r.y < first.y && k.x === first.x && k.y === first.y)
  assert.equal(k.at - s.sky.frame, s.sky.delay)
  assert.ok(s.sky.delay >= 60)
  const rays = [...k.angles]
  until(g, () => !r.flare, followCue)
  assert.equal(k.at, s.sky.frame)
  assert.deepEqual(k.angles, rays)
  assert.ok(Math.hypot(r.shade.x - k.x, r.shade.y - k.y) < 27)
})

function followCue(p, call) {
  return {
    move: call === 'GO RIGHT' ? 1 : call === 'GO LEFT' ? -1 : 0,
    jump: call === 'JUMP',
    hold: true,
    drop: call === 'DROP',
    kick: call === 'KICK',
    fire: call === 'FIRE',
  }
}

test('The solo opener can be completed by following only the cues, including the later rounds', () => {
  for (const job of Object.keys(stages)) {
    const g = fight(job)
    const s = g.show
    for (let i = 0; i < s.count && g.show; i++) {
      until(g, () => s.index > i, followCue)
    }
    assert.ok(g.showDone && !g.show, job)
    assert.ok(s.returned > 0, job)
    assert.ok(g.players[0].hp > 0, job)
    assert.ok(!g.enemy.some((b) => b.act), job)
  }
})

test('Each co-op act draws from its opening frame, with the shared cue clear of both seat panels', () => {
  for (const job of Object.keys(stages)) {
    const g = fight(job, 2)
    const s = g.show
    let field = 0,
      header = 0
    const c = {
      fillRect(x, y, w, h) {
        assert.ok(Number.isFinite(x + y + w + h), job + ' at ' + s.age)
        if (this.bar) {
          if (y >= 27) return
          assert.ok(x >= 132 && x + w <= 380 && y >= 0 && y + h <= 27, job)
          header++
        } else field++
      },
    }
    do {
      const cue = rivalCue(g)
      assert.ok(cue.progress >= 0 && cue.progress <= 1)
      assert.ok(cue.action.length > 0 && cue.action.length <= 19, job)
      for (const p of g.players) if (p.hp) assert.ok(pilotOrder(s, p, cue))
      c.bar = false
      showField(c, g)
      c.bar = true
      showBar(c, g, cue)
      step(g, [])
    } while (s.index === 0 && g.mode === 'play' && g.clock < 15)
    assert.equal(s.index, 1, job)
    assert.ok(field && header, job)
  }
})
