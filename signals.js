import { midbosses, allBosses as bosses, pull, pick, home, jobs, scenes, deal, total, mods } from './catalog.js'
import { rect, disk, line, ring, cream, mint, gold, red, dark, clamp } from './ink.js'
import { addFoe, fit, sound, record } from './run.js'
import { dispatchOffer, acceptDispatch } from './dispatches.js'
const { abs, max, min, cos, sin, PI } = Math
// A private stream per signal keeps rerolling or shooting from fishing for an event.
const draw = (seed, salt) => ({
  rng: (Math.imul(seed ^ 0x2a9f1737, 0x9e3779b1) ^ Math.imul(salt + 547, 0x71758e35)) >>> 0,
})
export const stories = {
  switch: ['The switch thief', 'A kid in a signal coat offers you a different boss.', 3],
  duel: ['Calling card', 'A rival wants a private fight at the next stop.', 0],
  shop: ['The graft', 'A back-alley mechanic wants payment in steel.', 4],
  stow: ['Stowaway', 'A repair bot is rattling around in the mailbag.', 1],
  hunt: ['Wanted alive', 'The sheriff has put a price on your heads.', 13],
  weather: ['Cloud seeder', 'The weather tower has one charge left.', 12],
  debt: ['Pawnbroker', 'A stranger offers credit against your next few stops.', 3],
  mail: ['Special delivery', 'An envelope lands at your feet. It has teeth.', 7],
  cannon: ['Second barrel', 'There is room under the barrel for one more gun.', 11],
  time: ['Stopped clock', 'The second hand on the platform clock runs backward.', 10],
  cross: ['Wrong freight', 'Two cars have broken loose on the adjoining line.', 9],
  night: ['Midnight junction', 'A second train appears in the glass. It has no driver.', 10],
}
export function itinerary(seed, len) {
  let rng = draw(seed, 131),
    deck = Object.keys(stories).filter((k) => k !== 'night')
  const legs = len === 10 ? [2, 5, 8] : [2, 4, 7, 10, 13, 16, 20]
  const stops = {}
  for (let [i, early] of legs.entries()) {
    const leg = early + (len === 10 ? 0 : pick(rng, [0, 1]))
    const allowed = deck.filter(
      (id) =>
        !(id === 'duel' && [4, 6, 7, 10, 12, 18].includes(leg + 1)) &&
        !(id === 'switch' && (len === 10 ? leg >= 7 : leg >= 18)),
    )
    const id = i === legs.length - 1 ? 'night' : pick(rng, allowed)
    stops[leg] = id
    if (id !== 'night') deck.splice(deck.indexOf(id), 1)
  }
  return stops
}
const bundles = {
  graft: ['rl_acid', 'rl_spores', 'rl_mist'],
  defense: ['rl_static', 'rl_thunder', 'rl_monsoon'],
}
export function signal(g, force) {
  const id = force || g.stops?.[g.level]
  if (!id) return dispatchOffer(g)
  if (!stories[id]) return null
  let rng = draw(g.seed, g.level),
    choices = []
  const option = (key, name, line, detail, data = null) =>
    choices.push({ key, name, line, detail, data })
  const available = midbosses.filter(
    (k) =>
      ![
        g.firstBoss,
        g.secondBoss,
        g.thirdBoss,
        g.line?.rival,
        ...g.path.map((t) => t.job),
      ].includes(k),
  )
  const next = (total(g) === 10 ? [4, 7] : [6, 12, 18]).findIndex((n) => n > g.level)
  switch (id) {
    case 'switch':
      if (next < 0 || available.length < 2) return null
      for (let n = 0; n < 2; n++) {
        const k = pull(rng, available)
        option(
          'map',
          scenes[home[k]],
          'Replace the next boss with ' + jobs[k][0] + '.',
          'Offer this region at the next three normal stops.',
          { k, next },
        )
      }
      break
    case 'duel': {
      if (!available.length) return null
      const k = pick(rng, available)
      option(
        'duel',
        jobs[k][0],
        'Replace the next stop with an extra boss fight.',
        'Earn an extra trophy. The main bosses stay.',
        k,
      )
      option(
        'hide',
        'Go underground',
        g.line?.union
          ? 'Gain 30 scrap and hide from reprisals.'
          : 'Gain two redraws and hide from reprisals.',
        'No raid tickets for the next three stops.',
      )
      break
    }
    case 'shop':
      option(
        'graft',
        'Acid blood',
        'Give up one heart slot per pilot for three relics.',
        'Acid bath, Contagion and Nerve gas. Minimum 2 HP.',
      )
      option(
        'defense',
        'Storm glass',
        'Trade all current scrap for three weather relics.',
        'Static charge, Thunderhead and Cloudburst.',
      )
      break
    case 'stow':
      option(
        'pilot',
        'Teach it to fly',
        'Start every stop with two gunbirds.',
        'They follow the crew and fire homing shots.',
      )
      option(
        'nurse',
        'Give it tools',
        'Stand still without firing for 1.5s to heal.',
        'Up to two repairs per pilot each stop.',
      )
      break
    case 'hunt':
      option(
        'hunt',
        'Raise the price',
        'An elite hunter ambushes each normal stop.',
        'Collect 18 scrap for each hunter you destroy.',
      )
      option(
        'decoy',
        'Turn informant',
        'A decoy draws enemy fire near your last landing.',
        'Fire a burst from that spot when you jump again.',
      )
      break
    case 'weather':
      option(
        'storm',
        'Storm chase',
        'At least one storm ticket at each normal stop.',
        'Mortars also blast foes. Storm clears pay 20 scrap.',
      )
      option(
        'sky',
        'Moon boots',
        'Every normal draft offers low gravity.',
        'Jump to launch a burst of three sky rockets.',
      )
      break
    case 'debt':
      option(
        'loan',
        'Take the loan',
        'Take 95 scrap now. Pay 25 on the next four clears.',
        'Each short payment costs a heart. Cannot kill.',
      )
      option(
        'union',
        'Union rates',
        'Extra picks cost under half. No free redraws.',
        'Paid redraws now cost 15. Lasts the entire ride.',
      )
      break
    case 'mail':
      option(
        'quest',
        'Feed it letters',
        'Find 2 air mail parcels before the final stop.',
        'Reward - Encore, Hair trigger and 2 extra hearts.',
      )
      option(
        'blood',
        'Feed it sparks',
        'Make 20 aerial kills before the final stop.',
        'Reward - High noon, Featherweight and a full heal.',
      )
      break
    case 'cannon':
      option(
        'mortar',
        'Mortar tube',
        'Launch a bouncing bomb every third trigger.',
        'The shell explodes on impact or on the deck.',
      )
      option(
        'lance',
        'Needle gun',
        'Release fire to send a piercing lance.',
        'Charge it by holding fire for at least half a second.',
      )
      break
    case 'time':
      option(
        'reverse',
        'Turn it back',
        'Recall stray bullets after half a second.',
        'Returning shots pierce and can hit the same foe again.',
      )
      option(
        'stop',
        'Break the clock',
        'Every fifth kill freezes incoming shots for 1.6s.',
        'Frozen bullets can still hurt on contact.',
      )
      break
    case 'cross':
      option(
        'thief',
        'Hijack the vault',
        'Every second normal stop gets a gold ore convoy.',
        'Shoot a flying ore cart for scrap and a heart.',
      )
      option(
        'wild',
        'Open the kennel',
        'Unleash extra foxes at every outdoor stop.',
        'Fallen foxes release a pack of friendly missiles.',
      )
      break
    case 'night':
      if (g.loop) {
        option('ghost', 'Night train', 'Face the Last Lantern and its escorts.',
          'Clear the night line for 90 XP.')
        option('conductor', 'Last departure', 'The Conductor marks anyone firing on red.',
          'Repair the crew and take a free extra part.')
        break
      }
      option(
        'ghost',
        'Take the night line',
        'Face the Last Lantern instead of Old Ironsides.',
        'Ghost escorts ahead. Win the night line for 90 XP.',
      )
      option(
        'day',
        'Stay on the main',
        'Keep Old Ironsides as the final boss.',
        'Take a full repair and a free extra part now.',
      )
  }
  // The workshop must never take a heart or a wallet for an empty box.
  // Permanent effects on a return journey can also turn up again.
  for (const c of choices) {
    const bundle = bundles[c.key]
    const count = bundle?.filter(k => !g.m[k]).length
    if ((g.loop && g.line?.[c.key]) || count === 0) {
      c.line = 'Already fitted. Sell the spare.'
      c.detail = 'Keep your gear and collect 24 scrap.'
      c.key = 'spare'
    } else if (bundle && count < 3) {
      const cost = c.key === 'graft' ? 'Trade a heart slot each' : 'Trade all scrap'
      c.line = cost + ' for ' + count + (count === 1 ? ' new relic.' : ' new relics.')
      c.detail = bundle.filter(k => !g.m[k]).map(k => mods[k][0]).join(' + ')
    }
  }
  return { id, choices }
}
export const extraCost = (g) => {
  if (g.line?.free) return 0
  const cost = Math.min(206, 30 + 16 * (g.purchases || 0))
  return g.line?.union ? cost / 2 - 1 : cost
}
export const rollCost = (g) => (g.line?.union ? 15 : 7)
export function decide(g, i) {
  const s = g.signal
  if (!s || g.mode !== 'draft') return false
  if (![0, 1, 2].includes(i) || (i !== 2 && !s.choices[i])) return false
  if (s.id === 'cache' || s.id === 'current' || s.id === 'outlaw') {
    if (!acceptDispatch(g, s, i)) return false
    if (i !== 2) sound(g, 'pickup')
    return true
  }
  g.signal = null
  const line = (g.line ??= {})
  const option = s.choices[i]
  const entry = {
    id: s.id,
    level: g.level,
    name: option?.name || 'Passed',
    key: option?.key || 'pass',
    line: option?.line || 'No change.',
    detail: option?.detail || '',
  }
  ;(g.journal ??= []).push(entry)
  if (!option) return true
  const { key, data } = option
  if (key === 'spare') {
    g.scrap += 24
    sound(g, 'pickup')
    return true
  }
  line[key] = true
  if (key === 'map') {
    const slot = ['firstBoss', 'secondBoss', 'thirdBoss'][data.next]
    g[slot] = data.k
    line.mapped = home[data.k]
    line.mapRemaining = 3
  }
  if (key === 'duel') {
    line.rival = data
    line.duelAt = g.level + 1
  }
  if (key === 'hide') {
    if (line.union) g.scrap += 30
    else g.freeRoll += 2
    line.hideUntil = g.level + 3
  }
  if (key === 'graft') {
    for (const p of g.players) {
      p.max = max(2, p.max - 1)
      p.hp = min(p.max, p.hp)
    }
    for (const id of bundles.graft) fit(g, id)
  }
  if (key === 'defense') {
    g.scrap = 0
    for (const id of bundles.defense) fit(g, id)
  }
  if (key === 'loan') {
    g.scrap += 95
    line.due = 4
  }
  if (key === 'union') g.freeRoll = 0
  if (key === 'quest' || key === 'blood') line.progress = 0
  if (key === 'day' || key === 'conductor') {
    for (const p of g.players) p.hp = p.max
    line.free = true
  }
  if (key === 'thief') line.nextCart = 0
  // Rebuild from the seeded stream so destination and fitted parts agree.
  deal(g)
  sound(g, 'pickup')
  return true
}
export function settle(g) {
  const line = g.line
  if (!line) return
  if (line.storm && g.mod === 'storm') {
    g.scrap += 20
    g.awards.push('Storm +20 scrap')
  }
  if (line.due > 0) {
    if (g.scrap < 25) for (let p of g.players) p.hp = max(1, p.hp - 1)
    g.scrap = max(0, g.scrap - 25)
    line.due--
    g.awards.push('Loan - ' + line.due + ' payments left')
  }
  if ((line.quest || line.blood) && !line.delivered) {
    line.progress += line.quest ? Number(!!g.collectedMail) : max(0, g.profile.air - g.initialAir)
    const need = line.quest ? 2 : 20
    if (line.progress >= need && g.level < total(g)) {
      for (let id of line.quest ? ['clock', 'echo'] : ['cloud', 'wings']) fit(g, id)
      for (let p of g.players) {
        if (line.quest) p.max += 2
        p.hp = p.max
      }
      line.delivered = true
      g.awards.push('Delivery paid out')
    } else g.awards.push((line.quest ? 'Mail ' : 'Air kills ') + line.progress + '/' + need)
  }
  if (g.job === 'ghost') {
    if (!g.loop) record(g, 'nightWins')
    record(g, 'xp', 90)
    g.xpGain += 90
    g.earned += 90
  }
}
export function eventStart(g) {
  const l = g.line
  g.timeLock = 0
  if (!l) return
  if (l.pilot)
    g.birds.push(
      ...[0, 1].map((i) => ({ owner: i % g.players.length, x: 34 + i * 19, y: 185, t: 0.31 })),
    )
  if (!bosses.includes(g.job)) {
    if (l.hunt) {
      let h = addFoe(g, pick(g, ['fox', 'geode', 'wisp']), 358, null, true)
      h.hunter = true
      h.warn = 1.15
    }
    if (l.thief && l.nextCart++ % 2 === 0) {
      const e = addFoe(g, 'coil', 281, 114)
      e.cart = true
      e.hp = e.max = 114 + 4 * g.level
    }
    if (!g.arena && l.wild) for (let x = 355; x < g.width - 20; x += 895) addFoe(g, 'fox', x)
    if (l.ghost) {
      const foe = addFoe(g, 'wisp', 308, 123)
      foe.warn = 1.23
    }
  }
}
export const signalHooks = {
  stage(g) {
    for (const p of g.players) {
      p.radio = { rest: 0, heals: 0, hold: 0, fire: 0, charge: 0, decoy: null }
    }
  },
  tick(g, p, u, a) {
    let l = g.line
    if (!l) return
    const r = p.radio
    if (l.nurse) {
      r.rest = p.ground && !u.fire && !u.move && !p.dash ? r.rest + a.dt : 0
      if (r.rest >= 1.5 && p.hp < p.max && r.heals < 2) {
        a.heal(g, p, 1)
        r.heals++
        r.rest = 0
      }
    }
    if (l.lance) {
      if (!u.fire && r.hold >= 0.5) {
        a.round(g, p, p.x, p.y, u.angle ?? p.angle, 1100, 99, 'rail', { r: 5, through: 12 })
        a.sound(g, 'rail', p.x)
      }
      r.hold = u.fire ? r.hold + a.dt : 0
    }
    if (l.decoy && r.decoy && g.clock - r.decoy.t < 1.8) {
      for (let b of g.enemy)
        if (!b.remove && a.dist(r.decoy, b) < 110) {
          const v = a.angle(b, r.decoy)
          b.vx += cos(v) * 6
          b.vy += sin(v) * 6
          if (a.dist(b, r.decoy) < 10) {
            b.remove = true
            a.ring(g, b.x, b.y, 9, mint)
          }
        }
    }
  },
  fire(g, p, b, a) {
    if (!b.echo && g.line?.mortar && p.shots % 3 === 2)
      a.round(g, p, p.x, p.y, b.a - 0.2, 355, 66, 'forge', { r: 6, banks: 1, gravity: 395 })
  },
  travel(g, b, a) {
    if (!g.line?.reverse || b.returned || b.t < 0.5) return
    b.returned = true
    b.hits = []
    b.through += 3
    b.smart = false
    b.gravity = 0
    const v = a.angle(b, b.p)
    b.vx = cos(v) * 730
    b.vy = sin(v) * 730
  },
  land(g, p, vy, a) {
    if (g.line?.decoy) p.radio.decoy = { x: p.x, y: p.y, t: g.clock }
  },
  jump(g, p, a) {
    const l = g.line,
      r = p.radio
    if (!l) return
    if (l.sky)
      for (let k = -1; k <= 1; k++)
        a.round(g, p, p.x, p.y, -PI / 2 + k * 0.6, 312, 22, 'spark', { smart: true })
    if (l.decoy && r.decoy) {
      a.explosion(g, p, r.decoy.x, r.decoy.y, 72, 82)
      r.decoy = null
    }
  },
  kill(g, p, e, src, a) {
    if (g.line?.stop && g.kills % 5 === 0) {
      g.timeLock = 1.6
      a.pop(g, p.x, p.y - 27, 'STOP', mint)
    }
    if (g.line?.wild && e.kind === 'fox')
      for (let j = 0; j < 6; j++)
        a.round(g, p, e.x, e.y, (j * PI) / 3, 315, 38, 'spark', { smart: true, r: 3 })
  },
  draw(c, g, t) {
    if (g.timeLock > 0) for (let b of g.enemy) ring(c, b.x, b.y, b.r + 4, mint)
    for (let p of g.players) {
      let r = p.radio
      if (!r) continue
      if (g.line?.lance && r.hold > 0.5) ring(c, p.x, p.y, 16, gold)
      if (g.line?.nurse && r.rest > 0.1 && r.heals < 2 && p.hp < p.max)
        rect(c, p.x - 10, p.y - 24, min(20, r.rest * 13.3), 2, mint)
      if (r.decoy && g.clock - r.decoy.t < 1.8) {
        const { x, y } = r.decoy
        ring(c, x, y, 13, mint)
        line(c, x - 6, y, x + 6, y, mint, 2)
        line(c, x, y - 6, x, y + 6, mint, 2)
      }
    }
  },
}
