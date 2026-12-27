// Full-route filming controller. It reads state, never modifies the fight.
// Let every opening resolve to expose both the charge and its follow-up.
import { createPilot } from './secret-pilot.mjs'

export function pilot(job, seats) {
  const choose = createPilot(Array(seats).fill('slow'))
  let last = -1, commands
  return (g, t, id) => {
    if (last !== t) {
      commands = choose(g, t)
      last = t
    }
    const cmd = commands[id]
    if (g.guardian?.counter && cmd.kick) return { ...cmd, kick: false }
    return cmd
  }
}
