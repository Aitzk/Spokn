import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = resolve(import.meta.dirname)
const { version } = JSON.parse(readFileSync(resolve(root, '..', 'package.json'), 'utf8'))
const installerName = `Spokn-Setup-${version}.exe`
const installer = resolve(root, '..', 'release', installerName)

/** Serves the real Spokn installer at /download/Spokn-Setup.exe while running locally. */
const downloadPlugin = {
  name: 'spokn-download',
  configureServer(server) {
    server.middlewares.use('/download/Spokn-Setup.exe', (_req, res) => {
      if (!existsSync(installer)) {
        res.statusCode = 404
        res.end('Installer not built yet. Run "npm run dist" in the Spokn folder.')
        return
      }
      res.setHeader('Content-Type', 'application/octet-stream')
      res.setHeader('Content-Disposition', `attachment; filename="${installerName}"`)
      res.setHeader('Content-Length', statSync(installer).size)
      createReadStream(installer).pipe(res)
    })
  }
}

export default {
  root,
  plugins: [react(), tailwindcss(), downloadPlugin],
  define: { __SPOKN_VERSION__: JSON.stringify(version) },
  server: { port: 5190, strictPort: true, open: false },
  build: { outDir: resolve(root, 'dist'), emptyOutDir: true }
}
