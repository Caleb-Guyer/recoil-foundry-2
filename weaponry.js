import { rect, line, ring, disk, mint, cream, gold, dark, clamp } from './ink.js'

// Each pair is an independent route through a particular gun's mechanism.
// IDs are stable save keys. The second member requires the first.
export const weapons = {}
function branch(gun, key, title, desc, advanced, desc2) {
  const id = 'wp_' + key
  weapons[id] = [title, desc, 'gun', gun, null]
  weapons[id + '2'] = [advanced, desc2, 'gun', gun, id]
}
branch(
  'rivet',
  'link',
  'Fence Posts',
  'Hits link in pairs. Crossings zap foes.',
  'Barbed Wire',
  'Each live fence fires at nearby foes.',
)
branch(
  'rivet',
  'salute',
  'Six Shooter',
  'Every sixth shot fires a piercing slug.',
  'Royal Salute',
  'Slugs fire broadsides as they fly.',
)
branch(
  'rivet',
  'brass',
  'Brass Catcher',
  'Jump to scatter saved casings upward.',
  'Rainmaker',
  'Spent casings rain back as darts.',
)

branch(
  'scatter',
  'choke',
  'Full Choke',
  'Stand still to focus a single slug.',
  'Whistle Stop',
  'Focused hits launch a sonic wave.',
)
branch(
  'scatter',
  'mine',
  'Birdshot',
  'Air shots leave a floating flak trap.',
  'Sky Lattice',
  'Traps link and burst together.',
)
branch(
  'scatter',
  'breach',
  'Breach Load',
  'Close hits reload part of a shell.',
  'Double Barrel',
  'Close hits fire a second blast.',
)

branch(
  'rail',
  'tap',
  'Surveyor',
  'Wait a second to line up a laser shot.',
  'Horizon Cut',
  'Aimed shots leave a burning path.',
)
branch(
  'rail',
  'post',
  'Lightning Rod',
  'Hits plant spikes. Sparks strike later.',
  'Switchyard',
  'Spikes shoot across the car too.',
)
branch(
  'rail',
  'print',
  'Carbon Paper',
  'Land to fire from your last jump spot.',
  'Print Run',
  'Record two more shots on the way down.',
)

branch(
  'saw',
  'catch',
  'Snap Return',
  'Catch a returning saw for a free shot.',
  'Satellites',
  'Caught blades orbit before relaunch.',
)
branch(
  'saw',
  'tree',
  'Whipsaw',
  'Hits leave grinding teeth for a moment.',
  'Timber Line',
  'Teeth walk toward other targets.',
)
branch(
  'saw',
  'grind',
  'Floor Sander',
  'Fire down to send saws along the deck.',
  'Wall Climber',
  'Deck saws climb back up in a spiral.',
)

branch(
  'swarm',
  'hive',
  'Honeycomb',
  'Hold fire to bank bees. Let go to fire.',
  'Queen Bee',
  'Bank six bees to hatch a giant stinger.',
)
branch(
  'swarm',
  'wing',
  'Paper Wasps',
  'Kills make a short-lived escort drone.',
  'Bodyguard',
  'Escorts also intercept hostile rounds.',
)
branch(
  'swarm',
  'coil',
  'Screw Flight',
  'Missiles weave through nearby targets.',
  'Stingray',
  'Weaving hits spark a forked arc.',
)

branch(
  'forge',
  'pool',
  'Slag Run',
  'Shots drip hot pools onto the deck.',
  'Gusher',
  'Pools erupt into columns of flame.',
)
branch(
  'forge',
  'fuse',
  'Short Fuse',
  'Release fire to burst shells in flight.',
  'Star Shell',
  'Airbursts scatter explosive bomblets.',
)
branch(
  'forge',
  'well',
  'Heavy Core',
  'Hits drag enemies into a gravity well.',
  'Black Sun',
  'Wells swallow bullets and hurl them.',
)

branch(
  'maul',
  'edge',
  'Windmill',
  'Hold fire to sweep a blade around you.',
  'Tornado',
  'Sweep a full turn for twin whirlwinds.',
)
branch(
  'maul',
  'drop',
  'Dive Cutter',
  'Swing while falling to score a slam.',
  'Fault Line',
  'Slams split into traveling ground saws.',
)
branch(
  'maul',
  'guard',
  'Iron Guard',
  'Rest your blade to parry the next shot.',
  'Riposte',
  'Parries launch blades at every foe.',
)

branch(
  'twin',
  'cross',
  'Scissors',
  'Reverse while firing to cross two rays.',
  'Tailor',
  'Crossings tear open a third ray.',
)
branch(
  'twin',
  'sign',
  'Sign Painter',
  'Shoot to lay a trail. Release to burn.',
  'Oil Slick',
  'Burning trails spread along the deck.',
)
branch(
  'twin',
  'fork',
  'Lookout',
  'Fire midair to post a gun on landing.',
  'Second Shift',
  'Keep two guns. Both fire both ways.',
)

