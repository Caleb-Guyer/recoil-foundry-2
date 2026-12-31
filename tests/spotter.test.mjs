import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, fresh } from '../catalog.js'
import { complete, stage, start } from '../run.js'
import { damage, step } from '../sim.js'
import { pilotTags, spotSight, routeDirection, drawTags } from '../pilot-hud.js'
import { playfield } from '../view.js'
import { battle } from '../battle.js'
import { seat } from '../combat-ui.js'
import { spotExample } from '../move-sign.js'

function crew(id = 0, engine = false) {
  const g = start(396542, ['rivet', 'rivet'], fresh(), false, false, { difficulty: 1 })
  if (engine) {
    g.level = g.totalLegs - 1
    stage(g, { job: 'boss', scene: 6, mod: 'normal' })
  } else {
    // A quiet stretch of track for the controls and score tests.
    g.foes = []
    g.drops = []
    g.gates = []
  }
  g.rescues = 1
  const p = g.players[id], q = g.players[1 - id]
  Object.assign(p, { x: 150, hp: 0, downAt: g.clock })
  Object.assign(q, { x: 275, hp: 1 })
  const play = (input = {}, frames = 1, partner = {}) => {
    for (let i = 0; i < frames; i++)
      step(g, g.players.map((z) => ({ ...blank(), ...(z === p ? input : partner) })))
  }
  return { g, p, q, play }
}

test('Spotting belongs to the downed seat only when a paid rescue would spend the last heart', () => {
  for (const id of [0, 1]) {
    for (const [hp, other, rescues] of [[1, 1, 1], [0, 1, 0], [0, 2, 1], [0, 0, 1]]) {
      const { g, p, q, play } = crew(id)
      p.hp = hp
      q.hp = other
      g.rescues = rescues
      play({ fire: true, hold: true }, 60)
      assert.ok(!g.spotter)
      assert.ok(!g.spotPlays)
    }
    const { g, play } = crew(id)
    play({ hold: true }, 60)
    assert.equal(g.spotter.id, id)
  }
})

test('An idle seat cannot bank team points, even while the partner plays', () => {
  const { g, q, play } = crew()
  play({}, 300, { fire: true })
  assert.equal(g.mode, 'play')
  assert.equal(q.hp, 1)
  assert.ok(!g.spotPlays)
  complete(g)
  assert.equal(g.score, g.level * 200 + 25)
})

test('Holding fire through the knockout is not a call until the player acts again', () => {
  const { g, p, q, play } = crew(1)
  p.hp = 1
  q.x = p.x + 15
  g.enemy.push({ x: p.x, y: p.y, t: 0, vx: 0, vy: 0, r: 4 })
  play({ fire: true }, 60)
  assert.deepEqual([p.hp, q.hp, g.spotter.signal, g.spotPlays], [0, 1, 0, 0])
  play()
  play({ fire: true })
  assert.equal(g.spotPlays, 1)
})

test('A parked mouse and a held shot through a knockout need fresh input', () => {
  const { g, p, q, play } = crew()
  p.fireHeld = true
  play({ fire: true, spotX: q.x, spotY: q.y }, 32)
  assert.equal(g.spotter.signal, 0)
  play({ fire: true, spotX: q.x - g.cam, spotY: q.y + g.lift })
  assert.equal(g.spotPlays, 1)
})

test('Either seat can signal independently of the regular crawl without spending charges', () => {
  for (const id of [0, 1]) {
    const { g, p, play } = crew(id)
    const silent = crew(id)
    const before = [p.shots, p.springs, p.coreCD]
    play({ move: 1, hold: true, fire: true, special: true }, 10)
    const s = g.spotter
    assert.ok(s.x > p.x && s.y < p.y && s.signal > 0)
    const y = s.y
    play({ jump: true })
    assert.ok(s.y < y)
    play({ drop: true, move: -1 }, 5)
    assert.ok(s.y > y)
    play({ down: true }, 60)
    assert.equal(s.signal, 0)
    assert.equal(s.y, 234 - g.lift)
    play({ move: 1, hold: true }, 160)
    assert.deepEqual([s.x, s.y], [g.cam + 500, 32 - g.lift])
    silent.play({}, 236)
    assert.deepEqual([p.x, p.y], [silent.p.x, silent.p.y])
    assert.deepEqual([p.shots, p.springs, p.coreCD], before)
    assert.deepEqual([g.shots.length, p.revive, p.hp, g.spotPlays], [0, 0, 0, 0])
  }
})

