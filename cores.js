import { rect, line, disk, ring, dark, mint, cream, gold, red, clamp, R } from './ink.js'
import { drawHero } from './actors.js'

// The root of each tree is a loadout choice. Each part is a distinct rule.
const root = (id, name, description) => [name, description, 'core', id, null]
const part = (id, name, description, need = null) => [name, description, 'core', id, need]
const wing = 'cr_wing',
  saber = 'cr_saber',
  turret = 'cr_turret',
  echo = 'cr_echo',
  pack = 'cr_pack',
  well = 'cr_void'
export const cores = {
  [wing]: root(wing, 'Barnstorm', 'Rain bombs. Hold jump to climb.'),
  [saber]: root(saber, 'Riposte', 'Fire to slash and parry for 3 seconds.'),
  [turret]: root(turret, 'Gunner', 'Plant a cannon that picks off foes.'),
  [echo]: root(echo, 'Rewind', 'Go back 1.5s. A ghost replays shots.'),
  [pack]: root(pack, 'Salvager', 'Raise a drone crew from recent kills.'),
  [well]: root(well, 'Gravity well', 'Pull foes and bullets into a vortex.'),
}
export const coreParts = {
  cr_carpet: part(wing, 'Split fins', 'Bombs fork left and right.'),
  cr_tail: part(wing, 'Tail gun', 'Chase off pursuers with tail fire.'),
  cr_skids: part(wing, 'Hard landing', 'The first touchdown blasts the deck.'),
  cr_flare: part(wing, 'Chaff', 'Split bombs also release decoy flares.', 'cr_carpet'),
  cr_burner: part(wing, 'Napalm', 'Leave fire where bombs touch down.', 'cr_carpet'),
  cr_escort: part(wing, 'Wingman', 'Add a forward gun that hunts flyers.', 'cr_tail'),
  cr_skip: part(wing, 'Touch and go', 'Jump on landing to bomb for 1s more.', 'cr_skids'),

  cr_wake: part(saber, 'Air cutter', 'Each swing sends a wave ahead.'),
  cr_guard: part(saber, 'Crossguard', 'Parry in all directions.'),
  cr_combo: part(saber, 'Third strike', 'Every third slash spins a full turn.'),
  cr_return: part(saber, 'Reverse edge', 'Waves return and cut a second time.', 'cr_wake'),
  cr_duel: part(saber, 'Quick draw', 'The first parry launches a second wave.', 'cr_wake'),
  cr_counter: part(saber, 'Counterpoint', 'Parrying triggers a ring of blades.', 'cr_guard'),
  cr_storm: part(saber, 'Blade storm', 'Spin to call lightning on nearby foes.', 'cr_combo'),

  cr_tread: part(turret, 'Tank treads', 'Your cannon chases you down the track.'),
  cr_blind: part(turret, 'Flash plate', 'Cannon absorbs three enemy rounds.'),
  cr_battery: part(turret, 'Linked belts', 'Fire near the cannon for burst fire.'),
  cr_mortar: part(turret, 'Mortar mount', 'Cannon marks targets for shelling.', 'cr_tread'),
  cr_ram: part(turret, 'Dozer', 'Moving cannon runs over enemies.', 'cr_tread'),
  cr_scrap: part(turret, 'Spent brass', 'Cannon turns absorbed shots to scrap.', 'cr_blind'),
  cr_grid: part(turret, 'Arc fence', 'A live wire links you to the cannon.', 'cr_battery'),

  cr_patch: part(echo, 'Undo', 'Rewind can undo one recent wound.'),
  cr_reverse: part(echo, 'Two takes', 'A second ghost plays in reverse.'),
  cr_print: part(echo, 'Carbon copy', 'Ghost shots make a second afterimage.'),
  cr_phase: part(echo, 'Slip time', 'Rewind stops enemy bullets for 1s.', 'cr_patch'),
  cr_debt: part(echo, 'Payback', 'A healed wound triggers a blast.', 'cr_patch'),
  cr_splice: part(echo, 'Splice', 'Ghosts cut enemies caught between them.', 'cr_reverse'),
  cr_final: part(echo, 'Final cut', 'Each fading ghost fires a last salvo.', 'cr_print'),

  cr_brood: part(pack, 'Hatchery', 'New kills add drones up to six.'),
  cr_dive: part(pack, 'Dive team', 'Drones blitz marked enemies.'),
  cr_screen: part(pack, 'Flying V', 'Crew flies in front to block fire.'),
  cr_junk: part(pack, 'Junk dealer', 'Crew kills pay two extra scrap.', 'cr_brood'),
  cr_queen: part(pack, 'Aviary', 'At four drones, summon a beam gun.', 'cr_brood'),
  cr_hive: part(pack, 'Bee sting', 'Each dive plants a delayed charge.', 'cr_dive'),
  cr_stars: part(pack, 'Starburst', 'Blocking fire launches a countershot.', 'cr_screen'),

  cr_halo: part(well, 'Event horizon', 'Caught rounds become orbiting saws.'),
  cr_tide: part(well, 'Tidal drag', 'The vortex follows your movement.'),
  cr_frost: part(well, 'Cold front', 'Chill enemies in the outer ring.'),
  cr_nova: part(well, 'Stellar Flare', 'Fire captured rounds on collapse.', 'cr_halo'),
  cr_disk: part(well, 'Accretion', 'Hits near the well add saws up to six.', 'cr_halo'),
  cr_boost: part(well, 'Slingshot', 'Jump near the vortex to launch ahead.', 'cr_tide'),
  cr_comet: part(well, 'Comet trail', 'Cold enemies shed shards on death.', 'cr_frost'),
}
const { PI, sin, cos, atan2, max, min, abs, hypot } = Math
const blue = '#83dafa',
  pink = '#ff8ba2',
  violet = '#cc94ff'
