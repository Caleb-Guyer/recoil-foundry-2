import { preparePresentation, combatDisplay } from './presentation.js'
import { runFrames, refreshClock, stepClock } from './display.js'
import { model, act, tick, pause, playSpeed } from './session.js'
import { checkSaves } from './saves.js'
import { feedbackURL } from './beta.js'
import { feedbackDestination, pairResults } from './ride-feedback.js'
import { copyDaily } from './daily.js'
import { highestUnlocked } from './difficulty.js'
import { render } from './ui.js'
import { Soundtrack, bossMood, bossIntroFrames } from './audio.js'
import { arrivals } from './arrival.js'
import { bossSequence } from './boss-sequence.js'
import { trackAction } from './track-action.js'
import { landscapeMood } from './landscape-music.js'
import { fieldOffset } from './combat-ui.js'
import { battleDisplay } from './battle-display.js'
import { menuMotion } from './menu-motion.js'
import { primeCombat } from './warmup.js'
import { Pads } from './pad.js'
import { nextSmith } from './gun-paths.js'
import { sceneryPlanner } from './scenery.js'
const surface = document.getElementById('rail'),
  c = surface.getContext('2d', { alpha: false }),
  a = model(),
  band = new Soundtrack(),
  pads = new Pads()
// Keep frequent updates to the field independent of the page around it.
if (surface.style) surface.style.willChange = 'transform'
preparePresentation()
const keepDisplay = combatDisplay()
a.reduceMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const motion = menuMotion(c, a)
const trackFight = bossSequence()
const trackLeg = trackAction()
let scoredEnding
const entrances = arrivals(a, (id) => {
  band.restartBoss()
  return bossIntroFrames(id)
})
const display = battleDisplay(c, a, globalThis, motion.present)
const warmScenery = sceneryPlanner(globalThis, display?.share)
warmScenery(a)
const warmOpening = primeCombat(a, globalThis, display?.preview)
const elapsedSeconds = refreshClock()
const stepsDue = stepClock()
// Give the canvas link a native Tab/Enter equivalent on the same menus.
const feedbackLink = feedbackURL && document.querySelector?.('#beta-feedback')
if (feedbackLink) feedbackLink.href = feedbackURL
let focused = true
// Replays replace the input bindings below. They never poll physical pads.
let capturePad,
  inputRevision = 0
function onDisplayGap() {
  if (!focused || document.hidden) return
  if (a.screen === 'play') capturePad?.()
  // Only refill the existing score. Cues stay tied to visible game ticks.
  if (!band.mood) return
  band.update(a.screen === 'pause' || a.screen === 'confirm' ? 'pause' : band.mood)
}
const held = new Set(),
  tap = new Set()
// The start prompt belongs to a new page, never to a saved run. Coming
// back from a ride, Options or Practice goes straight to the menu.
const calmStart = a.opts.calm || a.reduceMotion
const menuLabel = surface.getAttribute?.('aria-label')
a.intro = { frame: -1, duration: calmStart ? 10 : 36, calm: !!calmStart }
surface.setAttribute?.(
  'aria-label',
  'Recoil Foundry 2. Press any key, click, or press a controller button to start.',
)
let mouse = (a.mouse = { x: 0, y: 0, active: false }),
  fire = false,
  arrowShot = null
