// Optional. Run with @napi-rs/canvas installed, using only detached surfaces.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fresh, home, midbosses, loopBosses } from '../catalog.js'
import { text, cream, mint, gold } from '../ink.js'
import { start, stage, choose, complete, addFoe } from '../run.js'
import { api, damage, step } from '../sim.js'
import { guardianNames, startGuardian } from '../guardians.js'
import { rivalCue } from '../show-view.js'
import { startReplay } from './tour-kit.js'
import { extraCost } from '../signals.js'
import { control } from './campaign.mjs'
import { motion } from '../areas.js'
import { fieldOffset, seat } from '../combat-ui.js'
import { pilotTags } from '../pilot-hud.js'
import { playfield } from '../view.js'
import { render } from '../ui.js'
import { fog, sun } from '../panels.js'

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const c = createCanvas(512, 288).getContext('2d')

// Match every lit pixel of the caption, without assuming a fixed placement.
function caption(word, absent = false) {
  const dots = []
  text({
    fillRect(x, y, w, h) {
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) dots.push([x + i, y + j])
    },
  }, word, 0, 0)
  const width = word.length * 6 - 1
  // Check unlit pixels too when testing for absence. A dark rectangle
  // behind a pilot would otherwise match every word in the HUD font.
  const blanks = []
  if (absent) for (let y = 0; y < 7; y++) for (let x = 0; x < width; x++)
    if (!dots.some(([u, v]) => u === x && v === y)) blanks.push([x, y])
  return (color, top, bottom, left = 0, right = 512) => {
    const data = c.getImageData(0, top, 512, bottom - top).data
    const rgb = parseInt(color.slice(1), 16)
    for (let y = 0; y <= bottom - top - 7; y++)
      for (let x = left; x <= right - width; x++) {
        const lit = ([dx, dy]) => {
          const j = ((y + dy) * 512 + x + dx) * 4
          return data[j] * 65536 + data[j + 1] * 256 + data[j + 2] === rgb
        }
        if (!dots.every(lit) || blanks.some(lit)) continue
        assert.ok(!absent, 'Unexpected caption: ' + word)
        return
      }
    if (!absent) assert.fail('Clipped caption: ' + word)
  }
}
const removed = word => caption(word, true)
const mail = caption('AIR MAIL'),
  get = caption('GET'),
  go = caption('GO')

// Capture the actual sky as the first pilot panel starts drawing. The
// center must remain identical through the rest of the HUD pass.
function openSky(g) {
  const pixels = () => Buffer.from(c.getImageData(132, 0, 248, 27).data)
  const paint = c.fillRect
  let sky
  try {
    c.fillRect = function (x, y, w, h) {
      if (x === 0 && y === 0 && w === 132 && h === 27) sky = pixels()
      return paint.call(this, x, y, w, h)
    }
    playfield(c, g)
  } finally {
    c.fillRect = paint
  }
  assert.ok(sky && sky.equals(pixels()), 'Boss HUD covered the sky in ' + g.job)
  const header = sky.subarray(0, 248 * 21 * 4)
  const background = Buffer.from([0x12, 0x13, 0x27, 0xff])
  assert.ok(!header.equals(Buffer.alloc(header.length, background)), 'Empty header left behind in ' + g.job)
}
for (const seats of [1, 2]) {
  const guns = ['rivet', 'scatter'].slice(0, seats)
  for (const job of [...midbosses, ...loopBosses, 'boss', 'ghost']) {
    const g = start(612694, guns, fresh(), false, false, { difficulty: 2, totalLegs: 24 })
    if (loopBosses.includes(job)) {
      g.loop = 1
      g.pursuers = []
    }
    g.level = ['boss', 'ghost', 'conductor'].includes(job) ? 23 : 17
    stage(g, { job, scene: home[job], mod: 'normal' })
    openSky(g)
    if (midbosses.includes(job)) {
      g.clock = 2
      const e = g.foes.find(b => b.boss)
      e.hp = Math.ceil(e.max * 0.45)
    }
    for (let i = 0; i < 135; i++) {
      step(g, [])
      if (i === 24 && job === 'queen') {
        assert.equal(rivalCue(g).action, 'SHOOT THE HIVES')
        assert.ok(rivalCue(g).calls.includes('FIRE'))
      }
      if ([1, 24, 83, 134].includes(i)) {
        openSky(g)
        if (i === 24 && job === 'queen') removed('FIRE')('#121327', 27, 259)
      }
    }
  }
  for (const [i, id] of Object.keys(guardianNames).entries()) {
    const g = start(42 + i, guns, fresh())
    g.sidingPass = id
    complete(g)
    choose(g, 0, true)
    g.done = g.total
    const e = startGuardian(g, api, addFoe)
    for (let f = 0; f < 240 && e.mode !== 'wind'; f++) step(g, [])
    assert.equal(e.mode, 'wind')
    openSky(g)
  }
}

