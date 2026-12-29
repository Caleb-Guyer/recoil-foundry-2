import test from 'node:test'
import assert from 'node:assert/strict'
import { conductorCue, conductorField, drawConductor } from '../conductor.js'
import { cream, gold, mint, red } from '../ink.js'
import { kickReady, loopCue } from '../loop-boss.js'
import { drawLoopBoss, loopField } from '../loop-boss-art.js'
import { checkGpuTrace, checkTrace } from './frame-trace.mjs'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Final color in sprite-local space, including any overlapping strokes.
function sprite(draw) {
  const spans = []
  draw({
    save() {}, restore() {}, translate() {}, scale() {},
    fillRect(x, y, w, h) { spans.push({ x, y, w, h, ink: this.fillStyle }) },
  })
  return (u, v) => spans.findLast(({ x, y, w, h }) =>
    x <= u && u < x + w && y <= v && v < y + h)?.ink
}

test('The paddle crosses the pistol in amber before red and clears it again on green', () => {
  const paddle = (t, lit = false) =>
    sprite(c => drawConductor(c, { conductor: { t, lit } }, { x: 0, y: 0, face: -1 }, 0))
  for (const [t, lit, color] of [
    [0.52, false, mint], [0.6, false, gold], [0.8, true, red], [1.48, false, mint],
  ]) {
    const at = paddle(t, lit)
    assert.equal(at(-35, -1), color)
    assert.equal(at(-35, -12), color)
  }
  assert.notEqual(paddle(0.57)(-41, -7), gold)
  assert.equal(paddle(0.76)(-41, -7), gold)
})

test('The falling talons spread before reach, close on landing and never promise an early kick', () => {
  const p = { hp: 7, x: 190, y: 234, springs: 2, dashCD: 0 }
  for (const [y, wide, color] of [
    [80, false, gold], [148, true, gold], [190, true, mint], [219, false, mint],
  ]) {
    const claw = { type: 'claw', x: 220, y, from: 431, to: 220, start: 1, duration: 1.68, r: 27 }
    const loopBoss = { kind: 'kestrel', t: 1.5, locked: true, targets: [claw], hazards: [] }
    const at = sprite(c => loopField(c, { loopBoss, players: [p] }))
    assert.equal(at(218, y - 5), color)
    for (const side of [-1, 1]) {
      const tips = [11, 12, 13, 14, 15, 16].some(d => at(220 + side * d, y + 8) === cream)
      assert.equal(tips, wide)
      if (y === 219) assert.equal(at(220 + side * 23 + 1, 243), mint)
    }
  }
})

test('A diving Kestrel shows every kick corner inside the playfield at either rail', () => {
  for (const x of [29, 483]) {
    const p = { hp: 7, springs: 1, dashCD: 0, x, y: 234 }
    const q = { type: 'dive', x, y: 221, live: true, start: 1, duration: 1.06, r: 32 }
    const loopBoss = { kind: 'kestrel', t: 1.9, age: 2, locked: true, targets: [q] }
    const at = sprite(c => drawLoopBoss(c, { loopBoss, players: [p] }, { x, y: 221, hp: 1 }))
    for (const dx of [-35, 35]) for (const dy of [-35, 35])
      assert.equal(at((x < 256 ? 37 : 474) + dx + 1, 207 + dy + 1), mint)
  }
})

test('Only the low express lifts its rail, timed to the front of the train in either direction', () => {
  for (const dir of [-1, 1]) {
    const x = dir > 0 ? -40 : 552
    const train = { dir, x, y: 222, launch: 2, speed: 350 }
    const s = { tempo: 0.93, ink: [], trains: [train], tickets: [] }
    const rail = t => {
      s.t = t
      train.x = x + dir * train.speed * Math.max(0, t - train.launch)
      return sprite(c => conductorField(c, { conductor: s, players: [] }))
    }
    for (const t of [1.78, 2.38]) {
      const at = rail(t)
      const crest = x + dir * (37 + Math.round(train.speed * (t - train.launch + s.tempo * 0.65)))
      assert.equal(at(crest, 190), cream)
      assert.equal(at(crest + 17, 199), gold)
      train.y = 155
      assert.notEqual(rail(t)(crest, 190), cream)
      train.y = 222
    }
    train.done = true
    assert.equal(rail(3)(256, 199), undefined)
  }
})

test('The live shockwave stays in front of the king, with its lift one jump ahead', () => {
  const q = { from: 0, dir: 1, due: 2, v: 341, x: 101, live: true }
  const loopBoss = {
    kind: 'kiln', move: 'pour', age: 5, speed: 0.96, phase: 1,
    t: 2 + q.x / q.v, launch: 1, land: 1.4, cool: 1.9, targets: [], hazards: [q],
  }
  const draw = () => sprite(c => drawLoopBoss(c, { loopBoss }, { hp: 10, x: 101, y: 197 }))
  const at = draw()
  assert.equal(at(115, 221), cream)
  const crest = Math.round(q.x + 19 + q.v * loopBoss.speed * 0.65)
  assert.equal(at(crest, 198), cream)
  q.spent = true
  assert.equal(draw()(crest, 198), undefined)
})

