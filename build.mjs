import { workerDefine } from './region-bundle.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const esbuild = createRequire(import.meta.url)('esbuild')
const path = (n) => fileURLToPath(new URL(n, import.meta.url))
const result = await esbuild.build({
  define: await workerDefine(esbuild.build, path('./')),
  entryPoints: [path('./main.js')],
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2021',
  minify: true,
  bundle: true,
  legalComments: 'none',
})
const shell = readFileSync(path('index.html'), 'utf8')
const output = shell.replace(
  '<script type="module" src="main.js"></script>',
  () => '<script>' + result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script>',
)
writeFileSync(process.argv[2] || path('./Recoil Foundry 2.html'), output)
