// Extra stress check. Follow the geometry and also watch the live side guns.
// The only data used outside the warning controller are the visible shots
// and the pilot's pose. Keep lateral movement while clearing a low salvo.
import { react as dodge } from './dodge.mjs'
export function react(g, p, frame, u) {
  const input = dodge(g, p, frame, u)
  const s = g.show
  if (!s || !p.hp || s.chimed) return input
  const time = s.lead - s.age
  let eta = 0.33,
    move
  for (const b of g.enemy) {
    if (!b.reply || b.remove || b.t < 0.095) continue
    const dx = b.x - p.x,
      dy = b.y - p.y
    if (b.vx) {
      const t = dx / (p.vx - b.vx)
      if (t < 0 || t > eta || Math.abs(dy) > 35) continue
      if (p.ground) {
        move = { jump: true, hold: true, fire: false }
        eta = t
      } else if (p.y > 80 && p.vy > 0) {
        move = { hold: true, fire: true, angle: Math.PI / 2 }
        eta = t
      }
    } else {
      const t = dy / (p.vy - b.vy)
      if (t < 0 || t > eta || Math.abs(dx) > 25 || time < 0.49) continue
      const away = p.x < 50 ? 1 : p.x > 462 ? -1 : Math.sign(p.vx) || -Math.sign(dx) || 1
      move = { move: away, fire: false }
      eta = t
    }
  }
  return move ? { ...input, ...move } : input
}
