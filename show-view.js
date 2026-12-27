import { rect, line, disk, text, dark, mint, cream, gold, red, R } from './ink.js'
import { drawTools } from './show-art.js'
import { drawAct, actCue } from './rival-act.js'
import {
  inBand,
  chimeWindow,
  sharing,
  barrel,
  inColumn,
  inPress,
  wideCover,
  hasShield,
  deckOnly,
  piercing,
  wire,
} from './showdown.js'
import { attackTimer, fuseX, fuseRight, fog, ink, rule } from './combat-ui.js'
import { guardable, inPath, waveSpeed } from './rush.js'
const { max, min } = Math
function coming(s) {
  return (s.rush?.waves || []).filter((w) => !w.cancelled && s.age <= w.start + w.span)
}

function marks(c, s, axis, bands, simple = false) {
  const vertical = axis === 'x'
  const edge = s.live ? cream : s.chimed ? red : gold
  for (const { lo, hi } of bands) {
    const side = hi - lo
    const paint = (x, y, w, h, color) =>
      vertical ? rect(c, x, y, w, h, color) : rect(c, y, x, h, w, color)
    const start = vertical ? 36 : 0,
      end = vertical ? 244 : 512
    const live = s.slide && vertical ? '#f02c4d75' : '#f02c4da8'
    paint(lo, start, side, end - start, s.live ? live : s.chimed ? '#d20d3f73' : '#b2063e50')
    for (const sign of [-1, 1]) {
      const x = sign === 1 ? lo : hi - 3
      paint(x, start, 3, end - start, dark)
      const offset = R(s.age * 48) % 12
      for (let y = start + offset; y < end; y += 12) paint(x + 1, y, 1, min(7, end - y), edge)
      if (side >= 30 && !simple) {
        const n = vertical ? 42 : 56
        for (let y = start; y < end - 7; y += n)
          for (let k = 0; k < 7; k++) paint(x + sign * (3 + k), y + k, 1, 3, '#ff6a538c')
      }
    }
  }
}
function bracket(c, x, y, dx, dy) {
  rect(c, x - (dx < 0 ? 8 : 0) - 1, y - 1, 10, 4, dark)
  rect(c, x - 1, y - (dy < 0 ? 8 : 0) - 1, 4, 10, dark)
  rect(c, x - (dx < 0 ? 8 : 0), y, 8, 2, mint)
  rect(c, x, y - (dy < 0 ? 8 : 0), 2, 8, mint)
}
// An inset firing pin in each opening. It rises before the bell, snaps
// down on the chime, then latches when a trigger edge registers.
function firingPin(c, x, y, s, set, held, calm) {
  const left = s.lead - chimeWindow(s) - s.age
  const pin = calm || set || held ? 0 : left > 0 ? min(4, R(s.age * 11)) : 0
  const col = set ? cream : s.chimed && !held ? mint : gold
  rect(c, x - 15, y + 4, 30, 4, dark)
  rect(c, x - 13, y + 5, R(26 * min(1, s.age / s.lead)), 2, col)
  const edge = x + 13 - R(26 * chimeWindow(s) / s.lead)
  rect(c, edge, y + 4, x + 13 - edge, 1, mint)
  rect(c, x - 9, y - 5 - pin, 17, 10, dark)
  rect(c, x - 7, y - 3 - pin, 12, 4, col)
  rect(c, x - 6, y + 1 - pin, 4, 3, col)
  rect(c, x - 5, y - 2 - pin, 7, 1, dark)
  if (held && left < 0.43) {
    // A held trigger stays amber and compressed. Lifting it readies
    // the muzzle, even when the equipped weapon is still reloading.
    const tip = y - (calm ? 9 : 8 + R(1.5 * Math.cos(left * 18)))
    for (const d of [-1, 1]) line(c, x - 1, tip, x - 1 + 3 * d, tip + 3, cream, 2)
  } else if (s.chimed) {
    line(c, x + 7, y - 1, x + 12, y - 1, cream)
    for (const d of [-1, 1]) line(c, x + 7, y - 1, x + 10, y - 1 + 3 * d, col)
  }
}

