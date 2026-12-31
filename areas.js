import { rect, line, disk, ring, dark, gold, mint, red, cream, label, clamp } from './ink.js'
import { pick, allBosses as bosses } from './catalog.js'
import { addFoe } from './run.js'
const { abs, cos, sin, min, max, hypot, PI } = Math
// The first opponent is the district's signature. The rest form its supporting cast.
export const casts = [
  ['bunker', 'hound', 'gunner', 'wasp', 'bull'],
  ['stitch', 'mole', 'hound', 'kite', 'spore'],
  ['geode', 'bull', 'mole', 'gunner', 'kite'],
  ['rotor', 'gunner', 'wasp', 'hound', 'bunker'],
  ['bunker', 'gunner', 'bull', 'mole', 'stitch'],
  ['jelly', 'wasp', 'kite', 'hound', 'rotor'],
  ['geode', 'bull', 'mole', 'wasp', 'bunker'],
  ['fox', 'hound', 'wasp', 'kite', 'wisp'],
  ['jelly', 'kite', 'mole', 'wasp', 'stitch'],
  ['spore', 'mole', 'stitch', 'hound', 'kite'],
  ['wisp', 'kite', 'wasp', 'fox', 'rotor'],
  ['geode', 'bunker', 'bull', 'gunner', 'mole'],
  ['rotor', 'wasp', 'hound', 'gunner', 'kite'],
  ['fox', 'wisp', 'mole', 'hound', 'gunner'],
]
export const tips = [
  'Cross the shield to hit its back.',
  'Break the repair beam at its source.',
  'Jump a rolling stone. Watch for chips.',
  'Cut live wires at either end.',
  'Flank the shield. Hit the medic.',
  'Duck inside the expanding ring.',
  'Jump before a rolling charge.',
  'Watch for a feint behind you.',
  'Ride bubble plumes to rise.',
  'Land on caps to fire spores.',
  'Fire through the star gates.',
  'Shoot through gems to split rounds.',
  'Catch wind on the striped lifts.',
  'Catch a leaf to launch a blade.',
]
const flyers = ['wasp', 'kite', 'rotor', 'wisp', 'jelly', 'stitch']
export function roster(g, n, group, sky = false) {
  let band = casts[g.scene] || casts[0]
  let home = band[0]
  let pool = sky ? band.filter((k) => flyers.includes(k)) : band.slice()
  if (sky) pool = [...new Set([...pool, 'kite', 'wasp', 'wisp', 'jelly'])]
  const result = []
  if ((group % 2 === 0 || g.scene >= 8) && pool.includes(home)) result.push(home)
  while (result.length < n) {
    const choices = pool.filter(
      (k) =>
        !result.includes(k) &&
        (!['stitch', 'bunker', 'rotor'].includes(k) ||
          !result.some((f) => ['stitch', 'bunker', 'rotor'].includes(f))),
    )
    const k = pick(
      g,
      choices.length ? choices : ['wasp', 'hound'].filter((x) => !sky || x === 'wasp'),
    )
    result.push(k)
  }
  return result
}
const layouts = [
  [
    [35, 171, 63],
    [132, 121, 76],
    [233, 79, 87],
    [354, 155, 74],
  ],
  [
    [27, 164, 90],
    [126, 89, 68],
    [246, 177, 76],
    [330, 112, 77],
  ],
  [
    [18, 120, 99],
    [175, 184, 77],
    [213, 79, 60],
    [337, 152, 87],
  ],
  [
    [32, 186, 86],
    [142, 133, 76],
    [226, 69, 97],
    [325, 183, 98],
  ],
  [
    [29, 161, 90],
    [158, 103, 63],
    [270, 171, 66],
    [339, 80, 88],
  ],
  [
    [17, 181, 73],
    [96, 127, 81],
    [196, 71, 64],
    [285, 109, 79],
    [365, 174, 59],
  ],
]
export function floorPlan(g, i, stock) {
  const regional = layouts[g.scene - 8]
  if (!regional || i % 2 === 1) return pick(g, stock)
  return (g.seed + i) % 4 === 0
    ? regional.map(([x, y, w]) => [448 - x - w, y, w]).reverse()
    : regional
}
export function setupArea(g) {
  g.flora = []
  g.birds = []
  g.cargoClock = 1.55
  if (bosses.includes(g.job)) return
  if (g.job === 'quarry') {
    g.total = 9
    for (let [i, [x, y]] of [
      [116, 124],
      [285, 196],
      [421, 91],
    ].entries()) {
      const e = addFoe(g, 'coil', x, y)
      e.ore = true
      e.max = e.hp = 145 + 6 * g.level
    }
  }
  if (g.job === 'pulse') {
    g.total = 18
    g.sweep = 0
  }
  if (g.job === 'convoy') {
    g.total = 6
    g.drops.push({ kind: 'key', x: 133, y: 132, t: 0, hp: 1, hoop: true })
  }
  for (let i = 0; i < Math.max(1, Math.floor(g.width / 448)); i++) {
    const start = i * 448
    let tiles = g.tiles.filter((t) => t.x >= start && t.x < start + 448 && t.y > 40)
    let pad = tiles.find((t) => t.y >= 115 && t.y <= 187) || tiles[0]
    if (!pad) continue
    const x = pad.x + pad.w / 2
    if (g.scene === 8) g.flora.push({ kind: 'bubble', x: start + 251 })
    if (g.scene === 9) pad.cap = true
    if (g.scene === 10)
      g.flora.push({ kind: 'portal', x: start + 112, y: 175, X: start + 330, Y: 93, cd: 0 })
    if (g.scene === 11)
      g.flora.push(
        { kind: 'prism', x, y: pad.y - 24, cd: 0 },
        { kind: 'prism', x: start + 270, y: 220, cd: 0 },
      )
    if (g.scene === 12) g.flora.push({ kind: 'wind', x: start + 225 })
    if (g.scene === 13) g.flora.push({ kind: 'leaf', x: start + 210, y: 74, seed: i, cd: 0 })
    if ((g.scene === 12 || g.job === 'airlift') && !g.arena && g.job !== 'bridge') {
      const key = g.gates[i]?.target
      const lift =
        g.job === 'airlift' ? tiles.find((t) => key.x >= t.x && key.x < t.x + t.w) || pad : pad
      lift.elevator = true
      lift.base = lift.y
      lift.phase = i * 0.9
      lift.amp = g.job === 'airlift' ? 43 : 26
      lift.keyX = g.job === 'airlift' ? key.x : null
      lift.home = clamp(lift.y, 64 + lift.amp, 197 - lift.amp)
    }
  }
}
export function motion(g) {
  if (g.job === 'convoy') {
    const o = g.drops.find((t) => t.hoop)
    if (o) {
      o.x = [132, 392, 85, 310, 438, 193][g.done] + 37 * sin(g.clock * 1.5)
      o.y = [146, 92, 195, 109, 161, 77][g.done] + 22 * sin(g.clock * 2.8)
    }
  }
  for (const t of g.tiles)
    if (t.elevator) {
      let y = t.home + t.amp * sin(g.clock * 1.7 + t.phase),
        d = y - t.y
      for (const p of g.players) if (p.stand === t && p.ground) p.y += d
      t.y = y
      if (t.keyX != null) {
        const key = g.drops.find((q) => q.kind === 'key' && q.x === t.keyX)
        if (key) key.y = y - 19
      }
    }
}
function wave(g, a, p, x, y, d = 15) {
  for (let i = 0; i < 6; i++)
    a.round(g, p, x, y, (i * PI) / 3, 261, d, 'spark', { smart: true, r: 3 })
  a.ring(g, x, y, 32, mint)
}
const ready = (z) => (z.kind === 'portal' || z.kind === 'prism') && z.cd <= 0
// Sidings can place prisms outside their home region. During a projectile
// pass a gate can go on cooldown, but none can become ready until areaTick.
export function canRefract(g) {
  return g.flora?.some(ready)
}
export const areaHooks = {
  kill(g, p, e, src, a) {},
  land(g, p, vy, a) {
    if (p.stand?.cap && vy > 74 && !(p.capCD > 0)) {
      p.capCD = 0.65
      wave(g, a, p, p.x, p.y, 19)
      a.sound(g, 'pickup', p.x)
    }
  },
  tick(g, p, u, a) {
    p.capCD = max(0, (p.capCD || 0) - a.dt)
  },
  travel(g, b, a) {
    if (b.refracted) return
    for (let z of g.flora || [])
      if (ready(z)) {
        // The exit is open at strictly less than 24 pixels. Entrances
        // include their rim. Check each end separately before measuring.
        const portal = z.kind === 'portal'
        const backwards = portal && abs(z.X - b.x) < 24 && hypot(z.X - b.x, z.Y - b.y) < 24
        const reach = portal ? 24 : 20
        if (!backwards && (abs(z.x - b.x) > reach || a.dist(z, b) > reach)) continue
        b.refracted = true
        z.cd = 0.25
        if (portal) {
          const x = backwards ? z.x : z.X,
            y = backwards ? z.y : z.Y
          a.ray(g, b.x, b.y, x, y)
          wave(g, a, b.p, x, y, 18)
        } else {
          for (let i = -2; i <= 2; i++)
            a.round(
              g,
              b.p,
              z.x,
              z.y,
              Math.atan2(b.vy, b.vx) + i * 0.52,
              410,
              16 + b.d * 0.22,
              'spark',
              { smart: true, r: 3 },
            )
          a.ring(g, z.x, z.y, 29, cream)
        }
      }
  },
}
export function freed(g, e, p, a) {
  if (e.cage) {
    g.birds.push({ x: e.x, y: e.y, t: 0.24, owner: p.id })
    a.pop(g, e.x, e.y - 19, 'FREE', mint)
  }
  if (e.ore)
    for (let j = -1; j <= 1; j++)
      g.drops.push({ kind: 'ore', t: 0, x: e.x + j * 36, y: e.y - 8, vy: -115 - 22 * j })
}
export function areaTick(g, living, a) {
  if (g.job === 'rookery') {
    for (let n of g.foes)
      if (n.nest && n.hp > 0 && a.inside(g, n)) {
        n.hatch -= a.dt
        if (n.hatch <= 0) {
          let child = addFoe(g, n.hatchType, n.x - 19, n.y + 18)
          child.warn = 0.56
          n.hatch = 2.35
          a.ring(g, n.x, n.y, 32, red)
        }
      }
  }
  if (g.job === 'pulse') {
    g.done = Math.floor(g.clock)
    const phase = g.clock % 3
    const lane = [227, 149, 227, 82, 170, 227][Math.floor(g.clock / 3)]
    if (!replacedWave(g) && phase > 1.3 && phase < 1.55)
      for (let p of living) if (abs(p.y - lane) < 20) a.hurt(g, p, 252, 1, 'Pulse')
  }
  for (const b of g.birds || []) {
    const i = g.birds.indexOf(b),
      p = g.players[b.owner]?.hp ? g.players[b.owner] : living[0]
    b.x += (p.x - 22 * (1 + i) * p.face - b.x) * 0.093
    b.y += (p.y - 24 + sin(7 * g.clock + i) * 6 - b.y) * 0.096
    if ((b.t -= a.dt) <= 0) {
      let target = a.nearest(g, b, 328)
      if (target) {
        b.t = 0.86
        a.round(g, p, b.x, b.y, a.angle(b, target), 390, 27, 'spark', { smart: true, r: 3 })
      }
    }
  }
  for (const z of g.flora || []) {
    if (z.cd) z.cd = max(0, z.cd - a.dt)
    if (z.x < g.cam - 290 || z.x > g.cam + 540) continue
    for (let p of living) {
      if (
        z.kind === 'bubble' &&
        abs(z.x - p.x) < 22 &&
        p.y > 69 &&
        !p.ground &&
        !p.slam &&
        p.vy > -176
      )
        p.vy -= 10.7
      if (z.kind === 'wind' && abs(z.x - p.x) < 27 && p.y > 40) {
        p.boost = max(p.boost, 0.48)
        for (const b of g.enemy) if (abs(b.x - z.x) < 26) b.vy -= 6
      }
      if (z.kind === 'leaf') {
        z.x = z.seed * 448 + 217 + 101 * sin(g.clock * 1.85 + z.seed)
        z.y = 61 + ((g.clock * 59 + z.seed * 68) % 172)
        if (z.cd <= 0 && a.dist(p, z) < 29) {
          z.cd = 2.7
          a.sound(g, 'pickup', p.x)
          a.ring(g, p.x, p.y, 33, gold)
          for (let i of [-1, 1])
            a.round(g, p, p.x, p.y, i > 0 ? 0 : PI, 392, 83, 'saw', {
              r: 11,
              through: 9,
              boomer: true,
            })
        }
      }
    }
  }
}
function replacedWave(g) {
  return (g.replacedPulse && g.clock < 3) ||
    (g.clock === 0 && g.siding?.id === 'bells') ||
    g.siding?.approach?.wave === Math.floor(g.clock / 3)
}
export function drawArea(c, g, t) {
  for (let tile of g.tiles)
    if (tile.x < g.cam + 530 && tile.x + tile.w > g.cam - 23) {
      let { x, y, w } = tile
      if (tile.cap) {
        rect(c, x + 2, y - 4, w - 4, 5, '#841a55')
        for (let i = 6; i < w - 5; i += 11) {
          disk(c, x + i, y - 4, 4, '#ff559e')
          rect(c, x + i - 2, y - 7, 4, 2, cream)
        }
        rect(c, x + 3, y - 1, w - 6, 2, mint)
      }
      if (tile.elevator) {
        for (let j = -tile.amp; j <= tile.amp; j += 7)
          rect(c, x + w / 2, tile.home + j, 2, 3, cream)
        for (let k = 0; k < w - 2; k += 9) line(c, x + k, y + 1, x + k + 3, y + 4, mint, 2)
      }
    }
  for (let z of g.flora || []) {
    let { x, y } = z
    if (x < g.cam - 290 || x > g.cam + 548) continue
    if (z.kind === 'bubble' || z.kind === 'wind') {
      const wind = z.kind === 'wind'
      rect(c, x - 20, 60, 40, 183, '#74f3fe21')
      for (let i = 0; i < 15; i++) {
        const X = x + sin(i * 9.8 + t) * 16,
          Y = 237 - ((i * 61 + t * (wind ? 240 : 70)) % 177)
        if (wind) line(c, X, Y, X + 3, Y - 11, '#93eeeb')
        else ring(c, X, Y, 2 + (i % 4), '#9dedf9')
      }
      for (let k of [-17, 0, 17]) {
        line(c, x - 6, 136 + k, x, 131 + k, mint, 2)
        line(c, x, 131 + k, x + 6, 136 + k, mint, 2)
      }
    }
    if (z.kind === 'portal')
      for (const [X, Y] of [
        [x, y],
        [z.X, z.Y],
      ]) {
        const col = z.cd > 0 ? cream : '#d5abff'
        ring(c, X, Y, 19, dark, 3)
        ring(c, X, Y, 19, col)
        for (let i = 0; i < 4; i++)
          disk(c, X + cos((i * PI) / 2 + t * 3) * 19, Y + sin((i * PI) / 2 + t * 3) * 19, 2, cream)
      }
    if (z.kind === 'prism')
      for (let s of [-1, 1])
        for (let d of [-1, 1]) {
          line(c, x, y + d * 13, x + s * 8, y, dark, 4)
          line(c, x + 1, y + d * 13 + 1, x + s * 8 + 1, y + 1, z.cd ? cream : mint, 2)
        }
    if (z.kind === 'leaf' && !z.cd) {
      ring(c, x, y, 11 + Math.round(2 * sin(t * 5)), gold)
      for (let j = -1; j <= 1; j++) line(c, x, y + 5, x + j * 6, y - 5 + abs(j) * 3, '#ff5c31', 3)
      line(c, x, y + 6, x, y - 5, cream)
    }
  }
  for (let [i, b] of (g.birds || []).entries()) {
    const { x, y } = b
    disk(c, x, y, 6, dark)
    disk(c, x, y, 4, gold)
    rect(c, x + 1, y - 3, 3, 3, dark)
    rect(c, x + 4, y, 5, 2, cream)
    line(c, x - 2, y, x - 9, y + sin(t * 24 + i) * 6, dark, 4)
    line(c, x - 2, y, x - 9, y + sin(t * 24 + i) * 6, mint, 2)
  }
  if (g.job === 'convoy')
    for (let b of g.drops)
      if (b.hoop) {
        // Keep the flight path open. The rim follows the 23px pickup radius.
        const { x, y } = b
        ring(c, x - 2, y - 2, 21, dark, 5)
        ring(c, x - 1, y - 1, 21, mint, 3)
        ring(c, x, y, 22, cream)
        const inset = 12 + Math.round(2 * sin(5 * t))
        for (const side of [-1, 1]) {
          const edge = x + side * 19, tip = x + side * inset
          for (const end of [-1, 1]) line(c, edge - 2, y + end * 5 - 2, tip - 2, y - 2, dark, 5)
          for (const end of [-1, 1]) line(c, edge - 1, y + end * 5 - 1, tip - 1, y - 1, gold, 3)
        }
      }
  // A direct entry into Dead Ringer can start before the stage clock
  // reaches 18. Job hazards have already stopped when the keeper arrives.
  if (g.job === 'pulse' && !g.guardian && g.clock < 18 && !replacedWave(g)) {
    const phase = g.clock % 3,
      lane = [227, 149, 227, 82, 170, 227][Math.floor(g.clock / 3)]
    if (phase < 1.3)
      for (let x = 0; x < 512; x += 15) rect(c, x, lane, 9, 3, phase > 1 ? red : gold)
    else if (phase < 1.55) {
      rect(c, 0, lane - 14, 512, 28, '#fa3549aa')
      rect(c, 0, lane - 2, 512, 5, cream)
    }
  }
}
export function drawObjective(c, e, t) {
  if (e.cage) {
    rect(c, -15, -15, 31, 30, dark)
    disk(c, 0, -1, 7, gold)
    rect(c, -4, -4, 3, 2, dark)
    rect(c, -9, -1, 7, 3, cream)
    for (let i = -12; i <= 12; i += 6) rect(c, i, -13, 2, 26, '#70a6c6')
    for (let y of [-15, 11]) rect(c, -15, y, 31, 3, mint)
  } else if (e.nest) {
    for (let j = 0; j < 6; j++) disk(c, cos((j * PI) / 3) * 9, sin((j * PI) / 3) * 9, 7, dark)
    disk(c, 0, 0, 12, e.hatch < 0.5 ? red : '#d05586')
    ring(c, 0, 0, 11, cream)
    disk(c, 0, 0, 4 + Math.round(2 * sin(t * 10)), gold)
  } else if (e.ore) {
    for (let i of [0, 1, -1]) {
      let x = i * 9
      line(c, x, -13 + abs(i) * 6, x / 2, 10, dark, 7)
      line(c, x + 1, -12 + abs(i) * 6, x / 2 + 1, 9, gold, 4)
      rect(c, x + 1, -12 + abs(i) * 6, 4, 4, cream)
    }
  }
}
