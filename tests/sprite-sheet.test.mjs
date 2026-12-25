import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spriteSheet, stamp } from '../sprite-sheet.js'

test('a full sheet recycles the oldest cell without moving neighbors or clipping outliers', () => {
  const prior = globalThis.OffscreenCanvas
  const boards = [],
    crops = [],
    clears = []
  globalThis.OffscreenCanvas = class {
    constructor(w, h) {
      this.width = w
      this.height = h
      boards.push(this)
    }
    getContext() {
      return this
    }
    translate(x, y) {
      this.x = x
      this.y = y
    }
    clearRect(x, y, w, h) {
      clears.push([this.x + x, this.y + y, w, h])
    }
    beginPath() {}
    rect() {}
    clip() {}
    save() {}
    restore() {}
  }
  try {
    const bank = spriteSheet(26, 26, 32)
    const target = { drawImage: (...args) => crops.push(args) }
    const paint = () => {}
    for (let k = 0; k < 32; k++) bank.make(k, 9, 7, paint)
    assert.equal(boards.length, 2)
    const second = bank.get(1)
    stamp(target, second, 20, 40)
    assert.deepEqual(crops[0], [boards[0], 26, 0, 9, 7, 20, 40, 9, 7])
    bank.make(32, 1, 1, paint)
    assert.equal(bank.get(0), undefined)
    assert.equal(bank.get(1), second)
    assert.deepEqual(clears.at(-1), [0, 0, 26, 26])
    for (let k = 33; k < 5000; k++) bank.make(k, 17, 23, paint)
    assert.equal(boards.length, 2)
    assert.equal(bank.get(4967), undefined)
    assert.ok(bank.get(4968))
    const large = bank.make(5000, 29, 28, paint)
    stamp(target, large, 10, 90)
    assert.deepEqual(crops.at(-1), [boards[2], 10, 90])
    assert.equal(boards[2].width, 29)
    assert.equal(boards[2].height, 28)
  } finally {
    if (prior === undefined) delete globalThis.OffscreenCanvas
    else globalThis.OffscreenCanvas = prior
  }
})
