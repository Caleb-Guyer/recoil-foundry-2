import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, guns } from '../catalog.js'
import { start, addFoe } from '../run.js'
import { shoot, projectiles } from '../sim.js'
import { impactPass } from '../clarity.js'
import { seat } from '../combat-ui.js'
import { standardFlash } from '../signature-fx.js'
import { cream } from '../ink.js'

// Capture the unscaled artwork and its screen-space envelope without a DOM.
function brush() {
  return {
    globalAlpha: 1,
    marks: [],
    save() { this.saved = this.globalAlpha },
    restore() { this.globalAlpha = this.saved },
    translate() {},
    rotate() {},
    scale(x, y) { this.area = x * y },
    fillRect(x, y, w, h) {
      assert.ok([x, y, w, h, this.globalAlpha].every(Number.isFinite))
      this.marks.push([x, y, w, h, this.fillStyle])
    },
  }
}

test('All eight stock flashes have distinct silhouettes and stay compact through a crossing', () => {
  for (const id of [0, 1]) {
    const shapes = new Set()
    for (const gun of Object.keys(guns)) {
      const draw = (age, load) => {
        const c = brush()
        standardFlash(c, 0, 0, 0, age, seat({ id }), gun, load)
        assert.equal(c.globalAlpha, 1)
        assert.ok(c.marks.some(m => m[4] === seat({ id })))
        assert.ok(c.marks.some(m => m[4] === cream))
        assert.ok(c.marks.every(([x, y, w, h]) => x >= 0 && x + w <= 17 && y >= 0 && y + h <= 11))
        return c
      }
      const start = draw(0, 0)
      shapes.add(JSON.stringify(start.marks.map(m => m.slice(0, 4))))
      assert.ok(draw(0, 1).area < start.area / 2)
      assert.ok(draw(0.87, 0).area < start.area / 4)
    }
    assert.equal(shapes.size, 8)
  }
})

test('Service impacts use one four-spark burst at the contact, mirrored for the second pilot', () => {
  for (const id of [0, 1]) {
    const g = start(20, ['rivet', 'rivet'], fresh(), false, true)
    g.foes = []
    g.fx = []
    const p = g.players[id]
    p.x = id ? 330 : 150
    p.y = 120
    const e = addFoe(g, 'gunner', 240, p.y)
    e.hp = e.max = 300
    shoot(g, p, id ? Math.PI : 0)
    for (let i = 0; i < 10; i++) projectiles(g)
    assert.equal(e.hp, 276)
    assert.deepEqual(g.fx.map(f => f.type), ['muzzle', 'burst'])
    const f = Object.freeze(g.fx[1])
    assert.deepEqual([f.strike, f.shooter, f.n], ['rivet', id, 4])
    const incoming = x => id ? x > e.x : x < e.x
    assert.ok(incoming(f.x2))
    for (const load of [0, 1]) {
      const c = brush()
      const frame = { players: g.players, fx: [f] }
      impactPass(c, frame, 0, 0, false, load, () => assert.fail('extra radial effect'))
      assert.equal(c.globalAlpha, 1)
      assert.ok(c.marks.some(m => m[4] === seat(p)))
      assert.ok(c.marks.every(([x, , w]) => incoming(x) && incoming(x + w - 1)))
    }
  }
})
