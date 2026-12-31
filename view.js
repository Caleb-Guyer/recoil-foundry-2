import { charges, helmet } from './instruments.js'
import { entrance, cleared } from './entrances.js'
import { drawTurns, drawFalls } from './encounter-art.js'
import { visualLoad, quietSky, platformEdge, impactPass, drawRay, drawRipple } from './clarity.js'
import { drawApproach as drawGuardianApproach } from './guardian-approach.js'
import { drawApproach as drawFinalApproach, drawBrakeGrip } from './final-approach.js'
import { drawForeman } from './foreman.js'
import { drawGuardian, guardianField } from './guardian-art.js'
import { drawSpecimen } from './specimens.js'
import { drawHeirlooms } from './heirlooms.js'
import { drawEvolutions } from './evolutions.js'
import { drawSidings, sidingHint } from './sidings.js'
import { drawMutants } from './mutant-view.js'
import { drawFinale, drawFinalBar } from './finale.js'
import { pursuitMeter, pace } from './pursuit.js'
import {
  simpleRide,
  learning,
  pairedOpening,
  objective,
  controls,
  powerName,
  technique,
  kickOwner,
  needsLift,
} from './onboarding.js'
import { moveSign, spotExample } from './move-sign.js'
import { badge, keycap as controlCap } from './panels.js'
import { cargoField, lockerMark, lockerStrip, drawCutter } from './freight-view.js'
import { drawRush } from './rush-art.js'
import { showField, showBar, rivalCue, drawStrike } from './show-view.js'
import { springboard } from './showdown-trio.js'
import { drawTags, pilotTags, rescueCall, rescueCross, spotSight, pilotBadge, leftSeat, shotPadding, markerState } from './pilot-hud.js'
import {
  fieldOffset,
  seat,
  attackTimer,
  kickCorners,
  kickStamp,
  pistol,
  fuseX,
  bossMeter,
  ink as hudInk,
  panel as hudPanel,
  fog as hudFog,
  rule as hudRule,
} from './combat-ui.js'
import { drawPressure, reviveTime } from './pressure.js'
import { drawIncident } from './incidents.js'
import { drawRareEvent, tradeNotice } from './rare-events.js'
import { drawGhost, drawLamp } from './ghost.js'
import { spoilsHooks } from './spoils.js'
import { signalHooks } from './signals.js'
import { drawOddities } from './oddities.js'
import { drawWorldEvents } from './world-events.js'
import { drawContraband } from './contraband.js'
import { drawNightCrew, drawNightField } from './night-crew.js'
import { drawLoopBoss, loopField } from './loop-boss-art.js'
import { drawBacklash } from './backlash.js'
import { drawConductor, conductorField } from './conductor.js'
import { nightSky, drawNightShift, nightEvents } from './night-shift.js'
import { drawArea, drawObjective, tips } from './areas.js'
import { outside, drawOutside } from './outsiders.js'
import { beasts, drawBeast, drawBeastField } from './bestiary.js'
import { drawRaid, raids, raidBlocks } from './raids.js'
import { trophyHooks } from './trophies.js'
import { recovery, validMark, mortarRadius } from './sim.js'
import { cores, coreHooks } from './cores.js'
import { weaponHooks } from './weaponry.js'
import { pathHooks } from './gun-paths.js'
import { relicHooks } from './relics.js'
import { contracts, success, total } from './catalog.js'
import { drawPup } from './pup.js'
import { drawTrack } from './track.js'
import { canShareAim } from './spotter.js'
import { world } from './world.js'
import { drawShots, drawHostiles } from './shot-art.js'
import { drawHero, drawFoe, muzzlePose, barrelAngle } from './actors.js'
import { mythic, signatureFlash, signatureWake, standardFlash } from './signature-fx.js'
import { finishId } from './looks.js'
import { drawDeck, drawPlatform } from './train.js'
import { drawMarshal, drawLoop } from './marshal.js'
import { drawBoss, drawBaron, drawTwins } from './boss.js'
import {
  workerInk,
  at,
  canvas,
  canStamp,
  roundSprite,
  rect as r,
  line as l,
  ring,
  disk,
  text,
  label,
  clamp,
  R,
  dark,
  mint,
  cream,
  red,
  gold,
} from './ink.js'
import {
  regular,
  guns,
  allJobs as jobs,
  allBosses as bosses,
  scenes,
  length,
  weather,
} from './catalog.js'
const { sin, cos, PI, abs, floor } = Math
export { at }
export function cog(c, x, y, col = gold, big = false) {
  let a = big ? 7 : 4
  roundSprite(c, x, y, a + 1, dark)
  roundSprite(c, x, y, a, '#c25830')
  roundSprite(c, x, y - 1, a - 1, col)
  roundSprite(c, x, y, Math.floor(a * 0.41), dark)
  if (big)
    for (let i = 0; i < 8; i++) {
      let t = (i * PI) / 4
      r(c, x + cos(t) * 8 - 1, y + sin(t) * 8 - 1, 3, 3, cream)
    }
  else r(c, x - 2, y - 2, 2, 1, cream)
}
const hearts = new Map()
export function heart(c, x, y, col) {
  if (!workerInk && col?.length === 7 && c.globalAlpha === 1 && canStamp(c)) {
    let plate = hearts.get(col)
    if (!plate) {
      plate = canvas(9, 8, (b) => paintHeart(b, 0, 0, col))
      if (hearts.size >= 24) hearts.clear()
      hearts.set(col, plate)
    }
    c.drawImage(plate, R(x), R(y))
    return
  }
  paintHeart(c, x, y, col)
}
function paintHeart(c, x, y, col) {
  r(c, x + 1, y, 3, 2, col)
  r(c, x + 5, y, 3, 2, col)
  r(c, x, y + 1, 9, 3, col)
  for (let i = 1; i <= 4; i++) r(c, x + i, y + 3 + i, 9 - i * 2, 1, col)
  if (col !== '#604157') r(c, x + 1, y + 1, 2, 1, cream)
}
// Keep small prompts legible over sun, snow and glowing machinery.
function caption(c, word, x, y, color = cream) {
  for (const d of [-1, 1]) {
    text(c, word, x + d, y, dark, 1, 'center')
    text(c, word, x, y + d, dark, 1, 'center')
  }
  text(c, word, x, y, color, 1, 'center')
}

