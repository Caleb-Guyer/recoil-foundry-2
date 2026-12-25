import { rect as box, line, disk, canvas, R } from './ink.js'
import { spriteSheet, stamp } from './sprite-sheet.js'

// Every car fits the same two bogies. The engine, scenery and camera move
// independently: the load doesn't slide under the player's feet.
const soot = '#110e20',
  ink = '#17132c',
  coal = '#272139'
const iron = '#373047',
  blue = '#4d4860',
  steel = '#706477'
const dim = '#604054',
  cream = '#fff3bd',
  honey = '#ffc562',
  rust = '#a44d42'
// Reflected light on the vertical faces, in scene order.
const liveries = [
  ['#623546', '#a55445', '#d8895e'],
  ['#334354', '#43656c', '#95a48e'],
  ['#31375d', '#516085', '#90acc8'],
  ['#482d54', '#82496d', '#bd7487'],
  ['#533044', '#844344', '#b26443'],
  ['#34415a', '#4f677b', '#7296a3'],
  ['#55223b', '#a53b3c', '#ea7044'],
  ['#5c344e', '#98516a', '#df8581'],
  ['#143451', '#245c75', '#77d6c3'],
  ['#452b61', '#764271', '#ed8aae'],
  ['#4a2845', '#a45153', '#ffd17b'],
  ['#3f2753', '#675489', '#b493ec'],
  ['#30314a', '#516483', '#a8bfd2'],
  ['#662a36', '#ac4430', '#f3a452'],
]

function pipe(c, x, y, w, cap) {
  box(c, x, y, w, 4, soot)
  box(c, x + 1, y, w - 2, 1, blue)
  box(c, x + 1, y + 1, w - 2, 2, iron)
  for (const end of [x + 2, x + w - 5]) {
    box(c, end, y - 1, 3, 5, ink)
    box(c, end + 1, y - 1, 1, 4, cap)
  }
}

// The leading edge is always at y = 0. Cut marks are confined to its face.
function lip(c, w, hue, full) {
  box(c, 0, 0, w, 1, cream)
  box(c, 0, 1, w, 1, honey)
  box(c, 0, 2, w, 1, hue)
  const panels = Math.max(2, R(w / 28))
  for (let i = 1; i < panels; i++) {
    const x = R((i * w) / panels)
    box(c, x - 1, 1, 2, 2, rust)
    box(c, x, 2, 1, 1, ink)
    box(c, x + 1, 1, 3, 1, cream)
  }
  if (!full) {
    box(c, 0, 0, 1, 3, ink)
    box(c, w - 1, 0, 1, 3, ink)
    for (const x of [3, w - 6]) {
      box(c, x, 1, 3, 1, cream)
      box(c, x, 2, 3, 1, honey)
    }
  }
}

function emblem(c, x, y, trim) {
  // The winged wheel on the express cars.
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = 11 - 3 * i
      box(c, x + (dir === 1 ? 4 : -3 - w), y - 3 + i * 2, w, 1, trim)
    }
  }
  disk(c, x, y, 4, ink)
  disk(c, x, y, 3, trim)
  disk(c, x, y, 2, ink)
  box(c, x, y, 1, 1, trim)
}

