import { prepareSources } from './audio-sources.js'
import { landscapeScores, playLandscape } from './landscape-music.js'
import { bossScores, bossTempi, performBoss, playEnding } from './boss-music.js'
export { bossMood, bossIntroFrames } from './boss-music.js'

// A short mono sample bank, rendered once from the patches below. Only playback,
// panning and the two slapback taps need to run on the browser's audio thread.
// Keep synthesis self-contained so the portable game can run this same
// function in a short-lived worker, including after minification.
function makeRailBank() {
  const bank = Object.create(null)
  const rate = 24000
  const tau = Math.PI * 2
  let seed = 1627
  function white() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  let pcm
  function sample(key, seconds, draw) {
    pcm = new Float32Array(Math.ceil(seconds * rate))
    draw()
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.tanh(pcm[i]) * Math.min(1, i / 6, (pcm.length - 1 - i) / 140)
    }
    bank[key] = pcm
  }
  // Swept partials. A short sweep puts the attack just ahead of the note.
  function ring(start, dur, from, to, amp, fall = 5, sweep = 0.035, attack = 0.001) {
    let phase = 0,
      freq = from,
      volume = amp
    const drop = Math.exp(-fall / (rate * dur))
    const bend = 1 - Math.exp(-1 / (rate * sweep))
    const a = Math.round(start * rate)
    const b = Math.min(pcm.length, a + Math.floor(rate * dur))
    for (let i = a; i < b; i++) {
      phase += (freq * tau) / rate
      freq += (to - freq) * bend
      pcm[i] += Math.sin(phase) * volume * Math.min(1, (i - a) / (rate * attack), (b - i) / 90)
      volume *= drop
    }
  }
  // Two one-pole filters carve out the noisy layer of each hit.
  function grit(start, dur, low, high, amp, fall = 6, swell = 0.001) {
    const lp = 1 - Math.exp((-tau * high) / rate)
    const hp = 1 - Math.exp((-tau * low) / rate)
    const drop = Math.exp(-fall / (rate * dur))
    const a = Math.round(start * rate)
    const b = Math.min(pcm.length, a + Math.floor(rate * dur))
    let l = 0,
      h = 0
    for (let i = a; i < b; i++) {
      const n = white()
      l += (n - l) * lp
      h += (n - h) * hp
      pcm[i] += (l - h) * amp * Math.min(1, (i - a) / (rate * swell), (b - i) / 120)
      amp *= drop
    }
  }
  function steel(t, f, a, duration) {
    for (const [r, partial] of [
      [1, 1],
      [1.486, 0.44],
      [2.37, 0.34],
      [3.24, 0.19],
    ]) {
      ring(t, duration, f * r * 1.01, f * r, a * partial, 6)
    }
  }
  function clack(t, f, a) {
    grit(t, 0.047, 1400, 8500, a * 1.6)
    ring(t, 0.042, f * 1.44, f, a, 6, 0.004)
    ring(t + 0.009, 0.035, f * 2, f * 0.74, a * 0.72, 7, 0.006)
  }
  function boom(t, a, len) {
    ring(t, len, 225, 47, a * 0.87, 5, 0.029)
    ring(t, len * 0.42, 393, 84, a * 0.58, 4, 0.021)
    grit(t, len, 44, 735, a * 2.6, 5)
    grit(t, len * 0.47, 460, 5400, a * 1.2)
  }

  // E-string, palm mute and thumb bass. Harmonics have independent decay,
  // slight inharmonicity and a common downward bend as the string settles.
  function string(key, freq, decay, partials, vibrato) {
    sample(key, decay, () => {
      const phases = partials.map(() => 0)
      const levels = partials.slice()
      const losses = levels.map((_, h) => Math.exp(-(4.6 + h * 2.9) / pcm.length))
      for (let i = 0; i < pcm.length; i++) {
        const t = i / rate
        const pitch =
          1 + 0.037 * Math.exp(-t * 48) + vibrato * Math.min(1, t * 4) * Math.sin(t * tau * 5.1)
        let x = 0
        for (let h = 0; h < phases.length; h++) {
          phases[h] += ((tau * freq) / rate) * (h + 1 + h * h * 0.00061) * pitch
          x += Math.sin(phases[h]) * levels[h]
          levels[h] *= losses[h]
        }
        pcm[i] = x * Math.min(1, t * 740)
      }
      grit(0, 0.064, 700, 5600, 0.35)
    })
  }
  string('twang', 329.628, 2, [0.65, 0.36, 0.2, 0.065, -0.12, -0.1, -0.056, 0.038], 0.004)
  string('mute', 130.813, 0.36, [0.81, 0.5, 0.16, -0.26, -0.17, 0.025, 0.12], 0)
  string('bass', 55, 1.28, [1.08, 0.49, 0.19, 0.07, -0.06], 0.0007)
  sample('kickDrum', 0.36, () => {
    ring(0, 0.32, 162, 51, 1.7, 5, 0.024)
    ring(0, 0.08, 785, 102, 0.55, 7, 0.009)
    grit(0, 0.034, 520, 5100, 0.74)
  })
  sample('snare', 0.3, () => {
    ring(0, 0.21, 245, 177, 0.93, 6, 0.043)
    ring(0.003, 0.106, 404, 339, 0.34)
    grit(0.001, 0.24, 600, 7300, 1.6, 5)
    grit(0.012, 0.18, 350, 6400, 1.14)
    grit(0.025, 0.095, 1220, 5100, 0.61)
  })
  sample('hat', 0.25, () => {
    grit(0, 0.25, 3100, 10900, 1.8, 6)
    grit(0, 0.035, 2400, 7200, 1.08)
    for (const f of [3914, 5726, 6223, 7193]) ring(0, 0.19, f, f * 1.017, 0.081)
  })
  sample('track', 0.2, () => {
    clack(0, 370, 0.59)
    grit(0, 0.18, 80, 585, 1.5)
    steel(0, 1203, 0.11, 0.18)
    clack(0.037, 295, 0.44)
  })
  sample('wash', 1.2, () => {
    grit(0, 1.2, 2500, 9200, 1.5)
    grit(0.03, 0.7, 1730, 5200, 1.1)
    for (const f of [2516, 3456, 4227, 4904]) ring(0, 0.73, f, f * 0.99, 0.06)
  })

  // The gun has a steel bolt, a powder report and a much quieter return stroke.
  sample('shoot', 0.32, () => {
    clack(0, 1105, 0.68)
    boom(0.003, 0.94, 0.255)
    ring(0.004, 0.088, 693, 126, 0.56, 6, 0.012)
    clack(0.078, 685, 0.26)
    steel(0.096, 1486, 0.087, 0.18)
  })
  sample('scatter', 0.61, () => {
    boom(0, 1.28, 0.49)
    grit(0.014, 0.192, 245, 6200, 1.75)
    boom(0.02, 0.71, 0.32)
    clack(0.174, 607, 0.46)
    grit(0.188, 0.14, 546, 3445, 0.74, 2)
    clack(0.278, 1134, 0.51)
    steel(0.305, 1335, 0.1, 0.26)
  })
  sample('rail', 0.66, () => {
    ring(0, 0.055, 273, 2840, 0.55, 1, 0.054)
    ring(0.019, 0.29, 1900, 67, 0.51, 6, 0.014)
    boom(0.014, 1.28, 0.48)
    grit(0.026, 0.28, 1680, 8430, 1)
    steel(0.04, 887, 0.16, 0.61)
    steel(0.123, 883, 0.082, 0.5)
  })
  sample('jump', 0.21, () => {
    grit(0, 0.19, 133, 1560, 1.7)
    ring(0, 0.14, 103, 334, 0.57, 4, 0.071)
    clack(0.002, 467, 0.23)
  })
  sample('land', 0.19, () => {
    grit(0, 0.16, 70, 910, 2)
    ring(0, 0.15, 145, 52, 0.88)
    clack(0.008, 480, 0.31)
    clack(0.033, 670, 0.22)
  })
  sample('hit', 0.14, () => {
    grit(0, 0.092, 350, 6730, 1.7)
    ring(0, 0.1, 499, 117, 0.82, 6, 0.012)
    steel(0.007, 1260, 0.2, 0.12)
  })
  sample('kill', 0.44, () => {
    boom(0, 0.88, 0.35)
    clack(0.014, 864, 0.63)
    for (let j = 0; j < 4; j++) {
      steel(0.05 + j * 0.046, 1100 + white() * 710, 0.21 - j * 0.033, 0.22)
    }
  })
  sample('dash', 0.3, () => {
    grit(0, 0.24, 150, 4413, 1.27, 4, 0.035)
    ring(0, 0.17, 73, 367, 0.57, 3, 0.1)
    ring(0.046, 0.18, 588, 70, 0.41, 4, 0.05)
    grit(0.05, 0.23, 82, 849, 1.23)
  })
  sample('kick', 0.63, () => {
    // The dry crack is slightly ahead of the low-end impact.
    grit(0, 0.055, 600, 8600, 2.7)
    ring(0, 0.087, 1112, 682, 1.2, 7, 0.007)
    ring(0.002, 0.135, 469, 323, 1.28, 6, 0.02)
    boom(0.012, 1.38, 0.46)
    ring(0.023, 0.27, 114, 44, 0.84, 4, 0.073)
    steel(0.014, 1810, 0.26, 0.39)
    clack(0.115, 686, 0.22)
    grit(0.119, 0.42, 259, 2440, 0.78)
  })
  sample('chain', 0.58, () => {
    steel(0, 659.255, 0.55, 0.49)
    ring(0.034, 0.48, 1321, 1318.5, 0.28)
    ring(0, 0.19, 352, 329.63, 0.59)
  })
  sample('hurt', 0.43, () => {
    boom(0, 0.72, 0.245)
    for (const f of [415, 444]) ring(0.012, 0.31, f, 51, 0.58, 4, 0.12)
    grit(0.064, 0.33, 350, 3900, 0.83, 4)
    clack(0.117, 171, 0.55)
  })
  sample('warning', 0.32, () => {
    for (const t of [0, 0.125]) {
      ring(t, 0.117, 934, 933, 0.47, 1.7, 0.018, 0.006)
      ring(t, 0.129, 465, 463, 0.28, 2.9)
    }
  })
  sample('enemy', 0.3, () => {
    ring(0, 0.246, 726, 177, 0.56, 4, 0.046)
    grit(0, 0.128, 208, 4110, 0.98)
    ring(0.004, 0.09, 272, 98, 0.7)
  })
  sample('slam', 0.83, () => {
    boom(0, 1.6, 0.69)
    ring(0.01, 0.56, 117, 38, 1, 4, 0.112)
    steel(0.015, 141, 0.74, 0.63)
    grit(0.061, 0.72, 36, 475, 2.1)
    clack(0.146, 302, 0.44)
    clack(0.19, 408, 0.31)
  })
  sample('blast', 0.84, () => {
    boom(0, 1.48, 0.75)
    grit(0.021, 0.55, 248, 5110, 1.51)
    boom(0.089, 0.65, 0.48)
    grit(0.158, 0.61, 60, 737, 1.63)
  })
  sample('pickup', 0.38, () => {
    steel(0, 739.989, 0.51, 0.22)
    steel(0.061, 987.767, 0.46, 0.31)
  })
  sample('heal', 0.64, () => {
    for (const [j, f] of [493.88, 659.25, 830.61, 987.77].entries()) {
      ring(j * 0.063, 0.43, f * 0.985, f, 0.43)
      ring(j * 0.063, 0.31, f * 2, f * 2, 0.13)
    }
  })
  sample('select', 0.12, () => {
    clack(0, 975, 0.4)
    ring(0, 0.108, 719, 739, 0.41)
  })
  sample('start', 0.54, () => {
    clack(0, 537, 0.51)
    grit(0.019, 0.16, 370, 4740, 0.9, 2)
    clack(0.115, 778, 0.66)
    steel(0.119, 493.88, 0.28, 0.38)
    steel(0.177, 659.25, 0.35, 0.36)
  })
  sample('whistle', 1.54, () => {
    // Steam leaks through before the three chimes speak.
    grit(0, 1.49, 520, 5100, 0.65, 3, 0.105)
    for (const f of [329.628, 391.995, 493.884]) {
      ring(0.052, 1.46, f * 0.92, f, 0.36, 2.9, 0.041, 0.094)
      ring(0.054, 1.35, f * 1.89, f * 2, 0.135, 3.1, 0.049, 0.115)
      ring(0.524, 0.89, f, f * 0.925, 0.14, 3, 0.238, 0.079)
    }
  })
  sample('boss', 1.25, () => {
    boom(0, 0.72, 0.65)
    for (const f of [73.416, 110.0, 155.56]) {
      ring(0.01, 1.15, f * 0.89, f, 0.55, 3, 0.023, 0.024)
      ring(0.01, 1.18, 2 * f, 2.01 * f, 0.28, 3, 0.034, 0.033)
      grit(0.03, 0.8, 321, 1623, 0.32)
    }
  })
  sample('win', 2.2, () => {
    for (const [i, f] of [329.63, 493.88, 587.33, 659.26, 783.99, 987.77, 1318.51].entries()) {
      const t = i * 0.081 + (i > 4 ? 0.126 : 0)
      ring(t, 1.34, f * 1.01, f, 0.35)
      ring(t, 1.42, f * 0.499, f * 0.5, 0.22)
      steel(t, f * 2, 0.082, 0.57)
    }
    boom(0.61, 0.58, 0.54)
  })
  sample('lose', 1.6, () => {
    boom(0, 0.74, 0.52)
    for (const [i, f] of [329.628, 293.665, 233.08, 164.81].entries()) {
      ring(i * 0.156, 1.1, f * 1.014, f * 0.974, 0.47)
      ring(i * 0.156, 0.9, f * 2, f * 1.975, 0.15)
      ring(i * 0.156, 1.04, f * 0.5, f * 0.492, 0.31)
    }
  })
  sample('glass', 2.2, () => {
    ring(0, 2.1, 658.1, 659.26, 0.75, 5, 0.009, 0.012)
    ring(0.003, 1.75, 1323, 1320, 0.28, 6, 0.026, 0.017)
    ring(0, 1.13, 1880, 1876, 0.14, 9, 0.016, 0.004)
    ring(0.009, 2.03, 653, 657, 0.23, 4, 0.11, 0.05)
  })
  // Mechanical countdown. Leave the high chime for the counter window.
  sample('ratchet', 0.64, () => {
    for (const [t, f] of [
      [0, 270],
      [0.27, 335],
      [0.54, 410],
    ]) {
      clack(t, f, 0.62)
      steel(t + 0.008, f * 2, 0.18, 0.08)
    }
  })
  sample('cutout', 0.61, () => {
    clack(0, 390, 0.7)
    steel(0.01, 424, 0.23, 0.1)
    clack(0.16, 184, 0.8)
    steel(0.17, 208, 0.26, 0.2)
    grit(0.17, 0.29, 410, 2900, 0.48)
  })
  sample('press', 0.42, () => {
    clack(0, 105, 0.86)
    boom(0, 1.34, 0.54)
    steel(0.017, 217, 0.46, 0.29)
    grit(0.04, 0.22, 820, 5100, 0.62)
  })
  // The boss band shares the sampler. Brass blooms from the low partials
  // up, while the two reeds disagree slightly in pitch. Both start at E4.
  sample('horn', 1.08, () => {
    for (const [i, a] of [0.47, 0.54, 0.33, 0.25, 0.12, 0.095, 0.055].entries()) {
      const f = 329.628 * (i + 1)
      ring(0, 1.07, f * 0.91, f, a, 2 + i * 0.28, 0.014, 0.008 + i * 0.004)
    }
    grit(0, 0.1, 620, 4200, 0.13)
  })
  sample('reed', 1.12, () => {
    for (const f of [328.5, 330.65]) {
      ring(0, 1.1, f * 0.94, f, 0.38, 2.55, 0.016, 0.009)
      ring(0, 0.95, f * 2.82, f * 3, 0.17, 2.8, 0.019, 0.017)
      ring(0, 0.67, f * 4.81, f * 5, 0.1, 3.6, 0.014, 0.018)
    }
    grit(0, 0.27, 560, 5800, 0.18, 4, 0.007)
  })
  // Two counter-rotating saws, a wavering pipe, an iron bell and
  // saturated low strings. Render once, never on a scene change.
  sample('saws', 0.64, () => {
    for (let j = 0; j < pcm.length; j++) {
      const t = j / rate
      const a = 329.628 * t,
        b = a * 1.012 + 0.16
      pcm[j] = ((a % 1) * 1.8 + (b % 1) * 1.4 - 1.6) * Math.exp(-6 * t) * Math.min(1, t * 190)
    }
  })
  sample('pipe', 1.4, () => {
    ring(0, 1.4, 320, 329.628, 0.72, 1.8, 0.025, 0.023)
    ring(0, 1.37, 651, 662.1, 0.31, 2.3, 0.025, 0.034)
    ring(0.01, 0.97, 982, 988.88, 0.23, 2, 0.029, 0.054)
    ring(0.02, 1.21, 1305, 1312.4, 0.093, 3.1, 0.029, 0.078)
  })
  sample('peal', 1.46, () => {
    for (const [ratio, level] of [
      [1, 0.7],
      [0.501, 0.31],
      [1.202, 0.2],
      [2.01, 0.32],
      [2.991, 0.15],
      [4.13, 0.098],
    ]) {
      const f = 329.628 * ratio
      ring(0, 1.45, f * 1.016, f, level, 3.7 + ratio, 0.006)
    }
    clack(0, 957, 0.21)
  })
  sample('drive', 0.92, () => {
    for (let j = 0; j < pcm.length; j++) {
      const t = j / rate,
        a = t * tau * 164.814 + 0.64 * (1 - Math.exp(-130 * t))
      const x = Math.sin(a) + 0.49 * Math.sin(2 * a) + 0.27 * Math.sin(3.01 * a)
      pcm[j] = 0.88 * Math.tanh(2.55 * x) * Math.exp(-3.3 * t) * Math.min(1, t * 450)
    }
    grit(0, 0.106, 240, 5100, 0.27)
  })
  // Region instruments live in the same one-time bank. Nothing gets
  // decoded or synthesized when the train crosses a region boundary.
  string('mandolin', 329.628, 1.04, [0.79, 0.57, -0.21, 0.24, 0.22, 0.15, -0.13, 0.09], 0.002)
  sample('wood', 0.83, () => {
    ring(0, 0.82, 336, 329.628, 0.95, 4.6, 0.004)
    ring(0, 0.35, 1316, 1316, 0.28, 5)
    ring(0, 0.13, 3228, 3228, 0.21, 6)
    grit(0, 0.032, 550, 4000, 0.51)
  })
  sample('tines', 1.86, () => {
    ring(0, 1.85, 330, 329.628, 0.91, 2.95, 0.004, 0.004)
    ring(0.003, 1.6, 661, 661, 0.26, 4.3, 0.013, 0.008)
    ring(0, 0.58, 989, 989, 0.16, 4)
    ring(0, 0.26, 2310, 2308, 0.18, 6)
  })
  sample('bow', 1.65, () => {
    for (const f of [328.6, 330.65]) {
      ring(0, 1.64, 325, f, 0.36, 1.22, 0.03, 0.049)
      ring(0, 1.6, 654, f * 2, 0.19, 1.74, 0.027, 0.055)
      ring(0, 1.31, 982, f * 3, 0.12, 2.08, 0.035, 0.072)
      ring(0, 1.18, 1635, f * 5, 0.055, 2.42, 0.032, 0.061)
    }
    grit(0, 1.12, 1800, 5000, 0.08, 3, 0.027)
  })
  sample('skin', 0.42, () => {
    ring(0, 0.4, 228, 126, 0.94, 5, 0.015)
    ring(0, 0.33, 363, 199, 0.48, 7, 0.021)
    grit(0, 0.08, 440, 5400, 1.05)
  })

  // Bake each weapon report into one short voice. Keep these last so
  // the seeded noise layers of the original bank stay sample-identical.
  // Rivet. Revolver latch, cycling rotor and a relay switching over.
  sample('shot:quickdraw', 0.29, () => {
    clack(0, 1340, 0.75)
    boom(0.006, 1, 0.24)
    ring(0.045, 0.19, 1560, 505, 0.29, 4, 0.055)
    steel(0.105, 1520, 0.15, 0.16)
  })
  sample('shot:redshift', 0.14, () => {
    boom(0, 0.86, 0.14)
    grit(0.003, 0.09, 530, 5500, 1.45)
    for (let i = 0; i < 3; i++) clack(i * 0.028, 465 + i * 215, 0.54 - i * 0.12)
  })
  sample('shot:relay', 0.21, () => {
    clack(0, 746, 0.54)
    ring(0.003, 0.099, 1350, 150, 0.74, 4, 0.017)
    boom(0.003, 0.79, 0.19)
    ring(0.063, 0.128, 267, 1173, 0.33, 5, 0.032)
  })

  // Scatter. A collapsing pressure wave, a jet and a double concussion.
  sample('shot:supernova', 0.37, () => {
    grit(0, 0.21, 180, 4800, 1.59, 3, 0.065)
    ring(0, 0.16, 118, 1250, 0.53, 3, 0.092)
    boom(0.043, 1.4, 0.32)
    ring(0.066, 0.24, 1510, 62, 0.55, 4, 0.025)
  })
  sample('shot:dragon', 0.36, () => {
    clack(0, 278, 0.44)
    boom(0, 0.97, 0.31)
    grit(0.005, 0.34, 89, 1320, 3.2, 2.9, 0.032)
    grit(0.013, 0.29, 650, 6070, 1.32, 3.6, 0.032)
  })
  sample('shot:aftershock', 0.41, () => {
    boom(0, 1.25, 0.29)
    steel(0.011, 213, 0.32, 0.28)
    boom(0.091, 0.79, 0.31)
    clack(0.097, 424, 0.52)
  })

  // Rail. Deflections, a live wire and a falling shower of needles.
  sample('shot:bankrobber', 0.35, () => {
    ring(0, 0.11, 2198, 134, 0.64, 4, 0.016)
    boom(0.006, 1.21, 0.33)
    for (let i = 0; i < 3; i++) steel(0.019 + 0.062 * i, 814 + 435 * i, 0.27 - i * 0.06, 0.2)
  })
  sample('shot:stormloom', 0.33, () => {
    ring(0, 0.22, 173, 1670, 0.48, 4, 0.052)
    boom(0.011, 1.16, 0.31)
    for (const t of [0.013, 0.029, 0.038, 0.086, 0.112, 0.123]) grit(t, 0.021, 1440, 7800, 1.5)
  })
  sample('shot:railrain', 0.38, () => {
    clack(0, 1160, 0.58)
    boom(0.004, 1.19, 0.36)
    for (let i = 0; i < 4; i++)
      ring(0.025 + 0.03 * i, 0.19, 2100 - 286 * i, 197, 0.34 - i * 0.049, 4, 0.053)
  })

  // Saw. Spin-up, snagging teeth and crossing blades.
  sample('shot:tetherwheel', 0.25, () => {
    boom(0, 0.74, 0.22)
    for (const r of [1, 1.051, 2.09]) ring(0, 0.23, 153 * r, 721 * r, 0.32, 4, 0.076)
    grit(0, 0.2, 991, 5120, 0.91)
  })
  sample('shot:hitchhiker', 0.21, () => {
    boom(0, 0.87, 0.195)
    for (let i = 0; i < 5; i++) clack(i * i * 0.007, 997 - 155 * i, 0.57 - i * 0.072)
  })
  sample('shot:scissorlift', 0.23, () => {
    boom(0, 0.77, 0.22)
    ring(0, 0.15, 1463, 252, 0.39, 4, 0.067)
    ring(0, 0.15, 291, 1500, 0.36, 4, 0.067)
    clack(0.054, 1540, 0.53)
  })

  // Hornet. Detuned wings, a cable snapping taut and a dive whistle.
  sample('shot:swarmhalo', 0.16, () => {
    clack(0, 871, 0.44)
    boom(0, 0.71, 0.153)
    for (const f of [571, 608, 1171]) ring(0.003, 0.15, f * 1.72, f, 0.24, 4, 0.034)
  })
  sample('shot:ripcord', 0.18, () => {
    grit(0, 0.095, 1410, 7100, 1.03)
    ring(0, 0.091, 172, 1370, 0.62, 3, 0.027)
    clack(0.022, 353, 0.49)
    boom(0.018, 0.77, 0.154)
  })
  sample('shot:airraid', 0.21, () => {
    boom(0, 0.88, 0.18)
    grit(0, 0.13, 333, 3300, 1.32)
    ring(0.012, 0.19, 1437, 330, 0.39, 3, 0.098)
  })

  // Furnace. Skipping shells, ringing shards and a blasting plunger.
  sample('shot:sunskip', 0.39, () => {
    boom(0, 1.18, 0.38)
    for (const t of [0, 0.113, 0.184]) {
      ring(t, 0.15, 683, 139, 0.54 - t, 4, 0.026)
      grit(t, 0.09, 771, 5260, 1.29 - t * 3)
    }
  })
  sample('shot:glasshouse', 0.4, () => {
    boom(0, 1.16, 0.38)
    grit(0.003, 0.19, 1340, 7210, 1.48)
    for (const f of [966, 1510, 2257]) steel(0.008 + white() * 0.007, f, 0.19, 0.37)
  })
  sample('shot:demolition', 0.4, () => {
    clack(0, 254, 0.86)
    boom(0.019, 1.44, 0.38)
    ring(0.026, 0.314, 164, 48, 0.73)
    grit(0.062, 0.25, 1750, 8120, 1.01, 2.9)
  })

  // Maul. A chain pulled free, piston strokes and a hammered anvil.
  sample('shot:chainbreaker', 0.39, () => {
    boom(0, 1.22, 0.35)
    for (let i = 0; i < 5; i++) {
      clack(0.04 * i, 355 + white() * 146, 0.55 - i * 0.084)
      steel(0.04 * i, 972 + white() * 282, 0.22 - i * 0.03, 0.19)
    }
  })
  sample('shot:stampede', 0.37, () => {
    for (const t of [0, 0.046, 0.124]) {
      boom(t, 1.12 - 4 * t, 0.23)
      clack(t, 288 - 570 * t, 0.49 - t)
    }
  })
  sample('shot:skyforge', 0.43, () => {
    boom(0, 1.14, 0.36)
    steel(0, 511, 0.58, 0.42)
    steel(0.012, 1436, 0.19, 0.38)
    ring(0.017, 0.18, 143, 943, 0.39, 4, 0.039)
  })

  // Twin. Opposing bolts, a coin flick and an accelerating rotary.
  sample('shot:pincer', 0.2, () => {
    boom(0, 0.82, 0.2)
    clack(0, 1138, 0.66)
    clack(0.037, 558, 0.52)
    ring(0.037, 0.122, 567, 98, 0.52, 4, 0.014)
  })
  sample('shot:bankheist', 0.25, () => {
    boom(0, 0.93, 0.23)
    clack(0, 671, 0.42)
    steel(0.025, 1789, 0.24, 0.22)
    steel(0.069, 1674, 0.18, 0.16)
  })
  sample('shot:hotstreak', 0.171, () => {
    boom(0, 0.79, 0.17)
    ring(0, 0.157, 128, 685, 0.53, 4, 0.057)
    for (const t of [0, 0.044, 0.066, 0.077]) grit(t, 0.061, 650, 4400, 1.27 - t * 6)
  })

  // Service. A hammer strike, a short pressure pulse, then the bolt
  // snapping back in the space before the next round.
  sample('shot:rivet', 0.19, () => {
    clack(0, 829, 0.95)
    grit(0, 0.034, 615, 7510, 1.76)
    ring(0.001, 0.079, 644, 135, 0.84, 5, 0.009)
    boom(0.002, 1.09, 0.156)
    clack(0.068, 496, 0.47)
    steel(0.071, 1593, 0.13, 0.116)
  })
  // Buckshot vents pressure between the two strokes of the pump.
  sample('shot:scatter', 0.37, () => {
    boom(0, 1.32, 0.35)
    grit(0, 0.18, 280, 7000, 2.01, 4)
    boom(0.016, 0.69, 0.24)
    clack(0.144, 388, 0.59)
    grit(0.154, 0.083, 560, 3100, 0.95, 2)
    clack(0.231, 973, 0.55)
  })
  // The pilot's spike cracks immediately, ahead of a thin electric tail.
  // Enemy rail cues keep their longer rising warning.
  sample('shot:rail', 0.38, () => {
    clack(0, 1526, 0.83)
    ring(0, 0.14, 2622, 153, 0.71, 5, 0.017)
    boom(0.004, 1.32, 0.36)
    grit(0.018, 0.21, 1742, 7103, 0.95)
    for (const f of [1104, 1113]) steel(0.027, f, 0.16, 0.35)
  })
  // The saw's teeth pass faster as the disc catches up to speed.
  sample('shot:saw', 0.24, () => {
    boom(0, 0.84, 0.174)
    ring(0, 0.22, 159, 978, 0.31, 3.2, 0.079)
    for (const t of [0, 0.044, 0.078, 0.102, 0.118, 0.13])
      grit(t, 0.035, 720, 6770, 1.69 - t * 7)
  })
  // A short rocket ignition leaves the Hornet room to fire ten a second.
  sample('shot:swarm', 0.107, () => {
    clack(0, 1053, 0.51)
    ring(0, 0.075, 441, 96, 0.66, 4, 0.013)
    grit(0.004, 0.1, 311, 3740, 1.43, 4, 0.013)
    ring(0.013, 0.089, 361, 1196, 0.18, 3, 0.046)
  })
  // Hollow barrel, heavy lob, hot gas escaping around the shell.
  sample('shot:forge', 0.33, () => {
    clack(0, 325, 0.66)
    ring(0.002, 0.23, 376, 94, 1.05, 4, 0.045)
    boom(0.005, 1.11, 0.294)
    grit(0.022, 0.3, 211, 2560, 1.56, 3, 0.066)
  })
  // The flywheel chugs lower as it loses momentum.
  sample('shot:maul', 0.245, () => {
    boom(0, 1.06, 0.207)
    ring(0, 0.238, 312, 69, 0.58, 3, 0.108)
    for (const t of [0, 0.016, 0.041, 0.078, 0.132]) {
      clack(t, 446 - t * 1400, 0.58 - t * 2)
      steel(t, 719, 0.13, 0.105)
    }
  })
  // Sidewinder's two barrels share a trigger and staggered breech clicks.
  sample('shot:twin', 0.165, () => {
    clack(0, 1272, 0.61)
    boom(0, 0.84, 0.146)
    ring(0.017, 0.08, 714, 231, 0.49, 4, 0.012)
    clack(0.019, 629, 0.65)
    grit(0.022, 0.091, 480, 4893, 0.88)
  })
  return { bank, rate }
}

