import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyTicket, dailyRide, dailyBest, finishDaily, copyDaily, dailyResult } from '../daily.js'
import { act, model, tick, choices, canRetryBoss } from '../session.js'
import { guns, rules, fresh } from '../catalog.js'
import { canLoop, complete } from '../run.js'
import { dailyScreen } from '../difficulty-screen.js'

const runKey = 'rf2.express.1.run'
const day = n => dailyTicket(new Date(Date.UTC(2027, 0, n)))
function setup(t) {
  const before = globalThis.localStorage
  const files = new Map()
  globalThis.localStorage = {
    getItem: k => files.get(k) ?? null,
    setItem: (k, v) => files.set(k, v),
  }
  t.after(() => { globalThis.localStorage = before })
  return files
}
const pick = (a, row) => {
  a.age = 1
  const i = choices(a).indexOf(row)
  assert.ok(i >= 0, row + ' missing on ' + a.screen)
  act(a, 'Enter', i)
}
function parkRide() {
  const a = model()
  pick(a, 'Ride solo')
  act(a, 'Enter')
  assert.equal(a.screen, 'play')
  act(a, 'Escape')
  pick(a, 'Save + quit')
  assert.equal(a.screen, 'title')
  return a
}

test('Daily tickets roll at midnight UTC, preview the actual gear and use all eight weapons', () => {
  assert.deepEqual(dailyTicket(new Date('2026-12-31T18:00:00-06:00')), day(1))
  assert.notEqual(day(0).seed, day(1).seed)
  const tickets = Array.from({ length: 32 }, (_, i) => day(i))
  assert.equal(new Set(tickets.map(c => c.seed)).size, tickets.length)
  assert.equal(new Set(tickets.slice(0, 8).map(c => c.guns[0])).size, Object.keys(guns).length)
  const cycle = Array.from({ length: 8 }, (_, i) => dailyTicket(new Date((20816 + i) * 86400000)))
  assert.equal(new Set(cycle.map(c => c.guns[1])).size, Object.keys(guns).length)
  assert.equal(new Set(tickets.map(c => c.rule)).size, rules.length)
  for (const card of tickets) {
    assert.notEqual(card.guns[0], card.guns[1])
    const solo = dailyRide(card, false)
    const pair = dailyRide(card, true)
    assert.equal(solo.players[0].gun, pair.players[0].gun)
    assert.equal(solo.scene, card.scene)
    assert.equal(pair.scene, card.scene)
    assert.equal(pair.rule, card.rule)
    assert.deepEqual(pair.players.map(p => p.gun), card.guns)
    assert.deepEqual(pair.players.map(p => p.core), card.cores)
    if (card.rule === 3) assert.deepEqual(pair.players.map(p => p.second), card.seconds)
    assert.ok(pair.m[card.starter])
    assert.equal(pair.totalLegs, 10)
    assert.equal(pair.difficulty, 0)
    assert.deepEqual(solo, dailyRide(card, false))
  }
})

test('Corrupt optional statistics leave a parked ride playable', t => {
  const files = setup(t)
  parkRide()
  const g = JSON.parse(files.get(runKey))
  g.rideStats = { window: null, pairs: {}, burst: 0 }
  files.set(runKey, JSON.stringify(g))
  const a = model()
  pick(a, 'Continue')
  assert.equal(a.g.seed, g.seed)
  assert.equal(a.g.rideStats, undefined)
  tick(a, [{ fire: true }])
})

test('Daily mode cannot overwrite Continue by pinning, pausing at a stop or ending early', t => {
  const files = setup(t)
  const a = parkRide()
  const parked = files.get(runKey)
  assert.ok(JSON.parse(parked).players.length)
  a.prof.xp = 900
  const profile = structuredClone(a.prof)
  act(a, 'KeyQ')
  act(a, 'ArrowRight')
  act(a, 'Enter')
  assert.equal(a.g.players.length, 2)
  assert.notEqual(a.g.profile, a.prof)
  act(a, 'Escape')
  assert.ok(!choices(a).includes('Save + quit'))
  act(a, 'KeyB')
  assert.equal(a.screen, 'book')
  act(a, 'Enter')
  assert.equal(a.g.pin, null)
  act(a, 'Escape')
  pick(a, 'Resume')
  complete(a.g)
  tick(a)
  assert.ok(['draft', 'play', 'signal', 'prize', 'splice', 'evolve'].includes(a.screen))
  act(a, 'KeyP')
  pick(a, 'End daily')
  act(a, 'Escape')
  assert.equal(choices(a)[a.cursor], 'End daily')
  act(a, 'Enter')
  pick(a, 'End ride')
  assert.equal(a.screen, 'title')
  assert.deepEqual(a.prof, profile)
  assert.equal(files.get(runKey), parked)
  pick(a, 'Continue')
  assert.equal(a.g.seed, JSON.parse(parked).seed)
  assert.equal(a.g.daily, undefined)
  assert.equal(a.g.profile, a.prof)
})

