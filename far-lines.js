import { rect as r, line, R } from './ink.js'

const { sin, cos, PI, abs, min, max, floor } = Math
const mod = (x, n) => x - n * floor(x / n)

// Two eagle rays cruise above the reef. Their wing tips and their
// whiplike tails follow the shoulders with successively longer delays.
function school(c, d, t, rush, pulse) {
  const lead = mod(257 - d * 0.095 - t * 15, 677) - 131
  for (let i = 0; i < 2; i++) {
    const x = R(lead + i * (56 + 7 * sin(t))),
      y = R(47 + 7 * sin(t * 0.63 - i) + i * (12 + rush * 6))
    if (x < -58 || x > 534) continue
    const s = i ? 0.7 : 1
    const phase = t * 2.4 - i * 1.25
    const ink = '#164d70',
      edge = '#327797',
      teal = '#6ebebe'
    for (let j = 0; j < 10; j++) {
      const n = j * 0.31
      r(c, x + (8 + j * 4) * s, y + s * sin(phase - n) * n, 5 * s, j < 4 ? 2 : 1, ink)
    }
    for (let side = -1; side <= 1; side += 2) {
      const flap = sin(phase + side * 0.94)
      const span = R(s * (10 + flap * (6 + 2 * rush + pulse)))
      for (let j = 1; j <= span; j++) {
        const a = j / span
        const u = x + R(s * (a * a * min(15, span * 0.85) - 8.5))
        const w = R(s * (18 - a * 16))
        r(c, u, y + side * j, w + 1, 1, side === 1 ? ink : edge)
        if (j % 2 && j < span - 1) r(c, u + 2, y + side * j, 2, 1, flap < 0 ? edge : teal)
      }
    }
    const w = R(11 * s)
    r(c, x - w, y - 2, 2 * w + 2, 5, ink)
    r(c, x - w - 2, y - 3, 6, 2, edge)
    r(c, x - w - 2, y + 2, 6, 2, ink)
    r(c, x - w + 1, y + 1, w + 3, 1, edge)
    r(c, x - w + 3, y - 2, 2, 1, pulse > 0.6 ? '#b3e2ce' : teal)
  }
}

// Long swallowtails make the moths distinct from the Grove's spores.
function moths(c, d, t, rush, pulse) {
  const drift = d * 0.115
  for (let i = 0; i < 4; i++) {
    const a = t * 1.19 + i * 2.1
    const x = R(mod(189 + i * 152 - drift + sin(a) * (21 + 14 * rush), 616) - 52)
    if (x < -16 || x > 528) continue
    const y = R(87 + cos(a) * (23 + 13 * rush) + 9 * sin(a * 2.4))
    const flutter = sin(t * 10 + sin(t * 2) * 2.8 + i * 3)
    const span = 8 + R(4 * flutter + 2 * pulse)
    const ink = '#37336a',
      rim = i % 2 ? '#ae7dba' : '#51aec3'
    const wing = i % 2 ? '#e1aec6' : '#98dbca'
    r(c, x - 1, y - 3, 3, 8, ink)
    for (let side = -1; side <= 1; side += 2) {
      const u = x + (side < 0 ? -span : 1)
      const tip = x + side * (span - 2)
      const hook = R(side * (4 + 2 * cos(i + 4 * t)))
      r(c, u, y - 6, span, 5, rim)
      r(c, x + (side < 0 ? -span + 2 : 1), y - 2, span - 2, 3, wing)
      r(c, tip - 2, y - 8, 5, 3, wing)
      r(c, tip - 1, y - 5, 3, 3, ink)
      r(c, tip, y - 4, 1, 1, wing)
      r(c, x + (side < 0 ? -6 : 1), y + 1, 6, 3, rim)
      r(c, x + 4 * side - 1, y + 2, 3, 4, wing)
      line(c, x + side * 4, y + 6, x + hook, y + 9, rim)
      r(c, x + side, y - 6, 1, 3, '#d3dcad')
    }
    r(c, x, y - 2, 1, 5, pulse > 0.7 ? '#f4deba' : rim)
  }
}

