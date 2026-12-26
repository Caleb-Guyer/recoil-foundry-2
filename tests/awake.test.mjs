import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combatDisplay } from '../presentation.js'

function mock() {
  const pending = []
  const events = {}
  const listen = (type, handler) => { events[type] = handler }
  const document = {
    addEventListener: listen,
    hidden: false,
    focused: true,
    hasFocus() { return this.focused },
  }
  const timers = new Map()
  const host = {
    timers,
    setTimeout(fn, ms) {
      assert.equal(ms, 60000)
      const id = Symbol()
      timers.set(id, fn)
      return id
    },
    clearTimeout(id) {
      timers.delete(id)
    },
    addEventListener: listen,
    document,
    navigator: {
      platform: 'Win32',
      userAgent: 'Chrome/159',
      wakeLock: {
        request(type) {
          assert.equal(type, 'screen')
          const promise = Promise.withResolvers()
          pending.push(promise)
          return promise.promise
        },
      },
    },
  }
  async function grant(i) {
    const handle = {
      released: false,
      addEventListener(type, fn) {
        assert.equal(type, 'release')
        this.onrelease = fn
      },
      async release() {
        assert.equal(this.released, false)
        this.released = true
        this.onrelease?.()
      },
    }
    pending[i].resolve(handle)
    await pending[i].promise
    return handle
  }
  return { host, document, events, pending, grant }
}

test('keep the screen awake starting with active, visible combat', async () => {
  const {host, document, pending, grant} = mock()
  const play = combatDisplay(host)
  play(false)
  document.hidden = true
  play('play')
  document.hidden = false
  document.focused = false
  play('play')
  assert.equal(pending.length, 0)
  document.focused = true
  for(let frame = 0; frame < 1200; frame++) play('play')
  assert.equal(pending.length, 1)
  const first = await grant(0)
  assert.equal(first.released, false)
  play(false)
  assert.equal(first.released, true)
  play('play')
  const second = await grant(1)
  play(false)
  assert.equal(second.released, true)
})

test('a late browser grant cannot survive pause or release a new session', async () => {
  const { host, grant } = mock()
  const play = combatDisplay(host)
  play('play')
  play(false)
  play('play')
  const current = await grant(1)
  const stale = await grant(0)
  assert.ok(stale.released)
  assert.equal(current.released, false)
  play(false)
  assert.ok(current.released)
})

test('release immediately on background, page exit or blur with no animation frame', async () => {
  for (const type of ['visibilitychange', 'pagehide', 'blur']) {
    const { host, grant, document, events } = mock()
    const play = combatDisplay(host)
    play('play')
    const lease = await grant(0)
    if(type === 'visibilitychange') document.hidden = true
    events[type]()
    assert.ok(lease.released)
  }
})

test('unsupported, denied or revoked requests do not break play or cause a request loop', async () => {
  const { host, grant, pending } = mock()
  const play = combatDisplay(host)
  play('play')
  pending[0].reject(new Error('device policy'))
  await Promise.resolve()
  for(let i = 0; i < 300; i++) play('play')
  assert.equal(pending.length, 1)
  play(false)
  play('play')
  const lease = await grant(1)
  await lease.release()
  for(let i = 0; i < 300; i++) play('play')
  assert.equal(pending.length, 2)
  host.navigator.platform = 'MacIntel'
  combatDisplay(host)('play')
  assert.equal(pending.length, 2)
  host.navigator.platform = 'Win32'
  delete host.navigator.wakeLock
  assert.doesNotThrow(() => combatDisplay(host)('play'))
})

test('keep the same request across all kinds of reward, including a pending grant', async () => {
  const { host, grant, pending } = mock()
  const update = combatDisplay(host)
  update('draft', true)
  assert.equal(pending.length, 0)
  update('play')
  update('signal')
  const lease = await grant(0)
  for (const screen of ['signal', 'heirloom', 'splice', 'evolve', 'prize', 'draft']) {
    update(screen, true)
    const next = [...host.timers.keys()]
    assert.equal(next.length, 1)
    for (let frame = 0; frame < 300; frame++) update(screen)
    assert.deepEqual([...host.timers.keys()], next)
  }
  update('play')
  assert.equal(host.timers.size, 0)
  assert.equal(pending.length, 1)
  assert.equal(lease.released, false)
  update('pause')
  assert.ok(lease.released)
})

test('choice inactivity expires once and menu actions alone do not acquire a wake lock', async () => {
  const { host, grant, pending } = mock()
  const update = combatDisplay(host)
  update('play')
  const lease = await grant(0)
  update('draft')
  const previous = [...host.timers.keys()][0]
  update('draft', true)
  assert.equal(host.timers.has(previous), false)
  assert.equal(host.timers.size, 1)
  const [expire] = host.timers.values()
  expire()
  assert.ok(lease.released)
  assert.equal(host.timers.size, 0)
  update('draft', true)
  assert.equal(pending.length, 1)
  update('play')
  const current = await grant(1)
  update('draft')
  update('over')
  assert.equal(host.timers.size, 0)
  assert.ok(current.released)
})
