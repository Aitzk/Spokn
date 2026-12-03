import { spawn } from 'node:child_process'
import electronPath from 'electron'
import { build, createServer } from 'vite'
import { mainConfig, preloadConfigs, rendererConfig, root } from './config.mjs'

/**
 * Development runner: starts the Vite dev server for the renderer (with HMR),
 * bundles the main and preload scripts once, then launches Electron.
 * Restart this script after changing files in src/main or src/preload.
 */

const server = await createServer({ ...rendererConfig, mode: 'development' })
await server.listen()
const url = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? 'http://localhost:5183'

await build(mainConfig('development'))
for (const config of preloadConfigs('development')) await build(config)

console.log(`\n  Spokn renderer: ${url}\n  Launching Electron...\n`)

const child = spawn(electronPath, ['.'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SPOKN_DEV_SERVER_URL: url }
})

child.on('close', async (code) => {
  await server.close()
  process.exit(code ?? 0)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill())
}
