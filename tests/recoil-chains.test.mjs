import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh, guns } from '../catalog.js'
import { addFoe, deck, fit, start } from '../run.js'
import { validCheckpoint } from '../recovery.js'
import { act, model, tick } from '../session.js'
import { api, damage, dt, move, projectiles, shoot, step } from '../sim.js'
import { tickTrack } from '../track.js'

function range(count = 1) {
  const g = start(396542, Array(count).fill('rivet'), fresh(), false, true, { difficulty: 0 })
  for (const key of ['foes', 'tiles', 'drops', 'traps', 'gates', 'track', 'gaps']) g[key] = []
  g.total = 0
  g.right = 504
  const [p, q] = g.players
  p.x = 200
  return { g, p, q }
}
const down = { ...blank(), fire: true, down: true }
const fly = (g, ticks) => {
  for (let i = 0; i < ticks; i++) projectiles(g)
}

test('a fired downward shot retains one jump across staggered inputs for each gun', () => {
  for (const gun of Object.keys(guns)) {
    for (const delay of [0, 1, 6, 7, 12, 20, 28]) {
      const { g, p } = range()
      p.gun = gun
      for (let n = 0; n <= delay; n++)
        step(g, [{ ...blank(), down: true, fire: n === 0, jump: n === delay, hold: true }])
      assert.deepEqual([p.jumps, p.airJump, p.shots, p.springs], [1, 0, 1, 2], gun + ' at ' + delay)
      assert.ok(p.vy < -250)
      step(g, [{ ...blank(), jump: true, hold: true }])
      assert.equal(p.jumps, 1)
    }
  }
})

test('a two-frame stagger carries Service lift with the same shot cadence as a single press', () => {
  const heights = [0, 2].map(delay => {
    const { g, p } = range()
    for (let n = 0; n < 30; n++) step(g, [{ ...down, hold: n >= delay, jump: n === delay }])
    assert.equal(p.shots, 3)
    return deck - 10 - p.y
  })
  assert.ok(heights[0] > 160 && Math.abs(heights[0] - heights[1]) < 10)
})

test('a buffered downshot waits for recovery and keeps the original aim after release', () => {
  const { g, p } = range()
  p.ready = dt * 2.5
  step(g, [down])
  step(g, [{ ...blank(), angle: 0 }])
  assert.deepEqual([p.shots, p.ground, g.shots.length], [0, true, 0])
  step(g, [{ ...blank(), angle: 0 }])
  assert.equal(p.shots, 1)
  assert.ok(p.vy < -110 && g.shots[0].vx > 0 && g.shots[0].vy === 0)
  step(g, [down])
  assert.equal(p.shots, 1)
})

test('jump and down-fire launch from a platform while side aim and plain down still drop', () => {
  for (const input of [{ fire: false }, { angle: 0 }, { jump: true, hold: true }, { angle: Math.PI / 2 }]) {
    const { g, p } = range()
    p.stand = { x: 156, y: 162, w: 100 }
    g.tiles.push(p.stand)
    p.y = 152
    const drop = input.angle === 0 || input.fire === false
    step(g, [{ ...down, drop: true, ...input }])
    assert.equal(p.drop > 0, drop)
    if (drop) assert.ok(p.y > 152)
    else assert.ok(p.vy < (input.jump ? -380 : -110))
  }
})

test('aligned dashes, jumps and hot wreck kicks preserve momentum without refilling springs', () => {
  for (const dir of [-1, 1]) for (const action of ['jump', 'dash', 'wreck']) {
    const { g, p } = range()
    p.vx = dir * 475
    if (action !== 'jump') Object.assign(p, { y: 180, vy: -210, ground: false })
    if (action === 'wreck') {
      damage(g, addFoe(g, 'hound', p.x + 70 * dir, p.y), 100, p)
      while (g.freeze > 0) step(g, [])
    }
    step(g, [{ ...blank(), angle: dir > 0 ? 0 : Math.PI, kick: action !== 'jump',
      hold: true, jump: action === 'jump' }])
    assert.ok(dir * p.vx > 460 && p.vy < -190)
    assert.equal(p.springs, action === 'jump' ? 2 : 1)
    assert.equal(g.wrecks.length, action === 'wreck' ? 1 : 0)
  }
})

test('Service covers its muzzle in both directions and a piercing shot hits each target once', () => {
  for (const dir of [-1, 1]) for (const pierce of [false, true]) {
    const { g, p } = range()
    if (pierce) fit(g, 'pierce')
    const rear = addFoe(g, 'lock', p.x - dir, p.y)
    const front = addFoe(g, 'wasp', p.x + dir, p.y)
    const next = addFoe(g, 'hound', p.x + dir * 42, p.y)
    shoot(g, p, dir > 0 ? 0 : Math.PI)
    fly(g, 5)
    assert.deepEqual([rear.max - rear.hp, front.max - front.hp, next.max - next.hp],
      [0, 24, pierce ? 24 : 0])
  }
})

