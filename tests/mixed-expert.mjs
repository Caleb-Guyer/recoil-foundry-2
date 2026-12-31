// One seat of the two-pilot benchmark. The other seat gets no directions
// from this controller. Only the state object below persists between inputs.
import { blank } from '../catalog.js'
import { createLegPilot } from './leg-pilot.mjs'
import { conductorPilot } from './conductor-pilot.mjs'
import { loopPilot } from './loop-pilot.mjs'

const { command } = createLegPilot({
  limit: 90,
  pilot: 'chime',
  teamwork: true,
  'read-tells': true,
  counter: true,
  split: true,
  adapt: true,
  react: true,
})

// Reuse the full finale pilot, keeping its cue timers local to this seat.
function respond(g, p, f, state) {
  if (g.conductor) return conductorPilot(g, p, f)
  if (g.loopBoss) return loopPilot(g, p, f)
  const e = g.finale && g.foes.find((q) => q.kind === g.job)
  if (g.finale?.phase === 3 && g.finale.gaps !== state.gaps) {
    state.gaps = g.finale.gaps
    state.cue = g.finale.t
  }
  if (e?.backfire?.open) state.green ??= e.backfire.tick
  else state.green = null
  if (e?.heart) state.heart ??= g.clock
  const active = e?.duel && !e.duel.wave?.done && !e.prism?.done
  const aiming = e?.heart && g.wreckAt == null && g.clock - state.heart >= 10 / 60
  const u = command(g, p, f, state.cue || 0, e, active, aiming, state.green)
  if (e?.duel && !e.loaded && p.springs < 2) u.kick = false
  return u
}

// On a retry, use recoil to stay above the water while closing on the
// valve. Move around a rising hook before committing to the kick.
function dive(s, p) {
  const v = s.tide
  let x = v.x
  if (v.hooks && s.age < 1.46 / s.scale + 0.57)
    for (const hook of v.hooks) if (Math.abs(hook.x - x) < 38) x = hook.x + (hook.x > 256 ? -50 : 50)
  const dx = x - p.x - p.vx * (p.ground ? 0.055 : 0.14)
  const lift = p.y > v.y + 5 && p.vy > -160
  return {
    ...blank(),
    move: Math.abs(dx) > 9 ? Math.sign(dx) : 0,
    jump: p.ground && p.y > v.y + 18,
    hold: lift || p.vy < -55,
    fire: lift,
    down: lift,
    angle: Math.PI / 2,
    kick: !!(v.open && Math.hypot(v.x - p.x, v.y - p.y) < 70 && !p.kickHeld && p.springs && !p.dashCD),
  }
}

function safeToHelp(s, p) {
  const t = s?.trio
  if (!t || s.kind === 'twins') return true
  const age = s.age - t.start
  if (s.kind === 'marshal')
    return (
      (t.fired || age < t.toss - 0.5) &&
      !t.banks.some((b) => !b.done && b.impact - age < 0.75 && Math.abs(b.x - p.x) < 100)
    )
  return age < t.fuse - 1.06 || age > t.fuse + 0.15
}

export function expert(g, p, f, state) {
  const other = g.players[1 - p.id]
  if (other.hp) state.down = null
  else state.down ??= f
  if (!p.hp) return { ...blank(), move: Math.sign(other.x - p.x) }
  const retry = state.retry || 0
  const u = respond(g, p, f + retry * 23, state)
  const s = g.show
  // Enter from the opposite flank and hold the opening shot for the
  // jump. Changing only the periodic jump clock often repeats a defeat.
  if (retry && g.clock < 0.42 && !s?.act && !g.brake) {
    u.jump = p.ground && g.clock > 0.05
    u.hold = true
    u.move = retry % 2 ? -1 : 1
    u.kick = false
    u.fire = g.clock > 0.2
  }
  if (
    retry &&
    s?.tide &&
    !s.tide.drain &&
    !other.revive &&
    (other.hp || (s.age >= 0.36 && s.age <= s.tide.time - 0.52))
  )
    return dive(s, p)
  if (retry && s?.kind === 'marshal' && s.trio) {
    const bank = s.trio.banks.find((b) => !b.done && Math.hypot(p.x - b.x, p.y - b.y) < b.radius + 24)
    const eta = bank && bank.impact - (s.age - s.trio.start)
    if (bank && eta < 1.12) {
      u.move = p.x < 100 ? 1 : p.x > 412 ? -1 : Math.sign(p.x - bank.x) || 1
      u.hold = true
      u.jump = p.ground && eta < 0.48
    }
  }
  // Allow time to notice a fall. Try for a rescue before resuming the
  // fight. Do not keep running into the same hazard after a failed hold.
  const elapsed = f - state.down
  const window = retry ? 420 : 210
  // Optional second strategy. After a two-second break, take another
  // run at the rescue if the next attack leaves room to do it.
  const again =
    state.persistent &&
    elapsed >= window + 120 &&
    (elapsed - window - 120) % 330 < 210 &&
    safeToHelp(s, p)
  if (
    !other.hp &&
    (!g.rescues || p.hp > (retry ? 2 : 1)) &&
    g.finale?.phase !== 3 &&
    (!retry || safeToHelp(s, p)) &&
    elapsed >= 14 &&
    (elapsed < window || again || other.revive > 0)
  ) {
    const dx = other.x - p.x - p.vx * (p.ground ? 0.055 : 0.13)
    const across = g.gaps.some((h) => h.x < Math.max(p.x, other.x) && h.x + h.w > Math.min(p.x, other.x))
    return {
      ...blank(),
      move: Math.abs(dx) > 9 ? Math.sign(dx) : 0,
      jump: across && p.ground,
      hold: across,
      drop: !across && !!p.stand,
    }
  }
  if (g.job === 'quarry') {
    const ore = g.drops.find((d) => d.kind === 'ore')
    if (ore && ore.y >= p.y) u.hold = false
    if (
      ore &&
      ore.y - p.y > 50 &&
      Math.abs(ore.x - p.x) < 12 &&
      !p.ground &&
      !p.dashCD &&
      !p.target &&
      p.springs &&
      g.flora.some((z) => z.kind === 'bubble' && Math.abs(z.x - p.x) < 22)
    ) {
      u.angle = Math.PI / 2
      u.kick = true
    }
  }
  return u
}