function drop(c, b, t, frame) {
  const x = b.x,
    y = b.hoop ? b.y : b.y + sin(t * 4 + b.x) * 2
  if (b.kind === 'ore') {
    ring(c, x, y, 9, gold)
    disk(c, x, y, 5, dark)
    disk(c, x, y, 4, gold)
    r(c, x - 2, y - 2, 3, 2, cream)
  } else if (b.kind === 'mail') {
    // One marker through the whole climb. Keep its caption under the
    // envelope, clear of the pilot panels, patrol timer and mail platform.
    const { left, top } = frame
    if (x < left || x >= left + 512) return
    const cx = clamp(x, left + 12, left + 499)
    const high = b.y + frame.lift < 37
    if (high) {
      const yy = top + 5 + R(sin(t * 4))
      l(c, cx - 5, yy + 4, cx - 1, yy, dark, 3)
      l(c, cx - 1, yy, cx + 3, yy + 4, dark, 3)
      l(c, cx - 4, yy + 5, cx, yy + 1, mint)
      l(c, cx, yy + 1, cx + 4, yy + 5, mint)
    } else {
      const cy = Math.max(y, top + 7)
      r(c, cx - 10, cy - 7, 21, 15, dark)
      r(c, cx - 9, cy - 6, 19, 13, cream)
      l(c, cx - 9, cy - 5, cx, cy + 1, red, 2)
      l(c, cx, cy + 1, cx + 8, cy - 5, red, 2)
    }
    const key = frame.key
    const shift = key ? Math.sign(x - key.x) * Math.max(0, 42 - abs(x - key.x)) : 0
    const tx = clamp(cx + shift, left + 26, left + 485)
    let ty = Math.max(top + 17, b.y + 10)
    // Keep the 47px caption clear of the diamond. At the edge of the
    // screen they share a column, so clear the platform, too.
    if (key && abs(tx - key.x) < 41 && key.y < ty + 26 && key.y > ty - 18)
      ty = key.y + 36
    frame.prompts.push({ word: 'AIR MAIL', x: tx, y: ty, color: high ? cream : mint })
  } else if (b.kind === 'heart') {
    disk(c, x, y, 7, dark)
    heart(c, x - 4, y - 4, '#ff4462')
  } else if (b.kind === 'speed') {
    disk(c, x, y, 6, dark)
    l(c, x - 2, y + 3, x + 1, y - 1, mint, 2)
    l(c, x - 3, y, x, y - 4, mint, 2)
  } else {
    if (b.kind === 'key') {
      // Hoops have an open center. Frame collectible cogs in a diamond
      // so their silhouette stays distinct from kickable round wrecks.
      if (!b.hoop) {
        for (let i = -14; i <= 14; i++) {
          const half = 14 - abs(i)
          r(c, x - half, y + i, 2 * half + 1, 1, dark)
        }
        for (const side of [-1, 1]) {
          l(c, x, y - 12, x + side * 12, y, cream)
          l(c, x, y + 12, x + side * 12, y, gold)
          for (const dy of [-4, 4]) r(c, x + side * 4 - 1, y + dy - 1, 3, 3, mint)
        }
        disk(c, x, y, 5, mint)
        r(c, x - 7, y - 1, 15, 3, mint)
        r(c, x - 1, y - 7, 3, 15, mint)
        disk(c, x, y, 2, dark)
      }
      // The high platforms leave no room above the pickup for text.
      if (x >= frame.left && x < frame.left + 512 && y + 4 < frame.bottom) {
        const side = b.hoop || frame.elevator || b.y < 74
        let offset = b.hoop ? (x < 256 ? 37 : -37) : x > frame.cam + 465 ? -28 : 28
        let ty = side ? y - 4 : y - 24
        if (b === frame.key) {
          // Point away from the letter. When the outer lane is offscreen
          // use the unshaken camera so the label won't switch on a hit.
          offset = 28 * Math.sign(x - frame.mail.x)
          if (x + offset < frame.cam + 18 || x + offset > frame.cam + 493) {
            offset = 0
            ty = b.y + frame.lift < 74 ? b.y + 36 : y - 24
          }
        }
        frame.prompts.push({
          word: 'GET',
          x: clamp(side ? x + offset : x, frame.left + 11, frame.left + 500),
          y: Math.max(frame.top, ty),
          other: b === frame.key ? x : side ? x - offset : x + offset,
          row: b === frame.key ? b.y + 36 : Math.max(frame.top, y - 4),
          // A winding-up enemy can take the space above the cog and
          // one of its sides at once. Keep the opposite side available.
          opposite: !side && b !== frame.key ? x - offset : null,
        })
      }
    } else cog(c, x, y, gold, b.kind !== 'coin')
  }
}
// A brass eye replaces the ordinary exclamation while a machine is
// acting on a read. The same silhouette identifies its name in the HUD.
export function watch(c, x, y) {
  r(c, x - 8, y - 2, 17, 5, dark)
  r(c, x - 6, y - 4, 13, 9, dark)
  r(c, x - 3, y - 6, 7, 13, dark)
  for (const d of [-1, 1]) {
    l(c, x - 6, y, x - 2, y + d * 3, gold, 2)
    l(c, x + 6, y, x + 2, y + d * 3, gold, 2)
    r(c, x - 1, y + d * 3, 3, 1, cream)
  }
  r(c, x - 1, y - 1, 3, 3, cream)
}
function readout(c, g, boss) {
  const s = g.scout,
    m = s?.alert
  if (!m || g.finish || s.turn > m.until || g.pressure?.event || g.pressure?.fuse) return
  const e = g.foes.find((f) => f.uid === m.uid && f.hp && f.flareUntil > 0)
  if (!e) return
  const who = m.boss ? (g.job === 'twins' ? 'SAW ' + (e.id + 1) : '') : regular[m.kind]?.[0] || ''
  const x = boss ? 114 : 256 - ((m.cue.length + who.length) * 3 + 26),
    y = boss ? 275 : 13
  const width = 52 + (who.length + m.cue.length) * 6
  if (!boss) {
    r(c, x, y, width, 14, dark)
    r(c, x + 2, y + 13, width - 4, 1, '#854139')
  }
  watch(c, x + 12, y + (boss ? 6 : 7))
  if (who) text(c, who + ' /', x + 25, y + (boss ? 3 : 4), gold)
  const cue = e.loop ? 'LASSO' : e.hives?.some((h) => h.silk) ? 'TRIPWIRE' : m.cue
  const name = cue === 'JUMP THE SLAM' ? 'SLAM' : cue === 'VENT NOW' ? 'VALVE' : cue
  text(c, name, x + 25 + (who ? who.length * 6 + 18 : 0), y + (boss ? 3 : 4), cream)
}
// Draw elite silhouettes at native resolution first. Scaling the individual
// strokes gives hairline seams and changes their brightness with each pose.
let eliteBrush
export function machine(c, g, e, t, pads, prompts) {
  if (e.kind === 'marshal' && e.loop) drawLoop(c, e)
  let x = e.x,
    y = e.y
  if (e.hp > 0 && e.cart) ring(c, x, y, 21, gold)
  if (e.warn > 0) {
    ring(c, x, y, 15 + floor(e.warn * 17), gold)
    // Friendly drones can cross the entire warning ring on entry.
    if (prompts) prompts.push({ word: '!', x, y: y - 4, other: x, row: y - 17 })
    else label(c, '!', x, y - 4)
    if (e.hunter) {
      if (prompts) prompts.push({
        word: '+18', x, y: y - 42, other: x,
        row: y + (y + g.lift > 213 ? -56 : 35), color: gold,
      })
      else label(c, '+18', x, y - 42, gold)
    }
    return
  }
  const marked = validMark(g, e)
  const early = marked && (learning(g) || pairedOpening(g) || (e.vault && simpleRide(g)))
  const guide = early && kickOwner(g, e)
  const target = guide || (marked && g.players.find((a) => a.target === e.uid && a.hp > 0))
  const hint =
    guide ||
    (!early &&
      target &&
      !target.dashCD &&
      !target.kicks &&
      (target.springs ?? 2) > 0 &&
      g.level === 1)
      ? pads?.[target.id]
        ? 'B'
        : target.id
          ? 'L'
          : 'E'
      : ''
  if (e.hp <= 0 && !e.boss) {
    if (!e.hot) return
    y += sin(t * 8) * 2
    kickStamp(c, x, y, t, target && target.springs && target.dashCD < 0.075 && !target.kickHeld)
    ring(c, x, y, 10, mint)
  } else {
    if (e.night) drawNightCrew(c, g, e, t)
    else if (e.boss && g.conductor) drawConductor(c, g, e, t)
    else if (e.boss && g.loopBoss) drawLoopBoss(c, g, e, t)
    else if (e.guardian) drawGuardian(c, g, e, t)
    else if (e.kind === 'ghost') drawGhost(c, g, e, t)
    else if (outside[e.kind]) drawOutside(c, g, e, t)
    else {
      // Scale ground machines about their feet rather than burying their tracks.
      const rise = e.elite && !e.fly && e.ground ? (244 - e.ground) * 0.25 : 0
      at(c, x, y - R(rise), e.elite ? 1.25 : 1, () => {
        if (e.boss) {
          if (e.rushDir === 1) c.scale(-1, 1)
          let state = { ...e, health: e.hp / e.max, dead: e.hp <= 0 }
          if (e.kind === 'marshal') drawMarshal(c, state, t)
          if (e.kind === 'boss') at(c, -56, 42, 1, () => drawBoss(c, state, t))
          if (e.kind === 'twins') drawTwins(c, state, t)
          if (e.kind === 'baron') drawBaron(c, state, t)
        } else if (e.lamp) drawLamp(c, t)
        else if (e.ore || e.nest || e.cage) drawObjective(c, e, t)
        else if (e.kind === 'can') {
          // Banded pressure tank. The center matches the track's breakable hubs.
          r(c, -6, -9, 13, 19, dark)
          r(c, -8, -7, 17, 15, dark)
          r(c, -3, -11, 7, 3, dark)
          r(c, -2, -10, 5, 2, gold)
          r(c, -6, -6, 13, 13, '#932f46')
          r(c, -5, -6, 9, 12, e.flash ? cream : '#ea4930')
          r(c, -4, -5, 2, 10, '#ff9960')
          for (const y of [-7, 6]) {
            r(c, -7, y, 15, 2, '#a45644')
            r(c, -6, y, 10, 1, gold)
          }
          r(c, -7, -2, 15, 5, dark)
          r(c, -3, -3, 7, 7, dark)
          r(c, -2, -2, 5, 5, gold)
          r(c, -1, -1, 3, 3, sin(t * 6) > 0.6 ? cream : red)
        } else if (e.object) {
          const a = 14
          r(c, -a, -a, a * 2, a * 2, dark)
          r(c, 1 - a, 2 - a, 2 * a - 2, 2 * a - 4, '#9c3350')
          r(c, 3 - a, 2 - a, 2 * a - 8, 2 * a - 5, e.flash ? cream : '#e95138')
          r(c, 3 - a, 1 - a, 2 * a - 5, 2, gold)
          r(c, -a, -4, a * 2, 8, dark)
          ring(c, 0, 0, 9, dark, 2)
          disk(c, 0, 0, 7, gold)
          disk(c, 0, 0, 5, red)
          disk(c, 0, 0, 3, cream)
          if (e.kind === 'lock') {
            disk(c, 0, -1, 2, dark)
            r(c, -1, 0, 3, 4, dark)
          }
          if (e.vault) {
            r(c, -11, -17, 22, 6, dark)
            r(c, -7, -22, 14, 6, dark)
            r(c, -4, -19, 8, 4, gold)
          }
          if (e.kind === 'coil') {
            r(c, -11, -18, 22, 5, dark)
            r(c, -8, -16, 16, 2, mint)
            r(c, -11, 14, 22, 4, dark)
          }
        } else {
          const draw = beasts[e.kind] ? drawBeast : drawFoe
          if (!e.elite || !canStamp(c)) {
            draw(c, e, t)
          } else {
            if (!eliteBrush) {
              const sprite = canvas(64, 64, () => {})
              eliteBrush = sprite.getContext('2d')
              eliteBrush.imageSmoothingEnabled = false
              eliteBrush.translate(32, 32)
            }
            eliteBrush.clearRect(-32, -32, 64, 64)
            draw(eliteBrush, e, t)
            c.imageSmoothingEnabled = false
            c.drawImage(eliteBrush.canvas, -32, -32)
          }
        }
      })
    }
    if (!e.boss && e.hp > 0) {
      if (e.foreman) drawForeman(c, g, e, t)
      // Keep the bar outside the kick brackets. At the ceiling flip the
      // entire row beneath the foe, independent of camera shake.
      const hat = e.foreman?.kind === 'marshal' ? 18 : 0
      const side = y + (g.lift || 0) < e.r + 59 + hat ? 1 : -1
      const bar = R(y) + side * (R(e.r) + (e.cart ? 11 : 9)) - (side < 0 ? hat : 0)
      const meter = e.elite || e.hp < e.max || e.burn > 0
      if (meter) {
        r(c, x - 10, bar - 1, 20, 3, dark)
        r(c, x - 9, bar, Math.max(1, R((18 * e.hp) / e.max)), 1, e.ice ? '#74ebff' : red)
        if (e.burn > 0)
          for (const d of [-1, 1]) {
            const u = x + d * 12
            const h = 4 + R(sin(t * 20 + d))
            r(c, u - 1, bar + 2 - h, 3, h, dark)
            r(c, u, bar + 3 - h, 1, h - 1, gold)
            r(c, u, bar + 1, 1, 1, red)
          }
      }
      const reading = g.scout && e.flareUntil > g.scout.turn
      const alert = reading || e.wind > 0.23
      const row = bar + side * (meter ? 10 : marked || e.cart ? 5 : 2)
      // Arrange the crown, patrol warning, veteran stripes and the first
      // kick hint side by side, so that none can cover the attack cue.
      const width =
        (e.elite ? 13 : 0) +
        (alert ? (reading ? 19 : 13) : 0) +
        (e.veteran ? 12 : 0) +
        (hint ? (e.vault ? 15 : 11) : 0) +
        (e.hunter ? 20 : e.cart || (e.vault && !hint) ? 26 : 0)
      let left = R(x - width / 2)
      const camera = R(g.cam || 0)
      if (width && x >= camera && x < camera + 512)
        left = clamp(left, camera + 3, camera + 509 - width)
      if (e.elite) {
        r(c, left, row - 3, 12, 7, dark)
        r(c, left + 1, row + 1, 10, 2, gold)
        for (let i = 1; i <= 9; i += 4) r(c, left + i, row - 2, 2, 4, gold)
        left += 13
      }
      if (reading) {
        watch(c, left + 9, row)
        left += 19
      } else if (alert) {
        // Orbiting gear and airborne wrecks pass in front of the foe.
        // Keep its wind-up badge above them, clear of pilots and shots.
        // Reserve the badge before GET chooses its top or side position.
        if (prompts) prompts.unshift({
          word: '!', x: left + 6, y: row - 3, other: left + 6,
          row: row - 3 + 12 * side, source: e, half: 6, draw: windup,
        })
        else windup(left + 6, row - 3)
        left += 13
      }
      function windup(cx, cy) {
        disk(c, cx, cy + 3, 5, dark)
        text(c, '!', cx, cy, red, 1, 'center')
      }
      if (e.veteran) {
        for (const w of [4, 2]) {
          const mid = left + 6 - w / 2
          for (const v of [-2, 2])
            for (const d of [-1, 1])
              l(
                c,
                mid + d * 3,
                row + v + 2 - w / 2,
                mid,
                row + v - w / 2,
                w === 4 ? dark : '#ff9c37',
                w,
              )
        }
        left += 12
      }
      if (hint && e.vault) {
        controlCap(c, hint, left, row - 9, seat(target), true)
      } else if (hint) {
        r(c, left, row - 5, 10, 11, dark)
        text(c, hint, left + 5, row - 3, seat(target), 1, 'center')
        left += 11
      }
      const kick = e.vault && !hint && (!simpleRide(g) || marked)
      if (kick || e.hunter || e.cart) {
        const word = kick ? 'KICK' : e.hunter ? '+18' : 'LOOT'
        const color = kick ? mint : gold
        const u = left + (!kick && e.hunter ? 10 : 13)
        if (prompts)
          prompts.push({
            word, color, x: u, y: row - 3, other: u,
            // A pilot flying above a loot cart can occupy both nearby
            // rows. The opposite edge of the cart stays in view.
            row: e.cart ? R(y) - side * (R(e.r) + 19) - 3 : row - 3 + 13 * side,
          })
        else label(c, word, u, row - 3, color)
      }
    } else if (e.burn > 0)
      for (let j = -1; j < 2; j++) r(c, x + j * 5, y - e.r - 3 - sin(t * 29 + j) * 3, 2, 5, gold)
  }
  if (g.brake && e.kind === 'boss') {
    ring(c, x - 12, y, 46, '#82ecff')
    ring(c, x - 12, y, 47, '#356fb4')
    if (prompts)
      prompts.push({ word: 'SHIELD', x: x - 8, y: y - 63, other: x - 8, row: y + 53, color: '#82ecff', source: e })
    else caption(c, 'SHIELD', x - 8, y - 63, '#82ecff')
  }
  // The active prop already carries its own interaction marks.
  const prop = (e.kind === 'twins' && g.show?.trio) || (e.kind === 'kraken' && g.show?.tide) ||
    (e.kind === 'kestrel' && g.loopBoss?.move === 'dive') || (e.guardian && g.guardian?.counter)
  if (marked && !prop) {
    const p = target
    const z = e.hp <= 0 ? 13 : e.boss ? 29 : R(e.r) + 4
    kickCorners(c, x, y, z, p ? seat(p) : '#e4fff3')
    if (hint && guide && e.hp <= 0) {
      const top = y - z - 16
      if (x >= g.cam + 8 && x < g.cam + 504 && top + g.lift > 29)
        controlCap(c, hint, R(x) - 7, R(top), seat(target), true)
    } else if (hint && (e.boss || e.hp <= 0)) label(c, hint, x, y - z - 11, seat(target))
  }
}
// Lean into free space only while helmets overlap. Use the same
// left/right tie break as the HUD and protect a pilot against a wall.
export function shoulderRoom(g, p, shake = 0) {
  const other = g.players[1 - p.id]
  const x = R(p.x) - R(g.cam)
  // Keep the outer moving parts of a wide helmet on the train. Ease
  // off as a partner approaches so the two faces can still lean apart.
  if (mythic(p.look?.hat) && p.hp && (x < 22 || x > 490)) {
    const screen = x + shake
    const edge = clamp(screen, 14, 498) - screen
    const space = other?.hp ? Math.max(abs(p.x - other.x), abs(p.y - other.y) * 1.5) : 36
    if (edge && space > 18) return R(clamp(edge, -7, 7) * clamp((space - 18) / 18, 0, 1))
  }
  if (!other?.hp || other === p || !p.hp) return 0
  const dx = R(other.x) - R(p.x)
  const sign = p.id === leftSeat(g) ? -1 : 1
  const space = clamp(14 + sign * dx, 0, 14) * clamp((16 - abs(p.y - other.y)) / 8, 0, 1)
  const edge = sign < 0 ? x : 512 - x
  const offset = R(Math.min(space / 2, Math.max(0, edge - 6)))
  return offset ? sign * offset : 0
}

