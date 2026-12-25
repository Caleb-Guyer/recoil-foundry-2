// Compare both seats on the same arrivals. Controllers share the normal
// campaign inputs until the exchange starts. Passive then releases all buttons.
// node tests/partners.mjs --out pairs.json
// Add --armor to select Rival Armor for both seats on the saved arrivals.
// node tests/partners.mjs --extra --compare ../../v13-check --out previous.json
// node tests/partners.mjs --pair crew/human --pair human/crew --first
// node tests/partners.mjs --pair human/human --pace 50
// Pace models a reduced wall-clock delay for the slower controller only.
// All trained controllers stay locked to simulation frames.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { control } from './campaign.mjs'
import { react as crew } from './crew.mjs'
import { react as learn } from './learn.mjs'
import { react as human } from './human.mjs'
import { react as hybrid } from './hybrid.mjs'
import { react as runner } from './runner.mjs'
import { react as turn } from './return.mjs'
import { react as deck } from './deck.mjs'
import { react as low } from './low.mjs'
import { react as chime } from './chime.mjs'
import { react as adept } from './adept.mjs'
import { react as watch, grounded } from './press.mjs'

const { values } = parseArgs({
  options: {
    compare: { type: 'string' },
    armor: { type: 'boolean' },
    extra: { type: 'boolean' },
    first: { type: 'boolean' },
    late: { type: 'boolean' },
    pace: { type: 'string', default: '100' },
    pair: { type: 'string', multiple: true },
    out: { type: 'string' },
  },
})
const root = values.compare ?? '..'
const { choose } = await import(root + '/run.js')
const { step } = await import(root + '/sim.js')
const { blank } = await import(root + '/catalog.js')
const { inBand } = await import(root + '/showdown.js')
const passive = (g, p, f, u) => (g.show ? blank() : u)
const pace = Number(values.pace) / 100
assert.ok([1, 0.75, 0.5].includes(pace))
const controllers = {
  crew,
  hybrid,
  human: (g, p, f, u) => human(g, p, f, u, pace),
  learn: (g, p, f, u) => learn(g, p, f, u, pace),
  passive,
  watch,
  grounded,
  adept,
  chime,
  low,
  deck,
  runner,
  turn,
}
const sample = values.extra ? 'extra' : 'starts'
const source = new URL('./midboss-' + sample + '.json', import.meta.url)
const starts = JSON.parse(readFileSync(source)).fights.filter(
  ({ draft }) => draft.players.length === 2,
)
assert.equal(starts.length, values.extra ? 119 : 161)
const first = (r) => r.level === (r.total === 10 ? 4 : 6)
const fights = values.first
  ? starts.filter(({ draft: g }) => first({ level: g.level + 1, total: g.totalLegs }))
  : values.late
    ? starts.filter(({ draft: g }) => !first({ level: g.level + 1, total: g.totalLegs }))
    : starts

// Record each HP subtraction, even if a heal or reboot happens in the same
// frame. A down requires zero HP at the end of a frame, as in midboss-bench.
function measure(p, driver) {
  let hp = p.hp
  const data = {
    driver,
    gun: p.gun,
    start: hp,
    end: hp,
    lost: 0,
    donated: 0,
    downs: 0,
    taps: 0,
    counters: 0,
  }
  Object.defineProperty(p, 'hp', {
    configurable: true,
    enumerable: true,
    get: () => hp,
    set(next) {
      if (next < hp) data.lost += hp - next
      hp = next
    },
  })
  return data
}

