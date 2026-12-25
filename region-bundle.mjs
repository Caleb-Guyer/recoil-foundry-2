import { join } from 'node:path'
import { existsSync } from 'node:fs'
// The portable edition must also work from file:// without external assets.
export async function workerDefine(build, root) {
  const entry = join(root, 'region-worker.js')
  if (!existsSync(entry)) return {}
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'browser',
    target: 'es2021',
    format: 'iife',
    minify: true,
    legalComments: 'none',
  })
  const defs = { __REGION_SOURCE__: JSON.stringify(result.outputFiles[0].text) }
  const worker = join(root, 'battle-worker.js')
  if (existsSync(worker)) {
    const bundle = await build({
      entryPoints: [worker],
      bundle: true,
      write: false,
      platform: 'browser',
      target: 'es2021',
      format: 'iife',
      minify: true,
      legalComments: 'none',
    })
    defs.__BATTLE_SOURCE__ = JSON.stringify(bundle.outputFiles[0].text)
  }
  return defs
}
