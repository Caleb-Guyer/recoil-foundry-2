import { canvas, rect as r, random, R } from './ink.js'
import { landscapes as prizes } from './prize-skies.js'
import { cosmicSkies } from './cosmic-skies.js'
import { spiritSkies } from './spirit-skies.js'

const landscapes = { ...prizes, ...cosmicSkies, ...spiritSkies }

// The canyon and sky share a single static plate. Develop that plate once
// per light setting so the moving locomotive, pilot and signs keep their inks.
const lights = [
  null,
  '0b1023 141a35 1d244d 303574 524e99 7575bb 74a1d3 a7d7ea e6fbff',
  '0b1428 191835 2d2157 443587 30539e 167f9a 33b8a1 8eeac5 ecfff0',
  '19458a 256ab8 389bd9 4cbde4 73d9ef 96e5f7 b7effa fcebbc fffff0',
].map(row => row && row.split(' ').map(hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))))
const cache = new WeakMap()
function illuminate(c, scene, sky, canyon) {
  c.drawImage(scene, 0, 0)
  const plate = c.getImageData(0, 0, scene.width, scene.height)
  const d = plate.data, stops = lights[sky]
  const ramp = Array.from({ length: 256 }, (_, i) => {
    const a = Math.min(8, i / 30), j = Math.min(7, Math.floor(a))
    return stops[j].map((v, k) => v + (stops[j + 1][k] - v) * (a - j))
  })
  const pits = [[-22, -25, 9], [-31, -11, 5], [-10, -31, 3], [27, 18, 12], [11, 29, 5]]
  for (let i = 0; i < d.length; i += 4) {
    let value = (d[i] * 3 + d[i + 1] * 4 + d[i + 2]) >> 3
    if (sky === 1 && d[i] === 255 && d[i + 1] === 243 && d[i + 2] === 186) {
      const x = (i / 4) % scene.width - 345, y = Math.floor(i / 4 / scene.width) - 155
      if (x * x + y * y > 49 * 49) value = 223
      for (const [px, py, size] of pits)
        if ((x - px) ** 2 + (y - py) ** 2 <= size * size) value = y < py - size / 2 ? 208 : 221
    }
    const rgb = ramp[value]
    d[i] = rgb[0]
    d[i + 1] = rgb[1]
    d[i + 2] = rgb[2]
  }
  c.putImageData(plate, 0, 0)
  if (sky === 3) {
    // The ochre rock faces stay warm in full daylight.
    c.translate(0, 64)
    canyon(c)
    return
  }
  const pick = random(127)
  if (sky === 2) {
    for (let j = 0; j < 2; j++) {
      for (let x = 0; x < scene.width; x += 2) {
        const y = R(67 - 26 * j + 24 * Math.sin(x / 77 + j) + 8 * Math.cos(x / 27))
        const height = R(42 + 17 * pick() + 18 * Math.sin(x / 26))
        const light = c.createLinearGradient(0, y - height, 0, y)
        light.addColorStop(0, '#9562ff00')
        light.addColorStop(0.75, '#49ffe743')
        light.addColorStop(1, '#7bffc9a8')
        r(c, x, y - height, 2, height, light)
      }
    }
  }
  for (let i = 0; i < 134; i++) {
    const x = R(pick() * scene.width), y = R(pick() * 140)
    if ((x - 345) ** 2 + (y - 155) ** 2 < 58 * 58) continue
    r(c, x, y, 1, 1, i % 5 ? '#defaff88' : '#fff5d6')
  }
}

export function backdrop(scene, sky, canyon) {
  const art = landscapes[sky]
  if (!lights[sky] && !art) return scene
  if (!cache.has(scene)) cache.set(scene, [])
  const plates = cache.get(scene)
  return (plates[sky] ??= canvas(scene.width, scene.height, c => {
    if (!art) return illuminate(c, scene, sky, canyon)
    c.translate(0, 64)
    art[0](c)
  }))
}

export function movingSky(c, sky, t, framing = 0) {
  const art = landscapes[sky]
  if (!art) return false
  art[1](c, t, framing)
  return true
}

// A few glints above the horizon stay fixed to the sky through the camera pan.
export function tintSky(c, sky, t, wide) {
  if (sky !== 1 && sky !== 2) return
  for (let i = 0; i < 10; i++) {
    const x = 222 + i * 43 - R(202 * wide)
    const y = (i * 37 % 70) - 39 + R(62 * wide)
    const size = R(2 * Math.cos(t * 2 + i * 4))
    if (size < 1) continue
    r(c, x, y - size, 1, size * 2 + 1, '#b8edfe')
    r(c, x - 1, y, 3, 1, '#fffcec')
  }
}