export function drawStrike(c, g, calm) {
  const s = g.rivalStrike
  if (!s?.started || g.finish || g.cam >= 512) return
  const vertical = s.axis === 'x'
  const field = calm ? { ...s, age: s.live ? s.lead + s.duration / 2 : 0 } : s
  c.save()
  c.globalAlpha = s.live ? 0.95 : s.chimed ? 0.8 : 0.68
  marks(c, field, s.axis, s.bands, true)
  c.globalAlpha = 1
  for (let i = 0; i < s.holes.length; i++) {
    const [lo, hi] = s.holes[i]
    const pin = s.pins[i]
    const left = vertical ? lo : 0, right = vertical ? hi : 512
    const top = vertical ? 37 : lo, bottom = vertical ? 244 : hi
    const visibleLeft = max(left, R(g.cam))
    if (right <= visibleLeft) continue
    let set = false, held = false
    for (const p of g.players) {
      if (!p.hp || p.x >= 512 || p[s.axis] < lo || p[s.axis] > hi) continue
      if (s.flags & (1 << p.id)) set = true
      else if (p.fireHeld) held = true
    }
    for (const dx of [-1, 1]) for (const dy of [-1, 1])
      bracket(c, dx > 0 ? left + 3 : right - 5, dy > 0 ? top + 3 : bottom - 5, dx, dy)
    if (right - visibleLeft < 34) continue
    const pinX = max(visibleLeft + 17, pin.x)
    const x = vertical ? R((visibleLeft + right) / 2) : pinX
    const y = vertical ? bottom - 7 : bottom - 10
    for (const sign of [-1, 1]) {
      const base = vertical ? y - 6 : y + 6
      line(c, x + sign * 6 - 1, base - 1, x - 1, y - 1, dark, 4)
      line(c, x + sign * 6, base, x, y, mint, 2)
    }
    firingPin(c, pinX, pin.y, s, set && !held, held, calm)
  }
  drawTools(c, g, field)
  c.restore()
}

// A mechanical countdown in the same columns that will strike. The
// striped edges meet on the impact frame and retract before the guns.
function jaws(c, s) {
  const left = s.press.at - s.age
  if (left < -0.16) return
  const closing = left < 0 ? 1 + left / 0.16 : max(0, 1 - left / 0.88)
  const reach = R(7 + 96 * closing * closing)
  // Painted teeth terminate at the actual collision height. Retract them
  // immediately after contact so the flash can mark a different row.
  if (s.press.cut && !s.press.done) {
    const y = s.press.cut
    const h = R(5 + 12 * closing)
    for (const [l, r] of s.holes) {
      rect(c, l, y - 5, r - l, 5, dark)
      rect(c, l, y - 4, r - l, 2, closing > 0.64 ? cream : red)
      for (let x = l + 8; x < r - 6; x += 18) {
        rect(c, x - 4, y - h - 6, 9, h, dark)
        rect(c, x - 3, y - h - 5, 7, h, '#a24655')
        for (let j = 0; j < 4; j++) rect(c, x + j - 3, y - h - 2 + j, 7 - j * 2, 1, gold)
      }
    }
  }
  for (const { lo, hi } of s.bands) {
    const w = hi - lo
    if (w < 3) continue
    rect(c, lo, 37, w, 207, left <= 0 ? '#ffb05f94' : closing > 0.5 ? '#e02b4280' : '#af18434a')
    for (const sign of [1, -1]) {
      const from = sign > 0 ? 37 : 243
      const edge = from + sign * reach
      const x = lo + 1
      rect(c, x, min(from, edge), w - 2, reach, '#240e27a0')
      for (const a of [lo + 3, hi - 6]) {
        rect(c, a, min(from, edge), 3, reach, dark)
        rect(c, a + 1, min(from, edge), 1, reach, '#af6672')
      }
      rect(c, x, edge - 4, w - 2, 9, dark)
      rect(c, x + 1, edge - 3, w - 4, 6, left <= 0 ? cream : gold)
      for (let u = x + 2; u < hi - 8; u += 10) {
        for (let j = 0; j < 6; j++) rect(c, u + j, edge - 3 + j, 3, 1, dark)
      }
      rect(c, x, edge + sign * 4, w - 2, 1, closing > 0.6 ? cream : red)
      for (let u = x + 7; u < hi - 6; u += 13)
        for (let j = 0; j < 4; j++)
          rect(c, u + j, edge + sign * (5 + j), 7 - 2 * j, 1, j === 3 ? cream : red)
    }
  }
}
// Preserve the wave controls until its trailing edge has cleared.
const pressing = (s) =>
  s.press &&
  !s.press.done &&
  (!s.rush || s.rush.waves[0].cancelled || s.age >= s.rush.waves[0].start + s.rush.waves[0].span)
