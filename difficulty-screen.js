import { clearCount, difficulties, highestUnlocked } from './difficulty.js'
import { newcomer } from './onboarding.js'
import { guns, rules, mods } from './catalog.js'
import { cores } from './cores.js'
import { dailyBest } from './daily.js'
import { rect as r, text, line, cream, mint, R } from './ink.js'
import { action, blade, bound, fog, heading, ink, panel, sun, type } from './panels.js'
import { drawBoss } from './boss.js'
import { drawHero } from './actors.js'
import { drawDeck } from './train.js'
import { world } from './world.js'

const scenery = [5, 0, 4, 6]

// The engine faces left. Drive the landscape, rails and wheels from the
// same distance and keep the crew's boots fixed to their car.
function train(c, level, two, t, looks, ticket) {
  const scene = ticket?.scene ?? scenery[level]
  const speed = 0.12 + level * 0.21
  const distance = t * 14 * (3.8 + speed * 8.3)
  const x = 285 + R(2 * Math.cos(t))
  const track = 171
  c.save()
  c.beginPath()
  c.rect(248, 38, 264, 143)
  c.clip()
  c.save()
  c.translate(0, -25)
  world(c, scene, 180 - distance - t * 123, t, !t)
  c.restore()
  r(c, 248, track, 264, 10, ink)
  r(c, 248, track, 264, 1, cream)
  r(c, 248, track + 1, 264, 2, '#a76753')
  for (let i = 224 + R(distance) % 24; i < 512; i += 24) {
    r(c, i, track + 3, 11, 4, '#594057')
    r(c, i, track + 3, 11, 1, '#927179')
  }
  c.save()
  c.translate(x, track)
  r(c, 106, -24, 27, 5, ink)
  r(c, 110, -23, 23, 1, fog)
  drawBoss(c, {
    preview: true, health: 1, speed, flash: 0, wind: level * 0.18,
    open: 0.08 + level * 0.06 + 0.08 * Math.sin(t * 2),
  }, t)
  c.restore()
  c.save()
  c.translate(x + 125, track - 42)
  c.beginPath()
  c.rect(0, 0, 110, 42)
  c.clip()
  c.translate(0, -244)
  drawDeck(c, 0, -distance / 162, scene)
  c.restore()
  for (let i = 0; i < (two ? 2 : 1); i++) {
    c.save()
    c.translate(x + 125 + (two ? 31 + 42 * i : 49), track - 52)
    const gun = ticket?.guns[i] || (i ? 'scatter' : 'rivet')
    drawHero(c, { id: i, look: looks?.[i], gun, ground: true, vx: 0, angle: -2.97 }, t)
    c.restore()
  }
  for (let y = 38; y < 181; y++) {
    const d = Math.floor((180 - y) / 5)
    r(c, 248, y, d, 1, ink)
    r(c, 248 + d, y, 4, 1, panel)
  }
  c.restore()
}

export function dailyScreen(c, a) {
  const card = a.dailyCard
  const two = a.cursor === 1
  const [name, , description] = rules[card.rule]
  r(c, 0, 0, 512, 288, ink)
  heading(c, 'Daily Express', card.date + ' UTC   /   Seed ' + card.seed, '', a)
  train(c, 1, two, a.opts.calm || a.reduceMotion ? 0 : a.t, a.opts.looks, card)
  type(c, name, 18, 54, sun)
  text(c, '10 legs', 232, 56, fog, 1, 'right')
  text(c, description, 18, 76, cream)
  for (let i = 0; i < 2; i++) {
    const y = 98 + i * 62
    const best = dailyBest(a.prof, card, !!i)
    const hot = a.cursor === i
    const col = hot ? ink : cream
    if (hot) blade(c, 9, y, 226, 51)
    else r(c, 9, y, 222, 51, panel)
    type(c, i ? 'Local co-op' : 'Ride solo', 23, y + 10, col)
    const label = best ? (best.win ? 'Cleared' : 'Leg ' + best.leg) + '   /   ' + best.score + ' pts' : 'No score today'
    text(c, label, 23, y + 31, hot ? ink : best ? mint : fog)
    bound(a, i, 9, y, 226, 51)
  }
  text(c, 'Easy   /   No boss retries or XP', 18, 235, fog)
  text(c, a.offline ? 'Scores in this tab only' : 'Your saved ride stays safe.', 18, 254, mint)
  r(c, 248, 181, 264, 107, panel)
  for (let i = 0; i <= Number(two); i++) {
    const y = 193 + 17 * i
    text(c, 'P' + (i + 1), 262, y, i ? sun : mint)
    const second = card.rule === 3 ? ' + ' + cores[card.seconds[i]][0] : ''
    text(c, guns[card.guns[i]][0] + ' / ' + cores[card.cores[i]][0] + second, 283, y, cream)
  }
  text(c, 'Starter   /   ' + mods[card.starter][0], 262, 229, sun)
  action(c, a, 'Enter', two ? 'Start co-op' : 'Start solo', 262, 248, 233, 27, 'primary')
}

