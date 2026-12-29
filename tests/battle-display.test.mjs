import test from 'node:test'
import assert from 'node:assert/strict'
import { drawSnapshot, unpackShots } from '../draw-snapshot.js'
import { stepsDue } from '../display.js'
import { battleDisplay } from '../battle-display.js'
import { markerState } from '../pilot-hud.js'
import { storeScene } from '../world.js'

function harness(onPaint, repaint) {
  const sent = [],
    drawn = [],
    closed = [],
    created = []
  let worker,
    terminated = 0
  class Worker {
    constructor() {
      worker = this
    }
    postMessage(msg, transfers) {
      sent.push(transfers ? { ...msg, transfers } : structuredClone(msg))
    }
    terminate() {
      terminated++
    }
    ready() {
      this.onmessage({ data: { ready: true } })
    }
    send(index, markers) {
      const { epoch } = sent[index]
      const bitmap = { index, close: () => closed.push(index) }
      this.onmessage({ data: { epoch, bitmap, markers } })
    }
  }
  const host = {
    Worker,
    location: { protocol: 'https:' },
    OffscreenCanvas: class {
      transferToImageBitmap() {}
    },
    createImageBitmap: async (image) => {
      if (image.expired) throw Error('closed')
      const copy = {
        origin: image.id,
        close() {
          this.closed = true
        },
      }
      created.push(copy)
      return copy
    },
  }
  const c = {
    drawImage(bitmap, x, y) {
      drawn.push([bitmap.index, x, y])
    },
  }
  const g = {
    level: 1,
    clock: 1,
    cam: 0,
    lift: 0,
    shots: [],
    enemy: [],
    fx: [],
    players: [{ hp: 1 }, { hp: 1 }],
  }
  const a = {
    screen: 'play',
    g,
    opts: { calm: false, contrast: false },
    mouse: { active: true, x: 5, y: 20 },
    pilotPads: [false, true],
    bounds: [{ x: 1 }],
  }
  const display = battleDisplay(c, a, host, onPaint, repaint)
  return { display, a, g, worker, sent, drawn, closed, created, stopped: () => terminated, c, host }
}
test('Combat rendering stays synchronous before readiness and on unsupported platforms', () => {
  const { display, a, c, host } = harness()
  assert.equal(display.draw(), false)
  assert.equal(a.bounds.length, 1)
  assert.equal(battleDisplay(c, a, {}), undefined)
  assert.equal(
    battleDisplay(c, a, {
      ...host,
      Worker: class {
        constructor() {
          throw Error('blocked')
        }
      },
    }),
    undefined,
  )
})
test('A queued frame captures the reticle and pilots. Only a completed draw counts.', () => {
  const { display, a, g, worker, sent, drawn, closed } = harness()
  let completed = 0
  worker.ready()
  assert.equal(
    display.draw(() => completed++),
    true,
  )
  a.mouse.x = 90
  g.players[1].hp = 0
  assert.deepEqual(a.bounds, [])
  assert.equal(completed, 0)
  assert.equal(sent[0].mouse.x, 5)
  assert.equal(sent[0].g.players[1].hp, 1)
  assert.deepEqual(sent[0].pilotPads, [false, true])
  worker.send(0)
  assert.deepEqual(drawn, [[0, 0, 0]])
  assert.deepEqual(closed, [0])
  assert.equal(completed, 1)
})
test('fast displays pace early bitmaps without deferring pointer input or late frames', () => {
  for (const hz of [60, 120, 144, 240, 360]) {
    const { display, a, worker, drawn, closed } = harness()
    worker.ready()
    a.mouse.active = false
    const period = 1000 / hz
    for (let i = 0; i <= 8; i++) display.refresh(period * i)
    display.draw()
    worker.send(0)
    display.refresh(period * 9)
    assert.equal(drawn.length, hz >= 240 ? 0 : 1)
    for (let i = 10; i <= 12; i++) display.refresh(period * i)
    assert.equal(drawn.length, 1)
    display.draw()
    for (let i = 13; i <= 16; i++) display.refresh(period * i)
    worker.send(1)
    assert.equal(drawn.length, 2)
    a.mouse.active = true
    display.draw()
    worker.send(2)
    assert.equal(drawn.length, 3)
    assert.deepEqual(closed, [0, 1, 2])
  }
})
test('one missed 240 Hz callback keeps the beat, switching refresh rates releases it', () => {
  const { display, a, worker, drawn } = harness()
  worker.ready()
  a.mouse.active = false
  for (let i = 0; i <= 8; i++) display.refresh(4 * i)
  display.refresh(40)
  display.refresh(40)
  display.refresh(36)
  display.draw()
  worker.send(0)
  assert.equal(drawn.length, 0)
  display.refresh(48)
  assert.equal(drawn.length, 1)
  display.draw()
  worker.send(1)
  assert.equal(drawn.length, 2)
  for (let i = 1; i <= 8; i++) display.refresh(48 + 4 * i)
  display.refresh(96.7)
  display.draw()
  worker.send(2)
  assert.equal(drawn.length, 3)
})

