import { backfire, drawBackfire } from './backfire.js'
import { reserve, heartStep, drawHeart } from './heart.js'
import { runaway, drawRunaway, kickCoupler, canKickPin } from './runaway.js'
import { parallax, drawParallax } from './parallax.js'
import { engineAct, drawEngineAct } from './ironsides.js'
import { nightAct, drawNightAct } from './nightfall.js'
import { callout, bossMeter } from './combat-ui.js'
import { text, clamp, cream, red, mint, gold } from './ink.js'
import { raids } from './raids.js'

const phases = {
  boss: ['Pile driver', 'Meltdown', 'Flywheels', 'Last exit'],
  ghost: ['Afterimage', 'Star knives', 'Eclipse', 'Midnight'],
}
export const isFinal = (job) => job === 'boss' || job === 'ghost'
export function phaseName(g) {
  const s = g.finale
  if (s?.backfire) return 'Backfire'
  if (s?.drive) return 'Overdrive'
  if (s?.heart) return g.job === 'boss' ? 'Split boiler' : 'Twin stars'
  if (s?.duel) return g.job === 'boss' ? 'Runaway' : 'Parallax'
  return phases[g.job]?.[s?.phase || 0]
}
export function brakeHint(g) {
  if (!g.brake?.twin) return 'GRAB THE BRAKE'
  return g.players.every((p) => p.hp > 0) ? 'GRAB BOTH BRAKES' : 'EITHER BRAKE'
}

// Once the handles or lamps are clear, shots load the current segment
// with explosives. Resolve the volley on the train's return. Damage
// bonuses are counted once, at impact, including frost and burning.
export function storeHit(g, e, dmg, p, a, src) {
  // A full charge still leaves the mechanical counter available.
  if (src === 'kick' && e.kind === 'boss' && dmg > 0) kickCoupler(g, e, p, a)
  if (!(dmg > 0) || e.loaded) return
  const floor = e.kind === 'boss' ? (e.brakes === 1 ? 0.32 : 0) : e.phase === 1 ? 0.34 : 0
  const capacity = e.hp - (floor ? Math.ceil(e.max * floor) : reserve(g, e))
  e.charge = Math.min(capacity, (e.charge || 0) + dmg)
  e.charger = p.id
  e.loaded = e.charge >= capacity
  e.flash = 1
  e.mark = 2.3
  if (e.loaded || !(e.hitT > 0)) {
    a.burst(g, e.x, e.y, gold, 5)
    a.sound(g, e.loaded ? 'pickup' : 'hit', e.x)
    e.hitT = 0.075
    if (e.loaded) a.ring(g, e.x, e.y, 41, gold)
  }
}

function counter(g, e, s, a) {
  s.light = g.totalLegs === 10 || (g.players.length === 1 && s.phase === 1)
  const rules = s.light ? { ...a, hurt: (g, p, x) => a.hurt(g, p, x, 1) } : a
  if (e.kind === 'boss') runaway(g, e, e.duel, rules)
  else parallax(g, e, rules)
  const wave = e.duel.wave || e.prism
  s.duel = true
  s.hint = wave.hint
  if (e.prism && !wave.done && wave.clash < 0 &&
      !(wave.echoes.length && wave.age < wave.flash)) {
    const crew = g.players.filter(p => p.hp)
    if (crew.every(p => wave.stars[p.id])) {
      s.hint = wave.age < wave.strike && !e.loaded && crew.some(p => !wave.stars[p.id]?.primed)
        ? 'FIRE TO RETURN STAR' : 'STAR SHIELD'
    } else if (!wave.risen) s.hint = wave.air ? 'JUMP FOR LIGHT' : 'CATCH STAR OR GEM'
  }
  s.progress = wave.progress
  if (!wave.done || !g.players.some((p) => p.hp > 0)) return false
  if (e.loaded && g.totalLegs === 24) {
    s.light = false
    if (!e.backfire) {
      e.overloads = (e.overloads || 0) + 1
      // A rescue during the shield can restore a full crew. Commit the
      // volley length here so a later down never changes a warning.
      if (g.players.length === 2 && g.players.every((p) => p.hp)) s.duo = true
    }
    s.backfire = true
    if (!backfire(g, e, s, a)) return false
    s.backfire = false
    e.backfire = null
  }
  s.duel = false
  e.duel = null
  e.cd = 0.12
  if (e.shroud) {
    // If any lamps survived their last pulse, print the pilots' heights
    // on the glass. The paired reflections die with the last lamp.
    e.reflections = []
    e.cd = g.difficulty === 0 ? 1.12 : 0.74
    for (const p of g.players) {
      if (!p.hp || e.reflections.some((y) => Math.abs(y - p.y) < 72)) continue
      e.reflections.push(p.y)
      a.effect(g, 'warn', 0, p.y, red, 1, e.cd, 512, p.y)
      g.fx.at(-1).reflection = true
    }
  }
  if (e.charge) {
    const amount = e.charge
    e.charge = 0
    e.loaded = false
    a.sound(g, 'blast', e.x)
    a.ring(g, e.x, e.y, 55, gold)
    a.damage(g, e, amount, g.players[e.charger], 'detonate')
  }
  return true
}

