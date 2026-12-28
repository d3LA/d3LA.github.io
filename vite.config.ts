import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Python for the "Try the kit" page. The site serves its own copy, so a visitor
// never contacts another server and the version is the one in package-lock.json.
const manifest = createRequire(import.meta.url).resolve('pyodide/package.json')
const { version } = JSON.parse(readFileSync(manifest, 'utf8')) as { version: string }
const PYODIDE = {
  base: `/pyodide/${version}/`,
  // The files that Pyodide reads with fetch(). Their size drives the progress bar.
  bytes: ['pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].reduce(
    (sum, name) => sum + statSync(join(dirname(manifest), name)).size,
    0,
  ),
}
const FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']
const TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.zip': 'application/zip',
}

function servePyodide(): Plugin {
  const read = (name: string) => readFileSync(join(dirname(manifest), name))
  return {
    name: 'serve-pyodide',
    generateBundle() {
      for (const name of FILES) {
        this.emitFile({ type: 'asset', fileName: `${PYODIDE.base.slice(1)}${name}`, source: read(name) })
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const { pathname } = new URL(request.url ?? '/', 'http://localhost')
        const name = FILES.find((file) => pathname === PYODIDE.base + file)
        if (!name) return next()
        response.setHeader('content-type', TYPES[extname(name)])
        response.end(read(name))
      })
    },
  }
}

// User site: https://d3la.github.io/ assets are served from the domain root.
export default defineConfig({
  plugins: [react(), servePyodide()],
  base: '/',
  define: { __PYODIDE__: JSON.stringify(PYODIDE) },
  worker: { format: 'es' },
})
