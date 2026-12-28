import { at, cream, mint, rect, text } from './ink.js'
import { bound, action, pauseButton, fog, ink, panel, rule, sun, type } from './panels.js'
import { fresh, guns } from './catalog.js'
import { finishId } from './looks.js'
import { drawHero, drawWeapon, drawFoe } from './actors.js'
import { drawShots } from './shot-art.js'
import { drawDeck } from './train.js'
import { still } from './world.js'
import { fx } from './view.js'
import { comboNotes } from './mutant-art.js'
import { gunPaths, nextSmith, pathHooks } from './gun-paths.js'
import { addFoe, start } from './run.js'
import { api, dt, shoot, projectiles } from './sim.js'

// A self-contained firing range uses real volleys, cooldowns and hit checks.
// Never advance the train, play audio, or borrow the ride's random stream.
const previews = new WeakMap()
function range(pilot, path) {
  const g = start(7729, [pilot.gun], fresh(), false, false)
  Object.assign(g, { cam: 0, left: 4, right: 244, ceiling: 154, clock: 0,
    arena: true, foes: [], enemy: [], fx: [], traps: [], gates: [] })
  const p = g.players[0]
  Object.assign(p, { id: pilot.id, x: 48, look: pilot.look, evolution: path.id, pathState: {} })
  if (p.id) g.players.unshift({ id: 0, hp: 0 })
  const near = path.gun === 'maul' ? 118 : 143
  addFoe(g, 'hound', near, 235)
  addFoe(g, 'wasp', 207, 193)
  if (path.id === 'aftershock' || path.id === 'quickdraw') addFoe(g, 'hound', 19, 235)
  for (const e of g.foes) e.hp = e.max = 1e6
  return { g, p, path, frame: 0 }
}

function advance(state) {
  const { g, p, path } = state, i = state.frame++
  g.clock += dt
  g.sounds.length = 0
  g.fx = g.fx.filter(f => (f.life -= dt) > 0)
  for (const e of g.foes) {
    e.hitT -= dt
    e.flash = Math.max(0, e.flash - dt * 10)
    e.x += (e.home - e.x) * 0.05
    e.y += (e.base - e.y) * 0.05
  }
  const jump = Math.max(0, Math.min(1, (i - 42) / 43))
  const run = path.id === 'redshift'
  const x = run ? 82 - 46 * Math.cos(i * 0.087) : 58 + 29 * Math.sin((i - 19) / 29)
  const y = 234 - 51 * Math.sin(jump * Math.PI)
  // Leave the tossed coin in view before cashing it in. Let the revolver
  // paint a whole crowd instead of spending its first mark immediately.
  const fire = path.id === 'quickdraw' ? i === 40 || i === 119
    : path.id === 'bankheist' ? i < 29 || (i >= 65 && i < 102)
    : i < 91 || (i >= 120 && i < 145)
  const u = { fire, kick: i === 97, jump: i === 42 }
  p.vx = (x - p.x) / dt
  p.vy = (y - p.y) / dt
  p.x = x
  p.y = y
  p.face = i > 96 && i < 116 ? -1 : 1
  p.ground = jump === 0 || jump === 1
  p.angle = p.face < 0 ? Math.PI : api.angle(p, g.foes[Number(i > 43 && i <= 84)])
  if (path.id === 'bankrobber') p.angle = -0.82
  if (path.id === 'sunskip') p.angle = 0.29
  if (path.id === 'dragon') p.angle += Math.sin(i / 9) * 0.24
  p.dash = i >= 97 && i < 103 ? 0.08 : 0
  p.fireAnim = Math.max(0, p.fireAnim - dt * 8)
  p.ready -= dt
  pathHooks.tick(g, p, u, api)
  if (u.jump) pathHooks.jump(g, p, api)
  if (u.kick) pathHooks.kick(g, p, g.foes[0], api)
  if (fire && p.ready <= 0) shoot(g, p, p.angle)
  if (i === 85) pathHooks.land(g, p, 290, api)
  pathHooks.after(g, p, u, api)
  projectiles(g)
}