for (const crew of [1, 2]) {
  const g = start(396542, ['rivet', 'scatter'].slice(0, crew), fresh(), false, true,
    { difficulty: 0, firstStops: true })
  for (const pads of [[false, false], [false, true], [true, true]]) {
    playfield(c, g, false, pads)
    caption('Red locks')(cream, 0, 14)
    caption('Hold to fire')(cream, 261, 288)
    caption('Kick')(mint, 14, 27)
    caption('Bombs')(mint, 14, 27)
  }
  for (const p of g.players) Object.assign(p, { shots: 1, jumps: 1, recoilLift: true })
  playfield(c, g)
  for (const p of g.players) {
    const span = 512 / crew
    for (const word of ['Move', 'Jump', 'Fire'])
      caption(word)(cream, 261, 288, p.id * span, (p.id + 1) * span)
  }
  for (let i = 0; i < 3; i++) stage(g, { job: 'vault', scene: 13, mod: 'spring' })
  playfield(c, g)
  caption('Red locks')(cream, 0, 14)
  damage(g, g.gates[0].target, 500, g.players[0])
  playfield(c, g)
  caption('Marked lock')(cream, 0, 14)
  caption('Danger 0')(mint, 261, 288)
}
// The letter can be just 34px from a high cog, on either side of it.
// Render both together, including the highest point of a moving lift.
for (const crew of [1, 2]) {
  for (const [job, seed, scene, level, positions] of [
    ['heist', 7, 8, 12, [28, 256, 474]],
    ['airlift', 2, 3, 2, [44, 256, 489]],
  ]) {
    const g = start(seed, ['rivet', 'rail'].slice(0, crew), fresh(), false, false)
    g.level = level - 1
    stage(g, { job, scene })
    g.foes = []
    const parcel = g.drops.find((b) => b.kind === 'mail')
    const key = g.drops.find((b) => b.kind === 'key' && Math.abs(b.x - parcel.x) < 40)
    if (job === 'airlift') {
      const lift = g.tiles.find((tile) => tile.keyX === key.x)
      g.clock = (Math.PI * 1.5 - lift.phase) / 1.7
      motion(g)
    }
    for (const x of positions) {
      g.cam = Math.round(key.x) - x
      g.shake = x === 256 ? 4 : 0
      playfield(c, g)
      get(cream, 33, 125)
      mail(crew === 1 ? cream : mint, 33, 125)
    }
  }
}
for (const team of [false, true]) {
  const g = start(325, team ? ['rivet', 'rail'] : ['rivet'], fresh(), false, false)
  stage(g, { job: 'heist', scene: 9 })
  g.foes = []
  const parcel = g.drops.find((b) => b.kind === 'mail')
  for (const screenX of [4, 120, 220, 391, 508]) {
    g.cam = parcel.x - screenX
    const patrol = screenX === 220
    g.pressure = patrol ? { event: { type: 'beam', lanes: [151], span: 1, t: 0.8 } } : null
    for (const lift of team ? [0] : [0, 76, 83, 84, 90, 124]) {
      g.clock = lift / 23
      g.lift = lift
      g.drops = []
      playfield(c, g)
      const panel = Buffer.from(c.getImageData(0, 0, 512, 33).data)
      g.drops = [parcel]
      playfield(c, g)
      assert.ok(
        panel.equals(Buffer.from(c.getImageData(0, 0, 512, 33).data)),
        'Mail painted over HUD',
      )
      mail(parcel.y + lift < 37 ? cream : mint, patrol ? 40 : 33, 115)
    }
  }
  g.cam = g.width - 512
  g.lift = 0
  g.done = g.total
  playfield(c, g)
  go(mint, 33, 65)
  g.drops = [{ kind: 'key', x: g.cam + 175, y: 42 }]
  playfield(c, g)
  get(cream, 33, 62)
  stage(g, { job: 'convoy', scene: 4 })
  playfield(c, g)
  const hoop = g.drops.find((d) => d.kind === 'key' && d.hoop)
  const center = hoop.y + fieldOffset(g)
  get(cream, center - 6, center + 6)
  if (team) {
    for (let y = 60; y <= 90; y++) {
      g.players.forEach((p) => (p.y = y))
      const sides = (dy) => pilotTags(g, 0, dy).map((t) => t.below)
      assert.deepEqual(sides(-7), sides(7), 'Camera shake flipped pilot labels')
    }
  }
}
// The Frostline blast used to tint both helmets red while the crew rode
// along the ceiling. Compare every pixel of each pilot's running lights.
{
  const g = startReplay(5300177, ['scatter', 'rail'], { difficulty: 0 }, true)
  stage(g, { job: 'locks', scene: 2 })
  g.foes = []
  g.players.forEach((p, i) => Object.assign(p, { x: 190 + i * 32, y: 32, inv: 0 }))
  const colors = () => {
    playfield(c, g, false, [], false, undefined, 1)
    return g.players.map(p => {
      const rgb = parseInt(seat(p).slice(1), 16)
      const pixels = c.getImageData(p.x - 13, 27, 27, 16).data
      const hits = []
      for (let j = 0; j < pixels.length; j += 4)
        if ((pixels[j] << 16 | pixels[j + 1] << 8 | pixels[j + 2]) === rgb) hits.push(j)
      assert.ok(hits.length >= 20, 'Missing helmet rim on P' + (p.id + 1))
      return hits
    })
  }
  g.pressure = null
  const clear = colors()
  for (const event of [
    { type: 'charge', circles: [{ x: 206, y: 47, r: 55 }] },
    { type: 'posts', posts: [190, 222] },
    { type: 'beam', lanes: [29] },
    { type: 'link' },
  ]) {
    g.pressure = { event: { t: 1, span: 1, live: 0.1, ...event } }
    assert.deepEqual(colors(), clear, event.type)
  }
}
// These encounters put the pickup caption directly underneath a tag,
// a combo popup or friendly fire. Check the final composited frame.
for (const [job, ticks] of [['heist', 360], ['locks', 180], ['tower', 120], ['bridge', 300]]) {
  const late = job === 'bridge'
  const g = startReplay(late ? 783345 : 783145, late ? ['rail'] : ['rail', 'twin'], {
    difficulty: late ? 2 : 0, totalLegs: 24, firstStops: !late,
  }, late)
  if (late) {
    g.profile.wins = 1
    g.firstStops = false
    g.rideTicks = 60 * 60 * 55
  }
  g.level = late ? 18 : 1
  stage(g, { job, scene: 5, mod: 'normal' })
  for (let i = 0; i < ticks; i++) {
    step(g, g.players.map((p) => control(g, p, 'tech', i)))
    g.sounds.length = 0
  }
  playfield(c, g)
  if (job === 'heist') {
    // The shorter numbered badge leaves the normal side of the cog
    // clear. When P2 rises into that space, check the fallback as well.
    get(cream, 35, 65, 160, 200)
    g.players[1].y = 42
    playfield(c, g)
    get(cream, 35, 65, 100, 145)
  }
  if (job === 'locks') mail(mint, 50, 80)
  if (job === 'tower') caption('HOLD')(mint, 130, 163)
  if (job === 'bridge') caption('FLAGS 2  7S')(gold, 27, 52)
}