test('only a ready combat worker on a fast clock requests proactive recovery', () => {
  const { display, a, worker } = harness()
  for (let i = 0; i <= 8; i++) assert.equal(display.refresh(i * 4), false)
  worker.ready()
  assert.equal(display.refresh(36), true)
  a.screen = 'pause'
  assert.equal(display.refresh(40), false)
  a.screen = 'play'
  assert.equal(display.refresh(44), true)
  assert.equal(display.refresh(60.7), false)
  for (let i = 0; i <= 8; i++) display.refresh(65 + i * 4)
  worker.onerror()
  assert.equal(display.refresh(101), false)
})

test('a paced bitmap never crosses a reset, worker error or pause', () => {
  for (const event of ['reset', 'error', 'pause']) {
    const { display, a, worker, drawn, closed } = harness()
    worker.ready()
    a.mouse.active = false
    for (let i = 0; i <= 8; i++) display.refresh(4 * i)
    display.draw()
    worker.send(0)
    assert.deepEqual(closed, [])
    if (event === 'reset') display.reset()
    if (event === 'error') worker.onerror()
    if (event === 'pause') a.screen = 'pause'
    display.refresh(40)
    assert.deepEqual(closed, [0])
    assert.deepEqual(drawn, [])
  }
})
test('The departure overlay follows the visible frame and skips stale worker replies', () => {
  const order = []
  const { display, worker, drawn } = harness(() => order.push(['overlay', drawn.length]))
  worker.ready()
  display.draw(() => order.push(['complete', drawn.length]))
  worker.send(0)
  display.draw()
  display.reset()
  worker.send(1)
  assert.deepEqual(order, [
    ['overlay', 1],
    ['complete', 1],
  ])
})
test('A delayed entrance bitmap cannot cover a skipped opening or the first attack', () => {
  const { display, a, worker, drawn, closed } = harness()
  worker.ready()
  a.arrival = { id: 'ghost', age: 22, frames: 112 }
  display.draw()
  a.arrival = null
  display.draw()
  worker.send(0)
  worker.send(1)
  assert.deepEqual(drawn, [[1, 0, 0]])
  assert.deepEqual(closed, [0, 1])
})
test('Discard a late picture on pause, new run or scene transition', () => {
  const { display, a, worker, drawn, closed } = harness()
  worker.ready()
  let delivered = 0
  display.draw(() => delivered++)
  a.screen = 'pause'
  worker.send(0)
  a.screen = 'play'
  display.draw(() => delivered++)
  display.reset()
  worker.send(1)
  display.draw(() => delivered++)
  a.g.level++
  worker.send(2)
  display.draw(() => delivered++)
  a.g = structuredClone(a.g)
  worker.send(3)
  assert.equal(delivered, 0)
  assert.deepEqual(drawn, [])
  assert.deepEqual(closed, [0, 1, 2, 3])
})
test('A late reply drains only the latest pose, with at most two snapshots in flight', () => {
  const { display, worker, sent, g, drawn } = harness()
  worker.ready()
  const completions = []
  for (let n = 0; n < 4; n++) {
    g.cam = n
    assert.equal(
      display.draw(() => completions.push(n)),
      true,
    )
  }
  assert.equal(sent.length, 2)
  worker.send(0)
  assert.deepEqual(completions, [0])
  assert.equal(sent.length, 3)
  assert.equal(sent[2].g.cam, 3)
  worker.send(1)
  worker.send(2)
  assert.deepEqual(completions, [0, 1, 3])
  assert.equal(drawn.length, 3)
})
test('No deferred combat pose crosses a menu or a change of level', () => {
  for (const mode of ['reset', 'pause', 'level']) {
    const { display, worker, sent, a, g, drawn } = harness()
    worker.ready()
    display.draw()
    display.draw()
    display.draw()
    if (mode === 'pause') a.screen = 'pause'
    if (mode === 'level') g.level++
    if (mode === 'reset') display.reset()
    worker.send(0)
    worker.send(1)
    assert.equal(drawn.length, 0)
    assert.equal(sent.length, 2)
  }
})
test('a delayed worker cannot keep the last picture up for three ticks or rewind a rescue', () => {
  for (const delay of [36.4, 49.1, 51.6]) {
    const shown = [], painted = [], layers = [{ id: delay }]
    const { display, worker, a, g, drawn, closed, sent } = harness(
      () => painted.push(a.t),
      (ctx, state, sky) => {
        assert.equal(state, a)
        assert.equal(sky, layers)
        const history = markerState(g.players)
        assert.equal(history.left, 1)
        assert.equal(history.layout.seq, a.t - 1)
        history.layout.seq++
      },
    )
    g.scene = 'rescue-' + delay
    storeScene(g.scene, layers)
    worker.ready()
    a.t = 0
    const warm = 8
    for (let i = 0; i < warm; i++) {
      display.refresh(i * 16)
      display.draw()
      worker.send(i, { left: 1, layout: { seq: 0 } })
    }
    painted.length = drawn.length = closed.length = 0
    a.mouse.active = false
    const beat = 1000 / 240
    let next = warm
    for (let i = 1; i <= 18; i++) {
      display.refresh((warm - 1) * 16 + i * beat)
      if (i % 4 === 0) {
        const tick = ++a.t
        display.draw((misses, rescued) => shown.push([tick, !!rescued]))
      }
      if (i === 5) assert.deepEqual(shown, [])
      if (i === 6) assert.deepEqual(shown, [[1, true]])
      if ((i - 4) * beat < delay) continue
      if (next === warm) {
        worker.send(next++)
        worker.send(next++)
        assert.deepEqual(drawn, [])
        assert.equal(sent[next].markers.layout.seq, delay > 40 ? 3 : 2)
      }
      if (next < sent.length) worker.send(next++)
    }
    assert.deepEqual(painted, [1, 2, 3, 4])
    assert.deepEqual(shown.map(([t]) => t), [1, 2, 3, 4])
    assert.deepEqual(closed, sent.slice(warm).map((_, i) => warm + i))
  }
})

