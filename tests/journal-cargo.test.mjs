import assert from 'node:assert/strict'
import test from 'node:test'
import { fresh } from '../catalog.js'
import { freightItems, freightPairs } from '../freight.js'
import { render } from '../ui.js'
import { start } from '../run.js'
import { act, choices, model, pause, cargoPages, links, pairsPerPage } from '../session.js'

test('An old checkpoint without cargo can preview pairs without creating any loot', () => {
  const g = start(734443, ['rivet'], fresh(), false, true)
  delete g.cargo
  delete g.freight
  delete g.freightFX
  delete g.players[0].rig
  const saved = JSON.stringify({ ...g, profile: null })
  globalThis.localStorage = {
    getItem: (key) => (key === 'rf2.express.1.run' ? saved : null),
    setItem() {},
  }
  try {
    const a = model()
    act(a, 'Enter', 0)
    assert.equal(a.screen, 'play')
    pause(a)
    a.cursor = 2
    const prior = JSON.stringify(a.g)
    act(a, 'KeyX')
    assert.equal(a.screen, 'journal')
    assert.equal(choices(a)[a.cursor], 'Hot freight')
    act(a, 'ArrowLeft')
    assert.equal(a.freightPage, cargoPages - 1)
    act(a, 'KeyD')
    assert.equal(a.freightPage, 0)
    act(a, 'Escape')
    assert.equal(a.screen, 'pause')
    assert.equal(a.cursor, 2)
    assert.equal(JSON.stringify(a.g), prior)
  } finally {
    delete globalThis.localStorage
  }
})

test('The draft journal still opens on the last signal. Freight and Patrol keep separate rows.', () => {
  const g = start(731410, ['rivet', 'scatter'], fresh())
  g.journal = Array.from({ length: 7 }, (_, i) => ({ name: 'Signal ' + i, level: i + 1 }))
  g.scout = { pilots: [] }
  g.choices = [{ id: 'shield' }, { id: 'shield' }, { id: 'shield' }]
  const a = Object.assign(model(), { g, cursor: 2, screen: 'draft' })
  act(a, 'KeyR')
  assert.equal(a.cursor, 6)
  act(a, 'KeyX')
  assert.deepEqual(choices(a).slice(-2), ['Hot freight', 'Patrol report'])
  assert.equal(a.cursor, 7)
  act(a, 'ArrowRight')
  assert.equal(a.freightPage, 1)
  act(a, 'ArrowDown')
  assert.equal(choices(a)[a.cursor], 'Patrol report')
  act(a, 'ArrowUp')
  assert.equal(a.cursor, 7)
  assert.equal(a.freightPage, 1)
  act(a, 'KeyR')
  assert.deepEqual([a.screen, a.cursor], ['draft', 2])
})

test('All freight pairs fit the journal, with one item list and two page controls', () => {
  const g = start(731411, ['rivet', 'scatter'], fresh())
  g.scout = { pilots: [] }
  g.journal = Array.from({ length: 7 }, (_, i) => ({ name: 'Signal ' + i, level: i + 1 }))
  g.cargo = Object.fromEntries(Object.keys(freightItems).map((id) => [id, 4]))
  assert.equal(links(g), freightPairs.length)
  assert.equal(cargoPages, Math.ceil(freightPairs.length / pairsPerPage))
  for (const [l, r, name, line] of freightPairs) {
    assert.ok(name.length <= 13 && line.length <= 36, name)
    for (const id of [l, r]) {
      const [title, detail] = freightItems[id]
      assert.ok(title.length <= 12 && detail.length <= 29, title)
    }
  }
  const a = Object.assign(model(), { g, cursor: 1, screen: 'pause', padHints: true })
  act(a, 'freight')
  const context = {
    save() {},
    restore() {},
    fillRect(x, y, w, h) {
      assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 288)
    },
  }
  const prior = JSON.stringify(g)
  for (let i = 0; i < cargoPages; i++) {
    render(context, a)
    assert.equal(a.freightPage, i)
    assert.equal(choices(a)[a.cursor], 'Hot freight')
    assert.equal(a.bounds.filter((b) => b.key === 'hover').length, 9)
    for (const [j, b] of a.bounds.entries()) {
      assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 512 && b.y + b.h <= 288)
      for (const d of a.bounds.slice(j + 1))
        assert.ok(b.x + b.w <= d.x || d.x + d.w <= b.x || b.y + b.h <= d.y || d.y + d.h <= b.y)
    }
    const next = a.bounds.find((b) => b.key === 'ArrowRight')
    assert.ok(next && a.bounds.some((b) => b.key === 'ArrowLeft'))
    act(a, next.key, next.i)
  }
  assert.equal(a.freightPage, 0)
  assert.equal(JSON.stringify(g), prior)
})