function flash(c, x, y, angle, u, tint, p, g, load) {
  const flare = finishId(p?.look, 'flash')
  if (!p) return standardFlash(c, x, y, angle, u, tint)
  const other = g.players[1 - p.id]
  // A crossing can put a partner directly against either muzzle.
  // Ease the flare down before their outline reaches it.
  if (other?.hp) {
    const dx = x - other.x, dy = y - other.y
    load = Math.max(load, clamp(1.25 - (dx * dx + dy * dy) / 1200, 0, 1))
  }
  if (!flare) return standardFlash(c, x, y, angle, u, tint, p.gun, load)
  signatureFlash(c, flare, p.id, x, y, angle, u, load)
}

// The patrol warning layer is in world coordinates. Keep an entire label
// clear of it, including the moving edges of a beam or a closing post.
function inWarning(f, players, x, y, half) {
  if (!f) return false
  if (f.type === 'link') {
    if (players.some((p) => abs(x - p.x) < half + 31 && abs(y - p.y) < 36)) return true
    // The tether can cross a prompt even when both reticles are clear.
    const [a, b] = players
    const dx = b.x - a.x,
      dy = b.y - a.y
    return (
      abs(x - (a.x + b.x) / 2) <= abs(dx) / 2 + half + 3 &&
      abs(y - (a.y + b.y) / 2) <= abs(dy) / 2 + 8 &&
      abs(dx * (y - a.y) - dy * (x - a.x)) <= abs(dx) * 8 + abs(dy) * (half + 3)
    )
  }
  if (f.type === 'posts') return f.posts.some((u) => abs(x - u) < half + 28)
  if (f.type === 'beam') return f.lanes.some((v) => abs(y - v) < 27)
  if (f.type === 'cannon') return f.rows.some((v) => abs(y - v) < 16)
  if (f.type === 'charge')
    return f.circles.some((b) => abs(x - b.x) < half + b.r + 7 && abs(y - b.y) < b.r + 12)
  return false
}

// Keep each coil's status and meter together. Follow the last open space
// in its lane when a pilot passes, then settle back at the original anchor.
function coilPosition(g, sign, x, y, blocked) {
  const pair = (markerState(g.players).coils ??= [])
  const last = pair[sign.coil]
  const age = last ? g.clock - last.time : 0
  const shift = last && age >= 0 && age < 0.1 ? last.shift : 0
  const travel = R(Math.max(0, age) * 240)
  const home = x + shift - clamp(shift, -travel, travel)
  const safe = (u) =>
    (g.job !== 'ghost' || (sign.coil ? u >= 300 : u <= 212)) &&
    !blocked(u, y - 2, 41) &&
    !blocked(u, y + 8, 41)
  for (let d = 0; d <= 468; d += 4) {
    let u = home - d
    if (!safe(u)) {
      if (!d || !safe(home + d)) continue
      u = home + d
    }
    pair[sign.coil] = { shift: u - x, time: g.clock }
    return u
  }
  return x
}