function car(c, style, palette) {
  const [paint, stripe, trim] = palette
  // Buffers, coupler, brake line and a gap beneath the gangway.
  box(c, 0, 5, 128, 7, soot)
  box(c, 0, 6, 128, 1, blue)
  for (const x of [2, 122]) {
    box(c, x, 4, 4, 10, ink)
    box(c, x + 1, 5, 2, 8, iron)
  }
  box(c, 0, 15, 128, 2, iron)
  box(c, 4, 17, 120, 2, iron)
  box(c, 6, 18, 116, 4, ink)
  // Brake reservoirs and side cabinets under the frame.
  if (style & 1) {
    box(c, 47, 20, 34, 11, soot)
    box(c, 49, 23, 30, 7, coal)
    for (let i = 0; i < 3; i++) {
      box(c, 50 + i * 10, 23, 8, 6, iron)
      box(c, 50 + i * 10, 23, 8, 1, blue)
      box(c, 53 + i * 10, 25, 2, 1, coal)
    }
    pipe(c, 45, 31, 38, dim)
  } else {
    for (let i = 0; i < 5; i++) {
      box(c, 44 + i, 21 + i, 40 - 2 * i, 13 - i * 2, [soot, coal, iron, iron, coal][i])
    }
    box(c, 49, 24, 30, 1, blue)
    for (const x of [53, 73]) {
      box(c, x - 1, 21, 4, 13, soot)
      box(c, x, 22, 2, 10, dim)
      box(c, x, 24, 2, 1, blue)
    }
  }
  // Bolsters and springs behind the wheels.
  for (const x of [7, 79]) {
    box(c, x, 20, 42, 7, soot)
    for (const d of [4, 27]) {
      box(c, x + d, 20, 10, 6, coal)
      box(c, x + d + 1, 21, 8, 1, blue)
      box(c, x + d + 1, 23, 8, 1, blue)
    }
    box(c, x, 24, 42, 3, iron)
    box(c, x, 24, 42, 1, blue)
    box(c, x + 12, 26, 18, 3, coal)
  }

  // Riveted steel side sill.
  box(c, 5, 2, 118, 17, soot)
  box(c, 6, 4, 116, 13, paint)
  box(c, 6, 5, 116, 2, stripe)
  box(c, 6, 7, 116, 1, trim)
  box(c, 6, 15, 116, 2, coal)
  box(c, 6, 16, 116, 1, stripe)
  for (const x of [10, 86]) {
    box(c, x, 8, 32, 7, ink)
    box(c, x + 1, 9, 30, 5, coal)
    box(c, x + 2, 10, 28, 4, iron)
    if (style === 1) {
      for (let i = 0; i < 6; i++) {
        box(c, x + 3 + i * 5, 10, 2, 4, ink)
        box(c, x + 3 + i * 5, 10, 1, 4, blue)
      }
    } else {
      box(c, x + 3, 11, 26, 2, coal)
      box(c, x + 4, 11, 1, 1, blue)
      box(c, x + 27, 11, 1, 1, blue)
    }
    for (const d of [0, 30]) {
      box(c, x + d, 6, 3, 11, ink)
      box(c, x + d, 6, 2, 10, stripe)
      box(c, x + d, 7, 1, 1, trim)
      box(c, x + d, 13, 1, 1, trim)
    }
  }
  box(c, 45, 6, 38, 10, ink)
  box(c, 46, 7, 36, 8, coal)
  if (style === 0 || style === 3) {
    emblem(c, 64, 11, trim)
  } else if (style === 1) {
    pipe(c, 46, 9, 36, stripe)
    for (const x of [49, 76]) {
      box(c, x, 7, 3, 8, dim)
      box(c, x, 7, 1, 8, stripe)
    }
  } else {
    for (let i = 0; i < 3; i++) {
      box(c, 47, 8 + i * 2, 34, 1, blue)
      box(c, 47, 9 + i * 2, 34, 1, ink)
    }
    box(c, 62, 7, 4, 8, iron)
  }
  // End plates, joining boards, edge strip.
  box(c, 0, 1, 128, 3, ink)
  box(c, 3, 3, 122, 1, coal)
  for (const x of [4, 118]) {
    box(c, x, 3, 6, 6, ink)
    box(c, x + 1, 4, 4, 4, blue)
    box(c, x + 2, 5, 2, 2, iron)
    box(c, x + 2, 5, 1, 1, steel)
  }
  lip(c, 128, trim, true)
  box(c, 0, 1, 1, 2, dim)
  box(c, 127, 1, 1, 2, rust)
  box(c, 5, 1, 4, 1, cream)
  box(c, 119, 1, 4, 1, cream)
}

