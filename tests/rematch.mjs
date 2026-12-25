// Repeat the kit with different tactics. Then feed the winning stream of
// buttons to all the attempts without letting the controller intervene.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { practiceFight } from '../practice.js'
import { step } from '../sim.js'
import { bosses } from '../catalog.js'
export function rematch(play, n, path) {
  assert.ok(Number.isSafeInteger(n) && n > 0)
  function trial(job, attempt, recordInputs, replayInputs) {
    const g = practiceFight(job, true, 3)
    g.attempt = attempt
    const e = g.foes.find((f) => f.kind === job)
    const signature = [[], []],
      counters = [[], []],
      heart = []
    const events = []
    let pass, diamonds, marks, target
    function observe() {
      if (!g.finale || g.finale.phase === 3) return
      const s = g.finale.phase - 1
      const w = e.duel?.wave,
        p = e.prism,
        b = e.backfire,
        h = e.heart
      function record(type, label, extra) {
        events.push({
          type,
          phase: s + 1,
          label,
          frame: Math.round(g.clock * 60),
          cue: e.read?.cue,
          ...extra,
        })
      }
      if (w && w.pass >= 0 && w.struck !== pass) {
        pass = w.struck
        const label = w.low ? 'L' : 'H'
        signature[s].push(label)
        record('plow', label, { wait: Math.round((w.start - w.cue) * 60), edge: w.edge })
      }
      if (p && p.gems !== diamonds && p.gems?.length) {
        diamonds = p.gems
        const label = p.gems.map((m) => (m.y >= 180 ? 'D' : m.y >= 120 ? 'J' : 'R')).join('')
        signature[s].push(label)
        record('diamonds', label, { wait: p.strike, positions: p.gems.map((m) => Math.round(m.x)) })
      }
      if (b && b.marks !== marks) {
        marks = b.marks
        const label = b.sealed ? (b.eye ? 'E' : 'X') : b.highLow ? 'V' : 'H'
        counters[s].push(label)
        record('lamp', label, {
          wait: b.lead,
          positions: b.marks.map((m) => [Math.round(m.x), Math.round(m.y)]),
        })
      }
      if (h && h.targets !== target && h.targets?.length) {
        target = h.targets
        const label =
          (h.twin ? 'T' : h.vent < 0 ? 'N' : h.vent) + (h.flare ? (h.ceiling ? 'C' : 'F') : '')
        heart.push(label)
        record('coil', label, { wait: h.lead })
      }
    }
    let frame = 0
    const r = play(
      {
        bosses,
        step(g, input) {
          if (recordInputs) recordInputs.push(input)
          step(g, replayInputs ? replayInputs[frame] || [] : input)
          frame++
          observe()
        },
      },
      g,
    )
    assert.equal(r.parts, 38)
    if (!replayInputs) assert.notEqual(r.outcome, 'play')
    return {
      job,
      seed: g.seed,
      attempt,
      frames: frame,
      tapeEnds: replayInputs != null && frame > replayInputs.length,
      signature: signature.map((v) => v.join('-')).join(' / '),
      backfire: counters.map((v) => v.join('')).join(' / '),
      heart: heart.join('-'),
      outcome: r.fatal || r.outcome,
      combat: r.beforeWreck.time,
      remaining: r.beforeWreck.hp,
      events,
    }
  }
  const log = []
  for (const job of ['boss', 'ghost']) {
    const tape = []
    let winner
    const rows = Array.from({ length: n }, (_, i) => {
      if (winner == null) tape.length = 0
      const row = trial(job, i, winner == null ? tape : null)
      if (winner == null && row.outcome === 'win') winner = i
      return row
    })
    const inputs = []
    assert.deepEqual(rows[winner ?? 0], trial(job, winner ?? 0, inputs))
    if (winner != null) assert.deepEqual(tape, inputs)
    log.push(...rows)
    console.table(rows.map(({ events, ...r }) => r))
    const distinct = (fn) => new Set(rows.map(fn)).size
    const sameLength = rows.map((r) => r.events.filter((e) => e.type === 'lamp').length)
    const common = Math.min(...sameLength)
    console.log(job, {
      trials: n,
      reproduced: true,
      signatures: distinct((r) => r.signature),
      lampSequences: distinct((r) => r.backfire),
      commonLamps: common,
      openingLampSequences: distinct((r) => r.backfire.replace(' / ', '').slice(0, common)),
      signatureAndOpeningLamps: distinct(
        (r) => r.signature + ' ' + r.backfire.replace(' / ', '').slice(0, common),
      ),
      combatDeaths: rows.filter(
        (r) => r.outcome !== 'win' && r.outcome !== 'escape' && r.outcome !== 'delay',
      ).length,
      wins: rows.filter((r) => r.outcome === 'win').length,
    })
    if (winner != null) {
      // Reuse an identical successful input stream for the whole fight.
      // Beyond the end of that tape the controls go neutral. Report these
      // runs separately to keep early deaths and running out of input distinct.
      const locked = rows.map((r) => trial(job, r.attempt, null, tape))
      assert.deepEqual(locked[winner], rows[winner])
      const others = locked.filter((r) => r.attempt !== winner)
      console.log(job, 'fixed inputs', {
        winner,
        frames: tape.length,
        replays: others.length,
        combatDeathsBeforeTapeEnd: others.filter(
          (r) => !r.tapeEnds && ['p1', 'p2', 'p3', 'heart'].includes(r.outcome),
        ).length,
        escapeDeathsBeforeTapeEnd: others.filter((r) => !r.tapeEnds && r.outcome === 'escape')
          .length,
        winsBeforeTapeEnd: others.filter((r) => !r.tapeEnds && r.outcome === 'win').length,
        tapeEnds: others.filter((r) => r.tapeEnds).length,
      })
      log.push(...locked.map((r) => ({ ...r, tape: winner })))
    }
  }

  if (path) writeFileSync(path, JSON.stringify(log, null, 2))
}
