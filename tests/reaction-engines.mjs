// Read the rendered warnings in the combat area, never the status bars.
const red = 0xff3753ff, gold = 0xff47bcff, cream = 0xffd4f5ff
const lit = ink => ink === red || ink === gold || ink === cream

function pistons(pixels) {
  // Look for pairs of long, dashed uprights. The striped plow and the
  // projected bullet path are horizontal and should not trigger a sidestep.
  const rails = []
  for (let x = 0; x < 512; x++) {
    let marks = 0
    for (let y = 60; y < 225; y++) if (lit(pixels[y * 512 + x])) marks++
    if (marks > 55 && x > (rails.at(-1) ?? -4) + 3) rails.push(x)
  }
  const columns = []
  for (let i = 0; i + 1 < rails.length; i++)
    if (Math.abs(rails[i + 1] - rails[i] - 56) <= 2) columns.push(rails[i++])
  return columns
}

function echo(pixels, p) {
  // The lower halves of ground-level afterimages disappear behind the
  // deck. Read the upper arc, allowing the helmet marker to hide some beads.
  let marks = 0
  for (let i = 1; i < 12; i++) {
    const a = i * Math.PI / 12
    const x = Math.round(p.x + 27 * Math.cos(a)), y = Math.round(p.y - 27 * Math.sin(a))
    if (lit(pixels[y * 512 + x])) marks++
  }
  return marks >= 6
}

function sweep(pixels, y, side) {
  // Find the long dashed rail over the crew, then follow its rounded end
  // to helmet height to judge how much of that corner stays outside.
  let rail = false
  for (let row = y - 90; row < y - 50; row++) {
    let marks = 0
    for (let x = 96; x < 416; x++) if (lit(pixels[row * 512 + x])) marks++
    if (marks > 120) rail = true
  }
  if (!rail) return
  for (let d = 10; d < 80; d++) {
    const x = side < 0 ? d : 512 - d
    for (let row = y - 1; row <= y + 2; row++) {
      const i = row * 512 + x
      if (lit(pixels[i]) && lit(pixels[i + 1]) && lit(pixels[i + 512])) return x
    }
  }
}

export function scenario(job, seats) {
  const train = job === 'boss'
  const moving = new Set()
  return {
    limit: train ? 115 : 165,
    prepare(g) {
      // Alternate the Lantern's opening side across seeds. Both pilots
      // still start inside the echo and sweep. The press varies naturally.
      if (train || !(g.seed & 1)) return
      for (const actor of [...g.players, g.foes.find(f => f.kind === 'ghost')]) {
        actor.x = 512 - actor.x
        actor.face *= -1
      }
    },
    get done() { return moving.size === seats },
    see(pixels, pilots) {
      const actions = []
      const columns = train && pistons(pixels)
      for (const p of pilots) {
        if (moving.has(p.id)) continue
        let target
        if (train) {
          const i = columns.findIndex(x => x <= p.x && p.x <= x + 56)
          if (i < 0) continue
          const x = columns[i]
          target = p.x < x + 28
            ? ((i ? columns[i - 1] + 56 : 0) + x) / 2
            : (x + 56 + (columns[i + 1] ?? 512)) / 2
        } else {
          if (!echo(pixels, p)) continue
          const side = p.x < 256 ? -1 : 1
          const edge = sweep(pixels, p.y, side)
          if (edge == null) continue
          // Leave the outer seat enough space to avoid stacking both helmets.
          const outer = pilots.some(q => (q.x - p.x) * side < 0)
          target = edge + side * (outer ? 22 : 7)
        }
        const move = Math.sign(target - p.x)
        if (!move) continue
        moving.add(p.id)
        actions.push({ id: p.id, name: train ? 'clear piston' : 'round the sweep',
          input: { move }, frames: Math.ceil(Math.abs(target - p.x) / 3) })
      }
      return actions
    },
    outcome(g) {
      if (g.players.some(p => p.hp < p.max)) return 'miss'
      if (train) {
        if (g.finale?.hit && g.finale.local >= 1.13) return 'hit'
      } else if (g.foes.some(f => f.kind === 'ghost' && f.mode === 'embers')) return 'hit'
    },
  }
}
