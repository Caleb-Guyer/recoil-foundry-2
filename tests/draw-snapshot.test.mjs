import test from 'node:test'
import assert from 'node:assert/strict'
import { serialize } from 'node:v8'
import { drawSnapshot, unpackShots } from '../draw-snapshot.js'

function rewind(offset) {
  const history = Array.from({ length: 90 }, (_, i) => ({
    x: offset + i / 60,
    y: 120.125,
    angle: Math.sin(i),
    fire: { dir: i * 0.1 },
  }))
  const pose = { ...history[41], gun: 'twin', hp: 4 }
  const ghost = { x: 13.25, y: 90.75, pose }
  return {
    id: 'cr_echo',
    frame: 42,
    history,
    pending: { shots: [1, 2] },
    ghosts: [
      { ...ghost, tape: history.slice() },
      { ...ghost, tape: history.slice().reverse() },
    ],
  }
}

function receive(snapshot, live) {
  const frame = structuredClone(snapshot(live))
  unpackShots(frame, [])
  return frame
}

test('Both Rewind slots keep the visible poses and discard only the simulation tapes', () => {
  const live = {
    players: [
      { id: 0, coreState: rewind(10) },
      { id: 1, coreState: { id: 'cr_turret', history: [4] }, secondState: rewind(20) },
    ],
    shots: [],
    journal: [{ id: 'discovery' }],
    rideStats: { pairs: { 'P1 Service > P2 Kick': 12 }, window: [1, 1.5] },
    rare: { id: 'unstable', moons: [{ owner: 1, x: 55, y: 120, at: 1 }] },
  }
  const before = structuredClone(live)
  const frame = receive(drawSnapshot(), live)
  assert.deepEqual(live, before)
  assert.deepEqual(frame.players[1].coreState, live.players[1].coreState)
  for (const [id, key] of [
    [0, 'coreState'],
    [1, 'secondState'],
  ]) {
    const source = live.players[id][key]
    const state = frame.players[id][key]
    assert.equal(state.frame, source.frame)
    assert.equal(state.history.length, 0)
    assert.equal(state.pending, null)
    assert.deepEqual(
      state.ghosts,
      source.ghosts.map(({ tape, ...ghost }) => ghost),
    )
    assert.equal(state.ghosts[0].pose, state.ghosts[1].pose)
  }
  assert.equal(frame.journal.length, 0)
  assert.equal(frame.rideStats, undefined)
  assert.deepEqual(frame.rare, live.rare)
  assert.ok(serialize(frame).length < serialize(live).length / 2)
})

test('Indirect owners use the compact crew, with a shared target at the gate', () => {
  const p = { id: 0, coreState: rewind(40) }
  const q = { id: 1, coreState: null }
  const unrelated = { id: 0, x: 105 }
  const foe = { x: 30.25, y: 71, litBy: p }
  const target = { x: 0, litBy: p }
  const live = {
    players: [p, q],
    foes: [foe, { litBy: q }],
    gates: [{ target: foe }, { target }, { target }],
    blasts: [{ p }, { p: q }, { p: unrelated }],
    wrecks: [{ p }],
    shots: [{ p, x: Math.PI, y: 0.25, vx: -4, vy: 8, r: 2, t: 1, wire: true, kind: 'saw' }],
  }
  // An indirect path into the original tape would fail the message transfer.
  p.coreState.history.push({ sentinel() {} })
  const frame = receive(drawSnapshot(), live)
  assert.equal(frame.foes[0], frame.gates[0].target)
  assert.equal(frame.gates[1].target, frame.gates[2].target)
  assert.equal(frame.foes[0].litBy, frame.players[0])
  assert.equal(frame.foes[1].litBy, frame.players[1])
  assert.equal(frame.gates[1].target.litBy, frame.players[0])
  assert.equal(frame.blasts[0].p, frame.players[0])
  assert.equal(frame.blasts[1].p, frame.players[1])
  assert.deepEqual(frame.blasts[2].p, unrelated)
  assert.equal(frame.wrecks[0].p, frame.players[0])
  assert.equal(frame.shots[0].p, frame.players[0])
  assert.equal(frame.shots[0].x, Math.PI)
  assert.equal(frame.shots[0].wire, true)
  assert.equal(live.gates[0].target, foe)
  assert.equal(foe.litBy, p)
  assert.equal(live.blasts[0].p, p)
  assert.equal(p.coreState.history.length, 91)
})

test('A later pose cannot change an earlier snapshot or another crew', () => {
  const snapshot = drawSnapshot()
  const p = { id: 0, coreState: rewind(12) }
  const live = { players: [p], shots: [] }
  const first = receive(snapshot, live)
  p.coreState.ghosts[0].x += 12
  const second = receive(snapshot, live)
  assert.equal(second.players[0].coreState.ghosts[0].x, first.players[0].coreState.ghosts[0].x + 12)
  const later = { id: 0, coreState: { id: 'cr_blade', pending: 4 } }
  assert.deepEqual(receive(snapshot, { players: [later], shots: [] }).players, [later])
})

test('Boss cues and attack tracks survive without resending the patrol and route histories', () => {
  const samples = Array.from({ length: 96 }, (_, i) => ({ x: i + 0.25, y: 0, count: i }))
  const pilot = { id: 0 }
  const boss = {
    uid: 9,
    litBy: pilot,
    read: { tracks: [{ samples }], cue: 'BANK SHOT', deck: 0.75 },
    attack: { tracks: [{ x: 42, t: 17 }] },
  }
  const alert = { uid: 9, boss: true, cue: 'BANK SHOT', until: 230 }
  const live = {
    players: [pilot],
    shots: [],
    foes: [boss],
    gates: [{ target: boss }],
    path: [{ job: 'relay', scene: 4 }],
    scout: { pilots: [{ samples }], turn: 210, alert },
  }
  const before = structuredClone(live)
  const frame = receive(drawSnapshot(), live)
  assert.deepEqual(live, before)
  assert.equal(frame.foes[0], frame.gates[0].target)
  assert.equal(frame.foes[0].litBy, frame.players[0])
  assert.deepEqual(frame.foes[0].read, { tracks: [], cue: 'BANK SHOT', deck: 0.75 })
  assert.deepEqual(frame.foes[0].attack, boss.attack)
  assert.deepEqual(frame.scout, { turn: 210, alert })
  assert.deepEqual(frame.path, [])
  assert.ok(serialize(frame).length < serialize(live).length / 2)
})

test('Shared gate-only targets drop AI samples with or without a Rewind owner', () => {
  for (const echo of [false, true]) {
    const pilot = { id: 0, coreState: echo ? rewind(0) : null }
    const target = { read: { cue: 'SWITCH', tracks: [{ sentinel() {} }] } }
    if (echo) target.litBy = pilot
    const frame = receive(drawSnapshot(), {
      players: [pilot],
      shots: [],
      foes: [],
      gates: [{ target }, { target }, { target: null }],
    })
    const [a, b, c] = frame.gates
    assert.equal(a.target, b.target)
    assert.equal(c.target, null)
    assert.deepEqual(a.target.read, { cue: 'SWITCH', tracks: [] })
    if (echo) {
      assert.equal(a.target.litBy, frame.players[0])
      assert.deepEqual(a.target.litBy.coreState.history, [])
    } else assert.equal('litBy' in a.target, false)
    assert.equal(target.read.tracks.length, 1)
  }
})
