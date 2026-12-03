import { build } from 'vite'
import { mainConfig, preloadConfigs, rendererConfig } from './config.mjs'

const started = Date.now()
await build(mainConfig('production'))
for (const config of preloadConfigs('production')) await build(config)
await build(rendererConfig)
console.log(`\nSpokn built in ${((Date.now() - started) / 1000).toFixed(1)}s -> out/`)
console.log('Run "npm start" to launch the production build.')