capturePad = () => pads.capture(a.two)
function clearInputs() {
  inputRevision++
  pads.clearPending()
  held.clear()
  tap.clear()
  arrowShot = null
  fire = false
  mouse.active = false
  a.hoverKey = null
}
function send(key, index) {
  inputRevision++
  if (a.intro) {
    if (a.intro.frame < 0) {
      clearInputs()
      a.intro.frame = 0
      a.sounds.push(['press', 0, 1])
    }
    return
  }
  const from = a.screen, previous = a.g
  if (from === 'over' && previous.daily && key === 'KeyX') {
    if (a.age > 0.3 && !motion.changing) copyDaily(previous, navigator.clipboard)
    return
  }
  if (from === 'over' && (key === 'KeyQ' || key === 'feedback') && motion.changing) return
  motion.interact()
  act(a, key, index)
  if (a.g && a.g !== previous) {
    // Show both pilots' controls before either one moves. Continue can
    // enter co-op from a solo title layout, where the lone pad was P1.
    const [left, right] = pads.seats
    const swap = !pads.two && left?.online && !right?.online
    a.pilotPads = a.two
      ? [!!left?.online && !swap, !!right?.online || !!swap]
      : [!!a.padHints]
  }
  if (!a.g || a.screen === 'play' || (from === 'pause' && a.g.mode === 'draft' && !a.pausedStop))
    a.padLost = 0
  entrances.observe()
  motion.sync(key)
  if (from !== a.screen) clearInputs()
  keepDisplay(focused && a.screen, true)
}
// Follow the displayed pilot, including a second core and a specimen
// queue where only one pilot still has room. Shared tickets have no owner.
function menuPilot() {
  if (!a.two) return
  if (a.screen === 'arm') return a.guns.length
  if (a.screen === 'core') return a.rule === 3 ? a.seconds.length : a.cores.length
  if (a.screen === 'mutant' && !a.inspectMutation) return a.mutantPilot
  if (a.screen === 'splice') return a.g.splices[0].pilot
  if (a.screen === 'evolve') return nextSmith(a.g).id
}
function samplePads() {
  const owner = menuPilot()
  const pad = pads.sample(a.two, !!a.intro, a.screen === 'skins', !!a.g || owner != null, owner)
  if (owner != null && pads.start) {
    // Either pilot can pause a personal stop. Before launch, an unplugged
    // owner leaves the other pad just one way out, without picking for them.
    if (a.g) pad.press = ['KeyP']
    else if (pads.seats[owner]?.online === false) pad.press = ['Escape']
  }
  if (pad.disconnected && a.g) {
    clearInputs()
    // KeyP pauses both combat and pending choices, including the back
    // page of a splice. It cannot confirm an item or resume a paused game.
    if (a.screen !== 'pause') send('KeyP')
    if (a.screen === 'pause') a.padLost |= pad.disconnected
  }
  return pad
}
window.addEventListener('gamepaddisconnected', e => pads.disconnect(e.gamepad))
window.addEventListener('keydown', (e) => {
  if (feedbackLink && e.target === feedbackLink) {
    if (e.code === 'Escape') feedbackLink.blur()
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Backspace'].includes(e.code))
    e.preventDefault()
  if (e.repeat && !((a.screen === 'skinGrid' || a.screen === 'skins') &&
      ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) &&
      !(browsing() && ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code))) return
  band.unlock()
  if (a.screen !== 'play' || e.code === 'Escape' || e.code === 'KeyP') {
    a.padHints = false
    a.hoverKey = null
    const cycle = a.screen === 'skins' && e.shiftKey
    if (cycle && e.code === 'ArrowLeft') send('previousPart')
    else if (cycle && e.code === 'ArrowRight') send('nextPart')
    else send(e.code)
    return
  }
  held.add(e.code)
  tap.add(e.code)
  // A short direction + trigger chord can finish between ticks. Only
  // remember overlapping keys, so a separate drop stays a plain drop.
  if ((e.code === 'KeyS' || e.code === 'KeyF') && down('KeyS') && down('KeyF'))
    tap.add('downShot1')
  if (a.two && (e.code === 'ArrowDown' || e.code === 'KeyK') && down('ArrowDown') && down('KeyK'))
    tap.add('downShot2')
  if (!a.two && down('KeyF') && (e.code === 'KeyF' || e.code.startsWith('Arrow')))
    arrowShot = arrowAim()
  if (e.code === 'KeyF' || (e.code.startsWith('Arrow') && !a.two)) mouse.active = false
})
window.addEventListener('keyup', (e) => held.delete(e.code))
function point(e) {
  let b = surface.getBoundingClientRect()
  mouse.x = ((e.clientX - b.left) * 512) / b.width
  mouse.y = ((e.clientY - b.top) * 288) / b.height
  const x = motion.pointerX(mouse.x, mouse.y)
  let hit = a.bounds.find((o) => x >= o.x && x < o.x + o.w && mouse.y >= o.y && mouse.y < o.y + o.h)
  // Crossing a locked row on the way to Choose gear must not hide the
  // button. A deliberate click can still inspect that difficulty.
  const locked = a.screen === 'difficulty' && hit?.i > highestUnlocked(a.prof)
  const fitted = a.screen === 'draft' && a.g.m[a.g.choices[hit?.i]?.id]
  if (a.screen !== 'play' && Number.isInteger(hit?.i) && !locked && !fitted) {
    if (a.screen === 'book' && a.fusionPage && a.cursor !== hit.i) a.swapPart = false
    a.cursor = hit.i
  }
  if (a.screen !== 'play') {
    inputRevision++
    a.padHints = false
    a.hoverKey = hit?.key ?? null
  }
  return hit
}
// Repeating directions is reserved for browsable lists. Never repeat a
// confirmation, change a setting or trigger a combat action by scrolling.
function browsing() {
  return (
    ['book', 'journal', 'mutant', 'difficulty', 'arm', 'core', 'finals', 'skins', 'skinGrid'].includes(a.screen) ||
    (a.screen === 'records' && [1, 3, 4].includes(a.tab))
  )
}
let lastScroll = -Infinity
surface.addEventListener(
  'wheel',
  (e) => {
    if (!browsing() || !e.deltaY || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    if (a.t - lastScroll < 0.075) return
    lastScroll = a.t
    a.padHints = false
    a.hoverKey = null
    send(e.deltaY > 0 ? 'ArrowDown' : 'ArrowUp')
  },
  { passive: false },
)
surface.addEventListener('pointermove', (e) => {
  if (a.intro || (motion.changing && a.screen !== 'play')) return
  point(e)
  if (a.screen === 'play' && !held.has('KeyF')) mouse.active = true
})
surface.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.button !== 2) return
  if (a.intro && e.button !== 0) return
  band.unlock()
  if (a.intro) {
    a.padHints = false
    send('Enter')
    return
  }
  let hit = point(e)
  // Match the results menu's input delay, including with reduced motion.
  // A shot as a pilot falls must not open an external page.
  if (e.button === 0 && hit && (hit.key === 'feedback' ||
      (a.showPair && ['pairLink', 'P1', 'P2'].includes(hit.key)))) {
    if (motion.changing || (a.screen === 'over' && a.age <= 0.3)) return
    if (hit.key === 'feedback' && pairResults(a)) return send('feedback')
    const url = feedbackDestination(a, hit.key)
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
    return
  }
  motion.interact()
  if (a.screen !== 'play') {
    if (e.button === 2) send('Escape')
    else if (hit) send(hit.key, hit.i)
    return
  }
  mouse.active = true
  if (e.button === 0) {
    fire = true
    tap.add('fire')
  }
  if (e.button === 2) {
    tap.add('kick')
    held.add('kick')
  }
})
window.addEventListener('pointerup', (e) => {
  if (e.button === 0) fire = false
  if (e.button === 2) held.delete('kick')
})
window.addEventListener('pointercancel', clearInputs)
surface.addEventListener('pointerleave', () => {
  inputRevision++
  a.hoverKey = null
  if (!fire) mouse.active = false
})
surface.addEventListener('contextmenu', (e) => e.preventDefault())
function onBlur() {
  focused = false
  clearInputs()
  pause(a)
  band.update('pause')
}
window.addEventListener('blur', onBlur)
window.addEventListener('storage', (e) => {
  if (!checkSaves(a, e.key) && a.screen === 'play' && !a.g.practice) {
    clearInputs()
    pause(a)
  }
})
window.addEventListener('focus', () => {
  focused = true
  // Buttons already held on return aren't a fresh Start or confirmation.
  samplePads()
  last = 0
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBlur()
  else {
    focused = document.hasFocus?.() ?? true
    samplePads()
    last = 0
  }
})
const down = (k) => held.has(k),
  hit = (k) => tap.has(k)
