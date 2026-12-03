import { builtinModules } from 'node:module'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export const root = resolve(import.meta.dirname, '..')
const external = ['electron', 'uiohook-napi', ...builtinModules, ...builtinModules.map((m) => `node:${m}`)]

/** Content Security Policy injected into the production HTML only (dev needs Vite's inline scripts). */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "font-src 'self' data:; img-src 'self' data:; media-src 'self' blob: mediastream:; connect-src 'self'"

const cspPlugin = {
  name: 'spokn-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`)
}

/** Renderer: two HTML entry points (main window and overlay). */
export const rendererConfig = {
  configFile: false,
  root: resolve(root, 'src/renderer'),
  base: './',
  plugins: [react(), tailwindcss(), cspPlugin],
  server: { port: 5183, strictPort: true },
  build: {
    outDir: resolve(root, 'out/renderer'),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        index: resolve(root, 'src/renderer/index.html'),
        overlay: resolve(root, 'src/renderer/overlay.html')
      }
    }
  }
}

/** Main process and preload scripts: bundled to CommonJS for Node/Electron. */
function nodeConfig(name, entries, outDir, mode) {
  return {
    configFile: false,
    root,
    mode,
    logLevel: 'warn',
    build: {
      ssr: true,
      outDir: resolve(root, outDir),
      emptyOutDir: true,
      minify: false,
      sourcemap: mode === 'development' ? 'inline' : false,
      target: 'node22',
      rolldownOptions: {
        input: entries,
        external,
        output: { format: 'cjs', entryFileNames: '[name].js' }
      }
    },
    ssr: { noExternal: true }
  }
}

export const mainConfig = (mode) =>
  nodeConfig('main', { index: resolve(root, 'src/main/index.ts') }, 'out/main', mode)

/**
 * Sandboxed preloads cannot require other local files, so each preload is
 * bundled on its own into a single self-contained file.
 */
export const preloadConfigs = (mode) =>
  ['index', 'overlay'].map((name, i) => {
    const config = nodeConfig(`preload-${name}`,{ [name]: resolve(root, `src/preload/${name}.ts`) }, 'out/preload', mode)
    config.build.emptyOutDir = i === 0
    return config
  })