test('A real heart pickup ends spotting and restores the normal paid rescue', () => {
  for (const id of [0, 1]) {
    const { g, p, q, play } = crew(id)
    play({ hold: true }, 30)
    assert.equal(g.spotter.id, id)
    g.drops.push({ kind: 'heart', field: true, x: q.x, y: q.y, t: 0 })
    play({ fire: true })
    assert.equal(q.hp, 2)
    assert.ok(!g.spotter)
    q.x = p.x + 6
    play({}, 62)
    assert.deepEqual([p.hp, q.hp], [0, 2])
    play()
    assert.deepEqual([p.hp, q.hp, g.rescues], [1, 1, 2])
    assert.ok(!g.spotter)
  }
})

test('The partner must reach a live signal. Parking it cannot farm points or charge cores', () => {
  const { g, p, q, play } = crew()
  p.coreCD = q.coreCD = 9
  play({ fire: true })
  play({}, 45)
  q.x = g.spotter.x + 10
  play()
  assert.equal(g.spotPlays, 0)
  const cd = q.coreCD
  play({ fire: true })
  assert.equal(g.spotter.lastCall, 'route')
  assert.ok(q.coreCD >= cd - 1 / 60)
  assert.equal(p.coreCD, 9)
  play({ fire: true }, 180)
  for (let i = 0; i < 3; i++) {
    play()
    play({ fire: true }, 45)
  }
  assert.deepEqual([g.spotPlays, g.teamFinishes, g.score], [1, 1, 0])
  assert.deepEqual([p.hp, q.hp, p.revive, g.rescues], [0, 1, 0, 1])
})

test('Fresh calls can keep landing, with at most five team credits and 20 points per car', () => {
  const { g, p, q, play } = crew(1)
  q.x = p.x + 5
  for (let i = 0; i < 8; i++) {
    if (i) {
      const dir = i % 2 ? 1 : -1
      play({ move: dir }, 12)
      q.x += 45 * dir
    }
    play({ fire: true })
    assert.equal(g.spotPlays, i + 1)
    play({}, 42)
  }
  assert.deepEqual([g.spotPlays, g.teamFinishes, g.score], [8, 5, 0])
  complete(g)
  assert.equal(g.score, 200 * g.level + 25 + 20)
  stage(g, { job: 'locks', scene: 0, mod: 'normal' })
  assert.ok(!g.spotter)
  assert.deepEqual([g.spotPlays, g.teamFinishes], [0, 5])
})

test('Direct aiming is bounded and a second route needs a new position', () => {
  const { g, p, q, play } = crew()
  q.x = p.x + 10
  play({ spotX: -1, spotY: 999 })
  assert.deepEqual([g.spotter.x, g.spotter.y], [g.cam + 12, 234 - g.lift])
  const call = (dx) => play({ spotX: p.x - g.cam + dx, spotY: p.y + g.lift, fire: true })
  call(0)
  assert.equal(g.spotPlays, 1)
  play({}, 42)
  play({ spotX: p.x + 70, spotY: p.y })
  call(0)
  assert.equal(g.spotPlays, 1)
  call(31)
  assert.equal(g.spotPlays, 1)
  call(32)
  assert.equal(g.spotPlays, 2)
})

test('A rescued team gets its surviving hearts instead of a second payout for spotting', () => {
  const { g, p, q, play } = crew()
  q.x = p.x + 5
  play({ fire: true })
  assert.equal(g.spotPlays, 1)
  q.hp = 2
  play({}, 63)
  assert.deepEqual([p.hp, q.hp], [1, 1])
  complete(g)
  assert.equal(g.score, 200 * g.level + 50)
})

