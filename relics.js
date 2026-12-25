import { rect, line, roundSprite as disk, ring, gold, mint, cream, dark, clamp } from './ink.js'

// Every line starts with four independent finds. Mid-tier devices and their
// final forms stay out of the draft until their parent is on the train.
export const relics = {}
function family(name, rows) {
  for (const [id, title, description, parent] of rows)
    relics['rl_' + id] = [title, description, 'relic', name, parent ? 'rl_' + parent : null]
}
family('venom', [
  ['acid', 'Acid bath', 'Hits stack four layers of acid.'],
  ['tar', 'Oil spill', 'Hits leave slicks that slow bullets.'],
  ['sac', 'Blister', 'Two quick volleys burst a poison sac.'],
  ['dart', 'Snake eyes', 'Dart machines as they wind up.'],
  ['spores', 'Contagion', 'Acid spreads when the host dies.', 'acid'],
  ['flare', 'Flash point', 'Land near slicks to ignite them.', 'tar'],
  ['fangs', 'Fangs', 'Burst sacs spray needles in a ring.', 'sac'],
  ['mist', 'Nerve gas', 'Dead hosts leave bullet-eating fog.', 'spores'],
  ['pit', 'Fire pit', 'Ignited slicks burn for 2 seconds.', 'flare'],
])
family('acrobat', [
  ['glide', 'Parachute', 'Hold jump to glide on the way down.'],
  ['wall', 'Wall hop', 'Jump again at a wall to spring off.'],
  ['spring', 'Heel springs', 'Jump just after landing for extra lift.'],
  ['turn', 'Fishtail', 'Reverse in midair to fling shrapnel.'],
  ['talons', 'Talons', 'Glide onto a foe to hit it and vault.', 'glide'],
  ['ledge', 'Rail splitter', 'Wall hops fire a piercing lance.', 'wall'],
  ['springGun', 'Hairpin', 'Spring jumps arm one heavy volley.', 'spring'],
  ['catch', 'Sky catcher', 'Glide to catch shots. Vault to return.', 'talons'],
  ['drums', 'Steel drums', 'Spring jumps prime twin floor waves.', 'springGun'],
])
family('parry', [
  ['graze', 'Close shave', 'Graze bullets to charge a volley.'],
  ['draw', 'Quick guard', 'Fire after a pause to parry up close.'],
  ['brace', 'Brace', 'Stand still to catch one bullet.'],
  ['toss', 'Juggler', 'Jump near bullets to toss them back.'],
  ['weave', 'Tripwire', 'Grazing also chills a nearby foe.', 'graze'],
  ['answer', 'Foil', 'A quick guard parry fires a lance.', 'draw'],
  ['bubble', 'Canopy', 'Bracing slows shots around you.', 'brace'],
  ['loom', 'Needlework', 'Every third graze hits chilled foes.', 'weave'],
  ['bell', 'Bell ringer', 'Quick guard parries halt enemy shots.', 'answer'],
])
family('debt', [
  ['bet', 'Win streak', 'From chain 3, kills pay extra scrap.'],
  ['purse', 'Loose change', 'On hit, spend 3 scrap on a coin fan.'],
  ['broke', 'On the house', 'Below 8 scrap, first hits steal 1.'],
  ['bounty', 'Wanted poster', 'Kill the gold target unhurt for 5.'],
  ['gilt', 'Gilded frame', 'Every fifth chain kill gives overdrive.', 'bet'],
  ['refund', 'Cash back', 'Kill within 2s of a coin fan to heal.', 'purse'],
  ['prize', 'Rush order', 'Take a bounty in 5s to heal too.', 'bounty'],
  ['mint', 'The mint', 'At chain 3+, coins burst on pickup.', 'gilt'],
  ['poster', 'Double bounty', 'Claim a bounty to post a second.', 'prize'],
])
family('medic', [
  ['patch', 'Triage', 'Avoid hits for 4s to heal once per leg.'],
  ['rescue', 'Lifeline', 'Reel hearts and boosts in from afar.'],
  ['panic', 'Distress flare', 'At 3 HP or less, hits chill foes.'],
  ['wire', 'Hot lead wire', 'Pickups zap the nearest foe.'],
  ['stitch', 'Sutures', 'Triage can work again after 8s.', 'patch'],
  ['pack', 'Trauma kit', 'Hearts project a brief bullet screen.', 'rescue'],
  ['rush', 'Adrenaline', 'Distress flares trigger overdrive.', 'panic'],
  ['dose', 'Booster', 'Triage also readies your core.', 'stitch'],
  ['reserve', 'Transfusion', 'Bank a spare heart at full health.', 'pack'],
])
family('weather', [
  ['hail', 'Hailstone', 'Call down ice over a foe every 2s.'],
  ['static', 'Static charge', 'Travel to call a lightning strike.'],
  ['fog', 'Smokescreen', 'Kills leave fog that slows bullets.'],
  ['gust', 'Tailwind', 'Sprinting steers enemy shots away.'],
  ['comet', 'Blue comet', 'Hailstones burst into ice shards.', 'hail'],
  ['thunder', 'Thunderhead', 'Lightning leaves a charged cloud.', 'static'],
  ['sight', 'Fog lamps', 'Shooting through fog guides rounds.', 'fog'],
  ['blizzard', 'Whiteout', 'Ice strikes freeze shots in a column.', 'comet'],
  ['monsoon', 'Cloudburst', 'Clouds arc between nearby targets.', 'thunder'],
])
const acid = '#cdf64b',
  frost = '#90deff',
  iris = '#b09dff'
