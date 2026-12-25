// node tests/loop-duels.mjs [seed-count] [loop] [max|stock|stacked] [react|hold|spam|delayed|both|all] [boss]
// Play each encounter through the production simulation using only input.
import { startReplay } from './tour-kit.js'
import { conductorPilot } from './conductor-pilot.mjs'
import { loopPilot } from './loop-pilot.mjs'
import { step } from '../sim.js'
import { stage, fit } from '../run.js'
import { blank, home, mods } from '../catalog.js'
import { oddities } from '../oddities.js'
import { contraband } from '../contraband.js'

const [count = 4, lap = 1, build = 'max', mode = 'both'] = process.argv.slice(2)
const rows = []
for (const job of process.argv[6] && process.argv[6] !== '--json'
  ? [process.argv[6]]
  : ['kiln', 'kestrel', 'conductor'])
  for (const seats of [1, 2])
    for (const tier of [0, 1, 2, 3]) {
      for (const style of mode === 'all'
        ? ['react', 'hold', 'delayed']
        : mode === 'both'
          ? ['react', 'hold']
          : [mode]) {
        let wins = 0,
          hits = 0,
          time = 0,
          returns = 0,
          clean = 0,
          losses = 0
        for (let i = 0; i < Number(count); i++) {
          const g = startReplay(
            3615627 + 7919 * i,
            ['rail', 'twin'].slice(0, seats),
            { difficulty: tier, totalLegs: 24 },
            build === 'max' || build === 'stacked',
          )
          g.loop = Number(lap)
          g.level = job === 'conductor' ? 23 : 17
          g.pursuers = []
          // Deliberately impossible inventory to expose any damage loops
          // or regeneration that could bypass an entire encounter.
          if (build === 'stacked') {
            for (const id of Object.keys(mods)) fit(g, id)
            g.contraband = Object.keys(contraband)
            g.oddities = Object.keys(oddities)
          }
          stage(g, { job, scene: home[job], mod: 'normal' })
          const pilot = job === 'conductor' ? conductorPilot : loopPilot,
            s = g.loopBoss || g.conductor,
            e = g.foes[0]
          let f = 0
          // This is still a bot, with an artificial perception and input lag.
          // Movement, firing and jump hold persist. Kick and jump are taps.
          const delayed = []
          let held = g.players.map(blank)
          while (f < 3600 && g.mode === 'play' && e.hp > 0) {
            if (style === 'delayed') {
              if (f % 6 === 0)
                delayed.push({ due: f + 11, buttons: g.players.map((p) => pilot(g, p, f)) })
              if (delayed[0]?.due === f) held = delayed.shift().buttons
              step(g, held)
              for (const u of held) u.kick = u.jump = false
            } else
              step(
                g,
                g.players.map((p) =>
                  style === 'react'
                    ? pilot(g, p, f)
                    : { ...blank(), fire: true, kick: style === 'spam' && f % 12 === 0 },
                ),
              )
            g.sounds.length = 0
            f++
          }
          if (!e.hp) {
            wins++
            time += f / 60
            if (!g.damageTaken) clean++
          }
          if (g.mode === 'dead') losses++
          hits += g.damageTaken
          returns += s.parries ?? s.returned
        }
        rows.push({
          job,
          seats,
          tier,
          build,
          lap,
          style,
          wins,
          clean,
          losses,
          timeout: count - wins - losses,
          sec: wins ? (time / wins).toFixed(1) : '-',
          damage: (hits / count).toFixed(1),
          returns: (returns / count).toFixed(1),
        })
      }
    }
if (process.argv.includes('--json')) console.log(JSON.stringify(rows))
else console.table(rows)