// Gold ibises wheel around the eclipsed sun. Their formation fans out
// as the train gets busier, then slips back into a tight crescent.
function flight(c, d, t, rush, pulse) {
  for (let i = 0; i < 3; i++) {
    const a = t * 0.53 - i * (0.46 + rush * 0.16) + 0.9
    const yaw = -sin(a)
    const x = R(312 + cos(a) * (85 + i * 7))
    const y = R(82 + sin(a) * (30 + i * 4) - i * 2)
    const wing = sin(t * 5.1 - i * 1.42)
    const ink = '#632c59',
      copper = '#ce7561',
      light = '#ffd398'
    const w = R(yaw * 7)
    r(c, x - abs(w), y - 1, 2 * abs(w) + 1, 3, ink)
    r(c, x - abs(w), y - 1, 2 * abs(w) + 1, 1, light)
    line(c, x + w, y, x + yaw * 12, y - 3, copper)
    r(c, x + yaw * 12 - 1, y - 4, 4, 2, light)
    r(c, x + yaw * 15 - 2, y - 3, 5, 1, ink)
    line(c, x - w, y + 1, x - yaw * 13, y + 3, ink)
    for (let side = -1; side <= 1; side += 2) {
      const u = x + side * 5
      const v = y + R(wing * 5) - 3
      line(c, x, y - 1, u, v, side < 0 ? copper : light, 2)
      line(c, u, v, x + side * 10, y + R(wing * 9), pulse > 0.65 ? light : copper)
    }
  }
}

// A lapidary's lathe on the far side of the trestle. The broad cut
// faces turn past the lamp, carrying a narrow band of refracted light.
function lapidary(c, d, t, rush, pulse) {
  const x = R(mod(396 - d * 0.133, 592) - 40)
  if (x < -28 || x > 540) return
  const y = 87
  const iron = '#33204b',
    brass = '#b97255',
    gold = '#edaf76'
  r(c, x - 6, 0, 13, 61, iron)
  r(c, x - 4, 0, 2, 58, brass)
  r(c, x - 10, y + 24, 21, 151, iron)
  r(c, x - 7, y + 30, 3, 99, brass)
  const turn = sin(t * 2.1)
  const shine = cos(t * 2.1) + pulse * 0.3 + rush * 0.3
  const middle = shine > 0.83 ? '#a7e6db' : '#80b6d4'
  for (let i = -18; i <= 18; i++) {
    const a = 1 - abs(i) / 19
    const w = R(4 + a * 12 + turn * a)
    const h = R(w * (0.42 + turn * 0.23))
    r(c, x - w, y + i, 2 * w + 1, 1, i > 0 ? '#53509b' : '#8e73ba')
    r(
      c,
      x - w + R((w - h) * (1 + turn)),
      y + i,
      2 * h + 1,
      1,
      i > 0 || shine > 0.83 ? middle : '#a2d7e1',
    )
    if (i % 2 === 0) r(c, x - w - 1, y + i, 2, 2, i > 0 ? '#9972ba' : '#ca91ce')
  }
  for (let s = -1; s <= 1; s += 2) {
    r(c, x - 13, y + 23 * s - 5, 27, 11, iron)
    r(c, x - 10, y + 23 * s - 4, 21, 5, brass)
    r(c, x - 9, y + 23 * s - 4, 5, 5, gold)
    r(c, x - 15, y + 22 * s - 1, 31, 3, iron)
    r(c, x - 13, y + 22 * s - 1, 27, 1, gold)
  }
  const glint = R(max(0, shine) * 6)
  r(c, x - 6 - glint, y - 7, glint * 2, 1, '#e0f1d4')
  r(c, x - 6, y - 7 - glint, 1, glint * 2, '#e0f1d4')
}