const { abs, hypot, min, max, PI, sin, cos } = Math

function loadout() {
  return {
    landAt: -1,
    turnAt: 0,
    wallAt: 0,
    sail: false,
    sailAt: 0,
    nets: 0,
    charge: 0,
    grazes: 0,
    lastShot: -2,
    trigger: 0,
    brace: 0,
    juggleAt: 0,
    hurtAt: 0,
    reserve: false,
    paidUntil: 0,
    repairAt: 0,
    usedKit: false,
    steps: 0,
  }
}
function stage(g) {
  g.relicState = {
    level: g.level,
    zones: [],
    hailAt: 1.4,
    frame: -1,
    posted: 0,
    bounty: 0,
    deadline: 0,
  }
  for (const p of g.players) p.rl = loadout()
}

function state(g) {
  if (!g.relicState || g.relicState.level !== g.level) stage(g)
  return g.relicState
}
const pilot = (p) => (p.rl ??= loadout())
const valid = (g, e, api) =>
  e.hp > 0 &&
  !e.object &&
  !e.vault &&
  !(e.warn > 0) &&
  api.inside(g, e) &&
  !(e.kind === 'boss' && g.brake)
const eligible = (g, api) => (e) => valid(g, e, api)
function status(g, p) {
  const party = state(g)
  return [party, pilot(p)]
}
function zone(g, p, type, x, y, r, duration) {
  const { zones } = state(g)
  // Overlapping pools refresh instead of multiplying damage and visual effects.
  if (type !== 'hail') {
    const pool = zones.find((z) => z.type === type && hypot(z.x - x, z.y - y) < r * 0.42)
    if (pool) {
      Object.assign(pool, { until: g.clock + duration, x, y, owner: p.id })
      return pool
    }
  }
  // Per-kind limits protect strategically placed zones from rapid-fire effects.
  const existing = zones.filter((z) => z.type === type)
  if (existing.length >= 6) zones.splice(zones.indexOf(existing[0]), 1)
  const z = { type, x, y, r, until: g.clock + duration, last: g.clock, owner: p.id }
  zones.push(z)
  return z
}
function splinters(g, p, x, y, n, damage, api, offset = 0) {
  for (let i = 0; i < n; i++) {
    api.round(g, p, x, y, offset + (i * 2 * PI) / n, 285, damage, 'spark', {
      life: 0.51,
      source: 'relic',
    })
  }
}
function lance(g, p, origin, a, d, api) {
  api.round(g, p, origin.x, origin.y, a, 722, d, 'spark', {
    through: 7,
    r: 5,
    life: 0.65,
    source: 'relic',
  })
}
function target(g, p, api, range = 430) {
  return api.nearest(g, p, range, eligible(g, api))
}
function bolt(g, p, e, d, api, from = p, col = mint) {
  api.ray(g, from.x, from.y, e.x, e.y, col)
  api.damage(g, e, d, p, 'relic')
}
function infect(g, p, e, layers = 1) {
  if (!e.rlAcid || e.rlAcid.until <= g.clock) e.rlAcid = { layers: 0, next: g.clock + 0.25 }
  const a = e.rlAcid
  a.layers = min(4, a.layers + layers)
  a.until = g.clock + 2.12
  a.owner = p.id
}
function shot(g, p, b) {
  if (g.m.rl_sac) b.rlVolley = p.id + ':' + g.clock
}
function mark(g, p, e, volley, api) {
  const m = g.m,
    t = g.clock
  if (m.rl_acid) infect(g, p, e)
  if (m.rl_sac && e.rlVolley !== volley) {
    e.rlVolley = volley
    if (e.rlBlister > t) {
      e.rlBlister = 0
      e.rlCool = t + 0.47
      api.ring(g, e.x, e.y, 24, acid)
      api.damage(g, e, 31, p, 'relic')
      if (m.rl_fangs) splinters(g, p, e.x, e.y, 7, 10, api, 0.24)
    } else if (!(e.rlCool > t)) e.rlBlister = t + 0.95
  }
}