test('Daily defeat, instant retry, victory and returning from details keep ordinary saves intact', t => {
  const files = setup(t)
  const a = parkRide()
  const parked = files.get(runKey)
  const career = structuredClone(a.prof)
  act(a, 'KeyQ')
  a.dailyCard = day(3)
  pick(a, 'Local co-op')
  const first = structuredClone(a.g)
  a.g.score = 1550
  a.g.players.forEach(p => { p.hp = 0 })
  tick(a)
  assert.equal(a.screen, 'over')
  assert.equal(canRetryBoss(a), false)
  assert.equal(dailyBest(model().prof, day(3), true).score, 1550)
  a.age = 1
  act(a, 'KeyB')
  assert.equal(a.ridePage, 1)
  pick(a, 'Retry daily')
  assert.equal(a.ridePage, 0)
  assert.deepEqual(a.g, first)
  Object.assign(a.g, { level: 10, mode: 'win', job: 'boss', score: 40100 })
  tick(a)
  assert.equal(canLoop(a.g), false)
  assert.equal(dailyBest(model().prof, day(3), true).score, 40100)
  pick(a, 'Daily menu')
  assert.equal(a.cursor, 1)
  act(a, 'Escape')
  assert.equal(a.screen, 'title')
  assert.equal(files.get(runKey), parked)
  const { dailyBest: board, ...rest } = model().prof
  assert.equal(board.duo.win, true)
  assert.deepEqual(rest, career)
})

test('Personal records separate seat count and rank by completion, leg, points, then time', () => {
  const p = fresh()
  const g = dailyRide(day(2), false)
  const mark = (win, leg, score, seconds) => {
    Object.assign(g, { mode: win ? 'win' : 'dead', level: leg, score, time: seconds })
    finishDaily(p, g)
    return g.dailyRecord
  }
  assert.equal(mark(false, 7, 5200, 49), true)
  assert.equal(mark(false, 6, 8100, 44), false)
  assert.equal(mark(false, 7, 5200, 48), true)
  assert.equal(mark(false, 7, 5300, 52), true)
  assert.equal(mark(false, 10, 7100, 80), true)
  assert.equal(mark(true, 10, 7000, 90), true)
  assert.equal(mark(false, 10, 9999, 60), false)
  finishDaily(p, { ...dailyRide(day(2), true), mode: 'dead' })
  assert.equal(dailyBest(p, day(2), true).leg, 1)
  assert.equal(dailyBest(p, day(2), false).score, 7000)
  assert.equal(dailyBest(p, day(3), false), undefined)
  p.dailyBest.solo.score = 'bad'
  assert.equal(dailyBest(p, day(2), false), undefined)
  assert.equal(mark(false, 3, 1750, 23), true)
})

test('Copy result shares just the daily summary and reports clipboard errors honestly', async () => {
  const g = dailyRide(day(2), true)
  Object.assign(g, { mode: 'win', level: 10, score: 23050, time: 125.28 })
  g.profile.privateTest = 'hidden'
  let copied
  await copyDaily(g, { writeText: v => { copied = v } })
  assert.equal(g.copyStatus, 'Copied')
  assert.equal(copied, dailyResult(g))
  assert.match(copied, /2027-01-02 UTC.*Co-op.*Cleared.*23050 pts.*2:05/)
  assert.ok(!copied.includes('hidden'))
  await copyDaily(g, undefined)
  assert.equal(g.copyStatus, 'Clipboard unavailable')
})

test('Daily screen has separate, usable back, seat and start buttons', t => {
  setup(t)
  const old = globalThis.OffscreenCanvas
  class Canvas {
    getContext() { return this }
    createLinearGradient() { return { addColorStop() {} } }
    save() {} restore() {} translate() {} scale() {} rotate() {}
    beginPath() {} rect() {} clip() {} clearRect() {} fillRect() {} drawImage() {}
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) } }
    putImageData() {}
  }
  globalThis.OffscreenCanvas = Canvas
  t.after(() => { globalThis.OffscreenCanvas = old })
  const a = model()
  act(a, 'KeyQ')
  a.dailyCard = day(3)
  dailyScreen(new Canvas(), a)
  const hit = a.bounds.find(b => b.i === 1)
  assert.ok(a.bounds.some(b => b.key === 'Escape'))
  assert.ok(a.bounds.some(b => b.key === 'Enter'))
  for (const b of a.bounds) {
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 512 && b.y + b.h <= 288)
    for (const q of a.bounds) if (q !== b)
      assert.ok(q.x + q.w <= b.x || b.x + b.w <= q.x || q.y + q.h <= b.y || b.y + b.h <= q.y)
  }
  act(a, hit.key, hit.i)
  assert.equal(a.screen, 'play')
  assert.equal(a.g.players.length, 2)
})
