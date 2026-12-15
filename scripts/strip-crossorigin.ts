import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Vite marks the module script and the stylesheet link with `crossorigin`.
// The build is same-origin, and the app uses no cookies, so the attribute
// changes nothing here; it only costs bytes in the HTML shell. The guard
// measures `dist/index.html` after this step.
const file = join(process.cwd(), 'dist', 'index.html')
const html = readFileSync(file, 'utf8')
const trimmed = html.replaceAll(' crossorigin', '')
if (trimmed === html) {
  console.log('strip-crossorigin: no crossorigin attributes found')
} else {
  writeFileSync(file, trimmed)
  console.log(`strip-crossorigin: removed ${(html.length - trimmed.length) / 12} attribute(s)`)
}
