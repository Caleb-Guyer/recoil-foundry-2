import test from 'node:test'
import assert from 'node:assert/strict'
import { arrivals } from '../arrival.js'
import { home } from '../catalog.js'
import { menuMotion } from '../menu-motion.js'
import { stage } from '../run.js'
import { act, model, tick } from '../session.js'

class Surface {
  constructor(width = 512, height = 288) {
    this.width = width
    this.height = height
    this.context = {
      canvas: this,
      calls: [],
      drawImage(...args) {
        this.calls.push(args)
      },
      fillRect() {},
      save() {},
      restore() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      clip() {},
    }
  }
  getContext() {
    return this.context
  }
}
globalThis.OffscreenCanvas = Surface

function setup() {
  const c = new Surface().getContext()
  const a = model(),
    m = menuMotion(c, a)
  const send = (key) => {
    m.interact()
    act(a, key)
    m.sync(key)
  }
  const draw = (n = 0) => {
    a.t += n / 60
    m.sync()
    const dest = m.target()
    m.present()
    return dest
  }
  return { a, m, c, send, draw }
}

test('A moving page accepts clicks only where incoming controls have actually reached', () => {
  const { a, m, c, send, draw } = setup()
  send('Enter')
  assert.equal(a.screen, 'difficulty')
  const buffer = draw(7)
  assert.notEqual(buffer, c)
  assert.ok(Number.isNaN(m.pointerX(95, 70)))
  assert.equal(m.pointerX(400, 70), 395)
  assert.equal(draw(8), c)
  assert.equal(m.pointerX(95, 70), 95)
  send('KeyX')
  assert.equal(a.screen, 'arm')
  assert.equal(draw(7), buffer)
  assert.ok(m.pointerX(30, 70) > 30)
  assert.ok(Number.isNaN(m.pointerX(194, 70)))
  assert.equal(m.pointerX(150, 272), m.pointerX(150, 70))
  assert.ok(m.pointerX(460, 70) < 460)
  send('Escape')
  assert.equal(a.screen, 'difficulty')
  draw(7)
  assert.equal(m.pointerX(60, 70), 65)
  assert.ok(Number.isNaN(m.pointerX(400, 70)))
  assert.equal(draw(10), c)
})

test('Back-to-back co-op gear picks animate each seat without eating the first combat command', () => {
  const { a, m, send, draw } = setup()
  send('ArrowDown')
  send('Enter')
  send('KeyX')
  for (const page of ['arm', 'arm', 'core', 'core']) {
    assert.equal(a.screen, page)
    assert.equal(m.changing, true)
    draw(2)
    send('Enter')
  }
  assert.equal(a.screen, 'play')
  assert.equal([...a.sounds, ...a.g.sounds].filter(([name]) => name === 'start').length, 1)
  assert.deepEqual(
    a.g.players.map((p) => p.gun),
    ['rivet', 'scatter'],
  )
  const clock = a.g.clock
  for (let i = 0; i < 7; i++) {
    tick(a, [], m.boarding([]))
    draw()
  }
  assert.equal(a.g.clock, clock)
  const inputs = [{}, { jump: true, hold: true }]
  const y = a.g.players[1].y
  tick(a, inputs, m.boarding(inputs))
  assert.equal(m.changing, false)
  assert.ok(a.g.clock > clock)
  assert.ok(a.g.players[1].y < y)
})

test('Rapid selection starts the next change from the visible composite, with intact controls on both halves', () => {
  const { c, send, draw } = setup()
  send('Enter')
  const pending = draw(4)
  const outgoing = c.calls[0][0].getContext()
  send('KeyX')
  assert.equal(outgoing.calls.at(-1)[0], c.canvas)
  c.calls.length = 0
  draw(7)
  const bottom = c.calls.filter(([src, , y, , h]) => src === pending.canvas && y + h > 260)
  assert.equal(bottom.length, 2)
  assert.deepEqual(bottom.map(([, x, y, w, h]) => [x, y, w, h]), [[0, 0, 194, 288], [194, 141, 318, 147]])
})

test('Pause and resume keep the streaks outside the HUD lettering', () => {
  const { c, send, draw } = setup()
  send('Enter')
  send('Enter')
  draw(20)
  const bands = []
  c.fillRect = (x, y, w, h) => bands.push([y, h])
  for (let i = 0; i < 2; i++) {
    send('Escape')
    for (let n = 0; n < 8; n++) draw(1)
  }
  assert.ok(bands.length)
  assert.ok(bands.every(([y, h]) => y + h <= 3 || y >= 285))
})

test('The departure opens on its own, and pause and ticket exits cannot hold combat', () => {
  const { a, m, c, send, draw } = setup()
  send('Enter')
  send('Enter')
  assert.equal(a.screen, 'play')
  assert.equal([...a.sounds, ...a.g.sounds].filter(([name]) => name === 'start').length, 1)
  assert.equal(m.boarding([]), true)
  draw(18)
  assert.equal(m.boarding([]), false)
  assert.equal(m.changing, false)
  for (const stop of ['pause', 'draft', 'signal', 'prize', 'heirloom', 'splice', 'evolve']) {
    a.screen = stop
    draw()
    a.screen = 'play'
    m.sync('Enter')
    assert.equal(m.boarding([]), false)
    assert.equal(draw(), c)
    draw(8)
    assert.equal(m.changing, false)
  }
})

