import assert from 'node:assert/strict'
import test from 'node:test'
import { guns, ticketStock } from '../catalog.js'
import { ticketCue } from '../stops.js'
import { partText } from '../panels.js'

test('Unfocused upgrades fit a single ticket line for every weapon and co-op pairing', () => {
  const pilots = Object.keys(guns).map((gun) => ({ gun }))
  for (const first of pilots) {
    for (const second of [null, ...pilots]) {
      const g = { players: second ? [first, second] : [first] }
      for (const id of Object.keys(ticketStock)) {
        const cue = ticketCue(g, id)
        assert.ok(cue && cue.length <= 23, id + ' / ' + cue)
        assert.doesNotMatch(cue, /\n|\.\.\./)
      }
    }
  }
})

test('Ticket cues respect weapon effects already built into the entire crew', () => {
  for (const [id, gun, cue, detail] of [
    ['smart', 'swarm', '40% more gun damage', /40% gun damage/],
    ['mirror', 'twin', '40% more gun damage', /40% gun damage/],
    ['return', 'saw', 'Returning saws +65%', /65%/],
    ['return', 'maul', 'Swing hits twice', /second hit/],
  ]) {
    const g = { players: [{ gun }, { gun }] }
    assert.equal(ticketCue(g, id), cue)
    assert.match(partText(g, id), detail)
    g.players[1].gun = 'rivet'
    assert.notEqual(ticketCue(g, id), cue)
    assert.equal(partText(g, id), ticketStock[id][1])
  }
})
