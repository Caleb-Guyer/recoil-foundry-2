import test from 'node:test'
import assert from 'node:assert/strict'
import { act, choices, model, pause, save, tick } from '../session.js'

const career = 'rf2.express.1', run = career + '.run'
function storage(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const files = new Map(), blocked = new Set(), unreadable = new Set()
  const disk = {
    getItem(k) {
      if (unreadable.has(k)) throw Error('Reads disabled')
      return files.get(k) ?? null
    },
    setItem(k, data) {
      if (blocked.has(k)) throw Error('Quota exceeded')
      files.set(k, data)
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: disk })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  return { files, blocked, unreadable }
}
function press(a, option) {
  const i = choices(a).indexOf(option)
  assert.notEqual(i, -1, option + ' on ' + a.screen)
  a.age = 1
  act(a, 'Enter', i)
}
function depart(a) {
  press(a, 'Local co-op')
  press(a, 'Easy')
  assert.equal(a.screen, 'play')
}

test('a failed departure stays unsaved through successful settings writes, then retries the original checkpoint', t => {
  const { blocked, files } = storage(t)
  const a = model()
  blocked.add(run)
  depart(a)
  const seed = a.g.seed, x = a.g.players[0].x
  a.g.players[0].x += 60
  pause(a)
  a.opts.music = 2
  save(a)
  assert.equal(JSON.parse(files.get(career)).opts.music, 2)
  assert.equal(a.offline, true)
  press(a, 'Save + quit')
  assert.equal(a.screen, 'pause')
  assert.equal(a.g.seed, seed)
  assert.equal(a.check.players[0].x, x)
  blocked.clear()
  press(a, 'Save + quit')
  assert.equal(a.screen, 'title')
  assert.equal(a.offline, false)
  const b = model()
  press(b, 'Continue')
  assert.equal(b.g.seed, seed)
  assert.equal(b.g.players.length, 2)
  assert.equal(b.g.players[0].x, x)
})

test('a transient failure does not lose a pending checkpoint if storage recovers before quit', t => {
  const { blocked } = storage(t)
  const a = model()
  blocked.add(run)
  depart(a)
  pause(a)
  blocked.clear()
  press(a, 'Save + quit')
  assert.equal(a.screen, 'title')
  assert.equal(model().check?.seed, a.check.seed)
})

test('a career write failure does not disappear on a successful ticket write', t => {
  const { blocked } = storage(t)
  const a = model()
  depart(a)
  blocked.add(career)
  a.prof.xp = 92
  a.opts.fullStops = true
  a.g.finish = 0.001
  tick(a)
  assert.equal(a.screen, 'draft')
  a.age = 1
  act(a, 'KeyQ')
  assert.equal(a.offline, true)
  act(a, 'Escape')
  press(a, 'Save + quit')
  assert.equal(a.screen, 'pause')
  blocked.clear()
  press(a, 'Save + quit')
  const b = model()
  press(b, 'Continue')
  assert.equal(b.prof.xp, a.prof.xp)
  assert.deepEqual(b.g.choices, a.check.choices)
})

test('an older tab cannot roll back XP or overwrite a new checkpoint with its settings', t => {
  const { files } = storage(t)
  const first = model(), old = model()
  first.prof.xp = 100
  save(first)
  old.opts.music = 1
  save(old)
  assert.equal(model().prof.xp, 100)
  assert.equal(old.offline, true)
  const current = model(), other = model()
  current.prof.xp = 0
  save(current)
  depart(current)
  const pair = [...files]
  save(other)
  assert.deepEqual([...files], pair)
})

test('a stale active tab cannot abandon, replace or save over a newer ride even if the career is identical', t => {
  const { files } = storage(t)
  const a = model()
  depart(a)
  const b = model()
  press(b, 'Continue')
  pause(a)
  const newer = JSON.parse(files.get(run))
  newer.seed++
  files.set(run, JSON.stringify(newer))
  const before = [...files]
  press(a, 'Save + quit')
  assert.equal(a.screen, 'pause')
  pause(b)
  press(b, 'End ride')
  act(b, 'Enter', 1)
  assert.deepEqual([...files], before)
  assert.equal(model().check.seed, newer.seed)
})

test('failure to read a career at startup cannot replace it with defaults when writes work', t => {
  const { files, unreadable } = storage(t)
  const a = model()
  a.prof.xp = 80
  save(a)
  const original = files.get(career)
  unreadable.add(career)
  const blind = model()
  assert.equal(blind.offline, true)
  unreadable.clear()
  save(blind)
  assert.equal(files.get(career), original)
})

test('End ride works in a memory-only session and never flushes a discarded ride later', t => {
  const { files, unreadable } = storage(t)
  unreadable.add(career)
  const a = model()
  depart(a)
  pause(a)
  press(a, 'Save + quit')
  assert.equal(a.screen, 'pause')
  press(a, 'End ride')
  act(a, 'Enter', 1)
  assert.equal(a.screen, 'title')
  unreadable.clear()
  save(a)
  assert.equal(files.has(run), false)
  assert.equal(model().check, null)
})

test('a refused deletion is not queued for a later settings edit', t => {
  const { files, blocked } = storage(t)
  const a = model()
  depart(a)
  const expected = files.get(run)
  blocked.add(run)
  pause(a)
  press(a, 'End ride')
  act(a, 'Enter', 1)
  assert.equal(a.screen, 'pause')
  blocked.clear()
  a.opts.music = 2
  save(a)
  assert.equal(files.get(run), expected)
  press(a, 'Save + quit')
  assert.equal(a.screen, 'title')
  assert.equal(model().check.seed, a.check.seed)
})

test('clearing a finished ride under quota pressure frees space for the career', t => {
  const { files } = storage(t)
  const a = model()
  depart(a)
  const disk = globalThis.localStorage
  disk.setItem = (key, value) => {
    if (files.has(run)) throw Error('full')
    files.set(key, value)
  }
  disk.removeItem = key => files.delete(key)
  a.prof.xp = 243
  a.g.dirty = true
  for (const p of a.g.players) p.hp = 0
  tick(a)
  assert.equal(a.screen, 'over')
  assert.equal(a.offline, false)
  const b = model()
  assert.equal(b.check, null)
  assert.equal(b.prof.xp, a.prof.xp)
})

test('bad JSON is kept separately before replacing either slot', t => {
  const { files } = storage(t)
  files.set(career, '{"prof":{"xp":40')
  files.set(run, '{"players":[')
  const a = model()
  assert.equal(a.check, null)
  depart(a)
  assert.equal(files.get(career + '.damaged'), '{"prof":{"xp":40')
  assert.equal(files.get(run + '.damaged'), '{"players":[')
  assert.equal(model().check.seed, a.g.seed)
})
