import { test } from 'node:test'
import assert from 'node:assert/strict'
import { launcher, presentation, files } from '../windows.mjs'

for (const [name, target] of files) {
  test(name + ' uses the bundled file and a dedicated, persistent Chrome profile', () => {
    const cmd = launcher(target)
    assert.ok(cmd.includes('set "RF2_FILE=%~dp0' + target + '"'))
    assert.ok(cmd.includes('setlocal DisableDelayedExpansion'))
    assert.ok(cmd.includes('([uri]$env:RF2_FILE).AbsoluteUri'))
    assert.ok(cmd.includes("'--app='+$url"))
    assert.ok(cmd.includes("'--user-data-dir='+$profilePath"))
    assert.ok(cmd.includes("'Recoil Foundry 2\\Chrome'"))
    assert.ok(cmd.includes("'--disable-gpu-compositing'"))
    assert.ok(cmd.includes(presentation))
    assert.ok(cmd.includes('[IO.File]::Exists($env:RF2_FILE)'))
    assert.doesNotMatch(cmd, /--disable-gpu['"]|--fake-vsync|incognito|no-sandbox|executionpolicy|--disable-web-security|--disable-direct-composition|--remote-debugging/i)
    assert.doesNotMatch(cmd, /[^\x00-\x7F]|(?<!\r)\n/)
  })
}
test('launchers only accept the two known build names', () => {
  assert.throws(() => launcher('unsafe.cmd'), /Unknown game filename/)
})
