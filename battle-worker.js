import { unpackShots } from './draw-snapshot.js'
import { battle } from './battle.js'
import { drawDeck } from './train.js'
import { primeRounds } from './shot-art.js'
import { storeScene, touchScene } from './world.js'

const surface = new OffscreenCanvas(512, 288)
const ctx = surface.getContext('2d', { alpha: false })
const sky = [new OffscreenCanvas(1, 1)]
const pool = []
let team,
  players,
  lastRegion,
  misses = 0
self.onmessage = ({ data }) => {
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
  battle(ctx, data)
  const bitmap = surface.transferToImageBitmap()
  self.postMessage({ bitmap, epoch: data.epoch, misses }, [bitmap])
}
// Compile each livery and wheel phase before a region change can put
// the cost on the first playable frame. The preview is never presented.
primeRounds(ctx)
for (let i = 0; i < 16; i++) drawDeck(ctx, 0, i / 45.84, i)
surface.transferToImageBitmap().close()
self.postMessage({ ready: true })