// Place pop-ups in screen space, including during a recoil climb. Reserve
// the pilot silhouettes and their identity markers before placing text.
function feedback(c, g, tags, left, top, load, boss, prompts) {
  const messages = []
  function occupied(x, y, half, source) {
    return (
      // The leading flames extend up to 26 pixels past the damage plane.
      (g.job === 'escape' && x + left - half <= g.fire + 26) ||
      tags.some(
        (t) =>
          y + 14 >= t.top &&
          y - 2 <= t.top + 19 &&
          x + half >= t.left &&
          x - half <= t.left + t.width,
      ) ||
      g.foes.some(
        (e) =>
          // A charging engine reserves its lane against unrelated pop-ups,
          // never against its own shield and brake instructions.
          e !== source &&
          (e.wind > 0.23 || e.flareUntil > g.scout?.turn) &&
          abs(x + left - e.x) < half + 17 &&
          abs(y + 3 + top - e.y) < e.r + 26,
      ) ||
      g.players.some((p) => abs(x + left - p.x) < half + 16 && abs(y + 4 + top - p.y) < 20) ||
      messages.some((m) => abs(x - m.x) < half + m.half && abs(y - m.y) < m.height) ||
      (g.pressure?.fuse &&
        abs(x + left - g.pressure.fuse.x) < half + 37 &&
        abs(y + 3 + top - g.pressure.fuse.y) < 42) ||
      inWarning(g.pressure?.event, g.players, x + left, y + top + 3, half) ||
      (!g.finish && g.raidEvent && raidBlocks(g.raidEvent, x + left, y + top + 3, half)) ||
      g.enemy.some((b) => {
        const pad = shotPadding(b)
        return abs(x + left - b.x) < half + pad && abs(y + 3 + top - b.y) < 5 + pad
      })
    )
  }
  function blocked(x, y, half, source) {
    return x < half || x + half > 512 || y < 29 || y > 250 || occupied(x, y, half, source)
  }
  // Draw whole words after friendly tracers and drones. Try the opposite
  // side of the pickup before yielding to a pilot or a hazard.
  if (!g.finish) {
    for (const sign of prompts) {
      const { word, color } = sign
      const coil = sign.coil != null
      const half = coil ? 41 : sign.half ?? word.length * 3 + (sign.draw ? 7 : 2)
      let x = sign.x - left
      let y = R(sign.y - top)
      if (sign.raid && word === '!') {
        if (x < 0 || x >= 512) continue
        x = clamp(x, half, 512 - half)
      }
      if (coil) x = coilPosition(g, sign, x, y, blocked)
      else if (blocked(x, y, half, sign.source)) {
        if (sign.other == null) continue
        if (sign.other !== sign.x) x = sign.other - left
        y = R(sign.row - top)
        if (blocked(x, y, half, sign.source)) {
          if (sign.opposite == null || blocked(sign.opposite - left, y, half)) continue
          x = sign.opposite - left
        }
      }
      messages.push({ x, y, half, word, height: coil ? 19 : 12 })
      if (sign.draw) sign.draw(x + left, y + top)
      else caption(c, word, x + left, y + top, color)
    }
  }
  const reserved = messages.length
  const ceiling = g.pressure?.event || g.pressure?.fuse ? 46 : 36
  for (let i = g.fx.length - 1; i >= 0; i--) {
    const f = g.fx[i]
    if (f.type !== 'msg') continue
    const loss = f.col === red || /^(?:-\d+ HP|REBOOT|AFTERLIFE|ARMOR OUT)/.test(f.n)
    const money = /^[-+]\d+(?: SCRAP)?$/.test(f.n)
    // Combo and scrap already update in the instruments. An incidental
    // pickup shouldn't cover a live tell or a pilot's next move.
    if (!loss && (boss || load > 0.4) && (money || /^X\d+$/.test(f.n))) continue
    if (
      !loss &&
      (boss || load > 0.6) &&
      (messages.length >= reserved + 2 ||
        messages.some((m) => m.word === f.n) ||
        f.life < f.dur * 0.35)
    )
      continue
    const anchor = R(f.x - left)
    if (anchor < -6 || anchor > 518) continue
    const half = String(f.n).length * 3 + 2
    let x = clamp(anchor, half + 1, 511 - half)
    let y = clamp(R(f.y - top - (loss ? 20 : 0) - 19 * (1 - f.life / f.dur)), ceiling, 240)
    // The victory ticket slides left across this band. Clear the whole
    // path before it arrives, including lingering mutation effects.
    if (g.finish && (!boss || g.finale?.escaped || g.finish <= 0.48) && y >= 102 && y <= 152)
      y = 99
    // A raid can pass directly through a perk notification. Search the
    // two nearby rows before dropping it or covering the live attack.
    if (g.raidEvent && !g.finish && raidBlocks(g.raidEvent, x + left, y + top + 3, half)) {
      if (y - 24 >= ceiling && !occupied(x, y - 24, half)) y -= 24
      else if (y + 24 <= 240 && !occupied(x, y + 24, half)) y += 24
      else {
        const side = x < 256 ? 1 : -1
        x += side * (half + 22)
      }
    }
    if (occupied(x, y, half)) {
      if (!loss || y - 12 < ceiling || occupied(x, y - 12, half)) continue
      y -= 12
    }
    if (
      !loss &&
      boss &&
      g.foes.some(
        (e) => e.boss && e.hp && abs(e.x - x - left) < half + e.r && abs(e.y - y - top - 4) < e.r,
      )
    )
      continue
    messages.push({ x, y, half, word: f.n, height: 12 })
    caption(c, f.n, x + left, y + top, loss ? '#ff957b' : f.col)
  }
}