const cooldown = { [wing]: 5.8, [saber]: 6.4, [turret]: 7.5, [echo]: 5, [pack]: 8, [well]: 6.5 }
const accent = {
  [wing]: gold,
  [saber]: pink,
  [turret]: mint,
  [echo]: blue,
  [pack]: '#ffa64d',
  [well]: violet,
}
const stamps = {
  [wing]: [
    '....###....',
    '...#waw#...',
    '...#aaa#...',
    '..#aa#aa#..',
    '.#waawaaw#.',
    '#awwa#awwa#',
    '#attawatta#',
    '###attat###',
    '..###t###..',
    '....#w#....',
    '.....#.....',
  ],
  [saber]: [
    '.........##',
    '........#w#',
    '.......#wa#',
    '......#wa#.',
    '..##.#wa#..',
    '..#w#wa#...',
    '...#aw#....',
    '..#t#aw#...',
    '.#wt.###...',
    '#at#.......',
    '###........',
  ],
  [turret]: [
    '...........',
    '.......####',
    '..####.#wa#',
    '.#waa##wat#',
    '.#aatwwtt#.',
    '.#att###...',
    '##tttt###..',
    '#aaaaaaa#..',
    '#twt#twt#..',
    '#########..',
    '...........',
  ],
  [echo]: [
    '....###....',
    '..##waw##..',
    '.#wa#a#wa#.',
    '#aa##a##aa#',
    '#a#.#w#.#a#',
    '#a#.#aa##a#',
    '#a##.##w#a#',
    '#a##...#aa#',
    '.#t#...#t#.',
    '##at###t#..',
    '#####.##...',
  ],
  [pack]: [
    '..##...##..',
    '.#aa#.#aa#.',
    '#aaa###aaa#',
    '##ta#w#at##',
    '.#ttaaatt#.',
    '.#wawwaww#.',
    '.#ttaaatt#.',
    '..#t###t#..',
    '.#a#.w.#a#.',
    '.#.#...#.#.',
    '...........',
  ],
  [well]: [
    '...#####...',
    '..#awwwa#..',
    '.#ta###aw#.',
    '#tt#...#aw#',
    '#at#..#ta##',
    '##ta##at###',
    '##wat###aa#',
    '#tw#...#ta#',
    '.#wa###at#.',
    '..#awwta#..',
    '...#####...',
  ],
}
export function drawCore(c, id, x, y, t = 0) {
  const group = cores[id] ? id : coreParts[id]?.[3]
  if (!group) return
  const colors = { '#': dark, t: '#655176', a: accent[group], w: cream }
  for (let j = 0; j < 11; j++) {
    const s = stamps[group][j]
    for (let i = 0; i < s.length; i++)
      if (s[i] !== '.')
        rect(
          c,
          x - 11 + i * 2,
          y - 11 + j * 2,
          2,
          2,
          s[i] === 'a' && Math.floor(13 * t) % 54 === i + j ? cream : colors[s[i]],
        )
  }
}