function arrowAim() {
  const x = Number(down('ArrowRight')) - Number(down('ArrowLeft'))
  const y = Number(down('ArrowDown')) - Number(down('ArrowUp'))
  return x || y ? Math.atan2(y, x) : null
}
function commands(p, pad) {
  const second = p.id === 1
  const [lt, rt, j, d, f, k] = second
    ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL']
    : ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyE']
  const linkKey = second ? 'KeyI' : 'KeyR'
  const paired = p.hp && a.g.spotter && a.g.spotter.id !== p.id
  // Remember the last active device separately for each seat. A pad can
  // belong to P2 while P1 is using the keyboard in the same frame.
  const hints = (a.pilotPads ??= [])
  if (pad.move || pad.up || pad.hold || pad.jump || pad.drop || pad.fire || pad.kick || pad.special ||
      (paired && pad.link))
    hints[p.id] = true
  else if (
    down(lt) ||
    down(rt) ||
    down(j) ||
    down(d) ||
    hit(f) ||
    down(f) ||
    (paired && (down(linkKey) || hit(linkKey))) ||
    hit(k) ||
    hit(second ? 'KeyJ' : 'KeyQ') ||
    (!second && (fire || hit('kick') || down('Space')))
  )
    hints[p.id] = false
  const move = Number(down(rt)) - Number(down(lt)) || pad.move
  const jumpTap = hit(j) || (!second && hit('Space'))
  const trigger = down(f) || hit(f)
  const u = {
    move,
    // A controller jump normally includes one held tick. Keep that
    // first tick when the whole press fell between displayed frames.
    hold:
      down(j) ||
      (!second && down('Space')) ||
      pad.hold ||
      pad.jump ||
      (jumpTap && playSpeed(a) < 1),
    jump: jumpTap || pad.jump,
    drop: hit(d) || pad.drop,
    down: down(d) || pad.down || (trigger && hit(second ? 'downShot2' : 'downShot1')),
    fire: trigger || pad.fire || (!second && (fire || hit('fire'))),
    special: hit(second ? 'KeyJ' : 'KeyQ') || pad.special,
    kick: hit(k) || pad.kick || (!second && hit('kick')),
    angle: pad.angle,
  }
  if (paired && (pad.link || down(linkKey) || hit(linkKey))) u.link = true
  if (!second) {
    const aim = a.two ? null : arrowAim()
    if (aim != null) u.angle = aim
    else if ((fire || hit('fire') || (mouse.active && !down(f) && !pad.fire)) && !hit('KeyF'))
      u.angle = Math.atan2(mouse.y - a.g.lift - fieldOffset(a.g) - p.y, mouse.x + a.g.cam - p.x)
    else if (trigger && u.angle == null) u.angle = arrowShot
  }
  if (!a.opts.assist && u.angle == null && !u.down) {
    u.angle = (move || p.face) > 0 ? 0 : Math.PI
    u.facingAim = true
  }
  if (p.hp <= 1 && a.g.rescues && a.g.players[1 - p.id]?.hp === 1) {
    // A fall can knock out the pilot this very tick. Remember the
    // original stick direction so holding it doesn't count as new aim.
    if (!p.hp && pad.up) u.hold = true
    if (pad.angle != null && !move && !u.hold && !u.down) {
      u.spotDX = Math.cos(pad.angle)
      u.spotDY = Math.sin(pad.angle)
    }
    if (p.hp) return u
    u.callHeld = down(k) || pad.kickHeld || (!second && down('kick'))
    if (!second && (move || u.hold || u.down || pad.fire)) mouse.active = false
    if (!second && mouse.active) {
      u.spotX = mouse.x
      u.spotY = mouse.y - fieldOffset(a.g)
    }
  }
  return u
}
let last = 0,
  lastTick = 0,
  lag = 0