// The pennants point into cover. Crossing the wire never causes damage.
const warmup = (s) => s.team && !s.intro && !s.hot && !s.chimed
const orange = '#ff9246'
function cable(c, s) {
  const y = wire(s)
  for (const [a, b] of s.axis === 'x' && !warmup(s) ? s.holes : [[0, 512]]) {
    rect(c, a, y - 1, b - a, 4, '#17132cb8')
    for (let x = a + 1; x < b - 1; x += 7) rect(c, x, y, min(5, b - x), 2, mint)
    for (let x = a + 11; x < b - 5; x += 46) {
      rect(c, x - 1, y + 1, 9, 3, dark)
      for (let i = 0; i < 4; i++) {
        rect(c, x + i - 1, y + i + 2, 9 - 2 * i, 3, dark)
        rect(c, x + i, y + i + 1, 7 - 2 * i, 1, mint)
      }
    }
  }
}
export function showField(c, g) {
  if (g.show.act) return drawAct(c, g)
  const s = g.show.gate || g.show
  if (s === g.show.gate && s.age >= s.lead + s.duration) return
  const pending = s.press && !s.press.done
  const rows = pending ? (s.press.cut ? [{ lo: 36, hi: s.press.cut }] : null) : s.cross?.bands
  const busy = coming(s).length || (s.guns?.length && s.lead - s.age > 0.72)
  if (busy && !pressing(s)) c.globalAlpha = 0.48
  marks(c, s, s.axis, s.bands)
  if (rows) marks(c, s, 'y', rows, !!g.show.gate)
  for (const [l, h] of s.holes) {
    const top = rows?.[0].lo <= 36 ? rows[0].hi : 37
    const end = rows?.[0].hi === 244 ? rows[0].lo : 244
    const [x, y, w, t] =
      s.axis === 'x' ? [l, top, h - l, end - top] : [0, max(l, 36), 512, h - max(l, 36)]
    rect(c, x, y, w, t, s.live ? '#19faba3b' : '#0bfaac18')
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        bracket(c, dx > 0 ? x + 3 : x + w - 5, dy > 0 ? y + 3 : y + t - 5, dx, dy)
      }
    if (s.slide) {
      const dir = Math.sign(s.slide.to - s.slide.from)
      for (const y of [top + 10, end - 11])
        for (const dx of [-4, 4]) {
          const x = (l + h) / 2 + dx
          for (const side of [-1, 1]) {
            line(c, x - 2 * dir - 1, y + side * 4 - 1, x + 2 * dir - 1, y - 1, dark, 4)
            line(c, x - 2 * dir, y + side * 4, x + 2 * dir, y, mint, 2)
          }
        }
    } else if (s.axis === 'x') {
      for (const dir of [-1, 1]) {
        const x = (l + h) / 2
        const y = dir < 0 ? top + 7 : end - 9
        for (let side of [-1, 1]) {
          line(c, x + side * 5 - 1, y - 1, x - 1, y - dir * 4 - 1, dark, 4)
          line(c, x + side * 5, y, x, y - dir * 4, mint, 2)
        }
      }
    }
  }
  drawTools(c, g, s)
  c.globalAlpha = 1
  if (s.press) jaws(c, s)
  if (warmup(s) || (s.hot && g.players.some((p) => p.hp && hasShield(s, p)))) cable(c, s)
  if (s.volley < s.rounds && !(pending && (s.easyTier || s.normal)))
    for (const gun of s.guns) {
      const { x, y, dx, dy } = barrel(gun)
      const vert = gun.axis === 'x'
      const second = s.rearmed
      const hue = piercing(s) ? orange : second && !s.team ? '#ff9951' : gold
      const left = s.fireAt + s.volley * s.cadence - s.age
      for (let j = 0; j < (vert ? 190 : 486); j += 12) {
        const u = x + dx * j,
          v = y + dy * j
        rect(c, u - 2, v - 2, vert ? 5 : 7, vert ? 7 : 5, dark)
        rect(c, u - 1, v - 1, vert ? 3 : 5, vert ? 5 : 3, left < 0.23 ? cream : hue)
      }
      disk(c, x, y, 8, dark)
      disk(c, x, y, 6, hue)
      disk(c, x, y, 4, red)
      for (const d of [-1, 1]) {
        const a = x + dx * 9 + (vert ? d * 4 : 0),
          b = y + dy * 9 + (vert ? 0 : d * 4)
        line(c, a - 1, b - 1, x + dx * 14 - 1, y + dy * 14 - 1, dark, 4)
        line(c, a, b, x + dx * 14, y + dy * 14, piercing(s) ? orange : gold, 2)
        if (piercing(s)) {
          line(c, a + dx * 8 - 1, b + dy * 8 - 1, x + dx * 22 - 1, y + dy * 22 - 1, dark, 4)
          line(c, a + dx * 8, b + dy * 8, x + dx * 22, y + dy * 22, orange, 2)
        }
      }
    }
}
function towardGap(s, p) {
  const distance = ([l, r]) => Math.abs(p.x - (l + r) / 2)
  const gap = s.holes.reduce((a, b) => (distance(a) <= distance(b) ? a : b))
  return p.x < gap[0] ? 'GO RIGHT' : 'GO LEFT'
}