test('one Service round skims along solid track in the pilot’s chosen direction', () => {
  for (const dir of [-1, 1]) for (const gap of [true, false]) {
    const { g, p } = range()
    const front = addFoe(g, 'hound', p.x + dir * 88, p.y)
    const back = addFoe(g, 'hound', p.x - dir * 88, p.y)
    if (gap) g.gaps.push({ x: p.x - 24, w: 48 })
    move(g, p, { ...down, move: dir })
    const shot = g.shots[0]
    p.face = -dir
    projectiles(g)
    if (!gap) {
      assert.equal(g.shots[0], shot)
      assert.ok(dir * shot.vx > 0 && shot.vy === 0)
    }
    fly(g, 12)
    assert.deepEqual([front.max - front.hp, back.max - back.hp, p.shots], [gap ? 0 : 24, 0, 1])
  }
})

test('automatic aim, echoes and return or bank upgrades keep their own trajectory', () => {
  for (const mode of ['auto', 'echo', 'return', 'bounce']) {
    const { g, p } = range()
    if (mode === 'auto') {
      Object.assign(p, { ground: false, y: 145 })
      addFoe(g, 'hound', p.x, 220)
      move(g, p, { ...blank(), fire: true })
      g.foes = []
    } else if (mode === 'echo') shoot(g, p, Math.PI / 2, true)
    else {
      fit(g, mode)
      move(g, p, down)
    }
    fly(g, 10)
    assert.ok(!g.fx.some(f => f.type === 'skip'))
    if (mode === 'bounce') assert.ok(g.shots[0].vy < 0 && g.shots[0].d > 24)
    if (mode === 'return') assert.ok(g.shots[0].back)
  }
})

test('co-op tanks need a second level shot, but a downshot or skim ignites one immediately', () => {
  for (const mode of ['level', 'plume', 'skim', 'high']) {
    const { g, p, q } = range(2)
    const can = addFoe(g, 'can', mode === 'level' || mode === 'skim' ? p.x + 99 : p.x, deck - 10)
    if (mode === 'high') Object.assign(p, { y: 90, ground: false })
    Object.assign(q, { x: can.x, y: can.y - 15, vy: 25 })
    move(g, p, mode === 'level' ? { ...blank(), fire: true, angle: 0 } : down)
    const before = p.vy
    fly(g, 14)
    assert.equal(can.hp, mode === 'level' ? 2 : 0)
    assert.equal(q.vy, 25)
    if (mode === 'plume') assert.ok(p.vy < before - 100)
    else assert.equal(p.vy, before)
  }
})

test('a wreck banks once, credits a teammate and cannot hit the same machine twice', () => {
  const { g, p, q } = range(2)
  const hot = addFoe(g, 'hound', 262, 190)
  damage(g, hot, 100, q)
  const ahead = addFoe(g, 'lock', 364, 190)
  const behind = addFoe(g, 'wasp', 122, 190)
  Object.assign(p, { y: 190, ground: false, kickBuf: 0.08 })
  move(g, p, { ...blank(), angle: 0 })
  const w = g.wrecks[0]
  assert.equal(w.banks, 1)
  fly(g, 90)
  assert.equal(ahead.max - ahead.hp, 82)
  assert.deepEqual([behind.hp, p.kills, q.kills, g.teamFinishes, p.springs], [0, 1, 1, 1, 1])
  assert.equal(g.wrecks.length, 0)
})

function machinery(g, kind, x) {
  const part = { kind, x, blade: x, h: 22, mode: 'on', heat: 1, slide: 0, phase: 0, timer: 0.4 }
  g.track.push(part)
  return part
}

test('a deliberate shot breaks a hazard once, then both pilots can cross it safely', () => {
  for (const kind of ['saw', 'arc', 'lift']) {
    const { g, p, q } = range(2)
    const part = machinery(g, kind, p.x)
    move(g, p, down)
    projectiles(g)
    assert.equal(part.mode, 'broken')
    assert.equal(g.shots.filter(s => s.source === 'blade').length, kind === 'saw' ? 1 : 0)
    for (const pilot of [p, q]) Object.assign(pilot, { x: part.x, y: deck - 10 })
    move(g, q, down)
    projectiles(g)
    tickTrack(g, g.players, dt, api)
    assert.equal(g.sounds.filter(([name]) => name === 'slam').length, 1)
    assert.ok(g.players.every(player => player.hp === player.max))
  }
})