let drawnGame, drawnTick, reticleX, reticleY, drawnScreen, drawnRevision
function paint() {
  // A fast display can request several frames between simulation steps.
  // Menus animate on those same ticks. Refresh immediately on an input
  // between ticks, including pointer highlights and the live reticle.
  const game = a.screen === 'play' ? a.g : null
  const x = mouse.active ? mouse.x : null
  const y = mouse.active ? mouse.y : null
  if (
    game === drawnGame &&
    drawnScreen === a.screen &&
    drawnRevision === inputRevision &&
    drawnTick === a.t &&
    x === reticleX &&
    y === reticleY
  )
    return
  motion.sync()
  if (game || !a.g) {
    a.encounter = trackFight(game)
    a.landscape = trackLeg(a.encounter ? null : game, game && band.landscapeBeat(game.scene))
  }
  if (a.screen === 'title' || a.screen === 'replace')
    a.menuPhase = band.menuPhase() ?? (a.t * 2.4) % 1
  warmScenery(a)
  if (!game) {
    display?.reset()
    warmOpening?.()
  }
  const queued = game && display?.draw()
  if (!queued) {
    render(motion.target(), a)
    motion.present()
  }
  if (feedbackLink && (!game || drawnScreen !== 'play')) {
    const ready = !a.intro && !motion.changing && (a.screen !== 'over' || a.age > 0.3)
    const hide = !!game || !ready || !a.bounds.some(b => b.key === 'feedback')
    if (!hide) {
      const url = feedbackDestination(a, 'feedback')
      if (feedbackLink.href !== url) feedbackLink.href = url
      const label = pairResults(a) ? 'Co-op feedback · Choose your pilot in a new tab'
        : 'Beta feedback · Opens Google Forms in a new tab'
      if (feedbackLink.textContent !== label) feedbackLink.textContent = label
    }
    if (feedbackLink.hidden !== hide) feedbackLink.hidden = hide
  }
  drawnScreen = a.screen
  drawnRevision = inputRevision
  drawnGame = game
  drawnTick = a.t
  reticleX = x
  reticleY = y
  return queued ? 'queued' : true
}
function frame(now, alternate) {
  // Scale elapsed time only. All movement and hit tests still run in
  // fixed simulation steps. Taps stay queued until the next such step.
  const speed = playSpeed(a)
  const elapsed = elapsedSeconds(last, now)
  lag += speed * elapsed
  let steps = stepsDue(lag, elapsed, speed, (now - lastTick) / 1000, last !== 0 && a.screen === 'play')
  last = now
  if (steps) lastTick = now
  while (steps-- > 0) {
    if (!focused) {
      lag -= 1 / 60
      continue
    }
    const startingScreen = a.screen,
      pad = samplePads()
    if (pad.press.length) band.unlock()
    if (a.screen !== 'play') {
      if (pad.press.length) {
        a.padHints = true
        a.hoverKey = null
        // A pilot starting the next ride wins over a simultaneous QR request.
        const key = pad.press[0]
        send(a.screen === 'over' && pad.press.includes('Enter') ? 'Enter' :
          key === 'KeyQ' && pairResults(a) ? pad.press[1] || key : key)
      }
    } else if (pads.start) send('Escape')
    const inputs =
      startingScreen === a.screen && a.screen === 'play'
        ? a.g.players.map((p) => commands(p, pad.players[p.id]))
        : []
    const presenting = entrances.holding(inputs, tap.has('Enter'), speed)
    const level = a.g?.level
    tick(a, inputs, motion.boarding(inputs, tap.has('Enter')) || presenting)
    entrances.observe(inputs)
    if (a.screen === 'play' && level !== a.g.level) motion.sync(undefined, inputs)
    if (a.intro && a.intro.frame >= 0 && ++a.intro.frame >= a.intro.duration) {
      a.intro = null
      clearInputs()
      if (menuLabel) surface.setAttribute('aria-label', menuLabel)
    }
    arrowShot = null
    tap.clear()
    lag -= 1 / 60
  }
  // Start the battle worker before scheduling sound. The mixer still
  // receives the complete cue list for this exact simulation step.
  paint()
  playSounds(speed)
}
function playSounds(speed) {
  let g = a.g,
    mood =
      a.screen === 'play'
        ? g.finale?.phase === 3
          ? g.job === 'ghost'
            ? 'midnight'
            : 'shutters'
          : (bossMood(g) ?? landscapeMood(g.scene))
        : a.screen === 'over'
          ? g.mode === 'win'
            ? 'victory'
            : 'dead'
          : ['pause', 'confirm'].includes(a.screen) || document.hidden
            ? 'pause'
            : a.screen === 'signal' && g.signal?.id === 'night'
              ? 'junction'
              : [
                    'signal',
                    'draft',
                    'prize',
                    'journal',
                    'book',
                    'heirloom',
                    'evolve',
                    'splice',
                    'vaultbook',
                  ].includes(a.screen)
                ? 'rest'
                : ['difficulty', 'arm', 'core', 'mutant', 'finals'].includes(a.screen)
                  ? 'gear'
                  : 'title'
  band.mix(a.opts.music / 10, a.opts.fx / 10)
  const audible = focused && !document.hidden
  keepDisplay(audible && a.screen)
  const encounter = a.screen === 'play' ? a.encounter : null
  if (encounter?.endAt != null && scoredEnding !== encounter) {
    scoredEnding = encounter
    if (audible) band.bossFall(encounter.id)
  }
  band.update(audible ? mood : 'pause', encounter?.progress ?? a.landscape?.action)
  for (let list of [a.sounds, g?.sounds || []]) {
    if (audible) for (const [name, x, chain] of list) band.play(name, x, chain, speed)
    list.length = 0
  }
}
render(c, a)
runFrames(surface, frame, globalThis, onDisplayGap, display)
