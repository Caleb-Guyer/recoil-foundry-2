import { react as actPilot } from './act-pilot.mjs'
// A slower version of the same scripted controller. The cadence and
// reaction bounds are sensitivity checks, not a model of human win rates.
import { react as dodge } from './dodge.mjs'
const memory = new WeakMap()

function hold(command) {
  // A tapped button has only one rising edge between decisions.
  return { ...command, jump: false, drop: false, kick: false, special: false }
}

export function react(g, p, frame, u, pace = 1) {
  const s = g.show
  if (!p.hp || (!s?.bands && !s?.act)) {
    memory.delete(p)
    return u
  }
  let m = memory.get(p)
  if (!m || m.index !== s.index) {
    // 15–22 simulation frames to notice each new warning. Only the
    // controller's own timing and pilot number affect its cadence.
    const offset = (frame * 5 + p.id * 3) % 8
    // For the optional co-op pace check, hold wall-clock reaction time
    // constant. A decision can only take effect on a simulation step.
    m = { index: s.index, next: ((15 + offset) * pace) / 60, command: m?.command }
    memory.set(p, m)
  }
  if (s.age + 1e-7 < m.next) return m.command ? hold(m.command) : u
  const next = s.act ? actPilot(g,p,frame,u) : dodge(g, p, frame, u)
  // Apply each decision for 8–10 frames before making a correction.
  m.next = s.age + ((8 + ((frame + p.id) % 3)) * pace) / 60
  m.command = next
  return next
}