// Prepare the samples while the title is up. Construct the actual audio
// context on the first gesture only, even when synthesis finishes early.
function prepareRailBank() {
  if (
    typeof document === 'undefined' ||
    !globalThis.Worker ||
    !(globalThis.AudioContext || globalThis.webkitAudioContext)
  )
    return null
  let url, worker
  try {
    const source = `const data = (${makeRailBank})();
      postMessage(data, Object.values(data.bank).map(sample => sample.buffer))`
    url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
    worker = new Worker(url)
  } catch {
    if (url) URL.revokeObjectURL(url)
    return null
  }
  return new Promise((resolve) => {
    const finish = (data) => {
      if (!worker) return
      clearTimeout(timer)
      worker.terminate()
      worker = null
      URL.revokeObjectURL(url)
      resolve(data)
    }
    // An embed may block worker startup even after constructing it.
    const timer = setTimeout(() => finish(null), 5000)
    worker.onmessage = (event) => finish(event.data)
    worker.onerror = worker.onmessageerror = (event) => {
      event.preventDefault?.()
      finish(null)
    }
  })
}

// Each measure gives the bass root followed by guitar phrases written as
// sixteenth-note position, MIDI note, length. Short notes are picked, long
// notes ring into the next answer. The last two charts are for the boss.
const railScore = [
  [
    [28, 0, 64, 3, 3, 67, 1, 5, 71, 4, 10, 69, 2, 13, 67, 2],
    [28, 0, 64, 6, 8, 59, 2, 11, 62, 1, 12, 64, 3],
    [36, 2, 67, 2, 5, 72, 3, 8, 71, 3, 11, 67, 1, 13, 64, 3],
    [35, 0, 63, 5, 6, 59, 1, 7, 63, 1, 8, 66, 5, 14, 63, 2],
    [28, 0, 64, 3, 3, 67, 1, 5, 71, 3, 8, 74, 1, 10, 76, 5],
    [31, 1, 74, 3, 5, 71, 5, 11, 67, 2, 14, 69, 2],
    [33, 0, 72, 4, 5, 69, 2, 8, 64, 4, 13, 60, 2],
    [35, 0, 59, 2, 3, 62, 1, 4, 63, 4, 10, 66, 1, 12, 69, 1, 14, 66, 2],
  ],
  [
    [36, 0, 76, 7, 10, 72, 2, 13, 71, 2],
    [38, 0, 69, 4, 6, 66, 2, 9, 69, 4, 14, 74, 1],
    [28, 0, 71, 6, 8, 67, 2, 10, 66, 1, 11, 67, 1, 12, 64, 4],
    [28, 5, 59, 2, 8, 64, 1, 11, 67, 1, 14, 71, 2],
    [36, 0, 72, 5, 6, 71, 1, 7, 72, 1, 8, 76, 6],
    [33, 0, 81, 3, 3, 79, 1, 5, 76, 3, 9, 72, 2, 11, 69, 3],
    [35, 1, 71, 6, 9, 66, 3, 12, 63, 3],
    [35, 0, 59, 5, 10, 59, 1, 11, 62, 1, 12, 63, 3],
  ],
  [
    [28, 0, 52, 2, 3, 55, 1, 5, 59, 1, 8, 58, 1, 10, 57, 2, 13, 55, 2],
    [28, 0, 52, 2, 3, 59, 1, 5, 62, 3, 10, 59, 1, 12, 58, 1, 14, 55, 2],
    [29, 0, 53, 1, 3, 60, 1, 5, 65, 3, 8, 64, 2, 11, 60, 1, 13, 57, 2],
    [35, 0, 54, 2, 3, 59, 1, 5, 63, 1, 6, 66, 2, 8, 69, 4, 13, 66, 1, 14, 63, 2],
    [28, 0, 64, 2, 3, 71, 1, 5, 74, 2, 8, 76, 4, 12, 74, 1, 14, 71, 2],
    [26, 0, 69, 3, 3, 74, 1, 5, 78, 2, 8, 76, 2, 10, 74, 1, 12, 69, 3],
    [36, 0, 67, 2, 3, 72, 1, 5, 76, 2, 8, 79, 2, 10, 76, 2, 12, 72, 2],
    [35, 0, 71, 4, 5, 69, 2, 8, 66, 2, 10, 63, 1, 11, 62, 1, 12, 59, 3],
  ],
  [
    [28, 0, 76, 3, 4, 79, 1, 6, 76, 1, 7, 74, 1, 8, 71, 3, 12, 67, 2, 14, 71, 2],
    [31, 0, 74, 5, 6, 71, 3, 11, 67, 1, 12, 71, 1, 13, 74, 1, 14, 79, 2],
    [33, 1, 76, 2, 4, 72, 1, 6, 69, 2, 8, 67, 1, 10, 69, 2, 13, 72, 2],
    [34, 0, 70, 4, 6, 65, 1, 8, 70, 2, 11, 73, 2, 14, 77, 2],
    [35, 0, 78, 3, 4, 75, 1, 6, 71, 2, 8, 66, 2, 11, 63, 1, 13, 59, 2],
    [36, 0, 60, 2, 2, 64, 1, 4, 67, 2, 6, 72, 1, 7, 71, 1, 8, 72, 5],
    [29, 0, 77, 2, 3, 72, 2, 6, 69, 2, 8, 65, 4, 13, 60, 2],
    [35, 0, 63, 2, 3, 66, 2, 6, 69, 1, 7, 71, 4, 12, 75, 3],
  ],
]
// The junction's music box returns in 12/8 with a galloping bass under the ghost train.
const lanternScore = [
  [38, 0, 69, 3, 4, 72, 2, 6, 74, 5],
  [34, 0, 77, 4, 5, 76, 1, 6, 74, 3, 10, 69, 2],
  [31, 0, 70, 3, 4, 69, 2, 6, 67, 5],
  [33, 0, 64, 4, 5, 67, 1, 6, 69, 2, 9, 73, 2],
  [38, 0, 74, 3, 4, 76, 2, 6, 77, 4, 11, 79, 1],
  [36, 0, 76, 4, 5, 74, 1, 6, 72, 5],
  [34, 0, 70, 2, 3, 74, 2, 6, 77, 2, 9, 81, 2],
  [33, 0, 79, 2, 2, 77, 1, 3, 76, 3, 6, 73, 3, 10, 69, 2],
]
// The departure theme uses the same measure format as the ride. The
// guitar climbs on the offbeats, then leaves a hole for the rails. Its
// second eight bars trade the low pickup for a higher, longer answer.
const departure = [
  [28, 0, 71, 2, 3, 64, 1, 4, 67, 2, 6, 69, 1, 7, 71, 4, 12, 67, 2, 14, 64, 1],
  [28, 0, 62, 1, 1, 64, 5, 9, 59, 1, 10, 62, 2, 13, 64, 2],
  [31, 0, 74, 2, 3, 67, 1, 4, 71, 2, 6, 72, 1, 7, 74, 4, 12, 71, 2, 14, 67, 1],
  [38, 0, 64, 1, 1, 66, 3, 6, 69, 2, 10, 62, 4],
  [33, 0, 72, 2, 3, 69, 2, 6, 64, 1, 7, 69, 3, 11, 72, 1, 12, 76, 3],
  [36, 0, 79, 3, 4, 76, 1, 6, 74, 1, 7, 72, 4, 12, 67, 3],
  [35, 0, 66, 2, 3, 63, 1, 4, 66, 2, 6, 69, 1, 7, 71, 3, 11, 69, 1, 12, 66, 2],
  [35, 0, 63, 5, 6, 59, 1, 7, 63, 2, 12, 59, 1, 14, 62, 1, 15, 63, 1],
  [36, 0, 76, 6, 7, 74, 1, 8, 72, 2, 11, 67, 3],
  [38, 0, 69, 2, 3, 74, 5, 10, 69, 1, 11, 66, 2, 14, 62, 1],
  [28, 0, 64, 3, 4, 67, 1, 6, 71, 1, 7, 76, 5, 13, 74, 2],
  [31, 0, 71, 3, 4, 67, 2, 8, 62, 2, 11, 67, 1, 12, 71, 3],
  [33, 0, 72, 2, 3, 69, 2, 6, 76, 5, 12, 74, 1, 14, 72, 1],
  [36, 0, 71, 1, 1, 72, 4, 7, 67, 3, 11, 64, 1, 12, 60, 2],
  [35, 0, 59, 3, 4, 63, 1, 6, 66, 2, 8, 69, 3, 12, 71, 2, 14, 75, 1],
  [35, 0, 78, 3, 4, 75, 2, 7, 71, 2, 10, 66, 1, 12, 63, 2, 15, 66, 1],
]
const inMenu = (mood) => mood === 'title' || mood === 'gear'
const menuTempo = 144
const railTempi = {
  ...bossTempi,
  shutters: 168,
  midnight: 153,
  junction: 76,
  lantern: 148,
  title: menuTempo,
  gear: menuTempo,
  ride: 148,
  rest: 124,
  boss: 162,
}
const railLevels = {
  shoot: 0.55,
  scatter: 0.7,
  rail: 0.66,
  jump: 0.37,
  land: 0.29,
  hit: 0.32,
  kill: 0.58,
  dash: 0.5,
  kick: 0.89,
  chain: 0.51,
  hurt: 0.72,
  ratchet: 0.65,
  press: 0.76,
  cutout: 0.78,
  warning: 0.46,
  enemy: 0.37,
  slam: 0.75,
  blast: 0.68,
  pickup: 0.4,
  heal: 0.42,
  select: 0.46,
  start: 0.61,
  boss: 0.69,
  win: 0.58,
  lose: 0.63,
  whistle: 0.58,
}
const railGaps = {
  hit: 0.044,
  kill: 0.062,
  blast: 0.08,
  enemy: 0.065,
  chain: 0.045,
  warning: 0.16,
  pickup: 0.067,
  select: 0.035,
  land: 0.075,
  shoot: 0.023,
  scatter: 0.048,
  rail: 0.048,
}

