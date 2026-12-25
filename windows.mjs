// The HTML and the tape are exactly the portable builds. Only this dedicated
// Chrome process should use the alternate compositor on Windows.
import { writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const presentation = '--disable-gpu-compositing'
export const files = [
  ['Play Recoil Foundry 2.cmd', 'Recoil Foundry 2.html'],
  ['Test Co-op.cmd', 'Recoil Foundry 2 - Co-op Test.html'],
]

export function launcher(file) {
  if (!files.some(([, html]) => html === file)) throw new Error('Unknown game filename')
  // Keep file names out of the command text. Support spaces, &, !, %, #,
  // apostrophes and Unicode. Never resolve Chrome from the download folder.
  const ps = [
    "$ErrorActionPreference='Stop'",
    'try {',
    "if (![IO.File]::Exists($env:RF2_FILE)) {throw 'Extract the whole ZIP first. Keep this launcher next to its HTML file.'}",
    "if (!$env:LOCALAPPDATA) {throw 'Cannot find the local game data folder.'}",
    '$chrome=$null',
    'foreach ($root in @($env:ProgramW6432,$env:ProgramFiles,${env:ProgramFiles(x86)},$env:LOCALAPPDATA)) {if ($root) {$p=[IO.Path]::Combine($root,\'Google\\Chrome\\Application\\chrome.exe\'); if ([IO.File]::Exists($p)) {$chrome=$p;break}}}',
    "if (!$chrome) {throw 'Google Chrome was not found. You can still open the HTML directly in your browser.'}",
    "$profilePath=[IO.Path]::Combine($env:LOCALAPPDATA,'Recoil Foundry 2\\Chrome')",
    "if (![IO.Path]::IsPathRooted($profilePath)) {throw 'Invalid game data folder.'}",
    '$url=([uri]$env:RF2_FILE).AbsoluteUri',
    "$launchArgs=@('--no-first-run','--no-default-browser-check','" + presentation + "',('--user-data-dir='+$profilePath),('--app='+$url))",
    '& $chrome @launchArgs',
  ].join('; ').replace('try {;', 'try {') + ' } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }'
  return [
    '@echo off',
    'setlocal DisableDelayedExpansion',
    'set "RF2_FILE=%~dp0' + file + '"',
    '"%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoLogo -NoProfile -NonInteractive -Command "' + ps + '"',
    'if errorlevel 1 (pause & exit /b 1)',
    'endlocal',
    '',
  ].join('\r\n')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] || '.')
  for (const [, file] of files)
    if (!existsSync(join(dir, file))) throw Error('Missing ' + file)
  for (const [name, file] of files)
    writeFileSync(join(dir, name), launcher(file), 'ascii')
}