test('a new fight allows a cold worker draw to finish, while a full missed tick still recovers', () => {
  let count = 0
  const { display, worker, g, drawn, closed } = harness(null, () => count++)
  g.scene = 'cold-start'
  storeScene(g.scene, [{}])
  worker.ready()
  display.refresh(100)
  display.draw()
  display.refresh(108.3)
  display.refresh(112.5)
  assert.equal(count, 0)
  worker.send(0)
  display.refresh(116.7)
  display.draw()
  display.refresh(133.3)
  assert.equal(count, 1)
  worker.send(1)
  assert.deepEqual(drawn, [[0, 0, 0]])
  assert.deepEqual(closed, [0, 1])
})

test('a deadline never repaints stale poses, missing scenery or a finished worker frame', () => {
  storeScene('warm', [{}])
  for (const change of ['level', 'screen', 'restart', 'pose', 'clock', 'arrival', 'cold', 'ready', 'reset']) {
    const { display, worker, a, g, drawn, closed } = harness(null, () => assert.fail(change))
    worker.ready()
    a.mouse.active = false
    g.scene = change === 'cold' ? 'uncached' : 'warm'
    for (let i = 0; i <= 8; i++) display.refresh(4 * i)
    display.draw()
    if (change === 'level') g.level++
    if (change === 'screen') a.screen = 'pause'
    if (change === 'restart') a.g = structuredClone(g)
    if (change === 'pose') a.t = 22
    if (change === 'clock') g.clock++
    if (change === 'arrival') a.arrival = {}
    if (change === 'ready') worker.send(0)
    if (change === 'reset') display.reset()
    display.refresh(48)
    assert.equal(drawn.length, change === 'ready' ? 1 : 0)
    if (change !== 'ready') worker.send(0)
    assert.deepEqual(closed, [0])
  }
})

