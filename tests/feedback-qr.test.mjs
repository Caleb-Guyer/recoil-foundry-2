import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { qrRows } from '../feedback-qr.js'

const link = 'https://caleb-guyer.github.io/recoil-foundry-2/beta/pair.html#'

// Independently generated with qrcode-terminal, version 4-L, in byte
// mode. Each digest covers every module, including format and correction
// bits, as a row-major byte per square. No decoder or network needed.
test('Feedback QR matches the reference matrices for both pilot links and a shared scan', () => {
  for (const [text, expected] of [
    [link + 'ABC234', 'f463e844cac81a7c6aa0276fa577598fc6f56f2e0ec8f3f81b3101dea334ce86'],
    [link + 'ABC2341', '83d1f9c82057543b73f2bec669bfec0817558bb0f0d762cb556b8631e61eaf2d'],
    [link + 'ABC2342', '223c9e1c425e32be9f4d275ba8ca159c392b0ee4c3cb7de88cb128c9dd455d63'],
    [link + '547637', '3b68af178f674a978f40b912c4074b801ab543aa74db00c919a69f61f87938db'],
    ['A'.repeat(78), '0d60b7bc1f77ef044d99d710a93ffa1991990061c8ebaaa6fafc65e20ac38836'],
  ]) {
    const rows = qrRows(text)
    assert.equal(rows.length, 33)
    for (const row of rows) {
      assert.equal(row.length, 33)
      assert.ok(row.every(bit => typeof bit === 'boolean'))
    }
    assert.equal(createHash('sha256').update(Buffer.from(rows.flat())).digest('hex'), expected, text)
  }
})

test('Feedback QR rejects unsupported bytes or overflow instead of silently changing a link', () => {
  assert.throws(() => qrRows('A'.repeat(79)), RangeError)
  assert.throws(() => qrRows(link + 'ÅBC234'), RangeError)
})
