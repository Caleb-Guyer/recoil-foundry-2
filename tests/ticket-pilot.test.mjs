import test from 'node:test'
import assert from 'node:assert/strict'
import { ticketPilot } from '../stops.js'

test('co-op tickets mark the only pilot who can use the upgrade', () => {
  const first = { id: 0, gun: 'rivet', core: 'cr_wing' }
  const second = { id: 1, gun: 'scatter', core: 'cr_saber' }
  const g = { players: [first, second] }
  assert.equal(ticketPilot(g, 'cr_tail'), first)
  assert.equal(ticketPilot(g, 'cr_combo'), second)
  assert.equal(ticketPilot(g, 'wp_link2'), first)
  assert.equal(ticketPilot(g, 'wp_choke'), second)
  assert.equal(ticketPilot(g, 'big'), undefined)
  assert.equal(ticketPilot(g, 'rl_acid'), undefined)
  assert.equal(ticketPilot({ players: [first] }, 'cr_tail'), undefined)

  first.second = 'cr_saber'
  second.second = 'cr_turret'
  second.gun = first.gun
  assert.equal(ticketPilot(g, 'cr_tread'), second)
  assert.equal(ticketPilot(g, 'cr_combo'), undefined)
  assert.equal(ticketPilot(g, 'wp_link2'), undefined)
})
