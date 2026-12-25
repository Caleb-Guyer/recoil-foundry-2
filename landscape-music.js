import { landscapes } from './landscape-charts.js'

const voices = { bass: 33, drive: 52, mute: 48, glass: 76 }
const gains = {
  peal: 0.92,
  mandolin: 0.93,
  glass: 0.99,
  drive: 0.78,
  saws: 0.76,
  bow: 1.04,
  wood: 1.22,
  pipe: 1.03,
}
export const landscapeScores = Object.create(null)
for (const [scene, chart] of landscapes.entries()) {
  // pulse counts subdivisions per beat, including triplet and odd meters.
  const tick = 60 / (chart.bpm * (chart.pulse === 3 ? 3 : 4))
  const mood = 'line:' + scene
  landscapeScores[mood] = { ...chart, scene, tick, steps: chart.bass.length, mood }
}
const regions = Object.values(landscapeScores)
export function landscapeMood(scene) {
  return regions[scene]?.mood ?? 'ride'
}

// Add and remove parts on beats, with separate entry and release
// thresholds. A quiet beat or two between shots can't retrigger fills.
export function nextLayer(layer, action) {
  if (action >= 0.72) return 3
  if (layer === 3 && action > 0.57) return 3
  if (action >= 0.44) return 2
  if (layer >= 2 && action > 0.32) return 2
  return action >= 0.2 || (layer >= 1 && action > 0.12) ? 1 : 0
}

function interval(key, minor) {
  return key === '3' ? (minor ? 3 : 4) : key === '5' ? 7 : key === '8' ? 12 : 0
}

// Different spaces between phrases. The ferry gets a short echo off
// the water, the valley sways on beats two and three. The forge answers
// its piston with a pair of muted strings on the other side of the mix.
function accompaniment(scene, pos, root, minor, moving, pushing, note, hit) {
  const third = minor ? 3 : 4
  switch (scene) {
    case 0:
      if (pos === 2 || pos === 10) {
        note('twang', root + 19, 4.6, 0.122, -0.43)
        note('mandolin', root + 24 + third, 3.3, 0.092, -0.29)
      }
      break
    case 1:
      if (!pos || pos === 6) note('tines', root + (pos ? 19 : 24), 5.5, 0.144, 0.32)
      if (pushing && (pos === 2 || pos === 8)) hit('skin', 0.166, -0.37, pos === 2 ? 1.74 : 1.43)
      break
    case 2:
      if (!pos) {
        note('bow', root + 19, 10, 0.154, -0.35)
        note('bow', root + 24 + third, 9, 0.134, 0.36)
      }
      if (pos === 6) note('glass', root + 31, 5, 0.113, 0.47)
      break
    case 3:
      if (pos % 4 === 2) {
        note('tines', root + 12 + third, 1.9, 0.145, -0.42)
        if (moving) note('tines', root + 19, 1.75, 0.137, 0.4)
      }
      break
    case 4:
      if (pos === 0 || pos === 8) note('peal', root + 24, 6, 0.148, pos === 0 ? -0.38 : 0.38)
      if (pos === 3 || pos === 6) hit('track', 0.218, -0.41, 0.65)
      break
    case 5:
      if (pos === 3 || pos === 9) {
        note('twang', root + 19, 2.3, 0.153, -0.32)
        note('mandolin', root + 24 + third, 2.6, 0.136, 0.27)
      }
      break
    case 6:
      if (pos === 0 || pos === 8) hit('track', 0.27, 0.48, 0.54)
      if (pos === 1 || pos === 3 || pos === 9 || pos === 11)
        note('mute', root + 12, 1.1, 0.18, 0.38)
      break
    case 7:
      if (pos === 4 || pos === 8) {
        note('bow', root + 12 + third, 3.84, 0.148, -0.32)
        note('bow', root + 19, 3.84, 0.129, 0.27)
      }
      break
    case 8:
      if (pos === 0 || pos === 6) {
        note('pipe', root + 19, 5.6, 0.145, -0.38)
        note('bow', root + (pos ? 19 : 12 + third), 5.84, 0.126, 0.37)
      }
      if (pos === 11) note('glass', root + 36, 3, 0.096, 0.49)
      break
    case 9:
      if (pos === 2 || pos === 8 || pos === 13) hit('skin', 0.201, 0.44, pos === 8 ? 1.32 : 1.77)
      if (pos === 1 || pos === 10) note('wood', root + 19, 3, 0.17, -0.48)
      break
    case 10:
      if (!pos || pos === 8) {
        note('bow', root + 12, 7.96, 0.186, 0.31)
        note('bow', root + 12 + third, 7.8, 0.149, -0.35)
        note('peal', root + (pos ? 31 : 24), 6, 0.125, -0.19)
      }
      break
    case 11:
      if (pos === 0 || pos === 4 || pos === 8) {
        note('tines', root + 12 + third, 3.6, 0.134, 0.32)
        hit('track', 0.185, -0.27, 1.42)
      }
      break
    case 12:
      if (pos === 0 || pos === 7) note('drive', root + 19, 5.6, 0.139, -0.39)
      if (pos === 5 || pos === 13) hit('snare', 0.113, 0.26, 1.24, 1.4)
      break
    case 13:
      if (!pos || pos === 8) note('pipe', root + 19, 7.05, 0.166, -0.34)
      if (pos === 4 || pos === 12) note('twang', root + 24, 3.8, 0.154, 0.37)
  }
}

