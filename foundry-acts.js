import { clamp, mint, gold, cream, red } from './ink.js'
import { decide, intel } from './instinct.js'
import { expressTier, mainLineTier } from './difficulty.js'
import { discharge, hatchAlly, flyAlly, explosive, backfire } from './boss-build.js'
import {
  advanced,
  mineTick,
  novaTick,
  tideLine,
  tideTick,
  diveY,
  plungeTick,
  chordTick,
} from './reprisals.js'
import { quarry, ocean, colony, constellation } from './foundry-art.js'
import { kickTint } from './combat-ui.js'

const { abs, min, max, sign, sin, cos, hypot, PI, atan2 } = Math
const ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
const mix = (x, y, t) => x + (y - x) * t
const living = (g) => g.players.filter((p) => p.hp)
const focus = (g, s) => {
  const crew = living(g)
  return crew[s.index % crew.length] || g.players[0]
}
const go = (d) => (d > 0 ? 'GO RIGHT' : 'GO LEFT')
const cue = (g, action, call, progress, tone = cream) => ({
  action,
  calls: g.players.map((p) => (p.hp ? call(p) : '')),
  progress: clamp(progress, 0, 1),
  tone,
})
const force = (s) => (s.easyTier || (!s.index && s.early) ? 1 : 2)
function place(e, x, y, dt) {
  e.vx = (x - e.x) / dt
  e.vy = (y - e.y) / dt
  e.x = x
  e.y = y
  e.time = (e.time || 0) + dt
}
function bolt(g, a, x, y, theta, speed, r = 5) {
  a.shot(g, x, y, theta, speed, r)
  const b = g.enemy.at(-1)
  b.act = true
  return b
}
const fireAt = (from, to) => atan2(to.y - from.y, to.x - from.x)
const dist = (p, q) => hypot(p.x - q.x, p.y - q.y)

