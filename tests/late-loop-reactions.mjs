// node tests/late-loop-reactions.mjs
// Play into an attack with the filming pilots, then release the controls.
// Only the rendered rail/arc, opening talons and pilot positions can trigger a new input.
import { createRequire } from 'node:module'
import { setImmediate } from 'node:timers/promises'
import { setup, advance } from './first-look.mjs'
import { pilot } from './full-loop.mjs'
import { boots } from './reaction-pixels.mjs'
import { opened } from './reaction-loop.mjs'
import { blank } from '../catalog.js'
import { playfield } from '../view.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const img = createCanvas(512, 288), c = img.getContext('2d')
const cream = 0xffd4f5ff, dark = 0xff2c1317, gold = 0xff47bcff
const tip = (a, k) => a[k] === gold && a[k + 4 * 512 - 4] === gold && a[k + 4 * 512 + 4] === gold
function raised(a, x) {
  for (let y = 194; y <= 214; y++) for (let j = Math.max(6, x - 16); j <= Math.min(505, x + 16); j++) {
    const i = y * 512 + j
    if (a[i] === cream && a[i + 4 * 512 - 4] === cream &&
        a[i + 4 * 512 + 4] === cream && a[i + 5 * 512] === dark) return true
    // The far points can flank an airborne helmet.
    if (tip(a, i - 17) && tip(a, i + 17)) return true
  }
}

function ring(a, x, y) {
  // A partner can stand on the inner rim of the other pilot's circle.
  let best = 6, center
  for (let u = x - 48; u <= x + 48; u += 3) {
    let marks = 0
    for (let j = 1; j < 12; j++) {
      const angle = Math.PI * j / 12
      for (let r = 41; r <= 49; r++) {
        const i = Math.round(y - r * Math.sin(angle)) * 512 + Math.round(u + r * Math.cos(angle))
        if (a[i] === 0xff4d23ff || a[i] === 0xff7395ff) {
          marks++
          break
        }
      }
    }
    if (marks > best) {
      best = marks
      center = u
    }
  }
  return center
}

function handoff(job, seats, seed, phase) {
  const g = setup(job, seats, false, seed), play = pilot(job, seats)
  for (let t = 0; t < 6000 && g.mode === 'play' && !g.finish; t++) {
    const s = g.conductor || g.loopBoss
    if (s.phase === phase) {
      if (job === 'conductor' && s.round && s.t >= s.ready + 0.78 && s.trains[0]?.y > 200) return g
      if (job === 'kiln' && s.move !== 'tide' && s.hazards.length) return g
      if (job === 'kestrel' && s.hazards.length) return g
    }
    advance(g, t, (_, id) => play(g, t, id))
  }
}

// A return or another simultaneous attack can do damage during a
// successful dodge. Keep this separate from the target's collision mask.
function react(g, job, lag, counter = false) {
  const s = g.conductor || g.loopBoss, q = (s.trains || s.hazards)[0]
  const barbs = job === 'kestrel', plan = [], initial = g.damageTaken || 0
  for (let t = 0; t < 240 && g.mode === 'play' && !g.finish; t++) {
    advance(g, t, (_, id) => {
      const u = blank(), input = plan[id]
      if (!input || t < input.due) return u
      if (barbs) {
        u.move = t - input.due < 38 ? input.dir : 0
        u.kick = t === input.kick
      } else {
        u.jump = t === input.due
        u.hold = t - input.due < 34
      }
      return u
    })
    if (q.done || q.spent) {
      const seen = g.players.map(p => plan[p.id] ? plan[p.id].due - lag : null)
      const acted = p => plan[p.id] && plan[p.id].due <= t
      const ok = !q.hit && (barbs ? g.players.some(acted) : g.players.every(acted))
      const kicks = counter ? plan.filter(p => p.kick <= t).length : undefined
      return { seen, end: t, ok, kicks, hit: q.hit || 0, damage: (g.damageTaken || 0) - initial }
    }
    if (lag == null || t % 3 || g.players.every(p => counter ? plan[p.id]?.kick : plan[p.id])) continue
    playfield(c, g)
    const frame = img.data(), a = new Uint32Array(frame.buffer, frame.byteOffset, 512 * 288)
    const claws = counter && boots(a).filter(b => opened(a, b))
    for (const p of g.players) {
      const x = Math.round(p.x), y = Math.round(p.y) + 10
      const input = plan[p.id]
      if (input) {
        if (counter && !input.kick && claws.some(b => Math.abs(b.x - x) < 108)) input.kick = t + lag
        continue
      }
      if (barbs) {
        const u = ring(a, x, y)
        if (u == null) continue
        const partner = g.players[1 - p.id]
        const dir = Math.abs(x - u) > 6 ? Math.sign(x - u) :
          partner && Math.abs(partner.x - x) < 80 ? Math.sign(x - partner.x) : x < 256 ? 1 : -1
        plan[p.id] = { due: t + lag, dir }
      } else if (raised(a, x)) plan[p.id] = { due: t + lag }
    }
  }
  return { ok: false, early: true }
}

for (const [job, phase] of [['kestrel', 1], ['kiln', 1], ['conductor', 0], ['conductor', 2]]) {
  for (const seats of [1, 2]) for (const seed of [1347, 5426, 9505, 13584, 29900, 54374]) {
    const state = handoff(job, seats, seed, phase)
    const control = state && react(structuredClone(state), job, null)
    for (const lag of [15, 24]) {
      const trial = state ? react(structuredClone(state), job, lag) : { ok: false, skipped: true }
      // Keep the ring-only result. Separately try the opening fight's
      // kick response when a claw comes down over the escape path.
      const counter = state && job === 'kestrel' ? react(structuredClone(state), job, lag, true) : undefined
      console.log(JSON.stringify({ job, phase, seats, seed, lag, ...trial, idleHit: control?.hit, counter }))
      await setImmediate()
    }
  }
}