// A jump or the countershot can carry the pilot through the far side
// of an opening. Cue a correction while there's still room to brake.
function airBrake(s, p) {
  if (p.ground || Math.abs(p.vx) <= 45 || s.axis !== 'x') return ''
  const gap = s.holes.find(([a, b]) => p.x >= a && p.x <= b)
  const next = p.x + p.vx * 0.3
  if (!gap || (next >= gap[0] + 8 && next <= gap[1] - 8)) return ''
  return p.vx > 0 ? 'GO LEFT' : 'GO RIGHT'
}

// One short call per pilot. Show the required movement first, then the
// trigger edge. The pilot's current position is the only movement input.
export function chimeCall(s, p) {
  const bit = 1 << p.id
  if (!p.hp) return 'DOWN'
  if (s.hit & bit) return 'MISSED'
  if (inColumn(s, p)) return towardGap(s, p)
  if (inBand(s, p)) {
    const row = s.axis === 'y' ? s : s.cross
    return row.bands[0].lo === 30 ? 'DROP' : 'JUMP'
  }
  if (s.flags & bit) return 'SET'
  if (p.fireHeld) return 'RELEASE'
  return s.chimed ? 'TAP FIRE' : 'READY'
}

// One arena instruction. A pilot can already be clear of the wave that
// their partner still needs to jump. Only that pilot gets a local arrow.
function waveAction(w) {
  return (w.low ? 'JUMP' : 'DROP') + (w.parry ? ' OR KICK' : '')
}
// On the first Easy rival, a gun is still the immediate threat after it
// fires. Use the visible barrel and travelling round, not the next stripe.
function sideGun(s, p, shots) {
  let nearest = Infinity, action = ''
  function check(x, y, vx, vy, delay) {
    const vertical = !vx
    const gap = vertical ? p.x - x : p.y - y
    const eta = delay + (vertical ? (p.y - y) / vy : (p.x - x) / vx)
    if (eta < 0 || eta >= nearest || Math.abs(gap) > 24) return
    nearest = eta
    action = vertical ? (p.x > 467 || (p.x > 45 && gap < 0) ? 'GO LEFT' : 'GO RIGHT')
      : y >= 160 || p.y < y ? 'JUMP' : 'DROP'
  }
  if (s.volley < s.rounds) for (const gun of s.guns) {
    const { x, y, dx, dy } = barrel(gun)
    check(x, y, dx * 488, dy * 325, s.fireAt + s.volley * s.cadence - s.age)
  }
  for (const b of shots) check(b.x, b.y, b.vx, b.vy, 0)
  if (nearest === Infinity) return ''
  return nearest > (action === 'JUMP' ? 0.64 : 0.92) ? 'WAIT' : action
}

