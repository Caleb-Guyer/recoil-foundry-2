// Rewind keeps two tapes and a rolling history of up to 90 poses each.
// Once the simulation selects a pose, drawing needs only the visible ghosts.
function visibleCore(state) {
  if (state?.id !== 'cr_echo') return state
  return {
    ...state,
    history: [],
    pending: null,
    ghosts: state.ghosts.map(({ tape, ...ghost }) => ghost),
  }
}

const hasHistory = (e) => e?.read?.tracks?.length

// The Star Reader records every pose for damage and future replays. Mirror
// the sampled footsteps in foundry-art.js, preserving both visible shades.
// Keep the original indices for color, spacing and the rewind animation.
function visibleChart(show) {
  const sky = show.sky
  const first = Math.max(0, (sky.frame || 0) - sky.delay)
  const tracks = sky.tracks.map((track) => {
    if (sky.rewind || track.caught || track.out) return { ...track, frames: [] }
    const frames = new Array(track.frames.length)
    const last = track.tag ?? frames.length - 1
    for (let j = first; j <= last; j += 5) frames[j] = track.frames[j]
    // The first ring and the tagged visor may fall between footsteps.
    if (track.tag != null) frames[track.tag] = track.frames[track.tag]
    if (!track.shade && frames.length) frames[0] = track.frames[0]
    return { ...track, frames }
  })
  const view = { ...sky, tracks }
  if (sky.rewind)
    view.rewind = sky.rewind.map((echo) => {
      const trail = new Array(echo.trail.length)
      const start = echo.safe ? 0 : Math.max(0, echo.at)
      for (let j = start; j < trail.length; j += echo.safe ? 8 : 7) trail[j] = echo.trail[j]
      return { ...echo, trail }
    })
  return { ...show, sky: view }
}

function field(g, shots) {
  const frame = { ...g, delays: [], journal: [], sounds: [], rideStats: undefined, shots }
  if (g.show?.kind === 'oracle' && g.show.sky?.tracks) frame.show = visibleChart(g.show)
  // Playfield warnings use the scout's current alert and its expiration
  // clock. The route log and patrol history stay on the simulation side.
  if (g.path?.length) frame.path = []
  if (g.scout) frame.scout = { turn: g.scout.turn, alert: g.scout.alert }
  const rewind = g.players.some((p) => p.coreState?.id === 'cr_echo' || p.secondState?.id === 'cr_echo')
  if (!rewind && !g.foes?.some(hasHistory) && !g.gates?.some((gate) => hasHistory(gate.target)))
    return frame

  // Follow indirect owners as well. A burning foe referring to a live
  // pilot would otherwise put the entire tape back into the message.
  // Copy on write, retaining shared identities such as a gate and its foe.
  const copies = new Map()
  if (rewind)
    frame.players = g.players.map((p) => {
      const coreState = visibleCore(p.coreState)
      const secondState = visibleCore(p.secondState)
      if (coreState === p.coreState && secondState === p.secondState) return p
      const pilot = { ...p, coreState, secondState }
      copies.set(p, pilot)
      return pilot
    })
  function foe(e) {
    if (copies.has(e)) return copies.get(e)
    const owner = copies.get(e?.litBy)
    if (!owner && !hasHistory(e)) return e
    const copy = { ...e }
    if (owner) copy.litBy = owner
    // Omit only the boss's AI samples. Attack tracks and the visible
    // cue in read are separate data and must survive the transfer.
    if (hasHistory(e)) copy.read = { ...e.read, tracks: [] }
    copies.set(e, copy)
    return copy
  }
  const owned = (effect) =>
    copies.has(effect.p) ? { ...effect, p: copies.get(effect.p) } : effect
  if (g.foes?.length) frame.foes = g.foes.map(foe)
  if (g.gates?.length)
    frame.gates = g.gates.map((gate) => {
      const target = foe(gate.target)
      return target === gate.target ? gate : { ...gate, target }
    })
  if (rewind && g.blasts?.length) frame.blasts = g.blasts.map(owned)
  if (rewind && g.wrecks?.length) frame.wrecks = g.wrecks.map(owned)
  return frame
}

// A live shot holds hit lists and upgrade state. The renderer needs only
// its owner, position, paint and flags. Preserve doubles and arbitrary
// tint strings exactly. postMessage copies this staging area synchronously.
const stride = 8
export function drawSnapshot() {
  let numbers = new Float64Array(0)
  const paint = []
  return (g) => {
    if (!g.shots.length) return field(g, g.shots)
    const n = g.shots.length
    if (numbers.length < n * stride) numbers = new Float64Array(stride * Math.ceil(n / 32) * 32)
    paint.length = 2 * n
    for (let i = 0; i < n; i++) {
      const s = g.shots[i]
      if (!s.p || g.players[s.p.id] !== s.p) return g
      const j = stride * i
      numbers[j] = s.x
      numbers[j + 1] = s.y
      numbers[j + 2] = s.vx
      numbers[j + 3] = s.vy
      numbers[j + 4] = s.r
      numbers[j + 5] = s.t
      numbers[j + 6] = s.p.id
      numbers[j + 7] = (s.main ? 1 : 0) | (s.extra ? 2 : 0) | (s.side ? 4 : 0) | (s.wire ? 8 : 0)
      paint[2 * i] = s.kind
      paint[2 * i + 1] = s.tint
    }
    return field(g, { numbers, paint })
  }
}

export function unpackShots(g, pool) {
  if (Array.isArray(g.shots)) return
  const { numbers, paint } = g.shots
  const shots = []
  for (let i = 0; i < paint.length / 2; i++) {
    const j = i * stride
    const b = (pool[i] ??= {})
    b.x = numbers[j]
    b.y = numbers[j + 1]
    b.vx = numbers[j + 2]
    b.vy = numbers[j + 3]
    b.r = numbers[j + 4]
    b.t = numbers[j + 5]
    b.p = g.players[numbers[j + 6]]
    const flags = numbers[j + 7]
    b.main = !!(flags & 1)
    b.extra = !!(flags & 2)
    b.side = !!(flags & 4)
    b.wire = !!(flags & 8)
    b.kind = paint[2 * i]
    b.tint = paint[2 * i + 1]
    shots.push(b)
  }
  // Do not hold old pilots or their Rewind histories in unused slots.
  for (let i = shots.length; i < pool.length; i++) pool[i].p = null
  g.shots = shots
}
