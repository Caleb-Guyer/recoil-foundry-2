import { canvas, R } from './ink.js'

// An arena can hold its far scenery on exactly the same integer columns
// for many frames. Reuse only those columns. Moving foreground layers,
// creatures and weather are drawn every frame in the usual order.
let previous, previousCam, farX, midX, plate
function strip(c, layer, x, top) {
  if (!layer) return
  c.drawImage(layer, x, top)
  if (x < -512) c.drawImage(layer, x + 1024, top)
}

export function horizon(c, layers, rows, cam, d, land) {
  if (!c.canvas || c.globalAlpha !== 1 || layers.length < 3) return false
  const source = layers[0]
  if (previous !== source || previousCam !== cam) {
    previous = source
    previousCam = cam
    farX = midX = null
    return false
  }
  const far = layers[1] ? -(R(d * (land ? 0.035 : 0.032)) & 1023) : 0
  const mid = layers[2] ? -(R(d * (land ? 0.087 : 0.078)) & 1023) : 0
  if (far !== farX || mid !== midX) {
    plate ??= canvas(512, 288, () => {}).getContext('2d')
    plate.clearRect(0, 0, 512, 288)
    plate.drawImage(source, 0, 0)
    strip(plate, layers[1], far, rows[0]?.[0])
    strip(plate, layers[2], mid, rows[1]?.[0])
    farX = far
    midX = mid
  }
  c.drawImage(plate.canvas, 0, 0)
  return true
}