function firstExchange(s, cue, living, shots, missed) {
  const remaining = s.lead - s.age
  const calls = cue.calls = []
  let pending = false
  for (const p of living) {
    calls[p.id] = sideGun(s, p, shots)
    if (calls[p.id]) pending = true
  }
  if (pending || (s.guns.length && s.volley < s.rounds)) {
    cue.action = 'DODGE'
    cue.calling = false
    return cue
  }
  // A jump made at the first sight of a red floor lands before impact.
  // Give lateral moves and trigger release their longer lead-in instead.
  cue.calling = true
  for (const p of living) {
    let call = chimeCall(s, p)
    if (call === 'JUMP' && remaining > (s.soloOpener ? 0.65 : 0.73))
      call = p.fireHeld ? 'RELEASE' : 'READY'
    if (s.soloOpener) {
      // A rising pilot can tap near the apex to keep recoil from
      // driving them into the floor. Earlier taps still register.
      if (call === 'TAP FIRE' && !p.ground && p.vy < 0 && remaining > 0.27) call = 'READY'
      if (call === 'SET') call = airBrake(s, p) || call
    }
    if (missed && !inBand(s, p) && call !== 'MISSED') call = 'CLEAR'
    if (cue.split && (call === 'READY' || call === 'SET')) call = 'SPLIT'
    calls[p.id] = call === 'READY' ? 'WAIT' : call
  }
  const moving = living.find(p => ['GO LEFT', 'GO RIGHT', 'JUMP', 'DROP'].includes(calls[p.id]))
  if (moving) {
    const move = calls[moving.id]
    cue.action = move === 'JUMP' ? 'JUMP OVER RED' : move === 'DROP' ? 'DROP BELOW RED' : 'FIND A GAP'
  } else if (missed) {
    cue.action = s.live ? 'COUNTER MISSED' : calls.includes('WAIT') ? 'WAIT' : 'HOLD THE GAP'
  } else if (cue.split) {
    cue.action = 'SPLIT GAPS'
  } else if (calls.includes('RELEASE')) {
    cue.action = 'RELEASE FIRE'
  } else if (calls.includes('TAP FIRE')) {
    cue.action = 'TAP FIRE'
    cue.tone = mint
  } else if (!s.chimed) cue.action = 'WAIT'
  else cue.action = 'HOLD THE GAP'
  return cue
}
export function rivalCue(g) {
  const s = g.show
  if (!s) return
  if (s.act) return actCue(g)
  if (s.gate) {
    const k = s.gate, p = g.players[0]
    const left = k.lead - k.age
    const active = left > -k.duration
    // Keep feedback at the pilot. Inside a column opening, the floor
    // can still be red. Reserve the check mark for a truly safe spot.
    const hold = !active ? '' : inBand(k, p) ? 'WAIT' : 'CLEAR'
    if (k.slide && active) {
      const [l, h] = k.holes[0]
      const dir = Math.sign(k.slide.to - k.slide.from)
      // Aim a step ahead. Air steering takes longer to brake.
      const ahead = (p.x - (l + h) / 2 + (p.ground ? 0.04 : 0.15) * p.vx) * dir
      const jump = k.cross && p.ground && left > 0 && left <= (p.stand ? 0.9 : 0.55)
      // When the opening is coming towards a waiting pilot, let it
      // catch up. Don't send them backwards against its chevrons.
      const catchUp = max(0, left) * 80
      const move = ahead < 5 ? dir : ahead > 23 + catchUp ? -dir : 0
      return {
        action: jump ? 'JUMP OVER RED' : 'FOLLOW THE GAP',
        tone: cream,
        calls: [jump ? 'JUMP' : move > 0 ? 'GO RIGHT' : move < 0 ? 'GO LEFT' : hold],
        waves: [],
      }
    }
    const move = active && inColumn(k, p)
    const settle = p.ground && Math.abs(p.vx) > 40
    const launch = move && p.stand && left > 0 && left <= 0.9
    const jump = launch || (!move && active && inBand(k, p) && left <= (settle ? 0.33 : 0.7))
    const call = jump ? 'JUMP' : move ? towardGap(k, p) : active ? airBrake(k, p) : ''
    return {
      action: jump ? 'JUMP OVER RED' : call ? 'FIND A GAP' : 'HOLD THE GAP',
      tone: call ? cream : mint,
      calls: [call || hold], waves: [],
    }
  }
  const waves = coming(s)
  const closing = pressing(s)
  const aiming = s.volley < s.rounds && s.guns.length
  const calling = !closing && !waves.length && !aiming && s.lead - s.age <= chimeWindow(s) + 0.39
  const living = g.players.filter((p) => p.hp)
  const required = s.chimed ? g.players.filter((p) => s.chimeMask & (1 << p.id)) : living
  const missed = s.missed || !!(s.hit & s.chimeMask)
  const split = !missed && sharing(s, required)
  const nextDeck = s.index + 1 < s.count && deckOnly(s, s.index + 1) && living.length === 2
  const between = s.press && !s.press.done
  const second = waves[1]
  const nextWave = (w) => (w ? 'THEN ' + waveAction(w) : '')
  const cue = { waves, closing, calling, split, tone: cream, note: '' }
  const first = s.easyTier && (s.intro || s.easy)
  if (first && !closing && !waves.length)
    return firstExchange(s, cue, living, g.enemy.filter(b => b.reply && !b.remove), missed)
  if (closing) {
    cue.action = s.press.cut ? 'GET LOW IN A GAP' : 'FIND A GAP'
    cue.note = nextWave(waves[0])
  } else if (waves.length) {
    const w = waves[0]
    const what = waveAction(w)
    cue.action = what
    cue.from = w.from
    cue.tone = w.parry ? gold : cream
    cue.note = between
      ? 'THEN PRESS' + (second ? '  /  ' + waveAction(second) : '')
      : nextWave(second)
  } else if (aiming) {
    const twin = piercing(s) && s.intro && s.parried === 3
    const exposed = living.filter(p => !s.lost?.[p.id])
    if (twin || !exposed.length) {
      cue.action = 'WATCH THE STRIPES'
      cue.note = twin ? 'TWIN PARRY / GUNS BLOCKED' : 'GUNS BLOCKED'
      return cue
    }
    cue.action = exposed.length < living.length
      ? 'P' + (exposed[0].id + 1) + ' DODGE OR PARRY'
      : 'DODGE OR PARRY'
    const rounds = (s.rounds - s.volley) * s.guns.length
    cue.note =
      (s.locks === 2 ? 'THIRD AIM' : s.rearmed ? 'NEW AIM' : 'VOLLEY') +
      '   ' +
      rounds +
      (rounds === 1 ? ' SHOT' : ' SHOTS')
    if (piercing(s)) {
      cue.tone = orange
      cue.note = 'PIERCING  /  1 HP'
    }
  } else {
    const all = living.every((p) => (s.flags | s.hit) & (1 << p.id))
    const moving = living.some((p) => inBand(s, p) && !(s.hit & (1 << p.id)))
    if (s.chimed) {
      cue.tone = mint
      if (living.every((p) => s.hit & (1 << p.id))) {
        cue.action = 'COUNTER MISSED'
        cue.tone = gold
      } else if (moving) cue.action = all ? 'BACK TO THE GAP' : 'TAP FIRE IN THE GAP'
      else if (!all) cue.action = 'TAP FIRE'
      else cue.action = split ? 'SPLIT GAPS' : 'HOLD THE GAP'
    } else if (split && !moving) cue.action = 'SPLIT GAPS'
    else if (calling && !moving && living.some((p) => p.fireHeld)) cue.action = 'RELEASE FIRE'
    else if (calling && !moving) cue.action = 'TAP FIRE ON MINT'
    else
      cue.action =
        s.axis === 'y'
          ? s.low
            ? 'JUMP OVER RED'
            : 'DROP BELOW RED'
          : s.cross
            ? s.hint
            : 'FIND A GAP'
    if (missed) cue.note = cue.action === 'COUNTER MISSED' ? '' : 'COUNTER MISSED'
    else if (split) cue.note = 'SEPARATE TO COUNTER'
    else if (nextDeck)
      cue.note = s.chimed && s.flags === 3 ? 'DODGE FOR DECK COVER' : 'BOTH TAP FOR DECK COVER'
    else if (!s.chimed && cue.action !== 'TAP FIRE ON MINT') cue.note = 'TAP FIRE ON MINT'
  }
  if (!calling) {
    if (warmup(s) && !second && !closing) cue.note = 'COVER BELOW THE WIRE'
    if (s.foldAt && s.rearmed && s.age < s.foldAt && living.some((p) => wideCover(s, p)))
      cue.note = 'PLUS ENDING  /  FIND GAP'
    if (s.intro && !s.index && s.lead - s.age > 1.1) cue.note = 'DODGE TO EARN COVER'
  }
  if (first) cue.note = ''
  return cue
}

