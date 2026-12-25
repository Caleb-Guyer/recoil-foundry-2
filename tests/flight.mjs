// A coordinated controller adding planned horizontal movement to the sweep bot.
// Use only the visible marks, current pilot pose, clocks and live shots.
// Do not query the simulation for other positions or advance the game.
import { react as sweep } from './sweep.mjs'
const { abs, max, min, sign } = Math
const plans = new WeakMap()
const clamp = (x, l, r) => min(r, max(l, x))

// Estimate where a running pilot can brake. Use a longer runout in the air.
function stop(g, p) {
  const v = p.vx
  return clamp(
    p.x + v * (p.ground ? min(0.055, abs(v) / 2850) : min(0.38, abs(v) / 1310)),
    g.left,
    g.right,
  )
}

// For each available opening choose one spot away from the marked files.
// A pilot can wait just outside the chosen gap until the last shot passes.
function routes(g, p, s, files) {
  const at = stop(g, p)
  const old = g.enemy
    .filter((b) => b.reply && abs(b.vy) > 80 && !b.remove)
    .map((b) => b.x + ((p.y - b.y) * b.vx) / b.vy)
  // Project each slanted line through the band between the deck and the
  // pilot's expected jump height. Staying low is possible with a parry.
  const jumpHeight = s.rush
    ? s.rush.waves.some((w) => w.low && !w.parry && !w.cancelled)
      ? 155
      : 220
    : min(155, p.y)
  const bounds = files.map((q) => {
    const slope = q.slope || 0
    const onDeck = q.at + (fly(s) ? -103 : 96) * slope
    const onJump = q.at + (fly(s) ? -88 : jumpHeight - 138) * slope
    return [min(onJump, onDeck), max(onJump, onDeck)]
  })
  const gaps = s.axis === 'x' ? s.holes : [[g.left, g.right]]
  return gaps
    .map(([l, r], id) => {
      const center = (l + r) * 0.5
      const final = s.axis === 'x' ? center : at
      let best,
        cost = Infinity
      const points = [
        at,
        final,
        ...bounds.flatMap(([a, b]) => [a - 26, b + 26, a - 37, b + 37, a - 20, b + 20]),
      ]
      for (let x of points) {
        x = clamp(x, g.left, g.right)
        const clear = min(...bounds.map(([a, b]) => max(a - x, x - b)))
        const run = abs(x - at)
        const crosses = old.some((a) => a > min(x, p.x) - 16 && a < max(x, p.x) + 16)
        const price =
          max(0, 25 - clear) * 5 +
          run +
          abs(x - final) * 0.48 +
          max(0, l - x, x - r) * 0.95 +
          (crosses ? 95 : 0)
        if (price < cost) {
          cost = price
          best = { x, final: s.axis === 'x' ? final : x, id, cost }
        }
      }
      return best
    })
    .filter(Boolean)
}

function assign(g, s) {
  const files = s.guns.filter((a) => a.axis === 'x')
  const live = g.players.filter((p) => p.hp)
  const result = {}
  const options = live.map((p) => routes(g, p, s, files))
  if (!options.every((a) => a.length)) return result
  if (s.split && live.length === 2) {
    let best = Infinity
    for (const a of options[0])
      for (const b of options[1]) {
        const cost = max(a.cost, b.cost) + (a.cost + b.cost) / 3 + (a.id === b.id ? 130 : 0)
        if (cost < best) {
          best = cost
          result[0] = a
          result[1] = b
        }
      }
  } else
    for (const [i, p] of live.entries())
      result[p.id] = options[i].sort((a, b) => a.cost - b.cost)[0]
  return result
}

function prepare(g, s) {
  const active = s.guns.some((w) => w.axis === 'x')
  const moves = active ? assign(g, s) : {}
  const rows = s.guns.filter((w) => w.axis === 'y')
  return { index: s.index, mark: s.fireAt, moves, rows }
}