// All state belongs to one pilot, even when two players carry the same core.
function state(id) {
  return {
    id,
    age: 0,
    life: 0,
    bombs: [],
    fire: [],
    flares: [],
    skip: 0,
    history: [],
    ghosts: [],
    helpers: [],
    scrap: [],
    shells: [],
    bursts: [],
    seeds: [],
    order: 0,
    queen: 0,
  }
}
function secondary(p) {
  return p.second !== p.core && cores[p.second] ? p.second : undefined
}
function reset(p) {
  const second = secondary(p)
  p.coreMax = max(cooldown[p.core] || 0, cooldown[second] || 0)
  p.coreCD = 0
  p.coreState = cores[p.core] ? state(p.core) : null
  p.secondState = second ? state(second) : null
}
function eachCore(p, fn) {
  if (p?.coreState) fn(p.coreState)
  if (p?.secondState) fn(p.secondState)
}
export const coreHooks = {
  stage(g) {
    for (let p of g.players) reset(p)
  },
  tick(g, p, u, api) {
    if (!cores[p.core]) return
    if (p.coreState?.id !== p.core || p.secondState?.id !== secondary(p)) reset(p)
    p.coreCD = max(0, p.coreCD - api.dt)
    const launch = u.special && p.coreCD <= 1e-6
    if (launch) {
      p.coreCD = p.coreMax
      p.usedCore = true
      g.casts = (g.casts || 0) + 1
      api.sound(g, p.core === pack ? 'whistle' : p.core === turret ? 'slam' : 'dash', p.x)
    }
    // Rewind changes the pilot's position. Resolve it before the paired launch.
    if (p.secondState?.id === echo) {
      tick(g, p, u, api, p.secondState, launch)
      tick(g, p, u, api, p.coreState, launch)
    } else eachCore(p, (s) => tick(g, p, u, api, s, launch))
  },
  jump(g, p, api) {
    eachCore(p, (s) => {
      if (s.id === wing && s.skip > 0) {
        s.life += 1
        s.skip = 0
        s.skipped = true
        api.burst(g, p.x, p.y, gold)
      }
      if (s.id === well && s.life > 0 && g.m.cr_boost && api.dist(s, p) < 135) {
        p.vx = p.face * max(325, abs(p.vx))
        p.vy = min(p.vy, -330)
        p.cut = true
        api.effect(g, 'zip', p.x, p.y, mint, 1, 0.16, p.x + p.vx * 0.18, p.y - 27)
      }
    })
  },
  after(g, p, u, api) {
    eachCore(p, (s) => after(g, p, u, api, s))
  },
  fire(g, p, info, api) {
    eachCore(p, (s) => fire(g, p, info, api, s))
  },
  shot(g, p, b) {
    const s =
      p.coreState?.id === echo ? p.coreState : p.secondState?.id === echo ? p.secondState : null
    // Save values only. A live bullet contains a reference back to its owner.
    if (!s?.pending || s.pending.shots.length >= 16) return
    const { kind, r, through, banks, smart, boomer, gravity, life } = b
    s.pending.shots.push({
      x: b.x - p.x,
      y: b.y - p.y,
      dir: atan2(b.vy, b.vx),
      v: hypot(b.vx, b.vy),
      d: b.d * 0.64,
      kind,
      props: { r, through, banks, smart, boomer, gravity, life, source: echo },
    })
  },
  kill(g, p, e, src, api) {
    eachCore(p, (s) => kill(g, p, e, src, api, s))
  },
  hit(g, b, e, api) {
    eachCore(b.p, (s) => hit(g, b, e, api, s))
  },
  draw(c, g, t) {
    for (let p of g.players) if (p.hp > 0) eachCore(p, (s) => draw(c, g, p, t, s))
  },
}
function tick(g, p, u, a, s, launch) {
  if (launch) {
    s.age = 0
    a.ring(g, p.x, p.y, s === p.coreState ? 26 : 37, accent[s.id])
  }
  s.life = max(0, s.life - a.dt)
  if (s.id === wing) fly(g, p, s, a, launch, u)
  if (s.id === saber) fence(g, p, s, a, launch, u.angle)
  if (s.id === turret) operate(g, p, s, a, launch)
  if (s.id === echo) rewind(g, p, s, a, launch)
  if (s.id === pack) command(g, p, s, a, launch)
  if (s.id === well) implode(g, p, s, a, launch)
  s.wasDown = p.ground
  s.age += a.dt
}
function after(g, p, u, a, s) {
  if (p.hp <= 0) return
  if (s.id === wing) {
    if (s.airborne && p.ground && !s.wasDown) {
      s.airborne = false
      if (g.m.cr_skids) {
        a.explosion(g, p, p.x, p.y + 8, 74, 55)
        if (g.m.cr_skip && !s.skipped) s.skip = 0.26
      }
    }
    s.skip = max(0, s.skip - a.dt)
  } else if (s.id === echo) {
    s.history.push({
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      angle: p.angle,
      fire: s.pending || null,
      ground: p.ground,
      hp: p.hp,
    })
    s.pending = null
    if (s.history.length > 90) s.history.shift()
  }
}
function fire(g, p, b, a, s) {
  if (b.echo) return
  if (s.id === saber && s.life > 0 && s.arc <= 0) slash(g, p, s, a, b.a)
  if (s.id === turret && g.m.cr_battery && s.life > 0 && a.dist(s, p) <= 134) {
    s.bursts.push({ x: p.x, y: p.y, a: b.a, d: clamp(b.d * 0.7, 8, 38), t: 0.106 })
  }
  if (s.id === echo)
    s.pending = {
      dir: b.a,
      d: clamp(b.d * Math.sqrt(b.n) * 0.69, 7, 54),
      v: clamp(b.v, 350, 900),
      shots: [],
    }
}
function hit(g, b, e, a, s) {
  if (s.id === well && s?.life > 0 && g.m.cr_disk && s.orbs < 6 && a.dist(e, s) < 110) {
    s.orbs++
    a.burst(g, e.x, e.y, violet, 3)
  }
}
function kill(g, p, e, src, a, s) {
  if (!p || p.hp <= 0 || e.object) return
  if (s.id === pack) {
    if (g.m.cr_junk && src === pack) {
      g.scrap += 2
      a.pop(g, e.x, e.y - 12, '+2', gold)
    }
    s.scrap.push({ x: e.x, y: e.y, t: g.clock })
    if (s.scrap.length > 2) s.scrap.shift()
    if (g.m.cr_brood && s.life > 0 && s.helpers.length < 6) addDrone(g, s, e.x, e.y, a)
  }
  if (s.id === well && e.ice > 0 && g.m.cr_comet) {
    for (let i = 0; i < 5; i++)
      a.round(g, p, e.x, e.y, (2 * PI * i) / 5, 340, 14, 'spark', { r: 3 })
  }
}
function target(g, q, r, a, filter = () => true) {
  const valid = (e) => !(e.warn > 0) && !(g.brake && e.kind === 'boss') && filter(e)
  return a.nearest(g, q, r, (e) => !e.object && valid(e)) || a.nearest(g, q, r, valid)
}
function each(g, a, fn) {
  for (let e of g.foes)
    if (e.hp > 0 && !(e.warn > 0) && a.inside(g, e) && !(g.brake && e.kind === 'boss')) fn(e)
}
// Distance from the center of an enemy to a finite beam.
function tripwire(g, p, start, end, a, dmg, src, col) {
  const dx = end.x - start.x,
    dy = end.y - start.y
  if (dx * dx + dy * dy < 4) return
  a.ray(g, start.x, start.y, end.x, end.y, col)
  each(g, a, (e) => {
    const t = clamp(((e.x - start.x) * dx + (e.y - start.y) * dy) / (dx * dx + dy * dy), 0, 1)
    if (hypot(e.x - start.x - t * dx, e.y - start.y - t * dy) < e.r + 3) a.damage(g, e, dmg, p, src)
  })
}

