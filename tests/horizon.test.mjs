import test from 'node:test'
import assert from 'node:assert/strict'
import { horizon } from '../horizon.js'

test('Far scenery reuses only the same integer offsets and wraps strips at the viewport', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'OffscreenCanvas')
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'OffscreenCanvas', previous)
    else delete globalThis.OffscreenCanvas
  })
  const strips = []
  let copies = 0
  globalThis.OffscreenCanvas = class {
    getContext() {
      return {
        canvas: this,
        clearRect() {
          strips.length = 0
        },
        drawImage(...args) {
          strips.push(args)
        },
      }
    }
  }
  const c = {
    canvas: {},
    globalAlpha: 1,
    drawImage() {
      copies++
    },
  }
  const layers = ['sky', 'far', 'mid']
  const draw = (distance, cam = 0) => horizon(c, layers, [[14], [31]], cam, distance, true)
  assert.equal(draw(0), false)
  assert.equal(draw(0), true)
  assert.deepEqual(strips, [
    ['sky', 0, 0],
    ['far', -0, 14],
    ['mid', -0, 31],
  ])
  strips.length = 0
  assert.equal(draw(1), true)
  assert.equal(strips.length, 0)
  assert.equal(copies, 2)
  assert.equal(draw(-200), true)
  assert.deepEqual(strips, [
    ['sky', 0, 0],
    ['far', -1017, 14],
    ['far', 7, 14],
    ['mid', -1007, 31],
    ['mid', 17, 31],
  ])
  assert.equal(draw(-200, 1), false)
  assert.equal(draw(-200, 1), true)
  layers[0] = 'new sky'
  assert.equal(draw(-200, 1), false)
  assert.equal(draw(-200, 1), true)
  assert.equal(strips[0][0], 'new sky')
  c.globalAlpha = 0.5
  assert.equal(draw(-200, 1), false)
  c.globalAlpha = 1
  layers.length = 1
  assert.equal(draw(-200, 1), false)
})
