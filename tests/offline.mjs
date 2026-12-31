// Exercise the portable build with a detached drawing surface and in-memory commands.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { choose } from '../run.js'
const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas')
const source = fs.readFileSync(process.argv[2] || 'Recoil Foundry 2.html', 'utf8')
const script = source.match(/<script>([\s\S]*)<\/script>/)[1]
const store = {}
function launchFile(testHost, reducedMotion = false) {
  const surface = createCanvas(512, 288),
    handlers = {}
  surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 512, height: 288 })
  const listen = (key, fn) => {
    const previous = handlers[key]
    handlers[key] = previous
      ? (...args) => {
          previous(...args)
          fn(...args)
        }
      : fn
  }
  surface.addEventListener = listen
  let next,
    n = 0
  let sandbox = {
    Math: Object.assign(Object.create(Math), { random: () => 0.329492 }),
    document: {
      getElementById: () => surface,
      createElement: () => createCanvas(1, 1),
      addEventListener: listen,
    },
    window: { addEventListener: listen, matchMedia: () => ({ matches: reducedMotion }) },
    localStorage: { getItem: (k) => store[k], setItem: (k, v) => (store[k] = v) },
    requestAnimationFrame: (cb) => {
      next = cb
    },
  }
  if (testHost) Object.assign(sandbox, testHost)
  vm.runInNewContext(script, sandbox)
  const frames = (count) => {
    for (let i = 0; i < count; i++) next((++n * 1000) / 60)
  }
  const input = (code, on = true) =>
    handlers[on ? 'keydown' : 'keyup']({ code, preventDefault() {} })
  const tap = (key) => {
    input(key)
    frames(1)
    input(key, false)
  }
  const checkpoint = () => JSON.parse(store['rf2.express.1.run'])
  const image = () => surface.toBuffer('image/png')
  function checkMenuRefresh() {
    const ctx = surface.getContext('2d')
    const fill = ctx.fillRect
    let fills = 0
    ctx.fillRect = function (...args) {
      fills++
      return fill.apply(this, args)
    }
    try {
      frames(1)
      const before = image()
      fills = 0
      gap(4)
      assert.equal(fills, 0, 'Redrew unchanged title between animation ticks')
      input('ArrowDown')
      gap(4)
      input('ArrowDown', false)
      assert.ok(fills > 0 && !before.equals(image()), 'Selection waited for the next tick')
      fills = 0
      gap(4)
      assert.equal(fills, 0, 'Redrew unchanged selection')
      gap(5)
      assert.ok(fills > 0, 'Title animation failed to resume')
    } finally {
      ctx.fillRect = fill
    }
  }
  function checkRefresh() {
    // Four callbacks per tick on an in-memory surface. Only the real frame
    // and a changed crosshair should cause paint work between ticks.
    const ctx = surface.getContext('2d')
    const draw = ctx.drawImage
    let draws = 0
    ctx.drawImage = function (...args) {
      draws++
      return draw.apply(this, args)
    }
    const quarter = () => next(((n += 0.25) * 1000) / 60)
    try {
      const before = image()
      quarter()
      assert.equal(draws, 0, 'Repaint on identical frame')
      handlers.pointermove({ clientX: 177, clientY: 73 })
      quarter()
      assert.ok(draws > 0 && !before.equals(image()), 'Reticle update was lost')
      draws = 0
      quarter()
      assert.equal(draws, 0, 'Repaint on stationary reticle')
      handlers.pointerleave()
      quarter()
      assert.ok(draws > 0, 'New tick failed to paint')
    } finally {
      ctx.drawImage = draw
    }
  }
  const gap = (ms) => next(((n += (ms * 60) / 1000) * 1000) / 60)
  const hidden = (value) => {
    sandbox.document.hidden = value
    handlers.visibilitychange()
  }
  return {
    tap,
    frames,
    input,
    checkpoint,
    handlers,
    image,
    checkRefresh,
    checkMenuRefresh,
    gap,
    hidden,
  }
}
const entryFrames = 42
function boot(testHost) {
  const app = launchFile(testHost)
  app.tap('Enter')
  app.frames(entryFrames - 1)
  return app
}
function checkOpening() {
  function enter(method) {
    const memory = {},
      pad = { mapping: 'standard', buttons: [], index: 0 }
    let writes = 0
    const app = launchFile({
      navigator: { getGamepads: () => (method === 'pad' ? [pad] : []) },
      localStorage: {
        getItem: (key) => memory[key] ?? null,
        setItem(key, value) {
          memory[key] = value
          writes++
        },
      },
    })
    // Loading a profile can migrate it. Opening the menu should never write it.
    const atBoot = writes
    app.frames(5)
    if (method === 'click') app.handlers.pointerdown({ clientX: 496, clientY: 14, button: 0 })
    if (method === 'key') app.input('KeyZ')
    if (method === 'pad') pad.buttons[0] = { pressed: true }
    if (method === 'double') {
      app.input('Enter')
      app.input('Enter', false)
    }
    app.frames(4)
    if (method === 'double') {
      app.input('Enter')
      app.input('ArrowDown')
      app.input('ArrowDown', false)
    }
    app.frames(14)
    const halfway = app.image()
    app.frames(entryFrames - 19)
    if (method === 'double') {
      app.handlers.keydown({ code: 'Enter', repeat: true, preventDefault() {} })
      app.input('Enter', false)
    }
    if (method === 'key') app.input('KeyZ', false)
    if (method === 'click') app.handlers.pointerup({ button: 0 })
    pad.buttons[0] = { pressed: false }
    app.frames(1)
    const menu = app.image()
    assert.equal(writes, atBoot, method + ' changed the save while opening the menu')
    if (method !== 'idle') {
      app.tap('Enter') // Ride solo, not Easy.
      assert.ok(!memory['rf2.express.1.run'], method + ' also selected the first menu item')
      app.tap('Escape')
      app.tap('Enter') // Returning to the menu should not replay the opening.
      app.tap('Enter')
      assert.ok(memory['rf2.express.1.run'], method + ' did not reach the playable menu')
      const run = JSON.parse(memory['rf2.express.1.run'])
      assert.equal(run.players.length, 1, method + ' moved the first menu selection')
    }
    return { halfway, menu }
  }
  // Compare at the same elapsed times so movement on the idle screen alone
  // cannot make a missing transition pass the test.
  const idle = enter('idle'),
    key = enter('key')
  assert.ok(!idle.halfway.equals(key.halfway), 'Start did not animate')
  assert.ok(!idle.menu.equals(key.menu), 'Idle screen and menu are identical')
  assert.ok(!key.halfway.equals(key.menu), 'Start animation did not advance')
  for (const method of ['click', 'double'])
    assert.ok(key.menu.equals(enter(method).menu), method + ' entered a different menu')
  enter('pad') // Controller prompts intentionally differ from keyboard prompts.
  const memory = {}
  const reduced = launchFile(
    {
      localStorage: { getItem: (k) => memory[k] ?? null, setItem: (k, v) => (memory[k] = v) },
    },
    true,
  )
  const still = reduced.image()
  reduced.frames(9)
  assert.ok(still.equals(reduced.image()), 'Reduced motion moved the title camera')
  reduced.handlers.pointerdown({ clientX: 146, clientY: 258, button: 0 })
  reduced.frames(12)
  assert.ok(!still.equals(reduced.image()), 'Reduced motion did not reach the menu')
  reduced.handlers.pointerdown({ clientX: 110, clientY: 114, button: 0 })
  reduced.frames(1)
  assert.ok(
    !memory['rf2.express.1.run'],
    'Reduced motion started a ride without choosing a difficulty',
  )
  reduced.tap('Enter')
  assert.ok(memory['rf2.express.1.run'], 'Reduced motion left the menu locked')
}
function checkWarmup() {
  function launch(warm) {
    const idle = [],
      memory = {}
    const localStorage = {
      getItem: (k) => memory[k] ?? null,
      setItem: (k, v) => {
        memory[k] = v
      },
    }
    const a = boot({ localStorage, requestIdleCallback: warm ? (cb) => idle.push(cb) : undefined })
    const runIdle = (remaining = 10) => {
      let n = 0
      while (idle.length) {
        assert.ok(++n < 100, 'Asset warm-up must stop')
        idle.shift()({ timeRemaining: () => remaining })
      }
      return n
    }
    const before = { ...memory }
    a.frames(1)
    const title = a.image()
    const count = runIdle(0)
    if (warm) assert.ok(count > 0)
    assert.deepEqual(before, memory, 'Warm-up wrote to storage')
    assert.deepEqual(a.image(), title, 'Private pilots drew on the live menu')
    a.tap('Enter')
    a.tap('KeyX') // Open weapon selection with a new seed.
    const selecting = a.image()
    if (warm) assert.ok(idle.length, 'Weapon screen did not request local assets')
    a.tap('Escape')
    a.tap('Enter')
    const first = a.image()
    assert.ok(memory['rf2.express.1.run'], 'No opening checkpoint')
    runIdle()
    assert.ok(first.equals(a.image()), 'A late preview overwrote a live frame')
    return [title, selecting, first, memory]
  }
  const cold = launch(false),
    warm = launch(true)
  for (let i = 0; i < 3; i++)
    assert.ok(cold[i].equals(warm[i]), 'Warm and cold pixels differ at screen ' + i)
  assert.deepEqual(cold[3], warm[3], 'Preview changed the live seed, crew or progress')
}
checkOpening()
checkWarmup()
boot().checkMenuRefresh()
let app = boot()
app.tap('ArrowDown')
app.tap('ArrowDown')
app.tap('Enter')
app.tap('ArrowRight')
app.tap('ArrowDown')
app.tap('KeyB')
app.tap('ArrowRight')
app.tap('Escape')
app.tap('ArrowRight')
app.tap('ArrowRight')
for (let i = 0; i < 14; i++) app.tap('ArrowDown')
app.tap('ArrowRight')
for (let i = 0; i < 9; i++) app.tap('ArrowDown')
app.tap('Escape')
app.tap('ArrowUp')
app.tap('ArrowUp')
app.tap('Enter') // Ride solo
app.tap('Enter') // Easy
assert.equal(app.checkpoint().players.length, 1)
assert.equal(app.checkpoint().difficulty, 0)
const seed = app.checkpoint().seed
app.frames(7)
app.checkRefresh()
app.tap('Escape')
app.tap('ArrowDown')
app.tap('Enter')
app.tap('Escape')
app.tap('Escape')
app = boot()
app.tap('Enter')
assert.equal(app.checkpoint().seed, seed)
app.input('KeyF')
app.input('KeyD')
for (let i = 0; i < 32; i++) {
  app.tap('KeyE')
  app.frames(40)
  if (JSON.parse(store['rf2.express.1']).prof.furthest === 1) break
}
assert.equal(JSON.parse(store['rf2.express.1']).prof.furthest, 1)
app.frames(20)
assert.equal(app.checkpoint().mode, 'draft')
app = boot()
app.tap('Enter')
app.frames(15)
app.tap('KeyB')
app.tap('ArrowRight')
app.tap('Escape')
app.frames(16)
app.tap('Enter')
assert.equal(app.checkpoint().level, 2)
app = boot()
app.tap('ArrowDown')
app.tap('ArrowDown')
app.tap('Enter') // Local co-op
app.tap('ArrowDown')
app.tap('Enter') // New ride
app.tap('KeyX') // Easy, manual gear
app.tap('Enter')
app.tap('Enter')
app.tap('Enter')
app.tap('Enter')
assert.equal(app.checkpoint().players.length, 2)
assert.equal(app.checkpoint().difficulty, 0)
app.input('KeyF')
app.input('KeyK')
app.tap('KeyJ')
app.tap('KeyQ')
app.input('ArrowRight')
app.frames(20)
app.handlers.blur()
app.frames(3)
// Boot on every practice fight and preserve the genuine co-op checkpoint.
const live = JSON.stringify(app.checkpoint()),
  career = store['rf2.express.1']