// All timers, path marks and projectiles belong to the pilot. Co-op players
// can use the same blueprint without sharing charges, triggers or positions.
const { PI, atan2, cos, sin, abs, hypot, min, max, sign } = Math
const TAU = 2 * PI,
  fireColor = '#ff9449',
  blue = '#92ccff',
  pink = '#ff9ccc'
const supported = {}
for (const [id, [, , , gun, prerequisite]] of Object.entries(weapons)) {
  if (!prerequisite) (supported[gun] ??= []).push(id)
}
function init(g, p) {
  if (p.wp && p.wp.level === g.level && p.wp.gun === p.gun) return p.wp
  if (!supported[p.gun]?.some((id) => g.m[id])) return null
  return (p.wp = {
    level: g.level,
    gun: p.gun,
    trigger: 0,
    cool: 0,
    charges: 0,
    rest: 0,
    direction: 0,
    held: false,
    moving: false,
    landReady: false,
    points: [],
    spots: [],
    beams: [],
    units: [],
    turns: 0,
  })
}
function stage(g) {
  for (const p of g.players) delete p.wp
}
const point = ({ x, y }) => ({ x, y })
const add = (a, v, n) => {
  if (a.length >= n) a.shift()
  a.push(v)
  return v
}
const plus = (o, a, d) => ({ x: o.x + cos(a) * d, y: o.y + sin(a) * d })
const close = (g, v, pad = 36) => v.x >= g.cam - pad && v.x <= g.cam + 512 + pad
const live = (g, e, api) => e.hp > 0 && !(e.warn > 0) && api.inside(g, e)
function strike(g, p, e, d, api) {
  api.damage(g, e, d, p, 'weapon')
}
function spark(g, p, o, a, v, d, api, opt = {}) {
  return api.round(g, p, o.x, o.y, a, v, d, 'spark', opt)
}
function seek(g, p, o, d, api, a = p.angle, opt = {}) {
  const target = api.nearest(g, o, 425, (e) => !(e.warn > 0))
  return spark(g, p, o, target ? api.angle(o, target) : a, 485, d, api, {
    smart: true,
    r: 3,
    ...opt,
  })
}
function wave(g, p, o, api, damage) {
  for (const side of [-1, 1])
    api.round(g, p, o.x, 230, side < 0 ? PI : 0, 345, damage, 'saw', {
      r: 9,
      through: 6,
      life: 0.85,
    })
}
function pathHit(g, p, from, to, width, dmg, api, hit) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    len = dx * dx + dy * dy || 1
  for (const e of g.foes) {
    if (hit?.has(e.uid) || !live(g, e, api)) continue
    const q = clamp(((e.x - from.x) * dx + (e.y - from.y) * dy) / len, 0, 1)
    if (hypot(from.x + dx * q - e.x, from.y + dy * q - e.y) <= width + e.r) {
      hit?.add(e.uid)
      strike(g, p, e, dmg, api)
    }
  }
}
function area(g, p, o, r, d, api) {
  for (const e of g.foes) if (live(g, e, api) && api.dist(o, e) < r + e.r) strike(g, p, e, d, api)
}
function rayEnd(g, o, a) {
  const dx = cos(a),
    dy = sin(a),
    r = min(
      dx > 0 ? (g.cam + 512 - o.x) / dx : dx < 0 ? (g.cam - o.x) / dx : 520,
      dy > 0 ? (244 - o.y) / dy : dy < 0 ? (g.ceiling - 13 - o.y) / dy : 520,
    )
  return plus(o, a, clamp(r, 0, 600))
}
function drawRay(g, from, to, color, api) {
  api.ray(g, from.x, from.y, to.x, to.y, color)
}
function beam(g, p, from, to, dmg, width, color, api) {
  drawRay(g, from, to, color, api)
  pathHit(g, p, from, to, width, dmg, api)
}
function zone(s, o, life, count, extra = {}) {
  return add(s.spots, { ...point(o), ttl: life, life, wait: 0, ...extra }, count)
}
function fire(g, p, f, api) {
  const s = init(g, p)
  if (!s) return
  const m = g.m
  s.first = !f.echo
  s.focus = false
  if (!f.echo) s.trigger++
  switch (p.gun) {
    case 'rivet':
      if (!f.echo && m.wp_brass) s.charges = min(5, s.charges + 1)
      if (m.wp_salute && s.trigger % 6 === 0) {
        s.focus = true
        f.d *= 2.25
        f.v *= 1.25
        if (!f.echo) api.ring(g, p.x, p.y, 19, gold)
      }
      break
    case 'scatter':
      if (m.wp_choke && p.ground && !s.moving) {
        s.focus = true
        f.d *= f.n
        f.n = 1
        f.spread = 0
        f.v = max(900, f.v)
      }
      if (!f.echo && !p.ground && m.wp_mine) {
        // Place on the pilot's previous course, a little behind the recoil.
        zone(s, p, 2.45, 5)
      }
      break
    case 'rail':
      if (!f.echo) {
        if (m.wp_tap && s.rest >= 1) {
          const origin = point(p),
            end = rayEnd(g, p, f.a)
          beam(g, p, origin, end, 53, 7, cream, api)
          if (m.wp_tap2) add(s.beams, { from: origin, to: end, life: 0.93, wait: 0.11 }, 3)
          api.impact(g, 2)
        }
        if (m.wp_print2 && s.takeoff && !p.ground && p.vy >= 0)
          add(s.points, { ...point(p), a: f.a }, 2)
        s.rest = 0
      }
      break
    case 'swarm':
      if (!f.echo && m.wp_hive) s.charges = min(8, s.charges + 1)
      break
    case 'maul':
      if (!f.echo && m.wp_drop && !p.ground && p.vy > 0) s.landReady = true
      break
    case 'twin':
      if (!f.echo && m.wp_fork && !p.ground) s.landReady = true
      break
  }
}
function shot(g, p, b) {
  const s = init(g, p)
  if (!s || !b) return
  b.wpFirst = s.first
  s.first = false
  b.wpTrigger = s.trigger
  const m = g.m
  if (p.gun === 'rivet' && s.focus) {
    b.through += 10
    b.r += 2
    if (m.wp_salute2 && b.wpFirst) b.wpBroadside = 0.025
  }
  if (p.gun === 'scatter') {
    b.wpStart = point(p)
    if (s.focus) {
      b.r += 3
      b.through += 1
      b.wpFocused = true
    }
  }
  if (p.gun === 'saw' && m.wp_grind && b.vy > abs(b.vx)) {
    // A plunge from the very top of a jump still has to reach the track.
    b.smart = b.boomer = false
    b.wpGrind = p.face
  }
  if (p.gun === 'swarm' && m.wp_coil) {
    b.wpCurve = s.trigger % 2 ? 1 : -1
    b.through += 1
  }
}
function puddle(g, p, s, b, api) {
  if (!b.wpFirst || b.wpPoured || !g.m.wp_pool) return
  b.wpPoured = true
  const x = clamp(b.x, g.cam + 6, g.cam + 506)
  const o = { x, y: 238 }
  zone(s, o, 1.66, 4)
  if (b.y < 212) drawRay(g, b, o, fireColor, api)
  api.ring(g, x, 233, 11, fireColor)
}
function travel(g, b, api) {
  const p = b.p,
    s = p.wp,
    m = g.m
  if (!s || !b.main) return
  if (b.wpBroadside !== undefined && b.t >= b.wpBroadside && b.t < 0.53) {
    b.wpBroadside += 0.074
    const a = atan2(b.vy, b.vx)
    for (const n of [-1, 1]) spark(g, p, b, a + n * PI * 0.5, 412, 17, api, { r: 3, life: 0.5 })
  }
  if (p.gun === 'saw') {
    if (b.wpGrind) {
      if (!b.wpSlide && b.y + b.vy * api.dt >= 234) {
        b.y = 234
        b.vx = 395 * b.wpGrind
        b.vy = 0
        b.through += 8
        b.wpSlide = b.t
        api.burst(g, b.x, b.y, gold, 5)
      }
      if (b.wpSlide && m.wp_grind2 && b.t - b.wpSlide > 0.32) {
        const a = (b.t - b.wpSlide - 0.32) * 19
        b.vx = 260 * cos(a) * b.wpGrind
        b.vy = -183 - 260 * sin(a)
      }
    }
    if (m.wp_catch && b.back && b.t > 0.3 && api.dist(b, p) < 26 && p.hp > 0) {
      b.remove = true
      if (!s.cool) {
        s.cool = 0.095
        api.ring(g, p.x, p.y, 15, mint)
        if (m.wp_catch2) add(s.units, { x: p.x, y: p.y, life: 0.93, wait: 0, start: g.clock }, 5)
        else seek(g, p, p, 34, api, p.angle, { through: 1 })
      }
    }
  }
  if (b.wpCurve) {
    // Oscillating heading relative to the missile's current homing course.
    const turn = 0.34 * cos(b.t * 33) * b.wpCurve,
      vx = b.vx
    b.vx = vx * cos(turn) - b.vy * sin(turn)
    b.vy = vx * sin(turn) + b.vy * cos(turn)
  }
  if (p.gun === 'forge' && b.y + b.vy * api.dt >= 241) puddle(g, p, s, b, api)
}
function hit(g, b, e, api) {
  const p = b.p,
    s = p.wp,
    m = g.m
  if (!s || !b.main) return
  switch (p.gun) {
    case 'rivet':
      if (m.wp_link) {
        const hitPoint = point(e)
        if (!s.post || !close(g, s.post)) s.post = hitPoint
        else {
          // Two nails in one place still produce a short vertical fence.
          if (api.dist(s.post, e) < 18) s.post.y = clamp(s.post.y - 41, g.ceiling, 230)
          add(s.beams, { from: s.post, to: hitPoint, life: 1.35, wait: 0, shot: 0.24 }, 4)
          drawRay(g, s.post, hitPoint, mint, api)
          s.post = null
        }
      }
      break
    case 'scatter':
      if (b.wpFocused && m.wp_choke2 && !b.wpRang) {
        b.wpRang = true
        const a = atan2(b.vy, b.vx)
        api.ring(g, e.x, e.y, 34, blue)
        beam(g, p, b, plus(b, a, 184), 38, 26, blue, api)
      }
      if (m.wp_breach && b.wpStart && api.dist(b, b.wpStart) <= 63 && s.breach !== b.wpTrigger) {
        s.breach = b.wpTrigger
        p.ready *= 0.6
        api.ring(g, p.x, p.y, 13, gold)
        if (m.wp_breach2) {
          const a = api.angle(p, e)
          for (let i = -2; i <= 2; i++)
            spark(g, p, p, a + i * 0.125, 575, 9, api, { r: 3, life: 0.32 })
        }
      }
      break
    case 'rail':
      if (m.wp_post) {
        // A free guided return can pin a new machine. Only a purchased
        // ricochet may replant a full spike on the same machine.
        if (b.robBanks != null) {
          const planted = b.plantedPosts ??= []
          if (b.freeBank && planted.includes(e.uid)) break
          planted.push(e.uid)
        }
        zone(s, e, 0.39, 6, { uid: e.uid })
      }
      break
    case 'saw':
      if (m.wp_tree) zone(s, e, 0.82, 5)
      break
    case 'swarm':
      if (m.wp_coil2 && b.wpCurve && !b.wpFork) {
        b.wpFork = true
        let prev
        for (let j = 0; j < 2; j++) {
          const to = api.nearest(g, e, 122, (v) => v !== e && v !== prev)
          if (!to) break
          drawRay(g, e, to, blue, api)
          strike(g, p, to, 6, api)
          prev = to
        }
      }
      break
    case 'forge':
      puddle(g, p, s, b, api)
      if (m.wp_well && b.wpFirst && !b.wpWell) {
        b.wpWell = true
        zone(s, b, 1.08, 3, { gravity: true, stash: 0 })
      }
      break
  }
}
export const weaponHooks = { stage, fire, shot, travel, hit, kill, tick, jump, land, draw }
function kill(g, p, e) {
  if (p.gun !== 'swarm' || !g.m.wp_wing || p.hp <= 0) return
  const s = init(g, p)
  add(s.units, { ...point(e), life: 3.5, wait: 0.19, guard: 0 }, 2)
}
function jump(g, p, api) {
  const s = init(g, p)
  if (!s) return
  if (p.gun === 'rivet' && g.m.wp_brass && s.charges) {
    for (let j = 0; j < s.charges; j++) {
      const a = -PI / 2 + (j - (s.charges - 1) * 0.5) * 0.46
      spark(g, p, p, a, 358, 22, api, { life: 0.64, r: 3 })
      if (g.m.wp_brass2)
        zone(s, { x: clamp(p.x + cos(a) * 118, g.left, g.right), y: g.ceiling + 8 }, 0.44, 10)
    }
    s.charges = 0
    api.ring(g, p.x, p.y, 15, gold)
  }
  if (p.gun === 'rail' && g.m.wp_print && !s.takeoff) s.takeoff = point(p)
}
function land(g, p, vy, api) {
  const s = p.wp,
    m = g.m
  if (!s || p.hp <= 0) return
  if (p.gun === 'rail' && s.takeoff) {
    const start = s.takeoff,
      target = api.nearest(g, start, 459)
    const aim = target ? api.angle(start, target) : p.angle
    for (const spot of [{ ...start, a: aim }, ...s.points]) {
      api.round(g, p, spot.x, spot.y, spot.a, 980, 45, 'rail', { r: 3, through: 9 })
      api.ring(g, spot.x, spot.y, 13, blue)
    }
    s.points = []
    s.takeoff = null
  }
  if (!s.landReady) return
  s.landReady = false
  if (p.gun === 'maul') {
    api.explosion(g, p, p.x, p.y, 69, 61)
    if (m.wp_drop2) wave(g, p, p, api, 47)
  }
  if (p.gun === 'twin')
    add(s.units, { x: p.x, y: p.y + 2, life: 5.5, wait: 0.09, aim: p.angle }, m.wp_fork2 ? 2 : 1)
}
function release(g, p, s, api) {
  const m = g.m
  if (p.gun === 'swarm' && m.wp_hive && s.charges) {
    for (let j = 0; j < s.charges; j++) {
      const a = (TAU * j) / s.charges + g.clock * 4
      spark(g, p, plus(p, a, 14), a, 385, 12, api, { smart: true, r: 3 })
    }
    if (m.wp_hive2 && s.charges >= 6) {
      seek(g, p, p, 66, api, p.angle, { r: 9, through: 3 })
      api.ring(g, p.x, p.y, 27, gold)
    }
    s.charges = 0
  }
  if (p.gun === 'forge' && m.wp_fuse) {
    // The shell is consumed here. Fragments never count as primary shells.
    let n = 0
    for (const b of g.shots) {
      if (!b.main || b.remove || b.p !== p || n === 6) continue
      b.remove = true
      n++
      api.explosion(g, p, b.x, b.y, 69, min(123, b.d * 1.55))
      puddle(g, p, s, b, api)
      if (m.wp_fuse2 && b.wpFirst)
        for (let k = 0; k < 5; k++) {
          const a = -PI / 2 + (k - 2) * 0.77
          api.round(g, p, b.x, b.y, a, 212, 18, 'forge', { r: 3, gravity: 692 })
        }
    }
  }
  if (p.gun === 'twin' && m.wp_sign && s.points.length) {
    const trail = [...s.points, point(p)]
    s.points = []
    for (let j = 1; j < trail.length; j++) {
      const from = trail[j - 1],
        to = trail[j]
      drawRay(g, from, to, fireColor, api)
      add(s.beams, { from, to, life: 1.18, wait: 0 }, 12)
    }
    if (m.wp_sign2) {
      const mid = trail[Math.floor(trail.length * 0.5)]
      zone(s, { x: mid.x, y: 234 }, 1.33, 2)
      drawRay(g, mid, { x: mid.x, y: 234 }, fireColor, api)
    }
  }
}
function timedLines(g, p, s, api) {
  if (!s.beams.length) return
  const twin = p.gun === 'twin',
    rail = p.gun === 'rail'
  const targets = new Set()
  for (const b of s.beams) {
    b.life -= api.dt
    if ((b.wait -= api.dt) <= 0) {
      b.wait = twin ? 0.24 : 0.21
      if (twin) {
        // A tightly layered trail deals one pulse at a time per target.
        pathHit(g, p, b.from, b.to, 11, 20, api, targets)
      } else pathHit(g, p, b.from, b.to, rail ? 8 : 5, rail ? 19 : 7, api)
    }
    if (!twin && !rail && g.m.wp_link2 && (b.shot -= api.dt) <= 0) {
      b.shot = 0.42
      seek(g, p, { x: (b.from.x + b.to.x) / 2, y: (b.from.y + b.to.y) / 2 }, 13, api)
    }
  }
  s.beams = s.beams.filter((b) => b.life > 0)
}
function flak(g, p, s, api) {
  const m = g.m
  let first
  for (const z of s.spots) {
    z.life -= api.dt
    if (z.life <= 0 || (z.life <= z.ttl - 0.17 && api.nearest(g, z, 35))) {
      if (m.wp_mine2) {
        first = z
        break
      }
      detonate(z)
    }
  }
  if (first) {
    let from = first
    for (const z of s.spots) {
      if (z !== first) beam(g, p, from, z, 44, 4, pink, api)
      detonate(z)
      from = z
    }
  }
  function detonate(z) {
    z.life = 0
    api.explosion(g, p, z.x, z.y, 53, 47)
    for (let j = 0; j < 6; j++) spark(g, p, z, (j * PI) / 3, 287, 8, api, { life: 0.38 })
  }
}
function gravity(g, p, z, api) {
  for (const e of g.foes) {
    if (!live(g, e, api) || e.boss || e.object || e.elite || api.dist(e, z) > 87) continue
    e.x = clamp(e.x + clamp(z.x - e.x, -3, 3), g.left, g.right)
    if (e.fly) e.y = clamp(e.y + clamp(z.y - e.y, -3, 3), 46, 202)
  }
  if (z.wait <= 0) {
    z.wait = 0.205
    area(g, p, z, 37, 10, api)
  }
  if (g.m.wp_well2) {
    for (const b of g.enemy)
      if (!b.remove && api.dist(b, z) < 52 && z.stash < 6) {
        z.stash++
        b.remove = true
        drawRay(g, z, b, blue, api)
      }
    if (z.life <= 0 && z.stash) {
      for (let k = 0; k < z.stash; k++)
        spark(g, p, z, (k * TAU) / z.stash, 418, 38, api, { smart: true, r: 4 })
      api.ring(g, z.x, z.y, 30, blue)
    }
  }
}
function localEffects(g, p, s, api) {
  if (!s.spots.length) return
  const m = g.m
  if (p.gun === 'scatter') flak(g, p, s, api)
  else
    for (const z of s.spots) {
      z.life -= api.dt
      z.wait -= api.dt
      switch (p.gun) {
        case 'rivet':
          if (z.life <= 0) spark(g, p, z, PI / 2, 477, 22, api, { smart: true, through: 1, r: 3 })
          break
        case 'rail': {
          let target = g.foes.find((v) => v.uid === z.uid && v.hp > 0)
          if (target) {
            z.x = target.x
            z.y = target.y
          }
          if (z.life <= 0) {
            const from = { x: z.x, y: g.ceiling + 6 },
              to = { x: z.x, y: 242 }
            beam(g, p, from, to, 58, 12, blue, api)
            api.ring(g, z.x, z.y, 28, cream)
            if (m.wp_post2)
              for (const dir of [0, PI])
                api.round(g, p, z.x, z.y, dir, 706, 31, 'rail', { r: 4, through: 9 })
          }
          break
        }
        case 'saw': {
          if (m.wp_tree2) {
            const to = api.nearest(g, z, 232)
            if (to) {
              z.x += clamp(to.x - z.x, -2.75, 2.75)
              z.y += clamp(to.y - z.y, -2.75, 2.75)
            }
          }
          if (z.wait <= 0) {
            z.wait = 0.2
            area(g, p, z, 18, 10, api)
          }
          break
        }
        case 'forge':
          if (z.gravity) {
            gravity(g, p, z, api)
            break
          }
          if (z.wait <= 0) {
            z.wait = 0.22
            area(g, p, z, 29, 11, api)
          }
          if (m.wp_pool2 && !z.erupt && z.life < 0.93) {
            z.erupt = true
            beam(g, p, z, { x: z.x, y: 69 }, 49, 16, fireColor, api)
            api.burst(g, z.x, z.y, gold, 10)
          }
          break
        case 'twin': {
          if (z.wait <= 0) {
            z.wait = 0.24
            const length = (z.ttl - z.life) * 130
            pathHit(g, p, { x: z.x - length, y: 234 }, { x: z.x + length, y: 234 }, 16, 19, api)
          }
          break
        }
      }
    }
  s.spots = s.spots.filter((z) => z.life > 0 && close(g, z, 100))
}
function units(g, p, s, api) {
  if (!s.units.length) return
  for (let j = s.units.length - 1; j >= 0; j--) {
    const v = s.units[j]
    v.life -= api.dt
    v.wait -= api.dt
    if (p.gun === 'saw') {
      const a = (g.clock - v.start) * 9 + j * 1.86
      v.x = p.x + 33 * cos(a)
      v.y = p.y + 33 * sin(a)
      if (v.wait <= 0) {
        v.wait = 0.19
        area(g, p, v, 8, 14, api)
      }
      if (v.life <= 0) seek(g, p, p, 46, api, p.angle, { through: 2 })
    } else if (p.gun === 'swarm') {
      v.x += 0.1 * (p.x + (j ? 19 : -19) - v.x)
      v.y += 0.15 * (p.y - 25 + 6 * sin(g.clock * 6 + j) - v.y)
      if (v.wait <= 0) {
        v.wait = 0.62
        seek(g, p, v, 13, api)
      }
      if (g.m.wp_wing2 && (v.guard -= api.dt) <= 0) {
        const b = g.enemy.find((b) => !b.remove && api.dist(v, b) < 61)
        if (b) {
          drawRay(g, v, b, blue, api)
          b.remove = true
          v.guard = 1.44
          api.ring(g, b.x, b.y, 10, mint)
        }
      }
    } else if (p.gun === 'twin') {
      const foe = api.nearest(g, v, 420, (e) => !(e.warn > 0))
      if (foe) v.aim = api.angle(v, foe)
      if (v.wait <= 0 && foe) {
        v.wait = 0.47
        spark(g, p, v, v.aim, 544, 22, api)
        if (g.m.wp_fork2) spark(g, p, v, v.aim + PI, 544, 22, api)
      }
      if (!close(g, v)) v.life = 0
    }
    if (v.life <= 0) s.units.splice(j, 1)
  }
}
function guard(g, p, s, u, api) {
  if (!g.m.wp_guard || u.fire || s.rest < 0.31) return
  const b = g.enemy.find((b) => !b.remove && api.dist(b, p) < 40)
  if (!b) return
  b.remove = true
  s.rest = 0
  api.ring(g, p.x, p.y, 45, cream)
  api.sound(g, 'kick', p.x)
  spark(g, p, p, atan2(-b.vy, -b.vx), 511, 69, api, { r: 5, smart: true, through: 1 })
  if (g.m.wp_guard2)
    for (const e of g.foes) {
      if (live(g, e, api))
        api.round(g, p, p.x, p.y, api.angle(p, e), 491, 46, 'saw', { r: 6, through: 2 })
    }
}
function sweep(g, p, s, u, api) {
  if (!g.m.wp_edge) return
  if (!u.fire) {
    s.turns = 0
    return
  }
  s.turns += api.dt * 10.2
  const edge = plus(p, p.face > 0 ? s.turns : PI - s.turns, 34)
  if (s.cool <= 0) {
    s.cool = 0.083
    pathHit(g, p, p, edge, 12, 9, api)
  }
  if (s.turns > TAU) {
    s.turns -= TAU
    if (g.m.wp_edge2)
      for (let a of [0, PI])
        api.round(g, p, p.x, p.y, a, 244, 35, 'saw', { r: 13, through: 5, life: 1 })
  }
}
function scissors(g, p, s, u, api) {
  const dir = sign(u.move)
  if (g.m.wp_cross && dir && s.direction && dir !== s.direction && u.fire && s.cool <= 0) {
    s.cool = 0.55
    const x = p.x + dir * 109,
      y = clamp(p.y - 19, g.ceiling + 40, 209)
    for (let j of [-1, 1])
      beam(g, p, { x: p.x, y: y + j * 34 }, { x: x + dir * 109, y: y - j * 34 }, 24, 7, pink, api)
    if (g.m.wp_cross2) beam(g, p, { x, y: g.ceiling }, { x, y: 244 }, 66, 20, cream, api)
    api.ring(g, x, y, 17, pink)
  }
  if (dir) s.direction = dir
}
function tick(g, p, u, api) {
  const s = init(g, p)
  if (!s) return
  s.cool = max(0, s.cool - api.dt)
  s.rest += api.dt
  s.moving = abs(u.move) > 0.1 || abs(p.vx) > 48
  if (p.gun === 'maul') {
    if (u.fire) s.rest = 0
    guard(g, p, s, u, api)
    sweep(g, p, s, u, api)
  }
  if (p.gun === 'twin') {
    scissors(g, p, s, u, api)
    if (g.m.wp_sign && u.fire) {
      const last = s.points[s.points.length - 1]
      if (!last || api.dist(last, p) > 16) add(s.points, point(p), 12)
    }
  }
  if (s.held && !u.fire) release(g, p, s, api)
  s.held = !!u.fire
  localEffects(g, p, s, api)
  timedLines(g, p, s, api)
  units(g, p, s, api)
}

