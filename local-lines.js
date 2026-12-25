import { rect, R } from './ink.js'

const { sin, cos, PI } = Math

function wrap(x, span) {
  return ((x % span) + span) % span
}

// A linen-winged mail plane dips into the valley. The disturbance at
// the tow point takes a little while to travel down the streamer.
function mail(c, d, t, action, pulse) {
  const x = R(wrap(504 - d * 0.137 - t * 41, 870)) - 124
  if (x < -94 || x > 524) return
  const y = R(77 + sin(t * 0.92) * 16 + cos(t * 1.65) * (4 + 6 * action))
  const shade = '#723252',
    red = '#b84249',
    cream = '#ffbd75'

  const prop = R(2 + 5 * Math.abs(sin(t * 22 + 0.8)))
  rect(c, x - 4, y - prop, 1, 2 * prop + 1, shade)
  rect(c, x - 5, y - 1, 5, 3, shade)
  rect(c, x - 1, y - 3, 13, 7, shade)
  rect(c, x, y - 3, 12, 2, red)
  rect(c, x, y - 3, 4, 1, cream)
  rect(c, x + 7, y - 2, 12, 5, shade)
  rect(c, x + 12, y - 2, 17, 4, shade)
  rect(c, x + 17, y - 2, 9, 1, red)
  rect(c, x + 23, y - 5, 6, 5, shade)
  rect(c, x + 25, y - 7, 4, 2, red)
  rect(c, x + 24, y - 5, 5, 1, cream)
  rect(c, x + 20, y, 12, 1, red)
  rect(c, x + 13, y - 5, 3, 3, shade)
  rect(c, x + 12, y - 4, 2, 1, cream)
  // Struts, top wing and landing gear.
  rect(c, x + 3, y - 8, 1, 11, shade)
  rect(c, x + 10, y - 8, 1, 11, shade)
  for (let j = 0; j < 5; j++) rect(c, x + 4 + j, y - 7 + j, 2, 1, red)
  rect(c, x - 1, y - 9, 17, 2, shade)
  rect(c, x, y - 9, 15, 1, cream)
  rect(c, x + 6, y + 3, 1, 4, shade)
  rect(c, x + 5, y + 6, 3, 2, shade)
  rect(c, x + 9, y + 4, 1, 2, shade)
  rect(c, x + 8, y + 5, 3, 2, shade)
  rect(c, x + 1, y + 2, 17, 2, red)
  rect(c, x + 2, y + 3, 16, 1, shade)
  let h = 0
  for (let j = 0; j < 24; j++) {
    const wave = (3 + action * 3) * sin(0.33 * j - 8 * t)
    h = R((j / 26) * (5 + wave + pulse * 2))
    const u = x + 29 + 2 * j
    rect(c, u, y + h, 2, 2, j === 18 || j === 19 ? cream : red)
    rect(c, u, y + h + 2, 2, 1, shade)
  }
  // Both tips stay attached, including at the crest of a large wave.
  rect(c, x + 77, y + h, 4, 1, red)
  rect(c, x + 77, y + h + 2, 3, 1, shade)
}

// The cars run on the actual viaduct deck. Widening squares of steam
// describe a wind-sheared plume over the baggage car.
function creek(c, d, t, action, pulse) {
  const x = wrap(453 - R(d * 0.221) - R(t * 35), 826) - 137
  if (x < -130 || x > 519) return
  const edge = '#214956',
    paint = '#2b6664',
    light = '#f8d89a'
  const alpha = c.globalAlpha
  for (let i = 0; i < 8; i++) {
    const u = (i + ((t * 6) % 1)) / 8
    const px = x + 7 + u * (27 + 28 * u)
    const py = 136 - u * (31 + action * 16 - 14 * u) - sin(18 * u - 3 * t) * u * 5
    const r = R(2 + 6 * u + pulse)
    c.globalAlpha = alpha * (1 - u) * 0.53
    rect(c, px - r, py - r * 0.65, r * 2, r * 1.3, '#e2efb9')
    rect(c, px - r * 0.6, py - r, r * 1.2, r * 2, '#e2efb9')
  }
  c.globalAlpha = alpha
  rect(c, x, 157, 124, 1, edge)
  rect(c, x, 151, 124, 2, edge)
  rect(c, x + 3, 143, 28, 9, edge)
  rect(c, x + 4, 143, 16, 2, paint)
  rect(c, x + 1, 146, 3, 4, edge)
  rect(c, x + 1, 145, 2, 2, light)
  rect(c, x + 5, 138, 4, 6, edge)
  rect(c, x + 4, 137, 6, 2, edge)
  rect(c, x + 13, 141, 4, 2, edge)
  rect(c, x + 20, 139, 11, 7, edge)
  rect(c, x + 18, 138, 15, 2, edge)
  rect(c, x + 22, 141, 3, 4, light)
  rect(c, x + 26, 141, 3, 4, '#86b296')
  rect(c, x + 6, 149, 24, 1, '#d29f62')
  for (let j = 0; j < 3; j++) {
    rect(c, x + 4 + j * 8, 151, 7, 5, edge)
    rect(c, x + 5 + j * 8, 155, 5, 2, edge)
  }
  rect(c, x + 7 + cos(12 * t), 154 + sin(12 * t), 17, 1, '#679287')
  for (let j = 0; j < 3; j++) {
    const u = x + 35 + j * 31
    rect(c, u, 141, 27, 12, edge)
    rect(c, u + 2, 140, 23, 1, paint)
    rect(c, u + 1, 142, 25, 6, paint)
    rect(c, u + 1, 149, 25, 1, '#ce9361')
    rect(c, u + 2, 153, 6, 3, edge)
    rect(c, u + 19, 153, 6, 3, edge)
    for (let k = 0; k < 6; k++) {
      const lit = (k * 7 + j * 4) % 5 < 2
      rect(c, u + 2 + k * 4, 143, 3, 4, lit ? light : '#80a893')
    }
  }
}