function hit(g, b, e, api) {
  if (!b.main || e.object || e.vault || e.warn > 0 || (g.brake && e.kind === 'boss')) return
  const m = g.m,
    p = b.p,
    t = g.clock
  if (m.rl_broke && !e.rlTapped) {
    e.rlTapped = true
    if (g.scrap < 8) {
      g.scrap++
      api.burst(g, e.x, e.y, gold, 4)
    }
  }
  if (m.rl_tar && !(e.rlTar > t)) {
    e.rlTar = t + 0.91
    zone(g, p, 'tar', e.x, e.y, 46, 3.2)
  }
  if (e.hp > 0) mark(g, p, e, b.rlVolley ?? t, api)
}
function travel(g, b, api) {
  if (!g.m.rl_sight || b.rlSight || !b.main) return
  const cloud = state(g).zones.find((z) => z.type === 'fog' && api.dist(z, b) < z.r)
  if (cloud) {
    b.rlSight = true
    b.smart = true
    // Already self-guided ordnance burns a little hotter in the fog, too.
    b.d *= 1.22
    api.burst(g, b.x, b.y, frost, 2)
  }
}
function fire(g, p, info, api) {
  if (info.echo) return
  const [s, r] = status(g, p),
    t = g.clock,
    m = g.m
  if (r.springGun) {
    r.springGun = false
    info.d *= 1.75
    info.k *= 1.15
    api.ring(g, p.x, p.y, 17, gold)
  }
  if (r.charge) {
    info.d *= 1 + 0.28 * r.charge
    r.charge = 0
    api.ring(g, p.x, p.y, 19, iris)
  }
  if (m.rl_draw && r.trigger <= 0.14 && t - r.lastShot >= 0.45) {
    // A deliberate pause is required. Catch only the nearest incoming round.
    const shot = g.enemy
      .filter((b) => !b.remove && api.dist(b, p) < 49)
      .sort((a, b) => api.dist(a, p) - api.dist(b, p))[0]
    if (shot) {
      reflect(g, p, shot, api, 56)
      api.pop(g, p.x, p.y - 18, 'PARRY', iris)
      api.impact(g, 1.8, 0.04)
      if (m.rl_answer) lance(g, p, p, info.a, 64, api)
      if (m.rl_bell) {
        s.silence = t + 0.73
        api.ring(g, p.x, p.y, 104, iris)
        for (const b of g.enemy) if (!b.remove) scaleBullet(b, 0)
      }
    }
  }
  r.lastShot = t
}
function reflect(g, p, b, api, d) {
  b.remove = true
  const foe = target(g, b, api)
  let a = foe ? api.angle(b, foe) : Math.atan2(-b.vy, -b.vx)
  api.round(g, p, b.x, b.y, a, 446, d, 'spark', { smart: true, r: 4, source: 'relic' })
  api.ring(g, b.x, b.y, 13, iris)
  api.sound(g, 'hit', p.x)
}