// Weapon effects are deliberately smaller than enemy tells. Lines stay thin,
// and the silhouette of the owner is always drawn on top of the effect.
function emberTrail(c, from, to, t) {
  line(c, from.x, from.y, to.x, to.y, fireColor)
  const len = hypot(to.x - from.x, to.y - from.y)
  const n = max(1, Math.ceil(len / 7))
  for (let i = 0; i < n; i++) {
    const x = from.x + ((to.x - from.x) * i) / n,
      y = from.y + ((to.y - from.y) * i) / n
    const h = 3 + sin(t * 29 + i + x) * 2
    rect(c, x, y - h, 2, h, fireColor)
    rect(c, x, y - h * 0.47, 1, h * 0.47, gold)
  }
}
function blade(c, o, t, r = 5) {
  disk(c, o.x, o.y, r, dark)
  for (let i = 0; i < 5; i++) {
    const a = t * 12 + (i * TAU) / 5
    const u = plus(o, a, r + 2),
      v = plus(o, a + 0.8, r * 0.7)
    line(c, u.x, u.y, v.x, v.y, cream, 2)
  }
  disk(c, o.x, o.y, 2, mint)
}
function drawZone(c, g, p, z, t) {
  const { x, y } = z
  switch (p.gun) {
    case 'rivet':
      rect(c, x - 1, y, 3, 5, gold)
      rect(c, x, y + 5, 1, 2, cream)
      break
    case 'scatter':
      disk(c, x, y, 6, dark)
      for (let i = 0; i < 4; i++) {
        const a = t * 3 + (i * PI) / 2,
          b = plus(z, a, 6)
        rect(c, b.x - 1, b.y - 1, 3, 3, gold)
      }
      rect(c, x - 2, y - 2, 5, 5, z.life < 0.4 && sin(t * 42) < 0 ? cream : pink)
      break
    case 'rail':
      rect(c, x - 2, y - 14, 5, 11, dark)
      rect(c, x - 1, y - 13, 3, 9, blue)
      rect(c, x - 4, y - 14, 9, 3, cream)
      for (let j = y - 17; j > g.ceiling; j -= 10) rect(c, x + sin(t * 25 + j) * 2, j, 1, 4, blue)
      break
    case 'saw':
      blade(c, z, t, 6)
      break
    case 'forge':
      if (z.gravity) {
        disk(c, x, y, 6, dark)
        ring(c, x, y, 8, pink)
        for (let j = 0; j < 8; j++) {
          const orbit = plus(z, t * 5 + j * 2, 31 - 22 * ((t + j * 0.21) % 1))
          rect(c, orbit.x - 1, orbit.y - 1, 2, 2, j < z.stash ? gold : blue)
        }
      } else {
        emberTrail(c, { x: x - 25, y: 242 }, { x: x + 25, y: 242 }, t)
        if (z.erupt && z.life > 0.61) {
          for (let j = -2; j <= 2; j++)
            rect(c, x + j * 5, 175 + sin(t * 27 + j) * 21, 3, 37, j % 2 ? fireColor : gold)
        }
      }
      break
    case 'twin': {
      const w = (z.ttl - z.life) * 130
      emberTrail(c, { x: x - w, y: 241 }, { x: x + w, y: 241 }, t)
      break
    }
  }
}
function drawUnit(c, p, v, t, m) {
  if (p.gun === 'saw') {
    blade(c, v, t)
    return
  }
  const { x, y } = v
  if (p.gun === 'swarm') {
    const dy = sin(t * 47) * 3
    for (const j of [-1, 1]) line(c, x + 2 * j, y - 1, x + 7 * j, y - 2 + dy, blue, 2)
    disk(c, x, y, 4, dark)
    rect(c, x - 3, y - 2, 6, 4, gold)
    rect(c, x, y - 3, 2, 6, dark)
    rect(c, x + 2 * p.face, y - 2, 2, 2, cream)
  }
  if (p.gun === 'twin') {
    rect(c, x - 7, y + 4, 15, 4, dark)
    rect(c, x - 5, y + 5, 11, 1, gold)
    const nose = plus(v, v.aim, 10)
    line(c, x - 1, y - 1, nose.x - 1, nose.y - 1, dark, 3)
    line(c, x, y, nose.x, nose.y, blue)
    if (m.wp_fork2) {
      const rear = plus(v, v.aim + PI, 10)
      line(c, x - 1, y - 1, rear.x - 1, rear.y - 1, dark, 3)
      line(c, x, y, rear.x, rear.y, blue)
    }
    disk(c, x, y, 5, dark)
    disk(c, x, y, 3, mint)
    rect(c, x - 1, y - 1, 3, 3, dark)
  }
}
function draw(c, g, t) {
  const m = g.m
  for (const p of g.players) {
    const s = p.wp
    if (!s || !p.hp || s.level !== g.level) continue
    for (const z of s.spots) drawZone(c, g, p, z, t)
    for (const b of s.beams) {
      if (p.gun === 'twin') emberTrail(c, b.from, b.to, t)
      else {
        const col = p.gun === 'rail' ? blue : mint
        line(c, b.from.x, b.from.y, b.to.x, b.to.y, col)
        for (const e of [b.from, b.to]) {
          disk(c, e.x, e.y, 3, dark)
          disk(c, e.x, e.y, 1, col)
        }
        const f = (t * 2) % 1
        rect(
          c,
          b.from.x + (b.to.x - b.from.x) * f - 1,
          b.from.y + (b.to.y - b.from.y) * f - 1,
          3,
          3,
          cream,
        )
      }
    }
    for (const v of s.units) drawUnit(c, p, v, t, m)
    if (p.gun === 'rivet') {
      if (s.post) rect(c, s.post.x - 2, s.post.y - 3, 4, 6, mint)
      for (let i = 0; i < s.charges; i++) rect(c, p.x - 7 + 3 * i, p.y + 11, 2, 3, gold)
      if (m.wp_salute && s.trigger % 6 === 5)
        disk(c, p.x + 18 * cos(p.angle), p.y + 18 * sin(p.angle), 3, gold)
    } else if (p.gun === 'scatter') {
      if (m.wp_choke && p.ground && !s.moving) {
        const muzzle = plus(p, p.angle, 23)
        for (const side of [-1, 1]) {
          const edge = plus(muzzle, p.angle + PI / 2, 4 * side)
          rect(c, edge.x - 1, edge.y - 1, 3, 2, blue)
        }
      }
      if (m.wp_mine2) {
        for (let i = 1; i < s.spots.length; i++) {
          const a = s.spots[i - 1],
            b = s.spots[i]
          const n = max(1, Math.ceil(hypot(a.x - b.x, a.y - b.y) / 9))
          for (let j = 1; j < n; j++)
            rect(c, a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, 1, 1, pink)
        }
      }
    } else if (p.gun === 'rail') {
      if (m.wp_tap && s.rest >= 1)
        for (let j = 19; j < 129; j += 8)
          rect(c, p.x + j * cos(p.angle), p.y + j * sin(p.angle), 2, 1, cream)
      for (const v of s.points) ring(c, v.x, v.y, 5, blue)
      if (s.takeoff) {
        ring(c, s.takeoff.x, s.takeoff.y, 7, mint)
        disk(c, s.takeoff.x, s.takeoff.y, 2, mint)
      }
    } else if (p.gun === 'swarm' && s.charges > 0) {
      for (let n = 0; n < s.charges; n++) {
        const u = plus(p, (TAU * n) / s.charges + t * 4, 15)
        disk(c, u.x, u.y, 2, dark)
        disk(c, u.x, u.y, 1, gold)
      }
    } else if (p.gun === 'maul') {
      if (s.turns) {
        const tip = plus(p, p.face > 0 ? s.turns : PI - s.turns, 34)
        line(c, p.x, p.y, tip.x, tip.y, blue, 2)
        blade(c, tip, t, 8)
      }
      if (m.wp_guard && s.rest >= 0.31) ring(c, p.x, p.y, 17, blue)
      if (s.landReady) for (let x = -1; x <= 1; x++) rect(c, p.x + x * 4, p.y + 14, 2, 5, gold)
    } else if (p.gun === 'twin') {
      for (let i = 0; i < s.points.length; i++) {
        const z = s.points[i],
          next = s.points[i + 1] || p
        line(c, z.x, z.y, next.x, next.y, pink)
        disk(c, z.x, z.y, 2, dark)
        disk(c, z.x, z.y, 1, gold)
      }
    }
  }
}