// Barnstorm. Bombs keep their launch momentum and fall all the way to the deck.
function fly(g, p, s, a, launch, u) {
  const m = g.m,
    dt = a.dt
  if (launch) {
    s.life = 2.1
    s.airborne = true
    s.skipped = false
    s.skip = 0
    s.next = 0
    s.gun = 0
    p.vy = min(p.vy, -300)
    p.cut = true
    p.ground = false
    p.coyote = 0
    p.slam = false
    a.burst(g, p.x, p.y, gold)
  }
  if (s.life > 0) {
    // Lift cancels gravity while climbing. Preserve gun impulses in either direction.
    if (!p.slam && !p.dash && !p.ground) {
      if (u.hold && p.vy > -185) {
        p.vy -= 12
        p.cut = true
      } else if (!u.down && p.vy > 0 && p.vy < 125) p.vy -= 5.35
    }
    s.next -= dt
    if (s.next <= 0) {
      s.next = 0.31
      for (const n of m.cr_carpet ? [-1, 1] : [0]) {
        s.bombs.push({
          x: p.x + 5 * n,
          y: p.y + 4,
          vx: clamp(p.vx * 0.4, -90, 90) + n * 74,
          vy: 185,
        })
      }
      if (m.cr_flare) s.flares.push({ x: p.x, y: p.y, t: 0.78 })
    }
    s.gun -= dt
    if (m.cr_tail && s.gun <= 0) {
      s.gun = 0.42
      const pursuer = target(g, p, 240, a, (e) => (e.x - p.x) * p.face < 0)
      a.round(g, p, p.x, p.y, pursuer ? a.angle(p, pursuer) : p.face > 0 ? PI : 0, 440, 28)
      const flyer = m.cr_escort && target(g, p, 395, a, (e) => e.fly || e.y < p.y - 18)
      if (flyer) a.round(g, p, p.x, p.y, a.angle(p, flyer), 487, 34, 'spark', { smart: true })
    }
  }
  for (const b of s.bombs) {
    b.vy += dt * 520
    b.x += dt * b.vx
    b.y += dt * b.vy
    if (b.x < g.cam - 18 || b.x > g.right + 16) {
      b.done = true
      continue
    }
    if (b.y < 239 && !target(g, b, 4, a)) continue
    const y = min(b.y, 240)
    a.explosion(g, p, b.x, y, 39, m.cr_carpet ? 24 : 36)
    if (m.cr_burner) s.fire.push({ x: b.x, y, t: 1.38, count: 0.14 })
    b.done = true
  }
  s.bombs = s.bombs.filter((b) => !b.done)
  for (const b of s.fire) {
    b.t -= dt
    b.count -= dt
    if (b.count <= 0) {
      b.count = 0.245
      each(g, a, (e) => {
        if (a.dist(b, e) < e.r + 17) a.damage(g, e, 7, p, wing)
      })
    }
  }
  s.fire = s.fire.filter((b) => b.t > 0)
  for (const f of s.flares) {
    f.t -= dt
    f.y += dt * 44
    for (const b of g.enemy) {
      if (!b.remove && a.dist(f, b) < 42) {
        b.remove = true
        f.t = 0
        a.ring(g, b.x, b.y, 17, gold)
        break
      }
    }
  }
  s.flares = s.flares.filter((b) => b.t > 0)
}

// Riposte. Timing the shot lets the cutting edge double as a parry.
function inArc(p, e, s, a) {
  return s.spin || a.dist(p, e) < 15 || cos(a.angle(p, e) - s.aim) >= 0.02
}
function slash(g, p, s, a, aim) {
  s.arc = 0.178
  s.aim = aim
  s.spin = !!g.m.cr_combo && s.swings % 3 === 2
  s.swings++
  s.shock = true
  a.sound(g, s.spin ? 'kick' : 'dash', p.x)
  each(g, a, (e) => {
    if (a.dist(p, e) < e.r + 54 && inArc(p, e, s, a)) a.damage(g, e, s.spin ? 56 : 39, p, saber)
    if (g.m.cr_storm && s.spin && a.dist(p, e) < e.r + 116) {
      a.ray(g, e.x - 17, g.ceiling, e.x, e.y, blue)
      a.damage(g, e, 26, p, saber)
    }
  })
  if (g.m.cr_wake) wave(g, p, s, a)
  reflect(g, p, s, a)
}
function wave(g, p, s, a) {
  a.round(g, p, p.x, p.y, s.aim, 363, 21, 'saw', {
    r: 8,
    through: 3,
    boomer: !!g.m.cr_return,
    life: 0.82,
  })
}
function fence(g, p, s, a, launch, aim) {
  if (launch) {
    s.life = 3
    s.swings = 0
    s.parried = false
    const e = target(g, p, 89, a)
    slash(g, p, s, a, aim ?? (e ? a.angle(p, e) : p.angle))
    return
  }
  if (!s.arc) return
  s.arc = max(0, s.arc - a.dt)
  if (s.arc > 0) reflect(g, p, s, a)
}
function reflect(g, p, s, a) {
  for (let b of g.enemy) {
    if (b.remove || a.dist(p, b) > 53 || (!g.m.cr_guard && !inArc(p, b, s, a))) continue
    b.remove = true
    const e = target(g, p, 365, a)
    a.round(g, p, b.x, b.y, e ? a.angle(b, e) : atan2(-b.vy, -b.vx), 473, 44, 'spark', {
      smart: true,
      r: 3,
    })
    a.ring(g, b.x, b.y, 22, pink)
    a.sound(g, 'chain', p.x, 3)
    if (g.m.cr_duel && !s.parried) wave(g, p, s, a)
    if (g.m.cr_counter && s.shock) {
      for (let k = 0; k < 8; k++)
        a.round(g, p, p.x, p.y, (k * PI) / 4, 330, 15, 'saw', { r: 4, life: 0.43 })
      s.shock = false
    }
    s.parried = true
  }
}