// Take both daily routes from a title that already has a Continue entry.
// Firing during the opening wipe must reach the game, never the menu.
for (const two of [false, true]) {
  const daily = boot()
  daily.tap('KeyQ')
  daily.frames(14)
  if (two) daily.tap('ArrowRight')
  daily.tap('Enter')
  daily.input('KeyS')
  daily.tap('KeyF')
  daily.tap('KeyW')
  if (two) daily.tap('KeyK')
  daily.frames(24)
  daily.tap('Escape')
  daily.tap('ArrowUp') // End daily
  daily.tap('Enter')
  daily.tap('ArrowDown')
  daily.tap('Enter') // Confirm
  daily.frames(17)
  assert.equal(JSON.stringify(daily.checkpoint()), live)
  assert.equal(store['rf2.express.1'], career)
}
for (let boss = 0; boss < 9; boss++) {
  app = boot()
  app.tap('KeyX')
  for (let slot = 0; slot < boss; slot++) app.tap('ArrowDown')
  app.tap('KeyX')
  app.tap('KeyQ')
  app.tap('Enter')
  app.input('KeyF')
  app.input('KeyK')
  app.frames(110)
  app.tap('Escape')
  app.tap('ArrowDown')
  app.tap('ArrowDown')
  app.tap('ArrowDown')
  app.tap('Enter')
  app.frames(12)
  assert.equal(JSON.stringify(app.checkpoint()), live)
  assert.equal(store['rf2.express.1'], career)
}
// A tap made between half-speed steps must still reach the simulation.
// Compare the same drill on the same tick at both playback rates.
function drillFrame(half) {
  const d = boot()
  d.tap('KeyX')
  d.tap('ArrowDown')
  d.tap('ArrowDown')
  d.tap('KeyX')
  if (half) d.tap('KeyB')
  d.input('Enter')
  d.input('Enter', false)
  d.tap('KeyW')
  d.frames(half ? 79 : 39)
  return d.image()
}
assert.ok(drillFrame(true).equals(drillFrame(false)), 'Practice jump diverged at half speed')
assert.equal(JSON.stringify(app.checkpoint()), live)
assert.equal(store['rf2.express.1'], career)
// Play the same real two-pilot arrival through the portable game's loop.
const arrival = JSON.parse(
  fs.readFileSync(new URL('./midboss-starts.json', import.meta.url)),
).fights.find(({ draft }) => draft.players.length === 2)
choose(arrival.draft, arrival.choice)
function rivalFrame(legacyPace) {
  store['rf2.express.1.run'] = JSON.stringify(arrival.draft)
  const prefs = JSON.parse(career)
  if (legacyPace != null) prefs.opts.rivalPace = legacyPace
  store['rf2.express.1'] = JSON.stringify(prefs)
  const play = boot()
  assert.ok(!Object.hasOwn(JSON.parse(store['rf2.express.1']).opts, 'rivalPace'))
  play.input('Enter')
  play.input('Enter', false)
  play.input('KeyF')
  play.input('KeyK')
  play.input('KeyJ')
  play.tap('KeyW')
  play.input('KeyJ', false)
  // Each legacy setting must match the fresh full-speed run at the
  // same wall-clock times, including both pilots' jumps and gunfire.
  play.frames(35)
  const early = play.image()
  play.frames(144)
  const late = play.image()
  assert.ok(!early.equals(late), 'Expected the rival encounter to progress')
  return [early, late]
}
// Interrupt one co-op encounter with no rendering opportunity at all.
// The long interruption must behave like one visible tick, including taps.
function interrupted(ms) {
  store['rf2.express.1.run'] = JSON.stringify(arrival.draft)
  store['rf2.express.1'] = career
  const ride = boot()
  ride.tap('Enter')
  ride.frames(6)
  ride.input('KeyF')
  ride.input('KeyK')
  ride.input('KeyW')
  ride.input('KeyW', false)
  ride.gap(ms)
  const first = ride.image()
  ride.frames(15)
  const settled = ride.image()
  ride.hidden(true)
  ride.hidden(false)
  ride.frames(2)
  const paused = ride.image()
  assert.ok(!settled.equals(paused))
  return [first, settled, paused]
}
const control = interrupted(1000 / 60)
interrupted(1550).forEach((frame, i) =>
  assert.ok(control[i].equals(frame), 'Stalled co-op state diverged at sample ' + i),
)
// Exercise the shipped watchdog, not just the pad decoder. The in-memory
// controller belongs to P2. No simulation frame is allowed inside the gap.
function stalledPad(at) {
  store['rf2.express.1.run'] = JSON.stringify(arrival.draft)
  store['rf2.express.1'] = career
  const pad = { mapping: 'standard', buttons: [], index: 3 }
  let time = 0,
    timer
  const ride = boot({
    navigator: { getGamepads: () => [pad] },
    performance: { now: () => time },
    setTimeout(fn, ms) {
      timer = { fn, due: time + ms }
      return 1
    },
    clearTimeout() {
      timer = undefined
    },
  })
  ride.tap('Enter')
  ride.frames(6)
  const start = ride.image()
  while (timer && timer.due <= 1550) {
    time = timer.due
    pad.buttons[0] = at === 'inside' && time >= 500 && time < 700
    const fn = timer.fn
    timer = undefined
    fn()
  }
  assert.ok(start.equals(ride.image()), 'An unseen watchdog tick changed the game')
  time = 1550
  pad.buttons[0] = at === 'resume'
  ride.gap(1550)
  pad.buttons[0] = false
  ride.frames(10)
  return ride.image()
}
const captured = stalledPad('inside')
assert.ok(captured.equals(stalledPad('resume')), 'Controller jump lost during display stall')
assert.ok(!captured.equals(stalledPad('idle')), 'Expected P2 to jump')

const fullSpeed = rivalFrame()
for (const speed of [100, 75, 50]) {
  const migrated = rivalFrame(speed)
  assert.ok(fullSpeed[0].equals(migrated[0]), 'Legacy pace changed jumps at ' + speed + '%')
  assert.ok(fullSpeed[1].equals(migrated[1]), 'Legacy pace changed gunfire at ' + speed + '%')
}
console.log(
  'Portable file passed. Opening, solo, combat, pause, controls, checkpoint, upgrade, restart, co-op, Daily Express and all nine practice fights.',
)
