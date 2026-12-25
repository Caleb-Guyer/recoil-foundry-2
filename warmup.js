import { destinations } from './scenery.js'
import { fresh } from './catalog.js'
import { start, stage } from './run.js'
import { step } from './sim.js'
import { playfield } from './view.js'
import { touchScene } from './world.js'
import { canvas } from './ink.js'
import { freightItems, loadCargo, setupFreight } from './freight.js'
import { mutationIds, setupMutations } from './mutations.js'

// Exercise the equipment that can all fire together after Continue. This
// crew has its own RNG and profile. Never step the live game, send sound
// events to the mixer or poll an input device while warming the artwork.
function preview(seed, intro) {
  const game = start(seed, ['twin', 'rail'], fresh(), false, intro, {
    cores: ['cr_echo', 'cr_turret'],
  })
  for (const p of game.players) {
    p.mutation = 'arsenal'
    p.genes = Object.fromEntries(mutationIds.map((k) => [k, 3]))
  }
  for (const k of Object.keys(freightItems)) {
    for (let n = game.cargo?.[k] || 0; n < 4; n++) loadCargo(game, k)
  }
  setupFreight(game)
  setupMutations(game)
  return game
}

function* poses(seed, intro, initial, previewDraw) {
  const game = preview(seed, intro)
  // Warm the emergency renderer once, too. Cold compilation during a
  // late worker reply can otherwise postpone that reply even longer.
  const ctx = (!previewDraw || initial) && canvas(512, 288, () => {}).getContext('2d')
  const sky = ctx && [canvas(1, 1, () => {})]
  if (initial) destinations(game)
  else yield
  for (let i = 0; i < 10; i++) {
    const pilot = { move: 1, fire: true, jump: i === 0, hold: true, special: i === 0 }
    step(game, [pilot, { ...pilot, kick: i === 7 }])
    game.sounds.length = 0
    if (!initial || i) yield
    // A landscape might still be on its way from the worker. Warm the
    // foreground independently, without forcing synchronous generation.
    if (previewDraw) previewDraw(game)
    if (!previewDraw || (initial && !i))
      playfield(ctx, game, false, [], false, touchScene(game.scene) || sky)
    yield
  }
  // The opening has no working track or rival warning. Exercise both
  // once on the disposable crew, in the idle turn after its last pose.
  if (initial) {
    game.level = 3
    stage(game, { job: 'heist', scene: game.scene, mod: 'normal' })
    // First use of the moving track and strike logic is in the step
    // after departure. Keep it separate from construction and drawing.
    yield
    step(game, game.players.map(() => ({ move: 1, fire: true, jump: true })))
  }
}

// Cold compilation happens once alongside startup, before the menu
// begins animating. All subsequent poses yield between updates and draws.
export function primeCombat(a, host = globalThis, previewDraw) {
  if (!host.requestIdleCallback || host.document?.hidden) return
  let generation = 0,
    seed
  function schedule(frames, initial) {
    const version = ++generation
    if (initial) frames.next()
    let skipped = 0
    function warm(deadline) {
      if (generation !== version || a.g || host.document?.hidden) return
      if (deadline.timeRemaining() >= 3 || ++skipped >= 3) {
        skipped = 0
        if (frames.next().done) return
      }
      host.requestIdleCallback(warm)
    }
    host.requestIdleCallback(warm)
  }
  schedule(poses(10, false, true, previewDraw), true)
  // The route seed first becomes available during gear selection.
  return () => {
    if (!a.seed || a.seed === seed || a.g || (a.screen !== 'arm' && a.screen !== 'core')) return
    seed = a.seed
    schedule(poses(seed, a.prof.runs === 0, false, previewDraw), false)
  }
}