export function fx(c, f, g, load = 0, sparks = f.n) {
  const { x, y, x2, y2, col, n } = f,
    u = 1 - f.life / f.dur
  if (f.type === 'skip') {
    // Draw the bend at the actual point of contact, under the pilot.
    const reach = R(18 * (1 - u))
    l(c, x, y - 3 - reach, x, y - 3, cream, 1)
    l(c, x, y - 3, x + n * reach, y - 6, col, 2)
    for (let i = 0; i < 3; i++) {
      const dx = (i === 0 ? -12 : 9 + i * 4) * n
      const h = (i === 1 ? 17 : 9) * (2 * u - u * u)
      r(c, x + dx * u, y - h, 2, 2, i === 1 ? cream : gold)
    }
    return
  }
  if (f.type === 'piston') {
    const head = y - n * 145 * (1 - (1 - u) ** 4)
    const tail = y - n * 145 * u * u
    const span = 5 + 14 * n
    for (let j = -2; j <= 2; j++) {
      const dx = j * span / 2
      l(c, x + dx * 0.6, tail, x + dx, head + abs(j) * 4, j % 2 ? col : cream, 1)
    }
    l(c, x - span, head, x + span, head, dark, 4)
    l(c, x - span, head, x + span, head, col, 2)
    l(c, x - span * 0.75, head, x + span * 0.75, head, cream)
    return
  }
  if (f.type === 'ring') return drawRipple(c, f, R(n * (1 - (1 - u) ** 3)), u < 0.36 ? 2 : 1)
  if (f.type === 'ray') return drawRay(c, f, 1 + floor(1 - u))
  if (f.type === 'zip') {
    l(c, x, y, x2, y2, col, 1 + floor(4 * (1 - u)))
    l(c, x, y, x2, y2, cream)
  }
  if (f.type === 'warn') {
    // Keep the first dots distinct from the sunset and cave silhouettes.
    // The second gun uses a sparse gold trail through the saw's red turn.
    const rival = f.silhouette && (g.job === 'baron' || g.job === 'marshal' || g.job === 'twins')
    const cover = rival && f.battery != null
    const stride = cover ? 11 : rival ? 8 : 6
    const a = Math.max(1, floor(Math.hypot(x2 - x, y2 - y) / stride))
    c.globalAlpha = rival ? 1 : 0.55 + u * 0.45
    for (let i = 0; i < a; i++) {
      const px = x + ((x2 - x) * i) / a,
        py = y + ((y2 - y) * i) / a
      const h = rival && !cover ? 3 : 2
      if (f.patrol || f.silhouette) r(c, px - 1, py - 1, 5, h + 2, dark)
      r(c, px, py, 3, h, u > 0.74 ? cream : cover ? gold : red)
    }
    c.globalAlpha = 1
  }
  if (f.type === 'trail') {
    c.globalAlpha *= 0.62 * (1 - u)
    // Dash trails use the two seat colors. Leave mutation trails alone.
    const id = col === gold ? 1 : col === mint ? 0 : -1
    if (id >= 0) signatureWake(c, finishId(g.players[id]?.look, 'trail'), id, x, y, u, load)
    else roundSprite(c, x, y, 5, col)
    c.globalAlpha = 1
  }
  if (f.type === 'muzzle') {
    const p = g.players[f.shooter]
    if (!p) flash(c, x, y, n, u, gold)
    else if (p.hp && cos(barrelAngle(p) - n) > 0.65) {
      const front = muzzlePose(p, g.clock)
      flash(c, front.x, front.y, front.angle, u, seat(p), p, g, load)
      if (p.gun === 'twin') {
        const rear = muzzlePose(p, g.clock, true)
        flash(c, rear.x, rear.y, rear.angle, u, seat(p), p, g, load)
      }
    }
  }
  if (f.type === 'burst') {
    const count = Math.ceil(sparks * (1 - 0.35 * load))
    for (let i = 0; i < count; i++) {
      let a = i * 7.44 + x,
        b = ((i % 7) * 4 + 9) * (2 * u - u * u) * (1 - 0.27 * load)
      const dx = cos(a),
        dy = sin(a)
      let xx = x + dx * b,
        yy = y + dy * b + 14 * u * u * (1 - 0.27 * load)
      l(
        c,
        xx,
        yy,
        xx + dx * (1 - u) * 5,
        yy + dy * (1 - u) * 5,
        i % 3 ? col : i % 2 ? cream : gold,
        u < 0.35 ? 2 : 1,
      )
    }
  }
}
export function playfield(
  c, g, calm = false, pads = [], contrast = false, skyLayers, density, arrival, reduceMotion = false,
  encounter, landscape,
) {
  const t = g.clock,
    cam = R(g.cam)
  const load = density ?? visualLoad(g, cam, -R(g.lift) - fieldOffset(g), contrast)
  const fastClock = calm || reduceMotion ? t : t + (g.rare?.speedTime || 0)
  world(
    c, g.scene, cam, fastClock + (g.boardingTime || 0), calm, skyLayers, load, true,
    reduceMotion ? null : landscape,
  )
  if (g.loop) nightSky(c, g, calm)
  const shake = calm || arrival ? 0 : g.shake * (1 - load * 0.48)
  let sx = R(sin(t * 220) * shake)
  // Keep the kick of an impact without throwing a helmet or boot
  // behind the instruments when the two pilots are at opposite edges.
  const base = R(g.lift) + fieldOffset(g)
  let sy = base + R(cos(t * 86) * shake)
  for (const p of g.players) {
    if (!p.hp) continue
    const x = R(p.x) - cam,
      y = R(p.y)
    sx = clamp(sx, Math.min(0, 11 - x), Math.max(0, 501 - x))
    // Only damp the shake. Don't chase pilots falling between carriages.
    sy = clamp(sy, Math.min(base, 42 - y), Math.max(base, 246 - y))
  }
  const bossesNow = g.foes.filter((e) => e.boss)
  const boss = bossesNow.length > 0
  const pair = g.players.length > 1
  const cue = rivalCue(g)
  const e = bossesNow[0],
    h = e?.backfire
  const handoff =
    g.finale?.backfire &&
    h?.first != null &&
    !h.cancelled &&
    !h.sealed &&
    h.age < h.lead &&
    !(e.kickHeat > 0)
  const numbered =
    learning(g) ||
    (!g.loop && g.level === 1 && g.clock < 3) ||
    g.finale?.hint === 'RUN TO YOUR NUMBER' ||
    handoff ||
    /^P[12]\b/.test(cue?.action || (g.finale?.phase < 3 && e?.read?.cue) || '')
  const tags = pilotTags(g, sx - cam, sy, !numbered)
  quietSky(c, load, boss, contrast)
  c.save()
  c.translate(sx, sy)
  if (g.gaps.length) {
    c.save()
    c.beginPath()
    let left = -16
    for (const hole of g.gaps) {
      c.rect(left - cam, 244, hole.x - left, 44)
      left = hole.x + hole.w
    }
    c.rect(left - cam, 244, Math.max(0, 528 + cam - left), 44)
    c.clip()
    drawDeck(c, cam, fastClock, g.scene)
    c.restore()
    for (const q of g.gaps)
      for (const x of [q.x - 9, q.x + q.w]) {
        r(c, x - cam, 244, 9, 6, dark)
        r(c, x - cam + 1, 245, 7, 3, gold)
      }
  } else drawDeck(c, cam, fastClock, g.scene)
  for (let a of g.tiles) {
    drawPlatform(c, a.x - cam, a.y, a.w, a.style, t, g.scene)
    platformEdge(c, a.x - cam, a.y, a.w, load)
  }
  c.translate(-cam, 0)
  if (arrival) {
    const pilots = () => {
      for (const p of g.players)
        if (p.hp)
          at(c, p.x, p.y, 1, () => drawHero(c, p, t, pair, shoulderRoom(g, p, sx), null, load))
    }
    entrance(c, g, arrival, machine, pilots, sy)
    c.restore()
    return
  }
  const quiet = calm || reduceMotion
  if (boss && !quiet) drawTurns(c, g, encounter, bossesNow)
  for (let gate of g.gates) {
    if (gate.open || gate.x - cam + sx > 519 || gate.x - cam + sx < -7) continue
    const x = gate.x
    for (let h = 52; h < 231; h += 13) {
      r(c, x - 1, h, 3, 8, '#952c4d')
      r(c, x, h, 1, 6, '#ffbc67')
    }
    r(c, x - 7, 226, 15, 18, dark)
    r(c, x - 5, 229, 10, 5, red)
    r(c, x - 4, 230, 8, 1, cream)
    // At rooftop height the lock can be below the viewport. Terminate
    // the same dotted gate with a miniature lock at the deck edge.
    if (gate.target.kind === 'lock' && gate.target.y + sy > 266 && simpleRide(g)) {
      const y = 244 - sy
      r(c, x - 6, y - 9, 13, 14, dark)
      r(c, x - 3, y - 7, 7, 4, gold)
      r(c, x - 1, y - 5, 3, 2, dark)
      r(c, x - 5, y - 3, 11, 7, red)
      r(c, x - 1, y - 1, 3, 3, dark)
      for (const sign of [-1, 1]) {
        l(c, x + sign * 4, y + 7, x, y + 11, dark, 4)
        l(c, x + sign * 4, y + 7, x, y + 11, gold, 2)
      }
    }
    if (gate.target.kind === 'coil') l(c, x, 24, x, gate.target.y - 15, dark, 2)
  }
  const prompts = []
  if (!g.arena && g.done === g.total) {
    const x = g.width - 26
    for (let j = 0; j < 16; j++) r(c, x - 3, 56 + j * 12, 6, 7, mint)
    if (x - cam + sx < 512)
      prompts.push({ word: 'GO', x: Math.min(x, cam - sx + 504), y: 44, color: mint })
  }
  for (let b of g.traps) {
    if (b.x - cam + sx < -19 || b.x - cam + sx > 531) continue
    let x = b.x,
      jet = b.kind === 'spring'
    r(c, x - 17, 241, 34, 6, dark)
    for (let i = -3; i < 4; i++) r(c, x + i * 4, 242, 2, 2, jet ? mint : b.t > 2.29 ? gold : red)
    if (jet) {
      for (let i = 0; i < 3; i++) {
        let y = 234 - (i * 6 + ((t * 32) % 6))
        l(c, x - 5, y, x, y - 4, mint)
        l(c, x, y - 4, x + 5, y, mint)
      }
    } else if (b.t > 2.87)
      for (let i = 0; i < 9; i++) {
        let h = 41 + sin(t * 44 + i * 3) * 6
        r(c, x - 14 + i * 3, 244 - h, 4, h, red)
        r(c, x - 14 + i * 3, 250 - h * 0.9, 3, h * 0.9 - 6, gold)
        r(c, x - 14 + i * 3, 234, 3, 10, cream)
      }
    else if (b.t > 2.17) {
      r(c, x - 16, 238, 32, 2, red)
      prompts.push({ word: '!', x, y: 216, other: x, row: 202, color: gold })
    }
  }
  drawTrack(c, g)
  drawArea(c, g, t)
  if (g.rivalStrike) drawStrike(c, g, calm)
  // Projectile physics stop on victory. Fade the last volley and its
  // attachments together so beams don't hang across the wreck.
  const victory = boss && g.finish > 0
  const volley = victory ? clamp((g.finish - 0.8) / 0.24, 0, 1) : 1
  if (volley) {
    c.globalAlpha = volley
    cargoField(c, g)
    drawEvolutions(c, g)
    drawHeirlooms(c, g, t)
    c.globalAlpha = 1
  }
  if (g.siding && !g.guardian) drawGuardianApproach(c, g, t)
  if (!g.guardian) drawSidings(c, g)
  drawIncident(c, g, t, prompts)
  drawRareEvent(c, g, quiet)
  pathHooks.draw(c, g, load)
  for (const sys of [spoilsHooks, signalHooks, trophyHooks, weaponHooks, relicHooks, coreHooks])
    sys.draw?.(c, g, t)
  if (g.job === 'tower' && g.post) {
    const { x, y } = g.post
    r(c, x - 33, y - 20, 66, 30, '#2ae9be33')
    r(c, x - 33, y + 10, 66, 5, dark)
    for (let i = -30; i <= 30; i += 6) l(c, x + i, y + 11, x + i - 2, y + 13, mint, 2)
    for (let i of [-33, 32]) r(c, x + i, y - 22, 2, 32, mint)
    prompts.push({ word: 'HOLD', x, y: y - 35, other: x, row: y - 48, color: mint })
    r(c, x - 25, y - 24, 50, 6, dark)
    r(c, x - 24, y - 23, (48 * g.holdTime) / 2, 4, gold)
  }
  const frame = {
    prompts,
    cam,
    left: cam - sx,
    top: (g.pressure?.event || g.pressure?.fuse ? 42 : 37) - sy,
    bottom: 261 - sy,
    lift: R(g.lift),
    elevator: g.job === 'airlift',
  }
  if (frame.elevator || g.job === 'heist') {
    const mail = g.drops.find((d) => d.kind === 'mail')
    if (mail && mail.x >= frame.left && mail.x < frame.left + 512) {
      frame.mail = mail
      frame.key = g.drops.find(
        (d) => d.kind === 'key' && (frame.elevator || d.y < 74) && abs(d.x - mail.x) < 65,
      )
    }
  }
  if (g.approach) drawFinalApproach(c, g, t, calm)
  for (let b of g.drops) if (b.x > cam - 14 && b.x < cam + 530) drop(c, b, t, frame)
  // Once builds fill the screen, fade friendly trails below warnings and pilots.
  if (volley) {
    c.globalAlpha = volley
    drawShots(c, g, cam - sx, -sy, contrast, load)
    c.globalAlpha = 1
  }
  impactPass(c, g, cam - sx, -sy, boss, load, fx)
  if (boss) drawFalls(c, g, encounter, bossesNow, machine, pads, quiet)
  for (let b of g.blasts)
    if (b.p) {
      c.globalAlpha = volley
      roundSprite(c, b.x, b.y, 6, dark)
      roundSprite(c, b.x, b.y, 4, sin(t * 32) > 0 ? gold : red)
      c.globalAlpha = 1
    } else if (!victory) {
      // Draw from the damaging shell itself. Even a full particle queue
      // can't drop its warning. The moving lip touches deck at impact.
      const u = 1 - b.t / (b.duration || 0.79)
      const left = b.x - mortarRadius,
        width = mortarRadius * 2
      const top = 27 - sy,
        bottom = Math.min(244, 258 - sy)
      const y = top + R((bottom - 3 - top) * u)
      r(c, left, top, width, bottom - top, u > 0.74 ? '#dc174665' : '#bc063838')
      for (const x of [left, left + width - 2]) {
        r(c, x, top, 2, bottom - top, '#260d25b0')
        r(c, x, y, 2, bottom - y, u > 0.74 ? cream : red)
      }
      r(c, left, y - 1, width, 4, dark)
      r(c, left + 1, y, width - 2, 2, u > 0.74 ? cream : gold)
      // At the wall the safe step is inward. Cut a single chevron
      // into the falling marker, inside its visible width.
      if (b.exit) {
        const x = clamp(b.x, 13, 499)
        const cy = clamp(y, top + 6, bottom - 7)
        for (const outline of [1, 0])
          for (let i = -4; i <= 4; i++)
            r(
              c,
              x + b.exit * (2 - abs(i)) - 1 - outline,
              cy + i - outline,
              3 + 2 * outline,
              1 + 2 * outline,
              outline ? dark : cream,
            )
      }
    }
  drawSpecimen(c, g, t, prompts)
  // After a slam the bell sits in the path of its own pulse. Let the
  // moving boot cross the shell, still below both pilots and their tags.
  const pulse = g.guardian?.phrase
  const ringing = pulse?.signature === 'bells' && g.guardian.live && !pulse.returned
  if (g.guardian && !g.finish && !ringing) guardianField(c, g, t)
  drawWorldEvents(c, g)
  drawOddities(c, g)
  if (g.loop) {
    drawContraband(c, g)
    drawNightShift(c, g, prompts)
    drawNightField(c, g)
  }
  if (!g.finish) {
    if (g.loopBoss) loopField(c, g)
    if (g.conductor) conductorField(c, g)
    if (g.conductor || g.loopBoss) drawBacklash(c, g)
    if (g.show) showField(c, g)
  }
  for (let e of g.foes)
    if (beasts[e.kind] && e.hp > 0 && e.warn <= 0 && e.x > cam - 57 && e.x < cam + 571)
      drawBeastField(c, g, e, t)
  for (let e of g.foes)
    if (e.lamp && g.finale?.duel) continue
    else if (e.kind === 'boss' || (e.x > cam - 57 && e.x < cam + 571)) {
      if (!e.boss || e.hp > 0) machine(c, g, e, t, pads, prompts)
    }
  if (ringing && !g.finish) guardianField(c, g, t)
  if (!g.finish && g.show?.kind === 'twins' && g.show.trio) springboard(c, g)
  drawFinale(c, g, prompts)
  if (!g.finish && g.show?.rush && !g.show.gate) drawRush(c, g, g.show)
  if (g.finale?.duel)
    for (const e of g.foes) if (e.lamp && e.hp > 0) machine(c, g, e, t, pads, prompts)
  const owner = g.players.find((p) => p.hp > 0)
  if (owner && g.pup) at(c, owner.dogX, owner.dogY, 1, () => drawPup(c, g.pup, t, owner.face))
  for (const p of g.players) {
    if (g.spotter?.id === p.id) continue
    const band = seat(p)
    if (g.m.shield && !p.shield) {
      c.globalAlpha = 1 - 0.44 * load
      ring(c, p.x, p.y, pair ? 17 : 15, band)
      c.globalAlpha = 1
    }
    if (p.boost) {
      l(c, p.x - 16, p.y + 2, p.x - 8, p.y + 2, pair ? band : gold, 2)
      if (p.id) l(c, p.x - 16, p.y - 3, p.x - 8, p.y - 3, band, 2)
    }
    if (g.m.orbit)
      for (let i = 0; i < 2; i++) {
        let a = t * 5 + i * PI
        c.globalAlpha = 1 - 0.42 * load
        cog(c, p.x + cos(a) * 31, p.y + sin(a) * 31, band)
        c.globalAlpha = 1
      }
  }
  if (g.brake)
    for (const { x, y } of [g.brake, g.brake.twin].filter(Boolean)) drawBrakeGrip(c, x, y, t)
  for (let b of g.wrecks) {
    const paint = b.p?.id ? gold : mint
    l(
      c,
      b.x,
      b.y,
      b.x - b.vx * (0.055 - 0.025 * load),
      b.y - b.vy * (0.055 - 0.025 * load),
      paint,
      4,
    )
    ring(c, b.x, b.y, 12, cream)
    cog(c, b.x, b.y, paint, true)
  }
  // Keep both characters above orbitals, pickups and friendly fire.
  // The smaller dome goes in front so the high stacks still show.
  if (volley) {
    c.globalAlpha = volley
    drawMutants(c, g, t, load)
    drawCutter(c, g)
    c.globalAlpha = 1
  }
  // Keep the full fields and their animated edges above the volley.
  // A live blast or a crossing tether mustn't repaint a pilot's visor.
  drawRaid(c, g, prompts)
  drawPressure(c, g)
  const [a, b] = g.players
  const pilots = pair && a.hp ? [b, a] : g.players
  const close = a?.hp && b?.hp && abs(a.x - b.x) < 31 && abs(a.y - b.y) < 26
  const helmets = close ? [] : null
  for (const p of pilots) {
    if (g.spotter?.id === p.id) continue
    if (!p.hp) c.globalAlpha = 0.48
    else if (!pair && p.inv && floor(t * 18) % 2) {
      // Keep the solo pilot visible through boss scenery and overlapping
      // warnings, including the short flash after a successful kick.
      c.globalAlpha = boss ? 0.8 : 0.48
    }
    at(c, p.x, p.y, 1, () => drawHero(c, p, t, pair && p.hp > 0, shoulderRoom(g, p, sx), helmets, load))
    c.globalAlpha = 1
  }
  if (helmets) for (const paint of helmets) paint()
  feedback(c, g, tags, cam - sx, -sy, load, boss, prompts)
  if (g.spotter) {
    const s = g.spotter, mate = g.players[1 - s.id]
    // Open around the helmet when the partner reaches the call. Keep
    // the hero's heart and enemy projectiles in front of the sight.
    const room = R(clamp(16 - Math.max(abs(s.x - mate.x), abs(s.y - mate.y)), 0, 5))
    const route = s.signal && s.route
    const margin = (route ? 14 : s.flash > 0 ? 15 : 13) + room
    const x = clamp(R(s.x), cam + margin - sx, cam + 511 - margin - sx)
    const y = clamp(R(s.y), (route ? 34 : 42 + room) - sy, (route ? 251 : 244 - room) - sy)
    spotSight(c, s, x, y, room, quiet)
  }
  // Tags track the rounded camera, but cannot be buried by a burst.
  // Enemy ammunition still owns the foreground.
  c.save()
  c.translate(cam - sx, -sy)
  drawTags(c, g, tags)
  c.restore()
  drawHostiles(c, g.enemy)
  if (g.job === 'escape' && g.fire > cam - 38) {
    r(c, cam, 0, g.fire - cam, 244, '#ce3443')
    for (let j = 0; j < 42; j++) {
      let n = sin(t * 13 + j) * 10 + 13
      r(c, g.fire - 3, j * 6, 5 + n, 6, red)
      r(c, g.fire - 3, j * 6, n * 0.6, 5, gold)
    }
  }
  c.restore()
  hud(c, g, bossesNow, cue, pads, quiet)
  if (g.finish > 0) {
    if (!boss || g.finale?.escaped || g.finish <= 0.48) cleared(c, g, quiet)
  } else if (!boss && g.pressure) {
    const { fuse, event } = g.pressure
    const elapsed = fuse ? fuse.t / 1.1 : event && event.t / event.span
    if (elapsed != null) attackTimer(c, elapsed, elapsed < 0.7 ? gold : red, 9)
  }
}
const mailNear = (g) =>
  !g.profile.mail && g.drops.some((v) => v.kind === 'mail' && v.x - g.cam >= 0 && v.x - g.cam < 432)

