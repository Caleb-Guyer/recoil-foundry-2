import { startGuardian, stepGuardian, guardianDamage } from './guardians.js'
import { steerSpotter, checkSpot, spotHit, sharedInput } from './spotter.js'
import { tickApproach as tickGuardianApproach } from './guardian-approach.js'
import { stepApproach, hitApproach, brakeReach } from './final-approach.js'
import { tapStrike, stepStrike } from './rival-strike.js'
import { foremanHit, stepForeman } from './foreman.js'
import { learning, simpleRide, highGoal, earlyTrack, openingCars, pairedOpening } from './onboarding.js'
import { bossFight, readyCrew } from './boss-checkpoint.js'
import { bossRecovery } from './difficulty.js'
import { tickSpecimen } from './specimens.js'
import { heirloomHooks, tickHeirlooms, useWing } from './heirlooms.js'
import { evolutionHooks, tickEvolutions } from './evolutions.js'
import { sidingHooks, tickSidings } from './sidings.js'
import { hasMutation, mutationHooks, emitters, mutateKick, secondLife } from './mutations.js'
import { guard } from './rush.js'
import { tickFreight, freightHooks, tickCargo } from './freight.js'
import { stockHooks, tickStock } from './stock.js'
import { boxHooks, tickBoxes } from './boxcars.js'
import { rideTick, closeIn, dispatch } from './pursuit.js'
import { observeRun, deploy } from './instinct.js'
import { bank, exchange, answer, rallyDamage } from './showdown.js'
import { actKick, hiveTarget, hitHive } from './rival-act.js'
import { observe } from './read.js'
import { armWreck, resolveBullet, markPilot, tickPressure, rescue, rescueX, moveToPartner, tier } from './pressure.js'
import { touchesCoil, reserve, strikeHeart, splitHeart } from './heart.js'
import { advanceFinale, isFinal, storeHit } from './finale.js'
import { tickIncident } from './incidents.js'
import { rareHooks, tickRareEvent } from './rare-events.js'
import { noteKnockout, noteCombo } from './ride-breakdown.js'
import { ghostDamage, ghostStep } from './ghost.js'
import { spoilsHooks } from './spoils.js'
import { signalHooks } from './signals.js'
import { oddityHooks, wrapShot } from './oddities.js'
import { worldHooks, worldBulletRate, worldStep } from './world-events.js'
import { announceLinks } from './dispatches.js'
import { contrabandHooks } from './contraband.js'
import { stepLoopBoss, loopBossDamage, kickLoopBoss } from './loop-boss.js'
import { resolveBacklash } from './backlash.js'
import { stepConductor, conductorDamage, punchTicket } from './conductor.js'
import { updateNightCrew, tickNightCrew } from './night-crew.js'
import { tickNightShift } from './night-shift.js'
import { motion, areaHooks, canRefract, freed, areaTick } from './areas.js'
import { outside, stepOutside, outsideDamage } from './outsiders.js'
import { beasts, stepBeast, beastDamage } from './bestiary.js'
import { danger } from './raids.js'
import { trophyHooks } from './trophies.js'
import { coreHooks } from './cores.js'
import { weaponHooks } from './weaponry.js'
import { pathHooks } from './gun-paths.js'
import { relicHooks } from './relics.js'
import { strikeTrack, tickTrack } from './track.js'
import { clamp, mint, red, gold, cream } from './ink.js'
import { sample, pick, blank, guns, allBosses as bosses, companions, pups } from './catalog.js'
import {
  nextPost,
  addFoe,
  record,
  burst,
  deck,
  sound,
  impact,
  pop,
  pack,
  effect,
  complete,
} from './run.js'
import { stepMarshal } from './marshal.js'
import { stepBoss } from './boss-ai.js'
import { stepMob } from './mob-ai.js'
const { abs, sin, cos, hypot, atan2, max, min, PI } = Math
export const dt = 1 / 60
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y)
const angle = (a, b) => atan2(b.y - a.y, b.x - a.x)
const inside = (g, e) => e.x >= g.cam - 24 && e.x <= min(g.cam + 525, g.right + 22)
const timers = (o, keys) => {
  for (let k of keys) o[k] = max(0, o[k] - dt)
}
const ring = (g, x, y, n = 18, col = cream) => effect(g, 'ring', x, y, col, n, 0.21)
const ray = (g, x, y, X, Y, col = mint) => effect(g, 'ray', x, y, col, 1, 0.12, X, Y)
export const mortarRadius = 16
// First co-op Firestorms. Start with a single shot and a recovery beat,
// then fire in pairs. Commit every column before the warning.
function openingSalvo(g, living) {
  const scatter = [60 + Math.floor(sample(g) * 415), 60 + Math.floor(sample(g) * 415)]
  const x = pick(g, living).x
  const beat = g.salvoBeat ?? 0
  const rest = beat === 1
  g.salvoBeat = (beat + 1) % 3
  g.mortar = 1.36
  const lanes = []
  // Keep a clear step beyond either edge of the aimed shell. Discard
  // a conflicting shot instead of crowding the exit or rolling again.
  for (const at of scatter) {
    if (abs(at - x) < 96 || lanes.some(v => abs(v - at) < 96)) continue
    if (rest && abs(at - g.lastSalvo) < 96) continue
    lanes.push(at)
  }
  for (const at of lanes) g.blasts.push({ x: at, y: 242, t: 1, duration: 1 })
  if (!rest) {
    g.lastSalvo = x
    const exit = x < 52 ? 1 : x > 460 ? -1 : 0
    g.blasts.push({ x, y: 242, t: 1, duration: 1, exit })
  }
}
const strike = (g, x, y, X, Y, secs) => {
  effect(g, 'warn', x, y, red, 1, secs, X, Y)
  if (g.scout && !isFinal(g.job)) g.fx.at(-1).silhouette = true
}
const pay = (g, n) => {
  g.scrap += n * (g.mod === 'jackpot' ? 2 : 1)
}
export function nearest(g, a, maxD = 1000, allow = () => true, candidates = g.foes) {
  let best
  for (let b of candidates)
    if (b.hp > 0 && !b.shroud && inside(g, b) && allow(b)) {
      // Rank by distance to the rim. An axis already beyond the best
      // rim cannot improve on it, even when the best distance is negative.
      const dx = a.x - b.x
      if (abs(dx) - b.r >= maxD) continue
      const dy = a.y - b.y
      if (abs(dy) - b.r >= maxD) continue
      const d = hypot(dx, dy) - b.r
      if (d < maxD) {
        best = b
        maxD = d
      }
    }
  return best
}
function countKick(g, p) {
  p.kicks++
  g.kicks++
  record(g, 'kicks')
}
// A counter opens one cracked heart back up for normal repairs.
function mend(g, p, paired = false) {
  // Pass an unused repair to the shooter. One crack at most, never extra HP.
  if (paired && p.hp && !p.cracks) p = g.players[1 - p.id]
  if (!p?.cracks || !p.hp) return
  p.cracks--
  ring(g, p.x, p.y, 19, mint)
}
function heal(g, p, n = 1) {
  const limit = p.max - (p.cracks || 0)
  if (p.hp >= limit || !p.hp) return
  n = min(n, limit - p.hp)
  p.hp += n
  pop(g, p.x, p.y - 15, '+' + n, mint)
  sound(g, 'heal', p.x)
}
// An assist is paid once per machine, including a pass from the pilot
// who left a hot wreck to the pilot who launches it. No extra kill,
// on-kill effects, money or kick charges. Keep rival patterns untouched.
function teamFinish(g, e, p, wreck = false) {
  if (e.paired || e.object || e.boss || g.players.length !== 2 || bossFight(g)) return false
  const other = g.players[1 - p.id]
  if (!p.hp || !other?.hp) return false
  if (wreck) {
    if (e.wreckOwner !== other.id) return false
  } else {
    const setup = p.id ? e.hitByOne : e.hitByTwo
    if (setup == null || g.clock - setup > 0.9) return false
  }
  e.paired = true
  return teamPlay(g, p, other)
}

// A full bank used to leave the gunner idle for most of the fight.
// Only an actual return consumes the setup, at most once per attack.
function teamReturn(g, s, p) {
  const other = g.players[1 - p.id]
  const turn = s.turn ?? s.round
  if (!other?.hp || !p.hp || s.pairedTurn === turn) return false
  const hit = p.id ? s.hitByOne : s.hitByTwo
  if (hit == null || g.clock - hit > 0.9) return false
  s.pairedTurn = turn
  return teamPlay(g, p, other)
}

