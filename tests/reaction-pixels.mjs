// Detached 512 x 288 playfield. Uint32 pixels are little-endian RGBA.
// Sample the cuff, lace, heel, toe and split sole. Ignore both HUD strips.
export function boots(pixels, scale = 1, windup = false) {
  const mint = 0xffcdf449, gold = 0xff47bcff, dark = 0xff2c1317, cream = 0xffd4f5ff
  const matches = [], s = scale, row = 512 * s
  for (let i = 512 * 28; i < (258 - 9 * s) * 512; i++) {
    const color = pixels[i]
    if (color !== mint && color !== gold && !(windup && color === cream)) continue
    const x = i % 512
    if (x < 1 || x >= 512 - 11 * s) continue
    if (pixels[i - 1] === dark && pixels[i + 6 * s] === color &&
        pixels[i + 7 * s] === dark && pixels[i + 3 * row + 4 * s] === cream &&
        pixels[i + 7 * row + 11 * s] === color &&
        pixels[i + 9 * row] === cream && pixels[i + 9 * row + 10 * s] === cream) {
      matches.push({ x: x + 5 * s, y: Math.floor(i / 512) + 5 * s, ready: color === mint, lifted: color === cream })
      i += 512 * (s - 1)
    }
  }
  return matches
}

export function nearest(pilots, point) {
  const distance = p => Math.hypot(point.x - p.x, point.y - p.y)
  return pilots.reduce((a, b) => distance(a) <= distance(b) ? a : b)
}