export function advanceFinale(g, a) {
  if (!isFinal(g.job)) return
  const e = g.foes.find((f) => f.kind === g.job)
  if (!e) return
  const desired = e.hp <= 0 ? 3 : g.job === 'boss' ? e.brakes || 0 : e.phase
  let s = g.finale
  if (!s || desired !== s.phase) {
    s = g.finale = {
      phase: desired,
      t: 0,
      duo: g.players.every((p) => p.hp > 0) && g.players.length > 1,
    }
    if (desired === 3) {
      a.impact(g, 6, 0.12)
      a.sound(g, 'boss', 256)
    }
    if (e.duel) g.raidEvent = null
  }
  if (e.heart && e.hp > 0) {
    s.heart = true
    s.drive = e.heart.overdrive
    s.duel = false
    heartStep(g, e, s, a)
    return
  }
  if (e.duel && e.hp > 0) {
    if (counter(g, e, s, a)) advanceFinale(g, a)
    return
  }
  if (desired === 3 && g.wreckAt == null) {
    g.wreckAt = g.clock
    // A fresh field. The broken train has no collision, stray attacks,
    // attack markers or active support. The pilots keep their resources.
    g.foes = [e]
    e.mode = 'wreck'
    e.mark = e.wind = e.flash = 0
    g.support = []
    g.raidEvent = null
    g.enemy = []
    g.fx = g.fx.filter((f) => f.type !== 'warn')
    g.blasts = g.blasts.filter((b) => b.p)
  }
  s.t += a.dt
  const rules = s.phase === 3 ? { ...a, hurt: (g, p, x) => a.hurt(g, p, x, 2) } : a
  const finished = (g.job === 'boss' ? engineAct : nightAct)(g, s, rules)
  if (s.phase === 3 && finished && g.players.some((p) => p.hp > 0)) s.escaped = true
}

export function drawFinale(c, g, prompts) {
  const s = g.finale
  if (!s || s.escaped || g.finish) return
  if (s.heart)
    return drawHeart(
      c,
      g,
      g.foes.find((f) => f.kind === g.job),
      prompts,
    )
  if (s.duel) {
    const e = g.foes.find((f) => f.kind === g.job)
    if (s.backfire) return drawBackfire(c, e)
    if (g.job === 'boss') drawRunaway(c, g, e, e.duel, prompts)
    else drawParallax(c, g, e)
    return
  }
  if (g.job === 'boss') drawEngineAct(c, g, s)
  else drawNightAct(c, g, s)
}
function objectiveText(g, e, s) {
  if (s.phase === 3)
    return s.escaped ? 'CLEAR' : 'SURVIVE   ' + (Math.ceil(s.remaining * 10) / 10).toFixed(1) + ' S'
  if (g.brake) return brakeHint(g)
  if (s.duel && !s.backfire && g.players.some(p => canKickPin(g, e, p)))
    return 'KICK THE GREEN PIN'
  if (e.shroud) return 'BREAK THE LAMPS'
  if (s.heart) {
    const h = e.heart
    const exposed = h.ready.some(
      (v, i) => v && h.hp[i] > 0 && !(h.age < h.lead + 10 && (h.twin || h.vent === i)),
    )
    return exposed ? 'FIRE FROM MINT ZONES' : h.cut ? 'DODGE THE RETURN' : 'DODGE TO EXPOSE COILS'
  }
  if (s.backfire) {
    const h = e.backfire
    if (h.cancelled) return 'COUNTER'
    if (h.sealed) return h.reply ? 'DODGE REBOUND' : 'RED / DODGE'
    if (h.age >= h.lead) return 'DODGE'
    if (e.kickHeat > 0) return 'COOLING'
    if (h.first != null) return 'P' + (2 - h.first) + ' KICK TO FINISH'
    return 'KICK ON GREEN'
  }
  const main = g.totalLegs === 24
  if (s.duel) {
    if (e.loaded) return main ? 'FULL / BACKFIRE NEXT' : 'LOADED / DODGE'
    return main ? 'FIRE / FULL = BACKFIRE' : 'FIRE TO LOAD CHARGE'
  }
  if (g.raidEvent) return 'BACKUP / ' + raids[g.raidEvent.kind][0]
  if (s.phase === 2) return main ? 'FIRE TO EXPOSE COILS' : 'BREAK IT THEN ESCAPE'
  return 'FIRE AT THE ENGINE'
}

