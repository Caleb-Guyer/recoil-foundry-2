import test from 'node:test'
import assert from 'node:assert/strict'
import { act, model } from '../session.js'

test('Co-op departure serializes one detached checkpoint for both Continue and retry', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const data = new Map()
  let blocked = false
  globalThis.localStorage = {
    getItem: (k) => data.get(k) ?? null,
    setItem(k, value) {
      if (blocked) throw Error('Storage unavailable')
      data.set(k, value)
    },
  }

  const a = model()
  act(a, 'ArrowDown')
  act(a, 'Enter')
  const stringify = JSON.stringify
  let encodes = 0
  t.mock.method(JSON, 'stringify', (value, ...options) => {
    if (value?.mode === 'play' && value.profile === null) encodes++
    return stringify(value, ...options)
  })
  act(a, 'Enter', 0)
  assert.equal(encodes, 1)
  assert.equal(data.get('rf2.express.1.run'), stringify(a.check))
  assert.equal(a.check.players.length, 2)
  const x = a.check.players[0].x
  a.g.players[0].x += 50
  assert.equal(a.check.players[0].x, x)
  const restored = model()
  act(restored, 'Enter')
  assert.equal(restored.g.seed, a.g.seed)
  assert.equal(restored.g.players[0].x, x)

  data.clear()
  blocked = true
  const offline = model()
  act(offline, 'Enter')
  act(offline, 'Enter', 0)
  assert.ok(offline.offline)
  assert.equal(offline.check.seed, offline.g.seed)
  assert.notEqual(offline.check.players[0], offline.g.players[0])
})

test('Departure saves immediately and parses the detached retry once, only when needed', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const data = new Map()
  globalThis.localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
  const a = model()
  act(a, 'Enter')
  const parse = JSON.parse
  const reads = []
  t.mock.method(JSON, 'parse', (text, ...options) => {
    reads.push(text)
    return parse(text, ...options)
  })
  act(a, 'Enter', 0)
  const serialized = data.get('rf2.express.1.run')
  assert.equal(parse(serialized).mode, 'play')
  assert.ok(!reads.includes(serialized))
  a.g.players[0].hp = 0
  const snapshot = a.check
  assert.deepEqual(snapshot, parse(serialized))
  assert.equal(a.check, snapshot)
  assert.deepEqual(structuredClone(a).check, snapshot)
  assert.equal(reads.filter((value) => value === serialized).length, 1)
  a.check = null
  assert.equal(a.check, null)

  data.clear()
  const discarded = model()
  act(discarded, 'Enter')
  act(discarded, 'Enter', 0)
  const before = reads.length
  discarded.check = null
  assert.equal(discarded.check, null)
  assert.equal(reads.length, before)
})