test('Only a new leg gets the passing signal, and movement immediately clears the tracks', () => {
  const { a, m, c, send, draw } = setup()
  send('Enter')
  send('Enter')
  draw(20)
  a.g.mode = 'draft'
  a.screen = 'draft'
  draw(3)
  draw(5)
  assert.ok(Number.isNaN(m.pointerX(14, 54)))
  assert.equal(m.pointerX(490, 54), 490)
  draw(12)
  a.g.level++
  a.g.mode = 'play'
  a.screen = 'play'
  m.sync('Enter')
  assert.equal(m.boarding([]), true)
  assert.equal(draw(5), c)
  assert.equal(m.boarding([{}, { move: 1 }]), false)
  assert.equal(m.changing, false)
})

test('An automatic departure paints one short signal over play and keeps held controls through it', () => {
  const { a, m, c, send, draw } = setup()
  send('ArrowDown')
  send('Enter')
  send('Enter')
  draw(20)
  const held = [{ move: 0.7 }, { fire: true }]
  const next = [{ move: 0.75 }, { fire: true }]
  a.g.level++
  c.calls.length = 0
  m.sync(undefined, held)
  const clock = a.g.clock
  for (let i = 0; i < 13; i++) {
    assert.equal(m.boarding(next), true)
    tick(a, next, true)
    assert.equal(draw(), c)
  }
  assert.ok(c.calls.some(([, , , width]) => width > 0 && width < 512))
  assert.equal(a.g.clock, clock)
  assert.equal(m.changing, false)
  tick(a, next, m.boarding(next))
  assert.ok(a.g.clock > clock)
  draw()
  assert.equal(m.changing, false)
})

test('A fresh input from either seat can interrupt a through signal on the first tick', () => {
  const { a, m, send, draw } = setup()
  send('ArrowDown')
  send('Enter')
  send('Enter')
  draw(20)
  const held = [{ fire: true }, { move: 1 }]
  for (const next of [[{ fire: true }, { move: -1 }], [{ kick: true }, {}], [{}, { fire: true }]]) {
    a.g.level++
    m.sync(undefined, held)
    assert.equal(m.changing, true)
    assert.equal(m.boarding(next), false)
    assert.equal(m.changing, false)
  }
  a.g.level++
  m.sync(undefined, held)
  const y = a.g.players[1].y
  const jump = [{ fire: true }, { move: 1, jump: true, hold: true }]
  tick(a, jump, m.boarding(jump))
  assert.ok(a.g.players[1].y < y)
})

test('Releasing and firing again clears a simultaneous signal and boss entrance on the same tick', () => {
  const { a, m, send, draw } = setup()
  send('Enter')
  send('Enter')
  draw(20)
  const d = arrivals(a, () => 90)
  d.observe()
  const held = [{ fire: true }]
  stage(a.g, { job: 'twins', scene: home.twins, mod: 'normal' })
  d.observe(held)
  m.sync(undefined, held)
  for (const inputs of [held, [{}], held]) {
    const reveal = d.holding(inputs)
    const wipe = m.boarding(inputs)
    assert.equal(reveal, wipe)
    tick(a, inputs, wipe || reveal)
    d.observe(inputs)
    draw()
  }
  assert.ok(!a.arrival && !m.changing)
  assert.equal(a.g.clock, 1 / 60)
  assert.equal(a.g.players[0].shots, 1)
})

test('A direct reward departure gets the signal without an intervening ticket page', () => {
  const { a, m, c, send, draw } = setup()
  send('Enter')
  send('Enter')
  draw(20)
  for (const stop of ['signal', 'prize', 'heirloom', 'splice', 'evolve']) {
    a.g.mode = 'draft'
    a.screen = stop
    draw()
    draw(14)
    a.g.level++
    a.g.mode = a.screen = 'play'
    c.calls.length = 0
    m.sync('Enter')
    assert.equal(m.boarding([]), true, stop)
    assert.equal(draw(8), c)
    assert.ok(c.calls.some(([, , , width]) => width > 0 && width < 512), stop)
    assert.equal(m.boarding([{ fire: true }]), false, stop)
    assert.equal(m.changing, false)
  }
})

test('Continuing a cleared room does not delay its upcoming reward', () => {
  const { a, m } = setup()
  a.g = { finish: 0.001 }
  a.screen = 'play'
  m.sync('Enter')
  assert.equal(m.boarding([]), false)
})

test('Calm and reduced motion use direct menu paints and never hold the opening tick', () => {
  for (const opt of ['calm', 'reduceMotion']) {
    const { a, m, c, send, draw } = setup()
    if (opt === 'calm') a.opts.calm = true
    else a.reduceMotion = true
    for (const key of ['Enter', 'KeyX', 'Enter', 'Enter']) {
      send(key)
      assert.equal(draw(), c)
      assert.equal(m.changing, false)
    }
    assert.equal(a.screen, 'play')
    assert.equal(m.boarding([]), false)
    assert.equal(c.calls.length, 0)
    a.g.level++
    m.sync(undefined, [{ fire: true }])
    assert.equal(m.boarding([]), false)
    assert.equal(draw(), c)
    assert.equal(c.calls.length, 0)
  }
})