// When the player is about to be hit, a kick can parry the incoming shot.
// Keep the kick ready for the wall if it is already close to this pilot.
function threatened(g, s, p) {
  if (!p.springs || p.kickHeld || p.dashCD || p.inv || s.chimed) return false
  if (
    s.rush?.waves.some(
      (w) => !w.cancelled && w.parry && (p.x - w.x) * w.from > -w.r && (p.x - w.x) * w.from < 235,
    )
  )
    return false
  for (const b of g.enemy) {
    if (!b.reply || b.remove) continue
    const dx = b.x - p.x,
      dy = b.y - p.y
    if (dx * dx + dy * dy >= 22 * 22 || dx * b.vx + dy * b.vy >= 0) continue
    if (Math.hypot(dx + (b.vx - p.vx) / 60, dy + (b.vy - p.vy) / 60) < b.r + 9) return true
  }
  return false
}

function imminent(s, p, rows) {
  for (const q of rows) {
    if (abs(q.at + (q.slope || 0) * (p.x - 256) - p.y) >= 30) continue
    for (let i = 0; i < s.rounds; i++) {
      const eta =
        s.fireAt +
        i * s.cadence +
        (q.dir === 1 ? p.x : 512 - p.x) / (s.rush?.waves.length === 2 ? 595 : 488) -
        s.age
      if (eta > 0 && eta < 0.32) return true
    }
  }
  return false
}

// If both rows are low, ride recoil over them. Keep the original pilot's
// horizontal movement, planning the flight between the slanted files.
function fly(s) {
  return !s.rush && s.guns.some((g) => g.axis === 'y' && g.at >= 210)
}
export function react(g, p, frame, u) {
  let cmd = sweep(g, p, frame, u)
  const s = g.show
  if (!s?.bands || !p.hp || s.age < 10 / 60) return cmd
  // Both pilots use the same choice of openings. Replan after the new
  // volley locks, allowing time for shots on the old lines to pass.
  let plan = plans.get(s)
  if (!plan || plan.index !== s.index) {
    plan = prepare(g, s)
    plans.set(s, plan)
  } else if (plan.mark !== s.fireAt && s.age >= s.fireAt - 0.37) {
    plan = prepare(g, s)
    plans.set(s, plan)
  }
  const point = plan.moves[p.id]
  if (point) {
    const volleys =
      s.volley < s.rounds ||
      g.enemy.some((b) => b.reply && b.vy && !b.remove && b.y < 253 && b.y > 15)
    const x = volleys && s.lead - s.age > 0.42 ? point.x : point.final
    const dx = x - stop(g, p)
    const move = abs(dx) > 2.4 ? sign(dx) : abs(p.vx) > 25 ? -sign(p.vx) : 0
    const fire = cmd.fire && (!p.ground || s.chimed)
    cmd = { ...cmd, move, fire }
  }
  if (!s.rush && !s.chimed && p.ground && imminent(s, p, plan.rows))
    cmd = { ...cmd, jump: true, hold: true, fire: false }
  if (fly(s) && s.lead - s.age > 0.44) {
    const t = s.lead - s.age
    const needGround = (s.axis === 'y' ? s : s.cross)?.bands[0]?.lo < 40
    if (needGround && t < 0.88) {
      cmd = {
        ...cmd,
        jump: false,
        hold: false,
        fire: p.y > 35 && p.y < 180,
        drop: !!p.stand || p.y < 35,
        angle: -Math.PI / 2,
      }
    } else {
      cmd = {
        ...cmd,
        jump: p.ground,
        hold: true,
        fire: !p.ground && p.y + p.vy * 0.15 > 36,
        angle: Math.PI / 2,
        drop: false,
        down: false,
      }
    }
  }
  if (threatened(g, s, p)) {
    cmd = { ...cmd, kick: true, angle: !s.rush ? -Math.PI / 2 : cmd.angle }
  }
  return cmd
}
