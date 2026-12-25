// Same campaign inputs until the boss shows a warning. Give the pilot
// ten simulation frames to notice it. No forecasts of the next attack.
const { abs, sign, min, max } = Math

function lanes(bands, lo, hi) {
  const gaps = []
  let edge = lo
  for (const b of [...bands].sort((a, b) => a.lo - b.lo)) {
    if (b.lo > edge) gaps.push([edge, min(hi, b.lo)])
    edge = max(edge, b.hi)
    if (edge >= hi) break
  }
  if (edge < hi) gaps.push([edge, hi])
  return gaps
}

function routes(p, openings) {
  // Brake earlier in the air. Aiming at a safe center avoids hugging the
  // stripe while the gun is still kicking.
  const stop = p.x + p.vx * (p.ground ? 0.045 : min(0.32, abs(p.vx) / 1150))
  return openings.map(([l, r], lane) => {
    const pad = min(32, (r - l) / 2)
    const x = max(l + pad, min(stop, r - pad))
    return { lane, dx: x - stop, distance: max(0, l - p.x, p.x - r), width: r - l }
  })
}

function sidestep(g, p, s, u) {
  const openings = lanes(s.bands, g.left, g.right)
  const options = routes(p, openings)
  let best = [...options].sort((a, b) => abs(a.dx) - abs(b.dx) || b.width - a.width)[0]
  if (!best) return u
  const other = g.players[1 - p.id]
  if (s.split && other?.hp) {
    // Compare reachable pairs in the same order for both pilots. Avoid
    // leaving a shared shelter if a split is no longer practical.
    const choices = routes(other, openings)
    const [left, right] = p.id ? [choices, options] : [options, choices]
    const reach = 152 * max(0, s.lead - s.age - 0.06)
    let cost = Infinity
    for (const a of left)
      for (const b of right) {
        if (a.lane === b.lane || a.distance > reach || b.distance > reach) continue
        const score = max(abs(a.dx), abs(b.dx)) + (abs(a.dx) + abs(b.dx)) / 3
        if (score < cost) {
          cost = score
          best = p.id ? b : a
        }
      }
  }
  const moving = abs(best.dx) > 5
  return {
    ...u,
    move: moving ? sign(best.dx) : abs(p.vx) > 43 ? -sign(p.vx) : 0,
    fire: u.fire && p.ground && !moving,
  }
}

function duck(p, u, time) {
  // Tap down through platforms. A shot into the ceiling helps brake
  // upward recoil if the pilot was thrown high before the warning.
  const dive = !p.ground && p.y >= 35 && p.y < 169 && p.vy < 100 && time < 1.18
  const drop = !!p.stand || p.y < 35
  return {
    ...u,
    drop,
    down: drop,
    fire: dive,
    angle: dive ? -Math.PI / 2 : null,
  }
}

function jump(g, p, s, u) {
  const time = s.lead - s.age
  const clear = (y) => !s.bands.some((b) => y > b.lo - 4 && y < b.hi + 4)
  if (p.ground && clear(p.y)) return { ...u, move: abs(p.vx) > 95 ? -sign(p.vx) : 0 }
  if (clear(234)) return duck(p, u, time)

  // A held jump from the deck peaks about 77 pixels above it. Delay
  // takeoff so the whole impact passes under the arc, even on a light kit.
  const light = g.m.cloud || g.mod === 'light'
  const takeoff = light ? 0.62 : 0.51
  if (!p.ground && p.y < 171 && clear(32)) {
    const boost = p.y + p.vy * 0.36 > 142
    return { ...u, hold: true, angle: boost ? Math.PI / 2 : null, fire: boost }
  }
  if (time > takeoff || p.stand) return duck(p, u, time)
  const boost = !p.ground && time < 0.34 && p.vy > 0 && p.y + p.vy * 0.21 > 172
  return { ...u, jump: p.ground, hold: true, fire: boost, angle: boost ? Math.PI / 2 : null }
}

export function react(g, p, frame, u) {
  const s = g.show
  if (!s?.bands || !p.hp || s.age < 10 / 60) return u
  // Keep firing from steady ground. Avoid a kick or core activation
  // pulling the pilot out of a safe lane while lining up the dodge.
  const calm = {
    ...u,
    jump: false,
    hold: false,
    drop: false,
    move: 0,
    down: false,
    kick: false,
    special: false,
    angle: null,
  }
  const horizontal = s.axis === 'y' ? s : s.cross
  const command = horizontal
    ? jump(g, p, { ...horizontal, lead: s.lead, age: s.age }, calm)
    : sidestep(g, p, s, calm)
  if (s.cross) command.move = sidestep(g, p, s, calm).move
  // Release the trigger ahead of the chime. Press again from shelter,
  // using the right stick to keep recoil vertical while in midair.
  const safe = (t) => !t.bands.some((b) => p[t.axis] > b.lo && p[t.axis] < b.hi)
  if (!safe(s) || (s.cross && !safe(s.cross))) return command
  if (s.chimed && s.age > s.lead - 0.18) {
    const dropping = horizontal && horizontal.bands[0].lo < 40
    command.fire = true
    command.angle = p.ground ? null : dropping ? -Math.PI / 2 : Math.PI / 2
  } else if (
    s.age > s.lead - 0.6 &&
    !(horizontal && command.fire && command.angle === Math.PI / 2)
  ) {
    command.fire = false
    command.angle = null
  }
  return command
}
