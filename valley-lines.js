import { rect as r, R } from './ink.js'

const { PI, cos, sin } = Math
const tau = 2 * PI

// A complete silhouette (including trails) has to clear the margin
// before the next copy wraps in. Handles negative scroll positions too.
function drift(x, span, margin) {
  return R((((x + margin) % span) + span) % span) - margin
}

// Iron Hollow. The counterweight runs down the opposite side of the
// winding gear as a cage full of glowing ore comes up from the shaft.
function shaft(c, x, t, action, pulse) {
  const rail = '#30345a',
    iron = '#3b5271',
    shine = '#508299'
  const rise = R(32 * sin(t * 1.27))
  const y = 110 + rise,
    weight = 103 - rise
  r(c, x - 20, 53, 4, 124, iron)
  r(c, x + 18, 53, 4, 124, rail)
  r(c, x + 20, 53, 2, 124, shine)
  r(c, x - 19, 53, 1, 124, shine)
  for (let i = 0; i < 4; i++) {
    r(c, x - 24, 54 + i * 35, 10, 2, rail)
    r(c, x + 16, 54 + i * 35, 10, 2, rail)
  }
  r(c, x - 26, 49, 53, 6, rail)
  r(c, x - 26, 49, 53, 2, shine)
  r(c, x - 4, 45, 13, 1, shine)
  // The two outer strands meet the guide wheels tangentially.
  for (let i = 0; i < 2; i++) {
    const hub = x - 4 + i * 13
    r(c, hub - 3, 46, 7, 6, rail)
    r(c, hub - 2, 45, 5, 8, rail)
    r(c, hub - 2, 47, 5, 4, shine)
    r(c, hub + R(sin(rise * 0.29)), 48 + R(cos(rise * 0.29)), 2, 2, rail)
  }
  r(c, x - 7, 49, 1, y - 49, rail)
  r(c, x + 12, 49, 1, weight - 49, rail)
  r(c, x + 9, weight, 7, 15, rail)
  r(c, x + 13, weight + 2, 2, 11, shine)
  r(c, x - 17, y, 23, 20, rail)
  r(c, x - 15, y + 3, 19, 12, iron)
  r(c, x - 14, y + 5, 17, 8, '#d17f58')
  r(c, x - 14, y + 9 - R(action * pulse * 3), 17, 4 + R(action * pulse * 3), '#fac06d')
  for (let i = 0; i < 4; i++) r(c, x - 14 + i * 5, y + 3, 2, 12, rail)
  r(c, x - 18, y + 17, 25, 2, shine)
  r(c, x - 28, 163, 59, 15, rail)
  r(c, x - 31, 160, 65, 3, shine)
  for (let k = 0; k < 4; k++) r(c, x - 18 + k * 10, 167, 6, 3, '#cc775a')
}
function hollow(c, d, t, action, pulse) {
  const x = drift(226 - R(d * 0.14), 535, 36)
  shaft(c, x, t, action, pulse)
  if (x < 13) shaft(c, x + 535, t, action, pulse)
  // Four roost mates rise, bank and fold their wings in staggered time.
  for (let i = 0; i < 4; i++) {
    const a = drift(553 - d * 0.126 - t * 47 + i * 18, 735, 16)
    if (a > 519 || a < -8) continue
    const b = R(86 + sin(t * 2.4 - i) * 7 + cos(i * 5 + t) * (9 + 8 * action))
    const flap = R(3 * sin(t * 15 - i * 2))
    r(c, a - 2, b, 5, 2, '#2b244d')
    r(c, a - 1, b + 2, 2, 2, '#2b244d')
    for (let dir = -1; dir <= 1; dir += 2) {
      r(c, a + dir * 3 - 1, b + R(flap * 0.4), 3, 2, '#2b244d')
      r(c, a + dir * 5 - 1, b + flap, 3, 2, '#2b244d')
      r(c, a + dir * 7, b + flap, 1, 1, '#2b244d')
    }
  }
}