test('late game tasks and fresh aim never trigger a premature rescue', () => {
  storeScene('late', [{}])
  let now = 116
  const { display, worker, g, drawn, host } = harness(null, () => assert.fail('premature rescue'))
  host.performance = { now: () => now }
  worker.ready()
  g.scene = 'late'
  display.refresh(100)
  display.draw()
  now = 117
  display.refresh(116.7)
  worker.send(0)
  display.draw()
  now = 130
  display.draw()
  now = 133
  display.refresh(133)
  worker.send(1)
  worker.send(2)
  assert.deepEqual(drawn, [[0, 0, 0], [1, 0, 0], [2, 0, 0]])
})

test('Slow rendering is bounded to two pending frames. Old frames cannot overwrite the fallback.', () => {
  const { display, worker, sent, drawn, closed, host } = harness()
  let time = 0
  host.performance = { now: () => time }
  worker.ready()
  assert.equal(display.draw(), true)
  assert.equal(display.draw(), true)
  assert.equal(display.draw(), true)
  time += 34
  assert.equal(display.draw(), false)
  time += 10
  assert.equal(display.draw(), false)
  assert.equal(sent.length, 2)
  worker.send(0)
  assert.equal(display.draw(), true)
  worker.send(1)
  worker.send(2)
  assert.deepEqual(drawn, [[2, 0, 0]])
  assert.deepEqual(closed, [0, 1, 2])
})
test('A worker error or unserializable effect selects direct drawing', () => {
  for (const way of ['post', 'thread', 'bitmap']) {
    const { display, worker, stopped, g, c, closed } = harness()
    worker.ready()
    if (way === 'post') g.extra = () => {}
    else if (way === 'thread') worker.onerror()
    else {
      c.drawImage = () => {
        throw Error('lost context')
      }
      display.draw()
      worker.send(0)
      assert.deepEqual(closed, [0])
    }
    assert.equal(display.draw(), false)
    assert.equal(display.draw(), false)
    assert.equal(stopped(), 1)
  }
})
test('Cloned layer transfers preserve the original owner and clean up interrupted transfers', async () => {
  const { display, sent, created } = harness()
  const layer = { id: 3 }
  await display.share(1, [layer, null])
  assert.deepEqual(sent[0].layers, [created[0], null])
  assert.deepEqual(sent[0].transfers, [created[0]])
  await display.share(2, [layer, { expired: true }])
  assert.equal(created[1].closed, true)
  assert.equal(sent.length, 1)
  assert.deepEqual(layer, { id: 3 })
})
test('The same crew keeps tag identity. Density fades even across independent worker snapshots.', () => {
  const { display, worker, sent, g } = harness()
  worker.ready()
  g.shots = Array.from({ length: 150 }, () => ({ x: 20, y: 20 }))
  display.draw()
  worker.send(0)
  g.clock += 1 / 60
  g.shots = []
  display.draw()
  worker.send(1)
  assert.equal(sent[0].team, sent[1].team)
  assert.equal(sent[0].load, 1)
  assert.ok(sent[1].load > 0 && sent[1].load < 1)
  g.players = structuredClone(g.players)
  display.draw()
  assert.notEqual(sent[1].team, sent[2].team)
})