function padlock(c, x, y, color) {
  r(c, x + 2, y, 5, 2, color)
  r(c, x + 1, y + 1, 2, 4, color)
  r(c, x + 6, y + 1, 2, 4, color)
  r(c, x, y + 5, 9, 6, color)
}

export function difficultyScreen(c, a) {
  const level = a.cursor
  const top = highestUnlocked(a.prof)
  const clears = clearCount(a.prof)
  const pick = difficulties[level]
  const ready = level === 0 && newcomer(a.prof)
  r(c, 0, 0, 512, 288, ink)
  heading(c, 'Choose difficulty', (a.two ? 'Local co-op' : 'Solo') + '   /   ' + clears + ' of 4 cleared', '', a)
  train(c, level, a.two, a.opts.calm ? 0 : a.t, a.opts.looks)

  for (const [i, tier] of difficulties.entries()) {
    const active = i === level
    const locked = i > top
    const y = 57 + i * 47
    const col = active ? ink : locked ? fog : cream
    if (active) blade(c, 10, y, 235, 36)
    text(c, '0' + (i + 1), 26, y + 15, active ? ink : fog)
    type(c, tier.name, 48, y + 12, col)
    if (locked) {
      padlock(c, 133, y + 12, col)
      text(c, 'Clear ' + difficulties[i - 1].name, 147, y + 14, col)
    } else if (i < clears) {
      const check = active ? ink : mint
      line(c, 133, y + 17, 136, y + 20, check, 2)
      line(c, 136, y + 20, 142, y + 13, check, 2)
      text(c, 'Cleared', 147, y + 14, check)
    }
    bound(a, i, 10, y, 235, 36)
  }
  text(c, ready ? 'Win a run to unlock Normal.' : clears === difficulties.length ? 'All difficulties cleared.' : 'Win on either route to advance.', 18, 256, fog)

  r(c, 248, 181, 264, 107, panel)
  type(c, pick.name, 268, 193, sun)
  if (ready) {
    text(c, (a.totalLegs === 10 ? 'Express   /   10 legs' : 'Main Line   /   24 legs'), 494, 195, fog, 1, 'right')
    text(c, a.two ? 'Service and Buckshot equipped.' : 'Start with the Service pistol.', 268, 216, cream)
    text(c, 'Retry any boss with your build.', 268, 231, cream)
  } else {
    const lines = a.two && level === 1
      ? ['Two-heart hits. One retry per boss.', 'No retry in the Express finale.']
      : pick.lines
    text(c, lines[0], 268, 216, cream)
    text(c, lines[1], 268, 231, cream)
  }
  if (level > top) {
    padlock(c, 268, 256, fog)
    text(c, 'Clear ' + difficulties[level - 1].name + ' to unlock', 286, 258, fog)
  } else if (!level) {
    // The primary action follows Enter for both new and returning crews.
    action(c, a, ready ? 'KeyX' : 'KeyQ', ready ? 'Choose gear' : 'Ride now', 268, 248, 108, 27)
    action(c, a, 'Enter', ready ? 'Ride now' : 'Choose gear', 382, 248, 112, 27, 'primary')
  } else action(c, a, 'Enter', 'Choose gear', 268, 248, 226, 27, 'primary')
}