function teamPlay(g, p, other) {
  other.setups = (other.setups || 0) + 1
  g.teamFinishes = (g.teamFinishes || 0) + 1
  // A chain explosion can clear a whole car on a single frame.
  if ((p.coreCD > 0 || other.coreCD > 0) &&
      (g.teamChargeAt == null || g.time - g.teamChargeAt >= 1.2)) {
    g.teamChargeAt = g.time
    for (const pilot of g.players)
      if (pilot.coreCD > 0) pilot.coreCD = max(0, pilot.coreCD - 0.6)
  }
  return true
}
function kill(g, e, p, src) {
  const launch = src === 'kick'
  const m = g.m
  e.hp = 0
  e.wind = 0
  burst(g, e.x, e.y, e.boss ? cream : gold, e.boss ? 32 : 12)
  ring(g, e.x, e.y, e.r + 8, gold)
  if (src !== 'thunder' && teamFinish(g, e, p)) g.fx.at(-1).paired = true
  if (e.object) {
    if (e.cart) {
      pay(g, 16)
      g.drops.push({ x: e.x, y: e.y, t: 0, kind: 'heart' })
    }
    if (e.cage || e.ore) freed(g, e, p, api)
    if (e.kind === 'can') {
      explosion(g, p, e.x, e.y, 75, 135)
      strikeTrack(g, e.x, e.y, 75, p, p.face, api)
    } else {
      sound(g, 'blast', e.x)
      pay(g, 2)
    }
    return
  }
  if (!e.boss || (!isFinal(e.kind) && !g.foes.some((f) => f.boss && f.hp > 0))) {
    const log = (g.profile.defeated ??= {})
    log[e.kind] = (log[e.kind] || 0) + 1
  }
  if (!launch && !e.boss) {
    if (g.players.length === 2 && src !== 'thunder') e.wreckOwner = p.id
    e.hot = 1.5
    e.y = min(e.y, deck - 18)
    e.ghost = true
    e.mark = 1.5
    armWreck(g, e, api)
  }
  if (e.boss) {
    if (e.guardian) {
      g.guardian.defeated = true
      g.wreckAt = g.clock
    }
    if (!isFinal(e.kind) && !g.foes.some((v) => v.boss && v.hp > 0)) record(g, 'bosses')
    g.score += 800
    g.enemy = []
    pay(g, g.m.cash ? 18 : 9)
    sound(g, 'blast', e.x)
    impact(g, 7, 0.11)
  } else {
    sound(g, 'kill', e.x)
    impact(g, 2, 0.028)
  }
  if (e.hunter) {
    g.scrap += 18
    pop(g, e.x, e.y - 18, '+18', gold)
  }
  g.kills++
  p.kills++
  record(g, 'kills')
  if (!p.ground && !p.groundKick) record(g, 'air')
  g.chain++
  g.chainT = 2.3
  g.legChain = max(g.legChain || 0, g.chain)
  g.best = max(g.best, g.chain)
  noteCombo(g, p, src)
  if (g.chain > g.profile.chain) record(g, 'chain', g.chain, true)
  if (g.chain > 1) {
    sound(g, 'chain', e.x, g.chain)
    pop(g, e.x, e.y - 19, 'X' + g.chain, g.chain >= 4 ? mint : cream)
  }
  g.score += 50 * min(15, g.chain)
  pay(g, (e.elite ? 4 : 1) * (g.rule === 2 ? 3 : 1) * (g.m.cash ? 2 : 1))
  if (m.steal && p.kills % 12 === 0) heal(g, p)
  if (m.swarm)
    for (let i = -1; i <= 1; i++)
      round(g, p, e.x, e.y, -PI / 2 + i * 1.14, 284, 15, 'spark', { smart: true, banks: m.cash ? 1 : 0 })
  if (!g.effectLock) {
    g.effectLock = true
    for (const kit of systems) kit.kill?.(g, p, e, src, api)
    g.effectLock = false
  }
  if ((e.elite || g.chain === 6) && !e.boss && !(g.repairCD > g.clock)) {
    g.drops.push({ x: e.x, y: e.y, kind: 'heart', t: 0, field: true })
    g.repairCD = g.clock + (g.players.length === 2 || tier(g) > 1 ? 7 : 3)
  }
}
export function damage(g, e, dmg, p, src = '', shot) {
  if (!e || e.hp <= 0 || e.warn > 0) return
  if (e.vault && src !== 'kick' && src !== 'wreck') {
    e.flash = 0.25
    e.mark = 3
    if (!e.hitT) {
      sound(g, 'hit', e.x)
      e.hitT = 0.3
    }
    return
  }
  if (e.ice > 0 && src !== 'detonate' && src !== 'punch') dmg *= 1.25
  if (e.duel && isFinal(e.kind) && !g.brake && !e.shroud) {
    if (src === 'kick' && e.backfire?.open) {
      const h = e.backfire
      if (h.first == null) h.first = p.id
      else if (h.first !== p.id) h.broken = true
      h.cancelled = true
      h.open = false
      // A clean counter lets a partner take the next beat.
      e.kickHeat = 0.55
      pop(g, p.x, p.y - 30, 'COUNTER!', mint)
      sound(g, 'slam', p.x)
    }
    storeHit(g, e, dmg, p, api, src)
    return
  }
  if (e.kind === 'ghost') dmg = ghostDamage(g, e, dmg, p, attack)
  if (outside[e.kind]) dmg = outsideDamage(g, e, dmg, p, src)
  if (beasts[e.kind]) dmg = beastDamage(g, e, dmg, p, src)
  if (!(dmg > 0)) return
  if (e.kind === 'boss') {
    if (g.brake) return
    const stage = e.brakes || 0
    const floorHP = stage === 0 ? 0.66 : stage === 1 ? 0.32 : -1
    if (floorHP > 0 && e.hp - dmg <= Math.ceil(e.max * floorHP)) {
      e.brakes = stage + 1
      e.hp = Math.ceil(e.max * floorHP)
      e.mark = 0
      const origin = stage ? g.secondBoss : g.firstBoss
      const x =
        { baron: 304, marshal: 69, kraken: 224, queen: 140, digger: 363, oracle: 262 }[origin] ??
        182
      e.duel = g.brake = {
        x,
        anchor: x,
        twin:
          g.players.every((p) => p.hp > 0) && g.players.length === 2
            ? { x: x < 256 ? 432 : 61, y: 154 }
            : null,
        y: origin === 'baron' ? 92 : origin === 'marshal' ? 117 : 72,
        origin,
        t: 0,
      }
      g.enemy = []
      g.fx = g.fx.filter((f) => f.type !== 'warn')
      e.mode = 'idle'
      e.cd = 1.8
      e.wind = 0
      e.round = stage ? 4 : 1
      impact(g, 4, 0.055)
      sound(g, 'whistle')
      return
    }
  }
  if (isFinal(e.kind)) {
    if (e.heart) {
      dmg = strikeHeart(g, e, p, dmg, api)
      if (!dmg) return
    } else if (reserve(g, e) && e.hp > reserve(g, e) && e.hp - dmg <= reserve(g, e)) {
      e.hp = reserve(g, e)
      splitHeart(g, e, api)
      return
    }
  }
  if (e.boss && (g.loopBoss || g.conductor)) {
    dmg = (g.conductor ? conductorDamage : loopBossDamage)(g, e, dmg, p, src, api)
    if (!(dmg > 0)) return
  } else if (e.guardian) {
    dmg = guardianDamage(g, e, dmg, p, src, api)
    if (!(dmg > 0)) return
  } else if (e.boss) {
    if (g.show?.act && p) g.show.shots[p.id]++
    dmg = bank(g, e, dmg, p)
  }
  if (e.foreman) dmg = foremanHit(g, e, dmg, p, src)
  if (g.approach && dmg > 0) hitApproach(g, e, p, src, api)
  if (dmg > 0 && src !== 'thunder' && p?.hp && !e.boss && !e.object && g.players.length === 2) {
    if (p.id) e.hitByTwo = g.clock
    else e.hitByOne = g.clock
  }
  e.hp -= dmg
  if (src !== 'burn') {
    e.mark = 2.3
    e.flash = 1
    burst(g, e.x, e.y, cream, 4)
    if (shot?.main && !shot.extra && (!shot.side || shot.rearBarrel)) {
      const f = g.fx.at(-1)
      f.strike = shot.kind
      if (shot.kind === 'rail' && shot.hits?.length > 1) f.pierced = true
      f.shooter = p.id
      f.x2 = shot.x
      f.y2 = shot.y
      f.bearing = atan2(shot.vy, shot.vx)
    }
    if (e.hp > 0 && e.hitT <= 0) sound(g, 'hit', e.x)
    e.hitT = 0.055
  }
  if (e.hp <= 0) kill(g, e, p, src)
}
function explosion(g, p, x, y, r, d, skip = null) {
  ring(g, x, y, r, '#ff833e')
  ring(g, x, y, r * 0.7, gold)
  burst(g, x, y, gold, 12)
  sound(g, 'blast', x)
  impact(g, 2)
  for (let b of g.foes)
    if (b.hp > 0 && b !== skip && inside(g, b) && hypot(x - b.x, y - b.y) < r + b.r)
      damage(g, b, d, p, 'blast')
}
function hurt(g, p, x, force = 1, source) {
  if (p.inv || p.hp <= 0 || p.dash > 0 || g.finish) return
  if (g.m.shield && !p.shield) {
    p.shield = 12
    ring(g, p.x, p.y, 29, mint)
    p.inv = 0.7
    sound(g, 'heal', p.x)
    return
  }
  if (systems.some((kit) => kit.hurt?.(g, p, x, api))) return
  const boss = bossFight(g)
  const easy = g.difficulty === 0 && boss
  let plated = false
  // The approach to a chime is a separate dodge. A gate hit must
  // neither forfeit the next counter nor absorb the next shot.
  if (g.show && !g.show.gate) {
    const s = g.show
    if (!s.team && s.lost) s.lost[p.id] += min(p.hp, force)
    if (s.team) {
      if (!s.act) force = rallyDamage(s, p, force, source)
      if (!force) return
      if (easy) force = min(1, force)
      s.lost[p.id] += min(p.hp, force)
      // Preserve impact, knockback, opening and counter rules. Only the
      // HP cost goes to a plate, after gear, immunity and cover resolve.
      if (s.hot && s.plates?.[p.id] > 0) {
        s.plates[p.id]--
        plated = true
        force = 0
      }
    }
    s.missed = true
    if (s.act && force) s.hits |= 1 << p.id
  }
  const loss = min(p.hp, easy ? min(1, force) : force)
  g.damageTaken = (g.damageTaken ?? g.hitsTaken ?? 0) + loss
  p.hp -= loss
  if (g.loop && (g.loopBoss || g.conductor) && loss && p.hp > 0)
    p.cracks = min(p.max - 1, (p.cracks || 0) + loss)
  if (plated) pop(g, p.x, p.y - 27, g.show.plates[p.id] ? '-1 PLATE' : 'ARMOR OUT', mint)
  else if (loss > 1) pop(g, p.x, p.y - 27, '-2 HP', red)
  g.hitsTaken = (g.hitsTaken || 0) + 1
  p.inv = boss ? bossRecovery(g) : g.challenge ? 0.7 : g.difficulty === 0 ? 1.12 : 0.89
  p.flash = 0.16
  p.takeoff = 0
  p.dropGrace = 0
  p.downNext = false
  p.vy = -122
  p.vx = p.x < x ? -110 : 110
  g.chain = 0
  impact(g, 5, 0.057)
  burst(g, p.x, p.y, plated ? mint : red)
  sound(g, plated ? 'cutout' : 'hurt', p.x)
  if (g.m.thorns) {
    g.enemy = []
    explosion(g, p, p.x, p.y, 113, 125)
  }
  if (p.hp <= 0) {
    if (g.m.clutch && !p.revived) {
      p.hp = min(p.max, 4)
      p.revived = true
      pop(g, p.x, p.y, 'REBOOT', mint)
      p.inv = 2
    } else if (!secondLife(g, p, api)) {
      burst(g, p.x, p.y, cream)
      if (g.gaps?.length || g.players.length === 2) {
        p.x = rescueX(g, p.x)
        p.vx = p.vy = 0
        p.fireAnim = p.flash = 0
        p.stand = null
        p.ground = true
        p.slam = false
        p.airJump = 0
      }
      p.y = deck - 10
      if (g.players.length === 2) {
        // The normal animation timers stop ticking while down.
        p.inv = 0
        p.downAt = g.clock
      }
      p.hp = 0
      noteKnockout(g, p, source)
    }
  }
}
function hostile(g, x, y, a, v, r = 4) {
  g.enemy.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, r, t: 0 })
}
export const api = {
  counter(g, p) {
    countKick(g, p)
    g.spent = (g.spent || 0) + 1
    contrabandHooks.parry(g, p, api)
    contrabandHooks.kick(g, p, null, api)
    pathHooks.kick(g, p, null, api)
  },
  mend,
  teamReturn,
  hurt,
  shot: hostile,
  damage,
  explosion,
  round,
  // A paid release (kick, landing, vent or charged volley) gets the same
  // space as a trigger pull, without recursively applying main-shot perks.
  pathRound(g, p, x, y, angle, speed, damage, kind, opts) {
    return api.round(g, p, x, y, angle, speed, damage, kind, { ...opts, pathShot: true })
  },
  heal,
  nearest,
  ray,
  ring,
  burst,
  effect,
  impact,
  sound,
  pop,
  dt,
  angle,
  dist,
  inside,
  clamp,
}
const systems = [
  areaHooks,
  freightHooks,
  stockHooks,
  boxHooks,
  evolutionHooks,
  heirloomHooks,
  sidingHooks,
  signalHooks,
  spoilsHooks,
  coreHooks,
  weaponHooks,
  relicHooks,
  trophyHooks,
  mutationHooks,
  oddityHooks,
  worldHooks,
  contrabandHooks,
  pathHooks,
  rareHooks,
]
const attack = { hurt, shot: hostile, warn: strike, damage, addFoe, impact, sound, pop, burst }
function round(g, p, x, y, a, s, d, kind = 'spark', etc = {}) {
  const priority = etc.pathShot || (etc.main && !etc.extra)
  if (!priority && g.shots.length >= (etc.main ? 220 : 165)) return
  const bullet = {
    p,
    x,
    y,
    vx: cos(a) * s,
    vy: sin(a) * s,
    r: 2,
    t: 0,
    kind,
    d,
    hits: [],
    through: 0,
    banks: 0,
    life: 1.55,
    ...etc,
  }
  if (g.shots.length < 300) g.shots.push(bullet)
  else {
    // Reuse spent rounds or ordinary secondary effects before live attacks.
    // Never shift an array under projectiles() while it is resolving hits.
    const slots = g.shots
    let slot = slots.findIndex(b => b.remove)
    if (slot < 0) slot = slots.findIndex(b => !b.pathShot && (!b.main || b.extra))
    if (slot < 0) {
      // Multiple bursts can share a tick. Rotate the start of the scan
      // so even an entire field of zero-age rounds keeps both releases.
      const start = g.shotCursor || 0
      slot = start
      for (let i = 1; i < slots.length; i++) {
        const j = (i + start) % slots.length
        if (slots[j].t > slots[slot].t) slot = j
      }
      g.shotCursor = (slot + 1) % slots.length
    }
    slots[slot] = bullet
  }
  if (bullet.main) for (const kit of systems) kit.shot?.(g, p, bullet, api)
  return bullet
}
// The two keyboard diagonals round in opposite directions. Both should
// catch the deck, including on a stick aimed at exactly 45 degrees.
const diagonal = Math.SQRT1_2 - 1e-6
const pointsDown = (angle, down) => angle == null ? down : sin(angle) >= diagonal
const furnaceGravity = 455
// Low trajectory in screen coordinates. At the edge of the envelope
// use the closest arc. Explicit aim and kicks never use this correction.
function lob(p, target) {
  const x = target.x - p.x, y = target.y - p.y
  if (abs(x) < 1) return angle(p, target)
  const v2 = guns.forge[6] ** 2
  const discriminant = v2 * v2 - furnaceGravity * (furnaceGravity * x * x - 2 * y * v2)
  return atan2(Math.sqrt(max(0, discriminant)) - v2, furnaceGravity * x)
}
function targetable(g, e) {
  return !(g.brake && e.kind === 'boss') && e.warn <= 0 && e.y + g.lift < 253 &&
    (!e.vault || !e.mark || e.mark < 0.25)
}
export function shoot(g, p, a, echo = false, fan = p.shots % 3 === 2, volley = {}, auto = false, aimed = false) {
  let m = g.m,
    [, , cd, k, base, n, v, spread] = guns[p.gun],
    air = !p.ground
  let d =
    base *
    (g.rule === 1 ? 2 : 1) *
    ((p.gun === 'swarm' && m.smart) || (p.gun === 'twin' && m.mirror) ? 1.4 : 1) *
    (echo ? 0.54 : 1) *
    (m.big ? 1.4 : 1) *
    (m.wings && air ? 1.7 : 1) *
    (m.rage && p.hp <= 2 ? 3 : 1) *
    (m.cloud && m.wings && p.y < 82 ? 2 : 1) *
    (p.boost ? 1.35 : 1)
  const info = { a, d, n, v, spread, cd, k, echo, fan, auto }
  for (const kit of systems) kit.fire?.(g, p, info, api)
  ;({ a, d, n, v, spread, cd, k, fan } = info)
  const bearing = a
  // Intent comes from the trigger pull. Auto-aim tracking a foe below
  // the pilot, delayed echoes and autonomous pods never launch a jump.
  const slope = aimed && !echo && !auto ? sin(a) : 0
  const downshot = slope >= diagonal
  if (g.players.length === 2 && (g.loopBoss || g.conductor) && !echo && !auto && !g.conductor?.lit)
    volley.canSetUp = true
  const emit = emitters(g, p, a, auto, api)
  // Projectiles can spawn beyond a tank under the pilot. Test the
  // firing hand too, before spread or homing separates the rounds.
  if (downshot && emit.length)
    volley.breech = { x: emit[0].x, y: emit[0].y }
  // Keep the wide outer pellets and the original boss spread.
  const grouping = p.gun === 'scatter' && n === 5 && !bossFight(g)
    ? g.players.length === 2 ? 0.36 : 0.57 : 1
  if (p.gun === 'twin' && !echo) p.rearAngle = null
  for (const [i, o] of emit.entries()) {
    a = o.a
    let x = o.x + cos(a) * 8,
      y = o.y + sin(a) * 8
    let side = false
    const add = (b, power = 1, rear = false) => {
      let type = p.gun,
        saw = type === 'saw',
        furnace = type === 'forge',
        maul = type === 'maul'
      // A committed lunge carries the Flywheel through its swing. Use
      // only approach speed, never pull the pilot toward the weapon.
      const carry = maul && !side && !echo && !auto && !i && !p.evolution
        ? max(0, p.vx * cos(b) + p.vy * sin(b)) : 0
      const bullet = round(g, p, rear ? o.x + cos(b) * 8 : x, rear ? o.y + sin(b) * 8 : y,
        b, v + carry, d * power * o.power, type, {
        r: (maul ? 14 : saw ? 6 : furnace ? 5 : type === 'rail' ? 3 : 2) * (m.big ? 2 : 1),
        through: (m.pierce ? 3 : 0) + (type === 'rail' || maul ? 15 : saw ? 3 : 0),
        banks: m.bounce ? 2 : 0,
        main: true,
        volley,
        nativeCount: n,
        side,
        extra: echo || power < 1 || i > 0,
        reflected: !!o.twin,
        smart: type === 'swarm' || !!m.smart,
        boomer: saw || m.return,
        gravity: furnace ? furnaceGravity : 0,
        life: maul ? 0.158 : 1.68,
      })
      if (downshot && bullet && !bullet.extra && !side && sin(b) >= diagonal)
        bullet.downshot = abs(cos(b)) > 0.12 ? Math.sign(cos(b)) : p.face
      if (rear && bullet) bullet.rearBarrel = true
    }
    for (let j = 0; j < n; j++) {
      const offset = j - (n - 1) / 2
      const step = abs(offset) === 1 ? spread * grouping : spread
      add(a + offset * step + (p.gun === 'swarm' ? (sample(g) - 0.5) * spread : 0))
    }
    side = true
    if (m.split) {
      let pow = m.smart ? 1 : 0.5
      add(a - 0.32, pow)
      add(a + 0.32, pow)
    }
    if (p.gun === 'twin' && !p.evolution && !echo && !auto && !i && !hasMutation(p, 'arsenal')) {
      // Snap the second barrel once. The front barrel alone sets recoil.
      // A manually aimed pair always fires in two exactly opposite directions.
      const back = !aimed && nearest(g, o, 390, e => e.kind !== 'can' && targetable(g, e) &&
        cos(angle(o, e) - a) < -0.5)
      p.rearAngle = back ? angle(o, back) : a + PI
      add(p.rearAngle, 1, true)
    } else if (m.mirror || p.gun === 'twin') add(a + PI)
    if (m.burst && fan)
      for (let j = 1; j <= 3; j++) {
        add(a + j * 0.205, 0.62)
        add(a - j * 0.205, 0.62)
      }
    effect(g, 'muzzle', o.x + cos(a) * 17, o.y + sin(a) * 17, gold, a, 0.076)
    // Only the held gun moves with its pilot during this flash. Echoes,
    // reflected volleys and orbiting pods keep their own firing origins.
    if (!echo && !o.twin && !hasMutation(p, 'arsenal')) g.fx.at(-1).shooter = p.id
  }
  a = bearing
  if (echo) return
  // Backdraft belongs to the trigger, not each pellet, pod or echo.
  if (fan && m.burst && m.mirror && !volley.backdraft) {
    volley.backdraft = true
    for (const side of [-1, 1])
      round(g, p, p.x, p.y, a + PI + side * 0.44, 394, 15, 'saw', {
        r: 4, through: 2, boomer: true, life: 1.02, rearOf: volley,
      })
  }
  p.fireAnim = 1
  p.launchAngle = downshot || (p.gun === 'twin' && p.rearAngle != null) ? bearing : null
  p.shots++
  p.fireBuf = 0
  p.downNext = false
  if (m.echo)
    for (let i = 1; i <= (m.clock ? 2 : 1); i++)
      g.delays.push({ p, a, t: i * 0.115, fan, volley, auto })
  let speed = hypot(p.vx, p.vy)
  p.ready = cd / (m.clock ? 1.35 : 1) / (m.charge && speed > 265 ? 3 : 1) / (p.boost ? 1.35 : 1)
  // The pods' independent cycle must never swallow a manual recoil jump.
  if (hasMutation(p, 'arsenal')) {
    p.graft.arm = g.clock + (auto ? p.ready : p.ready + 0.28)
    if (auto) p.ready = 0
  }
  // Blend into the full impulse between 30 and 45 degrees. A tiny stick
  // movement near the diagonal should never change a hop into a stumble.
  const drive = air || downshot ? 1 : 0.21 + 0.79 * clamp((slope - 0.5) / (diagonal - 0.5), 0, 1)
  const kick = auto ? 0 : k * drive * (m.cloud ? 1.25 : 1)
  p.vx -= cos(a) * kick
  p.vy -= sin(a) * kick
  if (drive > 0.21 && !air && kick > 0) {
    p.takeoff = 1
    p.cut = true
  }
  if (air && !auto) {
    p.cut = true
    if (m.jet && !p.jet) {
      p.jet = 0.22
      round(g, p, p.x, p.y, PI / 2, 210, 39, 'forge', { r: 4 })
    }
  }
  sound(
    g,
    p.gun === 'scatter' || p.gun === 'forge'
      ? 'scatter'
      : p.gun === 'rail' || p.gun === 'maul'
        ? 'rail'
        : 'shoot',
    p.x,
    p.evolution || p.gun,
  )
  impact(g, k > 200 ? 2 : 0.9)
  return air && kick > 0 && sin(a) >= diagonal
}