test('A ready ticket keeps the train instruction up through both kick windows', () => {
  const pilot = { hp: 7, springs: 2, dashCD: 0, x: 230, y: 210 }
  const ticket = { live: true, x: 162, y: 210 }
  const conductor = {
    called: true, ready: 1, t: 2, ink: [], tickets: [ticket],
    trains: [{ dir: 1, x: -32, y: 222, hit: 0, launch: 2.4 }],
  }
  const g = { conductor, players: [pilot] }
  for (const x of [162, 174, 240, 300]) {
    ticket.x = x
    assert.equal(conductorCue(g, true), 'LOW TRACK   /   JUMP THE EXPRESS')
    assert.equal(conductorCue(g) === 'KICK NOW', Math.abs(x - pilot.x) < 62)
  }
})

test('A white-hot ingot never signals kick readiness. Each cooled target lights independently', () => {
  const players = [80, 400].map(x => ({ x, y: 228, hp: 7, springs: 2, dashCD: 0 }))
  const targets = players.map(p => ({ type: 'ingot', x: p.x, y: p.y }))
  const s = { kind: 'kiln', move: 'tide', locked: true, land: 2, cool: 3, t: 2, end: 5, targets, hazards: [] }
  const g = { loopBoss: s, players }
  assert.equal(loopCue(g, true), 'JUMP THE MOLTEN FLOOR')
  s.move = 'pour'
  assert.equal(loopCue(g, true), 'KICK OR STOMP MINT')
  assert.equal(kickReady(g, targets[0]), false)
  s.t = 3
  assert.equal(loopCue(g, true), 'KICK OR STOMP MINT')
  assert.equal(kickReady(g, targets[0]), true)
  s.hazards.push({ spent: false })
  targets[0].sent = 3
  s.answered = 1
  assert.equal(kickReady(g, targets[0]), false)
  for (const cd of [0, 0.2, 0]) {
    players[1].dashCD = cd
    assert.equal(kickReady(g, targets[1]), !cd)
    assert.equal(loopCue(g, true), 'JUMP THE WAVE / KICK THE INGOT')
  }
  targets[1].sent = 3.1
  assert.equal(loopCue(g, true), 'JUMP THE WAVE')
})

test('Overlapping hooks only light the one the next kick will actually return', () => {
  const p = { hp: 7, x: 240, y: 178, springs: 1, dashCD: 0 }
  const targets = [223, 239].map(x => ({ x, y: 178, type: 'claw', start: 1, duration: 2 }))
  const s = { locked: true, t: 0.85, targets }
  const g = { players: [p], loopBoss: s }
  const lights = () => targets.map(q => kickReady(g, q))
  assert.deepEqual(lights(), [false, true])
  p.kickHeld = true
  assert.deepEqual(lights(), [false, false])
  p.kickHeld = false
  targets[1].sent = 1
  assert.deepEqual(lights(), [true, false])
  s.t = 3
  assert.deepEqual(lights(), [false, false])
})

test('A fast Kestrel parry does not flash FIRE just before the ring appears', () => {
  const s = { kind: 'kestrel', turn: 1, difficulty: 2, answered: 1, move: 'feather',
    targets: [{ sent: 1.25 }], hazards: [] }
  const g = { loopBoss: s }
  assert.equal(loopCue(g, true), 'DODGE OR KICK THE FEATHERS BACK')
  s.armed = true
  s.hazards.push({ spent: false })
  assert.equal(loopCue(g, true), 'LEAVE THE RED RING')
  s.hazards[0].spent = true
  assert.equal(loopCue(g, true), 'FIRE')
})