// Each pilot panel has its own background. In battle the sky remains
// visible between them, including during a windup or a phase change.
const sun = gold
function keycap(c, key, x, dry = false) {
  r(c, x, 14, 11, 11, dry ? red : hudRule)
  text(c, key, x + 3, 16, dry ? hudInk : cream)
}

export function spotKey(c, key, x, y, color, active, ready = false) {
  const width = 5 + key.length * 6
  r(c, x, y, width, 11, active || ready ? color : hudRule)
  if (ready && !active) r(c, x + 1, y + 1, width - 2, 9, hudInk)
  text(c, key, x + 3, y + 2, active ? hudInk : color)
  return x + width + 4
}

function pilotPanel(c, p, g, pads, simple, calm) {
  const pad = pads[p.id]
  const show = g.show
  const x = p.id ? 380 : 0,
    col = p.id ? sun : mint
  r(c, x, 0, 132, 27, hudPanel)
  r(c, x, 26, 132, 1, hudRule)
  if (simple || g.finale?.hint === 'RUN TO YOUR NUMBER') pilotBadge(c, p, x + 4, 3)
  else helmet(c, p, x + 4, 3)
  if (g.spotter?.id === p.id) {
    const s = g.spotter
    const color = s.flash > 0 ? cream : seat(p)
    text(c, 'SPOTTER', x + 26, 4, color)
    const mate = g.players[1 - p.id]
    const exit = g.finale?.phase === 3
    const age = s.age || 0
    const preview = !s.signal && !calm && age < 5.6
    const route = exit || (s.signal ? s.route : preview && age % 2.8 >= 1.4)
    // Show the gesture twice, then rest. Actual shots take priority.
    const elapsed = age - (s.markAt || 0)
    let phase = 0
    if (calm) phase = route ? 0.27 : 0.51
    else if (!route && s.flash > 0) phase = 0.78
    else if (s.linked) phase = mate.fireAnim > 0 ? 0.7 - 0.34 * mate.fireAnim : 0
    else if (preview) phase = (age % 1.4) / 1.4
    else if (s.signal) phase = elapsed < 2.8 ? (elapsed % 1.4) / 1.4 : route ? 1 : 0
    spotExample(c, x + 76, 7, p, mate, route, phase)
    const aim = s.signal && !route
    const call = s.signal && route
    const label = spotKey(c, pad ? 'RT' : p.id ? 'K' : 'F', x + 26, 14, seat(p),
      exit ? s.firing : aim, preview && !route)
    if (exit) {
      text(c, '/', label, 16, hudFog)
      const end = spotKey(c, pad ? 'B' : p.id ? 'L' : 'E', label + 9, 14, seat(p), s.kicking)
      text(c, 'CALL', end, 16, call ? cream : seat(p))
    } else {
      text(c, 'AIM', label, 16, aim ? cream : seat(p))
      const end = spotKey(c, pad ? 'B' : p.id ? 'L' : 'E', x + 79, 14, seat(p), call, preview && route)
      text(c, 'CALL', end, 16, call ? cream : seat(p))
    }
    return
  }
  if (!p.hp && g.players.some((q) => q.hp > 0)) {
    text(c, 'DOWN', x + 26, 5, '#ff8676')
    r(c, x + 56, 6, 70, 5, hudRule)
    r(c, x + 56, 6, 70 * clamp(p.revive / reviveTime, 0, 1), 5, mint)
    if (g.guardian || bosses.includes(g.job)) {
      // Keep the existing corner slot. The two seat colors converge on
      // the same cross as the one at the fallen pilot's position.
      const other = g.players[1 - p.id]
      const col = rescueCross(c, g, p, x + 36, 15)
      const gap = p.revive > 0 ? 8 : 22 - floor((g.clock * 18) % 14)
      for (const d of [-1, 1]) for (let j = -3; j <= 3; j++)
        r(c, x + 39 + d * (gap + abs(j)), 19 + j, 3, 1, seat(d < 0 ? p : other))
      if (g.rescues) {
        pistol(c, x + 78, 20, other.fireHeld ? cream : hudFog)
        l(c, x + 72, 23, x + 83, 14, '#ff8676', 2)
        text(c, '-1', x + 96, 16, col)
        heart(c, x + 111, 14, col)
      }
    } else text(c, rescueCall(g), x + 5, 16, cream)
    return
  }
  const pitch = 10
  const first = x + (p.max > 10 ? 22 : 25)
  const giving = g.rescues && g.players.some((q) => !q.hp && q.revive > 0)
  const heartColor = !simple && p.hp > 2 ? seat(p) : p.hp <= 2 ? '#ff5360' : p.id ? sun : '#ff4955'
  // Put the shared trigger in its owner's corner from the outset.
  // Use the existing condensed HP readout, retaining the cracked part.
  const receiver = g.spotter && g.finale?.phase !== 3
  if (receiver) {
    const s = g.spotter
    const ready = canShareAim(g)
    const end = spotKey(c, pad ? 'LB' : p.id ? 'I' : 'R', x + 80, 1, seat(p), s.linked, ready)
    text(c, 'FIRE', end, 3, s.linked ? cream : ready ? seat(p) : hudFog)
  }
  if (p.max > 11 || receiver) {
    // Stacked delivery contracts can outgrow the original eleven slots.
    const count = p.hp + '/' + p.max
    const left = first + 16 + count.length * 6
    const width = x + (receiver ? 74 : 128) - left
    heart(c, first, 2, giving ? cream : heartColor)
    text(c, count, first + 12, 3, cream)
    r(c, left, 4, width, 5, '#604157')
    if (p.cracks)
      r(c, left + width * (1 - p.cracks / p.max), 4, (width * p.cracks) / p.max, 5, '#ac86ef')
    r(c, left, 4, (width * p.hp) / p.max, 5, heartColor)
    if (giving) r(c, left + (width * p.hp) / p.max - 2, 4, 2, 5, cream)
  } else
    for (let j = 0; j < p.max; j++) {
      const color = giving && j === p.hp - 1 ? cream : heartColor
      const hx = first + j * pitch
      heart(c, hx, 2, j < p.hp ? color : '#604157')
      if (j >= p.max - (p.cracks || 0)) {
        heart(c, hx, 2, '#a385cf')
        for (let k = 0; k < 6; k++) r(c, hx + 5 - (k >> 1) + (k === 3 ? 1 : 0), k + 3, 1, 1, hudInk)
      }
    }
  if (show?.plates) {
    for (let j = 0; j < show.plateMax; j++) {
      const u = first + j * pitch,
        on = j < show.plates[p.id]
      r(c, u, 11, 9, 2, on ? mint : hudRule)
      if (on) r(c, u, 11, 9, 1, cream)
    }
  }
  const paired = g.teamChargeAt != null && g.time - g.teamChargeAt < 0.22
  if (simple) {
    keycap(c, pad ? 'B' : p.id ? 'L' : 'E', x + 5, p.dry > 0)
    text(c, 'Kick', x + 20, 16, p.dry > 0 ? red : col)
    for (let i = 0; i < 2; i++) {
      const u = x + 20 + 13 * i
      const fill = i < p.springs ? 1 : i === p.springs ? p.chargeTime / recovery : 0
      r(c, u, 24, 11, 2, hudRule)
      if (fill) r(c, u, 24, fill * 11, 2, p.dashCD > 0 ? hudFog : col)
    }
    keycap(c, pad ? 'Y' : p.id ? 'J' : 'Q', x + 56)
    text(
      c,
      powerName(p) + (p.coreCD > 0 ? ' ' + Math.ceil(p.coreCD) + 's' : ''),
      x + 71,
      16,
      p.coreCD > 0 ? hudFog : col,
    )
    if (p.coreCD > 0) r(c, x + 71, 24, 54 * (1 - p.coreCD / p.coreMax), 1, paired ? cream : col)
    return
  }
  charges(c, p, x, pad, recovery, paired)
}