function bogie(c, phase) {
  for (const x of [10, 32]) {
    disk(c, x, 9, 9, soot)
    disk(c, x, 9, 8, blue)
    disk(c, x, 9, 7, iron)
    disk(c, x, 9, 6, ink)
    for (let i = 0; i < 5; i++) {
      const a = phase + (i * Math.PI * 2) / 5
      line(c, x, 9, x + Math.cos(a) * 6, 9 + Math.sin(a) * 6, iron, 2)
    }
    disk(c, x, 9, 3, dim)
    disk(c, x, 9, 2, coal)
    box(c, x, 9, 1, 1, steel)
  }
  const pin = 10 + R(4 * Math.cos(phase)),
    h = 9 + R(4 * Math.sin(phase))
  box(c, pin, h - 1, 23, 4, ink)
  box(c, pin, h - 1, 23, 1, steel)
  box(c, pin, h, 23, 1, blue)
  for (const end of [pin, pin + 22]) {
    disk(c, end, h, 2, iron)
    box(c, end - 1, h - 1, 2, 1, steel)
    box(c, end, h, 1, 1, ink)
  }
}

const cars = [],
  wheels = []

// Camera shake translates the playfield, so keep a little of the neighboring
// car in reserve on both sides. Rail, wheels and ties must all wrap together.
const bleed = 16

// The top remains light on every car. Only the vertical panel changes,
// so the player can read the same contact edge across all six regions.
function coach(c, s) {
  const [paint, stripe, trim] = liveries[s]
  const dark = '#1b182e'
  for (const x of [10, 86]) {
    if (s === 8) {
      for (let j = -1; j <= 1; j++) {
        const u = x + 16 + j * 9
        disk(c, u, 11, 4, dark)
        disk(c, u, 11, 3, stripe)
        disk(c, u, 11, 2, trim)
        box(c, u - 1, 10, 2, 1, cream)
        box(c, u - 1, 12, 3, 1, stripe)
      }
    } else if (s === 9) {
      for (let j = 0; j < 4; j++) {
        const u = x + 3 + j * 7
        line(c, u, 12, u + 2, 10, trim)
        line(c, u + 2, 10, u + 5, 13, stripe)
        box(c, u + 1, 11, 2, 2, paint)
      }
    } else if (s === 10) {
      box(c, x + 3, 10, 26, 2, trim)
      for (let j = 0; j < 3; j++) {
        const u = x + 6 + 9 * j
        disk(c, u, 11, 3, ink)
        disk(c, u, 11, 2, trim)
        disk(c, u + 1, 10, 2, ink)
      }
    } else if (s === 11) {
      for (let j = 0; j < 4; j++) {
        const u = x + 5 + 7 * j
        disk(c, u, 11, 3, ink)
        for (let k = -2; k <= 2; k++)
          box(c, u + k, 9 + Math.abs(k), 1, 5 - 2 * Math.abs(k), k <= 0 ? trim : stripe)
      }
    } else if (s === 12) {
      for (let j = 0; j < 6; j++)
        line(c, x + 3 + j * 4, 12, x + 5 + j * 4, 9, j % 2 ? trim : honey, 2)
    } else {
      box(c, x + 3, 9, 27, 5, paint)
      for (let j = 0; j < 6; j++) {
        box(c, x + 4 + j * 4, 9, 2, 5, trim)
        box(c, x + 4 + j * 4, 9, 1, 2, cream)
      }
      box(c, x + 4, 11, 24, 1, stripe)
    }
  }
}
export function drawDeck(c, cam, t, scene) {
  const s = liveries[scene] ? scene : 0
  const strip = (cars[s] ??= canvas(512, 44, (b) => {
    for (let i = 0; i < 4; i++) {
      b.save()
      b.translate(i * 128, 0)
      car(b, (i + s) % 4, liveries[s])
      if (s >= 8) coach(b, s)
      b.restore()
    }
  }))
  c.save()
  c.imageSmoothingEnabled = false
  const pan = ((R(cam) % 512) + 512) % 512
  const width = 512 + 2 * bleed
  box(c, -bleed, 244, width, 44, ink)
  box(c, -bleed, 274, width, 14, soot)
  box(c, -bleed, 285, width, 1, steel)
  box(c, -bleed, 286, width, 1, iron)
  // The ties never overlap. Keep both coats, with one ink change per row.
  const firstTie = -((pan + R(t * 162)) % 32) - 32
  c.fillStyle = dim
  for (let x = firstTie; x < 512 + bleed; x += 32) c.fillRect(x, 286, 9, 2)
  c.fillStyle = blue
  for (let x = firstTie; x < 512 + bleed; x += 32) c.fillRect(x, 286, 9, 1)
  for (let x = -pan - (pan < bleed ? 512 : 0); x < 512 + bleed; x += 512) c.drawImage(strip, x, 244)
  const frame = R(t * 45.84) & 15
  for (let x = -(pan % 128) - 128; x < 512 + bleed; x += 128) {
    for (const offset of [7, 79]) {
      if (x + offset + 43 <= -bleed || x + offset >= 512 + bleed) continue
      const phase = (frame + (offset === 7 ? 0 : 5)) & 15
      const gear = (wheels[phase] ??= canvas(43, 19, (b) => bogie(b, (phase * Math.PI) / 8)))
      c.drawImage(gear, x + offset, 267)
    }
  }
  c.restore()
}

