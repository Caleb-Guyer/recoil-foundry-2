import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// Detached input and drawing contexts. No desktop input, network or live form.
test('Feedback needs a deliberate press on a settled menu and shares no ride data', async t => {
  const open = [], events = {}, files = new Map()
  const listen = (name, handler) => { events[name] = handler }
  const blank = () => {}
  function canvas() {
    const context = {
      fillRect: blank, drawImage: blank, clearRect: blank, save: blank, restore: blank,
      translate: blank, scale: blank, rotate: blank, beginPath: blank, rect: blank,
      moveTo: blank, lineTo: blank, closePath: blank, clip: blank,
      createLinearGradient: () => ({ addColorStop: blank }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: blank,
    }
    context.canvas = {
      width: 512, height: 288, getContext: () => context, addEventListener: listen,
      getBoundingClientRect: () => ({ left: 10, top: 20, width: 1024, height: 576 }),
    }
    return context.canvas
  }
  const surface = canvas()
  const link = { hidden: true, blur() { this.blurred = true } }
  const pads = [0, 1].map(index => ({
    id: 'Test ' + index, index, connected: true, mapping: 'standard', axes: [], buttons: [],
  }))
  for (const [key, value] of Object.entries({
    navigator: { getGamepads: () => pads },
    document: { createElement: canvas, getElementById: () => surface, addEventListener: listen,
      querySelector: selector => selector === '#beta-feedback' ? link : null },
    window: { addEventListener: listen, open: (...args) => open.push(args) },
    localStorage: { getItem: k => files.get(k) ?? null, setItem: (k, v) => files.set(k, v) },
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    })
  }
  const url = 'https://forms.gle/test-only'
  const hooks = registerHooks({
    load(path, ctx, next) {
      if (path.endsWith('/beta.js')) return {
        format: 'module', shortCircuit: true,
        source: 'export let feedbackURL = "' + url + '"; export function configure(url){feedbackURL=url}',
      }
      const result = next(path, ctx)
      if (path.endsWith('/main.js'))
        result.source = String(result.source).replace(/^runFrames\(surface,.*$/m,
          'export { a, motion, render, act, tick, paint, frame }')
      return result
    },
  })
  t.after(() => hooks.deregister())
  const { a, motion, render, act, tick, paint, frame } = await import('../main.js')
  const { configure } = await import('../beta.js')
  function draw(enabled) {
    render(motion.target(), a)
    motion.present()
    const button = a.bounds.find(b => b.key === 'feedback')
    assert.equal(!!button, enabled)
    if (!button) return
    const { x, y, w, h } = button
    assert.ok(x >= 0 && y >= 0 && x + w <= 512 && y + h <= 288)
    for (const b of a.bounds) if (b !== button)
      assert.ok(b.x + b.w <= x || b.y + b.h <= y || b.x >= x + w || b.y >= y + h)
    return { clientX: 10 + x * 2 + w, clientY: 20 + y * 2 + h, button: 0 }
  }
  function check() {
    configure('')
    draw(false)
    configure(url)
    const hit = draw(true)
    const before = [a.screen, a.cursor, a.g, a.check, [...files]]
    events.pointermove(hit)
    assert.equal(a.hoverKey, 'feedback')
    assert.equal(open.length, 0)
    events.pointerdown(hit)
    assert.deepEqual(open.splice(0), [[url, '_blank', 'noopener,noreferrer']])
    assert.deepEqual([a.screen, a.cursor, a.g, a.check, [...files]], before)
  }
  configure(url)
  for (const calm of [false, true]) {
    a.intro = { calm, duration: calm ? 10 : 36 }
    for (let f = -1; f < a.intro.duration; f++) {
      a.intro.frame = f
      draw(false)
    }
  }
  a.intro = null
  check()
  paint()
  assert.equal(link.href, url)
  assert.equal(link.hidden, false)
  events.keydown({ target: link, code: 'Enter' })
  assert.equal(a.screen, 'title', 'Enter on the native link must not start a ride')
  events.keydown({ target: link, code: 'Escape' })
  assert.equal(link.blurred, true)
  act(a, 'Enter', 1)
  act(a, 'Enter', 0)
  assert.equal(a.two, true)
  motion.sync()
  draw(false)
  paint()
  assert.equal(link.hidden, true, 'No link during combat')
  act(a, 'Escape')
  motion.sync()
  events.pointerdown(draw(true))
  assert.equal(open.length, 0, 'opening transition allowed an external action')
  a.t++
  motion.sync()
  check()
  act(a, 'Escape')
  for (const p of a.g.players) p.hp = 0
  tick(a)
  assert.equal(a.screen, 'over')
  a.reduceMotion = true
  motion.sync()
  events.pointerdown(draw(true))
  assert.equal(open.length, 0, 'a last shot opened the form in reduced motion')
  events.keydown({ code: 'KeyQ' })
  assert.ok(!a.showPair)
  a.age = 0.4
  const { rideTicket } = await import('../ride-feedback.js')
  const { choices } = await import('../session.js')
  const original = a.g
  const saved = [...files], state = structuredClone(original), menu = choices(a)
  configure('')
  draw(false)
  events.keydown({ code: 'KeyQ' })
  assert.ok(!a.showPair)
  configure(url)
  const hit = draw(true)
  const ticket = rideTicket(original)
  assert.match(ticket.code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.equal(ticket.url, 'https://caleb-guyer.github.io/recoil-foundry-2/beta/pair.html#' + ticket.code)
  const rows = () => a.bounds.filter(b => b.key === 'click')
  const before = rows()
  events.pointermove(hit)
  assert.ok(!a.showPair)
  events.pointerdown(hit)
  assert.equal(a.showPair, true)
  paint()
  assert.equal(link.href, ticket.url)
  assert.equal(link.hidden, false)
  assert.deepEqual(rows(), before)
  assert.deepEqual(choices(a), menu)
  assert.equal(open.length, 0, 'revealing the code must not steal focus')
  for (const key of ['P1', 'P2', 'pairLink']) {
    const { x, y, w, h } = a.bounds.find(b => b.key === key)
    const pos = { clientX: 10 + 2 * x + w, clientY: 20 + 2 * y + h, button: 0 }
    events.pointermove(pos)
    assert.equal(a.hoverKey, key)
    events.pointerdown(pos)
    const expected = key === 'pairLink' ? ticket.url :
      url + '?usp=pp_url&entry.111719331=Local+co-op&entry.1282609257=' +
        key + '&entry.386303098=' + ticket.code
    assert.deepEqual(open.splice(0), [[expected, '_blank', 'noopener,noreferrer']])
    assert.equal(a.cursor, 0)
  }
  assert.deepEqual([...files], saved)
  assert.deepEqual(original, state)
  events.keydown({ code: 'KeyQ' })
  assert.ok(!a.showPair)
  events.keydown({ code: 'KeyQ', repeat: true })
  assert.ok(!a.showPair)
  draw(true)
  assert.ok(!a.bounds.some(b => b.key === 'pairLink'))
  events.keydown({ code: 'KeyQ' })
  act(a, 'KeyR')
  assert.equal(a.screen, 'journal')
  act(a, 'Escape')
  assert.ok(!a.showPair)
  assert.equal(rideTicket(a.g), ticket)
  // Both pads can reveal the sheet. Holding Y never toggles it twice.
  a.age = 1
  let now = 100
  const poll = () => frame(now += 18, false)
  poll()
  for (const pad of pads) {
    pad.buttons[3] = 1
    poll()
    assert.ok(a.showPair)
    poll()
    assert.ok(a.showPair)
    pad.buttons[3] = 0
    poll()
    events.keydown({ code: 'KeyQ' })
    assert.ok(!a.showPair)
  }
  a.g.mode = 'win'
  a.g.loop = 1
  assert.notEqual(rideTicket(a.g), ticket)
  // Solo results retain the original direct link.
  const second = a.g.players.pop()
  check()
  a.g.players.push(second)
  pads[0].buttons[3] = pads[1].buttons[0] = 1
  poll()
  assert.equal(a.screen, 'difficulty', 'a co-op rematch beats a simultaneous feedback request')
  assert.ok(!a.showPair)
  assert.equal(open.length, 0)
})