// Restore the last free velocity after stasis. Overlapping fog, shields and
// oil use the strongest reduction, never exponential slowdowns.
function scaleBullet(b, factor) {
  if (factor === 0) {
    if (!b.rlHold) b.rlHold = [b.vx, b.vy]
    b.vx = b.vy = 0
    return
  }
  if (b.rlHold) {
    ;[b.vx, b.vy] = b.rlHold
    b.rlHold = null
  }
  const prev = b.rlScale || 1
  if (factor === prev) return
  b.vx *= factor / prev
  b.vy *= factor / prev
  b.rlScale = factor
}
function graze(g, p, b, api) {
  const r = pilot(p),
    m = g.m
  b.rlPassed = true
  r.charge = min(r.charge + 1, 3)
  r.grazes++
  api.burst(g, p.x, p.y, iris, 4)
  if (m.rl_weave) {
    const e = target(g, p, api, 196)
    if (e) {
      e.ice = max(e.ice || 0, 1.45)
      api.ray(g, p.x, p.y, e.x, e.y, frost)
    }
  }
  if (m.rl_loom && r.grazes % 3 === 0) {
    for (const e of g.foes) if (e.ice > 0 && valid(g, e, api)) bolt(g, p, e, 51, api, p, iris)
  }
}
function bulletControl(g, p, u, api) {
  const [s, r] = status(g, p),
    m = g.m,
    t = g.clock
  if (m.rl_brace)
    r.brace = p.ground && !u.move && abs(p.vx) < 25 ? min(1, r.brace + api.dt / 0.8) : 0
  const gust = m.rl_gust && abs(p.vx) > 156 && !p.dash && p.ground
  for (const b of g.enemy) {
    if (b.remove) continue
    const d = api.dist(b, p)
    if (gust && d < 60 && !b.rlGust && !b.rlHold) {
      b.rlGust = true
      const side = b.y > p.y ? 1 : -1
      b.vy += side * 126 * (b.rlScale || 1)
      api.burst(g, b.x, b.y, cream, 3)
    }
    if (r.sail && m.rl_catch && r.nets < 3 && d < 30) {
      b.remove = true
      r.nets++
      api.ring(g, b.x, b.y, 10, mint)
      continue
    }
    if (r.brace >= 1 && d < 29) {
      r.brace = 0
      b.remove = true
      api.ring(g, b.x, b.y, 18, frost)
      api.sound(g, 'hit', p.x)
      continue
    }
    if (m.rl_bubble && r.brace > 0.23 && d < 62) {
      b.rlVeil = t + 0.04
      if (!b.rlHold) scaleBullet(b, 0.31)
    }
    if (
      m.rl_graze &&
      !b.rlPassed &&
      d > 7 + b.r &&
      d < 22 + b.r &&
      (b.x - p.x) * (b.vx - p.vx) + (b.y - p.y) * (b.vy - p.vy) > 0
    )
      graze(g, p, b, api)
  }
}
function jump(g, p, api) {
  const r = pilot(p),
    m = g.m,
    t = g.clock
  if (m.rl_spring && t - r.landAt < 0.17) {
    r.landAt = -1
    p.vy -= 93
    if (m.rl_springGun) r.springGun = true
    if (m.rl_drums) r.drums = true
    api.ring(g, p.x, p.y + 9, 19, mint)
  }
  if (m.rl_toss && t >= r.juggleAt) {
    const b = g.enemy.find((b) => !b.remove && api.dist(b, p) < 44)
    if (b) {
      reflect(g, p, b, api, 39)
      r.juggleAt = t + 0.4
    }
  }
}
function land(g, p, vy, api) {
  const [s, r] = status(g, p)
  if (vy > 45) r.landAt = g.clock
  if (r.drums) {
    r.drums = false
    for (let a of [0, PI]) lance(g, p, { x: p.x, y: p.y - 3 }, a, 54, api)
  }
  if (g.m.rl_flare) {
    for (const z of s.zones.slice())
      if (z.type === 'tar' && z.until > g.clock && api.dist(p, z) < 89) {
        z.until = g.clock
        api.explosion(g, p, z.x, z.y, 64, 48)
        if (g.m.rl_pit) zone(g, p, 'pit', z.x, z.y, 48, 2)
      }
  }
}
function mobility(g, p, u, api) {
  const r = pilot(p),
    t = g.clock,
    m = g.m
  r.sail = !!(m.rl_glide && u.hold && !u.down && !p.slam && !p.ground && p.vy > 0 && !p.dash)
  if (r.sail) p.vy = min(61, p.vy)
  if (p.ground || p.dash) return
  if (m.rl_wall && (u.jump || p.jumpBuf > 0) && !p.coyote && t >= r.wallAt) {
    const side = p.x <= g.left + 5 ? 1 : p.x >= g.right - 5 ? -1 : 0
    if (side) {
      p.vy = -294
      p.vx = side * 227
      p.face = side
      p.cut = true
      p.jumpBuf = 0
      r.wallAt = t + 0.3
      api.burst(g, p.x, p.y, mint, 8)
      api.sound(g, 'jump', p.x)
      if (m.rl_ledge) lance(g, p, p, side > 0 ? 0 : PI, 63, api)
    }
  }
  if (m.rl_turn && u.move * p.vx < -139 && t >= r.turnAt) {
    r.turnAt = t + 0.62
    const a = p.vx > 0 ? 0 : PI
    for (let k = -1; k < 2; k++)
      api.round(g, p, p.x, p.y, a + k * 0.23, 410, 18, 'spark', { life: 0.46, source: 'relic' })
    api.burst(g, p.x, p.y, cream, 5)
  }
}
function after(g, p, u, api) {
  const [s, r] = status(g, p),
    m = g.m,
    t = g.clock
  if (m.rl_talons && r.sail && !p.ground && p.vy >= 0 && t >= r.sailAt) {
    const e = api.nearest(g, p, 13, (b) => b.y > p.y && valid(g, b, api))
    if (e) {
      api.damage(g, e, 52, p, 'relic')
      r.sailAt = t + 0.38
      p.vy = -244
      p.cut = true
      r.sail = false
      p.inv = max(p.inv, 0.12)
      api.ring(g, p.x, p.y, 25, mint)
      api.sound(g, 'jump', p.x)
      if (r.nets) {
        for (let k = 0; k < r.nets; k++) {
          const a = PI / 2 + 0.42 * (k - (r.nets - 1) * 0.5)
          api.round(g, p, p.x, p.y, a, 418, 38, 'spark', { smart: true, source: 'relic' })
        }
        r.nets = 0
      }
    }
  }
  if (m.rl_static && p.hp > 0 && !p.dash) {
    const travelled = hypot(p.x - r.startX, p.y - r.startY)
    if (travelled < 11) r.steps = min(342, r.steps + travelled)
    if (r.steps >= 336) {
      let foe = target(g, p, api)
      if (foe) {
        r.steps = 0
        bolt(g, p, foe, 44, api, { x: foe.x - 8, y: 18 - g.lift }, frost)
        api.ring(g, foe.x, foe.y, 18, frost)
        if (m.rl_thunder) zone(g, p, 'storm', foe.x, foe.y, 93, 2.15)
      }
    }
  }
}