// Motherlode. The drill commits to a stopping point when its nose
// lights up. Luring it to the edge breaks a support into a new step.
function lineUp(g, b) {
  const d = b.dir,
    s = g.show
  const target = living(g).reduce((p, q) => (p.x * d > q.x * d ? p : q))
  b.aim = target.id
  b.end = clamp(target.x + d * 70, 68, 444)
  b.baited = (b.end - 256) * d >= 151 && !!s.piers[b.side]
  if (b.baited) b.end = 256 + 188 * d
}
export const drill = {
  start(g, s, e, a) {
    s.name = 'FAULT LINE'
    s.piers ??= [Math.ceil(s.count / 2), Math.ceil(s.count / 2)]
    const side = s.index ? -s.bore.dir : focus(g, s).x < 256 ? -1 : 1
    const dir = s.piers[+(side > 0)] ? side : -side
    const lock = (s.index ? 1.68 : 2.12) / s.scale
    s.bore = {
      dir,
      x: e.x,
      y: e.y,
      from: 256 - dir * 183,
      lock,
      launch: lock + (s.early ? 1.02 : 0.84) / s.scale,
      speed: (s.early ? 289 : 339) * s.scale + (s.hot ? 42 : 0),
      hits: 0,
      stones: [],
      side: +(dir > 0),
      firstCut: advanced(s) && !s.normal && (s.index > 1 || decide(g, s, 'shale') < 0.5),
    }
    e.face = dir
    lineUp(g, s.bore)
  },
  tick(g, s, e, a) {
    const b = s.bore,
      t = s.age,
      d = b.dir
    if (!b.locked) {
      lineUp(g, b)
      if (t >= b.lock) {
        b.locked = true
        // Sample cold once at lock. Never move a launch after the jump
        // cue appears, even if a second pilot keeps applying frost.
        if (e.ice > 0) {
          b.thaw = b.lock + 0.55
          b.launch += 0.55
          a.ring(g, b.from + d * 35, 201, 30, mint)
        }
        b.impact = b.launch + abs(b.end - b.from) / b.speed
        a.sound(g, 'warning', b.end)
      }
    }
    const stage = ease(t / 0.85)
    // The edge vent spits tailings while the drill is turning around.
    // Each plume is aimed once, at the start of its visible wind-up.
    if (advanced(s)) {
      mineTick(g, s, a)
      if (!g.players.some((p) => p.hp)) return
    }
    if (s.index > 0 && t > 0.16 && !b.plume) {
      const p = focus(g, s)
      const x = b.from,
        y = 204
      b.plume = { x, y, theta: fireAt({ x, y }, p), wide: b.firstCut && !s.normal }
      a.sound(g, 'warning', x)
    }
    if (b.plume && !b.fired && t > 1.08) {
      b.fired = true
      const q = b.plume
      for (const n of s.hot || q.wide ? [-0.45, -0.23, 0, 0.23, 0.45] : [-0.28, 0, 0.28])
        bolt(g, a, q.x, q.y, q.theta + n, 295 * s.scale)
    }
    if (t < b.launch) {
      const wind = b.thaw ?? b.lock
      const rumble = t > wind ? sin(t * 71) * 2 : 0
      place(e, mix(b.x, b.from, stage) + rumble, mix(b.y, 201, stage) - 34 * sin(stage * PI), a.dt)
      e.wind = clamp((t - wind) / (b.launch - wind), 0, 1)
      return
    }
    if (!b.stopped) {
      if (!b.go) {
        b.go = true
        a.sound(g, 'dash', e.x)
      }
      e.mode = 'charge'
      const elapsed = min(t, b.impact) - b.launch
      place(e, b.from + d * elapsed * b.speed, 201, a.dt)
      for (const p of living(g)) {
        const mask = 1 << p.id
        if (!(b.hits & mask) && abs(p.x - e.x - d * 26) < 46 && p.y > 172) {
          b.hits |= mask
          a.hurt(g, p, e.x, force(s))
        }
      }
      if (t < b.impact) return
      b.stopped = true
      e.mode = 'jam'
      e.wind = 0
      a.sound(g, 'slam', e.x)
      a.impact(g, 5, 0.04)
      a.burst(g, e.x + d * 43, 201, gold, 19)
      if (b.baited) {
        const layer = --s.piers[b.side]
        // These are normal one-way ledges. They outlive the exchange,
        // including the fight's last free-fire stretch.
        const level = Math.ceil(s.count / 2) - layer - 1
        const x = 256 + d * [143, 63, 175, 103][level],
          y = [198, 160, 87, 66][level]
        g.tiles.push({ x: x - 27, y, w: 54, style: 3, rubble: true })
        b.crash = { x, y }
        a.pop(g, e.x, 142, 'CRASH', mint)
      }
      // A missed lure vents loose rocks. Later passes also dislodge a
      // chunk on a successful collision. All landing points are fixed.
      if (!b.baited || s.hot || !s.early || s.index > 0) {
        for (const p of living(g)) {
          const x = clamp(p.x + clamp(p.vx * 0.25, -56, 56), 25, 487)
          if (b.stones.every((k) => abs(k.x - x) > 70)) b.stones.push({ x, y: 46 })
        }
      }
    }
    const since = t - b.impact
    place(e, b.end - 15 * d * ease(since / 0.34), 201, a.dt)
    if (advanced(s) && !s.normal) plungeTick(g, s, b, a, since)
    for (const k of b.stones) {
      if (k.done) continue
      k.y = 47 + 190 * ease((since - 0.69) / 0.66)
      if (advanced(s) && !s.normal && since > 0.69) {
        for (const p of living(g))
          if (!(k.hit & (1 << p.id)) && dist(k, p) < 24) {
            k.hit = (k.hit || 0) | (1 << p.id)
            a.hurt(g, p, k.x, force(s))
          }
      }
      if (since > 1.26) {
        k.done = true
        for (const p of living(g)) if (abs(p.x - k.x) < 31 && p.y > 172) a.hurt(g, p, k.x, force(s))
        a.burst(g, k.x, 233, gold, 7)
      }
    }
    // A shattered seam sends a fault racing back along the rails.
    // The opening charge demonstrates the jump before any return.
    const crack = b.baited && (s.index > 0 || !s.early)
    if (crack && since > 1.27) {
      b.crack = 256 + d * (222 - (since - 1.27) * 336 * s.scale)
      if (!b.echo) {
        b.echo = true
        a.sound(g, 'warning', b.end)
      }
      for (const p of living(g))
        if (abs(p.x - b.crack) < 20 && p.y > 212 && !(b.echoHit & (1 << p.id))) {
          b.echoHit = (b.echoHit || 0) | (1 << p.id)
          a.hurt(g, p, b.crack, force(s))
        }
    }
    if (since >= (crack ? 2.86 : advanced(s) ? 2.65 : 1.74)) {
      e.mode = 'show'
      return b.baited ? g.players[b.aim] : false
    }
  },
  cue(g, s, e) {
    const b = s.bore,
      t = s.age
    const core = b.cores?.find((k) => !k.done)
    const dodgeDrill = (p) => {
      const q = b.borers?.find(
        (k) => !k.done && p.y > k.y - 32 && abs(p.x - k.x - (k.lean * (233 - p.y)) / 190) < 46,
      )
      if (q) return go(p.x < 100 ? 1 : p.x > 412 ? -1 : p.x - q.x - (q.lean * (233 - p.y)) / 190)
    }
    if (b.borers?.some((q) => !q.done) && !core)
      return cue(
        g,
        'DODGE THE DRILLS',
        (p) => {
          const dodge = dodgeDrill(p)
          if (dodge) return dodge
          return b.crack != null && p.y > 212 && p.ground ? 'JUMP' : 'FIRE'
        },
        (t - b.borers[0].at) / 0.96,
      )
    if (core && (!b.firstCut || b.stopped || b.baited || t > 1.02))
      return cue(
        g,
        'KICK OR DODGE',
        (p) => {
          const q = b.cores.find(
            (k) => !k.done && abs(p.x - k.x - k.lean * clamp((244 - p.y) / k.length, 0, 1)) < 86,
          )
          const dodge = dodgeDrill(p)
          if (dodge && (!q || t >= q.due || dist(p, q) >= 61 || !p.springs || p.dashCD > 0))
            return dodge
          if (!q) return !b.stopped && !b.baited ? go(b.dir) : 'FIRE'
          if (t < q.due && p.springs && p.dashCD <= 0 && !p.kickHeld && dist(p, q) < 61)
            return 'KICK'
          const dx = p.x - q.x - q.lean * clamp((244 - p.y) / q.length, 0, 1)
          if (abs(dx) > 52 || p.y < 244 - q.length - 6) return 'FIRE'
          return go(p.x < 70 ? 1 : p.x > 442 ? -1 : dx)
        },
        (t - core.at) / (core.due - core.at),
      )
    if (!b.locked)
      return cue(
        g,
        b.baited ? 'WALL IN RANGE' : 'LURE TO THE WALL',
        (p) =>
          b.baited
            ? b.plume && !b.fired && p.ground
              ? 'JUMP'
              : p.id === b.aim
                ? 'WAIT'
                : 'FIRE'
            : go(b.dir),
        t / b.lock,
        b.baited ? mint : cream,
      )
    if (t < b.thaw) return cue(g, 'DRILL FROZEN', () => 'FIRE', (t - b.lock) / (b.thaw - b.lock), mint)
    if (!b.stopped)
      return cue(
        g,
        t < b.launch ? 'WATCH THE DRILL' : 'JUMP THE DRILL',
        (p) => {
          const eta = ((p.x - b.from) * b.dir) / b.speed + b.launch - t
          if ((p.x - b.end) * b.dir > 60 || eta < -0.22 || p.y <= 172) return 'CLEAR'
          return eta < 0.72 ? 'JUMP' : 'WAIT'
        },
        (t - (b.thaw ?? b.lock)) / (b.launch - (b.thaw ?? b.lock)),
      )
    if (b.crack != null)
      return cue(
        g,
        'JUMP THE CRACK',
        (p) => {
          const eta = ((b.crack - p.x) * b.dir) / (336 * s.scale)
          return eta < 0 || p.y < 192 ? 'FIRE' : eta < 0.62 ? 'JUMP' : 'WAIT'
        },
        (t - b.impact - 1.27) / 1.42,
      )
    if (b.stones.some((k) => !k.done))
      return cue(
        g,
        'DODGE THE ROCKS',
        (p) => {
          const k = b.stones.find((k) => abs(p.x - k.x) < 40)
          return k && p.y > 172 ? go(p.x < 60 ? 1 : p.x > 452 ? -1 : p.x - k.x) : 'FIRE'
        },
        (t - b.impact) / 1.26,
      )
    return cue(g, 'SHOOT THE BACK', () => 'FIRE', 1 - (t - b.impact) / 1.74, mint)
  },
  draw: quarry,
}