test('A signal neither blocks a lethal projectile nor pays a score bonus on defeat', () => {
  const { g, p, q, play } = crew()
  q.x = p.x + 12
  play({ fire: true })
  assert.equal(g.spotPlays, 1)
  g.enemy.push({ x: q.x, y: q.y, t: 0, vx: 0, vy: 0, r: 4 })
  play({ fire: true }, 2)
  assert.ok(!g.spotter)
  assert.deepEqual([q.hp, g.mode, g.score], [0, 'dead', 0])
})

test('A fresh knockout starts at its own pilot and cannot inherit a live call', () => {
  const { g, p, q, play } = crew()
  play({ fire: true, hold: true }, 12)
  assert.ok(g.spotter.signal > 0)
  q.hp = 2
  q.x = p.x + 10
  play({}, 63)
  assert.ok(!g.spotter)
  assert.deepEqual([p.hp, q.hp], [1, 1])
  g.enemy.push({ x: q.x, y: q.y, t: 0, vx: 0, vy: 0, r: 4 })
  play({}, 10)
  assert.equal(q.hp, 0)
  assert.deepEqual([g.spotter.id, g.spotter.x, g.spotter.signal, g.spotPlays], [q.id, q.x, 0, 0])
})

test('Both silent examples stay in the former pip space throughout the animation', () => {
  const c = { fillRect(x, y, w, h) {
    assert.ok(x >= 0 && x + w <= 51 && y >= 1 && y + h <= 13, [x, y, w, h].join(','))
  } }
  for (const route of [true, false]) for (let f = 0; f <= 84; f++)
    spotExample(c, 0, 7, { id: 0 }, { id: 1 }, route, f / 84)
})

test('The spotter replaces one rescue marker and leaves the center of the sight open', t => {
  const before = globalThis.OffscreenCanvas
  class Canvas {
    getContext() { return this }
    save() {} restore() {} translate() {} scale() {} rotate() {}
    beginPath() {} rect() {} clip() {} clearRect() {} fillRect() {} drawImage() {}
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } }
    putImageData() {}
  }
  globalThis.OffscreenCanvas = Canvas
  t.after(() => { globalThis.OffscreenCanvas = before })
  for (const id of [0, 1]) {
    const { g, q, play } = crew(id, true)
    play({ fire: true, spotX: q.x, spotY: q.y })
    assert.deepEqual(pilotTags(g, 0, 0).map(tag => tag.p.id), [q.id])
    const c = new Canvas()
    let corners = 0
    c.fillRect = (x, y, w, h) => {
      if (c.fillStyle === seat(g.spotter) && w === 5 && h === 2) corners++
    }
    playfield(c, g, true, [false, true], false, [])
    assert.ok(corners >= 4)
    c.fillRect = (x, y, w, h) => {
      assert.ok(x + w <= -9 || x >= 9 || y + h <= -9 || y >= 9)
    }
    spotSight(c, g.spotter, 0, 0, 5)
    const render = linked => {
      const marks = []
      c.fillRect = (x, y, w, h) => {
        if (x === 100 && y === 86 && w === 1 && h === 3) marks.push(1)
      }
      g.spotter.linked = linked
      battle(c, { g, opts: { calm: true }, pilotPads: [], mouse: { active: true, x: 100, y: 93 } }, [])
      return marks.length
    }
    assert.equal(render(true), 0)
    assert.equal(render(false), id === 1 ? 1 : 0)
    const s = g.spotter
    q.max = 12
    for (const pads of [[true, false], [false, true]]) {
      for (const [signal, route, linked] of [[0, false, false], [0.5, false, false],
        [0.5, false, true], [0.5, true, false]]) {
        Object.assign(s, { signal, route, linked, x: q.x + 30 })
        const caps = []
        c.fillRect = (x, y, w, h) => {
          if (h === 11 && (y === 1 || y === 14) && (w === 11 || w === 17))
            caps.push([x, y, w])
        }
        playfield(c, g, false, pads, false, [])
        const has = (x, y, width) => caps.some(([i, j, w]) => x === i && y === j && w === width)
        assert.ok(has(id * 380 + 26, 14, pads[id] ? 17 : 11))
        assert.ok(has(id * 380 + 79, 14, 11))
        assert.ok(has(q.id * 380 + 80, 1, pads[q.id] ? 17 : 11))
      }
    }
  }
})

