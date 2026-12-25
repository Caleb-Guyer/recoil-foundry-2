// Replay each saved co-op arrival with the same two pilots. Change only one
// pilot's buttons during the marked exchange. Both seats get each variant.
// no-shot and no-wave skip kicks aimed at rounds and waves respectively.
// no-tap skips every chime answer. no-break skips only a possible fourth
// counter. stand-fire releases every button except fire. The changed field
// counts affected frames, while mod in the console counts affected fights.
// node tests/restraint.mjs --out test.json
// node tests/restraint.mjs --extra --compare ../../v13-check --out old-extra.json
// node tests/restraint.mjs --first --driver hybrid --seat 2 --tactic no-tap
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { control } from './campaign.mjs'
import { react as crew } from './crew.mjs'
import { react as watch, grounded } from './press.mjs'
import { react as adept } from './adept.mjs'
import { react as low } from './low.mjs'
import { react as chime } from './chime.mjs'
import { react as deck } from './deck.mjs'
import { react as runner } from './runner.mjs'
import { react as hybrid } from './hybrid.mjs'

const { values } = parseArgs({
  options: {
    compare: { type: 'string' },
    extra: { type: 'boolean' },
    first: { type: 'boolean' },
    out: { type: 'string' },
    driver: { type: 'string' },
    seat: { type: 'string' },
    tactic: { type: 'string', multiple: true },
  },
})
const root = values.compare ?? '..'
const { choose } = await import(root + '/run.js')
const { step } = await import(root + '/sim.js')
const { blank } = await import(root + '/catalog.js')
const { inBand } = await import(root + '/showdown.js')
const { guardable } = await import(root + '/rush.js')
const sample = values.extra ? 'extra' : 'starts'
const source = new URL('./midboss-' + sample + '.json', import.meta.url)
const fights = JSON.parse(readFileSync(source)).fights.filter(
  ({ draft: g }) =>
    g.players.length === 2 && (!values.first || g.level + 1 === (g.totalLegs === 10 ? 4 : 6)),
)
assert.equal(fights.length, values.first ? (values.extra ? 48 : 64) : values.extra ? 119 : 161)

// Classify a kick by the incoming wave or shot visible at input time.
// The game still resolves collisions and buffered inputs on its normal tick.
function withhold(g, p, u, tactic) {
  const s = g.show
  if (tactic === 'stand-fire') return { ...blank(), fire: true }
  if (tactic === 'no-tap' || tactic === 'no-break') {
    // Withhold the rising edge from a valid gap, preserving existing held fire.
    if (tactic === 'no-break' && s.returned + 1 < s.need) return
    if (s.chimed && u.fire && !p.fireHeld && !inBand(s, p) && !(s.flags & (1 << p.id)))
      return { ...u, fire: false }
    return
  }
  if (!u.kick || p.kickHeld) return
  if (guardable(s, p)) return tactic === 'no-wave' ? { ...u, kick: false } : undefined
  if (
    tactic === 'no-shot' &&
    g.enemy.some(
      (b) =>
        b.reply &&
        !b.remove &&
        Math.hypot(b.x - p.x, b.y - p.y) < 23 &&
        (b.x - p.x) * b.vx + (b.y - p.y) * b.vy < 0,
    )
  )
    return { ...u, kick: false }
}

const controllers = { hybrid, crew, watch, grounded, adept, chime, low, deck, runner }
const tactics = ['no-shot', 'no-wave', 'no-tap', 'no-break', 'stand-fire']

function play(item, driver, seat = 0, tactic = 'normal') {
  const { draft: g, choice } = structuredClone(item)
  choose(g, choice)
  const row = {
    sample,
    driver,
    seat,
    tactic,
    seed: g.seed,
    total: g.totalLegs,
    level: g.level,
    job: g.job,
    changed: 0,
    hot: 0,
    counters: 0,
  }
  const react = controllers[driver]
  for (let f = 0; f < 4800 && g.mode === 'play'; f++) {
    const s = g.show
    if (s?.hot && !row.hot) row.hot = s.index + 1
    if (s && !values.compare) assert.equal(s.hot, s.index >= 2)
    const inputs = g.players.map((p) => {
      const u = react(g, p, f, control(g, p, 'tech', f))
      if (!s || !p.hp || p.id + 1 !== seat) return u
      const alt = withhold(g, p, u, tactic)
      if (!alt || !Object.keys(alt).some((key) => u[key] !== alt[key])) return u
      row.changed++
      return alt
    })
    step(g, inputs)
    g.sounds.length = 0
    if (s) row.counters = s.returned
  }
  assert.ok(g.mode === 'draft' || g.mode === 'dead', 'Timeout ' + JSON.stringify(row))
  row.won = g.mode === 'draft'
  row.p1 = g.players[0].hp
  row.p2 = g.players[1].hp
  if (!values.compare && row.won) assert.equal(row.hot, 3)
  return row
}

function report(rows, normal) {
  const count = (test) => rows.filter((r, i) => test(r, normal[i])).length
  const counts = [
    rows.length,
    count((r) => r.changed > 0),
    count((r) => r.won),
    count((r, n) => r.won && !n.won),
    count((r, n) => !r.won && n.won),
    count((r) => r.p1 > 0),
    count((r) => r.p2 > 0),
    count((r) => r.p1 > 0 && r.p2 > 0),
    count((r) => r.won && !r.hot),
  ]
  const { driver, seat, tactic } = rows[0]
  console.log(
    driver.padEnd(6),
    seat || '-',
    tactic.padEnd(10),
    counts.map((n) => String(n).padStart(6)).join(''),
  )
}

const selected = values.tactic || tactics
assert.ok(
  selected.every((t) => tactics.includes(t)),
  'Unknown tactic',
)
assert.ok(!values.seat || ['1', '2'].includes(values.seat), 'Choose seat 1 or 2')
const results = []
console.log(sample, root, 'Changed fights, team wins, flips versus normal and seats alive')
console.log('driver P tactic          n   mod   won  gain  loss    P1    P2  both  skip')
for (const driver of values.driver ? [values.driver] : Object.keys(controllers)) {
  assert.ok(Object.hasOwn(controllers, driver), 'Unknown driver')
  const normal = fights.map((item) => play(item, driver))
  results.push(...normal)
  report(normal, normal)
  for (const tactic of selected)
    for (const seat of values.seat ? [Number(values.seat)] : [1, 2]) {
      const rows = fights.map((item, i) => {
        const row = play(item, driver, seat, tactic)
        if (!row.changed) assert.deepEqual(row, { ...normal[i], seat, tactic })
        return row
      })
      report(rows, normal)
      results.push(...rows)
    }
}
if (values.out) writeFileSync(values.out, JSON.stringify(results))
