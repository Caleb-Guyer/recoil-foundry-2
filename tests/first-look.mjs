// node tests/first-look.mjs [output directory for contact sheets]
// Stock Easy loadout, no boss helpers, upgrades, invulnerability, or input devices.
// The free play trace is a repeatable baseline, not a measure of human understanding.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fresh, midbosses, home, loopBosses, blank } from '../catalog.js'
import { start, stage, addFoe, choose, complete } from '../run.js'
import { guardianNames, startGuardian } from '../guardians.js'
import { api, step } from '../sim.js'
import { playfield } from '../view.js'

export const order = [...midbosses, 'boss', 'ghost', ...loopBosses, ...Object.keys(guardianNames)]

export function setup(job, seats, signature = false, seed = 612694, late = false) {
  const g = start(seed, ['rivet', 'scatter'].slice(0, seats), fresh(), false, true,
    { difficulty: 0, totalLegs: 24 })
  if (job in guardianNames) {
    if (late) g.level = 13
    g.sidingPass = job
    complete(g)
    choose(g, 0, true)
    g.done = g.total
    startGuardian(g, api, addFoe)
  } else {
    if (loopBosses.includes(job)) {
      g.loop = 1
      g.pursuers = []
    }
    g.level = ['boss', 'ghost', 'conductor'].includes(job) ? 23 : g.loop ? 17 : 5
    stage(g, { job, scene: home[job], mod: 'normal' })
    // Independently sample the seven takeovers even if the baseline dies early.
    if (signature && midbosses.includes(job)) {
      g.clock = 2
      for (const e of g.foes) if (e.boss) e.hp = Math.ceil(e.max * 0.45)
    }
  }
  return g
}

export function buttons(t, id) {
  const jump = 87 + id * 21
  return {
    ...blank(),
    fire: t > 30 && t % 130 < 108,
    move: t < 70 ? id : (t % 245 < 149 ? 1 : -1) * (id ? -1 : 1),
    jump: t % 132 === jump,
    hold: t % 132 >= jump && t % 132 < jump + 19,
    down: t > 300 && t % 317 < 32,
    kick: t > 300 && t % 201 === 81 + id * 53,
  }
}

export function advance(g, t, fn = buttons) {
  step(g, g.players.map((p, i) => fn(t, i)))
  g.sounds.length = 0
}

function baseline(job, seats, seed) {
  const g = setup(job, seats, false, seed)
  let t = 0
  while (t < 5400 && g.mode === 'play' && !g.finish) advance(g, t++)
  return [job, seats, seed, t, g.finish ? 'clear' : g.mode === 'play' ? 'timeout' : g.mode,
    ...g.players.map(p => p.hp)]
}

// Blind review sheets contain no boss names, footer objectives or annotations.
const samples = {
  baron: [16, 51, 80, 104, 135, 160],
  twins: [30, 48, 60, 73, 96, 120],
  marshal: [7, 37, 68, 90, 107, 122],
  kraken: [32, 100, 162, 185, 223, 250],
  queen: [14, 40, 64, 82, 111, 185],
  oracle: [12, 43, 65, 90, 116, 145],
  digger: [15, 35, 64, 94, 121, 147],
  boss: [4, 30, 52, 120, 149, 176],
  ghost: [9, 38, 67, 91, 107, 128],
  kestrel: [18, 50, 80, 110, 138, 178],
  kiln: [11, 62, 123, 170, 225, 278],
  conductor: [22, 55, 84, 132, 170, 202],
  loom: [21, 57, 80, 106, 121, 156],
  bells: [21, 57, 80, 106, 121, 156],
  mint: [115, 319, 386, 400, 412, 428],
}

function sheets(dir) {
  const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  mkdirSync(dir, { recursive: true })
  const img = createCanvas(512, 288), sheet = createCanvas(1024, 783)
  const c = img.getContext('2d'), ctx = sheet.getContext('2d')
  for (const [index, job] of order.entries()) for (const n of [1, 2]) {
    const g = setup(job, n, true), ticks = samples[job]
    for (let i = 0, t = 0; t <= ticks.at(-1); t++) {
      advance(g, t)
      if (t !== ticks[i]) continue
      playfield(c, g)
      ctx.drawImage(img, 0, 0, 512, 261, 512 * (i % 2), 261 * Math.floor(i / 2), 512, 261)
      i++
    }
    writeFileSync(join(dir, String.fromCharCode(65 + index) + n + '.png'), sheet.toBuffer('image/png'))
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const seed of [612694, 314159, 731252])
    for (const job of order) for (const n of [1, 2]) console.log(baseline(job, n, seed).join(','))
  if (process.argv[2]) sheets(process.argv[2])
}