// Whitecaps. The scalloped paddle and hull share the swell, while
// individual curls of steam and foam break away into the lee.
function ferry(c, d, t, action, beat) {
  const x = drift(282 - d * 0.127 - t * 27, 733, 116)
  if (x > 567 || x < -113) return
  const y = R(184 + sin(t * 2.6) * (1.4 + action))
  const hull = '#387795',
    dark = '#336187',
    trim = '#fbf5c7',
    roof = '#ce7771'
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.57 + i / 6) % 1
    const a = x + 9 + R(u * (44 + action * 16)),
      b = y - 33 - R(u * 20)
    const w = R((3 + action * 2) * sin(u * PI))
    if (w < 1) continue
    r(c, a - w - 1, b - w + 1, 2 * w + 4, 2 * w - 1, '#a6dbd8')
    r(c, a - w, b - w, 2 * w + 1, w, trim)
  }
  for (let i = 0; i < 7; i++) {
    const q = (t * 0.82 + i * 0.145) % 1
    r(c, x + 25 + q * 68, y + 1 + sin(PI * q * 3 + i) * 3, 14 - 9 * q, 1, i % 2 ? '#a3e8e1' : trim)
  }
  r(c, x - 15, y - 33, 1, 26, dark)
  r(c, x - 15, y - 32, 10, 3, roof)
  r(c, x - 6, y - 32 + sin(t * 7), 5, 3, roof)
  r(c, x + 4, y - 33, 9, 15, dark)
  r(c, x + 4, y - 30, 9, 5, roof)
  r(c, x + 3, y - 34, 11, 3, hull)
  r(c, x - 10, y - 22, 29, 12, trim)
  r(c, x - 12, y - 23, 32, 2, roof)
  for (let i = 0; i < 5; i++) r(c, x - 8 + 5 * i, y - 19, 3, 4, hull)
  r(c, x - 22, y - 13, 51, 9, trim)
  r(c, x - 24, y - 14, 56, 2, roof)
  for (let i = 0; i < 9; i++) r(c, x - 20 + i * 5, y - 11, 3, 4, hull)
  r(c, x - 34, y - 6, 67, 3, dark)
  r(c, x - 30, y - 3, 59, 3, hull)
  r(c, x - 26, y, 54, 1, dark)
  r(c, x - 7, y - 8, 15, 8, dark)
  r(c, x - 5, y - 10, 11, 10, dark)
  r(c, x - 3, y - 11, 7, 11, dark)
  for (let k = 0; k < 6; k++) {
    const a = ((k - beat) * tau) / 6
    r(c, x + R(cos(a) * 5) - 1, y - 5 + R(sin(a) * 5), 3, 2, roof)
  }
  r(c, x - 1, y - 5, 3, 3, trim)
  for (let i = 0; i < 4; i++) {
    const z = (i * 0.25 + t * 1.4) % 1
    r(c, x - 34 + z * 47, y + 1 - sin(z * PI) * 3, 6 + action * 3, 1, trim)
    r(c, x - 21 + z * 26, y + 4 + (i % 2) * 3, 9, 1, hull)
  }
}

// The Kilns. Drive the ram right onto the downbeat. Higher pressure
// increases its travel, flattens the billet and throws a fan of scale.
function press(c, d, action, beat) {
  const x = drift(316 - R(d * 0.221), 512, 54)
  forge(c, x, action, beat)
  if (x < 55) forge(c, x + 512, action, beat)
}
function forge(c, x, action, beat) {
  const shade = '#492039',
    steel = '#792840',
    light = '#ae3942'
  const hot = '#ff9540',
    glow = '#ffce5f'
  const lift = sin(PI * beat)
  const y = 164 - R(lift * lift * (23 + 16 * action))
  for (let i = -1; i <= 1; i += 2) {
    const a = x + i * 32
    r(c, a - 6, 105, 12, 106, shade)
    r(c, a - 4, 106, 8, 104, steel)
    r(c, a - 4, 109, 2, 101, light)
    for (let j = 0; j < 4; j++) {
      r(c, a - 8, 126 + j * 22, 16, 4, shade)
      r(c, a - 7, 126 + j * 22, 14, 1, light)
    }
  }
  r(c, x - 13, 95, 27, 20, shade)
  r(c, x - 10, 96, 21, 10, steel)
  r(c, x - 12, 95, 24, 2, light)
  r(c, x - 45, 103, 90, 14, shade)
  r(c, x - 43, 103, 86, 3, light)
  r(c, x - 38, 108, 76, 4, steel)
  for (let i = 0; i < 7; i++) r(c, x - 32 + i * 10, 108, 3, 2, hot)
  r(c, x - 8, 116, 16, y - 116, shade)
  r(c, x - 5, 116, 10, y - 116, light)
  r(c, x + 3, 116, 3, y - 116, steel)
  r(c, x - 21, y - 9, 42, 10, shade)
  r(c, x - 17, y - 6, 34, 5, steel)
  // Recess the glints in the die so its edge never reads as a platform.
  r(c, x - 22, y, 44, 3, light)
  for (let i = -1; i <= 1; i++) r(c, x - 3 + i * 12, y, 6, 2, hot)
  r(c, x - 19, 173, 38, 41, shade)
  r(c, x - 24, 173, 48, 5, steel)
  r(c, x - 23, 173, 46, 1, light)
  const spread = R(5 * (1 - lift))
  r(c, x - 14 - spread, 164 + spread * 0.6, 28 + spread * 2, 9 - spread * 0.6, hot)
  r(c, x - 13 - spread, 166 + spread * 0.6, 26 + spread * 2, 6 - spread * 0.6, glow)
  if (beat < 0.55)
    for (let j = 0; j < 12; j++) {
      const u = beat / 0.55,
        b = (j % 2 ? 1 : -1) * (17 + u * (23 + (j % 5) * 4))
      const h = (4 + (j % 4) * 4) * (1 + action * 0.6)
      r(c, x + b, 167 - sin(u * PI) * h + u * u * 11, 3 - u * 2, 1, u > 0.32 ? hot : glow)
    }
}

