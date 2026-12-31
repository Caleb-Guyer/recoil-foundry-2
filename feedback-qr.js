// The public pair link fits a version 4-L QR in byte mode. One block
// keeps the symbol small enough for whole pixels on the results screen.
const size = 33

function product(a, b) {
  let n = 0
  while (b) {
    if (b & 1) n ^= a
    b >>= 1
    a = (a << 1) ^ (a & 128 ? 0x11d : 0)
  }
  return n
}

function codewords(text) {
  if (typeof text !== 'string' || text.length > 78 || /[^\x00-\x7f]/.test(text))
    throw new RangeError('Expected up to 78 ASCII bytes for the feedback QR')
  const data = new Uint8Array(100)
  // Four mode bits, eight length bits, payload and four zero stop bits.
  data[0] = 0x40 | (text.length >> 4)
  data[1] = text.length << 4
  for (let i = 0; i < text.length; i++) {
    const byte = text.charCodeAt(i)
    data[i + 1] |= byte >> 4
    data[i + 2] = byte << 4
  }
  for (let i = text.length + 2; i < 80; i++) data[i] = (i - text.length) % 2 ? 0x11 : 0xec

  // Append the twenty Reed-Solomon correction bytes over GF(256).
  const poly = [1]
  let root = 1
  for (let i = 0; i < 20; i++) {
    poly.push(0)
    for (let j = i + 1; j > 0; j--) poly[j] ^= product(poly[j - 1], root)
    root = product(root, 2)
  }
  const work = data.slice()
  for (let i = 0; i < 80; i++)
    for (let j = 1; j <= 20; j++) work[i + j] ^= product(work[i], poly[j])
  data.set(work.subarray(80), 80)
  return data
}

const masks = [
  (x, y) => (x + y) % 2,
  (x, y) => y % 2,
  (x) => x % 3,
  (x, y) => (x + y) % 3,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2,
  (x, y) => (x * y) % 2 + (x * y) % 3,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2,
]

function symbol(data, mask) {
  const rows = Array.from({ length: size }, () => Array(size).fill(null))
  // Three finder squares with separators, then the alignment square.
  for (const [cx, cy, radius] of [[3, 3, 4], [29, 3, 4], [3, 29, 4], [26, 26, 2]]) {
    for (let y = Math.max(0, cy - radius); y <= Math.min(32, cy + radius); y++)
      for (let x = Math.max(0, cx - radius); x <= Math.min(32, cx + radius); x++) {
        const d = Math.max(Math.abs(x - cx), Math.abs(y - cy))
        rows[y][x] = radius === 2 ? d !== 1 : d !== 2 && d !== 4
      }
  }
  for (let i = 8; i < 25; i++) rows[6][i] = rows[i][6] = i % 2 === 0

  // Level L (01) and mask index, protected by a ten-bit BCH remainder.
  const format = (8 + mask) << 10
  let rem = format
  for (let i = 14; i >= 10; i--) if (rem & (1 << i)) rem ^= 0x537 << (i - 10)
  const bits = format ^ rem ^ 0x5412
  for (let i = 0; i < 15; i++) {
    const bit = !!(bits & (1 << i))
    if (i < 8) {
      rows[i < 6 ? i : i + 1][8] = bit
      rows[8][32 - i] = bit
    } else {
      rows[8][i === 8 ? 7 : 14 - i] = bit
      rows[18 + i][8] = bit
    }
  }
  rows[25][8] = true

  // Fill vertical pairs from the lower right, skipping the timing column.
  let up = true, index = 0
  for (let right = 32; right > 0; right -= 2) {
    if (right === 6) right--
    for (let i = 0; i < size; i++) {
      const y = up ? 32 - i : i
      for (let x = right; x >= right - 1; x--) {
        if (rows[y][x] !== null) continue
        const bit = index < 800 && !!(data[index >> 3] & (128 >> (index % 8)))
        rows[y][x] = bit !== (masks[mask](x, y) === 0)
        index++
      }
    }
    up = !up
  }
  return rows
}

// Avoid long stripes, finder-like patterns, solid blocks and uneven contrast.
function penalty(rows) {
  let cost = 0, dark = 0
  for (let i = 0; i < size; i++) {
    for (const vertical of [false, true]) {
      let run = 0, last, bits = 0
      for (let j = 0; j < size; j++) {
        const bit = vertical ? rows[j][i] : rows[i][j]
        run = bit === last ? run + 1 : 1
        last = bit
        if (run >= 5) cost += run === 5 ? 3 : 1
        bits = ((bits << 1) | Number(bit)) & 0x7ff
        if (j >= 10 && (bits === 0x05d || bits === 0x5d0)) cost += 40
        if (vertical) continue
        if (bit) dark++
        if (i && j && rows[i - 1][j] === bit && rows[i][j - 1] === bit && rows[i - 1][j - 1] === bit)
          cost += 3
      }
    }
  }
  return cost + 10 * Math.floor(Math.abs((20 * dark) / (size * size) - 10))
}

// Rows contain booleans, with true for dark. The renderer supplies a
// quiet zone of at least four white modules around the entire symbol.
export function qrRows(text) {
  const data = codewords(text)
  let best, lowest = Infinity
  for (let mask = 0; mask < masks.length; mask++) {
    const rows = symbol(data, mask)
    const cost = penalty(rows)
    if (cost < lowest) {
      best = rows
      lowest = cost
    }
  }
  return best
}