test('Compact shots retain coordinates, owners and visible options without retaining collisions', () => {
  const snapshot = drawSnapshot(),
    pool = []
  const players = [
    { id: 0, x: 45 },
    { id: 1, x: 78 },
  ]
  const shots = Array.from({ length: 234 }, (_, i) => ({
    p: players[i % 2],
    x: i + 0.49999999999999,
    y: 100 + Math.sin(i),
    vx: -35.4,
    vy: -98.34,
    r: 1.55,
    t: i / 60,
    kind: ['gem', 'rail', 'saw', 'moth', 'maul'][i % 5],
    tint: i % 2 ? '#00aa83' : undefined,
    main: !!(i & 1),
    extra: !!(i & 2),
    side: !!(i & 4),
    wire: !!(i & 8),
    hits: [i, players[0]],
  }))
  const live = { players, shots, delays: [{ t: 2, p: players[0] }] }
  const g = structuredClone(snapshot(live))
  assert.ok(g.shots.numbers instanceof Float64Array)
  assert.equal(live.shots, shots)
  assert.equal(live.delays.length, 1)
  unpackShots(g, pool)
  assert.equal(g.shots.length, 234)
  for (const [i, s] of g.shots.entries()) {
    const { hits, ...expected } = shots[i]
    assert.equal(s.p, g.players[i % 2])
    assert.deepEqual(s, expected)
  }
  const smaller = structuredClone(snapshot({ players, shots: [shots[2]] }))
  unpackShots(smaller, pool)
  assert.equal(smaller.shots.length, 1)
  assert.equal(smaller.shots[0].kind, 'saw')
  assert.equal(pool[1].p, null)
  const other = { players, shots: [{ ...shots[0], p: { id: 1 } }] }
  assert.equal(snapshot(other), other)
})
test('Rounded 60 Hz timestamps do not alternate empty frames with double steps', () => {
  let lag = 0,
    baseline = 0,
    missed = 0
  for (let i = 0; i < 1800; i++) {
    const dt = [0.0166, 0.0167, 0.0167][i % 3]
    baseline += dt
    const before = Math.floor((baseline + 1e-8) * 60)
    if (!before) missed++
    baseline -= before / 60
    lag += dt
    const count = stepsDue(lag, dt, 1)
    assert.equal(count, 1)
    lag -= count / 60
  }
  assert.ok(missed > 100)
  assert.ok(Math.abs(lag) < 1e-8)
})
test('Keep bounded residuals and wall-clock speed across 59.94, 60, 75, 120 and 144 Hz', () => {
  for (const hz of [59.94, 60, 60.01, 75, 120, 144]) {
    let lag = 0.001,
      n = 0,
      last = 0
    for (let i = 1; i <= 36000; i++) {
      const now = Math.round((i * 10000) / hz) / 10000
      const dt = now - last
      last = now
      lag += dt
      const count = stepsDue(lag, dt, 1)
      lag -= count / 60
      n += count
      assert.ok(lag >= -0.000501 && lag <= 1 / 60 + 0.000501)
    }
    assert.ok(Math.abs(n - last * 60) < 1.1)
  }
  assert.equal(stepsDue(0.03345, 0.03345, 1), 2)
  assert.equal(stepsDue(0.0505, 0.05, 1), 3)
  assert.equal(stepsDue(0.01649, 0.01649, 0.7), 0)
  assert.equal(stepsDue(0.01648, 0.0042, 1), 0)
})

test('A worker missing a region already cached on the page receives a fresh copy', async () => {
  const { display, worker, sent, created } = harness()
  worker.ready()
  storeScene(0, [{ id: 5 }, null, { id: 8 }])
  await display.share(0)
  assert.deepEqual(sent[0], { touch: 0 })
  worker.onmessage({ data: { need: 0 } })
  await new Promise((done) => setImmediate(done))
  assert.equal(sent[1].scene, 0)
  assert.deepEqual(sent[1].layers, [created[0], null, created[1]])
  assert.deepEqual(sent[1].transfers, created)
})
