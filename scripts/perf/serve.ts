/**
 * Keyflow K-05 static gzip server. Not shipped; imported by scripts/perf.ts.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

function staticFile(dist: string, pathname: string): string | null {
  const clean = decodeURIComponent(pathname)
  if (clean.includes('\0')) return null
  const relativePath = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '')
  const target = resolve(dist, relativePath)
  if (target !== resolve(dist, 'index.html') && !target.startsWith(dist + sep)) return null
  if (!existsSync(target) || !statSync(target).isFile()) return null
  return target
}

function contentType(path: string): string {
  if (path.endsWith('.html')) return 'text/html; charset=utf-8'
  if (path.endsWith('.js')) return 'text/javascript; charset=utf-8'
  if (path.endsWith('.css')) return 'text/css; charset=utf-8'
  if (path.endsWith('.svg')) return 'image/svg+xml'
  if (path.endsWith('.json')) return 'application/json'
  if (path.endsWith('.woff2')) return 'font/woff2'
  return 'application/octet-stream'
}

export function startServer(dist: string): { origin: string; stop: () => void } {
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const file = staticFile(dist, new URL(request.url).pathname)
      if (!file) return new Response('not found', { status: 404 })
      // Serve the compressed bytes the guard budgets describe; a real host
      // would gzip or brotli these assets too.
      const body = gzipSync(readFileSync(file), { level: 9 })
      return new Response(body, {
        headers: {
          'Content-Type': contentType(file),
          'Content-Encoding': 'gzip',
          'Cache-Control': 'no-store',
        },
      })
    },
  })
  return { origin: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) }
}