// Bell Diver. Foam jets carry a pilot above the tide. A kick at
// the brass wheel pulls the plug for the entire crew.
const byValve = (v, p) => dist(v, p) < 72 && p.springs > 0 && p.dashCD <= 0
export function valveKick(g, s, p) {
  const v = s.tide
  if (!v.open || !byValve(v, p)) return false
  if (v.turn == null) v.turn = p.id
  return true
}
export const flood = {
  start(g, s, e) {
    const p = focus(g, s)
    const side = p.x < 256 ? 1 : -1
    const high = s.index > 0 && (s.hot || s.index > 1 || decide(g, s, 'spring tide') < 0.55)
    s.name = high ? 'SPRING TIDE' : 'DIVE BELL'
    const x = clamp(p.x + side * (high ? 172 : 135), 78, 434)
    s.tide = {
      x,
      y: high ? 105 : 145,
      top: high ? 124 : 158,
      water: 248,
      air: [0, 0],
      rise: 2.1 / s.scale,
      jets: [
        { x: clamp(x - side * 78, 46, 466), cd: 0 },
        { x: side > 0 ? 424 : 88, cd: 0 },
      ],
      start: e.x,
      depth: e.y,
      anchor: x < 256 ? 394 : 118,
      time: 5.93 / s.scale,
      side,
    }
    if (advanced(s) && (s.index === 2 || decide(g, s, 'trawl') < 0.66)) tideLine(g, s, s.tide)
  },
  tick(g, s, e, a) {
    const v = s.tide,
      t = s.age
    const peak = ease((t - 0.22) / v.rise)
    const fall = ease((t - (v.drain ?? v.time - 0.85)) / 0.84)
    v.water = 248 - (248 - v.top) * peak * (1 - fall)
    const swim = ease(t / 1.1)
    place(
      e,
      mix(v.start, v.anchor, swim) + 13 * sin(2 * t),
      mix(v.depth, 99, swim) + 11 * sin(4 * t) + fall * 42,
      a.dt,
    )
    e.face = sign(v.x - e.x) || 1
    v.open = t > v.rise + 1.13 && v.drain == null && t < v.time - 0.85
    if (v.turn != null && v.drain == null) {
      const p = g.players[v.turn]
      p.springs--
      p.dashCD = 0.46
      p.vy = -175
      p.kicks = (p.kicks || 0) + 1
      g.spent = (g.spent || 0) + 1
      v.open = false
      v.drain = t
      // Unspool the weights along with the chain. Reaching the wheel
      // in time rescues a teammate pinned under the other net.
      for (const k of v.net || []) if (!k.hit) a.burst(g, k.x, k.y, mint, 6)
      v.net = null
      v.time = t + 1.48
      a.sound(g, 'whistle', v.x)
      a.ring(g, v.x, v.y, 40, mint)
      if (discharge(g, v, e, p, a)) a.pop(g, v.x, v.y - 24, 'SHORT CIRCUIT', mint)
    }
    v.pressure = v.water < 220 && fall === 0
    for (const jet of v.jets) jet.cd = max(0, jet.cd - a.dt)
    for (const p of living(g)) {
      const jet = v.jets.find((k) => abs(p.x - k.x) < 24 && !k.cd)
      if (jet && p.y >= v.water - 7 && v.pressure) {
        jet.cd = 0.72
        p.vy = -292
        p.ground = false
        p.stand = null
        p.cut = true
        a.burst(g, p.x, p.y, mint, 6)
        a.sound(g, 'jump', p.x)
      }
      if (p.y > v.water + 6 && fall === 0) {
        p.vy = min(p.vy, 125)
        v.air[p.id] += a.dt / (s.easyTier ? 1.34 : s.normal ? 1.12 : 0.95)
        if (v.air[p.id] >= 1) {
          v.air[p.id] = 0
          // Both divers share one valve. Keep the repeated air penalty
          // distinct from a direct hit by a hook or a jet.
          const shared = s.team && (expressTier(g) || mainLineTier(g))
          a.hurt(g, p, e.x, shared ? 1 : force(s))
        }
      } else v.air[p.id] = max(0, v.air[p.id] - a.dt * 2.2)
    }
    if (t > v.rise - 0.18 && v.drain == null && !v.spray) {
      v.spray = living(g).map((p) => ({ theta: fireAt(e, p), x: e.x, y: e.y }))
      a.sound(g, 'warning', e.x)
    }
    if (v.spray && !v.fired && t > v.rise + 0.86) {
      v.fired = true
      if (!v.drain)
        for (const q of v.spray) {
          bolt(g, a, q.x, q.y, q.theta, 278 * s.scale, 7)
          if (s.hot || s.index)
            for (const tilt of [-0.36, 0.36]) bolt(g, a, q.x, q.y, q.theta + tilt, 228 * s.scale)
        }
    }
    tideTick(g, s, v, a)
    if (v.open && !v.buoys && !v.net && s.index > 0) {
      v.net = living(g).map((p) => ({ x: p.x, y: 42, at: t }))
      a.sound(g, 'warning', v.x)
    }
    if (v.net)
      for (const k of v.net) {
        const age = t - k.at
        if (age > 0.88 && !k.hit) {
          k.y = 42 + (age - 0.88) * 420
          for (const p of living(g)) {
            if (!k.hit && abs(p.x - k.x) < 27 && abs(p.y - k.y) < 17) {
              k.hit = true
              a.hurt(g, p, k.x, force(s))
            }
          }
        }
      }
    if (v.open && s.index > 0 && !v.surge) {
      v.surge = { x: v.x, y: v.y, at: t, dir: v.side }
    }
    if (v.surge && !v.drain) {
      const u = (t - v.surge.at) * s.scale
      v.x = v.surge.x + 58 * v.side * sin(u * 3)
      v.y = v.surge.y - 21 * sin(u * 3)
    }
    // The bell hauls a pair of weighted hooks up through the water.
    // Their anchors fix before the throw, even if the whole crew moves.
    if (!v.hooks && t > 0.32 && (s.index || !s.early)) {
      v.hooks = []
      for (const p of living(g)) {
        const lead = s.index > 1 && s.index % 2 === 0 ? 0 : 110
        const x = clamp(p.x + clamp(v.x - p.x, -lead, lead), 26, 486)
        if (v.hooks.every((k) => abs(k.x - x) > 80)) v.hooks.push({ x, y: 236, hits: 0 })
      }
    }
    if (v.hooks)
      for (const k of v.hooks) {
        const age = t - 1.46 / s.scale
        if (age < 0) continue
        k.y = 236 - 310 * s.scale * age
        if (k.y < 20) continue
        for (const p of living(g)) {
          if (!(k.hits & (1 << p.id)) && abs(p.x - k.x) < 23 && abs(p.y - k.y) < 23) {
            k.hits |= 1 << p.id
            a.hurt(g, p, k.x, force(s))
          }
        }
      }
    if (t >= v.time) return v.turn != null ? g.players[v.turn] : false
  },
  cue(g, s) {
    const v = s.tide
    if (v.drain != null)
      return cue(g, 'VALVE OPEN', () => 'FIRE', 1 - (s.age - v.drain) / 1.48, mint)
    const close = (p) => v.open && byValve(v, p)
    if (v.hooks && s.age < 1.46 / s.scale + 0.24)
      return cue(
        g,
        'DODGE THE HOOKS',
        (p) => {
          const k = v.hooks.find((q) => abs(q.x - p.x) < 35)
          return k ? go(p.x < 60 ? 1 : p.x > 452 ? -1 : p.x - k.x) : 'WAIT'
        },
        (s.age - 0.32) / (1.46 / s.scale - 0.32),
      )
    if (v.spray && !v.fired && !v.drain)
      return cue(
        g,
        'DODGE THE HARPOON',
        (p) => (p.ground ? 'JUMP' : go(256 - p.x)),
        (s.age - v.rise + 0.18) / 1.04,
      )
    const danger = living(g).some((p) => v.air[p.id] > 0.2)
    const buoy = v.buoys && !v.buoys.done && s.age >= v.buoys.at ? v.buoys : null
    const vents = v.buoys?.vents?.filter((k) => s.age < k.due + 0.55)
    return cue(
      g,
      living(g).some(close)
        ? 'KICK THE VALVE'
        : vents?.length
          ? 'DODGE THE VENTS'
          : buoy
            ? 'DODGE THE MINES'
            : danger
              ? 'GET ABOVE WATER'
              : 'RIDE THE JETS',
      (p) => {
        if (close(p)) return 'KICK'
        const vent = vents?.find((k) => abs(p.x - k.x) < 48)
        if (vent) return go(p.x < 70 ? 1 : p.x > 442 ? -1 : v.x - p.x)
        if (buoy && p.ground && p.y > v.water - 10) return 'JUMP'
        const k = v.net?.find((k) => !k.hit && abs(k.x - p.x) < 36 && k.y < p.y + 17)
        if (k && s.age - k.at > 0.22) return go(p.x < 60 ? 1 : p.x > 452 ? -1 : v.x - p.x)
        if (!v.open && v.air[p.id] > 0.25 && p.ground) return 'JUMP'
        if (s.age > v.time - 0.85) return 'FIRE'
        if (p.ground && p.y > v.y + 45 && abs(p.x - v.x) < 110) return 'JUMP'
        if (abs(v.x - p.x) > 34) return go(v.x - p.x)
        if (p.y < v.y - 48) return 'DROP'
        return p.ground ? 'JUMP' : 'WAIT'
      },
      s.age / (v.time - 0.85),
    )
  },
  draw(c, g, s, e) {
    const v = s.tide
    const near = (p) => p?.hp && !p.kickHeld && byValve(v, p)
    const tint = kickTint(g.players, near(g.players[0]), near(g.players[1]))
    ocean(c, g, s, e, v.open && tint, !v.open && tint)
  },
}

