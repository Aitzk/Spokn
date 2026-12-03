import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = resolve(import.meta.dirname)
const installer = resolve(root, '..', 'release', 'Spokn-Setup-1.0.0.exe')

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
      res.setHeader('Content-Disposition', 'attachment; filename="Spokn-Setup-1.0.0.exe"')
      res.setHeader('Content-Length', statSync(installer).size)
      createReadStream(installer).pipe(res)
    })
  }
}

export default {
  root,
  plugins: [react(), tailwindcss(), downloadPlugin],
  server: { port: 5190, strictPort: true, open: false },
  build: { outDir: resolve(root, 'dist'), emptyOutDir: true }
}
