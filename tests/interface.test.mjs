import assert from 'node:assert/strict'
import test from 'node:test'
import { act, model, tick, fusionList, fusionPart, choices } from '../session.js'
import { fusions } from '../catalog.js'
import { mutationRank } from '../mutations.js'
import { book } from '../reference.js'
import { text } from '../ink.js'

function setup(t) {
  const data = {}
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => data[k], setItem: (k, v) => (data[k] = v) },
  })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  })
  return { a: model(), data }
}
function play(a) {
  act(a, 'Enter', 1)
  act(a, 'Enter', 0)
  for (let i = 0; i < 4; i++) act(a, 'Enter')
  assert.equal(a.screen, 'play')
}
test('Contrast saves independently of calm mode and the ride', (t) => {
  const { a, data } = setup(t)
  play(a)
  const checkpoint = data['rf2.express.1.run']
  act(a, 'Escape')
  act(a, 'Enter', 2)
  const idx = choices(a).indexOf('Contrast')
  assert.equal(a.opts.contrast, false)
  act(a, 'ArrowRight', idx)
  const b = model()
  assert.equal(b.opts.contrast, true)
  assert.equal(b.opts.calm, false)
  assert.equal(data['rf2.express.1.run'], checkpoint)
  act(a, 'Enter', idx)
  assert.equal(model().opts.contrast, false)
})
test('Fusion recipes put missing halves first. Either orientation can be pinned', (t) => {
  const { a } = setup(t)
  a.prof.xp = 48
  play(a)
  act(a, 'Escape')
  act(a, 'KeyB')
  a.g.m = { split: 1, ember: 1, clock: 1, echo: 1 }
  const menu = choices(a)
  act(a, 'KeyX')
  assert.equal(a.fusionPage, true)
  assert.deepEqual(choices(a).slice(0, 2), ['ice', 'smart'])
  assert.equal(fusionPart(a), 'smart')
  const rng = a.g.rng
  act(a, 'ArrowLeft')
  assert.equal(fusionPart(a), 'split')
  act(a, 'Enter')
  assert.ok(!a.g.pin)
  act(a, 'ArrowRight')
  act(a, 'Enter')
  assert.equal(model().check.pin, 'smart')
  act(a, 'Enter')
  assert.equal(model().check.pin, null)
  act(a, 'ArrowUp')
  act(a, 'Enter')
  assert.equal(model().check.pin, 'ice')
  assert.equal(a.g.rng, rng)
  act(a, 'Escape')
  assert.deepEqual(choices(a), menu)
  act(a, 'Escape')
  assert.equal(a.screen, 'pause')
  for (const [l, r] of fusions) {
    for (const [have, need] of [
      [l, r],
      [r, l],
    ]) {
      const g = { m: { [have]: 1 } }
      assert.ok(fusionList(g)[0].includes(have))
      assert.equal(fusionPart({ g, cursor: 0 }), need)
    }
  }
})
test('Career shows the pin threshold in both books until the player reaches Hand', (t) => {
  const { a } = setup(t)
  act(a, 'Enter', 2)
  act(a, 'KeyB')
  for (const [x, y] of [[198, 234], [196, 227]]) {
    for (const [xp, hint] of [[29, 'Pin parts at 30 XP'], [30, 'Open during a ride to pin a part']]) {
      a.prof.xp = xp
      // The bitmap font writes its glyphs directly into the canvas.
      const row = []
      const ctx = {
        save() {}, restore() {}, translate() {}, scale() {},
        fillRect(u, v, w, h) {
          if (u >= x && v >= y && v < y + 7) row.push([u, v, w, h])
        },
      }
      book(ctx, a)
      const rendered = row.splice(0)
      text(ctx, hint, x, y)
      assert.deepEqual(rendered, row)
    }
    act(a, 'KeyX')
  }
})
test('Read-only recipes in career, before 30 XP, and in practice', (t) => {
  const { a, data } = setup(t)
  act(a, 'Enter', 2)
  for (const mode of ['career', 'ride', 'practice']) {
    if (mode === 'ride') {
      act(a, 'Escape')
      play(a)
      act(a, 'Escape')
    }
    if (mode === 'practice') {
      a.g.practice = true
      a.prof.xp = 600
    }
    const before = JSON.stringify(data)
    act(a, 'KeyB')
    act(a, 'KeyX')
    for (let i = 0; i < fusions.length; i++) {
      act(a, 'Enter', i)
      assert.equal(a.screen, 'book')
      assert.ok(!a.g?.pin)
    }
    act(a, 'KeyB')
    assert.equal(JSON.stringify(data), before)
  }
})
test('Mix pages never spend the pick or change the second pilot’s selection', (t) => {
  const { a, data } = setup(t)
  act(a, 'Enter', 1)
  act(a, 'KeyX', 0)
  assert.equal(a.screen, 'arm')
  act(a, 'Enter')
  act(a, 'Enter')
  act(a, 'KeyQ')
  act(a, 'ArrowDown')
  act(a, 'KeyB')
  assert.ok(a.mixPage)
  act(a, 'Escape')
  assert.ok(!a.mutations[0])
  act(a, 'Enter')
  act(a, 'Enter')
  Object.assign(a.g.players[0], a.g.specimen)
  tick(a)
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'splice')
  a.age = 2
  const before = JSON.stringify(data)
  act(a, 'KeyB')
  act(a, 'ArrowDown')
  assert.equal(JSON.stringify(data), before)
  const id = a.g.splices[0].options[1]
  act(a, 'Enter')
  assert.equal(mutationRank(a.g.players[0], id), 1)
  assert.equal(a.g.splices[0].pilot, 1)
  assert.equal(a.mixPage, false)
  const b = model()
  act(b, 'Enter')
  assert.equal(b.screen, 'splice')
  assert.equal(b.g.splices[0].pilot, 1)
})
test('Pause shortcuts open the right pilot and crew heirlooms, without altering gear', (t) => {
  const { a } = setup(t)
  play(a)
  a.g.heirlooms = ['choir']
  a.g.players[1].genes = { echo: 3 }
  act(a, 'Escape')
  const snapshot = JSON.stringify(a.g)
  act(a, 'pilot2')
  assert.equal(choices(a)[a.cursor], 'Mirror Twin')
  act(a, 'Escape')
  act(a, 'heirlooms')
  assert.deepEqual(choices(a), ['Choir Bell'])
  act(a, 'Escape')
  act(a, 'Escape')
  assert.equal(a.screen, 'pause')
  assert.equal(JSON.stringify(a.g), snapshot)
})

