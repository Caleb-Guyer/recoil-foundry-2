// node tests/route-report.mjs before.json after.json report.html [before2.json after2.json]
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { difficulties } from '../difficulty.js'

const profiles = {
  human: ['Delayed reactions', 'The bot notices rival warnings after 15–22 frames and adjusts every 8–10 frames.'],
  learn: ['Learned reactions', 'This bot also reads shields and orange return shots, with the same delay as the basic bot.'],
  runner: ['Deck specialist', 'This bot times parries, jumps and counter shots while staying near deck cover.'],
  chime: ['Counter specialist', 'This bot aims for sheltered openings and times the counter shot.'],
  adept: ['Dodge specialist', 'This bot reads the marked gun lines and steers toward covered openings.'],
}
const tiers = difficulties.map(d => d.name)
const fmt = n => n.toFixed(1).replace(/\.0$/, '')
const pct = (n, size) => fmt(100 * n / size) + '%'
const wins = rows => rows.filter(r => r.outcome === 'win').length
const sum = (rows, fn) => rows.reduce((n, row) => n + fn(row), 0)
const mean = rows => (sum(rows, r => r.level - Number(r.outcome !== 'win')) / rows.length).toFixed(1)
const count = kind => rows => rows.filter(r => r.loss === kind || r.outcome === kind).length
const retries = rows => sum(rows, r => r.attempts.length - r.level)
const route = legs => legs === 10 ? 'Express' : 'Main Line'
const team = crew => crew === 1 ? 'Solo' : 'Co-op'

function read(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  assert.ok(Array.isArray(data) && data.length, 'Missing campaigns in ' + path)
  const pilot = data[0].pilot
  assert.ok(Object.hasOwn(profiles, pilot), 'Unknown pilot in ' + path)
  const seen = new Set()
  for (const r of data) {
    assert.equal(r.pilot, pilot)
    assert.ok([10, 24].includes(r.legs) && [1, 2].includes(r.crew))
    assert.ok(Number.isInteger(r.seed) && Number.isInteger(r.tier) && tiers[r.tier])
    assert.ok(Number.isInteger(r.level) && r.level > 0 && r.level <= r.legs)
    assert.ok(['win', 'dead', 'timeout'].includes(r.outcome))
    assert.equal(r.outcome === 'dead', ['regular', 'rival', 'final'].includes(r.loss))
    assert.ok(r.attempts.length >= r.level && r.attempts.at(-1).level === r.level)
    if (r.outcome === 'win') assert.equal(r.level, r.legs)
    const id = [r.seed, r.legs, r.crew, r.tier].join('/')
    assert.ok(!seen.has(id), 'Duplicate departure ' + id)
    seen.add(id)
  }
  return data.sort((a, b) => a.seed - b.seed || a.legs - b.legs || a.crew - b.crew || a.tier - b.tier)
}

function compare(before, after) {
  const runs = [read(before), read(after)]
  const signature = rows => rows.map(r => [r.pilot, r.seed, r.legs, r.crew, r.tier, r.kit, r.starter])
  assert.deepEqual(signature(runs[0]), signature(runs[1]), 'Before and after must use identical departures')
  const pilot = runs[0][0].pilot
  const seeds = [...new Set(runs[0].map(r => r.seed))]
  assert.equal(runs[0].length, seeds.length * 4 * tiers.length, 'Each seed needs both routes, both party sizes and all tiers')
  return { runs, pilot, n: seeds.length }
}

function pair(a, b) {
  return '<span>' + a + '</span> <i>→</i> <strong>' + b + '</strong>'
}
function showRate(rows) {
  const n = wins(rows)
  return '<b>' + pct(n, rows.length) + '</b> <small>' + n + '/' + rows.length + '</small>'
}
function legEnds(rows) {
  const totals = new Map()
  for (const r of rows) {
    if (r.outcome !== 'dead') continue
    totals.set(r.level, (totals.get(r.level) || 0) + 1)
  }
  return [...totals].sort(([x], [y]) => x-y).map(([leg, n]) =>
    '<span>Leg ' + leg + ' <b>×' + n + '</b></span>').join(' &nbsp; ') || 'None'
}