// A new platform used to create a separate canvas for every combination
// of width, style and trim, all on the first frame of a new stop.
const racks = spriteSheet(192, 14, 256, 16)
function rack(c, w, style) {
  const mid = R(w / 2)
  box(c, 0, 1, w, 6, ink)
  box(c, 2, 7, w - 4, 2, ink)
  box(c, 2, 4, w - 4, 3, iron)
  if (style === 0) {
    // Bridge girder with a single lashing eye.
    box(c, 3, 7, w - 6, 2, coal)
    box(c, 4, 9, w - 8, 1, ink)
    for (let x = 9; x < w - 12; x += 12) {
      line(c, x, 4, x + 4, 8, ink, 2)
      line(c, x + 4, 8, x + 8, 4, ink, 2)
    }
    box(c, 3, 4, w - 6, 1, blue)
    box(c, mid - 5, 4, 11, 5, ink)
    box(c, mid - 4, 5, 9, 3, blue)
    box(c, mid - 2, 5, 5, 5, ink)
    box(c, mid - 1, 6, 3, 5, steel)
    box(c, mid - 2, 9, 5, 4, ink)
    box(c, mid - 1, 9, 3, 3, steel)
    box(c, mid, 9, 1, 2, ink)
  } else if (style === 1) {
    // Short lift motors straddle the spine of the car.
    box(c, 1, 4, w - 2, 1, '#67738b')
    box(c, 8, 6, w - 16, 1, ink)
    for (let x = 21; x < w - 20; x += 7) box(c, x, 5, 2, 2, coal)
    for (const x of [11, w - 11]) {
      box(c, x - 7, 4, 14, 5, ink)
      box(c, x - 5, 7, 10, 4, ink)
      box(c, x - 4, 8, 8, 2, blue)
      box(c, x - 3, 9, 6, 1, '#9cc5c9')
      box(c, x - 6, 5, 12, 2, blue)
      box(c, x - 4, 5, 8, 2, iron)
    }
  } else if (style === 2) {
    // Freight lift, metal bands around weathered boards.
    box(c, 2, 4, w - 4, 4, '#6c3d47')
    box(c, 2, 4, w - 4, 1, '#ae5950')
    box(c, 5, 9, w - 10, 1, ink)
    box(c, 9, 6, w - 18, 1, '#462b40')
    const count = Math.max(1, R(w / 32))
    for (let i = 0; i < count; i++) {
      const x = R(((i + 0.5) * w) / count) - 2
      box(c, x, 3, 5, 7, ink)
      box(c, x + 1, 4, 3, 5, blue)
      box(c, x + 2, 5, 1, 2, coal)
      box(c, x + 2, 5, 1, 1, steel)
    }
    for (const x of [8, w - 14]) {
      box(c, x, 9, 6, 2, ink)
      box(c, x + 1, 10, 4, 1, dim)
      box(c, x + 1, 11, 4, 1, ink)
    }
  } else {
    // Overhead conveyor with small idlers and an exposed return belt.
    box(c, 2, 4, w - 4, 4, coal)
    box(c, 6, 5, w - 12, 1, blue)
    box(c, 7, 9, w - 14, 2, ink)
    box(c, 10, 9, w - 20, 1, iron)
    const n = Math.max(2, R(w / 28))
    for (let i = 0; i < n; i++) {
      const x = 10 + R(((w - 20) * i) / (n - 1))
      disk(c, x, 7, 4, ink)
      disk(c, x, 7, 3, steel)
      disk(c, x, 7, 2, iron)
      disk(c, x, 7, 1, ink)
    }
  }
  for (const x of [1, w - 7]) {
    box(c, x, 3, 6, 5, ink)
    box(c, x + 1, 4, 4, 3, style === 2 ? '#cd7956' : blue)
    box(c, x + 2, 5, 2, 2, coal)
    box(c, x + 2, 5, 1, 1, style === 2 ? honey : '#8994a0')
  }
  lip(c, w, rust, false)
}