test('menu buttons open practice and jump to Career tabs without stepping through them', (t) => {
  const { a } = setup(t)
  act(a, 'click', choices(a).indexOf('Boss practice'))
  assert.equal(a.screen, 'finals')
  act(a, 'Escape')
  assert.equal(choices(a)[a.cursor], 'Boss practice')
  act(a, 'click', choices(a).indexOf('Career'))
  for (const i of [4, 1, 3, 0, 2]) {
    act(a, 'tab:' + i)
    assert.equal(a.tab, i)
    assert.equal(a.cursor, 0)
    act(a, 'KeyB')
    act(a, 'Escape')
    assert.equal(a.tab, i)
  }
  act(a, 'Escape')
  assert.equal(choices(a)[a.cursor], 'Career')
})

test('settings select explicit values, keep shortcuts and stop volume buttons at the ends', (t) => {
  const { a } = setup(t)
  act(a, 'click', choices(a).indexOf('Options'))
  for (const [i, key] of ['music', 'fx'].entries()) {
    act(a, 'set:1', i)
    act(a, 'quieter', i)
    act(a, 'quieter', i)
    assert.equal(a.opts[key], 0)
    act(a, 'set:10', i)
    act(a, 'louder', i)
    assert.equal(a.opts[key], 10)
    act(a, 'ArrowLeft')
    assert.equal(a.opts[key], 9)
  }
  for (const [i, key] of ['calm', 'assist', 'contrast', 'fullStops'].entries()) {
    for (const value of [0, 0, 1, 1]) {
      act(a, 'set:' + value, i + 2)
      assert.equal(model().opts[key], !!value)
    }
    act(a, 'Enter')
    assert.equal(a.opts[key], false)
  }
  act(a, 'Escape', 6)
  assert.equal(a.screen, 'title')
})

test('pause and end-ride cancellation preserve every outstanding choice without spending it', (t) => {
  const { a, data } = setup(t)
  play(a)
  a.opts.fullStops = true
  a.g.finish = 0.001
  tick(a)
  const g = a.g
  Object.assign(g, {
    level: 3, prize: ['tr_pearl', 'tr_tide'], chest: ['clapper', 'choir'],
    signal: { choices: [{ name: 'One' }, { name: 'Two' }] },
    splices: [{ pilot: 1, options: ['heart', 'echo', 'arsenal'] }],
  })
  for (const screen of ['draft', 'splice', 'heirloom', 'evolve', 'signal', 'prize']) {
    Object.assign(a, { screen, cursor: 1, mixPage: false })
    const snapshot = JSON.stringify([data, g])
    act(a, 'Escape')
    assert.equal(a.screen, 'pause')
    act(a, 'pilot2')
    act(a, 'click', 2)
    assert.equal(a.screen, 'mutant')
    act(a, 'Escape')
    act(a, 'Enter', 4)
    assert.equal(a.screen, 'confirm')
    act(a, 'Escape')
    assert.equal(a.screen, 'pause')
    act(a, 'Escape')
    assert.equal(a.screen, screen)
    assert.equal(a.cursor, 1)
    assert.equal(JSON.stringify([data, g]), snapshot, screen)
  }
})

test('saving from a stop restores the same pending rewards on Continue', (t) => {
  const { a } = setup(t)
  act(a, 'Enter', 1)
  act(a, 'KeyX', 0)
  for (let i = 0; i < 4; i++) act(a, 'Enter')
  a.opts.fullStops = true
  Object.assign(a.g.players[0], a.g.specimen)
  tick(a)
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'splice')
  const offers = structuredClone(a.g.splices)
  act(a, 'Escape')
  act(a, 'Enter', choices(a).indexOf('Save + quit'))
  assert.equal(a.screen, 'title')
  const b = model()
  act(b, 'Enter')
  assert.equal(b.screen, 'splice')
  assert.deepEqual(b.g.splices, offers)
})