function routePanel(c, g, pads, calm) {
  const fighting = !!g.guardian || bosses.includes(g.job)
  const compact = !g.practice && !fighting
  if (!fighting) r(c, 0, 0, 512, compact ? 14 : 21, hudInk)
  const first = simpleRide(g) && g.level <= (total(g) === 10 ? 4 : 6)
  for (const p of g.players) pilotPanel(c, p, g, pads, first, calm)
  if (fighting) return
  const solo = g.players.length === 1
  const bank = solo ? 355 : 346
  c.save()
  if (compact) c.translate(0, -4)
  cog(c, bank, 10)
  text(
    c,
    !solo && g.scrap >= 10000 ? Math.min(999, Math.floor(g.scrap / 1000)) + 'K' : g.scrap,
    bank + 9,
    7,
    sun,
  )
  if (solo) {
    text(c, 'SCORE', 417, 7, hudFog)
    text(c, String(g.score).padStart(7, '0'), 502, 7, cream, 1, 'right')
  }

  const leg = g.practice
    ? 'PRACTICE'
    : g.loop
      ? (g.loop < 10 ? 'L' + g.loop + ' ' : (g.loop > 99 ? '++' : g.loop) + '/') +
        String(g.level).padStart(2, '0')
      : String(g.level).padStart(2, '0') + '/' + total(g)
  const scene = scenes[g.scene]
  if (!g.practice) {
    pursuitMeter(c, g)
    text(c, leg, 225, 7, hudFog)
    text(c, scene, bank - 10, 7, cream, 1, 'right')
    c.restore()
    return
  }
  c.restore()
  const mid = 256 + 3 * (leg.length - scene.length)
  text(c, leg, mid - 9, 7, hudFog, 1, 'right')
  for (let j = 0; j < 7; j++) {
    const dx = mid - Math.floor(j / 3)
    r(c, dx - 1, 7 + j, 2, 1, sun)
    r(c, dx + 2, 7 + j, 1, 1, sun)
  }
  text(c, scene, mid + 9, 7, cream)
}

export function jobPanel(c, g, help) {
  const msg =
    g.done === g.total && !g.arena
      ? 'REACH THE FRONT >'
      : (g.siding?.name || jobs[g.job][0]) + (g.total ? '  ' + g.done + '/' + g.total : '')
  text(c, msg, 8, g.arena ? 269 : 264, sun)
  if (!g.arena) {
    const progress = clamp(Math.max(...g.players.map((p) => p.x)) / g.width, 0, 1)
    r(c, 8, 277, 116, 3, hudRule)
    r(c, 8, 277, 116 * progress, 3, mint)
    lockerMark(c, g)
  }

  r(c, 132, 263, 1, 19, hudRule)
  r(c, 379, 263, 1, 19, hudRule)
  if (!lockerStrip(c, g)) {
    // A pickup can replace the shared toast on the very next tick. Keep
    // the dodge visible, then the live night event for its opening window.
    const raid = !g.finish && g.raidEvent
    const shift = !g.finish && g.shift
    const event = shift?.t > 0 && shift.t < 2.35 && nightEvents[shift.id]
    const toast = g.toastT > 0 && g.toast !== nightEvents[g.lastShift] && g.toast
    const notice = raid ? raid.hint || raids[raid.kind][1] : event || toast
    const color = raid ? sun : notice ? mint : cream
    text(c, notice || help, 256, g.contract ? 263 : 269, color, 1, 'center')
    if (g.contract) {
      const bonus = 'BONUS   ' + contracts[g.contract][0]
      text(c, bonus, 256, 275, success(g) ? mint : hudFog, 1, 'center')
    }
  }

  if (g.chain > 1) {
    text(c, 'X' + g.chain, 502, 263, g.chain >= 5 ? mint : cream, 2, 'right', 1)
    r(c, 453, 280, 49, 2, hudRule)
    r(c, 453, 280, (49 * g.chainT) / 2.3, 2, mint)
  } else {
    const condition = weather[g.mod]
    if (condition) text(c, condition, 502, 269, cream, 1, 'right')
    else if (g.players.length === 1) text(c, guns[g.players[0].gun][0], 502, 269, cream, 1, 'right')
    else {
      for (const p of g.players) {
        const y = p.id ? 275 : 263
        text(c, 'P' + (p.id + 1), 422, y, p.id ? sun : mint)
        text(c, guns[p.gun][0], 502, y, cream, 1, 'right')
      }
    }
  }
}

// Secret bosses share the timing strip above the health meter.
function guardianBar(c, g, e) {
  const h = g.guardian
  bossMeter(c, h.name, [{ ...e, stored: h.banked }], { cuts: h.cuts })
  const clear = g.finish || h.defeated || e.hp <= 0
  const armed = !clear && e.mode === 'wind'
  const live = !clear && h.live
  const counter = armed && h.counter && !h.cut
  const col =
    counter || h.phrase?.returned ? mint : h.encore || h.phrase?.heavy || live ? '#ff8966' : sun
  if (armed || live) {
    attackTimer(c, armed ? h.wind : 1 - h.progress, col)
    if (armed && !h.braced && !h.phrase) r(c, fuseX(0.49) - 1, 259, 2, 4, mint)
    const rest = h.phrase?.rest
    if (rest && !h.phrase.signature) {
      const u = fuseX(1 - rest / h.duration)
      r(c, u - 2, 259, 2, 4, cream)
      r(c, u + 2, 259, 2, 4, cream)
    }
  }
  // The field owns the warning. Keep only progress, the cost of a
  // heavy beat and confirmation of an actual return in the footer.
  if (h.phrase && !clear) {
    const { number, total, heavy, returned, signature } = h.phrase
    if (total > 1) text(c, 'Beat ' + number + '/' + total, 9, 275, hudFog)
    if (returned) text(c, signature === 'mint' ? 'Gold stolen' : 'Counter', 256, 275, mint, 1, 'center')
    else if (heavy) text(c, '2 HP', 503, 275, '#ff996f', 1, 'right')
    return
  }
  text(c, e.phase ? 'Phase 2' : 'Phase 1', 9, 275, hudFog)
  if (clear || h.cut) text(c, clear ? 'Clear' : 'Counter!', 256, 275, mint, 1, 'center')
  else if (h.encore && !h.assist) text(c, '2 HP', 256, 275, '#ff996f', 1, 'center')
  else if (h.braced) text(c, 'Braced', 256, 275, sun, 1, 'center')
  const waiting = Math.min(e.hp, h.banked)
  if (!clear && waiting > 0) text(c, 'Banked ' + Math.ceil(waiting), 503, 275, sun, 1, 'right')
}

function rideProgress(c, g) {
  text(c, 'Leg ' + g.level + '/' + total(g), 8, g.arena ? 271 : 265, hudFog)
  if (!g.arena) {
    const progress = clamp(Math.max(...g.players.map((p) => p.x)) / g.width, 0, 1)
    r(c, 8, 277, 116, 3, hudRule)
    r(c, 8, 277, 116 * progress, 3, mint)
    lockerMark(c, g)
  }
  c.save()
  c.translate(278, 263)
  pursuitMeter(c, g)
  c.restore()
}