// Both directions of the lift follow the same parabola as ropeway().
// The uphill cabin passes behind the downhill one at each crossing.
function lift(c, d, t, action, pulse) {
  const shift = R(d * 0.221)
  const travel = R(t * 17)
  for (let car = 0; car < 4; car++) {
    const lane = car >= 2
    // Stagger the pairs, so the crossings happen at different towers.
    const u = lane ? 199 - travel + (car % 2) * 279 : 57 + travel + (car % 2) * 227
    const q = wrap(u, 256) / 256
    const y = 89 + lane * 3 + R(132 * q * (1 - q))
    const edge = lane ? '#34467b' : '#486699'
    const paint = lane ? '#a95564' : '#6082bd'
    const lean = R(sin(t * 3 + car * 1.83) * (0.7 + action))
    for (let a = wrap(u - 39 - shift + 14, 512) - 14; a < 526; a += 512) {
      const x = a + lean
      rect(c, a - 3, y - 1, 7, 2, edge)
      rect(c, a - 1, y, 3, 5, edge)
      rect(c, x - 1, y + 4, 3, 4, edge)
      rect(c, x - 9, y + 7, 19, 2, edge)
      rect(c, x - 8, y + 8, 17, 10, edge)
      rect(c, x - 7, y + 18, 15, 1, edge)
      rect(c, x - 8, y + 7, 16, 1, '#cae5ff')
      rect(c, x - 7, y + 14, 15, 3, paint)
      rect(c, x - 6, y + 15, 10, 1, lane ? '#f4b488' : '#91bce3')
      for (let j = -1; j <= 1; j++) {
        const lit = lane && j === (car % 2) - 1
        rect(c, x + j * 5 - 2, y + 9, 4, 4, lit ? '#fbe0ac' : '#9cbbdf')
      }
      rect(c, x - 6, y + 11, 2, 2, edge)
      rect(c, x + 3, y + 12, 4, 1, edge)
      if (lane) {
        // The skis on the rear rack catch glints of light as the car swings.
        rect(c, x + 9, y + 5, 1, 15, edge)
        rect(c, x + 11, y + 6, 1, 14, edge)
        rect(c, x + 8, y + 14, 5, 2, edge)
        rect(c, x + 9, y + 6 + pulse * 6, 1, 2, '#d7f3ff')
      }
    }
  }
}

// An illuminated sky ferry patrols the night shift. Copper bands hold
// the gas cells and the observation deck lights up in waves.
function ferry(c, d, t, action, pulse) {
  const x = R(wrap(256 + t * 44 - d * 0.113, 795)) - 94
  if (x > 530 || x < -77) return
  const y = R(63 + sin(t * 0.83) * (6 + action * 6))
  const hull = '#54285f',
    panel = '#8b3d73',
    glow = '#dd778f'
  const rotor = R(1 + Math.abs(sin(t * 18 + 0.7)) * 5)
  rect(c, x - 5, y - rotor, 2, 2 * rotor + 1, panel)
  rect(c, x - 4, y - 1, 12, 3, hull)
  for (let i = 0; i < 5; i++) {
    rect(c, x + i * 3, y - 13 + 2 * i, 5, 12 - i, panel)
    rect(c, x + i * 3, y + 2 - i, 5, 11 - 2 * i, panel)
    rect(c, x + i * 3, y - 13 + 2 * i, 4, 1, glow)
  }
  for (let j = -11; j <= 11; j++) {
    const radius = R(34 * Math.sqrt(1 - (j / 11.5) ** 2))
    rect(c, x + 36 - radius, y + j, 2 * radius, 1, j <= -10 ? glow : j < -3 ? panel : hull)
  }
  rect(c, x + 17, y - 7, 39, 2, '#b2547f')
  for (let i = 0; i <= 5; i++) {
    const u = x + 11 + 10 * i
    const h = i === 0 || i === 5 ? 7 : 10
    rect(c, u, y - h, 2, 2 * h, panel)
    rect(c, u, y - h, 1, h - 3, glow)
  }
  rect(c, x + 6, y - 2, 61, 1, glow)
  rect(c, x + 11, y + 5, 50, 1, panel)
  for (let j = 0; j < 5; j++) {
    const col = j === R(pulse * 4) ? '#fbb088' : '#b2547f'
    const u = x + 14 + j * 10
    rect(c, u, y, 6, 1, col)
    rect(c, u, y + 2, 6, 1, col)
  }
  rect(c, x + 67, y - 3, 3, 6, panel)
  rect(c, x + 69, y - 1, 2, 2, glow)
  rect(c, x - 6, y - 1, 3, 2, glow)
  rect(c, x + 19, y + 9, 34, 4, hull)
  rect(c, x + 22, y + 13, 27, 3, hull)
  rect(c, x + 23, y + 16, 24, 1, panel)
  for (let i = 0; i < 6; i++)
    rect(c, x + 24 + 4 * i, y + 12, 3, 2, (i + R(2 * action)) % 3 ? '#ffae86' : glow)
  rect(c, x + 32, y - 15, 1, 5, hull)
  rect(c, x + 32, y - 16, 1, 1, pulse > 0.65 ? '#ffc78f' : glow)
}

export function localLines(c, scene, d, t, action = 0, beat = null) {
  const pulse = beat == null ? 0 : (1 + cos(beat * 2 * PI)) * 0.5
  if (scene === 0) mail(c, d, t, action, pulse)
  if (scene === 1) creek(c, d, t, action, pulse)
  if (scene === 2) lift(c, d, t, action, pulse)
  if (scene === 3) ferry(c, d, t, action, pulse)
}