// A fabric storm kite. A steady tether and a pair of ribbons trace
// the gusts without competing with the wind farm's turning vanes.
function kite(c, d, t, rush, pulse) {
  const anchor = R(mod(255 - d * 0.112, 697) - 14)
  if (anchor > 644) return
  const x = R(anchor - 29 - sin(t * 1.5) * 6 - rush * 10)
  const y = R(64 + sin(t * 1.92) * 11 - rush * 11 - 2 * pulse)
  const ink = '#362f54',
    edge = '#ca6f59',
    sail = '#edb271'
  r(c, anchor - 1, 105, 3, 122, ink)
  r(c, anchor - 4, 110, 9, 3, ink)
  r(c, anchor - 1, 105, 3, 2, sail)
  line(c, x, y, anchor, 107, '#746585')
  for (let j = -12; j <= 14; j += 2) {
    const w = 13 - abs(j - 1)
    const u = R(x + j * 0.35)
    r(c, u - w, y + j, 2 * w + 1, 2, j < 1 ? sail : edge)
    r(c, u, y + j, w + 1, 2, j < 1 ? edge : '#8c4a61')
  }
  line(c, x - 12, y + 1, x + 13, y + 1, '#ffcb8b')
  for (let i = 0; i < 17; i++) {
    const length = sin(i * 0.42 - t * 6) * (2 + rush) * min(i / 4, 1)
    const u = x + 4 - i * 2
    const v = R(y + 14 + length + i * 0.49)
    r(c, u, v, 3, 2, i % 6 < 3 ? edge : sail)
    r(c, u + 1, v + i * 0.35, 3, 2, '#bd5c57')
  }
}

// Paper lanterns leave the lake. A gold trail shortens on the surface
// as each candle lifts clear of its reflection.
function festival(c, d, t, rush, pulse) {
  for (let i = 0; i < 8; i++) {
    const x = R(mod(83 + i * 187 - d * 0.12 + sin(t + i) * (6 + rush * 8), 596) - 42)
    if (x < -15 || x > 527) continue
    const age = mod(43 + i * 67 + t * (9 + (i % 3)), 252)
    const h = min(1, age / 9)
    const y = R(208 - age + 1.5 * sin(i + t * 2))
    const w = R(((i % 3) + 4) * h)
    const paper = '#da6245',
      light = '#ffd38a',
      trim = '#953c45'
    const flame = 1.5 + sin(t * 11 + i) * 0.7 + pulse * (1 + rush)
    if (w < 2) continue
    r(c, x - w - 1, y - w - 3, 2 * w + 3, 2 * w + 6, '#ffd29236')
    r(c, x - w - 3, y - w, 2 * w + 7, 2 * w + 1, '#ffe29623')
    r(c, x - w + 1, y - w - 2, 2 * w - 1, 3, trim)
    r(c, x - w, y - w, 2 * w + 1, 2 * w + 2, trim)
    r(c, x - w, y - w + 1, 2 * w + 1, 2 * w, paper)
    r(c, x - w + 1, y - w + 2, 2 * w - 1, 2 * w - 2, '#f6964c')
    r(c, x - w + 1, y - w + 3, 2 * w - 1, 1, '#f78846')
    r(c, x - w + 2, y - w + 2, 1, 2 * w - 2, '#ffc46d')
    r(c, x - 1, y + w - flame - 1, 3, flame + 1, light)
    r(c, x - w + 1, y + w + 2, 2 * w - 1, 1, trim)
    r(c, x - w + 2, y + w + 3, max(1, 2 * w - 3), 1, trim)
    r(c, x, y + w + 4, 1, 2, trim)
    r(c, x + R(sin(i + t * 4)), y + w + 6, 1, 2, paper)
    if (age < 45)
      for (let j = 0; j < 5; j++) {
        const len = R((1 - age / 45) * (10 - j))
        r(c, x - len * 0.5 + sin(j * 7 + t * 2) * 3, 215 + j * 2, len, 1, light)
      }
  }
}

const scenes = [school, moths, flight, lapidary, kite, festival]
export function farLines(c, scene, d, t, action = 0, beat = null) {
  const pulse = beat == null ? 0 : (1 + cos(2 * PI * beat)) * 0.5
  scenes[scene - 8](c, d, t, action, pulse)
}
