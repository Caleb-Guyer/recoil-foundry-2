import assert from 'node:assert/strict'
import test from 'node:test'
import { drawSnapshot } from '../draw-snapshot.js'
import { constellation } from '../foundry-art.js'

function recording(id) {
  const frames = Array.from({ length: 96 }, (_, i) => ({
    x: 28 + id * 212 + i * 1.67, y: 100 + (i % 11), face: i % 2 ? -1 : 1,
    angle: i / 17, ground: i % 3 === 0, run: true,
  }))
  return { id, frames, x: 103 + 184 * id, y: 155 }
}

// Compare the real artist's ordered pixel spans, including color and position.
function pixels(g) {
  const spans = []
  const c = {
    fillRect(...args) {
      spans.push([this.fillStyle, ...args])
    },
  }
  constellation(c, g, g.show, { x: 224, y: 79 })
  return spans
}

function compare(sky) {
  const live = {
    shots: [],
    players: [{ x: 30, y: 120 }, { x: 290, y: 172 }],
    show: { kind: 'oracle', age: 2.7, sky },
  }
  const before = structuredClone(live)
  const frame = structuredClone(drawSnapshot()(live))
  assert.deepEqual(live, before)
  assert.deepEqual(pixels(frame), pixels(live))
  return frame.show.sky
}

test('Star Reader keeps the first ring, moving footprints and a tag between steps', () => {
  const tracks = [recording(0), recording(1)]
  const sky = { tracks, frame: 6, length: 100, delay: 62 }
  for (const q of tracks) q.frames.length = 7
  assert.deepEqual(Object.keys(compare(sky).tracks[0].frames), ['0', '5'])
  sky.frame = 95
  for (let id = 0; id < 2; id++) {
    const q = (tracks[id] = recording(id))
    q.shade = q.frames[33]
  }
  tracks[1].tag = 47
  const view = compare(sky)
  assert.deepEqual(Object.keys(view.tracks[1].frames), ['33', '38', '43', '47'])
  assert.equal(view.tracks[1].frames[33], view.tracks[1].shade)
  assert.equal(view.tracks[0].frames.length, 96)
  tracks[0].out = true
  tracks[1].caught = true
  sky.frame = 113
  for (const q of compare(sky).tracks) assert.deepEqual(q.frames, [])
})

test('Star Reader keeps safe glints and hostile replay cues without either recording', () => {
  const tracks = [recording(0), recording(1)]
  for (const at of [-1, 6, 33, 95]) {
    const rewind = tracks.map(({ frames, id }) => {
      const trail = frames.slice().reverse()
      return { id, safe: id === 0, at, trail, shade: trail[Math.max(0, at)] }
    })
    const view = compare({ tracks, rewind, frame: 180, back: 159, delay: 50 })
    assert.ok(view.tracks.every((q) => q.frames.length === 0))
    assert.equal(view.rewind[0].trail.length, 96)
    assert.equal(Object.keys(view.rewind[0].trail).length, 12)
    const start = Math.max(0, at)
    assert.equal(view.rewind[1].trail[start], view.rewind[1].shade)
    assert.equal(Object.keys(view.rewind[1].trail).length, Math.ceil((96 - start) / 7))
  }
})
