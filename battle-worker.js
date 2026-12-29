import { unpackShots } from './draw-snapshot.js'
import { battle } from './battle.js'
import { markerState } from './pilot-hud.js'
import { drawTwins } from './boss.js'
import { drawDeck } from './train.js'
import { primeRounds } from './shot-art.js'
import { discard, storeScene, touchScene } from './world.js'

const surface = new OffscreenCanvas(512, 288)
const ctx = surface.getContext('2d', { alpha: false })
const sky = [new OffscreenCanvas(1, 1)]
const pool = []
let team,
  players,
  lastRegion,
  misses = 0
async function restore(page) {
  const layers = touchScene(page)
  const copies = []
  if (layers) {
    try {
      for (const layer of layers) copies.push(layer ? await self.createImageBitmap(layer) : null)
      self.postMessage({ page, layers: copies }, copies.filter(Boolean))
      return
    } catch {
      discard(copies)
    }
  }
  // Let the region worker rebuild a missing or uncopyable panorama.
  self.postMessage({ page, missing: !layers })
}
self.onmessage = ({ data }) => {
  if (data.page != null) return void restore(data.page)
  if (data.touch != null) {
    if (!touchScene(data.touch)) self.postMessage({ need: data.touch })
    return
  }
  if (data.layers) {
    storeScene(data.scene, data.layers)
    if (lastRegion != null) touchScene(lastRegion)
    return
  }
  unpackShots(data.g, pool)
  if (data.preview) {
    battle(ctx, data, touchScene(data.g.scene) || sky)
    surface.transferToImageBitmap().close()
    return
  }
  // Keep the HUD's left/right and overlap hysteresis through player crossings.
  if (team !== data.team) {
    team = data.team
    players = data.g.players
  } else {
    players.length = 0
    players.push(...data.g.players)
    data.g.players = players
  }
  if (lastRegion !== data.g.scene) {
    lastRegion = data.g.scene
    if (!touchScene(lastRegion)) misses++
  }
  if (data.markers) markerState(players, data.markers)
  battle(ctx, data)
  const bitmap = surface.transferToImageBitmap()
  self.postMessage({ bitmap, epoch: data.epoch, misses, markers: markerState(players) }, [bitmap])
}
// Compile each livery and wheel phase before a region change can put
// the cost on the first playable frame. The preview is never presented.
primeRounds(ctx)
for (let i = 0; i < 16; i++) drawDeck(ctx, 0, i / 45.84, i)
// The Twins, Baron and locomotive share an indexed sprite canvas. Exercise
// its first pixel upload inside the disposable frame, clear of the edge.
ctx.save()
ctx.translate(128, 160)
drawTwins(ctx, { id: 0, wind: 0, open: 0, health: 1, flash: 0 }, 0)
ctx.restore()
surface.transferToImageBitmap().close()
self.postMessage({ ready: true })
