import { fusions } from './catalog.js'
import { code, freightPairs } from './freight.js'
import { pathFor } from './gun-paths.js'

// Two ways to play into each freight link with ordinary parts. A relic
// endpoint includes its prerequisites (e.g. Loom starts at Close shave).
// The two pools can mix: same train, different shots, kicks or landings.
export const combinations = {
  fuse:   [['swarm', 'cash', 'rl_gilt'], ['impact', 'big', 'rl_fog']],
  fork:   [['bounce', 'chain', 'rl_static'], ['rl_monsoon', 'chain']],
  boot:   [['rl_pit', 'shock'], ['shock', 'mine', 'rl_toss']],
  magnet: [['chain', 'rl_wire', 'cash'], ['rl_mint', 'swarm']],
  kite:   [['jet', 'stomp', 'wings'], ['shock', 'mine', 'rl_turn']],
  needle: [['pierce', 'rl_fangs', 'rl_acid'], ['echo', 'rl_fangs', 'pierce']],
  drum:   [['burst', 'mirror', 'echo'], ['echo', 'rl_fangs', 'burst']],
  seed:   [['rl_mist', 'heal'], ['swarm', 'steal', 'rl_fog']],
  prism:  [['big', 'impact', 'flak'], ['pierce', 'flak', 'split']],
  wick:   [['ember', 'ice', 'pierce'], ['rl_blizzard', 'ember']],
  wasp:   [['rl_poster', 'heal'], ['cash', 'swarm', 'rl_fog']],
  shell:  [['ice', 'rl_loom'], ['rl_bell', 'shield']],
  comet:  [['wings', 'jet', 'stomp'], ['orbit', 'shield', 'wings']],
  claw:   [['pool', 'twin', 'hot'], ['thorns', 'twin', 'pool']],
  ghost:  [['bounce', 'chain', 'echo'], ['mirror', 'burst', 'split']],
}

const families = freightPairs.map(([a, b]) => ({ a, b, options: combinations[a] }))

// A visible action to start a ride and two related ways to follow it up.
// The second column starts a fusion. Mix the columns independently so two
// crews hauling the same freight don't always fight the same way.
const openings = {
  fuse:   [['jet', 'mine'],      ['impact', 'swarm']],
  fork:   [['split', 'pierce'],  ['bounce', 'burst']],
  boot:   [['jet', 'shock'],     ['stomp', 'mine']],
  magnet: [['bounce', 'twin'],   ['swarm', 'pool']],
  kite:   [['shock', 'jet'],     ['stomp', 'orbit']],
  needle: [['echo', 'pierce'],   ['flak', 'ember']],
  drum:   [['split', 'echo'],    ['burst', 'impact']],
  seed:   [['mine', 'swarm'],    ['shock', 'hot']],
  prism:  [['pierce', 'mirror'], ['flak', 'big']],
  wick:   [['bounce', 'jet'],    ['ember', 'impact']],
  wasp:   [['swarm', 'echo'],    ['burst', 'orbit']],
  shell:  [['twin', 'orbit'],    ['hot', 'shield']],
  comet:  [['jet', 'orbit'],     ['stomp', 'shock']],
  claw:   [['twin', 'mine'],     ['pool', 'thorns']],
  ghost:  [['mirror', 'split'],  ['bounce', 'burst']],
}

export function openingParts({ a, key }) {
  const [moves, starts] = openings[a]
  const action = moves[code(key, 403) % moves.length]
  const lead = starts[code(key, 404) % starts.length]
  const [left, right] = fusions.find(([x, y]) => x === lead || y === lead)
  return [action, lead, left === lead ? right : left]
}

// A stable key before the smith, then a second one incorporating both
// pilots' chosen paths. Do not change a half-built opening on leg 3.
function crewKey(g, evolved) {
  let key = g.seed
  for (const p of g.players) {
    const kit = p.gun + '/' + p.core + '/' + (p.second || '') + (evolved ? '/' + (p.evolution || '') : '')
    for (let i = 0; i < kit.length; i++) key = Math.imul(key ^ kit.charCodeAt(i), 16777619)
  }
  return code(key, 401)
}

function draw(key, pool) {
  const { a, b, options } = pool[key % pool.length]
  const parts = options[code(key, 402) % options.length]
  return { a, b, parts, key }
}

export function combinationsFor(g) {
  const first = draw(crewKey(g, false), families)
  const weapons = g.players.map(p => pathFor(p)?.cargo)
  const other = families.filter(({ a, b }) => a !== first.a && !weapons.includes(a) && !weapons.includes(b))
  return [first, draw(crewKey(g, true), other)]
}
