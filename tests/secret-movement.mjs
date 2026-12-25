// The original deck-start search and the solo approach search use no
// dash, recoil, upgrades, teammate projectile removal or immunity.
import assert from 'node:assert/strict'
import { remember } from '../guardian-habits.js'
import { stepGuardian } from '../guardians.js'
import { resolveBullet } from '../pressure.js'
import { start, stage } from '../run.js'
import { move, api } from '../sim.js'
import { openBeat, warnBeat, strikeBeat, beats } from '../guardian-steps.js'
import { fresh, blank } from '../catalog.js'
import { sidingOffer } from '../sidings.js'
const { abs, min, max, round, sign, hypot } = Math
const goal = 0
function arena(id, duo) {
  const g = start(551, duo ? ['rivet', 'rivet'] : ['rivet'], fresh(), false, false, {})
  g.sidingPass = id
  g.level = 1
  g.mode = 'draft'
  g.choices = [{ job: 'locks' }]
  stage(g, sidingOffer(g))
  g.foes = []
  return g
}
function trace(g, id, h, i) {
  g.enemy = []
  g.guardian = h
  const e = { guardian: id, x: 256, y: 64 }
  if (i != null) openBeat(g, e, h, g.players, api, i)
  const rows = []
  function frame(live, final = false) {
    for (const b of g.enemy) {
      b.x += b.vx * api.dt
      b.y += b.vy * api.dt
    }
    rows.push({
      live,
      shots: final ? [] : g.enemy.map((b) => ({ ...b })),
      x: h.phrase.slots.map((s) => s.x),
    })
    g.enemy = g.enemy.filter((b) => b.y < 248)
  }
  do {
    h.age += api.dt
    warnBeat(g, h, api)
    frame(false)
  } while (h.age < h.delay)
  const start = rows.length
  h.age = 0
  h.live = true
  do {
    h.age += api.dt
    h.progress = min(1, h.age / h.duration)
    strikeBeat(g, h, [], api)
    frame(true, h.progress === 1)
  } while (h.progress < 1)
  return { start, rows, h }
}
function scan(g, { start, rows, h }, slot, step = 2, lead = 22) {
  const s = h.phrase.slots[slot],
    dir = sign(s.slide) || 1
  const high = s.bottom === 185
  const turns = s.returning
    ? Array.from({ length: 17 }, (_, i) => round(h.duration * 30) + i - 13)
    : [100]
  const jumps = high
    ? Array.from({ length: 21 }, (_, i) => -13 - i)
    : s.slope
      ? step === 1
        ? [100, ...Array.from({ length: 52 }, (_, i) => i - 36)]
        : [100, -20, -14, -27, -8, -3, 2, 7, 12, -34]
      : [100]
  const offsets = []
  for (let offset = -(lead * 3 + 40); offset <= 70 - lead * 2; offset += step) offsets.push(offset)
  offsets.sort((a, b) => abs(a + lead * 3 - 29) - abs(b + lead * 3 - 29))
  const u = { ...blank(), hold: true, angle: 0 }
  const p = { ...g.players[s.pilot] }
  g.enemy = []
  for (const jump of jumps)
    for (const offset of offsets) {
      const x0 = s.start + s.slope * 74 + offset * dir
      if (x0 < 8 || x0 > 504) continue
      for (const turn of turns) {
        Object.assign(p, g.players[s.pilot], { x: x0, y: 234, vx: 0, vy: 0, ground: true })
        g.sounds.length = g.fx.length = 0
        let safe = 1e5,
          wall = 1e5,
          j = -36
        for (; j < rows.length - start; j++) {
          const frame = rows[start + j]
          if (j === jump) p.jumpBuf = 0.12
          u.move = !s.slide || j < -lead ? 0 : dir * (j >= turn ? -1 : 1)
          move(g, p, u)
          if (frame.live) {
            wall = min(
              wall,
              s.half - abs(frame.x[slot] + s.slope * (p.y - 160) - p.x),
              p.y - s.top,
              s.bottom - p.y,
            )
            if (wall < goal) break
          }
          for (const b of frame.shots) safe = min(safe, hypot(p.x - b.x, p.y - b.y) - b.r - 7)
          if (safe < goal) break
        }
        if (wall >= goal && safe >= goal)
          return { passed: 1, margin: min(wall, safe), best: { jump, offset, turn, lead } }
        if (j < turn) break
      }
    }
  return { passed: 0, margin: -1 }
}
// From a favorable position, find one path per pilot with a run, one
// optional held jump, and one optional change of direction. This checks
// the sweeps themselves, not the prior approach from an arbitrary position.
const stats = {}
for (const duo of [true, false])
  for (const id of ['bells', 'mint', 'loom']) {
    const g = arena(id, duo)
    for (const late of [false, true])
      for (const wave of late ? [0, 1, 2, 3, 4] : [0, 1, 2, 3])
        for (let seed = 1; seed <= 8; seed++) {
          const h = { duo, late, round: wave, encore: wave === 4, beatSeed: seed * 137999 }
          for (let i = 0; i < beats(h); i++) {
            for (const p of g.players) p.x = duo ? (p.id ? 338 : 174) : 256
            const t = trace(g, id, h, i)
            for (const [j, s] of h.phrase.slots.entries()) {
              const type = [
                duo ? '2P' : '1P',
                id,
                s.bottom < 244
                  ? 'high'
                  : s.top > 30
                    ? 'low'
                    : s.slope * sign(s.slide) < 0
                      ? 'tilt-'
                      : s.slope
                        ? 'tilt+'
                        : 'deck',
                s.returning ? 'back' : 'one',
              ].join('/')
              const v = (stats[type] ??= { n: 0, win: 0, margin: 0, fails: [] })
              let result
              const leads = [22, 10, 36, 6, 17, 14, 9, 12, 20, 25, 30, 34, 4, 7]
              for (const [index, lead] of leads.entries()) {
                result = scan(g, t, j, index < 4 ? 2 : 1, lead)
                if (result.passed) break
              }
              v.n++
              v.win += +(result.passed > 0)
              v.margin += max(0, result.margin)
              if (!result.passed)
                v.fails.push({
                  late,
                  wave,
                  seed,
                  i,
                  j,
                  start: s.start,
                  slide: s.slide,
                  bolt: round(abs(s.boltX - s.start)),
                })
            }
          }
        }
    for (const [k, v] of Object.entries(stats))
      if (k.includes(id) && k.startsWith(duo ? '2P' : '1P'))
        console.log(k, v.win + '/' + v.n, round(v.margin / max(v.win, 1)), v.fails.slice(0, 2))
  }