// Only finished sources can relinquish their gain and pan controls. Keep
// the source itself out of the pool. Buffer sources cannot be restarted.
const idleLimit = 32
function disconnectVoice(v) {
  if (v.src) {
    v.src.onended = null
    v.src.disconnect()
    v.src = null
  }
  v.gain.disconnect()
  v.panner?.disconnect()
}

export class Soundtrack {
  constructor() {
    this.ctx = null
    this.music = 0.7
    this.fx = 0.85
    this.active = new Set()
    this.idle = []
    this.last = Object.create(null)
    this.step = 0
    this.rivalProgress = 0
    this.fallen = null
    this.sequence = 0
    this.lineAction = this.lineLayer = 0
    this.lineSteps = []
    this.mood = ''
    this.dipUntil = 0
    this.prepared = prepareRailBank()
    this.queued = []
  }

  unlock() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Context || this.failed) return
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume()?.catch(() => {})
      return
    }
    try {
      const ctx = (this.ctx = new Context())
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {})
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -10
      limiter.ratio.value = 9
      limiter.knee.value = 8
      limiter.attack.value = 0.002
      limiter.release.value = 0.15
      limiter.connect(ctx.destination)
      this.effects = ctx.createGain()
      this.effects.connect(limiter)
      this.band = ctx.createGain()
      this.duck = ctx.createGain()
      this.band.connect(this.duck)
      this.duck.connect(limiter)
      this.guitar = ctx.createGain()
      this.guitar.connect(this.band)
      for (const [delayTime, level, side] of [
        [0.112, 0.24, -0.71],
        [0.232, 0.12, 0.61],
      ]) {
        const tap = ctx.createDelay()
        const send = ctx.createGain()
        tap.delayTime.value = delayTime
        send.gain.value = level
        this.guitar.connect(tap)
        tap.connect(send)
        this.route(send, this.band, side)
      }
      this.band.gain.value = this.music
      this.effects.gain.value = this.fx
      const ready = this.prepared
      this.prepared = null
      if (ready) ready.then((data) => this.install(data)).catch(() => this.disable())
      else this.install()
    } catch {
      this.disable()
    }
  }

  install(data) {
    const { bank, rate } = data || makeRailBank()
    this.bank = Object.create(null)
    for (const [key, pcm] of Object.entries(bank)) {
      const buffer = this.ctx.createBuffer(1, pcm.length, rate)
      buffer.getChannelData(0).set(pcm)
      this.bank[key] = buffer
    }
    for (const sound of this.queued) this.play(...sound)
    this.queued.length = 0
    this.sampler = prepareSources(this)
  }

  disable() {
    // Audio can be blocked in a sandboxed or muted embed.
    for (const v of this.active) disconnectVoice(v)
    this.active.clear()
    for (const v of this.idle) disconnectVoice(v)
    this.idle.length = 0
    this.ctx?.close?.()?.catch(() => {})
    this.failed = true
    this.ctx = this.prepared = this.bank = null
    this.queued.length = 0
  }

  mix(music, fx) {
    if (music === this.music && fx === this.fx) return
    if (Number.isFinite(music)) this.music = Math.max(0, Math.min(1, music))
    if (Number.isFinite(fx)) this.fx = Math.max(0, Math.min(1, fx))
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.band.gain.setTargetAtTime(this.music, t, 0.012)
    this.effects.gain.setTargetAtTime(this.fx, t, 0.012)
  }

  route(node, dest, pan) {
    if (!pan || !this.ctx.createStereoPanner) {
      node.connect(dest)
      return null
    }
    const panner = this.ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    node.connect(panner)
    panner.connect(dest)
    return panner
  }

  channel(dest, volume, pan) {
    // Keep the original bus and channel layout. A centered sound bypasses
    // the panner entirely, which has a different level from pan = 0.
    const stereo = !!(pan && this.ctx.createStereoPanner)
    for (let i = this.idle.length - 1; i >= 0; i--) {
      const v = this.idle[i]
      if (v.dest !== dest || !!v.panner !== stereo) continue
      this.idle[i] = this.idle[this.idle.length - 1]
      this.idle.pop()
      // A short note may have scheduled a ramp, or a scene change may
      // have left a target fade running. End both before the next attack.
      const level = v.gain.gain
      level.cancelScheduledValues(0)
      level.setValueAtTime(volume, this.ctx.currentTime)
      if (stereo) v.panner.pan.value = Math.max(-1, Math.min(1, pan))
      return v
    }
    const gain = this.ctx.createGain()
    gain.gain.value = volume
    const panner = this.route(gain, dest, pan)
    return { gain, panner, dest, src: null, music: dest !== this.effects }
  }

  voice(key, dest, when, volume, pitch = 1, pan = 0, length = Infinity) {
    const ctx = this.ctx
    if (this.active.size >= 64) return
    // Keep the guitar's natural end-of-stream semantics for both delay
    // taps. Other voices can reuse a sampler output once it is ready.
    const src =
      dest === this.guitar || !this.sourceFor ? ctx.createBufferSource() : this.sourceFor(key)
    src.buffer = this.bank[key]
    src.playbackRate.value = pitch
    const v = this.channel(dest, volume, pan)
    const gain = v.gain
    src.connect(gain)
    v.src = src
    this.active.add(v)
    src.onended = () => {
      if (v.src !== src) return
      src.onended = null
      this.active.delete(v)
      src.disconnect()
      v.src = null
      if (this.ctx === ctx && ctx.state !== 'closed' && this.idle.length < idleLimit)
        this.idle.push(v)
      else disconnectVoice(v)
    }
    src.start(when)
    if (length < src.buffer.duration / pitch) {
      gain.gain.setValueAtTime(volume, when + length * 0.77)
      gain.gain.linearRampToValueAtTime(0, when + length)
      src.stop(when + length + 0.002)
    }
  }

  play(name, x = 0, chain = 1, speed = 1) {
    const volume = railLevels[name]
    if (!this.ctx || !this.fx || !Number.isFinite(volume)) return
    if (!this.bank) {
      // Input can beat the worker. Preserve the first cues and the existing
      // voice limit without synthesizing a second copy on the game thread.
      if (this.queued.length < 64) this.queued.push([name, x, chain, speed])
      return
    }
    const now = this.ctx.currentTime
    // Only gun cues carry a gun or path ID in place of the chain count. Keep
    // the original family for mix decisions and unknown ID fallback.
    const gun = name === 'shoot' || name === 'scatter' || name === 'rail'
    const patch = gun && typeof chain === 'string' ? 'shot:' + chain : ''
    const key = this.bank[patch] ? patch : name
    const gap = now - (this.last[key] ?? -10)
    // Let both pilots' distinct mechanisms through, even on one frame.
    // Coalesce echoes, cap two rapid-fire paths at 40 voices/sec total
    // and leave headroom for warnings over simultaneous attacks.
    const spacing = key === name ? railGaps[name] || 0.025 : name === 'shoot' ? 0.05 : 0.085
    if (gap < spacing) return
    this.last[key] = now
    const paired =
      gun &&
      this.lastGun !== key &&
      now - (this.lastGunAt ?? -10) < 0.036 &&
      (key !== name || this.lastGun?.startsWith('shot:'))
    if (gun) {
      this.lastGun = key
      this.lastGunAt = now
    }
    let pitch = name === 'ratchet' ? speed : 1
    if (name === 'chain') {
      const notes = [0, 3, 5, 7, 10, 12, 15, 17, 19]
      pitch = 2 ** (notes[Math.min(8, Math.max(0, (chain | 0) - 1))] / 12)
    } else if (/^(shoot|scatter|rail|land|hit|kill|enemy|blast|kick|dash|slam)$/.test(name)) {
      pitch = 1 + 0.053 * Math.sin(++this.sequence * 2.4)
    }
    // Keep the initial impact, but let each rival supply its own chord.
    // The long warning still plays for a phase change or with music off.
    if (name === 'boss' && this.music && bossScores[this.mood] && this.step < 4) {
      this.voice(name, this.effects, now, volume * 0.52, 1, (Number(x) || 0) * 0.68, 0.22)
      return
    }
    // Keep the first shot at full strength. Only repeated weapon sounds
    // make room for the theme, never enemy warnings, kicks or impacts.
    const line = landscapeScores[this.mood]
    const repeating = gun && gap < 0.65 && this.music && (bossScores[this.mood] || line)
    this.voice(
      key,
      this.effects,
      now,
      volume * (repeating ? (line ? 0.46 : 0.7) : 1) * (paired ? 0.68 : 1),
      pitch,
      (Number(x) || 0) * 0.68,
      repeating && line ? (name === 'shoot' ? 0.17 : 0.26) : undefined,
    )
    if (now >= this.dipUntil && /^(kick|slam|rail|blast|hurt|boss|win|lose)$/.test(name)) {
      const duck = this.duck.gain
      duck.cancelScheduledValues(now)
      const dip = line && (name === 'rail' || name === 'blast') ? 0.22 : 0.49
      duck.setTargetAtTime(1 - dip * this.fx, now, 0.008)
      duck.setTargetAtTime(1, now + 0.085, 0.107)
      this.dipUntil = now + 0.13
    }
  }

  // The scheduler runs ahead of the speakers. Interpolate from the next
  // sixteenth so the menu follows the audible beat even between updates.
  menuPhase() {
    if (!inMenu(this.mood) || !this.music || this.ctx?.state !== 'running') return null
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0) - (this.ctx.baseLatency || 0)
    return Math.max(0, this.step / 4 + ((now - this.next) * menuTempo) / 60) % 1
  }

  landscapeBeat(scene) {
    const line = landscapeScores[this.mood]
    if (!line || line.scene !== scene || !this.music || this.ctx?.state !== 'running') return null
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0) - (this.ctx.baseLatency || 0)
    return Math.max(0, (this.step + (now - this.next) / line.tick) / line.pulse) % 1
  }

  // Retry is a new entrance even when a practice fight restarts in place.
  // Pausing or inspecting the journal keeps the current place in the score.
  restartBoss() {
    this.rival = null
    this.rivalProgress = 0
    this.fallen = null
    if (bossScores[this.mood]) this.mood = ''
  }

  fadeScore(now) {
    for (const v of this.active) {
      if (!v.music) continue
      v.gain.gain.cancelScheduledValues(now)
      v.gain.gain.setTargetAtTime(0, now, 0.012)
      v.src.stop(now + 0.067)
    }
  }

  // Leave the impact and any live warning on their own bus. The two
  // escape grooves can begin under their endings on the very same tick.
  bossFall(id) {
    const mood = 'rival:' + id
    if (!bossScores[mood] || this.fallen === mood) return
    this.fallen = mood
    if (!this.ctx || !this.bank || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (this.mood === mood) this.fadeScore(now)
    if (this.music) playEnding(this, id, now)
  }

  // Called from the game's render loop. Schedule only a little way ahead,
  // never trying to catch up on missing beats after the tab was hidden.
  update(mood, progress) {
    const score = bossScores[mood]
    const line = landscapeScores[mood]
    if (line && Number.isFinite(progress)) this.lineAction = progress
    // Display-only updates can omit progress. A heal shouldn't rewind
    // the arrangement or toggle parts back and forth at a threshold.
    if (score) {
      if (this.rival !== mood) this.rivalProgress = 0
      if (Number.isFinite(progress))
        this.rivalProgress = Math.max(this.rivalProgress, Math.min(1, progress))
    }
    const ctx = this.ctx
    if (!ctx || !this.bank || ctx.state !== 'running') return
    const now = ctx.currentTime
    // The armory joins the current bar. Keep tails, tempo, and the notes
    // already queued while moving between the title and equipment pages.
    if (inMenu(mood) && inMenu(this.mood)) this.mood = mood
    if (this.mood !== mood) {
      // A pause cancels future attacks. Wind back only the queued notes
      // that never reached the speakers, so resuming keeps the phrase.
      const outgoing = landscapeScores[this.mood]
      const previous = outgoing || bossScores[this.mood]
      if (previous) {
        const pending = Math.max(0, Math.ceil((this.next - now) / previous.tick - 1e-7) - 1)
        const heard = Math.max(0, this.step - pending)
        if (outgoing) {
          // Resume in place on pause. A later visit to the same landscape
          // brings back its theme on the next downbeat, not the opening riff.
          this.lineSteps[outgoing.scene] =
            mood === 'pause' ? heard : Math.ceil(heard / outgoing.steps) * outgoing.steps
        } else this.rivalStep = heard
      }
      const escape = mood === 'shutters' || mood === 'midnight'
      if (!escape || this.fallen !== this.mood) this.fadeScore(now)
      if (mood === 'ride') this.step = this.rideStep || 0
      if (line) {
        this.step = this.lineSteps[line.scene] || 0
        if (this.mood !== 'pause') {
          this.lineLayer = 0
          if (!Number.isFinite(progress)) this.lineAction = 0
        }
      }
      if (mood === 'boss') this.step = this.bossStep || 0
      if (score) {
        this.step = this.rival === mood ? this.rivalStep : 0
        this.rival = mood
      }
      if (inMenu(mood) || ['rest', 'junction', 'lantern', 'midnight', 'shutters'].includes(mood))
        this.step = 0
      if (inMenu(mood) || mood === 'dead' || mood === 'victory') {
        this.rideStep = this.bossStep = 0
        this.lineSteps.length = 0
      }
      this.mood = mood
      this.next = now + 0.01
    }
    const tempo = line?.bpm ?? railTempi[mood]
    if (!tempo || !this.music || mood === this.fallen) return
    const tick =
      line?.tick ?? score?.tick ?? (mood === 'lantern' || mood === 'junction' ? 20 : 15) / tempo
    if (this.next < now - 0.055) this.next = now + 0.01
    while (this.next < now + 0.123) {
      this.beat(this.step, Math.max(this.next, now), tick, mood)
      this.step++
      this.next += tick
    }
    if (mood === 'ride') this.rideStep = this.step
    if (mood === 'boss') this.bossStep = this.step
  }

  night(step, t, tick, fight) {
    const pos = step % 12,
      bar = Math.floor(step / 12) % 8,
      [root, ...phrase] = lanternScore[bar]
    const play = (key, vol, pan = 0, n = 0, length = 12) =>
      this.voice(
        key,
        key === 'twang' ? this.guitar : this.band,
        t,
        vol,
        2 ** (n / 12),
        pan,
        tick * length,
      )
    for (let i = 0; i < phrase.length; i += 3) {
      if (phrase[i] !== pos) continue
      const note = phrase[i + 1],
        dur = phrase[i + 2]
      play('glass', fight ? 0.205 : 0.25, 0.15, note - 76, dur + 1.8)
      if (fight) play('twang', 0.21, -0.18, note - 76, dur)
    }
    if (pos === 0 || pos === 6) play('track', 0.145, pos ? -0.3 : 0.3)
    if (!fight) {
      if (pos === 0 || pos === 7) play('mute', 0.13, -0.12, root - 36 + (pos ? 7 : 0), 4)
      return
    }
    if (step % 96 === 0) play('wash', 0.19)
    if ([0, 2, 6, 8].includes(pos)) play('kickDrum', pos % 3 ? 0.24 : 0.37)
    if (pos % 3 === 0 || pos % 3 === 2) play('hat', pos % 3 ? 0.086 : 0.135, 0.41, 1, 0.79)
    if (pos === 3 || pos === 9 || (bar === 7 && pos >= 10))
      play('snare', pos >= 10 ? 0.19 : 0.31, -0.13)
    if ([0, 2, 4, 6, 8, 10].includes(pos))
      play('bass', 0.3, 0, root - 33 + (pos % 6 === 4 ? 7 : 0), 1.92)
    if ([0, 3, 5, 6, 9, 11].includes(pos))
      play('mute', 0.17, -0.33, root - 36 + (pos % 3 ? 7 : 0), 1.7)
  }
  // Strip the lead line out for the escape, leaving room for each warning.
  // Ironsides drives in straight eighths. The clock replies in groups of three.
  escape(step, t, tick, night) {
    const barLength = night ? 12 : 16
    const i = step % barLength,
      bar = Math.floor(step / barLength) % 6
    const root = (night ? [38, 36, 34, 33, 29, 33] : [28, 31, 34, 33, 36, 35])[bar]
    const play = (key, volume, semitones = 0, pan = 0, len = 4) =>
      this.voice(key, this.band, t, volume, 2 ** (semitones / 12), pan, tick * len)
    if (!step) play('wash', 0.2, 2, 0, 9)
    if (night) {
      if (i % 3 === 0) {
        play('track', 0.19, i % 6 ? 8 : 2, i % 6 ? 0.34 : -0.34)
        play('bass', 0.34, root - 33 + (i === 9 ? 7 : 0), 0, 2.55)
        play('glass', 0.23, root + 36 + [0, 7, 12, 3][i / 3] - 76, i % 6 ? -0.24 : 0.24, 4.25)
      }
      if ([0, 5, 6, 10].includes(i)) play('kickDrum', 0.31)
      if (i === 3 || i === 9) play('snare', 0.3, 1, -0.1)
      if (i % 3 === 2) play('hat', 0.13, 2, 0.36, 1)
    } else {
      if (i % 2 === 0) {
        play('bass', 0.31, root - 33 + (i % 8 === 6 ? 7 : 0), 0, 1.73)
        play('track', 0.136, i % 4 === 0 ? 1 : -2, i % 4 ? 0.36 : -0.36)
        play('hat', 0.12, 1, 0.29, 0.93)
      }
      if ([0, 3, 6, 8, 10, 14].includes(i)) play('kickDrum', 0.35)
      if (i === 4 || i === 12 || (i === 15 && bar % 2)) play('snare', 0.33, 2, -0.16)
      if ([0, 3, 6, 8, 11, 13, 15].includes(i)) {
        play('mute', 0.18, root - 36, -0.34, 1.45)
        play('mute', 0.145, root - 29, 0.34, 1.45)
      }
    }
  }
  // Immediate downbeat on Start. The same tune follows the player from
  // title to loadout. Picking equipment adds a second, palm-muted guitar
  // across the stereo field and a high answer on the longer notes.
  departure(step, at, tick, mood) {
    const bar = Math.floor(step / 16) % 32
    const i = step % 16
    const rest = mood === 'rest'
    const gear = mood === 'gear'
    const sparse = rest || (bar >= 16 && bar < 20)
    const line = departure[bar % 16]
    const root = line[0]
    const accent = i % 4 === 0
    const fill = bar % 8 === 7 && i >= 10
    const t = at + (i % 2 ? (rest ? 0.014 : 0.007) : 0)
    const play = (key, vol, note = 0, pan = 0, beats = 12) =>
      this.voice(
        key,
        key === 'twang' ? this.guitar : this.band,
        t,
        vol * (rest ? 0.68 : 0.87),
        2 ** (note / 12),
        pan,
        tick * beats,
      )

    if (i === 0 && bar % 8 === 0 && !sparse) play('wash', 0.18, 1, 0.25)
    if (i === 0 || i === 10) play('track', 0.16, i ? -3 : 0, i ? 0.37 : -0.37)
    if ((sparse ? [0, 6, 11] : bar % 2 ? [0, 3, 8, 10, 14] : [0, 6, 8, 11]).includes(i))
      play('kickDrum', accent ? 0.39 : 0.31)
    if (fill && !rest) {
      if (i !== 11) play('snare', i % 2 ? 0.14 : 0.29, i - 12, -0.13)
    } else if (sparse ? i === 8 : i === 4 || i === 12) {
      play('snare', sparse ? 0.24 : 0.33, 1, -0.12)
    } else if (!sparse && i === 15 && bar % 2) play('snare', 0.106, -2, -0.18)
    if (i % 2 === 0 || (!sparse && i === 13 && bar % 2)) {
      const open = !sparse && i === 14 && bar % 2 === 1
      play('hat', open ? 0.17 : accent ? 0.12 : 0.09, accent ? 0 : 1, 0.31, open ? 2 : 0.64)
    }

    // Kick and bass lock together, then a pickup leads into each next root.
    if ((sparse ? [0, 6, 10, 14] : [0, 3, 6, 8, 11, 14]).includes(i)) {
      const note =
        i === 14
          ? departure[(bar + 1) % 16][0] - 1
          : root + (i === 6 || i === 11 ? 7 : i === 8 && bar % 2 ? 12 : 0)
      play('bass', accent ? 0.34 : 0.285, note - 33, 0, sparse ? 3.6 : accent ? 2.9 : 1.78)
    }
    if (!sparse && (i === 2 || i === 5 || i === 10 || i === 13))
      play('mute', 0.205, root - 36 + (i % 8 === 5 ? 7 : 0), -0.39, 1.35)
    if (gear && (i === 0 || i === 3 || i === 7 || i === 11 || i === 14)) {
      play('mute', 0.173, root - 29, 0.42, i === 7 ? 2.65 : 1.25)
      if (i === 0 || i === 7) play('mute', 0.18, root - 36, -0.39, 2.6)
    }

    for (let j = 1; j < line.length; j += 3) {
      if (line[j] !== i) continue
      const note = line[j + 1],
        length = line[j + 2]
      if (sparse) {
        if (length > 1) play('glass', 0.225, note - 76, 0.19, length + 0.8)
        if (i < 8 || !rest) play('mute', 0.205, note - 60, -0.24, length)
      } else {
        play('twang', length >= 3 ? 0.285 : 0.248, note - 64, 0.1, length * 0.97)
        if (length >= 3 && (gear || bar >= 24)) play('glass', 0.125, note - 64, -0.27, length + 0.6)
      }
    }
  }

  beat(step, at, tick, mood) {
    if (landscapeScores[mood]) return playLandscape(this, landscapeScores[mood], step, at)
    if (bossScores[mood]) return performBoss(this, bossScores[mood], step, at, this.rivalProgress)
    if (inMenu(mood) || mood === 'rest') return this.departure(step, at, tick, mood)
    if (mood === 'midnight' || mood === 'shutters')
      return this.escape(step, at, tick, mood === 'midnight')
    if (mood === 'lantern' || mood === 'junction')
      return this.night(step, at, tick, mood === 'lantern')
    const bar = Math.floor(step / 16),
      pos = step % 16
    const measure = bar % 8,
      section = Math.floor(bar / 8) % 4
    const boss = mood === 'boss'
    const chart = (boss ? 2 : 0) + (section % 2)
    const line = railScore[chart][measure]
    const root = line[0]
    const breakdown = !boss && section === 2 && measure < 4
    const fill = measure === 7 && pos >= 10
    const accent = pos % 4 === 0
    // A little sixteenth-note shuffle, less at high speed.
    const t = at + (pos % 2 ? (boss ? 0.005 : 0.012) : 0)
    const play = (key, vol, pan = 0, pitch = 1, beats = 20) =>
      this.voice(key, key === 'twang' ? this.guitar : this.band, t, vol, pitch, pan, beats * tick)

    if (pos === 0 || pos === 2 || pos === 8 || pos === 10) {
      play('track', 0.117, pos < 8 ? -0.37 : 0.34, accent ? 1 : 0.8)
    }
    if (pos === 0 && measure === 0 && !breakdown) play('wash', 0.23, 0.24)
    const kick = boss ? [0, 3, 6, 8, 11, 14] : bar % 2 ? [0, 3, 6, 10, 14] : [0, 6, 8, 11]
    if (kick.includes(pos) && (!breakdown || pos === 0 || pos === 8)) play('kickDrum', 0.39)
    if (fill) {
      if (pos !== 11)
        play('snare', pos === 10 || pos === 14 ? 0.31 : 0.17, -0.16, 0.91 + (pos - 10) * 0.061)
    } else if (pos === 4 || pos === 12) {
      if (!breakdown) play('snare', 0.34, -0.105)
    } else if (((pos === 7 && bar % 2) || (pos === 15 && measure % 3)) && !breakdown) {
      play('snare', 0.105, -0.11, 0.92)
    }
    if (pos % 2 === 0 || (boss && pos % 4 === 3) || (pos === 13 && bar % 2)) {
      const open = pos === 14 && bar % 2
      play('hat', open ? 0.19 : accent ? 0.124 : 0.095, 0.28, accent ? 0.97 : 1.07, open ? 3 : 0.52)
    }

    const walking = !breakdown
    if (
      (walking ? (boss ? [0, 3, 5, 7, 8, 10, 13, 15] : [0, 3, 6, 8, 11, 14]) : [0, 8]).includes(pos)
    ) {
      const jump = pos === 6 || pos === 7 || pos === 11 ? 7 : pos === 8 && bar % 2 ? 12 : 0
      const nextRoot = railScore[chart][(measure + 1) % 8][0]
      const note = pos >= 14 && measure % 2 ? nextRoot - 1 : root + jump
      play('bass', 0.32, 0, 2 ** ((note - 33) / 12), walking ? (accent ? 2.92 : 1.75) : 6.5)
    }
    if (walking && (boss ? [0, 2, 3, 6, 8, 10, 11, 14] : [2, 5, 10, 13]).includes(pos)) {
      const note = root + 12 + (pos === 5 || pos === 11 ? 7 : 0)
      play('mute', boss ? 0.21 : 0.18, pos < 8 || boss ? -0.41 : 0.36, 2 ** ((note - 48) / 12), 1.6)
      if (boss && accent) play('mute', 0.17, 0.41, 2 ** ((note + 7 - 48) / 12), 2.5)
    }
    if (breakdown && bar % 2 === 0) return
    for (let i = 1; i < line.length; i += 3) {
      if (line[i] !== pos) continue
      const low = !boss && section === 2
      const pitch = 2 ** ((line[i + 1] - 64 - (low ? 12 : 0)) / 12)
      const length = line[i + 2]
      play('twang', length > 2 ? 0.283 : 0.236, 0.12, pitch, length * 0.98)
      if (length >= 3 && (section === 3 || (boss && section % 2))) {
        play('twang', 0.116, -0.31, pitch * 0.501, length)
      }
    }
  }
}
