import test from 'node:test'
import assert from 'node:assert/strict'
import { buildScene, world } from '../world.js'
import { scenes } from '../catalog.js'

// Catch new details above or below the reserved rows, even if they
// would be completely invisible in a screenshot of the cropped strip.
test('scenery strips retain all painted rows and scroll at their original height', () => {
  const previous = globalThis.OffscreenCanvas
  let scene
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      this.width = width
      this.height = height
      this.top = 0
      this.globalAlpha = 1
    }
    getContext() {
      return this
    }
    createLinearGradient() {
      return { addColorStop() {} }
    }
    translate(x, y) {
      this.top -= y
    }
    fillRect(x, y, w, h) {
      if (x + w <= 0 || x >= this.width || y + h <= 0 || y >= 288) return
      if (Math.max(0, y) < this.top || Math.min(288, y + h) > this.top + this.height)
        assert.fail(`Scene ${scene} clipped rows at y=${y}, height=${h}`)
    }
    drawImage(source, x, y) {
      if (this.width === 1024) {
        // Panoramas fold both side margins onto a new strip.
        this.top = source.top
        assert.equal(this.height, source.height)
      } else {
        assert.equal(y, source.top)
      }
    }
  }
  try {
    for (scene = 0; scene < scenes.length; scene++) {
      const layers = buildScene(scene)
      const c = new OffscreenCanvas(512, 288)
      world(c, scene, 0, 0, true, layers)
      world(c, scene, 715, 94, false, layers)
    }
  } finally {
    if (previous === undefined) delete globalThis.OffscreenCanvas
    else globalThis.OffscreenCanvas = previous
  }
})
