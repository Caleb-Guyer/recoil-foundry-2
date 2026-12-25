// Stress fixtures are never imported by the game. They never use a career save.
import { practiceFight, practiceBosses } from '../practice.js'
import { stage } from '../run.js'
import { freightItems, loadCargo } from '../freight.js'

export function replayCase(key) {
  const [name, kit, variant] = key.split('-')
  const boss = practiceBosses.includes(name)
  const g = practiceFight(boss ? name : 'twins', true, Number(kit), 18)
  for (const p of g.players) {
    p.mutation = 'arsenal'
    p.genes = { arsenal: 2, echo: 1 }
  }
  for (const item of [
    'hive',
    'fork',
    'wasp',
    'wheel',
    'prism',
    'fuse',
    'moth',
    'ghost',
    'whistle',
    'boot',
    'magnet',
    'drum',
  ])
    loadCargo(g, item)
  // Synthetic upper bound beyond an ordinary campaign. Keep all projectile
  // caps and attack timing identical to the shipped game.
  if (variant === 'max') {
    for (const p of g.players)
      p.genes = { arsenal: 3, echo: 3, heart: 3, boiler: 3, scrap: 3, wraith: 3 }
    for (const id of Object.keys(freightItems)) while ((g.cargo[id] || 0) < 4) loadCargo(g, id)
  }
  g.level = boss ? g.level - 1 : 22
  stage(g, { job: name, scene: boss ? g.scene : 8, mod: 'normal' })
  g.fixedDrill = true
  return g
}