function firstMove(g, p, name) {
  if (!g.firstStops || !learning(g)) return
  // Paid once per pilot, through the same economy as the other pickups.
  const before = g.scrap
  pay(g, 3)
  pop(g, p.x, p.y - 38, name + ' +' + (g.scrap - before) + ' scrap', p.id ? gold : mint)
  sound(g, 'pickup', p.x)
}
// The same two springs power a free dash or an assisted kick. Reload in
// sequence; no flight, gun, jump, or enemy-kill event fills the meter.
export const recovery = 2.35
export function validMark(g, e) {
  if (e.guardian && (g.guardian?.encore || g.guardian?.phrase)) return false
  if (e.shroud || e.kickHeat > 0 || e.warn > 0 || (e.kind === 'boss' && g.brake)) return false
  if (e.hot > 0) return true
  if (e.hp <= 0) return false
  return (
    (e.mark > 0 && (e.object || e.boss || e.foreman?.kind === 'kraken' ||
      e.hp <= e.max * 0.55 || e.wind > 0.4)) ||
    (g.m.stun && !e.boss && !e.object)
  )
}
function zipTarget(g, p) {
  if (p.springs < 1 || p.dashCD > 0.075) return
  let best,
    score = 1e4
  for (let e of g.foes) {
    if (!inside(g, e) || !validMark(g, e) || e.y + g.lift > 264) continue
    let d = dist(e, p) - e.r
    if (d > (g.m.hook ? 320 : 160)) continue
    // Give the marked objective priority at the door. A distant vault
    // shouldn't pull a deliberate kick away from a nearby wreck.
    const atLock = e.vault && simpleRide(g) &&
      (d <= 80 || (!p.directAim && p.face > 0 && p.x < e.x && d <= 160))
    if (atLock) return e
    let w =
      (g.pressure?.fuse?.uid === e.uid || g.nightWatch?.attack?.uid === e.uid ? -160 : 0) +
      d +
      (e.boss || e.object ? 137 : 0) -
      (e.hot ? 21 : 0) -
      Math.cos(angle(p, e) - p.angle) * 34
    if (w < score) {
      score = w
      best = e
    }
  }
  return best
}
function punt(g, p, e) {
  let oldX = p.x,
    oldY = p.y,
    m = g.m
  let dir = e.x >= p.x ? 1 : -1
  let large = e.boss || e.object
  p.x = clamp(e.x - dir * (large ? e.r + 6 : 5), g.left, g.right)
  p.y = clamp(e.y - (large ? 5 : 9), g.ceiling, 234)
  p.inv = max(p.inv, 0.1)
  p.dash = 0.094
  p.dashCD = large ? 0.72 : 0.48
  p.kickBuf = 0
  p.groundKick = p.ground
  // Ride a fast approach through a wreck. Heavy armor still kicks back.
  p.vx = large ? -dir * 218 : dir * max(159, dir * p.vx)
  p.vy = large ? -146 : min(-146, p.vy)
  p.takeoff = 0
  p.cut = true
  p.ground = false
  p.airJump = 0
  countKick(g, p)
  ray(g, oldX, oldY, p.x, p.y, cream)
  effect(g, 'zip', oldX, oldY, mint, 1, 0.19, p.x, p.y)
  sound(g, 'kick', e.x)
  ring(g, e.x, e.y, 38)
  if (e.hp <= 0 && e.hot > 0 && teamFinish(g, e, p, true)) g.fx.at(-1).paired = true
  burst(g, e.x, e.y, mint, 11)
  impact(g, 4, 0.055)
  if (large) {
    e.kickHeat = 1.65
    damage(g, e, e.boss ? 42 : e.vault ? e.hp : 88, p, 'kick')
    e.mark = 0
  } else {
    let old = e.hp
    if (old > 0) damage(g, e, e.elite ? 48 : 68, p, 'kick')
    e.hot = 0
    e.mark = 0
    if (e.hp > 0) {
      e.x = clamp(e.x + dir * 55, g.left, g.right)
      e.cd = 0.35
      e.flareUntil = 0
      e.kickHeat = 1.8
      e.mode = 'idle'
      e.wind = 0
      e.vx = e.vy = 0
    }
    // Surviving armor can be staggered but cannot be farmed for projectiles.
    if (e.hp <= 0) {
      const bearing = atan2(e.y - oldY, e.x - oldX)
      const manual = p.directAim && cos(p.angle - bearing) > 0.6
      const aim = manual ? p.angle : bearing
      const target = nearest(g, e, 308, (b) => b !== e && cos(angle(e, b) - aim) > 0.73)
      const a = target ? angle(e, target) : aim
      for (let j = 0; j < (m.twin ? 2 : 1); j++) {
        let b = a + (j ? 0.12 : 0)
        g.wrecks.push({
          x: e.x,
          y: e.y,
          vx: 550 * cos(b),
          vy: 550 * sin(b),
          r: 11,
          p,
          t: 0,
          hits: [e.uid],
          banks: m.pool ? 3 : 1,
          contacts: m.pool ? 5 : 2,
          kind: e.kind,
        })
      }
    }
  }
  p.groundKick = false
  if (p.kicks === 1) firstMove(g, p, 'Kick')
  if (m.hot) explosion(g, p, p.x, p.y, 66, 55)
  if (m.mine) g.blasts.push({ x: oldX, y: oldY, t: 0.65, p })
  if (m.heal && p.kicks % (m.shell ? 2 : 4) === 0) heal(g, p)
  for (let b of g.enemy)
    if (!b.remove && dist(b, p) < (m.bat ? (m.hook ? 550 : 131) : 38)) {
      b.remove = true
      if (m.bat) round(g, p, b.x, b.y, p.angle, 424, 53, 'spark', { smart: true })
    }
}
export function move(g, p, u) {
  let m = g.m
  if (p.springs == null) {
    p.springs = 2
    p.chargeTime = 0
  }
  if (p.springs < 2) {
    p.chargeTime += dt
    if (p.chargeTime + 1e-6 >= recovery) {
      p.springs++
      p.chargeTime = 0
      effect(g, 'ring', p.x, p.y, mint, 9, 0.13)
    }
  }
  p.dry = max(0, (p.dry || 0) - dt)
  timers(p, ['inv', 'dash', 'drop', 'ready', 'flash', 'dashCD', 'jet', 'ram', 'boost', 'shield'])
  p.fireAnim = max(0, p.fireAnim - dt * 8)
  let axis = u.move || 0
  if (axis) p.face = Math.sign(axis)
  p.coyote = p.ground ? 0.1 : max(0, p.coyote - dt)
  const launching = u.fire ? p.downNext || pointsDown(u.angle, u.down) :
    p.fireBuf > 0 && pointsDown(p.queuedAngle, p.queuedDown)
  // Down often arrives just before Jump + Fire. Drop immediately as
  // usual, but let an actual recoil shot recover that one platform jump.
  if (p.dropGrace > 0) {
    if (!p.ground && !p.slam && !p.dash && launching && !p.ready && !p.graft?.lock) {
      p.takeoff = 1
      p.dropGrace = p.drop = 0
    } else p.dropGrace--
  }
  if (p.dropQueued || u.drop) {
    p.dropQueued = false
    if (p.ground && p.stand && !launching) {
      p.drop = 0.16
      p.dropGrace = 6
      p.y += 3
      p.ground = false
      p.coyote = 0
    } else if (!p.ground && m.dive) {
      p.vy = 490
      p.slam = true
    } else if (!p.ground && !u.fire && p.y <= 84 && g.show?.trio?.tandem && !g.show.trio.crash) {
      // A DROP called just off the roof still has to clear the upper
      // platform. Keep faster dives and let the lower ledges catch us.
      p.drop = 0.18
      p.vy = max(p.vy, 255)
      p.cut = true
    } else if (!p.ground && p.y < 35 && !u.fire) {
      p.vy = 196
      p.cut = true
    }
  }
  let run = 175.2 * (m.skate ? 1.4 : 1) * (p.boost ? 1.24 : 1)
  if (axis && p.vx * Math.sign(axis) < run * abs(axis)) p.vx += axis * (p.ground ? 25.2 : 10.08)
  // Ordinary jumps still brake predictably when you release the stick.
  // A faster slide can carry straight into a buffered hop.
  if (!axis && p.ground && !(p.jumpBuf && abs(p.vx) > run + 25.2))
    p.vx *= g.mod === 'frost' ? 0.957 : 0.72
  if (p.jumpBuf > 0 && (p.coyote || p.takeoff || (m.skip && !p.airJump) || useWing(g, p))) {
    // Firing a beat before jumping still gets the ground jump. Retain
    // only the lift still in flight and never spend an extra air jump.
    const riding = !!p.takeoff && !p.ground && p.vy < 0
    if (riding && !p.recoilLift && (learning(g) || pairedOpening(g) || (highGoal(g) && simpleRide(g))))
      p.liftTrial = { y: p.y, until: g.clock + 0.45 }
    else if (p.liftTrial) p.liftTrial = null
    p.jumps = (p.jumps || 0) + 1
    if (!p.coyote && !p.takeoff) p.airJump++
    p.coyote = p.jumpBuf = 0
    p.cut = riding
    p.ground = false
    p.vy = -278.4 + (riding ? p.vy : 0)
    p.takeoff = 0
    p.slam = false
    for (const kit of systems) kit.jump?.(g, p, api)
    sound(g, 'jump', p.x)
    burst(g, p.x, p.y + 10, cream, 5)
    if (m.shock) for (let j = 0; j < 8; j++) round(g, p, p.x, p.y, (j * PI) / 4, 342, 22)
  }
  if (!u.hold && !p.cut && p.vy < -72 && !p.fireBuf && !u.fire) {
    p.vy *= 0.55
    p.cut = true
  }
  let aim = u.angle, hasTarget = false
  if (aim == null) {
    const seen = (e) => targetable(g, e)
    let tgt = hiveTarget(g, p) || nearest(g, p, 451, (e) => seen(e) && e.kind !== 'can') || nearest(g, p, 300, seen)
    hasTarget = !!tgt
    aim = u.down ? PI / 2 : tgt ? angle(p, tgt) : p.face > 0 ? 0 : PI
    if (tgt && !u.down && p.gun === 'forge' && !p.kickBuf && !p.evolution && !m.smart)
      aim = lob(p, tgt)
  }
  p.angle = aim
  p.directAim = u.angle != null
  p.facingAim = !!u.facingAim
  let e = zipTarget(g, p)
  p.target = e?.uid || 0
  // Two auto-aimed kicks on the same counter should only spend one spring.
  // Keep an intentional directional dash or a distant partner's kick.
  if (g.guardian?.cut && p.kickBuf && !p.directAim && !u.down) {
    const boss = g.foes.find((f) => f.guardian)
    if (boss && dist(boss, p) - boss.r <= (g.m.hook ? 320 : 160)) p.kickBuf = 0
  }
  if (p.kickBuf && !p.dashCD && p.springs > 0 &&
      ((g.loopBoss && kickLoopBoss(g, p, api)) || (g.conductor && punchTicket(g, p, api))))
    p.kickBuf = 0
  if (p.kickBuf && !p.dashCD && p.springs > 0 && g.show?.act) {
    g.show.kicks |= 1 << p.id
    if (actKick(g, g.show, p)) p.kickBuf = 0
  }
  if (p.kickBuf && !p.dashCD && p.springs > 0 && !guard(g, p, api)) {
    p.dropGrace = 0
    if (p.liftTrial) p.liftTrial = null
    p.springs--
    p.target = 0
    g.spent = (g.spent || 0) + 1
    // Only a point-blank, approaching projectile can shave time off recovery.
    let deflect = g.enemy.find(
      (b) => !b.remove && dist(p, b) < 23 && (b.x - p.x) * b.vx + (b.y - p.y) * b.vy < 0,
    )
    if (deflect) {
      if (g.show?.team && deflect.reply) g.show.parried |= 1 << p.id
      deflect.remove = true
      round(g, p, deflect.x, deflect.y, aim, 473, 57, 'spark', { smart: true })
      if (!contrabandHooks.parry(g, p, api))
        p.chargeTime = min(recovery - 0.04, p.chargeTime + 0.77)
      pop(g, p.x, p.y - 18, 'PARRY', mint)
    }
    if (e) punt(g, p, e)
    else {
      const d = cos(aim),
        v = sin(aim)
      p.dash = 0.1
      p.inv = max(p.inv, 0.1)
      p.dashCD = 0.5
      p.kickBuf = 0
      p.cut = true
      const speed = max(431, d * p.vx + v * p.vy)
      p.vx = d * speed
      p.vy = abs(v) < 0.1 && u.hold ? min(p.vy, v * speed) : v * speed
      p.takeoff = 0
      sound(g, 'dash', p.x)
      for (let b of g.enemy)
        if (!b.remove && dist(b, p) < (m.bat ? 100 : 22)) {
          b.remove = true
          round(g, p, b.x, b.y, aim, 477, 54, 'spark', { smart: true })
        }
    }
    boxHooks.kick(g, p, api)
    evolutionHooks.kick(g, p, api)
    mutateKick(g, p, e, api)
    contrabandHooks.kick(g, p, e, api)
    heirloomHooks.kick(g, p, api)
    pathHooks.kick(g, p, e, api)
  }
  const autonomous =
    hasMutation(p, 'arsenal') &&
    g.clock >= p.graft.arm &&
    !u.fire &&
    !p.fireBuf &&
    !p.ready &&
    nearest(g, p, 422, (e) => e.warn <= 0 && !e.vault && !e.heart && !(g.brake && e.boss))
  if (!p.ready && !p.graft?.lock && (u.fire || p.fireBuf > 0 || autonomous)) {
    const buffered = !u.fire && p.fireBuf > 0
    const a = buffered ? (p.queuedAngle ?? (p.queuedDown ? PI / 2 : aim)) : p.downNext ? PI / 2 : aim
    const aimed = buffered ? p.queuedDown || p.queuedAngle != null : p.downNext || u.down || u.angle != null
    if (!autonomous) p.angle = a
    const lifted = shoot(g, p, autonomous ? angle(p, autonomous) : a, false, undefined, undefined, !!autonomous, aimed)
    // Only a deliberate, fired downshot counts. Passing over an enemy
    // with auto-aim, holding through cooldown and echo rounds don't.
    if (lifted && !p.recoilLift && !p.liftTrial &&
        (learning(g) || pairedOpening(g) || (highGoal(g) && simpleRide(g))) &&
        aimed)
      p.liftTrial = { y: p.y, until: g.clock + 0.45 }
  }
  timers(p, ['jumpBuf', 'fireBuf', 'kickBuf'])
  if (p.dash) effect(g, 'trail', p.x, p.y, p.id ? gold : mint, 1, 0.146)
  p.vx = clamp(p.vx, -552, 552) * 0.992
  p.vy =
    clamp(p.vy, -504, 480) * 0.992 +
    400 * dt * (m.cloud ? 0.81 : 1) * (g.mod === 'light' ? 0.73 : 1)
  let old = p.y + 10
  p.x = clamp(p.x + dt * p.vx, g.left, g.right)
  // An upgraded gun can push harder than running. Notice sustained
  // backsliding on a clear stretch without suppressing any recoil.
  if (g.job === 'tower') {
    // Keep the cue stable through the overshoot instead of flashing
    // it for a single frame as the pilot passes over the pad.
    if (g.post && !hasTarget && u.fire && !u.down && !p.directAim &&
        simpleRide(g) && Math.abs(p.x - g.post.x) < 80 &&
        Math.abs(p.y - g.post.y) < 55 && Math.abs(p.vx) > 140)
      p.coast = { stalled: true, until: g.clock + 0.8 }
    else if (p.coast && (!u.fire || u.down || !g.post || g.clock >= p.coast.until)) delete p.coast
  } else if (!g.arena && (!hasTarget || (g.total && g.done === g.total)) &&
      u.fire && axis > 0 && !p.directAim && !u.down && simpleRide(g)) {
    if (!p.coast || p.x > p.coast.x + 48) p.coast = { x: p.x, since: g.clock }
    if (g.clock - p.coast.since > 1) p.coast.stalled = true
  } else if (p.coast) delete p.coast
  if ((p.x === g.left && p.vx < 0) || (p.x === g.right && p.vx > 0)) p.vx = 0
  p.y += dt * p.vy
  if (p.y < g.ceiling) {
    p.y = g.ceiling
    p.vy = max(p.vy, 0)
  }
  let gap = g.gaps.find((q) => p.x > q.x + 3 && p.x < q.x + q.w - 3)
  let top = gap ? 999 : deck
  p.stand = null
  if (p.vy >= 0 && !p.drop && !p.slam)
    for (let a of g.tiles) {
      if (
        p.x > a.x - 4 &&
        p.x < a.x + a.w + 4 &&
        old <= a.y + 0.02 &&
        p.y + 10 >= a.y &&
        a.y < top
      ) {
        p.stand = a
        top = a.y
      }
    }
  if (p.y > 262 && gap) {
    p.inv = 0
    p.dash = 0
    hurt(g, p, p.x - 10, 1, 'Gap')
    // The rebound is for survivors. A downed pilot must stay where a
    // partner standing on the deck can complete the hold.
    if (!p.hp) {
      ring(g, p.x, p.y, 25, red)
      return
    }
    p.x = rescueX(g, p.x)
    p.y = 184
    p.vy = -128
    p.vx = 53
    // A short miss used to relaunch the runner 13px before the same
    // hole with no jump available. Let the lower span catch the rebound.
    if (earlyTrack(g) && p.x < gap.x) {
      p.vy = -192
      p.vx = 92
    }
    p.cut = true
    p.slam = false
    ring(g, p.x, p.y, 25, red)
  }
  if (p.y + 10 >= top && p.vy >= 0) {
    if (!p.ground) for (const kit of systems) kit.land?.(g, p, p.vy, api)
    if (!p.ground && p.vy > 102) {
      sound(g, 'land', p.x)
      burst(g, p.x, top, cream, 4)
      if (p.slam || (m.stomp && p.vy > 158)) {
        explosion(g, p, p.x, top, 76, 68)
        if (m.stomp && m.jet)
          for (let i = 0; i < 6; i++)
            round(g, p, p.x, p.y, -0.28 - i * 0.5, 280, 31, 'spark', { smart: true })
      }
    }
    p.y = top - 10
    p.vy = 0
    p.takeoff = 0
    p.dropGrace = 0
    p.ground = true
    p.airJump = 0
    p.slam = false
  } else p.ground = false
  if (p.liftTrial) {
    if (p.ground || g.clock > p.liftTrial.until) p.liftTrial = null
    else if (p.liftTrial.y - p.y >= 22) {
      p.recoilLift = true
      p.liftTrial = null
      firstMove(g, p, 'Recoil')
    }
  }
  if (m.skate && abs(p.vx) > 211 && !p.ram) {
    let e = nearest(g, p, 10)
    if (e) {
      damage(g, e, 86, p)
      p.ram = 0.19
      p.inv = max(p.inv, 0.17)
    }
  }
  if (m.orbit)
    for (let k = 0; k < 2; k++) {
      const a = g.clock * 5 + PI * k,
        b = { x: p.x + cos(a) * 31, y: p.y + sin(a) * 31 }
      let e = nearest(g, b, 6)
      if (e && !e.orb) {
        damage(g, e, 23, p)
        e.orb = 0.17
      }
      if (m.shield) for (let s of g.enemy) if (dist(s, b) < 10) s.remove = true
    }
}