// Stacked drones fly directly through the spawning foes. Restrict the
// search to the exact center column of each ring to exclude stray pixels.
const alert = caption('!')
const crew = startReplay(4294967295, ['twin', 'rail'], {
  totalLegs: 24, difficulty: 3, cores: ['cr_echo', 'cr_turret'],
}, true)
crew.loop = 1
crew.pursuers = []
for (const scene of [3, 0]) {
  crew.level = 19
  stage(crew, { scene, job: 'siege', mod: 'normal' })
}
crew.shake = 5
playfield(c, crew)
for (const { x, y } of crew.foes) alert(cream, y + 8, y + 15, x - 2, x + 3)
// The brakes and lamps can sit underneath both pilots' volleys.
for (const [job, scene, ticks] of [['boss', 6, 160], ['ghost', 10, 110]]) {
  const g = startReplay(783445, ['rail', 'twin'], {
    difficulty: 3, totalLegs: 24, firstStops: false,
  }, true)
  g.profile.wins = 1
  g.firstStops = false
  g.rideTicks = 60 * 60 * 55
  g.scrap = 100000
  g.level = 23
  stage(g, { job, scene, mod: 'normal' })
  for (let i = 0; i < ticks; i++) {
    step(g, g.players.map((p) => control(g, p, 'tech', i)))
    g.sounds.length = 0
    if (job === 'ghost' && i === 4) {
      playfield(c, g)
      removed('CLEAR THE TRACK')(cream, 180, 209)
    }
  }
  playfield(c, g)
  if (job === 'boss') {
    removed('GRAB')(cream, 120, 160, 0, 230)
    removed('GRAB')(cream, 120, 160, 280, 512)
    caption('SHIELD')('#82ecff', 130, 180)
    caption('!2')(cream, 195, 227)
  } else {
    removed('BREAK LAMPS')(cream, 70, 110)
    alert(cream, 160, 184, 86, 100)
    alert(cream, 60, 84, 388, 406)
  }
}
// A dry kick should light the corner instrument, leaving the ceiling clear.
const chase = startReplay(783145, ['rail', 'twin'], {
  totalLegs: 24, difficulty: 0, firstStops: true,
}, false)
chase.level = 1
stage(chase, { job: 'bounty', scene: 5, mod: 'normal' })
const empty = removed('EMPTY')
for (let i = 0; i <= 585; i++) {
  step(chase, chase.players.map((p) => control(chase, p, 'tech', i)))
  chase.sounds.length = 0
  if (i < 577) continue
  playfield(c, chase)
  empty('#ff7665', 53, 85, 140, 300)
  assert.ok(chase.players.some(p => p.dry > 0))
}
console.log('HUD checks passed. Pickups, pilot tags, impact shake, boss objectives and spawn markers.')