function block({ runs, n, pilot }, legs, crew) {
  const heading = route(legs) + ' · ' + legs + ' legs · ' + team(crew)
  const groups = tiers.map((_, i) => runs.map(rows => rows.filter(r =>
    r.tier === i && r.crew === crew && r.legs === legs)))
  const change = [0, 1].map(j => {
    const delta = 100 * (wins(groups[2][j]) - wins(groups[1][j])) / n
    return (delta < 0 ? '−' : delta > 0 ? '+' : '') + fmt(Math.abs(delta))
  })
  const cols = [mean, count('regular'), count('rival'), count('final'), count('timeout'), retries]
  const main = groups.map(([old, current], i) => `
    <tr><th scope="row">${tiers[i]}</th>
    <td>${showRate(old)}</td><td class="now">${showRate(current)}</td>
    ${cols.map(get => '<td>' + pair(get(old), get(current)) + '</td>').join('')}</tr>`).join('')
  const detail = groups.map(([old, current], i) => `
    <tr><th scope="row">${tiers[i]}</th><td>${legEnds(old)}</td><td>${legEnds(current)}</td></tr>`).join('')
  return `<section>
    <div class="row"><h3>${heading}</h3>
      <div>Normal to Hard &nbsp; ${pair(...change)} &nbsp; percentage points</div></div>
    <div class="scroll" tabindex="0" role="region" aria-label="${profiles[pilot][0]}, ${heading}">
    <table><thead><tr><th>Difficulty</th><th>Clears before</th><th>Clears now</th><th>Avg. legs</th>
      <th>Regular</th><th>Rival</th><th>Final</th><th>Timeouts</th><th>Retries</th></tr></thead>
      <tbody>${main}</tbody></table></div>
    <details><summary>Defeats by leg</summary><div class="scroll">
      <table class="ends"><thead><tr><th>Difficulty</th><th>Before</th><th>Now</th></tr></thead>
      <tbody>${detail}</tbody></table></div></details>
    </section>`
}

function article(set) {
  const [title, description] = profiles[set.pilot]
  return `<article id="${set.pilot}"><div class="row">
    <h2>${title}</h2><b>${set.n} runs per row per build</b></div>
    <p>${description} One win changes a row by ${fmt(100/set.n)} percentage points.</p>
    ${[10,24].flatMap(legs => [1,2].map(crew => block(set, legs, crew))).join('')}
    </article>`
}
function totals(sets) {
  const versions = [0, 1].map(j => sets.flatMap(s => s.runs[j]))
  const counts = (crew, t) => versions.map(runs => runs.filter(r => r.crew === crew && r.tier === t))
  const rows = tiers.map((tier, t) => {
    const beforeAfter = [1, 2].map(crew => counts(crew, t).map(showRate))
    return '<tr><th scope="row">' + tier + '</th>' +
      beforeAfter.map(([before, current]) => '<td>' + before + '</td><td class="now">' + current + '</td>').join('') +
      '</tr>'
  })
  return `<section><div class="row"><h3>Runs completed</h3><span>Both routes combined</span></div>
    <div class="scroll"><table><thead><tr><th>Difficulty</th><th>Solo before</th><th>Solo now</th>
    <th>Co-op before</th><th>Co-op now</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></section>`
}

