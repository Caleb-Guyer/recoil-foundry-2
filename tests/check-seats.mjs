// node tests/check-seats.mjs                         (shipped comparison)
// node tests/check-seats.mjs seats.json extra.json   (one fresh pair of batches)
// Add --armor when checking a fresh set of armored arrivals.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const methods = [
  'crew',
  'hybrid',
  'grounded',
  'watch',
  'adept',
  'chime',
  'low',
  'deck',
  'runner',
  'turn',
]
const wins = (rows) => rows.filter((r) => r.won).length
const main = (rows) => rows.filter((r) => Number(r.total) === 24)

function arrivals(rows, pair) {
  assert.ok(rows, 'Missing pair ' + pair)
  assert.equal(rows.length, 280, pair)
  const keys = rows.map((r) => {
    assert.ok(!r.won || (r.rally === 3 && r.hot === 3), 'Win without Max ' + pair)
    assert.equal(r.pilots.length, 2, pair)
    assert.ok(r.pilots.every((p) => p.gun && Number.isFinite(p.start)))
    return [r.total, r.seed, r.level, r.job, ...r.pilots.flatMap((p) => [p.gun, p.start])].join()
  })
  assert.equal(new Set(keys).size, 280, pair)
  return keys.sort()
}

// Compare identical arrivals in both seats and across versions. Print Main
// Line separately. Require a lead on both routes, even if the combined
// sample would hide a reversal on just one of them.
export function checkSeats(builds) {
  const mixed = []
  let baseline
  for (const [version, data] of builds) {
    const groups = Object.groupBy(data, (r) => r.pair)
    const slower = groups['human/human']
    const keys = arrivals(slower, 'human/human')
    baseline ??= keys
    assert.deepEqual(keys, baseline, version + ' arrival mismatch')
    console.log('\nBuild', version, '    All / 280              Main Line / ' + main(slower).length)
    console.log('Controller     Trained   P1 slow   P2 slow     Trained   P1 slow   P2 slow')
    for (const name of methods) {
      const pairs = [name + '/' + name, 'human/' + name, name + '/human']
      for (const pair of pairs) assert.deepEqual(arrivals(groups[pair], pair), baseline, pair)
      const cases = pairs.map((pair) => groups[pair])
      const scores = cases.map(wins)
      const counts = [...scores, ...cases.map((rows) => wins(main(rows)))]
      console.log(name.padEnd(14), counts.map((v, i) => String(v).padStart(i === 3 ? 12 : 10)).join(''))
      if (version === '17') continue
      const mainScores = counts.slice(3)
      const expressScores = scores.map((score, i) => score - mainScores[i])
      for (const [label, group] of [['Main Line', mainScores], ['Express', expressScores]]) {
        if (group[0] <= Math.max(group[1], group[2]))
          mixed.push(version + ' ' + name + ' ' + label + ' ' + group.join('/'))
      }
    }
    console.log('Both slower', wins(slower), 'overall,', wins(main(slower)), 'on Main Line')
  }
  assert.deepEqual(mixed, [], 'Mixed pair tied or outscored a trained pair ' + mixed.join(', '))
}

function shipped() {
  const [head, ...lines] = readFileSync(new URL('plate-seats.csv', import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
  const columns = head.split(',')
  const rows = lines.map((line) => {
    const fields = line.split(',')
    const get = (name) => fields[columns.indexOf(name)]
    return {
      version: get('build'),
      pair: get('pair'),
      total: Number(get('total')),
      seed: Number(get('seed')),
      level: Number(get('level')),
      job: get('job'),
      won: get('won') === 'true',
      rally: Number(get('rally')),
      hot: Number(get('max')),
      pilots: ['p1_', 'p2_'].map((id) => ({
        gun: get(id + 'gun'),
        start: Number(get(id + 'start')),
      })),
    }
  })
  return ['17', '18', '18A'].map((v) => [v, rows.filter((r) => r.version === v)])
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const files = args.filter((s) => s !== '--armor')
  if (files.length) {
    const rows = files.flatMap((name) => JSON.parse(readFileSync(name, 'utf8')))
    checkSeats([[args.includes('--armor') ? '18A' : '18', rows]])
  } else checkSeats(shipped())
}