// All four arrangements share a playhead. The soloist trades the second
// phrase with a different instrument, then yields the lead on the bridge.
export function playLandscape(band, score, step, at) {
  const { steps, tick, pulse } = score
  const pos = step % steps,
    bar = Math.floor(step / steps)
  const beat = pos % pulse === 0
  const prev = band.lineLayer
  if (beat) band.lineLayer = nextLayer(prev, band.lineAction)
  const layer = band.lineLayer
  const moving = layer > 0,
    pushing = layer >= 2,
    full = layer === 3
  const measure = bar % 8,
    section = Math.floor(bar / 8) % 4
  const bridge = section === 2
  const part = score.bars[measure]
  const root = Math.abs(part[0]),
    minor = part[0] < 0
  const swing = pos % 2 ? score.swing * tick : 0
  const t = at + swing
  const hit = (id, gain, pan = 0, pitch = 1, span = 2) =>
    band.voice(id, band.band, t, gain, pitch, pan, span * tick)
  const note = (id, pitch, span, gain, pan = 0) => {
    const rate = 2 ** ((pitch - (voices[id] ?? 64)) / 12)
    band.voice(
      id,
      id === 'twang' ? band.guitar : band.band,
      t,
      gain * (gains[id] ?? 1) * (id === 'bass' ? 1.05 : 1.18),
      rate,
      pan,
      span * tick,
    )
  }
  const hard = score.lead === 'drive' || score.lead === 'saws'
  accompaniment(score.scene, pos, root, minor, moving, pushing, note, hit)
  const fill = (measure === 7 || (full && measure % 2 === 1)) && pos >= steps - pulse
  if (layer > prev && pushing) hit('wash', full ? 0.19 : 0.123, 0.32, full ? 1.16 : 0.98, 5)
  if (score.kick.includes(pos) || (pushing && score.lift.includes(pos) && pos % 2 === 0)) {
    hit('kickDrum', beat ? 0.374 : 0.297, 0, hard ? 0.91 : 1.06, 3.5)
  }
  if (score.back.includes(pos)) {
    if (hard || pushing) hit('snare', hard ? 0.273 : 0.241, -0.13, hard ? 0.91 : 1.06, 2.4)
    else hit('skin', 0.264, -0.17, 1.27, 2.4)
  } else if (fill && moving && (pos % 2 === 0 || full)) {
    hit(
      pos % 2 ? 'skin' : 'snare',
      0.19,
      -0.36 + 0.23 * (pos % pulse),
      1.28 - 0.105 * (steps - pos),
    )
  } else if (full && score.lift.includes(pos)) {
    hit('skin', 0.189, -0.21, 1 + pos * 0.027)
  }
  if (beat || pos % pulse === pulse - 1 || (full && pos % 2 === 0)) {
    const off = pos % pulse === pulse - 1
    const open = pos === steps - 2 && pushing
    if (beat || moving || hard)
      hit(
        off && !pushing ? 'track' : 'hat',
        open ? 0.147 : beat ? 0.11 : 0.084,
        0.31,
        beat ? 1 : 1.12,
        open ? 1.9 : 0.61,
      )
  }
  if (moving && !pos && measure === 0 && prev === layer) hit('wash', 0.14, 0.2, 1, 5)
  const bass = score.bass[pos]
  if (bass !== '.') {
    let pitch = root + interval(bass, minor)
    if (pos >= steps - 2 && (bar % 2 === 1 || full))
      pitch = Math.abs(score.bars[(measure + 1) % 8][0]) - 1
    note('bass', pitch, beat ? 2.72 : 1.52, 0.315)
  } else if (full && score.lift.includes(pos)) {
    note('mute', root + 12, 1.34, 0.176, -0.25)
  }
  // A sparse arpeggio becomes a second line. Keep the outer voices
  // separated in pitch as well as in the stereo field.
  const pick = score.pick[pos]
  if (pick !== '.' && (moving || bridge || pos < 4 || pos >= steps - 3)) {
    const high = score.backing === 'glass' || score.backing === 'mandolin'
    const pitch = root + (high ? 24 : 12) + interval(pick, minor)
    note(score.backing, pitch, score.backing === 'bow' ? 3.75 : 1.9, moving ? 0.154 : 0.115, -0.4)
    if (full && pos % 2 !== 0)
      note(hard ? 'drive' : 'mandolin', pitch + (high ? -12 : 12), 1.44, 0.118, 0.36)
  }
  const trade = bridge || (section === 1 ? measure < 4 : measure === 3 || measure === 6)
  const player = trade ? score.answer : score.lead
  for (let i = 1; i < part.length; i += 3) {
    if (part[i] !== pos) continue
    const length = part[i + 2]
    const pitch = part[i + 1]
    const sustain = player === 'glass' || player === 'mandolin' || player === 'twang'
    note(
      player,
      pitch,
      length + (sustain ? 0.81 : 0.06),
      length >= 3 ? 0.318 : 0.273,
      trade ? -0.12 : 0.105,
    )
    if ((pushing && length >= 3) || (full && beat) || (section === 3 && length >= 4)) {
      const response = trade ? score.lead : score.answer
      note(
        response,
        pitch + (pitch < 62 ? 12 : -12),
        Math.min(length, 3.5),
        full ? 0.158 : 0.113,
        trade ? 0.38 : -0.29,
      )
    }
  }
}