function arc(g, p, o, ignore, d) {
  let t = nearest(g, o, 143, (b) => b !== ignore)
  if (t) {
    ray(g, o.x, o.y, t.x, t.y)
    damage(g, t, d, p, 'zap')
  }
}
// Pick a lane once. These projectiles can still miss moving enemies.
function freshTarget(g, from, radius, allow) {
  return nearest(g, from, radius,
    t => !t.object && t.warn <= 0 && !from.hits.includes(t.uid) && allow(t))
}

function splitRail(g, b, second) {
  const heading = atan2(b.vy, b.vx)
  for (const side of [-1, 1]) {
    const across = heading + side * PI / 2
    const target = freshTarget(g, b, 248, t => cos(angle(b, t) - across) > 0.5)
    round(g, b.p, b.x, b.y, target ? angle(b, target) : across, 386, 21, 'saw', {
      r: 4, through: 2, hits: [b.railOrigin, second], railBank: true,
    })
  }
}

// Choose a landing spot at the apex, when the original pack has moved.
function dropCinder(g, b) {
  b.cinder = false
  const t = freshTarget(g, b, 252, e => e.y > b.y && (e.x - b.x) * b.vx >= 0)
  if (!t) return
  const time = clamp(dist(b, t) / 415, 0.1, 0.61)
  b.vx = (t.x - b.x) / time
  b.vy = (t.y - b.y) / time - b.gravity * time / 2
}