test('The Conductor hands the call to the next car after the last exposed pilot clears the first', () => {
  for (const dir of [-1, 1]) {
    const fast = { id: 0, hp: 2, x: 256 - 40 * dir }
    const slow = { id: 1, hp: 2, x: 256 + 37 * dir }
    const low = { dir, x: 256, y: 222, hit: 0, launch: 2 }
    const high = { dir, x: 256 - 310 * dir, y: 155, hit: 0, launch: 3 }
    const conductor = {
      called: true,
      ready: 1,
      t: 3.1,
      trains: [low, high],
      tickets: [{ sent: 0.6 }, { done: true }],
      ink: [],
    }
    const g = { players: [fast, slow], conductor }
    const jump = 'LOW TRACK   /   JUMP THE EXPRESS',
      duck = 'HIGH TRACK   /   STAY LOW'
    assert.equal(conductorCue(g), jump)
    low.hit = 2
    assert.equal(conductorCue(g), duck)
    low.hit = 0
    slow.hp = 0
    assert.equal(conductorCue(g), duck)
    slow.hp = 1
    slow.x = 256 - 37 * dir
    assert.equal(conductorCue(g), jump)
    slow.x -= dir
    assert.equal(conductorCue(g), duck)
    high.done = true
    assert.equal(conductorCue(g), 'FIRE ON GREEN   /   STOP ON RED')
    conductor.tickets.push({ high: true })
    assert.equal(conductorCue(g), 'JUMP + KICK THE HIGH TICKETS')
  }
})
test('Deck-height barbs have a filled warning and an anchored rim until spent', () => {
  const pixels = []
  const c = {
    fillRect(x, y, w, h) {
      pixels.push({ x, y, w, h, col: this.fillStyle })
    },
  }
  const hazard = { x: 240, y: 231, r: 56, at: 0, due: 1 }
  const loopBoss = { kind: 'kestrel', targets: [], t: 0.4, hazards: [hazard] }
  for (const t of [0.05, 0.95]) {
    loopBoss.t = t
    loopField(c, { loopBoss })
    assert.ok(pixels.some((p) => p.y === 231 && p.w === 113 && p.col.length === 9))
    assert.ok(pixels.some((p) => p.col === '#ff234d' && p.y === 174))
    pixels.length = 0
  }
  hazard.spent = true
  loopField(c, { loopBoss })
  assert.equal(pixels.length, 0)
})
test('A missed presentation across the loop boundary stays in the full-campaign trace', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rf2-clocks-'))
  const path = join(dir, 'rollover.json')
  try {
    const traceEvents = [
      { name: 'campaign-start', ts: 1000 },
      { name: 'rf-stop-24', ts: 1100 },
      { name: 'rf-stop-25', ts: 145000 },
      { name: 'campaign-loop', ts: 150000 },
      { name: 'campaign-end', ts: 315000 },
      ...[9000, 25000, 41000, 255000, 272000, 289000].map((ts) => ({
        name: 'Display::FrameDisplayed',
        ts,
      })),
    ]
    writeFileSync(path, JSON.stringify({ traceEvents }))
    const r = checkTrace(path)
    assert.equal(r.main.maxMs, 16)
    assert.equal(r.loop.maxMs, 17)
    assert.equal(r.campaign.over100, 1)
    assert.equal(r.campaign.maxMs, 214)
    assert.equal(r.campaign.twoTicksOrMore, 1)
    assert.equal(r.campaign.stops[1].twoTicksOrMore, 1)
    assert.equal(r.loop.overTick, 0)
    assert.equal(r.campaign.frames, 6)
    assert.deepEqual(
      r.campaign.stops.map((s) => [s.stop, s.intervals, s.maxMs, s.over25, s.over50]),
      [
        [24, 2, 16, 0, 0],
        [25, 3, 214, 1, 1],
      ],
    )
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})

test('detailed traces match only overlapping calls and never add nested GPU times', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rf2-gpu-'))
  const path = join(dir, 'gpu.json')
  try {
    const events = [
      { name: 'campaign-start', ts: 1000 },
      { name: 'rf-stop-10', ts: 1001 },
      { name: 'Display::FrameDisplayed', ts: 20000 },
      { name: 'gc', ts: 10000, dur: 10000, cat: 'disabled-by-default-v8.gc' },
      { name: 'V8.GC_SCAVENGER', ts: 12000, dur: 12000, cat: 'v8' },
      { name: 'rf-gap-101200', ts: 133200 },
      { name: 'outer', ts: 26000, dur: 18000, tdur: 1200, cat: 'gpu' },
      { name: 'inner', ts: 27000, dur: 15000, tdur: 1000, cat: 'gpu' },
      { name: 'Display::FrameDisplayed', ts: 136664 },
      { name: 'rf-stop-11', ts: 149000 },
      { name: 'Display::FrameDisplayed', ts: 175000 },
      { name: 'campaign-end', ts: 200000 },
    ]
    writeFileSync(path, '{"traceEvents":[\n' + events.map((e) => JSON.stringify(e)).join(',\n') + '\n]}')
    const { campaign } = await checkGpuTrace(path)
    assert.equal(campaign.twoTicksOrMore, 2)
    const [long, other] = campaign.worstIntervals
    assert.equal(long.stop, 10)
    assert.equal(long.gapMs, 116.66)
    assert.equal(long.overlapping.page.overlapUs, 101200)
    assert.equal(long.overlapping.gpu.overlapUs, 18000)
    assert.equal(long.overlapping.gpu.threadCpuUs, 1200)
    assert.equal(long.overlapping.gc.overlapUs, 4000)
    assert.equal(other.stop, 11)
    assert.deepEqual(other.overlapping, {})
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})

test('compositor counts show uneven cadence even at an average of 60 FPS', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rf2-intervals-'))
  const path = join(dir, 'frames.json')
  try {
    let ts = 1000
    const traceEvents = [
      { name: 'campaign-start', ts },
      { name: 'rf-stop-1', ts },
      ...[0, 16667, 24999, 8334, 33334, 4166, 12500].map((gap) => ({
        name: 'Display::FrameDisplayed',
        ts: (ts += gap),
      })),
      { name: 'campaign-end', ts },
    ]
    writeFileSync(path, JSON.stringify({ traceEvents }))
    const { campaign } = checkTrace(path)
    assert.equal(campaign.fps, 60)
    for (const row of [campaign, campaign.stops[0]]) {
      assert.equal(row.overTick, 2)
      assert.equal(row.over25, 1)
      assert.equal(row.twoTicksOrMore, 1)
    }
  } finally {
    unlinkSync(path)
    rmdirSync(dir)
  }
})
