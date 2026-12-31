import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { feedbackURL } from '../beta.js'

const page = readFileSync(new URL('../docs/beta/pair.html', import.meta.url), 'utf8')
const script = page.match(/<script>([\s\S]+?)<\/script>/)[1]

// Run the actual ticket script in isolation. No navigation, network,
// browser storage, desktop input or real feedback submission.
function ticket(hash) {
  const fields = {}, handlers = {}, classes = new Set()
  for (const [, tag, id] of page.matchAll(/(<[^>]+?\bid="([^"]+)"[^>]*>)/g))
    fields[id] = {
      hidden: tag.includes(' hidden'), textContent: '',
      classList: { toggle(name, active) { if (active) classes.add(name); else classes.delete(name) } },
      addEventListener(type, fn) { handlers[id + '.' + type] = fn },
    }
  let draws = 0
  const location = { hash, search: '?seed=999&entry.1282609257=P2' }
  runInNewContext(script, {
    document: { getElementById: id => fields[id] },
    window: { addEventListener(type, fn) { handlers[type] = fn } },
    crypto: { getRandomValues(bytes) { return bytes.fill(++draws) } },
    location,
  }, { timeout: 1000 })
  return {
    fields, classes, draws: () => draws,
    next: () => handlers['next.click'](),
    visit(fragment) { location.hash = fragment; handlers.hashchange() },
  }
}

function checkLinks({ fields }, pair) {
  assert.equal(fields.code.textContent, pair)
  assert.equal(fields.pair.hidden, false)
  assert.equal(fields.pilots.hidden, false)
  for (const id of ['p1', 'p2']) {
    assert.equal(fields[id].href, feedbackURL +
      '?usp=pp_url&entry.111719331=Local+co-op&entry.1282609257=' +
      id.toUpperCase() + '&entry.386303098=' + pair)
  }
}

test('Both pilots get the same ride code, distinct seats and no other answers or ride data', () => {
  for (const pair of ['ABC234', 'Z9L8Q7', '222222']) {
    const t = ticket('#' + pair)
    checkLinks(t, pair)
    checkLinks(ticket('#' + pair), pair)
    assert.equal(t.draws(), 0)
    assert.ok(t.classes.has('paired') && t.fields.next.hidden && t.fields.invalid.hidden)
    assert.match(t.fields.plain.textContent, /without a code/i)
  }
})

test('Standalone and printed tickets retain the public QR and allow a new ride', () => {
  const t = ticket('')
  assert.ok(!t.classes.has('paired') && !t.fields.next.hidden && t.fields.invalid.hidden)
  checkLinks(t, 'BBBBBB')
  t.next()
  checkLinks(t, 'CCCCCC')
  assert.match(page, /<a class="qr" href="https:\/\/forms\.gle\/e1kuRxt36xFg5Hwd7"[^>]*>\s*<svg/)
  assert.match(page, /<noscript>.*pair code/)
  assert.match(page, /@media print/)
  assert.match(page, /<meta name="referrer" content="no-referrer">/)
  for (const [tag] of page.matchAll(/<a [^>]+>/g))
    assert.match(tag, /target="_blank" rel="noopener noreferrer"/)
})

test('Reject malformed fragments in full and never carry a previous seat or code to a new ticket', () => {
  const t = ticket('#ABC234')
  for (const value of ['ABC23', 'abc234', '0O1IL9', 'ABC2341', 'ABC234&seed=99', '%41BC234', 'ABC234%0A']) {
    t.visit('#' + value)
    assert.ok(!t.classes.has('paired') && !t.fields.next.hidden && !t.fields.invalid.hidden)
    const fresh = t.fields.code.textContent
    assert.match(fresh, /^[A-HJ-NP-Z2-9]{6}$/)
    assert.notEqual(fresh, 'ABC234')
    checkLinks(t, fresh)
  }
  t.visit('#YZ6789')
  checkLinks(t, 'YZ6789')
  assert.ok(t.classes.has('paired') && t.fields.next.hidden && t.fields.invalid.hidden)
})
