import test from 'node:test'
import assert from 'node:assert/strict'
import { start, stage } from '../run.js'
import { home, fresh } from '../catalog.js'
import { stripeExchange as exchange, answer, deckOnly, inBand } from '../showdown.js'
import { rescue, reviveTime } from '../pressure.js'
import { api, step } from '../sim.js'

const tick = (g) => exchange(g, api, () => assert.fail('unexpected kill'))
const center = ([lo, hi]) => (lo + hi) / 2

function setup(level, survivor) {
  const g = start(88806, ['rivet', 'rivet'], fresh(), false, false)
  g.level = level - 1
  stage(g, { job: 'queen', scene: home.queen, mod: 'normal' })
  g.left = 8
  g.right = 504
  g.clock = 2
  const boss = g.foes.find((e) => e.boss)
  boss.hp = Math.ceil(boss.max * 0.45)
  const donor = g.players[survivor]
  const fallen = g.players[1 - survivor]
  fallen.hp = 0
  tick(g)
  return { g, s: g.show, donor, fallen, boss }
}

test('A rescue on the resolution frame cannot take a counter or its credit from either seat', () => {
  for (const seat of [0, 1]) {
    const { g, s, donor, fallen, boss } = setup(6, seat)
    donor.x = fallen.x = center(s.holes[1])
    // Finish a real rescue on the same step that resolves the flash.
    s.age = s.lead + s.duration - reviveTime + api.dt / 2
    for (let f = 0; f < Math.round(reviveTime / api.dt); f++) {
      assert.equal(fallen.hp, 0)
      if (s.chimed) assert.equal(s.chimeMask, 1 << seat)
      const inputs = [{}, {}]
      if (s.chimed && !s.flags) inputs[seat] = { fire: true, angle: -Math.PI / 2 }
      step(g, inputs)
    }
    assert.equal(g.rescues, 1)
    assert.equal(s.index, 1)
    assert.equal(s.returned, 1)
    assert.equal(boss.credit, seat)
    // Donor earns personal cover by dodging and sends the other shield by tapping.
    assert.equal(s.cover, 3)
    assert.equal(s.bothSafe, false)
    // From the next chime onward the returning pilot must also answer.
    s.age = s.lead - 0.2
    tick(g)
    assert.equal(s.chimeMask, 3)
    donor[s.axis] = center(s.holes[0])
    answer(g, donor)
    assert.equal(s.flags, 1 << seat)
    s.age = s.lead + s.duration
    tick(g)
    assert.equal(s.returned, 1)
  }
})

// Isolate the timing of a rescue relative to the chime. The donor stays
// within reach for the last frame of the rescue, even in a shared gap.
function revive({ g, donor, fallen }) {
  fallen.x = donor.x
  fallen.y = donor.y
  fallen.revive = reviveTime - api.dt
  rescue(g, fallen, [donor], api.dt, api)
  assert.ok(fallen.hp && fallen.inv)
}

test('A rescue completed before the chime still requires two taps', () => {
  const pair = setup(6, 0)
  const { g, s, donor } = pair
  donor.x = center(s.holes[1])
  revive(pair)
  s.age = s.lead - 0.2
  tick(g)
  answer(g, donor)
  assert.equal(s.chimeMask, 3)
  assert.equal(s.flags, 1)
  s.age = s.lead + s.duration
  tick(g)
  assert.equal(s.returned, 0)
})

test('A late rescue never substitutes for a real tap or clean dodge for deck cover', () => {
  for (const result of ['no tap', 'tap', 'tap then clipped', 'donor missed']) {
    const pair = setup(12, 1)
    const { g, s, donor, fallen } = pair
    while (!deckOnly(s, s.index + 1)) {
      if (s.press) donor.x = center(s.holes[0])
      s.age = s.lead + s.duration
      tick(g)
    }
    s.age = s.lead - 0.2
    tick(g)
    assert.equal(s.chimeMask, 2)
    assert.equal(s.axis, 'y')
    donor.y = center(s.holes[0])
    if (result !== 'donor missed') answer(g, donor)
    revive(pair)
    if (result !== 'no tap') answer(g, fallen)
    if (result === 'tap then clipped') {
      const { lo, hi } = s.bands[0]
      fallen.y = (lo + hi) / 2
      assert.ok(inBand(s, fallen))
      s.age = s.lead
      tick(g)
      assert.equal(s.hit, 1)
    }
    s.age = s.lead + s.duration
    tick(g)
    assert.ok(deckOnly(s))
    assert.equal(s.returned, result === 'donor missed' ? 0 : 1)
    assert.equal(s.cover, result === 'tap' ? 3 : 0)
  }
})
