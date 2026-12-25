import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyzeTrace } from './watch-trace.mjs'

const mark = (name, ts, dur = 0, cat = 'test') => ({ name, ts, dur, cat })
const frame = (ms) => mark('Display::FrameDisplayed', ms * 1000)
const query = (ms) => mark('WinVSyncProvider::GetVSyncIntervalIfAvailable', ms * 1000, 100, 'gpu')
const report = {
  startup: {
    play: 100,
    longTasks: [
      [700, 43],
      [2050, 86],
    ],
  },
}
const base = [
  mark('campaign-start', 100000),
  frame(103),
  frame(120),
  frame(1670),
  frame(1687),
  mark('campaign-end', 1700000),
  mark('control-start', 2000000),
  frame(2004),
  frame(2020),
  mark('control-end', 2030000),
]
test('the compositor can stall while the page gets callbacks, with the control reported separately', async () => {
  const r = await analyzeTrace(base, [], report)
  assert.equal(r.fullCampaignTrace, true)
  assert.equal(r.campaign.compositor.maxIntervalMs, 1550)
  assert.equal(r.campaign.compositor.over100, 1)
  assert.equal(r.control.compositor.maxIntervalMs, 16)
  assert.equal(r.raw.gaps.length, 0)
  assert.deepEqual(r.campaign.displayGaps[0].longTasks, [[700, 43]])
})
test('distinguish a long present call from time between short display queries', async () => {
  const calls = [
    ...base,
    query(120),
    query(1670),
    mark('raw-gap', 1670000),
    mark('DXGISwapChainImageBacking::Present', 120000, 1549000, 'gpu'),
  ]
  const r = await analyzeTrace(
    calls.toReversed(),
    [{ name: 'gap', at: 1670, ms: 1550, beats: 31 }],
    report,
  )
  const g = r.raw.gaps[0]
  assert.equal(g.marker, true)
  assert.equal(g.inside.dxgi.maxCallMs, 1549)
  assert.equal(g.inside.compositor.count, 0)
  assert.equal(g.surrounding.query.maxCallMs, 0.1)
  assert.equal(g.surrounding.query.maxIntervalMs, 1550)
  assert.equal(g.longCalls[0].durationMs, 1549)
})
test('partial captures and missing process signals are never counted as a clean full trace', async () => {
  const cut = base.filter((e) => e.name !== 'campaign-end')
  assert.equal((await analyzeTrace(cut, [], report)).fullCampaignTrace, false)
  assert.equal((await analyzeTrace(base, [], report, true)).fullCampaignTrace, false)
  await assert.rejects(() => analyzeTrace([], [], report), /Missing compositor/)
})
test('track a long freeze that straddles the campaign end', async () => {
  const events = [
    mark('campaign-start', 100000),
    frame(103),
    frame(120),
    mark('campaign-end', 1700000),
    frame(1703),
  ]
  const r = await analyzeTrace(events, [], report)
  assert.equal(r.campaign.displayGaps[0].boundary, 'end')
  assert.equal(r.campaign.displayGaps[0].ms, 1580)
})

test('match one long presentation call to one gap and measure its CPU time', async () => {
  const nested = [
    mark('DCompPresenter::Present', 121000, 1547000, 'gpu'),
    { ...mark('DXGISwapChainImageBacking::Present', 120200, 1549000, 'gpu'), tdur: 1300 },
  ]
  const r = await analyzeTrace([...base, ...nested], [], report)
  assert.equal(r.campaign.displayGaps.length, 1)
  assert.deepEqual(r.campaign.displayGaps[0].blockedPresent, {
    call: 'DXGISwapChainImageBacking::Present',
    durationMs: 1549,
    threadCpuMs: 1.3,
    resumeAfterCallMs: 0.8,
  })
})
test('do not blame a short or unrelated GPU call for a long gap', async () => {
  const calls = [
    mark('DXGISwapChainImageBacking::Present', 122000, 110000, 'gpu'),
    mark('Scheduler::RunTask', 121000, 1548000, 'gpu'),
  ]
  const r = await analyzeTrace([...base, ...calls], [], report)
  assert.equal(r.campaign.displayGaps[0].blockedPresent, null)
})