function bounty(g, p, s, api) {
  if (!g.m.rl_bounty || s.lost) return
  if (s.bounty) {
    if (!g.foes.some((e) => e.uid === s.bounty && e.hp > 0 && e.x >= g.cam - 25)) {
      s.bounty = 0
      s.lost = true
    }
    return
  }
  if (s.posted >= (g.m.rl_poster ? 2 : 1)) return
  const wanted = target(g, p, api)
  if (wanted) {
    s.bounty = wanted.uid
    s.deadline = g.clock + 5
    s.posted++
    api.ring(g, wanted.x, wanted.y, wanted.r + 9, gold)
  }
}
function kill(g, p, e, src, api) {
  if (e.object) return
  const [s, r] = status(g, p),
    m = g.m,
    t = g.clock
  if (s.bounty === e.uid) {
    s.bounty = 0
    g.scrap += 5
    if (m.rl_prize && s.deadline >= t) api.heal(g, p)
    api.pop(g, e.x, e.y - 30, '+5', gold)
  }
  if (m.rl_bet && g.chain >= 3) g.scrap++
  if (m.rl_gilt && g.chain && g.chain % 5 === 0) {
    p.boost = max(p.boost, 3)
    api.burst(g, p.x, p.y, gold, 9)
  }
  if (r.paidUntil > t) {
    r.paidUntil = 0
    api.heal(g, p)
  }
  if (m.rl_fog) zone(g, p, 'fog', e.x, e.y, 50, 2.6)
  if (m.rl_spores && e.rlAcid?.until >= t) {
    for (const next of g.foes) {
      if (next === e || !valid(g, next, api) || api.dist(e, next) > 108) continue
      infect(g, p, next, 2)
      api.ray(g, e.x, e.y, next.x, next.y, acid)
    }
    if (m.rl_mist) zone(g, p, 'mist', e.x, e.y, 54, 2)
  }
}