// Vesper. These hanging cells are real shot targets, including for
// auto aim, pierce and guided rounds. Each survivor becomes a diving wasp.
export function hiveTarget(g, p) {
  const h = g.show?.hive
  if (!h) return
  let best,
    near = Infinity
  for (const n of h.nests)
    if (n.hp > 0 && n.ready && !n.hatched && !p.hits?.includes(n.id)) {
      const d = dist(n, p)
      if (d < near) {
        best = n
        near = d
      }
    }
  return best
}
export function hitHive(g, b, a) {
  const h = g.show.hive
  for (const n of h.nests) {
    if (!n.ready || n.hp <= 0 || n.hatched || b.hits.includes(n.id) || dist(n, b) > b.r + 16)
      continue
    b.hits.push(n.id)
    n.hp = max(0, n.hp - b.d)
    n.flash = 0.1
    if (!n.hp) {
      h.credit = b.p.id
      h.broken++
      n.popped = g.show.age
      hatchAlly(g, h, n, b.p, a)
      a.ring(g, n.x, n.y, 25, mint)
      a.burst(g, n.x, n.y, gold, 9)
      a.sound(g, 'hit', n.x)
    }
    if (b.through-- <= 0) {
      b.remove = true
      return true
    }
  }
  return false
}
export const swarm = {
  start(g, s, e, a) {
    s.name = 'ROYAL BROOD'
    const n = (s.team ? 3 : 2) + (s.index > 0 ? 1 : 0)
    const flip = decide(g, s, 'honey') < 0.5
    const life = (s.early ? 29 : 46) + (s.hot ? 22 : 0)
    const nests = []
    for (let j = 0; j < n; j++) {
      const i = flip ? n - 1 - j : j
      const x = clamp(((i + 0.5) * 512) / n + decide(g, s, 'cell') * 42 - 21, 42, 470)
      const y = 110 + (j % 2 === 0 ? 54 : 0) + decide(g, s, 'wax') * 30
      nests.push({
        id: -100 - s.index * 8 - i,
        anchor: x,
        swing: advanced(s) ? (s.normal ? 19 : 32 + decide(g, s, 'swing') * 25) : 0,
        x,
        y: 40,
        base: y,
        max: life,
        hp: life,
        flash: 0,
        delay: 0.12 * j,
      })
    }
    s.hive = {
      nests,
      x: e.x,
      y: e.y,
      dir: flip ? -1 : 1,
      broken: 0,
      launched: 0,
      at: (s.early ? 3.6 : 3.1) / s.scale,
    }
  },
  tick(g, s, e, a) {
    const h = s.hive,
      t = s.age,
      fly = ease(t / 0.85)
    const cruise = t - clamp(t - 0.89, 0, 0.97)
    if (!h.sting)
      place(
        e,
        mix(h.x, 256 + 172 * h.dir * cos(cruise * 1.36), fly),
        mix(h.y, 78 + 9 * sin(cruise * 4), fly),
        a.dt,
      )
    for (const n of h.nests) {
      if (!n.hp) continue
      const age = t - n.delay
      n.flash = max(0, n.flash - a.dt)
      if (age < 0.51) {
        n.y = mix(38, n.base, ease(age / 0.51))
        continue
      }
      n.ready = true
      if (t < h.at + n.delay) {
        n.y = n.base + 3 * sin(age * 5)
        if (n.swing) n.x = clamp(n.anchor + n.swing * sin((age - 0.51) * 3.2) * h.dir, 31, 481)
        continue
      }
      if (!n.hatched) {
        n.hatched = true
        n.cell = { x: n.x, y: n.y }
        const crew = living(g)
        const target = crew[h.launched++ % crew.length] || g.players[0]
        n.aim = { x: n.x, y: n.y, angle: fireAt(n, target) }
        a.sound(g, 'warning', n.x)
      }
      const dive = t - h.at - n.delay - 0.86
      if (dive < 0 || n.gone) continue
      const d = dive * 327 * s.scale
      n.x = n.aim.x + cos(n.aim.angle) * d
      n.y = n.aim.y + sin(n.aim.angle) * d
      for (const p of living(g))
        if (!n.gone && dist(n, p) < 18) {
          a.hurt(g, p, n.x, force(s))
          n.gone = true
        }
      if (n.y > 253 || n.x < 0 || n.x > 512 || n.y < 15) n.gone = true
    }
    flyAlly(g, h, e, a)
    // The queen winds up a single aimed salvo while the clutch grows.
    if (t > 0.89 && !h.aim) {
      h.aim = living(g).map((p) => ({ x: e.x, y: e.y, theta: fireAt(e, p) }))
      if (h.aim.length > 1 && abs(h.aim[0].theta - h.aim[1].theta) < 0.16) h.aim.pop()
      a.sound(g, 'warning', e.x)
    }
    if (!h.shot && t > 1.86) {
      h.shot = true
      for (const q of h.aim) {
        const spread = s.hot || !s.early ? 3 : s.index ? 2 : 1
        for (let j = -spread; j <= spread; j++)
          bolt(g, a, q.x, q.y, q.theta + j * 0.37, 256 * s.scale)
      }
      a.sound(g, 'enemy', e.x)
    }
    if (h.broken === h.nests.length) h.cleared ??= t
    if (!h.sting && ((h.cleared && t >= max(2.45, h.cleared + 0.3)) || t > h.at + 2.23)) {
      const p = focus(g, s)
      const side = p.x > 256 ? 1 : -1
      const high = p.y < 169
      h.sting = {
        at: t,
        x: e.x,
        y: e.y,
        side,
        high,
        hits: 0,
        from: 256 - 206 * side,
        lead: (s.early ? 1.17 : 0.95) / s.scale,
        bank: advanced(s) ? 0.25 + decide(g, s, 'bank') * 0.52 : 0,
        span: 1.04 / s.scale,
      }
      a.sound(g, 'warning', e.x)
    }
    if (h.sting) {
      const q = h.sting,
        u = t - q.at
      const dive = clamp((u - q.lead) / q.span, 0, 1)
      const align = ease(u / q.lead)
      if (dive < 1)
        place(
          e,
          mix(q.x, q.from, align) + q.side * 412 * dive,
          mix(q.y, diveY(q, dive), align),
          a.dt,
        )
      e.face = q.side
      if (dive > 0 && dive < 1)
        for (const p of living(g)) {
          if (!(q.hits & (1 << p.id)) && dist(e, p) < (q.high ? 48 : 45)) {
            q.hits |= 1 << p.id
            a.hurt(g, p, e.x, force(s))
          }
        }
      // After each pass she spins the comb. Watch the spokes wind up,
      // then jump the low one or slip between the upper ones.
      const rest = u - q.lead - q.span
      if (rest > 0) {
        const x = q.from + 412 * q.side
        place(e, x, mix(diveY(q, 1), 146, ease(rest / 0.46)), a.dt)
        if (!q.spokes) {
          const direction = fireAt({ x, y: 146 }, focus(g, s))
          const rays = s.hot ? 4 : 3
          q.spokes = Array.from(
            { length: rays * 2 + 1 },
            (_, j) => direction + q.side * (rays - j) * (s.hot ? 0.24 : 0.29),
          )
          // A surviving hive starts a second brood at its empty shell.
          // They lock at the spin and dive after the first volley.
          if (advanced(s) && !s.normal) {
            q.brood = []
            for (const p of living(g)) {
              const cell = h.nests
                .filter((n) => n.cell && !q.brood.some((k) => k.cell === n.cell))
                .sort((l, r) => dist(l.cell, p) - dist(r.cell, p))[0]?.cell
              if (!cell) break
              const angle = fireAt(cell, p)
              q.brood.push({ cell, angle, x: cell.x, y: cell.y, at: t + 1.28, hit: 0 })
            }
          }
          a.sound(g, 'warning', x)
        }
        for (const k of q.brood || []) {
          if (t < k.at) continue
          k.x = k.cell.x + cos(k.angle) * (t - k.at) * 424
          k.y = k.cell.y + sin(k.angle) * (t - k.at) * 424
          if (k.y < 28 || k.y > 244 || k.x < 0 || k.x > 512) continue
          for (const p of living(g))
            if (!(k.hit & (1 << p.id)) && dist(p, k) < 26) {
              k.hit |= 1 << p.id
              a.hurt(g, p, k.x, force(s))
            }
        }
        if (rest > 0.84 && !q.sent) {
          q.sent = true
          for (const angle of q.spokes) bolt(g, a, x, 146, angle, 290 * s.scale, 7)
          a.sound(g, 'enemy', x)
        }
        if (rest > 1.57 && s.index && !q.twist) {
          q.twist = true
          for (const angle of q.spokes)
            bolt(g, a, x, 146, angle + q.side * (s.hot ? 0.12 : 0.145), 277 * s.scale)
          a.sound(g, 'enemy', x)
        }
      }
      if (rest > (s.index ? 2.54 : 1.97)) return h.cleared ? g.players[h.credit] : false
    }
  },
  cue(g, s) {
    const h = s.hive
    const clean = h.broken === h.nests.length
    const pending = h.nests.filter((n) => n.hp > 0 && n.hatched && !n.gone)
    if (h.sting) {
      const q = h.sting
      if (q.spokes) {
        const rest = s.age - q.at - q.lead - q.span
        return cue(
          g,
          'DODGE THE SPIN',
          (p) => {
            const wave = g.enemy
              .filter((b) => b.act && (b.x - p.x) * b.vx + (b.y - p.y) * b.vy < 0)
              .find((b) => dist(p, b) < 129)
            return wave && p.ground ? 'JUMP' : 'FIRE'
          },
          (rest - (q.sent && s.index ? 0.84 : 0)) / 0.84,
        )
      }
      return cue(
        g,
        q.bank ? 'DODGE THE DIVE' : q.high ? 'DROP BELOW VESPER' : 'JUMP OVER VESPER',
        (p) => {
          const eta = q.at + q.lead + (q.span * (p.x - q.from) * q.side) / 412 - s.age
          if (eta < -0.14) return 'FIRE'
          const high = q.bank
            ? diveY(q, clamp(((p.x - q.from) * q.side) / 412, 0, 1)) < 173
            : q.high
          if (high) return p.y < 192 ? 'DROP' : 'CLEAR'
          return p.y < 153 ? 'CLEAR' : eta < 0.69 ? 'JUMP' : 'WAIT'
        },
        (s.age - q.at) / q.lead,
      )
    }
    if (pending.length)
      return cue(
        g,
        'DODGE THE SWARM',
        (p) => {
          const q = pending.reduce((one, two) => (dist(p, one) < dist(p, two) ? one : two))
          return go(p.x > 423 ? -1 : p.x < 88 ? 1 : p.x - q.aim.x)
        },
        (s.age - h.at) / 1.3,
      )
    if (h.aim && !h.shot)
      return cue(g, 'DODGE THE STING', (p) => go(p.x > 256 ? -1 : 1), (s.age - 0.89) / 0.97)
    return cue(
      g,
      clean ? 'HIVES DOWN' : s.age >= h.at ? 'FIRE' : 'SHOOT THE HIVES',
      () => 'FIRE',
      s.age / h.at,
      clean ? mint : cream,
    )
  },
  draw: colony,
}