const n = Object.values(stats).reduce((sum, s) => sum + s.n, 0),
  passed = Object.values(stats).reduce((sum, s) => sum + s.win, 0)
console.log(passed, 'viable starts out of', n)
if (passed !== n) process.exitCode = 1

// A second pass starts from the actual position and velocity that prompted
// each solo warning. It verifies feasibility. A bounded search can
// miss a real solution, so a failure here warrants inspecting the replay.
function path(g, { rows, start, h }, batch, width) {
  const s = h.phrase.slots[0]
  const u = { ...blank(), hold: true, angle: 0 }
  const center = (row, p) => row.x[0] + s.slope * (p.y - 160)
  let nodes = [{ p: { ...g.players[0], inv: 0 }, keys: [], jumped: false, room: 50 }]

  // Wait ten ticks before the first input. Hold each subsequent input for
  // several ticks. Try a single jump and allow a drop from a high platform.
  for (let t = 0; t < rows.length; t += t ? batch : 10) {
    const end = min(rows.length, t + (t ? batch : 10))
    g.fx.length = g.sounds.length = 0
    const choices = new Map()
    function tryCommand(node, jump, axis) {
      const p = { ...node.p }
      let room = node.room
      u.move = axis
      u.drop = !!t && !jump && !!p.stand && (s.top > p.y || (s.bottom < 244 && t < start - 34))
      if (jump) p.jumpBuf = 0.12
      for (let i = t; i < end; i++) {
        move(g, p, u)
        const row = rows[i]
        if (row.live)
          room = min(room, s.half - abs(center(row, p) - p.x), p.y - s.top, s.bottom - p.y)
        for (const b of row.shots) room = min(room, hypot(p.x - b.x, p.y - b.y) - b.r - 7)
        if (room < 0) return
      }
      // Group nearby positions and velocities to keep the search small.
      // Collision checks above always use the full simulation coordinates.
      const key = [round(p.x / 5), round(p.vx / 50), round(p.y / 20), round(p.vy / 100)].join('/')
      const lead = p.ground ? 6 : 9
      const target = center(rows[min(end + lead - 1, rows.length - 1)], p)
      const low = max(0, p.y - s.bottom) * min(1, max(0, (end - start + 24) / 24))
      const score = room * 0.5 - abs(p.x + (p.vx * lead) / 60 - target) - low
      if (choices.has(key) && choices.get(key).score >= score) return
      choices.set(key, {
        p,
        score,
        room,
        jumped: node.jumped || jump,
        keys: [...node.keys, { t, axis, jump, drop: u.drop }],
      })
    }
    for (const node of nodes) {
      const mayJump =
        !node.jumped &&
        node.p.ground &&
        t >= start - 34 &&
        t <= start + 10 &&
        (s.bottom < 244 || s.slope)
      for (const axis of t ? [-1, 0, 1] : [0]) {
        tryCommand(node, false, axis)
        if (mayJump) tryCommand(node, true, axis)
      }
    }
    nodes = Array.from(choices.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, width)
    if (!nodes.length) return
  }
  return nodes[0]
}