test('a wreck launches a saw and a fuel blast discharges the nearest two arc targets', () => {
  const { g, p } = range()
  const saw = machinery(g, 'saw', 282)
  const arc = machinery(g, 'arc', 400)
  const can = addFoe(g, 'can', 342, 234)
  const targets = [400, 426, 468].map(x => addFoe(g, 'wasp', x, 146))
  damage(g, addFoe(g, 'hound', 243, 226), 100, p)
  p.kickBuf = 0.08
  move(g, p, { ...blank(), angle: 0 })
  fly(g, 5)
  assert.equal(saw.mode, 'broken')
  assert.ok(g.shots.some(b => b.source === 'blade' && b.p === p))
  fly(g, 12)
  assert.equal(can.hp, 0)
  assert.equal(arc.mode, 'broken')
  assert.deepEqual(targets.map(e => e.hp), [0, 0, targets[2].max])
})

test('automatic aim at a machine below and ordinary horizontal fire leave track hazards alone', () => {
  for (const auto of [true, false]) {
    const { g, p } = range()
    const part = machinery(g, 'saw', p.x)
    if (auto) {
      Object.assign(p, { y: 170, ground: false })
      addFoe(g, 'hound', p.x, 234)
    }
    move(g, p, { ...blank(), fire: true })
    if (auto) assert.ok(g.shots[0].vy > 0)
    fly(g, 8)
    assert.equal(part.mode, 'on')
    assert.equal(g.shots.some(b => b.source === 'blade'), false)
  }
})

test('a broken hammer hits the column overhead without touching distant enemies', () => {
  const { g, p } = range()
  machinery(g, 'lift', p.x)
  const near = addFoe(g, 'wasp', p.x + 25, 133)
  const far = addFoe(g, 'wasp', p.x - 82, 133)
  move(g, p, down)
  projectiles(g)
  assert.deepEqual([near.hp, far.hp], [0, far.max])
})

test('Continue accepts legacy and event saves, rejects unsafe queues and never loads a daily crew', t => {
  const key = 'rf2.express.1'
  const store = new Map([[key, JSON.stringify({ prof: { ...fresh(), xp: 285 } })]])
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => store.get(k) ?? null,
    setItem: (k, value) => store.set(k, value),
  } })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  })
  const g = start(396542, ['rivet', 'scatter'], fresh())
  g.profile = null
  delete g.rare
  for (const p of g.players) delete p.takeoff
  const moon = { x: 150, y: 180, owner: 1, skip: 7, at: 0.4 }
  const unstable = { id: 'unstable', t: 0.5, ready: [0, 0.6], moons: [moon] }
  for (const state of [
    {}, { rare: { id: 'hunter' }, heistDebt: 2 },
    { rare: { id: 'runaway', t: 0 } },
    { rare: { id: 'runaway', t: 2.8, wave: 1, x: 310, y: 106, speedTime: 6.1, broken: 2.7 } },
    { rare: { id: 'heist', t: 0, x: 520, y: 165, charge: 0 } },
    { rare: { id: 'market', t: 0, x: 585, y: 130, charge: 0 } },
    { rare: { id: 'trouble', t: 0, visits: ['queen', 'marshal'] } },
    { rare: unstable },
  ]) {
    store.set(key + '.run', JSON.stringify({ ...g, ...state }))
    const a = model()
    act(a, 'Enter', 0)
    assert.equal(a.screen, 'play')
    assert.deepEqual(a.g.rare, state.rare)
    assert.equal(a.g.heistDebt, state.heistDebt)
    tick(a, [down, blank()])
    assert.equal(a.g.players[0].takeoff, 1)
    assert.deepEqual(a.check.rare, state.rare)
  }
  for (const patch of [
    { daily: { seed: 1 } }, { heistDebt: -1 }, { heistDebt: 3 },
    { players: [{ ...g.players[0], takeoff: 'yes' }] },
    { rare: { id: 'missing' } }, { rare: { id: 'hunter' } },
    { rare: { id: 'heist', t: 0, charge: 0 } }, { rare: { id: 'runaway', t: '1' } },
    { rare: { id: 'runaway', t: 0.3, wave: 0 } },
    { rare: { id: 'trouble', t: 0 } }, { rare: { id: 'trouble', t: 0, visits: ['bogus'] } },
    { rare: { ...unstable, ready: null } }, { rare: { ...unstable, moons: null } },
    { rare: { ...unstable, moons: [{ ...moon, owner: 2 }] } },
  ]) {
    const broken = { ...g, ...patch }
    assert.equal(validCheckpoint(broken), false)
    store.set(key + '.run', JSON.stringify(broken))
    const a = model()
    assert.equal(a.check, null)
    assert.equal(a.prof.xp, 285)
  }
})