// Sample uninterrupted co-op rides with both builds maxed. Check
// surviving HUD text for clipping and old prompts for reappearance.
async function ride({ pads = [], ...route }, samples, stops = []) {
  const { recordTour } = await import('./tour-record.mjs')
  const { model, tick, act } = await import('../session.js')
  const tape = recordTour({ max: true, loop: true, ...route })
  const a = model()
  a.opts.fullStops = true
  const g = startReplay(tape.seed, tape.guns, tape.options, true)
  Object.assign(a, { g, prof: g.profile, two: true, screen: 'play', pilotPads: pads, padHints: !!pads[0] })
  let n = 0, m = 0, leg = 0, frame = 0
  for (const u of tape.actions) {
    if (!Array.isArray(u)) {
      for (let i = 0; i < tape.menuTicks; i++) tick(a)
      const stop = stops[m]
      if (stop && stop[0] === leg && stop[1] === a.screen && stop[2] === !!g.bonus) {
        const [, , , word, ...bounds] = stop
        render(c, a)
        // An affordable extra adds a purchase row beneath the tickets.
        // Keep the same narrow caption check in both layouts.
        if (a.screen === 'draft' && !g.bonus && g.scrap >= extraCost(g)) {
          bounds[1] += 24
          bounds[2] += 24
        }
        caption(word)(...bounds)
        m++
      }
      act(a, u.key, u.index)
      continue
    }
    const level = (g.loop || 0) * 24 + g.level
    if (leg !== level) {
      leg = level
      frame = 0
    }
    tick(a, u)
    g.sounds.length = a.sounds.length = 0
    frame++
    let painted = false
    while (samples[n]?.[0] === leg && samples[n][1] === frame) {
      if (!painted) playfield(c, g, false, pads)
      painted = true
      const [, , word, ...bounds] = samples[n++]
      const check = typeof word === 'function' ? word : caption(word)
      check(...bounds)
    }
  }
  assert.equal(n, samples.length)
  assert.equal(m, stops.length)
  assert.equal(g.mode, 'win')
  assert.equal(g.profile.miles, 48)
  assert.equal(g.score, tape.score)
  console.log(tape.seed + ' / ' + (n + m) + ' replay captions passed through the Conductor.')
}

