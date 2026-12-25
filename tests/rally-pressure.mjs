// Replay the captured co-op opening fights with different inputs only.
// node tests/rally-pressure.mjs
// node tests/rally-pressure.mjs --extra --out detail.json
// node tests/rally-pressure.mjs --compare ../../v11-check
// Only --compare disables the strike-three assertions for an older engine.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { control } from './campaign.mjs'
import { react as watch, grounded } from './press.mjs'
import { react as adept } from './adept.mjs'
import { react as low } from './low.mjs'
import { react as chime } from './chime.mjs'
import { react as deck } from './deck.mjs'
import { react as runner } from './runner.mjs'
import { react as hybrid } from './hybrid.mjs'
import { react as crew } from './crew.mjs'

const { values } = parseArgs({
  options: {
    compare: { type: 'string' },
    extra: { type: 'boolean' },
    out: { type: 'string' },
  },
})
const root = values.compare ?? '..'
const { choose } = await import(root + '/run.js')
const { step } = await import(root + '/sim.js')
const sample = values.extra ? 'extra' : 'starts'
const source = new URL('./midboss-' + sample + '.json', import.meta.url)
const pairs = JSON.parse(readFileSync(source)).fights.filter(
  ({ draft: g }) => g.players.length === 2 && g.level + 1 === (g.totalLegs === 10 ? 4 : 6),
)
assert.equal(pairs.length, values.extra ? 48 : 64)
const tactics = ['normal', 'clip', 'tank', 'clip+tank', 'rotate']

function seekStripe(p, s, u) {
  const distance = (b) => Math.abs(p[s.axis] - (b.lo + b.hi) / 2)
  const band = s.bands.slice().sort((a, b) => distance(a) - distance(b))[0]
  const dx = (band.lo + band.hi) / 2 - p.x - p.vx * (p.ground ? 0.06 : 0.15)
  const high = s.axis === 'y' && band.lo < 40
  return {
    ...u,
    fire: false,
    move: s.axis === 'x' && Math.abs(dx) > 7 ? Math.sign(dx) : 0,
    jump: high && p.ground && s.lead - s.age < 0.55,
    hold: high,
    kick: false,
    drop: !!p.stand,
  }
}

// The tank and rotate strategies continue after Rally starts. Neither checks
// whether Rally is active. The other pilot always plays normally.
function override(tactic, p, s, u, target) {
  if (s.age < 10 / 60) return
  if (tactic.includes('clip') && s.index === 0 && p.id === 0) return seekStripe(p, s, u)
  if (s.missed || s.hit) return
  const left = s.lead - s.age
  if (tactic.includes('tank') && [1, 2].includes(s.index) && !p.id && left > 0.45)
    return { ...u, fire: false, jump: false, hold: false, move: 0, kick: false }
  if (tactic === 'rotate' && s.index < 4 && p.id === target && p.hp > s.force && left < 0.6)
    return seekStripe(p, s, u)
}

function play(item, driver, react, tactic) {
  const { draft: g, choice } = structuredClone(item)
  choose(g, choice)
  const row = {
    driver,
    tactic,
    seed: g.seed,
    leg: g.level,
    job: g.job,
    strike: 0,
    rally: 0,
    hot: 0,
  }
  const context = JSON.stringify(row)
  let target
  // Remember the pilot whose buttons changed on each strike. Some attempts
  // are absorbed by a shield, so separately measure actual HP lost.
  const changed = []
  let lost = 0
  for (let f = 0; g.mode === 'play' && f < 4800; f++) {
    const s = g.show
    const turn = s && s.index + 1
    if (s) {
      if (row.strike !== turn) {
        assert.equal(turn, row.strike + 1, context)
        row.strike = turn
        target = g.players[1].hp > g.players[0].hp ? 1 : 0
      }
      if (s.rally && !row.rally) row.rally = turn
      if (s.hot && !row.hot) row.hot = turn
      if (!values.compare) {
        assert.equal(!!s.rally, turn >= 3, context + ' on strike ' + turn)
        assert.equal(!!s.hot, turn >= 3, context + ' missing Max on strike ' + turn)
      }
    }
    const hp = g.players.map((p) => p.hp)
    const inputs = g.players.map((p) => {
      const u = control(g, p, 'tech', f)
      if (!s || !p.hp) return u
      const normal = react(g, p, f, u)
      const altered = override(tactic, p, s, normal, target)
      if (altered) changed[turn] = p.id
      return altered ?? normal
    })
    step(g, inputs)
    g.sounds.length = 0
    if (turn && changed[turn] !== undefined) {
      const id = changed[turn]
      lost += Math.max(0, hp[id] - g.players[id].hp)
    }
  }
  assert.ok(['dead', 'draft'].includes(g.mode), 'Timed out ' + context)
  row.won = g.mode === 'draft'
  row.changed = changed.filter((id) => id !== undefined).length
  row.damageOnChangedStrikes = lost
  if (!values.compare && (row.won || row.strike >= 3)) {
    assert.equal(row.rally, 3, context)
    assert.equal(row.hot, 3, context)
  }
  return row
}

const results = []
console.log(sample, pairs.length, 'pairs per row, engine', root)
console.log(
  'driver tactic      wins   reached3   rally3   rallyAny   wonWithout   tookHit   max3  wonWithoutMax',
)
for (const [driver, react] of Object.entries({
  crew,
  hybrid,
  watch,
  grounded,
  adept,
  chime,
  low,
  deck,
  runner,
})) {
  for (const tactic of tactics) {
    const rows = pairs.map((item) => play(item, driver, react, tactic))
    results.push(...rows)
    const count = (fn) => rows.filter(fn).length
    const hit = count((r) => r.damageOnChangedStrikes > 0)
    if (tactic !== 'normal') assert.ok(hit > 0, 'No damage exercised for ' + tactic)
    console.log(
      driver.padEnd(6),
      tactic.padEnd(10),
      [
        count((r) => r.won),
        count((r) => r.strike >= 3),
        count((r) => r.rally === 3),
        count((r) => r.rally),
        count((r) => r.won && !r.rally),
        hit,
        count((r) => r.hot === 3),
        count((r) => r.won && !r.hot),
      ]
        .map((n) => String(n).padStart(7))
        .join('   '),
    )
  }
}
if (values.out) writeFileSync(values.out, JSON.stringify(results))