// Star Reader. The silhouette, its afterimages and its collisions all
// read the same completed frames. Each pilot lays their own recording.
const replayIndex = (f, n) => (f < 54 ? -1 : Math.floor(((f - 54) * n) / 90))
export const echo = {
  start(g, s, e) {
    s.name = 'AFTERIMAGE'
    // Never put a nova and a ray on the same pilot at the same time.
    // In co-op the partners get opposite tells, in their own colors.
    const raySeat = advanced(s) && !s.normal ? (decide(g, s, 'ray seat') < 0.5 ? 0 : 1) : -1
    const tracks = living(g).map((p) => {
      const dir = p.x < 256 ? 1 : -1
      const x = p.x + dir * ((s.early ? 110 : 145) + decide(g, s, 'orbit') * 50)
      return {
        id: p.id,
        x,
        y: 224,
        frames: [],
        next: 0,
        dir,
        tagged: 0,
        rayAt: p.id === raySeat ? Math.floor(24 + decide(g, s, 'ray') * 34) : Infinity,
        nextNova:
          advanced(s) && p.id !== raySeat
            ? Math.floor(14 + decide(g, s, 'eclipse') * 18)
            : Infinity,
      }
    })
    if (tracks.length === 2 && abs(tracks[0].x - tracks[1].x) < 58) {
      const mid = (tracks[0].x + tracks[1].x) / 2
      const left = g.players[0].x < g.players[1].x ? 0 : 1
      tracks[left].x = mid - 36
      tracks[1 - left].x = mid + 36
    }
    // After the first chase the copy can follow more closely. A high
    // second star rewards turning back with a jump over the recording.
    const lag = s.index ? (s.early ? 62 : 55) + decide(g, s, 'lag') * 13 : s.early ? 89 : 74
    s.sky = {
      x: e.x,
      y: e.y,
      tracks,
      delay: Math.round(lag / s.scale),
      length: Math.round((s.index === 0 ? 185 : advanced(s) && !s.normal ? 338 : 265) / s.scale),
      goal: s.index === 0 ? 1 : advanced(s) && !s.normal ? 3 : 2,
    }
  },
  tick(g, s, e, a) {
    const m = s.sky,
      t = s.age,
      fly = ease(t / 0.92)
    place(e, mix(m.x, 256 + 116 * sin(t * 1.34), fly), mix(m.y, 88 + 11 * cos(t * 3), fly), a.dt)
    const i = (m.frame = (m.frame ?? -1) + 1)
    for (const r of m.tracks) {
      const p = g.players[r.id]
      if (!p.hp) {
        r.out = true
        continue
      }
      if (r.out || r.caught) continue
      if (i < m.length) {
        const fire = p.shots > 0 && r.shots != null && p.shots > r.shots && i >= r.next
        if (fire) r.next = i + (s.hot ? 35 : 55)
        r.shots = p.shots
        r.frames.push({
          x: p.x,
          y: p.y,
          face: p.face,
          fire,
          explosive: fire && explosive(g, p),
          angle: p.angle,
          run: abs(p.vx) > 60,
          ground: p.ground,
        })
        if (r.tag == null && hypot(p.x - r.x, p.y - r.y) < 27) {
          a.ring(g, r.x, r.y, 23, r.id ? gold : mint)
          r.tagged++
          if (r.tagged >= m.goal) r.tag = i
          else {
            // A second star makes the pilot cross the path of the copy.
            // The copy ignites the first star on contact. Its rays are
            // fixed while the pilot is still running to the second one.
            // If the pilot outruns both charges, keep the first one lit
            // until the shadow reaches it. Never silently replace a tell.
            if (r.flare) r.firstFlare = r.flare
            r.flare = { x: r.x, y: r.y, at: i + m.delay, angles: [] }
            const onward =
              advanced(s) && (r.x - 256) * r.dir < 55 && decide(g, s, 'slingshot') < 0.48
            if (!onward) r.dir *= -1
            r.x = clamp(r.x + r.dir * (s.early ? 114 : 151), 35, 477)
            r.y = advanced(s)
              ? intel(g, p)?.air > 0.32 || decide(g, s, 'orbit') < 0.26
                ? 221
                : 149
              : 163
            const aim = fireAt(r.flare, r)
            for (const offset of [0, 0.36, -0.36]) r.flare.angles.push(aim + offset)
            a.sound(g, 'warning', r.flare.x)
          }
          a.sound(g, 'select', r.x)
        }
      }
      if (advanced(s) && !m.rewind) {
        novaTick(g, s, r, p, a, i)
        if (p.hp) chordTick(g, s, e, r, p, i, a)
      }
      if (!p.hp) {
        r.out = true
        continue
      }
      for (const key of ['firstFlare', 'flare'])
        if (r[key] && i === r[key].at) {
          const k = r[key]
          a.burst(g, k.x, k.y, red, 8)
          if (dist(p, k) > 40)
            for (const theta of k.angles)
              bolt(g, a, k.x, k.y, theta, 224 * s.scale, 6).echoOf = r.id
          r[key] = null
        }
      const j = i - m.delay
      if (j < 0 || j >= r.frames.length) continue
      r.shade = r.frames[j]
      const ghost = r.shade
      if (r.tag === j) {
        r.caught = true
        r.nova = r.chord = null
        r.spark = null
        for (const b of g.enemy) if (b.echoOf === r.id) b.remove = true
        a.ring(g, r.x, r.y, 34, mint)
        a.burst(g, r.x, r.y, mint, 15)
        a.sound(g, 'slam', r.x)
        continue
      }
      // A short materialisation at the start lets a pilot get clear.
      if (j >= 6) {
        for (const q of living(g))
          if (q.id === r.id && dist(q, ghost) < 23 && !(r.hit & (1 << q.id))) {
            r.hit = (r.hit || 0) | (1 << q.id)
            a.hurt(g, q, ghost.x, force(s))
          }
      }
      if (ghost.fire) {
        // A flash on the silhouette precedes each replayed round.
        r.spark = {
          x: ghost.x,
          y: ghost.y,
          angle: ghost.angle,
          when: t + 0.38,
          returnFire: ghost.explosive && !r.burnt,
        }
      }
      if (r.spark && t >= r.spark.when) {
        const { x, y, angle } = r.spark
        if (r.spark.returnFire) backfire(g, e, r, p, a)
        else if (hypot(p.x - x, p.y - y) > 40) bolt(g, a, x, y, angle, 158 * s.scale).echoOf = r.id
        r.spark = null
      }
    }
    if (m.tracks.every((r) => r.caught || r.out)) m.end ??= i + 26
    // A trapped echo leaves harmless starlight. Only the uncaught
    // copies remain dangerous as they retrace their own footprints.
    if (i >= (m.end ?? m.length + m.delay)) {
      if (!m.rewind) {
        m.rewind = m.tracks
          .filter((r) => !r.out && r.frames.length)
          .map((r) => {
            const trail = r.frames.slice().reverse()
            return { trail, id: r.id, hit: 0, safe: !!r.caught }
          })
        m.back = i
        a.sound(g, 'warning', e.x)
      }
      const f = i - m.back
      for (const h of m.rewind) {
        const j = replayIndex(f, h.trail.length)
        h.at = j
        h.shade = h.trail[max(0, j)]
        if (h.safe || j < 0 || j >= h.trail.length) continue
        for (const q of living(g))
          if (q.id === h.id && dist(q, h.shade) < 25 && !(h.hit & (1 << q.id))) {
            h.hit |= 1 << q.id
            a.hurt(g, q, h.shade.x, force(s))
          }
      }
      if (f >= (m.rewind.every((h) => h.safe) ? 80 : 149)) {
        const caught = m.tracks.find((r) => r.caught)
        return caught && m.tracks.every((r) => r.caught || r.out) ? g.players[caught.id] : false
      }
      return
    }
  },
  cue(g, s) {
    const m = s.sky
    const ready = m.tracks.every((r) => r.tag != null || r.out)
    const late = m.frame >= m.length
    if (m.rewind?.every((h) => h.safe))
      return cue(g, 'ECHO TRAPPED', () => 'FIRE', 1 - (m.frame - m.back) / 80, mint)
    if (m.rewind)
      return cue(
        g,
        'DODGE THE REPLAY',
        (p) => {
          const near = m.rewind.some(
            (r) =>
              !r.safe &&
              r.id === p.id &&
              r.shade &&
              abs(p.x - r.shade.x) < 118 &&
              abs(p.y - r.shade.y) < 55,
          )
          return near && p.ground && m.frame > m.back + 32 ? 'JUMP' : 'FIRE'
        },
        (m.frame - m.back) / 54,
      )
    return cue(
      g,
      m.end ? 'ECHO TRAPPED' : ready || late ? 'OUTRUN YOUR ECHO' : 'TAG THE STAR',
      (p) => {
        const r = m.tracks.find((r) => p.id === r.id)
        if (!r || r.caught || r.out) return 'FIRE'
        if (r.nova && r.nova.due - m.frame < 30 && dist(p, r.nova) < r.nova.radius + 6) {
          if (p.ground && p.y <= r.nova.y + 8) return 'JUMP'
          return go(p.x < 86 ? 1 : p.x > 426 ? -1 : p.x - r.nova.x)
        }
        if (
          r.shade &&
          p.ground &&
          abs(p.x - r.shade.x) < 113 &&
          abs(r.shade.y - p.y) < 32 &&
          (r.shade.x - p.x) * r.dir > 0
        )
          return 'JUMP'
        if (!late && r.tag == null) {
          if (p.ground && p.y - r.y > 32 && abs(p.x - r.x) < 55) return 'JUMP'
          if (p.y < r.y - 27 && abs(p.x - r.x) < 65) return 'DROP'
          return go(r.x - p.x)
        }
        if (p.x < 50 || p.x > 462) return p.ground ? 'JUMP' : go(256 - p.x)
        return go(r.dir)
      },
      ((m.frame || 0) + 1) / (m.length + m.delay),
      m.end ? mint : cream,
    )
  },
  draw: constellation,
}