// Rose Valley. A paper balloon festival drifts past the temple roofs.
// Each basket carries its own burner, lifting in and out of the light.
function valley(c, d, t, action, pulse) {
  for (let i = 0; i < 3; i++) {
    const x = drift(140 + i * 98 + (i === 2 ? 124 : 0) - d * (0.072 + i * 0.021) + t * 2, 642, 26)
    const edge = R(sizes[i] * 16)
    if (x >= 512 + edge || x < -edge) continue
    const y = R(72 + sin(t * 0.6 + i) * 8 + (i === 1 ? 23 : 0) + cos(i + t * 0.39) * 9 - action * 7)
    const lift = (0.5 + 0.5 * sin(i + t * 1.1)) * (0.67 + 0.33 * pulse)
    balloon(c, x, y, i, lift)
  }
}

const envelopes = [
  [4, 7, 9, 11, 11, 10, 8, 6, 4, 3],
  [3, 5, 7, 8, 7, 6, 4, 2],
  [5, 10, 13, 16, 17, 18, 17, 15, 13, 10, 7, 5],
]
const sizes = [0.7, 0.53, 1.12]

function balloon(c, x, y, index, lift) {
  const blue = index === 1
  const s = sizes[index],
    halves = envelopes[index]
  const trim = blue ? '#665b8e' : '#a44a63'
  const ink = blue ? '#444776' : '#743e62'
  const lit = blue ? '#c0b5cd' : '#ffaf84'
  const top = R(y - 15 * s)
  const a = R(y + 17 * s)
  let b = top
  for (let i = 0; i < halves.length; i++) {
    const h = R(top + ((i + 1) * (a - top)) / halves.length) - b
    const w = halves[i],
      part = R(w * 0.66)
    r(c, x - w, b, w * 2 + 1, h, ink)
    r(c, x - part, b, part * 2 + 1, h, trim)
    r(c, x - part + 1, b, R(w * 0.52), h, lit)
    if (s > 1 && i > 0 && i < 5) r(c, x + R(w * 0.35), b, 2, h, '#f68d78')
    b += h
  }
  const rim = halves[halves.length / 2 - 1]
  r(c, x - rim, y - 1 - 2 * s, rim * 2 + 1, 2 * s, '#ffcb93')
  if (s > 1) r(c, x - rim, y - 1, rim * 2 + 1, s, trim)
  const mouth = R(s * 4)
  r(c, x - mouth - 1, a - 1, mouth * 2 + 3, 2, ink)
  r(c, x - mouth, a, 1, 7 * s, ink)
  r(c, x + mouth, a, 1, 7 * s, ink)
  r(c, x - mouth - 1, a + R(6 * s), mouth * 2 + 3, 4 * s, ink)
  r(c, x - mouth, a + R(7 * s), mouth + 1, 2, trim)
  if (lift > 0.3) {
    r(c, x - 1, a - 2, 3, 3, lit)
    r(c, x, a - 4 * lift, 1, 5 * lift, '#ffe4aa')
  }
}

export function valleyLines(c, scene, d, t, action, beat) {
  const phase = beat ?? (t * 1.83) % 1
  const pulse = (1 - phase) ** 3
  if (scene === 4) hollow(c, d, t, action, pulse)
  else if (scene === 5) ferry(c, d, t, action, phase)
  else if (scene === 6) press(c, d, action, phase)
  else if (scene === 7) valley(c, d, t, action, pulse)
}
