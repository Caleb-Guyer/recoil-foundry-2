import { canvas } from './ink.js'

// Small fixed pages avoid allocating a separate DOM canvas and graphics
// context every time a pellet changes direction. The renderer reads a
// sprite immediately. The next insertion may recycle the oldest slot.
export function spriteSheet(width, height, capacity, rows = 4) {
  const pages = [],
    slots = [],
    index = new Map()
  let next = 0
  function page(n) {
    return (pages[n] ??= canvas(4 * width, rows * height, () => {}))
  }
  // On first use Chrome can briefly wait on the page to finish the
  // source canvas. Exercise that path on the worker's hidden frame.
  // Leave the sprite index and eviction order completely untouched.
  function prime(target) {
    for (let n = 0; n * 4 * rows < capacity; n++) {
      if (pages[n]) continue
      const image = page(n)
      image.getContext('2d').fillRect(0, 0, 1, 1)
      target.drawImage(image, 0, 0, 1, 1, 0, 0, 1, 1)
    }
  }
  function make(key, w, h, paint) {
    let cell = slots[next]
    if (!cell) {
      const i = next % (4 * rows)
      const sheet = page((next - i) / (4 * rows))
      slots[next] = cell = { sheet, x: (i % 4) * width, y: (i >> 2) * height }
    } else index.delete(cell.key)
    next = (next + 1) % capacity
    cell.key = key
    cell.w = w
    cell.h = h
    index.set(key, cell)
    // Unusual projectile sizes still get the complete original image.
    if (w > width || h > height) {
      cell.large = canvas(w, h, paint)
      return cell
    }
    cell.large = null
    const c = cell.sheet.getContext('2d')
    c.save()
    c.translate(cell.x, cell.y)
    c.clearRect(0, 0, width, height)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    paint(c)
    c.restore()
    return cell
  }
  return { get: (key) => index.get(key), make, prime }
}

export function stamp(c, slot, x, y) {
  if (slot.large) return c.drawImage(slot.large, x, y)
  const { sheet, w, h } = slot
  c.drawImage(sheet, slot.x, slot.y, w, h, x, y, w, h)
}