function play(item, pair) {
  const { draft: g, choice } = structuredClone(item)
  if (values.armor) g.rivalArmor = true
  choose(g, choice)
  const drivers = pair.split('/')
  const pilots = g.players.map((p) => measure(p, drivers[p.id]))
  const row = {
    pair,
    seed: g.seed,
    total: g.totalLegs,
    level: g.level,
    job: g.job,
    rally: 0,
    hot: 0,
    counters: 0,
    won: false,
    pilots,
  }
  let accepted = 0
  for (let f = 0; f < 4800 && g.mode === 'play'; f++) {
    const s = g.show
    if (s && !values.compare) {
      assert.equal(s.hot, s.index >= 2, 'Rally Max must start on strike three')
    }
    if (s?.rally && !row.rally) row.rally = s.index + 1
    if (s?.hot && !row.hot) row.hot = s.index + 1
    const index = s?.index
    const inputs = g.players.map((p) => {
      const u = controllers[drivers[p.id]](g, p, f, control(g, p, 'tech', f))
      // The rising edge can arrive on the final frame, just before the
      // simulation resets the strike's flag bits. Include it exactly once.
      if (
        s?.chimed &&
        p.hp &&
        u.fire &&
        !p.fireHeld &&
        !inBand(s, p) &&
        !(accepted & (1 << p.id))
      ) {
        accepted |= 1 << p.id
        pilots[p.id].taps++
      }
      return u
    })
    const rescues = g.rescues || 0
    step(g, inputs)
    // After the free revive, each subsequent rescue transfers one heart
    // from the survivor to the downed player. Track this separately.
    if (rescues && g.rescues > rescues) pilots.find((p) => p.end > 0).donated++
    g.sounds.length = 0
    for (const p of g.players) {
      const data = pilots[p.id]
      if (data.end > 0 && !p.hp) data.downs++
      data.end = p.hp
    }
    if (s && s.returned > row.counters) {
      row.counters = s.returned
      for (let i = 0; i < 2; i++) if (accepted & (1 << i)) pilots[i].counters++
    }
    if (s && index !== g.show?.index) accepted = 0
  }
  assert.ok(g.mode === 'dead' || g.mode === 'draft', 'Timed out ' + JSON.stringify(row))
  assert.equal(
    pilots.reduce((n, p) => n + p.lost - p.donated, 0),
    g.damageTaken,
    JSON.stringify(row),
  )
  row.won = g.mode === 'draft'
  if (!values.compare && row.won) assert.equal(row.hot, 3)
  return row
}

function report(group, rows) {
  const count = (f) => rows.filter(f).length
  const numbers = [rows.length, count((r) => r.won), count((r) => r.hot)]
  for (let i = 0; i < 2; i++) {
    const sum = (k) => rows.reduce((a, r) => a + r.pilots[i][k], 0)
    numbers.push(
      sum('lost') - sum('donated'),
      sum('downs'),
      count((r) => r.pilots[i].end > 0),
      sum('counters'),
    )
  }
  console.log(
    group.padEnd(5),
    rows[0].pair.padEnd(15),
    numbers.map((n) => String(n).padStart(5)).join(''),
  )
}

const pairs = values.pair || [
  'crew/crew',
  'hybrid/hybrid',
  'human/human',
  'crew/human',
  'human/crew',
  'hybrid/human',
  'human/hybrid',
  'crew/hybrid',
  'hybrid/crew',
  'crew/passive',
  'passive/crew',
  'hybrid/passive',
  'passive/hybrid',
  'watch/watch',
  'grounded/grounded',
  'watch/human',
  'human/watch',
  'grounded/human',
  'human/grounded',
  'adept/adept',
  'human/adept',
  'adept/human',
  'chime/chime',
  'human/chime',
  'chime/human',
  'low/low',
  'human/low',
  'low/human',
  'deck/deck',
  'human/deck',
  'deck/human',
  'runner/runner',
  'human/runner',
  'runner/human',
  'turn/turn',
  'human/turn',
  'turn/human',
]
const results = []
console.log(
  sample,
  root,
  'HP lost to damage, downs, alive at finish and successful counters per seat',
)
console.log('group P1/P2               n  won  max  hp1   d1   a1   c1  hp2   d2   a2   c2')
for (const pair of pairs) {
  const names = pair.split('/')
  assert.ok(names.length === 2 && names.every((n) => Object.hasOwn(controllers, n)), pair)
  const rows = fights.map((item) => play(item, pair))
  results.push(...rows)
  if (!values.first) report('all', rows)
  if (!values.late) report('first', rows.filter(first))
}
if (values.out) writeFileSync(values.out, JSON.stringify(results))
