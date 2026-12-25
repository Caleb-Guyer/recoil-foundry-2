import test from 'node:test'
import assert from 'node:assert/strict'
import { preparePresentation } from '../presentation.js'
import { analyzeTrace } from './watch-trace.mjs'

function surface(platform = 'Win32', agent = 'Chrome/159') {
  let created = 0
  const attached = new Set()
  const calls = []
  const ctx = {
    getContextAttributes: () => ({ desynchronized: true }),
    clearRect(...args) {
      assert.ok(attached.has(node))
      calls.push(args)
    },
  }
  const node = {
    style: {},
    setAttribute(name, value) {
      this[name] = value
    },
    addEventListener(name, fn) {
      this[name] = fn
    },
    getContext(type, options) {
      assert.equal(type, '2d')
      assert.deepEqual(options, { alpha: true, desynchronized: true })
      return ctx
    },
    remove() {
      attached.delete(this)
    },
  }
  const host = {
    navigator: { platform, userAgent: agent },
    document: {
      body: { appendChild: (child) => attached.add(child) },
      createElement(tag) {
        assert.equal(tag, 'canvas')
        created++
        return node
      },
    },
  }
  return { host, ctx, node, attached, calls, created: () => created }
}

test('a transparent surface is initialized once with no input or extra frame loop', () => {
  const { host, node, attached, calls } = surface()
  assert.equal(preparePresentation(host), node)
  assert.ok(attached.has(node))
  assert.equal(node.width, 2)
  assert.equal(node.height, 2)
  assert.equal(node['aria-hidden'], 'true')
  assert.match(node.style.cssText, /pointer-events:none/)
  assert.match(node.style.cssText, /position:fixed/)
  assert.match(node.style.cssText, /^all:initial/)
  assert.deepEqual(calls, [[0, 0, 2, 2]])
  node.contextrestored()
  assert.deepEqual(calls, [[0, 0, 2, 2], [0, 0, 2, 2]])
})

test('ordinary canvas alone works outside Windows Chromium', () => {
  for (const args of [['MacIntel'], ['Linux x86_64'], ['Win32', 'Firefox/148']]) {
    const { host, created } = surface(...args)
    assert.equal(preparePresentation(host), undefined)
    assert.equal(created(), 0)
  }
  assert.doesNotThrow(() => preparePresentation({}))
})

test('Windows user-agent hints and Chromium are supported', () => {
  const { host, node } = surface('', 'Chromium/156')
  host.navigator.userAgentData = { platform: 'Windows' }
  assert.equal(preparePresentation(host), node)
})

test('optional context is discarded if a platform refuses or loses it', () => {
  for (const fail of [
    ({ node }) => (node.getContext = () => null),
    ({ ctx }) => (ctx.getContextAttributes = undefined),
    ({ ctx }) => (ctx.getContextAttributes = () => ({ desynchronized: false })),
    ({ ctx }) => (ctx.clearRect = () => { throw new Error('invalid context') }),
  ]) {
    const view = surface()
    fail(view)
    assert.equal(preparePresentation(view.host), undefined)
    assert.equal(view.attached.size, 0)
  }
})

test('trace reports DirectComposition surface writes separately from the two swap chains', async () => {
  const marks = [
    'campaign-start',
    'Display::FrameDisplayed',
    'D3DImageBacking::PresentSwapChain',
    'DCompSurfaceImageBacking::EndDraw',
    'DCompSurfaceImageBacking::EndDraw',
    'Display::FrameDisplayed',
    'campaign-end',
  ].map((name, i) => ({ name, ts: 100000 + 4000 * i, dur: 120 }))
  const r = await analyzeTrace(marks, [], { startup: { play: 100, longTasks: [] } })
  assert.equal(r.campaign.surface.count, 2)
  assert.equal(r.campaign.canvas.count, 1)
  assert.equal(r.campaign.dxgi.count, 0)
  assert.equal(r.campaign.surface.maxCallMs, 0.12)
})