// Gunner. Park a gun where it can sustain a crossfire or stay close to it.
function operate(g, p, s, a, launch) {
  const m = g.m,
    dt = a.dt
  if (launch) {
    s.life = 5.2
    s.x = clamp(p.x - p.face * 18, g.left + 9, g.right - 9)
    let floor = 244
    if (!m.cr_tread)
      for (const t of g.tiles)
        if (s.x >= t.x - 5 && s.x <= t.x + t.w + 5 && p.y <= t.y && t.y < floor) floor = t.y
    s.y = floor - 11
    s.next = 0
    s.aim = p.angle
    s.recoil = 0
    s.armor = 3
    s.heavy = 0.45
    s.hit = 0
    s.link = 0
    a.burst(g, s.x, s.y, gold, 6)
  }
  if (s.life > 0) {
    let vx = 0
    if (m.cr_tread) {
      vx = clamp((p.x - p.face * 27 - s.x) * 5, -242, 242)
      s.x = clamp(s.x + vx * dt, g.left + 9, g.right - 9)
      s.hit -= dt
      if (m.cr_ram && abs(vx) > 27 && s.hit <= 0) {
        const e = target(g, s, 13, a)
        if (e) {
          a.damage(g, e, 44, p, turret)
          s.hit = 0.23
          a.burst(g, e.x, e.y, gold)
        }
      }
    } else if (s.x < g.cam - 11) s.life = 0
    const e = target(g, s, 379, a)
    s.next -= dt
    s.heavy -= dt
    s.link -= dt
    s.recoil = max(0, s.recoil - dt * 9)
    if (e) {
      s.aim = a.angle(s, e)
      if (s.next <= 0) {
        s.recoil = 1
        s.next = 0.38
        a.round(g, p, s.x, s.y, s.aim, 544, 24, 'spark', { r: 3 })
        a.effect(g, 'muzzle', s.x + cos(s.aim) * 14, s.y + sin(s.aim) * 14, gold, s.aim, 0.07)
        a.sound(g, 'shoot', s.x)
      }
      if (m.cr_mortar && s.heavy <= 0) {
        s.heavy = 1.36
        s.shells.push({ x: e.x, y: e.y, t: 0.42 })
      }
    }
    if (m.cr_grid && a.dist(p, s) <= 134 && s.link <= 0) {
      s.link = 0.18
      tripwire(g, p, s, p, a, 15, turret, mint)
    }
    if (m.cr_blind && s.armor > 0)
      for (let b of g.enemy)
        if (!b.remove && a.dist(s, b) < 35 && s.armor > 0) {
          s.armor--
          b.remove = true
          a.ring(g, b.x, b.y, 14, mint)
          if (m.cr_scrap) {
            g.scrap++
            a.pop(g, b.x, b.y, '+1', gold)
          }
        }
  }
  for (let b of s.bursts) {
    b.t -= dt
    if (b.t <= 0) a.round(g, p, b.x, b.y, b.a, 520, b.d, 'spark', { r: 3 })
  }
  for (let b of s.shells) {
    b.t -= dt
    if (b.t <= 0) {
      a.ray(g, b.x, g.ceiling, b.x, b.y, gold)
      a.explosion(g, p, b.x, b.y, 61, 61)
    }
  }
  s.bursts = s.bursts.filter((b) => b.t > 0)
  s.shells = s.shells.filter((b) => b.t > 0)
}

// Rewind. Only the pilot's path and trigger pulls are recorded, so a replay
// cannot re-award scrap, duplicate pickups or restore dead enemies.
function rewind(g, p, s, a, launch) {
  const m = g.m
  if (launch) {
    s.life = 1.5
    const from = { x: p.x, y: p.y }
    const tape = s.history.slice()
    const past = tape[0] || {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      angle: p.angle,
      hp: p.hp,
      ground: p.ground,
    }
    const missing = 90 - tape.length
    if (missing) tape.unshift(...Array(missing).fill({ ...past, fire: null }))
    s.ghosts = [{ tape }]
    if (m.cr_reverse) s.ghosts.push({ tape: tape.slice().reverse() })
    s.silent = !tape.some((r) => r.fire)
    s.frame = 0
    s.history = []
    p.x = clamp(past.x, g.left, g.right)
    p.y = clamp(past.y, g.ceiling, 234)
    // A camera or gate clamp may have moved us off the recorded platform.
    // Only reattach to a floor that still exists at the destination.
    const gap = g.gaps.some((v) => p.x > v.x + 3 && p.x < v.x + v.w - 3)
    const floor =
      past.ground &&
      g.tiles.find((v) => p.x > v.x - 4 && p.x < v.x + v.w + 4 && abs(p.y + 10 - v.y) < 0.1)
    p.vx = past.vx
    p.vy = past.vy
    if (gap && !floor && p.y > 176) {
      p.y = 176
      p.vy = min(p.vy, -85)
    }
    p.stand = floor || null
    p.ground = !!floor || (past.ground && !gap && p.y === 234)
    p.coyote = p.ground ? 0.1 : 0
    p.slam = false
    p.drop = 0
    p.cut = true
    p.inv = max(p.inv, 0.24)
    if (m.cr_patch && p.hp < past.hp) {
      a.heal(g, p, 1)
      if (m.cr_debt) a.explosion(g, p, from.x, from.y, 95, 94)
    }
    a.effect(g, 'zip', from.x, from.y, blue, 1, 0.18, p.x, p.y)
    a.ring(g, p.x, p.y, 30, blue)
  }
  if (!s.ghosts.length) return
  const k = s.frame++
  if (k >= 90) {
    s.ghosts = []
    return
  }
  if (m.cr_phase && k < 60) {
    for (let b of g.enemy)
      if (!b.remove && b.crTick !== g.clock) {
        b.x -= b.vx * a.dt
        b.y -= b.vy * a.dt
        b.crTick = g.clock
      }
  }
  for (let ghost of s.ghosts) {
    const entry = ghost.tape[k]
    ghost.x = clamp(entry.x, g.left, g.right)
    ghost.y = entry.y
    ghost.pose = { ...entry, gun: p.gun, id: p.id }
    let fire = entry.fire
    if (s.silent && k % 17 === 0) {
      const e = target(g, ghost, 350, a)
      fire = { v: 510, dir: e ? a.angle(ghost, e) : entry.angle, d: 18 }
    }
    if (fire) {
      for (const b of fire.shots?.length ? fire.shots : [fire]) {
        const x = ghost.x + (b.x || 0),
          y = ghost.y + (b.y || 0)
        a.round(g, p, x, y, b.dir, b.v, b.d, b.kind, b.props)
        if (m.cr_print) a.round(g, p, x, y - 9, b.dir, b.v * 0.82, b.d * 0.7, b.kind, b.props)
      }
      a.effect(
        g,
        'muzzle',
        ghost.x + cos(fire.dir) * 17,
        ghost.y + sin(fire.dir) * 17,
        cream,
        fire.dir,
        0.063,
      )
    }
    if (m.cr_final && k === 89) {
      for (let i = 0; i < 6; i++)
        a.round(g, p, ghost.x, ghost.y, (i * PI) / 3, 431, 18, 'spark', { smart: true })
      a.ring(g, ghost.x, ghost.y, 38, blue)
    }
  }
  if (m.cr_splice && k % 9 === 0 && s.ghosts.length > 1)
    tripwire(g, p, s.ghosts[0], s.ghosts[1], a, 19, echo, blue)
}