function preview(c, pilot, path, t, scene) {
  let state = previews.get(pilot)
  const elapsed = state ? Math.round((t - state.last) / dt) : 0
  if (state?.path !== path || state.frame >= 174 || elapsed < 0) {
    state = range(pilot, path)
    previews.set(pilot, state)
  }
  if (!state.frame) advance(state)
  else for (let i = 0; i < Math.min(4, elapsed); i++) advance(state)
  state.last = t
  const { g, p } = state
  c.save()
  c.beginPath()
  c.rect(244, 47, 250, 107)
  c.clip()
  c.translate(244, -103)
  c.drawImage(still(scene, 'ticket'), 0, 150)
  rect(c, 0, 150, 250, 107, '#11122562')
  drawDeck(c, 0, t, scene)
  for (const e of g.foes) at(c, e.x, e.y, 1, () => drawFoe(c, e, g.clock))
  pathHooks.draw(c, g, 0)
  drawShots(c, g, 0, 0, false, 0)
  for (const f of g.fx) fx(c, f, g)
  at(c, p.x, p.y, 1, () => drawHero(c, p, g.clock))
  c.restore()
}

// Keep both halves of an action together when the description has two beats.
function actions(description) {
  const s = description.replace(/\.$/, '')
  const words = s.split(' ')
  let best = Infinity, out
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ')
    const score = Math.max(a.length, b.length) - (a.endsWith('.') ? 5 : 0)
    if (score < best && a.length <= 24 && b.length <= 24) {
      out = [a, b]
      best = score
    }
  }
  return out
}
function option(c, a, pilot, path, t) {
  const y = 47 + path.slot * 79, lit = a.cursor === path.slot
  const color = lit ? path.color : fog
  const twin = path.gun === 'twin', label = twin ? 96 : 87
  rect(c, 18, y, 215, 72, lit ? '#30314e' : panel)
  rect(c, 18, y, 3, 72, lit ? path.color : rule)
  rect(c, 21, y, twin ? 70 : 58, 72, lit ? '#232540' : '#191b32')
  at(c, twin ? 56 : 50, y + 35 + Math.sin(t * 4 + path.slot) * (lit ? 2 : 0), 2, () => {
    const offset = { twin: 0, maul: -11, saw: -11, rail: -10 }
    c.translate(offset[path.gun] ?? -9, 0)
    drawWeapon(c, path.gun, t, 0, false, finishId(pilot.look, 'weapon'), path)
  })
  type(c, path.name, label, y + 14, color)
  const [first, second] = actions(path.desc)
  text(c, first, label, y + 35, lit ? cream : fog)
  text(c, second, label, y + 48, lit ? cream : fog)
  bound(a, path.slot, 18, y, 215, 72)
}

export function evolutionScreen(c, a) {
  const g = a.g, p = nextSmith(g), paths = gunPaths[p.gun], path = paths[a.cursor]
  const color = p.id ? sun : mint
  rect(c, 0, 0, 512, 288, ink)
  pauseButton(c, a)
  rect(c, 46, 10, 24, 17, color)
  text(c, 'P' + (p.id + 1), 52, 15, ink)
  type(c, 'Evolve ' + guns[p.gun][0], 78, 13)
  text(c, 'Choose one for this ride', 494, 15, fog, 1, 'right')
  rect(c, 0, 37, 512, 1, rule)
  const t = a.opts.calm || a.reduceMotion ? 0 : a.t
  for (const choice of paths) option(c, a, p, choice, t)
  preview(c, p, path, t, g.scene)
  rect(c, 244, 154, 250, 2, path.color)
  comboNotes(c, g, p, path, t)
  action(c, a, 'Enter', 'Evolve  /  ' + path.name, 244, 252, 250, 25, 'primary')
}