test('A route only points to the marked place, inside the existing heart badge', () => {
  for (const id of [0, 1]) {
    const { g, q, play } = crew(id, true)
    const mark = { spotX: 100, spotY: 210 }
    play({ ...mark, fire: true })
    assert.equal(routeDirection(g, q), undefined)
    g.sounds.length = 0
    play({ ...mark, kick: true })
    assert.equal(routeDirection(g, q), 'left')
    const corners = pilotTags(g, 0, 10, true)
    const shape = () => {
      const dots = []
      const c = { fillRect(x, y, w, h) {
        if (this.fillStyle === seat(g.spotter)) dots.push([x, y, w, h])
      } }
      drawTags(c, g, corners)
      return dots
    }
    const [{ left, top, width }] = corners
    assert.ok(shape().length > 0)
    for (const [x, y, w, h] of shape())
      assert.ok(x >= left && x + w <= left + width && y >= top + 10 && y + h <= top + 15)
    play({ kick: true, spotX: 420, spotY: 220 })
    assert.equal(routeDirection(g, q), 'right')
    assert.deepEqual(g.sounds.filter(([name]) => name === 'select'), [['select', -1, 1]])
    play({ kick: true, spotX: q.x, spotY: 60 })
    assert.equal(routeDirection(g, q), 'up')
    g.finale = { phase: 3 }
    assert.equal(routeDirection(g, q), undefined, 'shutters ignore the vertical axis')
    g.spotter.x = q.x - 100
    assert.equal(routeDirection(g, q), 'left', 'the signal contains no hidden door data')
    g.finale.hit = true
    assert.equal(routeDirection(g, q), undefined)
    g.finale = null
    g.spotter.signal = 0
    assert.equal(routeDirection(g, q), undefined)
  }
})

test('Spotting a real engine hit leaves combat, targeting and random draws unchanged', () => {
  for (const id of [0, 1]) {
    const live = crew(id, true), silent = crew(id, true)
    const e = live.g.foes[0]
    for (const pair of [live, silent]) pair.q.inv = 5
    for (let i = 0; i < 120; i++) {
      const s = live.g.spotter || live.p
      const dx = e.x - s.x, dy = e.y - s.y
      live.play({
        move: Math.abs(dx) < 3 ? 0 : Math.sign(dx),
        hold: dy < -3,
        down: dy > 3,
        fire: Math.hypot(dx, dy) < 6,
      }, 1, { fire: true })
      silent.play({}, 1, { fire: true })
    }
    assert.ok(e.hp < e.max)
    assert.equal(live.g.spotter.lastCall, 'target')
    assert.equal(silent.g.spotPlays, 0)
    assert.equal(live.p.callsMade, live.g.spotPlays)
    assert.equal(live.q.callsMade, undefined)
    delete live.p.callsMade // remove only the verified, per-seat results counter
    const combat = ({ spotter, spotPlays, teamFinishes, ...state }) => state
    assert.deepEqual(combat(live.g), combat(silent.g))
  }
})

test('The engine must accept damage or charge. Brake locks and full banks give no credit', () => {
  for (const phase of ['locked', 'charging', 'full']) {
    const { g, p, q, play } = crew(0, true)
    const e = g.foes[0]
    g.firstBoss = 'baron'
    damage(g, e, e.max, q)
    assert.ok(g.brake)
    p.x = e.x
    if (phase !== 'locked') {
      q.x = g.brake.x
      q.y = g.brake.y
      play({}, 10)
      assert.ok(!g.brake && e.duel)
      q.x = 260
      q.y = 234
      if (phase === 'full') damage(g, e, e.max, q)
    }
    const hp = e.hp, charge = e.charge || 0
    play({ fire: true }, 45, { fire: true, angle: 0 })
    assert.ok(q.shots && g.spotter.signal)
    assert.equal(e.hp, hp)
    assert.equal((e.charge || 0) > charge, phase === 'charging')
    assert.equal(g.spotPlays, phase === 'charging' ? 1 : 0)
  }
})
