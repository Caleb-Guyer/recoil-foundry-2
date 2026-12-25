// Precompute impact palettes for the indexed boss sprites. The outlines,
// cooler shadows and distinct engine colors survive sustained co-op fire.
export function hitPalette(colors, fixed = []) {
  const levels = [colors]
  for (let i = 1; i <= 6; i++) {
    levels.push(
      colors.map((v, index) => {
        if (index < 2 || fixed.includes(index)) return v
        const r = v & 255,
          g = (v >> 8) & 255,
          b = (v >> 16) & 255
        const light = Math.max(r, g, b) / 255
        const blend = (i / 6) * (0.05 + 0.54 * light)
        const tint = (channel, peak) => Math.round(channel + Math.max(0, peak - channel) * blend)
        return ((255 << 24) | tint(r, 255) | (tint(g, 246) << 8) | (tint(b, 216) << 16)) >>> 0
      }),
    )
  }
  return (amount) => levels[Math.min(6, Math.round((amount || 0) * 6))] || colors
}
