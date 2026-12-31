// Bundled into the private replay only. Never installed in a public build.
import { start as bare, addFoe as target } from './run.js'
import { fresh as career } from './catalog.js'
import { barrelAngle } from './actors.js'
const scenes = __ARSENAL__ ? [] : [
  { name: 'level', keys: i => i < 6 ? 'DSFW' : 'DW' },
  { name: 'down first', ledge: true, keys: i => i < 2 ? 'S' : i < 6 ? 'SFW' : 'W' },
  { name: 'together', ledge: true, keys: i => i < 6 ? 'SFW' : 'W' },
  { name: 'quick tap', count: 2, ledge: true, flick: 'SFsf', keys: () => 'Ww' },
  { name: 'diagonal', keys: i => i < 4 ? 'F>v' : '' },
  { name: 'tank', tank: 6, keys: i => i < 3 ? 'SF' : '' },
  { name: 'queued shot', keys: i => i === 0 ? 'F' : i === 10 ? 'SF' : '' },
  { name: 'held turn', keys: i => i >= 6 && i < 9 ? 'SF' : 'F' },
  { name: 'let go', keys: i => i >= 6 && i < 9 ? 'SF' : i < 6 ? 'F' : '' },
  { name: 'dash', keys: i => i < 5 ? 'DWSF' : i === 5 ? 'DWE' : 'DW' },
  { name: 'flight', keys: i => i < 45 ? 'DSFW' : 'A', length: 102 },
  { name: 'plain drop', ledge: true, keys: i => i === 0 ? 'S' : '' },
  { name: 'diagonal left', keys: i => i < 4 ? 'F<v' : '' },
  { name: 'hitstop', count: 2, ledge: true, manual: true, freeze: 5, keys: i => i === 5 ? 'SFsf' : 'Ff' },
  { name: 'pair tank', guns: ['rivet', 'scatter'], tank: 0, keys: i => i < 3 ? 'sf' : '' },
]
scenes.push(...__ROUTES__)
const keys = { s: 'ArrowDown', f: 'KeyK', w: 'ArrowUp', '>': 'ArrowRight', '<': 'ArrowLeft', v: 'ArrowDown' }
let which = -1, t, row, stats, finished = false, ticks = 0, first, prev
const cases = [], times = [], stills = [], captures = [], traces = [], gaps = []
const clips = []
let recorder
const samples = []
let recording
function sampleWeapon() {
  if (row && t >= 60 && samples.length === which) {
    const stream = surface.captureStream(60)
    const cut = recording = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1800000,
    })
    samples.push(new Promise(resolve => {
      const chunks = []
      cut.ondataavailable = event => chunks.push(event.data)
      cut.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }))
      }
    }))
    cut.start()
  }
  if (recording && (!row || t >= 360)) {
    recording.stop()
    recording = null
  }
}
const seenRounds = new WeakSet()
if (__ARSENAL__) globalThis.noteDamage = (g, e, p, src, shot, n) => {
  if (!p || g !== a.g || e.kind === 'can') return
  const s = stats[p.id]
  s.damage += Math.round(n)
  if (src !== 'shot') return
  s.direct += Math.round(n)
  if (shot?.volley && !seenRounds.has(shot.volley)) {
    seenRounds.add(shot.volley)
    s.connected++
  }
}
function loadScene() {
  row = scenes[++which]
  t = 0
  held.clear()
  tap.clear()
  const guns = row.guns || Array(row.count || 1).fill('rivet')
  const g = bare(row.seed || 941, guns, career(), false, row.intro ?? true,
    row.options || { firstStops: true, difficulty: 0 })
  a.prof = g.profile
  a.screen = 'play'
  a.intro = null
  a.opts.fullStops = true
  a.opts.assist = !row.manual
  a.two = g.players.length === 2
  a.g = g
  if (playSpeed(a) !== 1) throw Error('Expected normal speed')
  if (!row.inputs) {
    for (const k of ['foes','drops','tiles','gaps','traps','gates','track']) g[k] = []
    g.total = 0
    for (const p of g.players) {
      p.x = 184 + 82 * p.id
      if (row.ledge) {
        p.y = 152
        p.stand = { x: p.x - 35, y: 162, w: 70 }
        g.tiles.push(p.stand)
      }
    }
    if (row.tank != null) target(g, 'can', g.players.at(-1).x + row.tank, 234)
  }
  if (Object.keys(g.m).length || g.players.some(p => p.gun !== guns[p.id] || p.evolution || p.mutation !== 'plain'))
    throw Error('Unexpected kit')
  stats = g.players.map(p => ({ y: p.y, peak: 0, shots: 0, jumps: 0, skips: 0, lift: 0, mismatch: 0 }))
  if (__ARSENAL__) for (const p of g.players)
    Object.assign(stats[p.id], { gun: p.gun, damage: 0, direct: 0, connected: 0, ticks: row.inputs.length })
  entrances.observe()
}
function nextCommands() {
  if (which < 0 && a.t < 2) return []
  if (!row) loadScene()
  if (row.inputs) return row.inputs[t]
  if (t === row.freeze) a.g.freeze = 2 / 60
  const input = row.keys(t)
  const next = new Set([...input].map(k => keys[k] || 'Key' + k))
  const press = code => bindings.keydown({ code, preventDefault() {} })
  for (const code of held) if (!next.has(code)) bindings.keyup({ code })
  for (const code of next) if (!held.has(code)) press(code)
  if (!t && row.flick) {
    const chord = [...row.flick].map(k => keys[k] || 'Key' + k)
    for (const code of chord) press(code)
    for (const code of chord) bindings.keyup({ code })
  }
  return a.g.players.map(p => commands(p, { move: 0, angle: null }))
}
const roundValue = n => Math.round(n * 100) / 100
function review(inputs) {
  if (!row) return
  const g = a.g
  ticks++
  for (const p of g.players) {
    const s = stats[p.id]
    if (__ARSENAL__ && (p.gun !== row.guns[p.id] || p.mutation !== 'plain' || p.evolution || Object.keys(g.m).length))
      throw Error('Unexpected upgrade in ' + row.name)
    const fired = p.shots !== s.shots
    if (p.launchAngle != null && p.fireAnim > 0.46 && (!p.directAim || p.facingAim) &&
        !p.dash && !p.flash && barrelAngle(p) !== p.launchAngle) s.mismatch++
    if (fired && !row.inputs && g.fx.some(f => f.type === 'skip' && f.life === f.dur)) {
      s.skips++
      if (Math.sin(p.angle) < 0.7) s.mismatch++
    }
    if (g.fx.some(f => f.type === 'piston' && Math.abs(f.x - p.x) < 42)) s.lift = 1
    s.peak = Math.max(s.peak, roundValue(s.y - p.y))
    s.shots = p.shots
    s.jumps = p.jumps
    if (!row.inputs) traces.push([row.name, t, p.id, ...[p.x,p.y,p.vx,p.vy,p.angle].map(roundValue),
      p.shots, !!p.drop, !!inputs[p.id]?.down, !!inputs[p.id]?.fire])
  }
  t++
  if (t < (row.inputs?.length || row.length || 60)) return
  if (row.inputs && (g.mode !== 'draft' || g.score !== row.score))
    throw Error('Replay mismatch on ' + row.name + ' ' + g.mode + ' ' + g.score + ' vs ' + row.score)
  for (const [i, s] of stats.entries())
    cases.push({ scene: row.name, seat: i + 1, ...s, kills: g.players[i].kills, kicks: g.players[i].kicks })
  row = null
  finished = which + 1 === scenes.length
}
async function sampleFrame(now) {
  if (!ticks) return
  if (__CLIPS__) sampleWeapon()
  if (first == null) {
    first = now
    if (__VIDEO__) {
      recorder = new MediaRecorder(surface.captureStream(60),
        { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 4800000 })
      recorder.ondataavailable = e => clips.push(e.data)
      recorder.start()
    }
  }
  if (prev) times.push(now - prev)
  if (prev && now - prev > 25) gaps.push([row?.name, t, roundValue(now - prev)])
  prev = now
  if (row && (row.inputs ? t % 90 === 17 : [3, 15, 18, 28].includes(t))) {
    const name = row.name + '-' + t
    if (captures.at(-1) !== name) {
      const snap = document.createElement('canvas')
      snap.width = 512
      snap.height = 288
      snap.getContext('2d').drawImage(surface, 0, 0)
      stills.push(snap)
      captures.push(name)
    }
  }
  if (!finished) return
  times.sort((a, b) => a - b)
  const timing = { ticks, ms: roundValue(now - first), frames: times.length + 1,
    p95: roundValue(times[Math.floor(times.length * 0.95)]), max: roundValue(times.at(-1)),
    over25: times.filter(v => v > 25).length }
  const video = recorder && await new Promise(resolve => {
    recorder.onstop = () => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsDataURL(new Blob(clips, { type: 'video/webm' }))
    }
    recorder.stop()
  })
  fetch(location.href, { method: 'POST', body: JSON.stringify({
    cases, timing, traces, captures, gaps, video, samples: await Promise.all(samples),
    frames: stills.map(s => s.toDataURL()),
  }) })
}
band.unlock()
a.intro.frame = 0
render(c, a)