export function render(sets) {
  const perBuild = sum(sets, s => s.runs[0].length)
  const links = sets.map(s => '<a href="#' + s.pilot + '">' + profiles[s.pilot][0] + '</a>')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Recoil Foundry 2 · Campaign balance</title>
<style>
:root{color-scheme:dark;--ink:#121327;--panel:#1d2039;--sun:#ffbd3e;--mint:#49f4cd;--fog:#b8bed8;--cream:#fff5d4;--rule:#414561}
*{box-sizing:border-box}
body{background:var(--ink);color:var(--fog);font:15px/1.45 system-ui,sans-serif;margin:0}
main{max-width:1140px;padding:clamp(14px,3vw,38px);margin:auto}
header{border-top:4px solid var(--sun);padding:16px 0}
.row,nav{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem 1rem;flex-wrap:wrap}
header b,h1,h2,h3,th,summary{font-family:Consolas,"Courier New",monospace;color:var(--cream)}
header b,h1,th{text-transform:uppercase;letter-spacing:.045em}
header b{color:var(--sun)}
h1{font-size:clamp(28px,4vw,44px);line-height:1.1;margin:.55em 0 .4em}
h2,h3{margin:0;line-height:1.25}
h2{color:var(--sun);font-size:24px}
h3{font-size:18px}
p{margin:.45em 0}
nav{justify-content:start;margin-top:1em}
a,summary{color:var(--mint);text-underline-offset:4px;cursor:pointer}
article{border-top:1px solid var(--rule);padding:20px 0}
section{margin-top:20px;background:var(--panel);break-inside:avoid}
section .row{padding:16px 16px 10px}
.scroll{overflow:auto}
table{width:100%;text-align:right;font:14px/1.45 Consolas,"Courier New",monospace;border-collapse:collapse;white-space:nowrap}
th,td{padding:9px 10px;border-bottom:1px solid var(--rule)}
th:first-child{text-align:left;position:sticky;left:0;background:var(--panel);padding-left:16px}
thead th{color:var(--fog);font-size:12px}
tbody tr:nth-child(2) th,tbody tr:nth-child(3) th{color:var(--sun)}
strong,td b{color:var(--cream)}
.now b{color:var(--mint)}
small{font-size:12px}
i{font-style:normal;color:var(--fog)}
summary{padding:10px 16px;font-size:14px}
.ends{text-align:left;white-space:normal}
.ends span{white-space:nowrap}
footer{border-top:1px solid var(--rule);padding:14px 0}
@media print{*{color:#111!important;background:white!important}main{padding:0}table,small,thead th{font-size:10px}td,th{padding:5px}nav,summary{display:none}.scroll{overflow:visible}}
</style></head>
<body><main id="top"><header>
<div class="row"><b>Recoil Foundry 2</b><span>${perBuild} matched campaigns per build</span></div>
<h1>Campaign balance</h1>
${totals(sets)}
<p>Each row compares ${pair('before', 'now')}. The figure above each table measures how the clear rate changes from Normal to Hard. A negative number means fewer Hard wins.</p>
<p>Average legs count completed stages only. Regular, rival and final count runs lost there, including escapes during the finale. Retries count extra attempts. A timeout stops a run after 120 seconds on one attempt and counts separately from defeats.</p>
<nav>${[...links, '<a href="#notes">Test notes</a>'].join('')}</nav>
</header>
${sets.map(article).join('')}
<footer id="notes"><h3>Test notes</h3>
<p>Both builds use matching seeds, starting equipment and veteran careers. Bots choose upgrades by fixed rules. The builds and enemies can diverge during play. One co-op crew counts as one campaign. The pilot profiles vary how the bots handle rival exchanges. They use the same controls for ordinary stages and the finale. Repeated seeds measure different tactics on the same routes.</p>
<p>Easy permits unlimited boss retries in the game. The test stops after two retries per boss on Easy. Normal allows one retry per boss. Hard and Overtime allow none. Retries change the bot’s timing.</p>
<p>These scripted samples show what changed for these bots. Small differences can come from a single run. Human win rates and the feel of the controls need separate playtesting.</p>
<a href="#top">Back to top</a></footer></main></body></html>`
}
if (import.meta.main) {
  const args = process.argv.slice(2)
  assert.ok([3, 5].includes(args.length), 'Expected before.json after.json report.html [before2.json after2.json]')
  const [before, after, target, before2, after2] = args
  const sets = [compare(before, after)]
  if (before2) sets.push(compare(before2, after2))
  assert.equal(new Set(sets.map(s => s.pilot)).size, sets.length, 'Choose distinct pilot profiles')
  if (target === '-') process.stdout.write(render(sets))
  else writeFileSync(target, render(sets))
}