function hitShot(g, b, e) {
  let { p, d, x, y, main } = b,
    m = g.m
  b.hits.push(e.uid)
  // Track only boss concentration, separately for each pilot, trigger and boss.
  // A shotgun keeps its whole natural spread. Splash and distinct targets
  // remain independent even when a volley contains dozens of returning shots.
  if (main && e.boss && b.volley) {
    const seen = (b.volley[e.uid] = (b.volley[e.uid] || 0) + 1)
    const extra = seen - b.nativeCount
    if (extra > 0) d *= max(0.08, 0.55 / Math.ceil(extra / b.nativeCount))
  }
  let thermo = m.ice && m.ember && !e.burn
  if (main && e.boss && p.hp && d > 0 && b.volley?.canSetUp && !b.extra && !b.side) {
    const s = g.loopBoss || g.conductor
    if (s?.uid === e.uid && !s.finished && !s.lit) {
      if (p.id) s.hitByTwo = g.clock
      else s.hitByOne = g.clock
    }
  }
  const watching = main && g.spotter?.signal
  const before = watching && (e.hp - (e.charge || 0) - (e.stored || 0))
  // A deliberate deck shot lights the fuse, even on a two-pilot tank.
  const overTank = e.kind === 'can' && b.downshot && b.vy > 0 &&
    abs(p.x - e.x) < 42 && p.y <= e.y && p.y > e.y - 78
  if (overTank || (e.kind === 'can' && b.kind === 'rivet' && (b.downshot || b.skipped))) d = max(d, e.max)
  damage(g, e, d, p, main ? 'shot' : b.source || 'spark', b)
  // Only a close downshot rides the fuel plume. A partner's blast or
  // distant chain reaction can never throw a pilot into danger.
  if (overTank && !e.hp && p.hp && !p.slam) {
    p.vy = min(p.vy, max(-504, p.vy - 118))
    p.cut = true
    effect(g, 'piston', e.x, deck, gold, 0.55, 0.21)
  }
  if (watching && e.hp - (e.charge || 0) - (e.stored || 0) < before) spotHit(g, e, p)
  if (main) for (const kit of systems) kit.hit?.(g, b, e, api)
  else if (b.source === 'sprocket') freightHooks.hit(g, b, e, api)
  if (main && m.ice) e.ice = 0.87
  if ((main && m.ember) || b.source === 'vent') {
    e.burn = 2.02
    e.litBy = p
  }
  if (main && m.chain) arc(g, p, e, e, d * 0.58)
  if (b.kind === 'forge' || (main && m.impact)) {
    explosion(g, p, x, y, b.kind === 'forge' ? 52 : 35, d * 0.62, e)
  }
  // Shared volley flags cap the bursts even when several pellets connect.
  // Keep the first pierced target on the projectile itself across rebounds.
  if (main && !b.extra && !b.side && b.volley) {
    if (m.pierce && m.flak && !b.volley.splitRail) {
      if (b.railOrigin == null) b.railOrigin = e.uid
      else if (b.railOrigin !== e.uid) {
        b.volley.splitRail = true
        splitRail(g, b, e.uid)
      }
    }
    if (m.big && m.impact && !b.volley.cinders) {
      b.volley.cinders = true
      for (const side of [-1, 1])
        round(g, p, x, y, -PI / 2 + side * 0.65, 229, 12, 'spark', {
          gravity: 570, tint: '#ff9449', source: 'vent', hits: [e.uid], cinder: true,
        })
    }
  }
  if (main && thermo) explosion(g, p, x, y, 43, 23)
  if (main && m.flak)
    for (let j = -1; j < 2; j++)
      round(g, p, x, y, atan2(b.vy, b.vx) + j * 0.65, 395, d * 0.28, 'spark', { hits: [e.uid] })
  if (b.through-- <= 0) b.remove = true
}
// Keep the exact circular hit test, including its strict edge. Most
// projectile substeps are already clear of the target on the first axis.
function within(a, b, reach) {
  const dx = a.x - b.x
  if (abs(dx) >= reach) return false
  const dy = a.y - b.y
  return abs(dy) < reach && hypot(dx, dy) < reach
}
// Sweep the first step without tagging a foe behind the barrel.
function atMuzzle(e, b, dx, dy, step) {
  const x = e.x - b.x + dx, y = e.y - b.y + dy
  const r = e.r + b.r
  // Sweep from the firing hand through the muzzle to the first sample.
  // A tank directly underfoot can straddle the origin on either side.
  const along = x * dx + y * dy
  if (b.rearBarrel && along <= -8 * step + 1e-6) return false
  if (along < -8 * step - 1e-6) {
    if (e.kind !== 'can' || !b.downshot) return false
    const ox = x + 8 * dx / step, oy = y + 8 * dy / step
    return oy >= -1e-6 && ox * ox + oy * oy < r * r
  }
  return along <= step * step ? abs(x * dy - y * dx) < r * step : within(e, b, r)
}
const overGap = (g, x) => g.gaps.some(q => x > q.x && x < q.x + q.w)
// Each substep travels at most 495 / 60 pixels. The squared speed can
// choose the common bands directly. Within 1 px/s of a threshold, keep
// the original norm so floating-point rounding cannot change hit points.
const stepSpeed = 495
function shotSteps(vx, vy) {
  const v2 = vx * vx + vy * vy
  if (v2 > (stepSpeed + 1) ** 2 && v2 < (2 * stepSpeed - 1) ** 2) return 2
  if (v2 > (2 * stepSpeed + 1) ** 2 && v2 < (3 * stepSpeed - 1) ** 2) return 3
  if (v2 > 1 && v2 < (stepSpeed - 1) ** 2) return 1
  return Math.ceil(hypot(vx, vy) / stepSpeed)
}
export function projectiles(g) {
  // A scrolling leg can hold dozens of machines many screens away.
  // The camera stays fixed for this projectile pass. Keep live eligibility
  // checks, and use the live roster in arenas where hits can add targets.
  const candidates =
    !g.arena && g.shots.length >= 8 && g.foes.length > 6
      ? g.foes.filter((e) => inside(g, e))
      : g.foes
  // No new gate, bell, route modifier or relic can enter during this
  // pass. Retain the system order and let each hook recheck live state.
  const refract = canRefract(g),
    bells = g.siding?.bells,
    reverse = g.line?.reverse,
    sight = g.m.rl_sight
  const left = max(0, g.cam),
    right = min(g.cam + 512, g.right + 7),
    top = g.ceiling - 18
  for (let b of g.shots) {
    if (b.remove) continue
    b.t += dt
    if (b.t > b.life) {
      b.remove = true
      continue
    }
    if (b.main) {
      if (refract) areaHooks.travel(g, b, api)
      if (bells) sidingHooks.travel(g, b, api)
      if (reverse) signalHooks.travel(g, b, api)
      weaponHooks.travel(g, b, api)
      if (b.p.evolution) pathHooks.travel(g, b, api)
      if (sight) relicHooks.travel(g, b, api)
      if (b.pinball) worldHooks.travel(g, b, api)
    }
    if (b.remove) continue
    const hornet = b.kind === 'swarm' && b.main
    if (b.smart && !(hornet && b.downshot && b.t < 0.1)) {
      let e = hiveTarget(g, b)
      if (!e && hornet) {
        const live = t => targetable(g, t) && !b.hits.includes(t.uid)
        e = nearest(g, b, 470, t => t.kind !== 'can' && live(t), candidates) ||
          nearest(g, b, 470, live, candidates)
      } else if (!e) e = nearest(g, b, 470, t => !b.hits.includes(t.uid), candidates)
      if (e) {
        let a = angle(b, e),
          s = hypot(b.vx, b.vy),
          k = b.side && e.boss ? 0.022 : b.t < 0.3 ? 0.19 : 0.33
        // Opposite vectors have no lateral component. Give an orphaned
        // Hornet a real turn back toward the fight at its normal speed.
        if (hornet && !b.side && b.t > 0.1 && cos(a) * b.vx + sin(a) * b.vy < -0.95 * s) {
          const turn = b.vx * (b.y - 135) > 0 ? -k : k
          const vx = b.vx
          b.vx = vx * cos(turn) - b.vy * sin(turn)
          b.vy = vx * sin(turn) + b.vy * cos(turn)
        } else {
          b.vx += (cos(a) * s - b.vx) * k
          b.vy += (sin(a) * s - b.vy) * k
        }
        let u = s / (hypot(b.vx, b.vy) || s)
        b.vx *= u
        b.vy *= u
      }
    }
    const turning = b.boomer && b.t > (b.kind === 'maul' ? 0.067 : 0.285) && !b.back
    if (turning) {
      b.back = true
      if (b.rearOf) b.catchable = true
      if (b.kind === 'saw' && g.m.return) b.d *= 1.65
      b.hits.length = 0
      b.through += 2
      let a = angle(b, b.p),
        s = hypot(b.vx, b.vy)
      b.vx = s * cos(a)
      b.vy = s * sin(a)
    }
    if (b.catchable && within(b, b.p, 27) && b.p.hp > 0) {
      // Catch a returning blade by moving into it. Sling it once through
      // the pack. A miss keeps sailing along the original return line.
      b.catchable = false
      const target = freshTarget(g, b, 234, t => !t.boss || !b.rearOf?.[t.uid])
      if (target) {
        const aim = angle(b, target)
        b.vx = 508 * cos(aim)
        b.vy = 508 * sin(aim)
        b.tint = cream
      }
    }
    if (b.gravity) {
      b.vy += b.gravity * dt
      if (b.cinder && b.vy >= 0) dropCinder(g, b)
    }
    const steps = shotSteps(b.vx, b.vy)
    if (!steps) continue
    const maul = b.kind === 'maul'
    let dx = (b.vx * dt) / steps,
      dy = (b.vy * dt) / steps
    for (let j = 0; j < steps && !b.remove; j++) {
      b.x += dx
      b.y += dy
      const muzzle = j === 0 && b.t === dt && b.main && !b.circuit &&
        (b.kind === 'rivet' || b.kind === 'rail' || b.kind === 'saw' ||
          (b.kind === 'twin' && !b.p.evolution && (!b.side || b.rearBarrel)))
        ? hypot(dx, dy) : 0
      if (b.downshot && b.vy > 0 && b.y >= deck - 46 && g.track?.length)
        strikeTrack(g, b.x, b.y, b.r, b.p, b.downshot, api)
      if (g.show?.hive && hitHive(g, b, api)) break
      if (maul)
        for (let s of g.enemy) {
          if (!s.remove && within(s, b, b.r + 7)) {
            if (g.show?.team && s.reply && within(s, b.p, 23) &&
                (s.x - b.p.x) * s.vx + (s.y - b.p.y) * s.vy < 0)
              g.show.parried |= 1 << b.p.id
            s.remove = true
            round(g, b.p, s.x, s.y, angle(b.p, s), 470, 55, 'spark', { smart: true })
          }
        }
      for (let e of candidates)
        if (
          e.hp > 0 &&
          !e.shroud &&
          e.warn <= 0 &&
          ((muzzle ? atMuzzle(e, b, dx, dy, muzzle) :
            within(e, b, e.r + (b.circuit ? 30 : b.r)) || (maul && e.heart && touchesCoil(e, b))) ||
            (turning && !j && b.kind === 'saw' && hypot(e.x - b.x + dx, e.y - b.y + dy) < e.r + b.r) ||
            (e.kind === 'can' && j === 0 && b.t === dt && b.downshot && b.volley?.breech &&
              e.y >= b.volley.breech.y && within(e, b.volley.breech, e.r + b.r))) &&
          inside(g, e) &&
          !b.hits.includes(e.uid) &&
          !(e.boss && b.rearOf?.[e.uid])
        ) {
          if (b.circuit) {
            if (b.circuit.includes(e.uid)) continue
            b.circuit.push(e.uid)
            ray(g, b.x, b.y, e.x, e.y, b.p.id ? gold : mint)
          }
          hitShot(g, b, e)
          if (b.remove) break
        }
      if (b.remove) break
      if (b.x < left || b.x > right || b.y < top || b.y > deck) {
        if (wrapShot(g, b, left, right, deck, api)) continue
        // A crosscut can turn at the wall once. Keep its hit history,
        // so it can't bank straight back into the original two targets.
        if (b.railBank) {
          b.railBank = false
          const target = freshTarget(g, b, 290, () => true)
          if (target) {
            const aim = angle(b, target)
            b.x = clamp(b.x, left, right)
            b.y = clamp(b.y, top, deck)
            b.vx = cos(aim) * 456
            b.vy = sin(aim) * 456
            break
          }
        }
        if (b.banks > 0) {
          b.banks--
          b.d *= 1.3
          b.hits.length = 0
          if (b.x < left || b.x > right) {
            b.vx *= -1
            dx *= -1
          }
          if (b.y < top || b.y > deck) {
            b.vy *= -1
            dy *= -1
          }
          b.x = clamp(b.x, left, right)
          b.y = clamp(b.y, top, deck)
          burst(g, b.x, b.y, gold, 4)
          if (g.m.chain) arc(g, b.p, b, null, b.d * 0.52)
        } else if (b.boomer && !b.back) {
          b.t = 0.29
          b.x = clamp(b.x, left, right)
          b.y = clamp(b.y, top, deck)
          break
        } else if (b.kind === 'rivet' && b.downshot && !b.boomer && !b.back &&
                   b.y > deck && b.x >= left && b.x <= right && !overGap(g, b.x)) {
          // One low skip, in the direction chosen at release. The same
          // rivet keeps its damage, hit history, remaining life and owner.
          b.vx = b.downshot * hypot(b.vx, b.vy)
          b.vy = 0
          b.y = deck - 6
          b.downshot = 0
          b.skipped = true
          b.life = min(b.life, b.t + 0.32)
          b.tint = b.p.id ? gold : mint
          effect(g, 'skip', b.x, deck, b.tint, Math.sign(b.vx), 0.15)
          break
        } else {
          if (b.kind === 'forge') explosion(g, b.p, b.x, b.y, 56, b.d)
          if (b.y >= deck && b.main) burst(g, b.x, b.y, gold, 3)
          b.remove = true
        }
      }
    }
  }
  // Compact only once every projectile has moved. New shots created by
  // hits still get their turn, and cap checks see the same count as before.
  const shots = g.shots
  let keep = 0
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i]
    if (!shot.remove) shots[keep++] = shot
  }
  shots.length = keep
  for (let w of g.wrecks) {
    w.t += dt
    w.x += w.vx * dt
    w.y += w.vy * dt
    if (w.y >= deck - 56 && g.track?.length) strikeTrack(g, w.x, w.y, w.r, w.p, w.vx, api)
    let left = g.cam + 4,
      right = min(g.cam + 509, g.right + 4)
    if (w.x < left || w.x > right || w.y < g.ceiling - 3 || w.y > 236) {
      if (w.banks-- <= 0 || (!g.m.pool && w.y > 236 && overGap(g, w.x))) {
        w.remove = true
        continue
      }
      if (w.x < left || w.x > right) w.vx *= -1
      if (w.y < g.ceiling - 3 || w.y > 236) w.vy *= -1
      w.x = clamp(w.x, left, right)
      w.y = clamp(w.y, g.ceiling - 3, 236)
      burst(g, w.x, w.y, w.p.id ? gold : mint, 5)
      sound(g, 'hit', w.x)
      if (g.m.pool) {
        w.hits = []
        let to = nearest(g, w)
        if (to) {
          let a = angle(w, to)
          w.vx = cos(a) * 550
          w.vy = sin(a) * 550
        }
      }
    }
    for (let e of g.foes)
      if (e.hp > 0 && e.warn <= 0 && !e.shroud && inside(g, e) && within(e, w, e.r + 13) && !w.hits.includes(e.uid)) {
        w.hits.push(e.uid)
        damage(g, e, w.hits.length === 2 ? 82 : 54, w.p, 'wreck')
        if (g.m.twin && g.m.thorns && !w.ripped && !e.object) {
          w.ripped = true
          round(g, w.p, w.x, w.y, angle(w, w.p), 459, 27, 'saw', {
            r: 5, through: 1, hits: [e.uid], catchable: true,
          })
        }
        burst(g, e.x, e.y, mint)
        impact(g, 3, 0.033)
        if (g.m.hot && g.m.pool) explosion(g, w.p, e.x, e.y, 54, 53)
        if (--w.contacts <= 0) {
          w.remove = true
          break
        }
        const next = g.m.pool && nearest(g, w, 252, (t) => !w.hits.includes(t.uid))
        if (next) {
          let a = angle(w, next)
          w.vx = cos(a) * 550
          w.vy = sin(a) * 550
        }
      }
  }
  g.wrecks = g.wrecks.filter((w) => w.t < 1.73 && !w.remove)
}
function enemies(g, living) {
  for (let e of g.foes) {
    e.kickHeat = max(0, (e.kickHeat || 0) - dt)
    e.hitT = max(0, (e.hitT || 0) - dt)
    e.orb = max(0, (e.orb || 0) - dt)
    timers(e, ['hot', 'mark', 'ice', 'burn'])
    e.flash = max(0, e.flash - dt * 10)
    if (e.hp <= 0) continue
    if (e.burn && Math.floor(e.burn * 5) !== Math.floor((e.burn + dt) * 5))
      damage(g, e, 4, e.litBy, 'burn')
    if (e.cart) {
      e.x = e.home + 92 * sin(g.clock * 1.8)
      e.y = 123 + 61 * sin(g.clock * 2.9)
    }
    if (e.hp <= 0 || !inside(g, e)) continue
    if (e.warn > 0) {
      e.warn -= dt
      continue
    }
    if (e.boss && (g.loopBoss || g.conductor)) {
      if (g.conductor) stepConductor(g, e, api)
      else stepLoopBoss(g, e, api)
      continue
    }
    if (e.guardian) {
      stepGuardian(g, e, living, api)
      continue
    }
    if (e.object) continue
    // The first volley from this machine powers the striped attack.
    const strike = g.rivalStrike
    if ((strike && e.uid === strike.uid) || e.mode === 'foreman') continue
    if (g.show) continue
    if (e.heart || e.backfire) continue
    if (e.night) {
      updateNightCrew(g, e, living, api)
      continue
    }
    closeIn(g, e, dt)
    let p = markPilot(g, e, living)
    if (!e.awake) deploy(g, e, p)
    e.awake = true
    // Let patrols approach, then stagger their windups. In particular,
    // a pilot crossing to the far gap needs the full runway.
    if (strike && (strike.first || strike.split || strike.easyTier) && e.mode === 'idle' && e.x < 512)
      e.cd = max(e.cd, 0.08 + (e.uid % 5) * 0.16)
    if (e.kind === 'ghost') ghostStep(g, e, p, dt, attack)
    else if (outside[e.kind]) stepOutside(g, e, p, dt, attack)
    else if (beasts[e.kind])
      stepBeast(
        g,
        e,
        p,
        dt * (e.ice ? 0.46 : 1) * (g.mod === 'fast' ? 1.25 : 1) * (g.challenge ? 1.09 : 1),
        attack,
      )
    else if (e.kind === 'marshal') stepMarshal(g, e, p, dt, attack)
    else if (e.boss) {
      if (e.duel && e.kind === 'boss') continue
      if (g.brake && e.kind === 'boss' && e.mode === 'idle') e.x += min(4, 449 - e.x)
      stepBoss(g, e, p, dt, attack)
    } else {
      const before = g.fx.length
      stepMob(
        g,
        e,
        p,
        dt * (e.ice ? 0.46 : 1) * (g.mod === 'fast' ? 1.3 : 1) * (g.challenge ? 1.12 : 1),
        attack,
      )
      if (e.mode === 'wind' || e.mode === 'spark') {
        for (let i = before; i < g.fx.length; i++)
          if (g.fx[i].type === 'warn') g.fx[i].patrol = e.uid
      }
    }
  }
  for (const f of g.fx) {
    if (!f.patrol) continue
    const e = g.foes.find((q) => q.uid === f.patrol)
    f.life =
      e?.hp > 0 && (e.mode === 'wind' || e.mode === 'spark') ? (f.dur * e.cd) / e.duration : 0
  }
  g.fx = g.fx.filter((f) => f.life > 0)
  for (let b of g.enemy) {
    if (b.remove) continue
    if (!(g.timeLock > 0)) {
      b.t += dt
      const flight = dt * worldBulletRate(g, b)
      b.x += b.vx * flight
      b.y += b.vy * flight
    }
    resolveBullet(g, b, living, api)
  }
  g.enemy = g.enemy.filter(
    (b) =>
      !b.remove &&
      b.t < 5 &&
      b.x > g.cam - 20 &&
      b.x < g.cam + 536 &&
      b.y < deck + 4 &&
      b.y > g.ceiling - 35,
  )
}
function pickups(g, living) {
  for (let item of g.drops) {
    item.t += dt
    if (item.kind === 'ore') {
      item.vy += dt * 432
      item.y = min(231, item.y + item.vy * dt)
    }
    if (item.kind === 'key' && g.job === 'relay') item.x = g.post.x + sin(item.t * 2) * 31
    for (let p of living) {
      if (p.hp <= 0) continue
      let d = dist(item, p)
      if (g.pup === 1 && ['coin', 'bag', 'speed'].includes(item.kind) && d < 135) d = 0
      if (d < 43 && item.kind !== 'key') {
        item.x += (p.x - item.x) * 0.17
        item.y += (p.y - item.y) * 0.17
      }
      if (d > (item.kind === 'key' ? 23 : 16)) continue
      if (item.kind === 'heart' && p.hp >= p.max - (p.cracks || 0)) continue
      if (item.kind === 'ore') {
        g.done++
        pay(g, 3)
      } else if (item.kind === 'mail') {
        let tier = companions(g.profile.mail)
        if (!g.letterCredited) {
          record(g, 'mail')
          g.letterCredited = true
        }
        g.collectedMail = true
        pay(g, 12)
        g.score += 500
        if (companions(g.profile.mail) > tier) {
          g.pup = tier + 1
          g.newPup = g.pup
          g.toast = pups[g.pup] + ' joined the crew!'
        } else g.toast = 'Air mail +12 scrap'
        g.toastT = 3.4
        sound(g, 'heal', item.x)
      } else if (item.kind === 'heart')
        heal(g, p, item.field && (g.players.length === 2 || tier(g) > 1) ? 1 : 2)
      else if (item.kind === 'speed') {
        p.boost = 6
        pop(g, p.x, p.y - 13, 'OVERDRIVE')
      } else if (item.kind === 'key') {
        item.hp = 0
        pay(g, 4)
        if (g.job === 'relay' || g.job === 'convoy') g.done++
      } else {
        pay(g, item.kind === 'coin' ? 1 : 5)
        g.score += 25
      }
      for (const kit of systems) kit.collect?.(g, p, item, api)
      sound(g, 'pickup', p.x)
      burst(g, item.x, item.y, gold, 5)
      item.remove = true
      break
    }
  }
  g.drops = g.drops.filter((i) => !i.remove)
  if (g.job === 'convoy' && g.done < g.total && !g.drops.some((d) => d.hoop))
    g.drops.push({ kind: 'key', t: 0, hp: 1, x: 252, y: 121, hoop: true })
  if (g.job === 'relay' && !g.drops.some((i) => i.kind === 'key')) nextPost(g)
  for (let gate of g.gates)
    if (!gate.open && gate.target.hp <= 0) {
      gate.open = true
      g.done++
      ring(g, gate.x, 199, 40, mint)
      burst(g, gate.x, 215, mint, 12)
      sound(g, 'whistle', gate.x)
      g.score += 100
    }
}
function wingman(g, living) {
  if (!g.pup) return
  const p = living[0]
  p.dogX += (p.x - 23 * p.face - p.dogX) * 0.136
  p.dogY += (p.y - 19 + sin(g.time * 7) * 2 - p.dogY) * 0.14
  if (g.pup === 1) return
  g.pupTime = max(0, g.pupTime - dt)
  if (g.pupTime) return
  let x = p.dogX,
    y = p.dogY
  if (g.pup === 2) {
    const b = g.enemy.find((b) => dist(b, p) < 55)
    if (b) {
      ray(g, x, y, b.x, b.y, mint)
      ring(g, b.x, b.y, 14)
      b.remove = true
      g.pupTime = 3.6
      sound(g, 'pickup', x)
    }
  } else {
    const e = nearest(g, p, 288)
    if (e) {
      round(g, p, x, y, angle({ x, y }, e), 380, 24, 'spark', { smart: true, r: 3 })
      g.pupTime = 0.91
      burst(g, x, y, gold, 3)
    }
  }
}
function detonateMine(g, b) {
  explosion(g, b.p, b.x, b.y, 76, 92)
  if (!g.m.mine || !g.m.shock) return
  // Protect the original blast targets from eight simultaneous hits.
  const hits = g.foes.filter(e => e.hp > 0 && within(e, b, 76 + e.r)).map(e => e.uid)
  // A spark can arc across a short gap. The whole ring gets just one
  // discharge per enemy, even when two sparks pass it on the same tick.
  const circuit = []
  for (let i = 0; i < 8; i++)
    round(g, b.p, b.x, b.y, i * PI / 4, 342, 17, 'spark', { hits: hits.slice(), circuit })
}
function hazards(g, living) {
  if (g.guardian || g.loopBoss || g.conductor) {
    // Suppress job hazards and patrols once the keeper takes the arena.
    for (const b of g.blasts) if (b.p && (b.t -= dt) <= 0) detonateMine(g, b)
    g.blasts = g.blasts.filter((b) => b.p && b.t > 0)
    return
  }
  if (g.show) return
  if (g.brake) {
    let b = g.brake
    b.t += dt
    if (b.origin === 'kraken') b.y = 125 + 50 * sin(b.t * 2)
    if (b.origin === 'queen') b.x = b.anchor + 76 * sin(b.t * 2.4)
    if (b.origin === 'digger') b.y = 146 + 61 * sin(b.t * 1.5)
    if (b.origin === 'oracle') {
      b.x = b.anchor + 104 * sin(b.t * 1.7)
      b.y = 120 + 43 * cos(b.t * 1.7)
    }
    if (b.origin === 'twins') b.x = b.anchor + 57 * sin(b.t * 1.95)
    const reach = brakeReach(g)
    let p = living.find((p) => p.hp && dist(p, b) < reach)
    if (b.twin) {
      const q = living.find((p) => p.hp && dist(p, b.twin) < reach)
      if (living.filter((p) => p.hp > 0).length < 2) {
        // A lone pilot can release either. No revive is required.
        if (q && !p) {
          p = q
          Object.assign(b, b.twin)
        }
      } else if (q || p) {
        const took = p ? b : b.twin
        ring(g, took.x, took.y, 27, mint)
        sound(g, 'pickup', took.x)
        pop(g, took.x, took.y, 'SET', mint)
        if (p && !q) {
          Object.assign(b, b.twin, { anchor: b.twin.x, origin: 'aux' })
          p = null
        }
        b.twin = null
      }
    }
    if (p) {
      b.mainSet = true
      b.twin = null
      g.brake = null
      g.fx = g.fx.filter((f) => !f.ventWarning)
      const e = g.foes.find((e) => e.kind === 'boss')
      burst(g, b.x, b.y, mint, 22)
      ring(g, b.x, b.y, 60, mint)
      sound(g, 'slam', b.x)
      impact(g, 5, 0.07)
      g.enemy = []
      if (!e.duel) {
        p.inv = max(p.inv, 0.38)
        p.vy = -128
        p.cut = true
      }
      if (g.players.length === 1) heal(g, p, 1)
      e.mode = e.duel ? 'idle' : 'stuck'
      e.cd = e.duel ? 0.12 : 0.42
      e.open = 1
      e.wind = 0
      e.flash = 1
      pop(g, b.x, b.y, 'BRAKE ' + e.brakes + '/2', mint)
    }
  }
  advanceFinale(g, api)
  if (g.finale?.phase === 3 || g.finale?.duel || g.finale?.heart) return
  danger(g, living, api)
  tickTrack(g, living, dt, attack)
  areaTick(g, living, api)
  tickIncident(g, living, api)
  tickRareEvent(g, living, api)
  tickPressure(g, living, api)
  tickFreight(g, api, addFoe)
  dispatch(g, api, addFoe)
  if (g.job === 'duel')
    g.done = g.total - g.foes.filter((e) => e.elite && !e.hunter && e.hp > 0).length
  if (g.job === 'salvo') g.done = Math.floor(g.clock)
  if (g.job === 'tower' && g.post) {
    const held = living.some(
      (p) => p.hp > 0 && Math.abs(p.x - g.post.x) < 32 && Math.abs(p.y - g.post.y) < 20,
    )
    if (held) g.holdTime += dt
    if (g.holdTime >= 2) {
      g.holdTime = 0
      g.done++
      burst(g, g.post.x, g.post.y, mint, 18)
      pay(g, 5)
      sound(g, 'pickup')
      nextPost(g)
    }
  }
  if (g.arena && g.total && g.job !== 'siege') {
    if (g.done >= g.total && g.siding && living.some((p) => p.hp > 0)) {
      if (!g.guardian) readyCrew(g)
      startGuardian(g, api, addFoe)
      return
    }
    if (g.done >= g.total) g.finish = 0.72
    else if (g.job !== 'duel' && (g.nextWave -= dt) <= 0) {
      g.nextWave = g.job === 'salvo' ? 4 : 5
      if (g.foes.filter((e) => e.hp > 0).length < 5)
        pack(g, 2 + Math.floor(sample(g) * 2), g.done % 2)
    }
  }
  if (g.job === 'salvo' || g.mod === 'storm') {
    g.mortar -= dt
    if (g.mortar <= 0 && g.job === 'salvo' && g.difficulty === 0 &&
        g.players.length === 2 && openingCars(g) && !g.practice) {
      openingSalvo(g, living)
    } else if (g.mortar <= 0) {
      g.mortar = g.job === 'salvo' ? 1.34 - g.clock * 0.03 : 2.04
      if (g.job === 'salvo')
        for (let i = 0; i < (g.level <= (g.totalLegs === 24 ? 9 : 5) ? 2 : 3); i++) {
          const x = 60 + Math.floor(sample(g) * 415)
          g.blasts.push({ x, y: 242, t: 0.79, duration: 0.79 })
        }
      let x = pick(g, living).x
      g.blasts.push({ x, y: 242, t: 0.78, duration: 0.78 })
    }
  }
  for (let a of g.traps) {
    a.t = (a.t + dt) % 3.4
    if (a.t > 2.87 || a.kind === 'spring')
      for (let p of living) {
        if (abs(p.x - a.x) < 18 && p.y > (a.kind === 'spring' ? 223 : 190)) {
          if (a.kind === 'spring') {
            p.vy = -411
            p.cut = true
            p.ground = false
            sound(g, 'jump', p.x)
          } else hurt(g, p, a.x, 1, 'Steam vent')
        }
      }
  }
  for (let b of g.blasts)
    if ((b.t -= dt) <= 0) {
      if (b.p) detonateMine(g, b)
      else {
        sound(g, 'slam', b.x)
        effect(g, 'zip', b.x, 0, red, 3, 0.27, b.x, 244)
        if (g.line?.storm)
          for (let f of g.foes)
            if (f.hp > 0 && abs(f.x - b.x) < 48) damage(g, f, 155, living[0], 'thunder')
        for (let p of living) if (abs(p.x - b.x) < mortarRadius) hurt(g, p, b.x, 1, 'Mortar')
      }
    }
  g.blasts = g.blasts.filter((b) => b.t > 0)
  if (g.job === 'escape') {
    g.fire = max(g.cam - 80, g.fire + dt * (g.level < 6 ? 88 + g.level * 4 : 100 + g.level * 3))
    for (let p of living)
      if (p.x < g.fire + 6) {
        hurt(g, p, g.fire - 28, 1, 'Fire')
        p.vx = 312
        p.x += 26
        g.fire -= 72
      }
  }
}
function camera(g, living) {
  const xs = living.map((p) => p.x),
    lead = max(...xs),
    back = min(...xs)
  if (!g.arena) {
    const target = clamp(min(lead - 177, back - 50), 0, g.width - 512)
    const cog = (g.job === 'heist' || g.job === 'airlift') && g.gates.find((a) => !a.open)
    g.cam = clamp(
      max(g.cam, g.cam + (target - g.cam) * 0.14, lead - 444),
      0,
      min(g.width - 512, cog ? cog.target.x - (simpleRide(g) ? 68 : 28) : Infinity),
    )
  }
  g.left = g.cam + 8
  // A forward kick can move the back edge past an elite before its AI runs.
  for (const e of g.foes) if (e.hp > 0 && e.elite && !e.boss) e.x = max(e.x, g.left + e.r + 3)
  g.right = min(g.width - 7, g.cam + 504, (g.gates.find((a) => !a.open)?.x ?? Infinity) - 8)
}
// Holding still can be lethal in Bell Diver's flood and the fire chase.
// A helper who makes contact and releases fire can carry a partner.
// This carry only applies to the first rescue.
function positionRescue(g, p, input) {
  const mate = g.players[1 - p.id]
  // While the controls aim the sight, keep crawling toward the helper.
  // moveToPartner still stops short of taking a donated heart.
  const move = g.spotter ? Math.sign(mate.x - p.x) : input?.move
  const flood = g.job === 'kraken' && g.show?.tide
  const mobile = !g.rescues && (flood || g.job === 'escape')
  if (mobile && p.revive && !mate.fireHeld && !mate.flash && mate.hp) {
    // Keep pace without snapping to a distant partner.
    const dx = mate.x - p.x, dy = mate.y - p.y
    p.x += clamp(dx, -8, 8)
    p.y = min(deck - 10, p.y + clamp(dy + 15, -8, 8))
    p.ground = false
    p.stand = null
    return
  }
  if (mobile) {
    const surface = flood ? min(deck, flood.water) : deck
    p.y = surface - 10
    p.ground = p.y === deck - 10
    p.stand = null
  }
  if (mobile || !bossFight(g)) {
    if (!flood || !mate.fireHeld) moveToPartner(g, p, mate, move, dt)
    return
  }
  // Keep the landing spot stable for a helper already on the way. If
  // separated, the downed pilot can steer back at running speed. The
  // helper still has to take the last step on a paid rescue.
  p.downAt ??= g.clock
  const elapsed = g.clock - p.downAt
  if (elapsed >= 3.5) moveToPartner(g, p, mate, move, dt, 175)
  else p.vx = 0

  // Meet above the deck during jumps and drops. A stationary pilot on
  // a higher platform must never be pulled into donating a heart.
  const dx = mate.x - p.x
  const approach = !mate.ground || mate.vx * dx < -2
  const reach =
    elapsed >= 0.55 && abs(dx) < 22 && !mate.flash && !mate.fireHeld &&
    mate.hp > (g.rescues ? 1 : 0) &&
    (!g.rescues || p.revive || approach || p.y < deck - 10) &&
    (move || input?.hold || input?.jump || p.revive)
  const y = reach ? min(deck - 10, mate.y + 12) : deck - 10
  p.y += clamp(y - p.y, -4, 6)
  p.ground = p.y === deck - 10
  p.stand = null
}

