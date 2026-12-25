import { rivalCue, pilotOrder } from '../show-view.js'

// Follow the same local action marker as a human pilot. No access to
// future attacks or to the internals of the current rival.
export function react(g, p, frame, u) {
  if (!g.show?.act || !p.hp) return u
  const call = pilotOrder(g.show, p, rivalCue(g))
  if (!call) return u
  const jumping = call === 'JUMP'
  return {
    move: call === 'GO LEFT' ? -1 : call === 'GO RIGHT' ? 1 : 0,
    jump: jumping && p.ground,
    hold: jumping || (!p.ground && p.vy < 0),
    kick: call === 'KICK' && !p.kickHeld,
    drop: call === 'DROP',
    fire: call === 'FIRE' || (call === 'TAP FIRE' && !p.fireHeld),
  }
}