// Salvager. Salvage is a short memory of kills, not a claim on the physical
// wreck. This keeps a second player's pending kick intact.
function addDrone(g, s, x, y, a) {
  const index = s.helpers.length
  s.helpers.push({ x, y, next: 0.17 * index, dive: 0, guard: 0, flash: 0 })
  a.burst(g, x, y, mint, 5)
}
function command(g, p, s, a, launch) {
  const dt = a.dt,
    m = g.m
  if (launch) {
    s.life = 5.8
    s.helpers = []
    s.queen = 0
    s.order = 0.48
    addDrone(g, s, p.x - 14, p.y, a)
    addDrone(g, s, p.x + 14, p.y, a)
    for (let d of s.scrap) if (g.clock - d.t <= 6) addDrone(g, s, d.x, d.y, a)
    s.scrap = []
  }
  if (s.life <= 0) s.helpers = []
  s.order -= dt
  s.queen -= dt
  const n = s.helpers.length
  for (let j = 0; j < n; j++) {
    const d = s.helpers[j],
      index = j - (n - 1) * 0.5
    const dx = m.cr_screen ? 32 + abs(index) * 8 : -23 * cos(j * 2.4) - p.face * 8
    const x = clamp(p.x + p.face * dx, g.left + 5, g.right - 5)
    const y = clamp(
      p.y - 24 + (m.cr_screen ? index * 20 : sin(j * 2.4) * 16) + sin(g.clock * 7 + j) * 3,
      g.ceiling + 3,
      232,
    )
    d.next -= dt
    d.guard -= dt
    d.flash = max(0, d.flash - dt * 10)
    if (m.cr_dive && s.order <= 0 && d.dive <= 0) {
      const e = target(g, d, 209, a, (e) => e.mark > 0 && !e.object)
      if (e) {
        d.dive = 0.22
        d.tx = e.x
        d.ty = e.y
        d.foe = e.uid
        s.order = 0.69
      }
    }
    if (d.dive > 0) {
      d.dive = max(0, d.dive - dt)
      const e = g.foes.find((e) => e.uid === d.foe && e.hp > 0)
      if (e) {
        d.tx = e.x
        d.ty = e.y
      }
      d.x += (d.tx - d.x) * 0.28
      d.y += (d.ty - d.y) * 0.28
      if (!d.dive) {
        if (e && a.inside(g, e)) a.damage(g, e, 39, p, pack)
        if (m.cr_hive) s.seeds.push({ x: d.x, y: d.y, t: 0.42 })
        a.ring(g, d.x, d.y, 20, gold)
      }
      continue
    }
    d.x += (x - d.x) * 0.164
    d.y += (y - d.y) * 0.164
    if (d.next <= 0) {
      const e = target(g, d, 263, a)
      if (e) {
        d.next = 0.74
        d.flash = 1
        a.ray(g, d.x, d.y, e.x, e.y, mint)
        a.damage(g, e, 13, p, pack)
      }
    }
    if (m.cr_screen && d.guard <= 0) {
      const round = g.enemy.find((b) => !b.remove && a.dist(d, b) < 15)
      if (round) {
        round.remove = true
        d.guard = 1.35
        a.ring(g, d.x, d.y, 15, cream)
        if (m.cr_stars) a.round(g, p, d.x, d.y, p.angle, 466, 28, 'spark', { smart: true })
      }
    }
  }
  if (n >= 4 && m.cr_queen && s.queen <= 0) {
    const e = target(g, p, 332, a)
    if (e) {
      s.queen = 0.6
      a.effect(g, 'zip', p.x, p.y - 37, gold, 1, 0.18, e.x, e.y)
      a.damage(g, e, 26, p, pack)
    }
  }
  for (let b of s.seeds) {
    b.t -= dt
    if (b.t <= 0) a.explosion(g, p, b.x, b.y, 54, 42)
  }
  s.seeds = s.seeds.filter((b) => b.t > 0)
}