function hurt(g, p, x, api) {
  const [s, r] = status(g, p),
    m = g.m,
    t = g.clock
  r.hurtAt = t
  if (s.bounty) {
    s.bounty = 0
    s.lost = true
  }
  if (m.rl_purse && g.scrap >= 3) {
    g.scrap -= 3
    r.paidUntil = m.rl_refund ? t + 2 : 0
    const e = target(g, p, api)
    const a = e ? api.angle(p, e) : x > p.x ? 0 : PI
    for (let j = -2; j <= 2; j++)
      api.round(g, p, p.x, p.y, a + j * 0.25, 406, 21, 'spark', {
        r: 4,
        through: 1,
        source: 'relic',
      })
    api.pop(g, p.x, p.y - 18, '-3', gold)
  }
  // Runs before the damage is subtracted. 4 HP means the hit leaves 3.
  if (m.rl_panic && p.hp <= 4) {
    for (const e of g.foes) if (valid(g, e, api) && api.dist(p, e) < 188) e.ice = max(e.ice, 2)
    api.ring(g, p.x, p.y, 82, frost)
    if (m.rl_rush) p.boost = max(p.boost, 4)
  }
  return false
}
function collect(g, p, item, api) {
  const m = g.m,
    r = pilot(p)
  if (m.rl_wire) {
    const e = target(g, p, api, 234)
    if (e) bolt(g, p, e, 21, api, p, gold)
  }
  if (m.rl_mint && item.kind === 'coin' && g.chain >= 3) api.explosion(g, p, p.x, p.y, 60, 33)
  if (m.rl_pack && item.kind === 'heart') {
    r.screen = g.clock + 1.8
    api.ring(g, p.x, p.y, 42, mint)
  }
}
function medicine(g, p, api) {
  const m = g.m,
    r = pilot(p),
    t = g.clock
  if (r.reserve && p.hp > 0 && p.hp < p.max) {
    r.reserve = false
    api.heal(g, p)
    r.screen = t + 1.8
  }
  if (
    m.rl_patch &&
    p.hp < p.max &&
    t - r.hurtAt >= 4 &&
    t >= r.repairAt &&
    (!r.usedKit || m.rl_stitch)
  ) {
    api.heal(g, p)
    r.repairAt = t + 8
    r.usedKit = true
    if (m.rl_dose) p.coreCD = 0
  }
  if (m.rl_rescue) {
    const need = g.players.some((q) => q.hp > 0 && q.hp < q.max)
    for (const item of g.drops) {
      if (item.kind !== 'heart' && item.kind !== 'speed') continue
      const heart = item.kind === 'heart'
      if (heart && p.hp === p.max && (!m.rl_reserve || r.reserve || need)) continue
      const d = api.dist(item, p)
      if (
        d > 162 ||
        g.players.some(
          (q) => q !== p && q.hp > 0 && (!heart || q.hp < q.max) && api.dist(item, q) < d,
        )
      )
        continue
      if (heart && p.hp === p.max && d < 18) {
        r.reserve = true
        g.drops = g.drops.filter((v) => v !== item)
        api.pop(g, p.x, p.y - 18, 'STORED', mint)
        api.sound(g, 'pickup', p.x)
        collect(g, p, item, api)
        continue
      }
      item.x += (p.x - item.x) * 0.095
      item.y += (p.y - item.y) * 0.095
    }
  }
  if (r.screen > t) {
    for (const b of g.enemy) {
      if (!b.remove && api.dist(b, p) < 42) {
        b.remove = true
        api.burst(g, b.x, b.y, mint, 3)
      }
    }
  }
}

function weather(g, p, s, api) {
  const t = g.clock,
    m = g.m
  if (m.rl_hail && s.hailAt <= t) {
    const e = target(g, p, api)
    if (e) {
      s.hailAt = t + 2
      const z = zone(g, p, 'hail', e.x, e.y, 35, 0.34)
      z.startY = 10 - g.lift
      z.uid = e.uid
    }
  }
  for (const z of s.zones) {
    const owner = g.players[z.owner]?.hp > 0 ? g.players[z.owner] : p
    if (z.type === 'hail') {
      const e = g.foes.find((e) => e.uid === z.uid)
      if (e && valid(g, e, api)) {
        z.x = e.x
        z.y = e.y
      }
      if (z.until <= t) {
        api.ring(g, z.x, z.y, z.r, frost)
        api.burst(g, z.x, z.y, frost, 6)
        for (const q of g.foes)
          if (valid(g, q, api) && api.dist(z, q) <= z.r + q.r) {
            q.ice = max(q.ice, 1.15)
            api.damage(g, q, 31, owner, 'relic')
          }
        if (m.rl_comet) splinters(g, owner, z.x, z.y, 8, 12, api)
        if (m.rl_blizzard) {
          for (const b of g.enemy) if (abs(b.x - z.x) < 52) b.rlFrozen = t + 1.03
          api.ray(g, z.x, z.startY, z.x, 244, frost)
        }
      }
    } else if (z.type === 'pit' && t - z.last >= 0.24) {
      z.last = t
      for (const q of g.foes)
        if (valid(g, q, api) && api.dist(q, z) < z.r + q.r) api.damage(g, q, 9, owner, 'relic')
    } else if (z.type === 'storm' && t - z.last >= 0.48) {
      z.last = t
      const e = target(g, z, api, z.r)
      if (e) {
        bolt(g, owner, e, 15, api, z, frost)
        if (m.rl_monsoon) {
          const next = api.nearest(g, e, 134, (q) => q !== e && valid(g, q, api))
          if (next) bolt(g, owner, next, 24, api, e, frost)
        }
      }
    }
  }
  s.zones = s.zones.filter((z) => z.until > t && z.x > g.cam - 150)
  for (const b of g.enemy) {
    if (b.remove) continue
    let speed = s.silence > t || b.rlFrozen > t ? 0 : b.rlVeil > t ? 0.31 : 1
    for (const z of s.zones) {
      if (api.dist(b, z) > z.r) continue
      if (z.type === 'mist') {
        b.remove = true
        api.burst(g, b.x, b.y, acid, 3)
        break
      }
      if (z.type === 'tar') speed = min(speed, 0.34)
      if (z.type === 'fog') speed = min(speed, 0.48)
    }
    scaleBullet(b, speed)
  }
}
function corrosion(g, p, api) {
  for (const e of g.foes) {
    if (!valid(g, e, api)) continue
    const a = e.rlAcid
    if (a && a.until >= g.clock && a.next <= g.clock) {
      a.next += 0.25
      const owner = g.players[a.owner]?.hp > 0 ? g.players[a.owner] : p
      api.damage(g, e, 2 * a.layers, owner, 'relic')
      api.burst(g, e.x, e.y, acid, 2)
    }
    if (e.hp > 0 && g.m.rl_dart && e.wind > 0.12 && !(e.rlDart > g.clock)) {
      e.rlDart = g.clock + 0.86
      infect(g, p, e)
      bolt(g, p, e, 14, api, p, acid)
    }
  }
}