function localTrim(c, x, y, w, scene) {
  const [, light, edge] = liveries[scene]
  for (const u of [x + 3, x + w - 6]) {
    box(c, u, y + 4, 3, 2, light)
    box(c, u + 1, y + 4, 1, 1, edge)
  }
  const center = x + R(w / 2)
  if (scene === 8) {
    for (const u of [center - 9, center, center + 9]) {
      disk(c, u, y + 6, 3, ink)
      disk(c, u, y + 6, 2, light)
      box(c, u - 1, y + 5, 3, 1, edge)
    }
  } else if (scene === 9) {
    for (let a = -1; a <= 1; a++) {
      const u = center + a * 8
      box(c, u, y + 7, 1, a ? 4 : 6, light)
      box(c, u, y + 10 + (a ? 0 : 2), 1, 1, edge)
    }
  } else if (scene === 10) {
    box(c, center - 11, y + 5, 23, 1, edge)
    disk(c, center, y + 6, 4, ink)
    disk(c, center, y + 6, 3, honey)
    disk(c, center, y + 5, 2, ink)
  } else if (scene === 11) {
    for (let a = -1; a <= 1; a++) {
      const u = center + a * 8
      for (let k = 0; k < 4; k++) {
        box(c, u - k, y + 5 + k, k * 2 + 1, 1, ink)
        box(c, u - k, y + 11 - k, k * 2 + 1, 1, ink)
      }
      for (let k = -2; k <= 2; k++)
        box(c, u + k, y + 6 + Math.abs(k), 1, 5 - 2 * Math.abs(k), k <= 0 ? edge : light)
    }
  } else if (scene === 12) {
    for (let i = 0; i < 4; i++)
      line(c, center + i * 5 - 10, y + 7, center + i * 5 - 7, y + 4, i % 2 ? edge : honey)
  } else if (scene === 13) {
    box(c, center - 11, y + 5, 22, 1, light)
    for (let i = -1; i <= 1; i++) box(c, center + i * 7, y + 5, 3, 1, edge)
    box(c, center - 2, y + 6, 5, 6, ink)
    box(c, center - 1, y + 7, 3, 4, light)
    box(c, center, y + 7, 1, 3, edge)
  }
}
export function drawPlatform(c, x, y, w, style, t, scene = 0) {
  x = R(x)
  y = R(y)
  w = R(w)
  if (x + w < -bleed || x > 512 + bleed || y > 288 + bleed || y < -16) return
  // Region trim fits inside the rack. Share undecorated racks across
  // regions and leave only the spinning lift hubs for the live pass.
  const s = style & 3
  const decorated = scene >= 8 && scene < 14 && w >= 40
  const trim = decorated && c.globalAlpha === 1 ? scene : 0
  const key = (w * 4 + s) * 16 + trim
  let image = racks.get(key)
  if (!image) {
    image = racks.make(key, w, 14, (b) => {
      rack(b, w, s)
      if (trim) localTrim(b, 0, 0, w, trim)
    })
  }
  stamp(c, image, x, y)
  if (decorated && !trim) localTrim(c, x, y, w, scene)
  if (s === 1) {
    for (const hub of [x + 11, x + w - 11]) {
      const a = t * 34 + (hub - x)
      const spread = 2 + R(4 * Math.abs(Math.sin(a)))
      box(c, hub - spread, y + 11, spread * 2, 1, ink)
      box(c, hub - spread + 1, y + 11, spread * 2 - 2, 1, '#88a6bb')
      box(c, hub - 1, y + 10, 2, 3, ink)
      box(c, hub - 1, y + 11, 1, 1, steel)
    }
  }
}