// Gravity well. Pull free-roaming enemies and steer hostile rounds.
// Boss hitboxes, gate locks and committed enemy charges stay in world space.
function implode(g, p, s, a, launch) {
  const m = g.m
  if (launch) {
    const e = target(g, p, 274, a, (e) => !e.object)
    s.x = clamp(e?.x ?? p.x + p.face * 96, g.left + 10, g.right - 10)
    s.y = clamp(e?.y ?? p.y - 28, g.ceiling + 25, 220)
    s.life = 2.45
    s.orbs = 0
    s.next = 0.06
    s.dir = p.face
    s.closing = true
    a.ring(g, s.x, s.y, 97, violet)
    a.sound(g, 'rail', s.x)
  }
  if (s.life <= 0) {
    if (s.closing) {
      s.closing = false
      a.explosion(g, p, s.x, s.y, 89, 63)
      if (m.cr_nova)
        for (let i = 0; i < s.orbs; i++)
          a.round(g, p, s.x, s.y, (i * 2 * PI) / s.orbs, 412, 26, 'spark', { smart: true, r: 4 })
    }
    return
  }
  if (m.cr_tide) {
    s.x += (clamp(p.x + p.face * 61, g.left + 9, g.right - 9) - s.x) * 0.084
    s.y += (clamp(p.y - 18, g.ceiling + 25, 223) - s.y) * 0.084
  } else if (s.x < g.cam - 120) {
    s.life = 0
    s.closing = false
    return
  }
  s.next -= a.dt
  each(g, a, (e) => {
    const d = a.dist(s, e)
    if (d > e.r + 101) return
    if (!e.boss && !e.object && (e.mode === 'idle' || e.mode === 'reload')) {
      e.x = clamp(e.x + (s.x - e.x) * 0.078, g.left, g.right)
      if (e.fly) e.y = clamp(e.y + (s.y - e.y) * 0.078, 48, 200)
    }
    if (m.cr_frost) e.ice = max(e.ice, 0.39)
    if (s.next <= 0) {
      let damage = d < e.r + 48 ? 16 : 7
      for (let i = 0; i < s.orbs; i++) {
        const ang = g.clock * 5 + (2 * PI * i) / s.orbs
        if (hypot(e.x - s.x - cos(ang) * 39, e.y - s.y - sin(ang) * 39) < e.r + 7) {
          damage += 19
          break
        }
      }
      a.damage(g, e, damage, p, well)
    }
  })
  if (s.next <= 0) s.next = 0.274
  for (let b of g.enemy) {
    if (b.remove) continue
    const d = a.dist(b, s)
    if (d < 14) {
      b.remove = true
      if (m.cr_halo) s.orbs = min(6, s.orbs + 1)
      a.ring(g, b.x, b.y, 13, violet)
    } else if (d < 119) {
      const v = clamp(hypot(b.vx, b.vy), 95, 256)
      b.vx += (((s.x - b.x) * v) / d - b.vx) * 0.17
      b.vy += (((s.y - b.y) * v) / d - b.vy) * 0.17
    }
  }
}
// All shapes below share the collision radii and time base of the simulation.
function draw(c, g, p, t, s) {
  t = g.clock
  if (s.id === wing) drawBomber(c, p, s, t)
  if (s.id === saber) drawBlade(c, p, s, t)
  if (s.id === turret) drawGun(c, p, s, t, g.m)
  if (s.id === pack) drawFlock(c, p, s, t, g.m)
  if (s.id === well && s.life > 0) drawWell(c, s, t)
  if (s.id === echo)
    for (const d of s.ghosts) {
      if (!d.pose) continue
      c.save()
      c.translate(R(d.x), R(d.y))
      // A scanned afterimage never carries the solid live helmet.
      c.save()
      c.beginPath()
      for (let row = -24; row < 26; row += 3) c.rect(-30, row, 60, 2)
      c.clip()
      c.globalAlpha = 0.4
      drawHero(c, p.look ? { ...d.pose, look: p.look } : d.pose, t)
      c.restore()
      c.globalAlpha = 0.62
      for (let j = 0; j < 3; j++) {
        const row = ((s.frame + 9 * j) % 27) - 14
        rect(c, -12 + 3 * sin((s.frame + j) * 4), row, 18, 1, blue)
      }
      c.restore()
    }
}

function drawBomber(c, p, s, t) {
  if (s.life > 0)
    for (const sign of [-1, 1]) {
      const x = p.x + sign * 14,
        y = p.y - 4,
        flap = sin(t * 27) * 1.7
      line(c, p.x - 3, y - 3, x - 3 + sign * 6, y - 8 + flap, dark, 7)
      line(c, p.x - 1, y - 2, x - 1 + sign * 6, y - 7 + flap, p.id ? gold : mint, 4)
      line(c, x, y, x - sign * 2, y + 11 + sin(t * 59) * 3, blue, 2)
      line(c, x, y, x, y + 8 + flap, cream, 1)
      rect(c, x - 4, y - 7, 9, 11, dark)
      rect(c, x - 2, y - 6, 5, 6, red)
      rect(c, x - 2, y - 5, 2, 5, cream)
      rect(c, x - 2, y + 1, 5, 1, p.id ? gold : mint)
    }
  if (s.skip > 0)
    for (let j = -1; j <= 1; j++) line(c, p.x + j * 4, p.y + 11, p.x + j * 6, p.y + 18, gold)
  for (let { x, y } of s.bombs) {
    line(c, x - 3, y - 7, x, y - 4, gold, 2)
    line(c, x + 3, y - 7, x, y - 4, gold, 2)
    rect(c, x - 3, y - 4, 7, 8, dark)
    rect(c, x - 2, y - 2, 5, 4, red)
    rect(c, x - 2, y - 3, 2, 4, cream)
    rect(c, x - 1, y + 3, 3, 2, gold)
  }
  for (let f of s.flares) {
    line(c, f.x, f.y - 10, f.x, f.y, mint)
    disk(c, f.x, f.y, 2, cream)
    line(c, f.x - 4, f.y, f.x + 4, f.y, cream)
  }
  for (let f of s.fire)
    for (let j = -2; j <= 2; j++) {
      const x = f.x + j * 6,
        y = f.y + 1,
        h = (7 + sin(t * 22 + j * 13 + f.x) * 5) * min(1, f.t * 3)
      line(c, x - 2, y, x - 2 + sin(t * 27 + j) * 3, y - h, red, 4)
      line(c, x, y + 2, x, y + 1 - h * 0.72, gold, 2)
    }
}

