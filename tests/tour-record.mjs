// Node-only recorder for one continuous Main Line campaign. All upgrades,
// rival attacks, rewards and damage are resolved by the normal game code.
import assert from 'node:assert/strict'
import { model, tick, act } from '../session.js'
import { startReplay } from './tour-kit.js'
import { extraCost } from '../signals.js'
import { control } from './campaign.mjs'
import { react } from './chime.mjs'

import { bosses } from '../catalog.js'
import { loopPilot } from './loop-pilot.mjs'
import { conductorPilot } from './conductor-pilot.mjs'
import { createLegPilot } from './leg-pilot.mjs'

// Generate the last leg from live warnings when building the recording.
// Browser playback receives the captured inputs only.
const playFinal = createLegPilot({
  limit: 90, teamwork: true, 'read-tells': true, counter: true, split: true,
  adapt: true, react: true,
})

export function recordTour({
  max = false,
  loop = false,
  seed = 3717316,
  guns = ['twin', 'rail'],
  paths = [0, 1],
  options = { cores: ['cr_echo', 'cr_turret'], rivalArmor: true },
  ticket,
} = {}) {
  const a = model()
  // The recorder scripts every stop, including purchases and side deals.
  a.opts.fullStops = true
  const g = startReplay(seed, guns, options, max)
  const initial = JSON.parse(JSON.stringify(g))
  a.g = g
  a.prof = g.profile
  a.two = true
  a.screen = 'play'
  const actions = [],
    legs = []
  const menuTicks = loop ? 24 : 16
  function select(index, key = 'Enter') {
    for (let i = 0; i < menuTicks; i++) tick(a)
    actions.push({ key, index })
    act(a, key, index)
  }
  let ticks = 0,
    maxShots = 0
  while (a.screen === 'play') {
    let i = 0
    function step(_, inputs) {
      actions.push(inputs)
      tick(a, inputs)
      g.sounds.length = a.sounds.length = 0
      maxShots = Math.max(maxShots, g.shots.length)
      ticks++
      i++
    }
    if (g.level === g.totalLegs && !g.conductor) {
      const boss = g.foes.find(e => e.kind === g.job)
      function tradeCounters(game, inputs) {
        // Save the last spring on each seat for trading green counters.
        // A spent spring can leave the closer pilot unable to break Backfire.
        if (boss?.duel && !boss.loaded)
          for (const p of game.players) if (p.springs < 2) inputs[p.id].kick = false
        step(game, inputs)
      }
      playFinal({ bosses, step: tradeCounters }, g)
    } else while (i < (g.loopBoss || g.conductor ? 5400 : 3600) && a.screen === 'play') {
      step(g, g.players.map(p => {
        if (g.loopBoss) return loopPilot(g, p, i)
        if (g.conductor) return conductorPilot(g, p, i)
        const u = control(g, p, 'tech', i)
        // Regroup after the last bounty. A faster pilot used to end the
        // level while the partner was still half a screen behind.
        if (max && g.job === 'bounty' && g.done >= g.total) {
          const mate = g.players[1 - p.id]
          if (mate.hp && p.x - mate.x > 96) u.move = 0
        }
        // The max loadout's orbiting guns can keep fighting while the
        // pilots land. Don't restart Jet Stream just outside pickup range.
        if (max && g.job === 'quarry') {
          const ore = g.drops.find(d => d.kind === 'ore')
          if (g.world?.updraft && ore && ore.y >= p.y) u.hold = false
          // A bubble column can hold both pilots directly above the ore.
          // Use an unmarked kick to dash down once lined up over the pickup.
          if (ore && ore.y - p.y > 50 && Math.abs(ore.x - p.x) < 12 &&
              !p.ground && !p.dashCD && !p.target && p.springs &&
              g.flora.some(z => z.kind === 'bubble' && Math.abs(z.x - p.x) < 22)) {
            u.angle = Math.PI / 2
            u.kick = true
          }
        }
        return g.show && p.hp ? react(g, p, i, u) : u
      }))
    }
    legs.push([g.level, g.job, g.scene, i, g.players.map((p) => p.hp)])
    if (loop && !g.loop && g.mode === 'win') {
      select(1)
      assert.equal(g.loop, 1)
      assert.equal(g.level, 1)
      assert.ok(g.raid && g.pursuers.includes(g.raid))
      continue
    }
    if (g.mode !== 'draft') break
    while (a.screen === 'splice' || a.screen === 'heirloom') select(0)
    for (let seat = 0; seat < g.players.length && a.screen === 'evolve'; seat++) select(paths[seat] ?? 0)
    // On the return trip keep the two existing world rules, prioritize
    // legendary picks and avoid raids when there's a clean ticket.
    if (g.loop && g.signal?.id === 'current') select(2)
    if (g.loop && g.signal?.id === 'cache') select(0)
    if (g.loop && g.signal?.id === 'night') select(1)
    if (a.screen === 'signal') select((seed + g.level) % 2)
    if (a.screen === 'signal') select(0)
    if (a.screen === 'prize') select((seed + g.level) % 2)
    assert.equal(a.screen, 'draft')
    const target = ticket ? ticket(g, seed)
      : g.loop ? Math.max(0, g.choices.findIndex(c => !c.raid)) : seed % 3
    if (g.scrap >= extraCost(g)) select((target + 1) % 3, 'KeyX')
    select(target)
  }
  assert.equal(g.mode, 'win', 'Replay stopped on ' + g.job + ' at leg ' + g.level)
  assert.equal(legs.length, loop ? 48 : 24)
  if (loop) {
    assert.equal(g.profile.wins, 1)
    assert.equal(g.profile.runs, 1)
    assert.equal(g.profile.miles, 48)
    assert.equal(g.oddities.length, 8)
    assert.equal(g.contraband.length, 3)
    assert.equal(g.job, 'conductor')
    assert.equal(g.worldEvents.length, 2)
    assert.ok(g.profile.bestTime > 0 && g.time > g.profile.bestTime)
  }
  return {
    max,
    seed,
    guns,
    options,
    initial,
    legs,
    menuTicks,
    actions,
    ticks,
    maxShots,
    score: g.score,
    gear: Object.keys(g.m).length,
  }
}