// The two ticket badges snap together in the existing controls strip.
// A live kick window, flight instruction or warning always has priority.
function pairReceipt(c, g, calm) {
  const { owned, id, payoff } = g.fittedPair
  const t = calm ? 0 : g.clock
  const x = 256 - Math.round((payoff.length * 6 + 58) / 2)
  const offset = calm ? 0 : R(8 * Math.max(0, 1 - t / 0.26) ** 2)
  for (const [name, dx] of [
    [owned, -16 - offset],
    [id, 16 + offset],
  ]) {
    at(c, x + 24 + dx, 275, 0.6, () => badge(c, name, 0, 0, t))
  }
  text(c, '+', x + 22, 271, mint)
  if (!calm && t >= 0.26 && t < 0.44) {
    for (const dir of [-1, 1]) r(c, x + 24, 274 + dir * R(6 + (t - 0.26) * 14), 1, 2, cream)
  }
  text(c, payoff, x + 58, 271, cream)
}

// The route meters leave the center of this strip free. Reuse it for
// the movement needed by this job, even if a crew got here on foot.
function flightKeys(c, g, pilots, pads, calm) {
  const both = pilots.length > 1
  const groups = pilots.map((p) => {
    const keys = controls(g, p, pads[p.id], 'lift')
    const width = keys.reduce(
      (sum, [key, msg]) => sum + key.length * 6 + 9 + (both ? 0 : 5 + msg.length * 6),
      (keys.length - 1) * 15,
    )
    return { p, keys, width }
  })
  let x = 267 - R((groups.reduce((n, a) => n + a.width, 0) + 40 + (both ? 16 : 0)) / 2)
  moveSign(c, 'lift', x, both ? cream : seat(pilots[0]), g.clock, calm)
  x += 40
  for (const { p, keys } of groups) {
    const col = seat(p)
    if (both && p.id) {
      r(c, x + 7, 266, 1, 17, hudRule)
      x += 16
    }
    for (const [i, [key, msg]] of keys.entries()) {
      if (i) {
        text(c, '>', x + 5, 271, col)
        x += 15
      }
      x += controlCap(c, key, x, 268, col, true)
      if (!both) {
        text(c, msg, x + 5, 271, cream)
        x += 5 + msg.length * 6
      }
    }
  }
}

function firstRideHud(c, g, pads, goal, calm) {
  // Leave the warning lane at y=13 and the whole playfield below it clear.
  r(c, 0, 0, 512, 14, hudInk)
  for (const p of g.players) pilotPanel(c, p, g, pads, true, calm)
  const count = g.total && (g.arena || g.done < g.total) ? g.done + '/' + g.total : ''
  text(c, goal, 256 - (count ? count.length * 3 + 6 : 0), 3, cream, 1, 'center')
  if (count) text(c, count, 262 + (goal.length - count.length) * 3, 3, sun)
  const duo = g.players.length > 1
  const early = learning(g) || pairedOpening(g)
  if (early && !duo) {
    const danger = pace(g)
    if (danger) text(c, 'Danger ' + danger, 387, 3, sun)
    text(c, 'Leg ' + g.level + '/' + total(g), 504, 3, hudFog, 1, 'right')
  }
  readout(c, g, false)
  r(c, 0, 261, 512, 27, hudInk)
  r(c, 0, 261, 512, 1, hudRule)
  if (g.finish > 0) return
  if (!early) rideProgress(c, g)
  if (lockerStrip(c, g)) return
  const raid = g.raidEvent
  if (raid) return text(c, raid.hint || raids[raid.kind][1], 256, 271, sun, 1, 'center')
  const price = tradeNotice(g)
  if (price) return text(c, price, 256, 271, mint, 1, 'center')
  const stuck = g.players.filter((p) => p.hp && p.coast?.stalled)
  // During split controls, technique() puts a stall cue in that pilot's
  // own half. Leave the other pilot's fire or jump keys in place.
  if (stuck.length && !(early && duo)) {
    let x = 256 - (stuck.length === 2 ? 100 : 50)
    for (const p of stuck) {
      const [[key, msg]] = controls(g, p, pads[p.id], 'coast')
      x += controlCap(c, key, x, 268, seat(p), true) + 5
      text(c, msg, x, 271, cream)
      x += 84
    }
    return
  }
  if (!early && g.lift < 48) {
    const flyers = g.players.filter((p) => p.hp && needsLift(g, p))
    if (flyers.length) return flightKeys(c, g, flyers, pads, calm)
  }
  const urgent =
    early &&
    g.players.some(
      (p) =>
        !p.hp ||
        p.coast?.stalled ||
        needsLift(g, p) ||
        g.job === 'vault' ||
        (g.level === 1 && (!p.shots || !p.kicks || !p.recoilLift)),
    )
  if (g.toastT > 0 && !urgent) return text(c, g.toast, 256, 271, mint, 1, 'center')
  if (
    g.fittedPair?.leg === g.level &&
    g.clock < 2 &&
    g.lift < 40 &&
    g.job !== 'vault' &&
    g.players.every((p) => p.hp && p.recoilLift && p.kicks) &&
    (early || g.fittedPair.payoff.length <= 30)
  )
    return pairReceipt(c, g, calm)
  if (!early) {
    const cue =
      g.lift > 48
        ? 'Release fire + tap down to dive'
        : mailNear(g)
          ? 'Jump + fire down for air mail'
          : !g.arena && g.scene >= 8
            ? tips[g.scene]
            : weather[g.mod] || scenes[g.scene]
    return text(c, cue, 256, 271, cream, 1, 'center')
  }
  if (duo) r(c, 255, 266, 1, 17, hudRule)
  for (const p of g.players) {
    const mid = duo ? (p.id ? 384 : 128) : 256
    const col = p.id ? sun : mint
    if (!p.hp) {
      text(c, rescueCall(g), mid, 271, col, 1, 'center')
      continue
    }
    const mark =
      (!p.kicks || g.job === 'vault') &&
      p.target &&
      g.foes.find((e) => e.uid === p.target && validMark(g, e))
    const action = technique(g, p, mark)
    const keys = controls(g, p, pads[p.id], action)
    const demo = action === 'lift' ? 42 : action === 'kick' ? 56 : 0
    const gap = action === 'lift' ? 19 : duo ? 10 : 22
    const width = keys.reduce(
      (w, [key, msg]) => w + 14 + 6 * (key.length + msg.length) + gap,
      demo - gap,
    )
    let x = mid - Math.round(width / 2)
    if (demo) {
      moveSign(c, action, x, col, g.clock, calm)
      x += demo
    }
    for (const [i, [key, msg]] of keys.entries()) {
      if (action === 'lift' && i) text(c, '>', x - 13, 271, col)
      const first = keys.length === 2 && i === 0
      const phase = g.clock % 1.5
      const showStep =
        action === 'lift' && !calm && (first ? phase < 0.405 : phase >= 0.405 && phase < 1.065)
      x += controlCap(c, key, x, 268, showStep ? cream : col, true) + 5
      text(c, msg, x, 271, cream)
      x += msg.length * 6 + gap
    }
  }
}

function hud(c, g, bossesNow, order, pads, calm) {
  // Replace the same opening hint window on an experienced save. Keep
  // both seats visible if one pilot is still finding their fire button.
  const opening = pairedOpening(g) && (g.clock < 16 || g.players.some(p => p.hp && !p.shots))
  if (!bossesNow.length && !g.siding && (simpleRide(g) || opening)) {
    const goal = objective(g)
    if (goal) return firstRideHud(c, g, pads, goal, calm)
  }
  routePanel(c, g, pads, calm)
  r(c, 0, 261, 512, 27, hudInk)
  if (g.finish && bossesNow.length && !g.finale?.escaped) {
    bossMeter(c, g.guardian?.name || jobs[g.job][0], bossesNow)
    return
  }
  if ((g.loopBoss || g.conductor) && bossesNow.length) {
    c.save()
    c.translate(0, 6)
    bossMeter(c, jobs[g.job][0], bossesNow, { cuts: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] })
    c.restore()
    return
  }
  if (g.guardian && bossesNow.length) return guardianBar(c, g, bossesNow[0])
  if (g.finale && bossesNow.length) {
    drawFinalBar(c, g, bossesNow[0])
    return
  }
  if (bossesNow.length) {
    bossMeter(c, jobs[g.job][0], bossesNow)
    if (order) return showBar(c, g, order)
  }
  let help = g.job === 'heist' ? 'JUMP + FIRE DOWN FOR HEIGHT' : sidingHint(g) || jobs[g.job][1]
  if (!g.loop && g.level === 1 && g.clock < 16) {
    help =
      !g.kills && !g.players[0].shots
        ? pads[0]
          ? 'STICK MOVE   A JUMP   RT FIRE'
          : 'A/D MOVE   W JUMP   HOLD F TO FIRE'
        : !g.kicks
          ? g.clock < 6
            ? 'WEAKEN A FOE THEN ' + (pads[0] ? 'B' : 'E') + ' TO KICK'
            : (pads[0] ? 'Y' : 'Q') + '   ' + cores[g.players[0].core][0]
          : g.clock < 9
            ? pads[0]
              ? 'JUMP + FIRE DOWN FOR HEIGHT'
              : 'JUMP + S + F TO RIDE RECOIL'
            : sidingHint(g) || jobs[g.job][1]
  }
  if (g.lift > 48) help = 'RELEASE FIRE + TAP DOWN TO DIVE'
  else if (!g.arena && g.scene >= 8 && g.clock > 3.7 && g.clock < 6.5) help = tips[g.scene]
  else if (mailNear(g)) help = 'JUMP + FIRE DOWN FOR AIR MAIL'
  if (!bossesNow.length) {
    c.save()
    c.translate(0, 2)
    jobPanel(c, g, help)
    c.restore()
  }
  if (bossesNow.length && !g.brake && !g.raidEvent && g.toastT > 0 && !g.scout?.alert &&
      !g.toast.endsWith(' unlocked'))
    text(c, g.toast, 256, 275, mint, 1, 'center')
  readout(c, g, bossesNow.length > 0)
}
