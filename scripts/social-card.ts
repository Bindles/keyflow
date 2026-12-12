/**
 * Keyflow social card: render `docs/social-card.html` to a 1200×630 PNG.
 *
 * Open Graph wants a raster image with a stable size, and the card is text, so
 * it is drawn by the browser that already ships the screenshots: this serves
 * `docs/` locally, drives headless Chromium over CDP (no extra package) and
 * captures exactly 1200×630 at scale 1. No remote font, no remote image, no
 * generator service.
 *
 *   bun run card
 *
 * Output: docs/images/social-card.png. The release copies `docs/images/` to
 * `/images/`, so the deployed site serves it at /images/social-card.png.
 *
 * Not shipped; not in tsconfig's include set.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import {
  Cdp,
  closeTab,
  findBrowser,
  killBrowser,
  launchBrowser,
  openTab,
  removeDir,
  sleep,
} from './perf/browser.ts'

const width = 1200
const height = 630
const docs = resolve(process.cwd(), 'docs')
const source = join(docs, 'social-card.html')
const output = join(docs, 'images', 'social-card.png')

if (!existsSync(source)) {
  console.error(`card: ${source} is missing`)
  process.exit(1)
}

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request) {
    const pathname = decodeURIComponent(new URL(request.url).pathname)
    const target = resolve(docs, `.${pathname}`)
    if (target !== docs && !target.startsWith(docs + sep)) return new Response('not found', { status: 404 })
    if (!existsSync(target) || !statSync(target).isFile()) return new Response('not found', { status: 404 })
    const extension = target.slice(target.lastIndexOf('.'))
    return new Response(readFileSync(target), {
      headers: {
        'Content-Type': contentTypes[extension] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      },
    })
  },
})
const origin = `http://127.0.0.1:${server.port}`

const found = findBrowser()
const { pid, profileDir, port } = await launchBrowser(found.path)
const tab = await openTab(port)
const cdp = await Cdp.connect(tab.wsUrl)

async function waitFor(check: () => Promise<boolean>, label: string, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await check().catch(() => false)) return
    await sleep(50)
  }
  throw new Error(`timed out waiting for ${label}`)
}

try {
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  console.log(`card: ${found.channel} at ${width}x${height}`)
  await cdp.send('Page.navigate', { url: `${origin}/social-card.html` })
  await waitFor(
    async () =>
      await cdp.evaluate<boolean>(
        `(() => { const img = document.querySelector('.shot img');
          return !!img && img.complete && img.naturalWidth === 1440 })()`,
      ),
    'the typing screenshot',
  )
  await cdp.evaluate('document.fonts.ready.then(() => true)')
  await sleep(400)
  const image = await cdp.send<{ data: string }>('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  })
  writeFileSync(output, Buffer.from(image.data, 'base64'))
  const bytes = statSync(output).size
  console.log(`card: ${output} (${bytes.toLocaleString()} B)`)
} catch (error) {
  console.error(`card: FAIL ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  server.stop()
  await closeTab(port, tab.id)
  cdp.close()
  killBrowser(pid, profileDir)
  if (!(await removeDir(profileDir))) console.warn(`card: could not remove ${profileDir}`)
}
