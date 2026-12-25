// Wait out gold in a gap. Read the new warning for ten frames, then
// actively dodge and parry the piercing volley. Use the same inputs and
// timing on the older build, whose re-aims already had a visible tell.
import { react as runner } from './runner.mjs'
import { react as chime } from './chime.mjs'

export function react(g, p, frame, input) {
  const s = g.show
  const change = s?.hot && !s.intro && s.rearmed && s.fireAt - s.age <= 0.74 - 10 / 60
  return (change ? chime : runner)(g, p, frame, input)
}