if (process.argv.includes('--loop')) {
  await ride({}, [
    [7, 97, 'HOLD', mint, 65, 110],
    [12, 1, removed('MOVE IN'), '#ff5337', 35, 86],
    [16, 568, removed('STOP'), mint, 30, 88],
    [19, 540, 'OVERDRIVE', gold, 44, 95],
    [20, 396, removed('EMPTY'), '#ff7665', 30, 90],
    [24, 1746, removed('LOCK LOW'), '#6481aa', 190, 226],
    [24, 1840, removed('NEXT HIGH'), gold, 64, 107],
    [24, 1863, removed('VENT LOW'), '#ff5337', 190, 226],
    [24, 1950, removed('LOW'), cream, 190, 226],
    [24, 1950, removed('FIRE LOW'), cream, 190, 226],
    [24, 2078, removed('HIGH'), cream, 64, 107],
    [24, 2078, removed('FIRE HIGH'), cream, 64, 107],
    [25, 135, 'DODGE THE FOUR VIOLET CIRCLES.', gold, 262, 285],
    [26, 124, 'MIRROR GATE / SHOOT THROUGH THE GLASS', mint, 262, 285],
    [29, 4, 'LOOT', gold, 56, 196],
    [34, 5, 'LOOT', gold, 56, 196],
    [36, 3, removed('SHIFT'), '#ff5337', 156, 224],
    // Both pilots used to get a FIRE plate here, one above the helmet
    // and the other below it. Search the whole field for either one.
    [36, 247, removed('FIRE'), '#121327', 27, 259],
    [48, 684, removed('KICK'), mint, 92, 210],
  ])
}

if (process.argv.includes('--routes')) {
  // Use the same tickets as the Chrome captures. The movement inputs
  // come from the recording, including the loop and all reward stops.
  await ride({
    seed: 7100011, guns: ['saw', 'swarm'], pads: [false, true],
    options: { cores: ['cr_saber', 'cr_void'], difficulty: 0, rivalArmor: true },
  }, [
    [24, 206, 'SHIELD', '#82ecff', 32, 60],
    [24, 944, 'SHIELD', '#82ecff', 125, 172],
    [24, 1044, removed('GRAB'), cream, 120, 160, 0, 130],
    [43, 230, '!', cream, 237, 253, 190, 210],
    [43, 230, 'GET', cream, 52, 87, 364, 410],
  ], [
    [25, 'draft', false, 'Earned +24 scrap   +30 XP', sun, 240, 256],
  ])
  await ride({
    seed: 5300177, guns: ['scatter', 'rail'], pads: [true, true],
    options: { cores: ['cr_void', 'cr_saber'], difficulty: 0, rivalArmor: true },
  }, [
    [8, 34, '!', '#ff5337', 207, 223, 300, 321],
    [14, 40, '+18', gold, 94, 119],
    [16, 667, '<<<', gold, 34, 74],
    [19, 44, '+18', gold, 186, 221],
    [25, 25, '+18', gold, 188, 224],
    [25, 568, '<<<', gold, 88, 132],
    [26, 30, '+18', gold, 180, 221],
    [44, 375, '!', '#ff5337', 192, 230, 380, 432],
  ], [
    [30, 'draft', false, 'Rank up - Chief', fog, 240, 256],
    [36, 'prize', false, 'Keep a new trophy or sell the spare', fog, 47, 64],
  ])
  await ride({
    seed: 2967150, guns: ['forge', 'twin'],
    options: {
      cores: ['cr_pack', 'cr_void'], seconds: ['cr_saber', 'cr_turret'],
      difficulty: 2, rule: 3, rivalArmor: true,
    },
    ticket(g, seed) {
      const i = g.choices.findIndex(c =>
        !['quarry', 'duel', 'vault'].includes(c.job) && (!g.loop || !c.raid))
      return i < 0 ? seed % 3 : i
    },
  }, [
    [16, 211, 'FLAGS 2  7S', gold, 28, 82],
    [20, 3, '+18', gold, 180, 222],
    [20, 275, 'CATCH', cream, 95, 150],
    [46, 60, '+18', gold, 90, 126],
  ], [
    [25, 'draft', false, 'Earned +24 scrap   +30 XP', sun, 240, 256],
    [35, 'draft', true, 'Stomp a hub to shock both wheels.', mint, 240, 256],
  ])
}