function tick(g, p, u, api) {
  const [s, r] = status(g, p)
  // Projectiles, zones, bounty contracts, and corrosion belong to the crew.
  // Resolve them once even if the first pilot is down.
  if (s.frame !== g.clock) {
    s.frame = g.clock
    bounty(g, p, s, api)
    weather(g, p, s, api)
    if (g.m.rl_dart || g.m.rl_acid) corrosion(g, p, api)
  }
  r.startX = p.x
  r.startY = p.y
  r.trigger = u.fire ? r.trigger + api.dt : 0
  medicine(g, p, api)
  mobility(g, p, u, api)
  bulletControl(g, p, u, api)
}

function drawZone(c, z, t) {
  const { x, y, r, type } = z
  const fade = clamp((z.until - t) * 4, 0, 1)
  if (type === 'hail') {
    const Y = z.y + (z.startY - z.y) * clamp((z.until - t) / 0.34, 0, 1)
    line(c, x, Y, x, Y - 12, frost, 2)
    disk(c, x, Y, 5, dark)
    disk(c, x, Y, 4, frost)
    rect(c, x - 1, Y - 3, 2, 3, cream)
    rect(c, x - 6, y + 5, 13, 1, frost)
    return
  }
  if (type === 'storm') {
    const y0 = y - 29 + 2 * sin(4 * t)
    c.globalAlpha = 0.78 * fade
    for (let j = -1; j < 2; j++) disk(c, x + j * 7, y0 + 3 * abs(j), 7, '#4f5187')
    rect(c, x - 12, y0 + 4, 25, 3, iris)
    line(c, x - 2, y0 + 7, x + 1, y0 + 7, cream, 2)
    line(c, x + 1, y0 + 7, x - 1, y0 + 13, frost, 2)
    for (let j = 0; j < 6; j++) {
      const x1 = x + j * 6 - 16,
        y1 = y0 + 10 + ((t * 51 + j * 11) % 18)
      line(c, x1, y1, x1 - 1, y1 + 3, frost)
    }
    return
  }
  const col = type === 'mist' ? acid : type === 'tar' ? iris : type === 'pit' ? '#ff762d' : frost
  c.globalAlpha = fade * (type === 'tar' ? 0.3 : 0.17)
  disk(c, x, y, r, type === 'tar' ? dark : col)
  c.globalAlpha = fade * 0.86
  for (let j = 0; j < 16; j++) {
    const a = (PI * j) / 8 + t * 0.58
    const X = x + r * cos(a),
      Y = y + r * sin(a)
    line(c, X, Y, X - 5 * sin(a), Y + 5 * cos(a), col)
  }
  const base = y + 9
  if (type === 'tar' || type === 'pit') {
    const w = r * 0.67
    rect(c, x - w, base, 2 * w, 5, dark)
    rect(c, x - w - 4, base + 2, 2 * w + 8, 2, dark)
    rect(c, x - w + 8, base + 4, 2 * w - 16, 3, dark)
    if (type === 'tar') {
      rect(c, x - w + 3, base, 14, 2, iris)
      rect(c, x + 5, base + 3, 16, 1, '#5598cb')
    } else
      for (let i = -5; i <= 5; i++) {
        const h = 6 + 4 * sin(i * 2 + t * 14)
        rect(c, x + i * 5 - 2, base + 2 - h, 5, h + 2, '#e44622')
        rect(c, x + i * 5 - 1, base - h * 1.28, 2, h * 1.28 + 3, gold)
        rect(c, x + i * 5, base, 2, 3, cream)
      }
  }
  for (let j = 0; j < 9; j++) {
    const phase = (j * 0.63 + t * (type === 'pit' ? 2 : 0.59)) % 1
    const X = x + (j - 4) * r * 0.21,
      Y = y + (0.5 - phase) * r + sin(j * 17 + t) * 6
    if (type === 'pit') {
      rect(c, X - 1, Y, 3, 6, '#f54727')
      rect(c, X, Y - 3, 1, 6, gold)
    } else if (type === 'fog') {
      const start = X + 5 * sin(j + 2 * t)
      rect(c, start - 7, Y, 13, 2, '#85a9d9')
      rect(c, start - 4, Y - 2, 7, 2, '#85a9d9')
      rect(c, start - 2, Y - 3, 4, 1, cream)
    } else {
      const size = 2 + (j % 3)
      disk(c, X, Y, size, type === 'mist' ? '#86ae44' : dark)
      rect(c, X - 1, Y + 1 - size, size - 1, 1, col)
      if (type === 'mist') rect(c, X, Y + size - 1, 2, 1, acid)
    }
  }
}
function draw(c, g) {
  const t = g.clock,
    s = g.relicState
  if (!s || s.level !== g.level) return
  c.save()
  for (const z of s.zones) {
    c.globalAlpha = 1
    drawZone(c, z, t)
  }
  c.globalAlpha = 1
  for (const e of g.foes) {
    if (e.hp <= 0) continue
    const { x, y, r } = e
    if (s.bounty === e.uid) {
      const X = x - r - 4,
        Y = y - r - 10 + sin(6 * t)
      disk(c, X, Y, 5, dark)
      disk(c, X, Y, 4, gold)
      rect(c, X - 1, Y - 2, 2, 5, dark)
      line(c, X - 4, Y + 6, X + 2, Y + 8, gold)
      line(c, X + 2, Y + 8, X + 5, Y + 4, gold)
    }
    if (e.rlBlister > t) {
      disk(c, x + r, y - 4, 4, dark)
      disk(c, x + r, y - 4, 3, acid)
      rect(c, x + r - 1, y - 6, 2, 2, cream)
    }
    if (e.rlAcid?.until > t) {
      const n = e.rlAcid.layers
      for (let i = 0; i < n; i++) {
        const X = x + 4 * i - 2 * n
        rect(c, X, y + r + 3, 4, 5, dark)
        rect(c, X + 1, y + r + 4, 2, 3, acid)
      }
    }
  }
  for (const p of g.players) {
    const { x, y, rl: r } = p
    if (!r || p.hp <= 0) continue
    if (r.sail) {
      for (const side of [-1, 1]) {
        line(c, x + 4 * side, y, x + 14 * side, y - 21, cream)
        line(c, x, y - 25, x + 10 * side, y - 23, dark, 4)
        line(c, x + 10 * side, y - 23, x + 14 * side, y - 20, dark, 4)
        line(c, x, y - 24, x + 10 * side, y - 22, mint, 2)
        line(c, x + 10 * side, y - 22, x + 14 * side, y - 19, mint, 2)
      }
      rect(c, x - 4, y - 24, 9, 5, cream)
    }
    if (r.screen > t) ring(c, x, y, 40, mint)
    if (r.brace > 0.23) {
      for (let i = 0; i < r.brace * 16; i++) {
        const a = (i * PI) / 8 + t
        rect(c, x + 24 * cos(a), y + 24 * sin(a), 2, 2, r.brace >= 1 ? cream : frost)
      }
    }
    if (r.reserve) {
      rect(c, x - 16, y - 6, 7, 3, mint)
      rect(c, x - 14, y - 8, 3, 7, mint)
    }
    if (r.springGun) ring(c, x, y, 14, gold)
    if (g.m.rl_draw && t - r.lastShot >= 0.45 && r.trigger <= 0.14) {
      for (const side of [-1, 1]) {
        line(c, x + 11 * side, y - 3, x + 14 * side, y, iris)
        line(c, x + 11 * side, y + 3, x + 14 * side, y, iris)
      }
    }
    if (g.m.rl_static) {
      for (let i = 0; i < Math.floor((5 * r.steps) / 336); i++)
        rect(c, x - 7 + i * 3, y + 12, 2, 2, frost)
    }
    for (let i = 0; i < r.nets + r.charge; i++) {
      const a = (i * 2 * PI) / (r.nets + r.charge) + t * 3
      const X = x + 16 * cos(a),
        Y = y + 16 * sin(a)
      disk(c, X, Y, 3, dark)
      disk(c, X, Y, 2, i < r.nets ? mint : iris)
    }
  }
  c.restore()
}

export const relicHooks = {
  stage,
  tick,
  after,
  fire,
  shot,
  hit,
  travel,
  jump,
  land,
  hurt,
  kill,
  collect,
  draw,
}
