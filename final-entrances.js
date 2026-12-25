import { rect, line, disk, R, clamp, gold, cream, dark } from './ink.js'

const { PI, cos, sin } = Math
function rise(p, begin, end) {
  const u = clamp((p - begin) / (end - begin), 0, 1)
  return u * u * (3 - 2 * u)
}

// The headlamp crosses the bridge before the boiler comes into view.
// Late braking carries the pilot wheel past the end of the platform.
export function ironsides(c, e, p, draw) {
  const rush = rise(p, 0.04, 0.51),
    brake = rise(p, 0.39, 0.64),
    settle = rise(p, 0.54, 0.9)
  const x = R(e.x + 160 * (1 - rush) - 97 * (rush - settle))
  const lurch = sin(PI * brake),
    wheels = e.y + 42
  const y = e.y - R(3 * lurch)
  const light = rise(p, 0, 0.24) * (1 - rise(p, 0.53, 0.76))
  const lens = x - 26
  if (light) {
    c.save()
    c.globalAlpha = light
    for (let j = -49; j <= 49; j++) {
      const size = R((1 - Math.abs(j) / 50) * 395)
      rect(c, lens - 400, y - 11 + j, size, 1, '#ffc05526')
      if (Math.abs(j) < 16)
        rect(c, lens - 310, y - 11 + j, R(310 * (1 - Math.abs(j) / 16)), 1, '#ffdb8b27')
    }
    for (let i = 0; i < 19; i++) {
      const q = (i * 0.723 + p * 1.9) % 1
      rect(
        c,
        lens - 340 * q,
        y - 13 + (((i * 17) % 63) - 31) * q,
        2 + (i % 7),
        1,
        i % 3 ? gold : cream,
      )
    }
    c.restore()
  }
  draw(x, y, { wind: lurch * 0.86, open: lurch, speed: sin(PI * rush) * 1.55 })
  if (light) {
    c.save()
    c.globalAlpha = light
    disk(c, lens, y - 11, 18, '#ffd74b47')
    rect(c, lens - 33, y - 12, 60, 2, cream)
    rect(c, lens, y - 25, 1, 28, cream)
    c.restore()
  }
  // Steel curls peel off the brake shoes and bounce once on the rail.
  for (let i = 0; i < 39; i++) {
    const q = (p - 0.29 - 0.31 * ((i * 0.613) % 1)) / 0.28
    if (q < 0 || q > 1) continue
    const dx = 18 + (i % 8) * 7
    const sx = x - 36 + (i % 3) * 39 - q * dx
    const sy = wheels - 1 - ((i % 9) * 2 + 6) * (1 - q) * Math.abs(sin(q * PI * 1.6))
    line(
      c,
      sx,
      sy,
      sx + R((1 - q) * 6),
      sy + cos(q * 7) * 2,
      q < 0.31 ? cream : q < 0.68 ? gold : '#f76a33',
    )
  }
  for (let side of [-1, 1])
    for (let i = 0; i < 11; i++) {
      const q = (p - 0.48 - (i % 4) * 0.033) / 0.37
      if (q <= 0 || q >= 1) continue
      const radius = R((6 + 2 * (i % 5)) * sin(PI * q))
      const sx = x + side * (26 + q * (78 + (i % 4) * 10)),
        sy = wheels - 10 - q * q * (23 + i * 3) - 6 * sin(i * 3)
      if (radius < 1) continue
      disk(c, sx, sy, radius, '#a3adc6')
      disk(c, sx, sy - 2, R(radius * 0.78), '#f6e5d3')
      rect(c, sx - radius * 0.4, sy - radius, radius * 0.7, 2, cream)
    }
}

export function spirit(c, x, y, size) {
  disk(c, x, y, size + 5, '#60fff329')
  disk(c, x, y, size + 1, dark)
  rect(c, x - size, y - size, 2 * size + 1, size * 2 + 1, '#30bec7')
  rect(c, x - size + 1, y - size + 1, size * 2 - 1, size * 2 - 1, '#adffde')
  rect(c, x - 1, y - size + 1, 3, size * 2 - 1, cream)
  for (const dir of [-1, 1]) rect(c, x - size - 2, y + dir * size - 1, size * 2 + 5, 2, dark)
  rect(c, x - 1, y + size, 2, 4, gold)
}

// Three procession lanterns thread between the cars. When the last wick
// meets the others, the dragon unwinds from their combined flame.
export function lastLantern(c, e, p, draw) {
  const wake = rise(p, 0.36, 0.6),
    settle = rise(p, 0.54, 0.92)
  const x = R(e.x - 43 * (1 - settle)),
    y = R(e.y + 29 * (1 - settle) - 48 * sin(PI * settle))
  const halo = sin(PI * rise(p, 0.14, 0.88))
  if (halo > 0) {
    for (let k = 4; k >= 1; k--) disk(c, x, y, R((28 + 15 * k) * halo), '#65ffe416')
    for (let i = 0; i < 17; i++) {
      const a = (i * PI * 2) / 17 + p * 2.7
      const rad = R(halo * 96)
      const dx = cos(a) * rad,
        dy = sin(a) * rad
      line(
        c,
        x + dx * 0.87,
        y + dy * 0.87,
        x + dx,
        y + dy,
        i % 2 ? '#6fe0d7' : '#98bbf2',
        i % 3 ? 1 : 2,
      )
    }
  }
  if (wake < 1)
    for (let j = 0; j < 3; j++) {
      const a = (j * PI * 2) / 3 + p * PI * 3.6
      const rad = (1 - rise(p, 0.1, 0.47)) * 86
      const size = R((1 - wake) * 5)
      if (size < 1) continue
      for (let k = 1; k < 11; k++) {
        const u = a - k * 0.08
        const vx = x + cos(u) * rad,
          vy = y + sin(u) * rad
        rect(c, vx, vy, 2, 2, k > 5 ? '#ab8ec2' : '#97fff1')
      }
      spirit(c, R(x + rad * cos(a)), R(y + rad * sin(a)), size)
    }
  if (wake > 0) {
    c.save()
    c.globalAlpha *= wake
    draw(x, y)
    c.restore()
  }
  for (let i = 0; i < 27; i++) {
    const q = (p - 0.4 - (i % 7) * 0.017) / 0.47
    if (q < 0 || q >= 1) continue
    const phi = i * 2.39 + q * 1.17
    const sx = x + cos(phi) * q * 139,
      sy = y + sin(phi) * q * 104 - q * 22
    const length = R(5 * (1 - q))
    if (length < 1) continue
    rect(c, sx - length, sy, length * 2 + 1, 1, '#86ffee')
    rect(c, sx, sy - length, 1, length * 2 + 1, cream)
  }
}