const quickHints = {
  'BANK SHOT / MIND BOTH RAILS': 'DODGE BOTH RAILS',
  'BANK SHOT / FOLLOW THE GAPS': 'FOLLOW THE GAPS',
  'COLLAPSE / FLEE THE CENTERS': 'FLEE THE CENTERS',
  'FIRE DOWN / MIND THE CEILING': 'FIRE DOWN / LOW ROOF',
  'SHORT HOP / SIDESTEP JETS': 'HOP + DODGE JETS',
  'FIRE DOWN / SIDESTEP JETS': 'FIRE DOWN + DODGE',
  'DROP / SIDESTEP JETS': 'DROP + DODGE JETS',
  'JUMP INTO A MINT DIAMOND': 'JUMP INTO MINT',
  'JUMP / ONE MINT DIAMOND EACH': 'JUMP / ONE GEM EACH',
  'FIRE DOWN / ONE HIGH DIAMOND EACH': 'FIRE DOWN FOR GEMS',
  'JUMP / CLEAR THE RED WING': 'JUMP OVER RED',
  'DROP / CLEAR THE RED WING': 'DROP BELOW RED',
  'FIRE FROM HIGH OR LOW': 'FIRE HIGH OR LOW',
  'FIRE FROM LEFT OR RIGHT': 'FIRE FROM THE SIDES',

  'DODGE THE RED COLUMNS': 'DODGE RED COLUMNS',
  'HIGH TIDE   /   CLIMB': 'CLIMB',
  'FURNACE   /   LEAVE THE DECK': 'LEAVE THE DECK',
  'KEEP AHEAD OF YOUR ECHO': 'OUTRUN YOUR ECHO',
  'STEP OFF BOTH DOTTED LINES': 'DODGE BOTH LINES',
  'RUN FROM THE LAST ECLIPSE': 'FLEE THE ECLIPSE',
  'SPLIT UP TO BREAK THE CURSE': 'SPLIT UP',
  'GET CLEAR OF BOTH AXES': 'DODGE BOTH AXES',
  'CLEAR THE BLAST CIRCLES': 'DODGE THE CIRCLES',
  'SAFE IN THE EYE OR OUTSIDE': 'EYE OR OUTSIDE',
  'STEP OFF THE RED STRIPES': 'LEAVE RED STRIPES',
  'ONE HIGH + ONE LOW TO ARM KICK': 'ONE HIGH + ONE LOW',
  'ONE PILOT EACH SIDE TO ARM KICK': 'ONE EACH SIDE',
  'DODGE THE MIRROR BEAMS': 'DODGE THE BEAMS',
  'STEP BETWEEN THE SAWS': 'GO BETWEEN SAWS',
  'KICK THE ENGINE NOW': 'KICK NOW',
  'BOTH VENTS / DODGE IN THE MIDDLE': 'DODGE IN THE MIDDLE',
  'BREAK THE REMAINING LAMPS': 'BREAK THE LAMPS',
  'WAIT FOR THE NEXT OPENING': 'WAIT FOR OPENING',
  'DODGE THE STEAM VENTS': 'DODGE THE VENTS',
  'FIRE DOWN TO CLEAR THE PLOW': 'FIRE DOWN',
  'DROP UNDER THE TRAIN': 'DROP BELOW TRAIN',
  'ONE MINT DIAMOND EACH': 'ONE DIAMOND EACH',
  'ENTER A MINT DIAMOND': 'ENTER A DIAMOND',
  'SPLIT UP   /   GEM OVERLOAD': 'SPLIT UP',
}

export function drawFinalBar(c, g, e) {
  const s = g.finale
  const last = s.phase === 3,
    night = g.job === 'ghost',
    accent = night ? '#acf1ff' : gold
  const pulse = clamp(s.progress || 0, 0, 1)
  const objective = objectiveText(g, e, s)
  bossMeter(c, night ? 'Last Lantern' : 'Old Ironsides', [e], {
    locked: g.brake || e.shroud,
    accent,
    escape: last ? pulse : null,
    heart: g.totalLegs === 24 && !s.heart,
    cuts: night ? [0.69, 0.34] : [0.66, 0.32],
  })
  text(c, s.phase + 1 + '/4  ' + phaseName(g), 10, 275, last ? mint : cream)
  const light = g.difficulty === 0 || (!last && s.light)
  if ((last || s.duel || s.heart) && !s.escaped)
    text(
      c,
      last
        ? (light ? '1 HP PER HIT' : '2 HP PER HIT')
        : e.read?.cue
          ? e.read.cue + (light ? ' / 1 HP' : ' / 2 HP')
          : light
            ? '1 HP PER HIT'
            : 'HEAVY / 2 HP',
      256,
      275,
      '#ff7866',
      1,
      'center',
    )
  text(c, objective, 499, 275, last || g.brake || e.shroud ? mint : gold, 1, 'right')
  if (!s.escaped) {
    const hot = s.backfire && e.backfire.open
    const hint = s.hint || phaseName(g)
    const short = quickHints[hint]
    const zone = hint.match(/^LEAVE (\w+) RED ZONE/)
    const action =
      short ||
      (zone ? 'LEAVE ' + zone[1] + ' ZONE' : s.heart && e.heart.cut ? hint.split(' / ')[0] : hint)
    callout(
      c,
      action,
      hot ? mint : cream,
      last ? null : pulse,
      hot ? mint : pulse > 0.73 ? red : accent,
    )
  }
}