export function pilotOrder(s, p, cue) {
  if (!p.hp || !s) return ''
  if (cue.calls) return cue.calls[p.id] || ''
  if (!p.kickHeld && p.dashCD < 0.075 && guardable(s, p)) return 'KICK'
  if (cue.closing) {
    if (!inPress(s, p)) return 'CLEAR'
    return inColumn(s, p) ? towardGap(s, p) : 'DROP'
  }
  for (const w of cue.waves) {
    if (w.hit & (1 << p.id) || (p.x - w.x) * w.from <= -w.r) continue
    // Trigger the movement cue on approach to this seat. Jumping on
    // the arena warning can land a distant pilot right on the sweep.
    if (((p.x - w.x) * w.from - w.r) / waveSpeed(w) > 0.55) return ''
    return inPath(w, p) ? (w.low ? 'JUMP' : 'DROP') : ''
  }
  if (!cue.calling) return ''
  const call = chimeCall(s, p)
  if (cue.split && (call === 'SET' || call === 'READY')) return 'SPLIT'
  return call
}

export function showBar(c, g, cue) {
  const s = g.show
  if (s.act) {
    attackTimer(c, cue.progress, cue.tone === mint ? mint : gold)
    text(c, s.name, 9, 275, fog)
    if (s.hot) text(c, 'RALLY', 256, 275, gold, 1, 'center')
    for (let i = 0; i < s.need; i++) {
      const x = 503 - (s.need - i) * 12
      rect(c, x, 275, 8, 7, i < s.returned ? mint : rule)
      if (i >= s.returned) rect(c, x + 2, 277, 4, 3, ink)
    }
    text(c, s.clean ? 'CLEAN' : 'BREAK', 496 - s.need * 12, 275, mint, 1, 'right')
    return
  }
  const clock = s.gate || s
  const col = clock.live ? red : clock.chimed ? mint : gold
  attackTimer(c, clock.age / clock.lead, col)
  if (cue.from) {
    const dir = cue.from
    const start = dir > 0 ? 10 : 99
    for (const j of [0, 6])
      for (let k = 0; k < 5; k++)
        rect(c, start + dir * (j + 2 - Math.abs(2 - k)), 259 + k, 2, 1, cue.tone)
  }
  // Mint marks the trigger window. White marks the earlier press.
  if (!s.gate) {
    const bell = fuseX(1 - chimeWindow(s) / s.lead)
    if (!s.chimed) rect(c, bell, 260, fuseRight - bell, 2, '#25625f')
    rect(c, bell, 259, 2, 4, mint)
  }
  if (!s.gate && s.press && !s.press.done) {
    const at = fuseX(s.press.at / s.lead)
    rect(c, at - 2, 259, 5, 4, ink)
    rect(c, at - 1, 259, 3, 4, cream)
  }

  text(c, s.name + '  ' + (s.index + 1) + '/' + s.count, 9, 275, fog)
  // Calls remain available to practice and simulations, never as a
  // second line of commands under the fight.
  if (cue.note === 'GUNS BLOCKED' || cue.note === 'PIERCING  /  1 HP' ||
      cue.note === 'COUNTER MISSED' || cue.note === 'TWIN PARRY / GUNS BLOCKED')
    text(c, cue.note, 236, 275, cream, 1, 'center')
  if (s.team && !(s.easyTier && s.intro && !s.hot)) {
    const mode = deckOnly(s) ? 'DECK ONLY' : s.hot ? 'RALLY MAX' : s.index ? 'MAX NEXT' : 'MAX IN 2'
    text(c, mode, 405, 275, s.hot ? gold : fog, 1, 'right')
  }
  rect(c, 414, 274, 1, 9, rule)
  text(c, 'BREAK', 424, 275, mint)
  for (let i = 0; i < s.need; i++) {
    const x = 505 - (s.need - i) * 11
    rect(c, x, 275, 8, 7, i < s.returned ? mint : rule)
    if (i >= s.returned) rect(c, x + 2, 277, 4, 3, ink)
  }
}