function drawBlade(c, p, s, t) {
  if (s.life > 0)
    for (const sign of [-1, 1]) {
      const x = p.x + sign * 10,
        y = p.y + 4
      line(c, x - 1, y - 1, x + sign * 6 - 1, y - 14, dark, 4)
      line(c, x, y, x + sign * 6, y - 13, pink, 2)
      line(c, x, y, x + sign * 6, y - 12, cream)
      line(c, x - 3, y - 3, x + 4, y, red, 2)
    }
  if (!(s.arc > 0)) return
  const pct = s.arc / 0.178,
    sweep = s.spin ? PI * 2 : PI,
    phase = s.aim + (s.swings % 2 ? 1 : -1) * (0.5 - pct) * sweep
  const radius = 54 - (1 - pct) * 7
  let prevX, prevY
  for (let i = 0; i <= 32; i++) {
    const q = i / 32,
      angle = s.aim + sweep * (q - 0.5)
    const x = p.x + cos(angle) * radius,
      y = p.y + sin(angle) * radius
    const size = 1 + R(sin(q * PI) * 4 * pct)
    if (i > 0 && (pct > 0.26 || i % 2)) {
      const inset = R(size / 2)
      line(c, prevX - inset, prevY - inset, x - inset, y - inset, pink, size)
      line(c, prevX, prevY, x, y, cream)
    }
    prevX = x
    prevY = y
  }
  line(c, p.x, p.y, p.x + cos(phase) * 50, p.y + sin(phase) * 50, pink, 3)
  line(c, p.x, p.y, p.x + cos(phase) * 51, p.y + sin(phase) * 51, cream)
}

function drawGun(c, p, s, t, m) {
  if (s.life > 0) {
    const { x, y } = s,
      dx = cos(s.aim),
      dy = sin(s.aim),
      reach = 18 - s.recoil * 5
    if (m.cr_blind) for (let i = 0; i < s.armor; i++) rect(c, x - 7 + i * 5, y - 12, 4, 2, mint)
    rect(c, x - 12, y + 3, 25, 8, dark)
    rect(c, x - 10, y + 4, 21, 5, '#6a5977')
    for (let i = -1; i <= 1; i++) {
      disk(c, x + 7 * i, y + 7, 3, dark)
      disk(c, x + 7 * i, y + 7, 1, m.cr_tread ? gold : cream)
    }
    rect(c, x - 8, y - 5, 17, 10, dark)
    rect(c, x - 6, y - 4, 13, 7, p.id ? '#ae5629' : '#25999d')
    rect(c, x - 7, y - 4, 13, 2, p.id ? gold : mint)
    rect(c, x - 4, y, 6, 2, cream)
    line(c, x - 2, y - 2, x + reach * dx - 2, y + reach * dy - 2, dark, 6)
    line(c, x - 1, y - 1, x + reach * dx - 1, y + reach * dy - 1, '#6a5977', 3)
    line(c, x, y - 1, x + reach * dx, y + reach * dy - 1, cream)
    disk(c, x + dx * (reach - 2), y + dy * (reach - 2), 2, gold)
  }
  for (const d of s.shells) {
    const r = 6 + 16 * d.t
    ring(c, d.x, d.y, r, gold)
    line(c, d.x, d.y - r, d.x, d.y + r, cream)
    line(c, d.x - r, d.y, d.x + r, d.y, cream)
    line(c, d.x, d.y - 665 * d.t, d.x, d.y - 665 * d.t - 16, gold, 2)
  }
}

function drawFlock(c, p, s, t, m) {
  const queen = m.cr_queen && s.helpers.length >= 4
  for (let i = 0; i < s.helpers.length + Number(!!queen); i++) {
    const isQueen = i === s.helpers.length
    const d = isQueen ? { x: p.x, y: p.y - 37 } : s.helpers[i]
    const { x, y } = d,
      flap = sin(t * 39 + i) * 3
    if (d.dive > 0) line(c, x, y, d.tx, d.ty, gold)
    if (m.cr_screen && d.guard <= 0) line(c, x + p.face * 8, y - 4, x + p.face * 8, y + 5, mint, 2)
    for (let sign of [-1, 1]) {
      line(c, x - 1 + sign * 3, y - 2, x - 1 + sign * 7, y - 4 + flap, dark, 3)
      line(c, x + sign * 3, y - 1, x + sign * 7, y - 3 + flap, blue, 2)
    }
    rect(c, x - 5, y - 4, 11, 8, dark)
    rect(c, x - 3, y - 5, 7, 3, isQueen ? cream : p.id ? gold : mint)
    rect(c, x - 3, y - 1, 7, 2, d.flash > 0 ? cream : p.id ? gold : mint)
    rect(c, x - 1, y + 3, 3, 2, d.guard > 0 ? red : gold)
    if (isQueen) for (let n = -1; n <= 1; n++) rect(c, x + n * 3 - 1, y - 8 + abs(n), 2, 4, gold)
  }
  for (let d of s.seeds) {
    disk(c, d.x, d.y, 4, dark)
    disk(c, d.x, d.y, 2, sin(t * 53) > 0 ? cream : red)
  }
}

function drawWell(c, s, t) {
  const { x, y } = s
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 28; i++) {
      const q = i / 28,
        r = 12 + q * q * 88,
        a = (j * PI * 2) / 3 + q * 3 - t * 5
      rect(
        c,
        x + r * cos(a),
        y + r * sin(a),
        q < 0.32 ? 3 : 2,
        q < 0.5 ? 2 : 1,
        q < 0.3 ? cream : violet,
      )
    }
  const size = R(9 + sin(19 * t) * 1.5)
  disk(c, x, y, size, dark)
  ring(c, x, y, size, violet)
  line(c, x - 17, y + 4, x + 17, y - 4, cream)
  for (let i = 0; i < s.orbs; i++) {
    const ang = t * 5 + (2 * PI * i) / s.orbs,
      X = x + cos(ang) * 39,
      Y = y + sin(ang) * 39
    for (let j = 0; j < 4; j++) {
      const tooth = ang + t * 19 + (j * PI) / 2
      line(c, X - 1, Y - 1, X - 1 + cos(tooth) * 6, Y - 1 + sin(tooth) * 6, violet, 3)
    }
    disk(c, X, Y, 4, cream)
    disk(c, X, Y, 2, dark)
  }
}
