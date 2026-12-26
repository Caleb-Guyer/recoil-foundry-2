import { sceneLayers, makeWindow, discard } from './world.js'

// Hand Chrome a single layer at a time. Bitmap transfer flushes pending
// drawing commands, so yield between layers, not just between regions.
self.onmessage = ({ data }) => {
  build(data).catch(() => self.postMessage({ failed: true }))
}
async function build({ scene, full, previews, battle, reuse }) {
  const art = []
  const crops = {}
  let copies = full && battle && self.createImageBitmap ? [] : undefined
  try {
    for (const layer of sceneLayers(scene)) {
      const image = layer?.transferToImageBitmap() ?? null
      art.push(image)
      // Prepare both owners' bitmaps one layer per turn. A failed clone
      // can still use the normal cache refill on the page.
      if (copies) {
        try {
          copies.push(image ? await self.createImageBitmap(image) : null)
        } catch {
          discard(copies)
          copies = undefined
        }
      }
      if (layer) await new Promise((resolve) => setTimeout(resolve, 8))
    }
    if (previews)
      for (const id of ['ticket', 'sample', 'event']) {
        crops[id] = makeWindow(scene, id, art).transferToImageBitmap()
      }
    const layers = full ? art : []
    // Once the crops are complete the original art can go straight to
    // battle. Don't clone or discard the transferred bitmaps.
    if (!full && reuse) copies = art
    const transfers = [...layers.filter(Boolean), ...Object.values(crops)]
    if (copies) transfers.push(...copies.filter(Boolean))
    self.postMessage({ scene, crops, layers, copies }, transfers)
  } catch (error) {
    discard(art)
    if (copies) discard(copies)
    discard(Object.values(crops))
    throw error
  }
  if (!full && !reuse) discard(art)
}