export function step(g, inputs) {
  if (g.mode !== 'play') return
  let living = g.players.filter((p) => p.hp > 0)
  if (!living.length) {
    g.mode = 'dead'
    record(g, 'score', g.score, true)
    sound(g, 'lose')
    return
  }
  if (g.spotter) inputs = sharedInput(g, inputs)
  for (let p of living) {
    const u = inputs[p.id] || blank()
    if (u.special && !p.specialHeld) p.specialQueued = true
    p.specialHeld = !!u.special
    if (u.jump) p.jumpBuf = 0.12
    if (u.fire && !p.fireHeld) {
      if (g.show?.act) g.show.taps |= 1 << p.id
      else if (g.show) answer(g, p)
      else if (g.rivalStrike) tapStrike(g, p)
      p.fireBuf = 0.12
      p.queuedAngle = u.angle
      p.queuedDown = u.down
    }
    if (u.drop) p.dropQueued = true
    if (u.kick && !p.kickHeld && (p.springs ?? 2) > 0 && p.dashCD < 0.075) p.kickBuf = 0.08
    // Sample both edges even during hitstop. A tap in the last 14 ticks
    // steers one round, without queuing half-second-old aim on slow guns.
    if (!u.fire || (u.angle != null && !u.facingAim) || p.kickBuf) p.downNext = false
    else if (p.ready <= 14 * dt &&
        u.down && (u.drop || (!p.fireHeld && g.freeze > 0)))
      p.downNext = true
    p.fireHeld = u.fire
    if (u.kick && !p.kickHeld && !p.springs) p.dry = 0.23
    p.kickHeld = !!u.kick
  }
  if (g.freeze > 0) {
    g.freeze = max(0, g.freeze - dt)
    return
  }
  if (!g.finish) rideTick(g)
  g.time += dt
  g.clock += dt
  g.timeLock = max(0, (g.timeLock || 0) - dt)
  // Defer unlock notices while the cargo strip owns the same space.
  if (!g.freight?.flash && !(g.freight?.near && g.freight.phase < 3)) g.toastT -= dt
  g.shake *= 0.78
  for (let e of g.fx) if (!e.patrol) e.life -= dt
  g.fx = g.fx.filter((f) => f.life > 0)
  if (g.finish > 0) {
    if ((g.finish -= dt) <= 0) complete(g)
    return
  }
  if (g.chainT > 0 && (g.chainT -= dt) <= 0) g.chain = 0
  camera(g, living)
  motion(g)
  for (let p of living) {
    let u = { ...(inputs[p.id] || blank()), special: !!p.specialQueued }
    p.specialQueued = false
    for (const kit of systems) kit.tick?.(g, p, u, api)
    move(g, p, u)
    for (const kit of systems) kit.after?.(g, p, u, api)
  }
  const want = g.ceiling < 0 ? clamp(81 - living[0].y, 0, 159) : 0
  g.lift = clamp(
    g.lift + (want - g.lift) * 0.18,
    max(0, 33 - living[0].y),
    max(0, 244 - living[0].y),
  )
  if (isFinal(g.job)) {
    const opponent = g.foes.find((f) => f.kind === g.job && f.hp > 0)
    if (opponent) observe(g, opponent)
  } else observeRun(g)
  wingman(g, living)
  if (g.players.length === 2) steerSpotter(g, inputs, dt)
  for (const p of g.players) if (!p.hp) {
    if (g.players.length === 2) positionRescue(g, p, inputs[p.id])
    rescue(g, p, living, dt, api)
  }
  for (let q of g.delays)
    if ((q.t -= dt) <= 0 && q.p.hp > 0) shoot(g, q.p, q.a, true, q.fan, q.volley, q.auto)
  g.delays = g.delays.filter((q) => q.t > 0)
  if (g.foremanId) stepForeman(g, api)
  projectiles(g)
  tickCargo(g, api)
  tickStock(g, api)
  tickBoxes(g, api)
  tickEvolutions(g, api)
  tickHeirlooms(g, api)
  if (!g.guardian) tickSidings(g, api)
  if (g.siding && !g.guardian) tickGuardianApproach(g, api)
  tickSpecimen(g, api)
  enemies(g, living)
  if (g.loop) {
    resolveBacklash(g, api)
    tickNightCrew(g, api)
    tickNightShift(g, api)
  }
  if (g.rivalStrike) stepStrike(g, api)
  exchange(g, api, kill)
  worldStep(g, api)
  living = living.filter((p) => p.hp > 0)
  if (!living.length) {
    g.spotter = null
    return
  }
  pickups(g, living)
  announceLinks(g)
  if (g.approach) stepApproach(g, api)
  hazards(g, living)
  if (g.loopBoss || g.conductor)
    for (const p of living) if (p.cracks) p.hp = min(p.hp, p.max - p.cracks)
  checkSpot(g)
  if (!living.some((p) => p.hp > 0)) return
  g.foes = g.foes.filter((e) => (e.hp > 0 || e.hot > 0 || e.boss) && (e.x > g.cam - 120 || e.elite))
  if (g.guardian?.defeated) g.finish = 1.04
  if (g.job === 'siege' && !g.foes.some((e) => e.hp > 0)) {
    g.done = g.waves
    if (g.waves < 3) {
      pack(g, 4 + g.waves, g.waves++)
      if (g.players.length === 1 && tier(g) < 2) heal(g, living[0])
      sound(g, 'whistle')
    } else g.finish = 0.73
  }
  if (isFinal(g.job)) {
    if (g.finale?.escaped) {
      const log = (g.profile.defeated ??= {})
      log[g.job] = (log[g.job] || 0) + 1
      record(g, 'bosses')
      g.finish = 1.04
    }
  } else if (bosses.includes(g.job) && !g.foes.some((e) => e.boss && e.hp > 0)) g.finish = 1.04
  if (!g.arena && g.done >= g.total && living.some((p) => p.hp > 0 && p.x > g.width - 30))
    g.finish = 0.51
  if (g.fx.length > 90) {
    const priority = (f) => ['warn', 'msg', 'zip'].includes(f.type)
    g.fx = g.fx
      .filter((f) => !priority(f))
      .slice(-70)
      .concat(g.fx.filter(priority))
  }
  if (g.finish) {
    g.spotter = null
    sound(g, 'whistle')
    g.enemy = []
    impact(g, 3)
    g.foes = g.foes.filter((e) => e.boss)
  }
}
