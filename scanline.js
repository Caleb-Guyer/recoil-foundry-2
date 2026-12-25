// Most rows cross a polygon twice. Insert the few crossings in order
// and reuse the same buffer for every row, keeping equal edges in pairs.
export function insertCut(cuts, count, x) {
  let i = count
  while (i > 0 && cuts[i - 1] > x) {
    cuts[i] = cuts[i - 1]
    i--
  }
  cuts[i] = x
}