function moveHistory(g, h, habit) {
  const p = g.players[0]
  const run = habit === 'cross'
  const u = { ...blank(), move: run ? 1 : 0, hold: true, angle: 0 }
  p.x = habit === 'left' ? 45 : habit === 'right' ? 467 : run ? 74 : 256
  if (habit === 'air') {
    const perch = g.tiles[1]
    Object.assign(p, { x: perch.x + perch.w / 2, y: perch.y - 10, stand: perch })
  }
  p.inv = 0
  for (let j = 1; j <= 108; j++) {
    if (habit === 'air' && j === 35) p.jumpBuf = 0.12
    move(g, p, u)
    if (j % 6 === 0) remember(h, p)
  }
}
// Repeat the selected input on the live guardian. A bad prior response
// carries real knockback into the next warning. Survival is never decided
// by the prediction alone.
function replay(g, e, commands) {
  const h = g.guardian,
    current = h.phrase
  const [p] = g.players
  const hp = p.hp
  const u = { ...blank(), hold: true, angle: 0 }
  p.inv = 0
  for (let tick = 0; tick < 300; tick++) {
    const change = commands.find((c) => c.t === tick)
    if (change) {
      u.move = change.axis
      u.drop = change.drop
      if (change.jump) p.jumpBuf = 0.12
    }
    move(g, p, u)
    stepGuardian(g, e, [p], api)
    for (const b of g.enemy) {
      b.x += b.vx * api.dt
      b.y += b.vy * api.dt
      resolveBullet(g, b, [p], api)
    }
    g.enemy = g.enemy.filter((b) => !b.remove && b.y < 248)
    if (h.phrase !== current) return hp === p.hp
  }
  throw Error('No next warning')
}

function challenge(g, e, stay = false) {
  const h = g.guardian
  if (stay) return !replay(g, e, [])
  const t = trace(g, e.guardian, structuredClone(h))
  g.guardian = h
  g.enemy = []
  for (const [batch, width] of [
    [6, 10],
    [4, 26],
    [5, 150],
    [4, 180],
    [6, 180],
    [3, 180],
  ]) {
    const result = path(g, t, batch, width)
    if (result) return replay(g, e, result.keys)
  }
  return false
}

const histories = ['left', 'right', 'deck', 'air', 'cross', 'dodge', 'miss']
const reads = {}
let trials = 0,
  solved = 0
for (const id of ['loom', 'mint', 'bells'])
  for (const late of [false, true])
    for (let seed = 1; seed <= 24; seed++)
      for (const habit of histories) {
        const g = arena(id, false)
        const h = (g.guardian = { duo: false, round: 3, late, sample: 0, beatSeed: seed * 137999 })
        const e = { guardian: id, x: 256, y: 64, hp: 500 }
        moveHistory(g, h, habit)
        const [p] = g.players
        openBeat(g, e, h, [p], api)
        if (habit === 'dodge' || habit === 'miss') {
          assert.ok(challenge(g, e, habit === 'miss'), 'Missing starting dodge')
        }
        const why = h.phrase.read?.reason || 'ordinary'
        if (h.phrase.read?.intercept) reads.intercept = (reads.intercept || 0) + 1
        if (h.phrase.rest) reads.hold = (reads.hold || 0) + 1
        reads[why] = (reads[why] || 0) + 1
        trials++
        if (challenge(g, e)) solved++
        else
          console.log(
            'miss',
            id,
            late,
            seed,
            habit,
            why,
            'from',
            round(p.x),
            round(p.y),
            round(p.vx),
            round(p.vy),
            'delay',
            h.delay,
            h.phrase.slots[0].slope,
            h.phrase.slots[0].slide,
            h.phrase.slots[0].bottom,
          )
      }
console.log(solved, 'fixed starts cleared out of', trials, reads)
for (const read of ['air', 'floor', 'wall', 'intercept', 'hold'])
  assert.ok(reads[read], 'Missing response: ' + read)
assert.equal(solved, trials, 'No safe movement found for one or more fixed starts')
