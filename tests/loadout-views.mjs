// Detached input and canvas checks. Run with @napi-rs/canvas available.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { model, act, tick, choices } from '../session.js'
import { render } from '../ui.js'
import { start } from '../run.js'
import { gunPaths } from '../gun-paths.js'
import { mods, coreKeys, guns } from '../catalog.js'
import { signal, stories } from '../signals.js'
import { raids } from '../raids.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
globalThis.document = { createElement: () => createCanvas(1, 1) }
const saves = new Map()
globalThis.localStorage = { getItem: (k) => saves.get(k), setItem: (k, v) => saves.set(k, v) }
const c = createCanvas(512, 288).getContext('2d')
let a,
  drawn = 0
function screen(id) {
  assert.equal(a.screen, id)
  a.age = 1
  render(c, a)
  if (['difficulty', 'arm', 'core', 'mutant', 'draft', 'prize', 'signal', 'evolve', 'pause'].includes(id)) {
    const back = a.bounds.find(b => b.key === 'Escape')
    assert.ok(back && back.x < 20 && back.y < 10, id + ' missing top-left navigation')
  }
  for (const [i, b] of a.bounds.entries()) {
    assert.ok(
      b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= 512 && b.y + b.h <= 288,
      id + ' ' + JSON.stringify(b),
    )
    for (const q of a.bounds.slice(0, i)) {
      assert.ok(
        q.x >= b.x + b.w || b.x >= q.x + q.w || q.y >= b.y + b.h || b.y >= q.y + q.h,
        id + ' overlapping controls ' + JSON.stringify([q, b]),
      )
    }
  }
  for (const i of choices(a).keys())
    assert.ok(
      a.bounds.some((b) => b.i === i),
      id + ' row ' + i,
    )
  drawn++
}
function press(key) {
  screen(a.screen)
  const b = a.bounds.find((v) => (Number.isInteger(key) ? v.i === key : v.key === key))
  assert.ok(b, a.screen + ' missing ' + key)
  act(a, b.key, b.i)
}
for (const pad of [false, true]) {
  // Follow the actual buttons through a first stop. Hide purchases that
  // cannot be made, then leave the free pick usable after buying an extra.
  for (const crew of [1, 2]) {
    saves.clear()
    a = model()
    a.padHints = pad
    press(crew - 1)
    press('Enter')
    assert.equal(a.screen, 'play')
    a.g.finish = 0.001
    tick(a)
    while (a.screen === 'evolve') press(0)
    if (a.screen === 'signal') press(2)
    a.g.scrap = 0
    screen('draft')
    assert.ok(!a.bounds.some(b => b.key === 'KeyX'))
    assert.ok(a.bounds.some(b => b.key === 'KeyQ'))
    a.g.scrap = 30
    // Pay dirt can be dealt on either ticket. Its immediate grant
    // survives the purchase even when we spent the full 30 scrap.
    const grant = i => a.g.choices[i].id === 'cash' ? 10 : 0
    // A purchase belongs to the button hit, even when the last hover
    // or keyboard focus was on one of the other tickets.
    const target = crew === 1 ? 0 : 2
    const extraScrap = grant(target)
    const totalScrap = extraScrap + grant(1)
    screen('draft')
    const extras = a.bounds.filter(b => b.key === 'KeyX')
    assert.deepEqual(extras.map(b => b.i), [0, 1, 2])
    a.cursor = 1
    act(a, extras[target].key, extras[target].i)
    assert.ok(a.g.m[a.g.choices[target].id])
    screen('draft')
    assert.equal(a.g.scrap, extraScrap)
    assert.ok(!a.bounds.some(b => b.key === 'KeyX'))
    press(1)
    assert.equal(a.g.level, 2)
    assert.equal(a.g.scrap, totalScrap)
    assert.equal(a.screen, 'play')
  }
  saves.clear()
  a = model()
  a.opts.fullStops = true
  a.padHints = pad
  act(a, 'Enter', 0)
  screen('difficulty')
  press(1)
  screen('difficulty')
  assert.ok(!a.bounds.some(b => b.key === 'Enter'), 'locked difficulty has a launch button')
  act(a, 'ArrowUp')
  press('KeyX')
  for (let i = 0; i < Object.keys(guns).length; i++) {
    a.cursor = i
    screen('arm')
    assert.equal(a.bounds.some(b => b.key === 'Enter' && b.y > 240), i < 2)
    if (i >= 2) {
      press(i)
      assert.equal(a.screen, 'arm')
    }
  }
  press(1)
  press('KeyQ')
  assert.equal(a.screen, 'mutant')
  act(a, 'ArrowDown')
  press('KeyB')
  assert.equal(a.mixPage, true)
  press('KeyB')
  assert.equal(a.mixPage, false)
  press('Escape')
  for (let i = 0; i < coreKeys.length; i++) {
    a.cursor = i
    screen('core')
    assert.equal(a.bounds.some(b => b.key === 'Enter' && b.y > 240), i < 3)
    if (i >= 3) {
      press(i)
      assert.equal(a.screen, 'core')
    }
  }
  press('Escape')
  press('Escape')
  screen('difficulty')
  press('Escape')
  Object.assign(a.prof, {
    xp: 720,
    kills: 1000,
    bosses: 20,
    kicks: 30,
    wins: 3,
    difficultyClears: 3,
    air: 40,
    chain: 6,
    mail: 10,
    contracts: 10,
  })
  act(a, 'Enter', 1)
  screen('difficulty')
  assert.equal(a.cursor, 3)
  press(2)
  press('KeyX')
  press('KeyQ')
  assert.equal(a.totalLegs, 10)
  assert.equal(a.difficulty, 2)
  assert.equal(a.opts.pup, 1)
  const first = a.roll
  press('ArrowRight')
  assert.notEqual(a.roll, first)
  press('ArrowLeft')
  assert.equal(a.roll, first)
  press(7)
  const starter = a.starter
  screen('arm')
  assert.ok(!a.bounds.some((b) => b.key === 'ArrowRight'))
  press(2)
  assert.equal(a.starter, starter)
  screen('core')
  press('ArrowLeft')
  assert.equal(a.rule, 3)
  press(0)
  press(0)
  assert.equal(a.seconds.length, 0)
  press(2)
  press(3)
  press(5)
  assert.equal(a.screen, 'play')
  assert.equal(a.g.players[1].second, coreKeys[5])
  assert.equal(a.g.players[0].gun, 'twin')
  assert.equal(a.g.players[1].gun, 'rail')
  assert.equal(a.g.difficulty, 2)
  a.g.finish = 0.001
  tick(a)
  screen('draft')
  const selected = a.cursor
  press('Escape')
  screen('pause')
  press('KeyB')
  assert.equal(a.screen, 'book')
  act(a, 'Escape')
  press('KeyR')
  assert.equal(a.screen, 'journal')
  act(a, 'Escape')
  press('Escape')
  screen('draft')
  assert.equal(a.cursor, selected)
  const g = a.g
  g.freeRoll = 1
  const funds = g.scrap
  press('KeyQ')
  assert.equal(g.freeRoll, 0)
  assert.equal(g.scrap, funds)
  g.line.free = true
  const bought = a.cursor
  const extra = g.choices[bought].id
  press('KeyX')
  assert.ok(g.m[extra])
  assert.equal(g.scrap, funds + (extra === 'cash' ? 10 : 0))
  const free = a.cursor
  assert.notEqual(free, bought)
  press(bought)
  assert.equal(a.screen, 'draft')
  assert.equal(a.cursor, free)
  const idx = free,
    equipped = g.choices[idx].id
  press(idx)
  assert.equal(a.screen, 'play')
  assert.ok(g.m[equipped])
  assert.equal(g.level, 2)
  // Layout fixtures never write to the actual browser profile.
  g.finish = 0.001
  tick(a)
  const list = Object.keys(mods)
  for (const [i, id] of list.entries()) {
    a.cursor = i % 3
    a.t = i / 30
    if (mods[id][2] === 'trophy') {
      a.screen = 'prize'
      g.prize = list.filter((k) => mods[k][2] === 'trophy' && mods[k][3] === mods[id][3])
      a.cursor = g.prize.indexOf(id)
      screen('prize')
    } else {
      a.screen = 'draft'
      const option = g.choices[a.cursor]
      option.id = id
      option.scene = i % 14
      option.mod = 'light'
      option.raid = Object.keys(raids)[i % 7]
      screen('draft')
    }
  }
  for (const id of Object.keys(stories)) {
    g.signal = signal(g, id)
    if (!g.signal) continue
    a.screen = 'signal'
    for (let i = 0; i < 3; i++) {
      a.cursor = i
      screen('signal')
    }
  }
}
// Preview each live path for both pilots. Looking around must never roll
// the next ticket, alter the train or write the isolated demo to a save.
for (const [gun, paths] of Object.entries(gunPaths)) {
  a = model()
  const g = a.g = start(874, [gun, gun], a.prof, false, false)
  a.screen = 'evolve'
  a.two = true
  Object.assign(g, { level: 3, mode: 'draft', choices: [] })
  for (const p of g.players) {
    a.padHints = !!p.id
    for (const path of paths) {
      a.cursor = path.slot
      p.genes = { [path.gene]: 1 }
      g.cargo = { [path.cargo]: 2 }
      const before = JSON.stringify(g)
      for (let f = 0; f < 180; f += 4) {
        a.t += 4 / 60
        screen('evolve')
      }
      assert.equal(JSON.stringify(g), before)
    }
    press(p.id)
    assert.equal(p.evolution, paths[p.id].id)
  }
  g.mode = a.screen = 'play'
  act(a, 'Escape')
  const paused = JSON.stringify(g)
  press('pilot1')
  for (const p of g.players) {
    if (p.id) press('KeyQ')
    assert.equal(choices(a)[a.cursor], paths[p.id].name)
    screen('mutant')
  }
  act(a, 'Escape')
  assert.equal(a.screen, 'pause')
  assert.equal(JSON.stringify(g), paused)
}
console.log(drawn + ' layouts passed. Loadouts, all 24 evolutions, parts, tickets and signals.')
