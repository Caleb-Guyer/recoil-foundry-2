import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, fresh } from '../catalog.js'
import { start, stage, deck } from '../run.js'
import { step, api } from '../sim.js'
import { rescue, reviveTime } from '../pressure.js'
import { drawTags, pilotTags } from '../pilot-hud.js'
import { mint } from '../ink.js'
import { ink } from '../combat-ui.js'

function bridge(difficulty = 0) {
  const g = start(396542, ['rivet', 'scatter'], fresh(), false, true, { difficulty, firstStops: true })
  stage(g, { job: 'bridge', scene: 0, mod: 'normal' })
  g.foes = []
  g.drops = []
  g.flora = []
  return g
}

test('A last-heart fall puts either pilot within reach on either bank, including paid rescues', () => {
  for (const id of [0, 1]) for (const dir of [-1, 1]) for (const paid of [0, 1]) {
    const g = bridge(), h = g.gaps[0]
    const p = g.players[id], q = g.players[1 - id]
    g.rescues = paid
    p.hp = 1
    p.x = dir === 1 ? h.x - 1 : h.x + h.w + 1
    q.x = dir === 1 ? h.x - 13 : h.x + h.w + 14
    const health = q.hp
    for (let i = 0; i < 32 && p.hp; i++)
      step(g, g.players.map(r => r === p ? { ...blank(), move: dir } : blank()))
    assert.deepEqual([p.hp, p.x, p.y, p.vx, p.vy], [0, q.x, deck - 10, 0, 0])
    for (let i = 0; i < 90 && !p.hp; i++) step(g, [])
    assert.deepEqual([p.hp, q.hp, g.rescues], [paid ? 1 : 2, health - paid, paid + 1])
  }
})

test('A self-revive still gets the normal bridge rebound', () => {
  const g = bridge(), p = g.players[0]
  g.m.clutch = 1
  Object.assign(p, { hp: 1, x: g.gaps[0].x + 15, y: 264, ground: false })
  step(g, [])
  assert.ok(p.revived && p.hp === 4 && p.vy < 0 && p.y < deck - 10)
  assert.equal(g.rescues, 0)
})

test('Carrying a paid rescue across a gap requires the survivor to step in', () => {
  for (const difficulty of [0, 1, 2, 3]) for (const seat of [0, 1]) for (const move of [0, 1]) {
    const g = bridge(difficulty), h = g.gaps[0]
    const p = g.players[seat], q = g.players[1 - seat]
    g.rescues = 1
    Object.assign(p, { hp: 0, x: h.x - 13 })
    Object.assign(q, { hp: 4, x: h.x + h.w + 14 })
    const commands = g.players.map(r => r === p ? { ...blank(), move } : blank())
    for (let i = 0; i < 90; i++) step(g, commands)
    assert.ok(g.left > h.x && p.x <= g.right)
    assert.ok(g.gaps.every(h => p.x <= h.x || p.x >= h.x + h.w))
    assert.deepEqual([p.x - q.x, p.revive, p.hp, q.hp, g.rescues], [38, 0, 0, 4, 1])
    commands[q.id].move = 1
    for (let i = 0; i < 6; i++) step(g, commands)
    assert.ok(p.revive > 0)
    for (let i = 0; i < 65; i++) step(g, [])
    assert.deepEqual([p.hp, q.hp, g.rescues], [1, 3, 2])
  }
})

test('A mid-air knockout stays over solid deck as the camera passes successive holes', () => {
  for (const difficulty of [0, 1, 2, 3]) {
    const g = bridge(difficulty)
    const [p, q] = g.players
    Object.assign(p, { hp: 1, inv: 0, ground: false, x: g.gaps[0].x + 12, y: 80 })
    api.hurt(g, p, p.x - 10)
    assert.equal(p.hp, 0)
    assert.equal(p.y, deck - 10)
    assert.ok(p.x < g.gaps[0].x)
    for (let cam = 0; cam <= g.width - 512; cam += 3) {
      g.left = cam + 8
      g.right = cam + 504
      q.x = g.right
      rescue(g, p, [q], api.dt, api)
      assert.ok(p.x >= g.left && p.x <= g.right)
      assert.ok(g.gaps.every(h => p.x <= h.x || p.x >= h.x + h.w))
      assert.equal(p.revive, 0)
    }
    q.x = p.x
    const frames = Math.round(reviveTime / api.dt)
    for (let t = 1; t < frames; t++) rescue(g, p, [q], api.dt, api)
    assert.equal(p.hp, 0)
    rescue(g, p, [q], api.dt, api)
    assert.equal(p.hp, 2)
  }
})

test('The rescue marker changes shape at the actual distance, health, firing and hit boundaries', () => {
  const g = bridge(), [p, q] = g.players
  p.hp = 0
  function marker() {
    rescue(g, p, [q], api.dt, api)
    const tag = pilotTags(g, 0, 10, true).find(t => t.p === p)
    assert.equal(tag.width, 30)
    const center = tag.left + 24, middle = tag.top + 6
    const pixels = []
    drawTags({ fillRect(x, y, w, h) {
      if (x <= center && center < x + w)
        for (let j = 0; j < h; j++) pixels[y + j - middle + 4] = this.fillStyle
    } }, g, [tag])
    return [pixels[4], pixels[2], p.revive > 0]
  }
  const holding = [mint, mint, true], blocked = ['#ff7665', ink, false]
  q.x = p.x + 34
  assert.deepEqual(marker(), [ink, ink, false])
  q.x -= 0.1
  q.fireHeld = true
  assert.deepEqual(marker(), holding)
  g.rescues = 1
  assert.deepEqual(marker(), blocked)
  q.fireHeld = false
  q.hp = 1
  assert.deepEqual(marker(), blocked)
  q.hp = 2
  q.flash = 0.1
  assert.deepEqual(marker(), blocked)
  q.flash = 0
  assert.deepEqual(marker(), holding)
})
