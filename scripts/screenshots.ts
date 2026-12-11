/**
 * Keyflow documentation screenshots.
 *
 * Serves the production `dist` (gzip 9), seeds a local demo store so the course
 * home and Progress view have history, then drives headless Chromium over CDP
 * (no extra package) and writes six PNGs to `docs/images/`:
 *
 *   course-home, lesson-intro, typing-guide, result, progress, rhythm-run
 *
 * The seeded store is demo data, not a real user's record. Nothing here touches
 * a real profile: the browser runs in a temporary profile that is removed.
 *
 *   bun run build && bun run screenshots
 *
 * Not shipped; not in tsconfig's include set.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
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

const viewport = { width: 1440, height: 900 }
const imagesDir = resolve(process.cwd(), 'docs/images')

// ---------------------------------------------------------------------------
// Demo store: a reader seven days into the Foundations track, with every run
// and key total a real session would have written.
// ---------------------------------------------------------------------------

function dayKey(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() - offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`
}

function timeline(from: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) =>
    Math.round(from + index * 0.45 + Math.sin(index / 2.2) * 2.4),
  )
}

function demoStore() {
  const now = Date.now()
  const day = 86_400_000
  const tests = [
    { offset: 12, lang: 'javascript', snippet: 'const total = items.reduce((sum, item) => sum + item.price, 0);', wpm: 41, accuracy: 96, seconds: 31, chars: 282 },
    { offset: 11, lang: 'python', snippet: 'def total(items):\n    return sum(item.price for item in items)', wpm: 43, accuracy: 97, seconds: 29, chars: 268 },
    { offset: 9, lang: 'drill', snippet: 'asdf jkl; fdsa ;lkj as df gh jk l;', wpm: 45, accuracy: 98, seconds: 26, chars: 254 },
    { offset: 8, lang: 'typescript', snippet: 'export function greet(name: string): string { return `Hello, ${name}` }', wpm: 48, accuracy: 97, seconds: 28, chars: 276 },
    { offset: 6, lang: 'sql', snippet: 'select user_id, count(*) as runs from results group by user_id order by runs desc;', wpm: 46, accuracy: 95, seconds: 32, chars: 290 },
    { offset: 5, lang: 'rust', snippet: 'fn main() { let mut total = 0; for item in &items { total += item.price; } }', wpm: 49, accuracy: 97, seconds: 30, chars: 284 },
    { offset: 4, lang: 'go', snippet: 'func main() { http.HandleFunc("/", handler); log.Fatal(http.ListenAndServe(":8000", nil)) }', wpm: 51, accuracy: 98, seconds: 27, chars: 262 },
    { offset: 3, lang: 'typescript', snippet: 'const byKey = Object.groupBy(rows, (row) => row.key); return byKey;', wpm: 53, accuracy: 98, seconds: 25, chars: 246 },
    { offset: 2, lang: 'python', snippet: 'with open(path) as handle:\n    for line in handle:\n        print(line.strip())', wpm: 52, accuracy: 99, seconds: 24, chars: 240 },
    { offset: 1, lang: 'javascript', snippet: 'if (!ready) return; window.requestAnimationFrame(loop);', wpm: 56, accuracy: 99, seconds: 22, chars: 228 },
  ]
  const lessons = [
    { id: 'home-base', offset: 7, wpm: 38, accuracy: 100 },
    { id: 'home-row', offset: 7, wpm: 36, accuracy: 99 },
    { id: 'home-words', offset: 6, wpm: 34, accuracy: 99 },
    { id: 'common-words', offset: 5, wpm: 39, accuracy: 98 },
    { id: 'email', offset: 4, wpm: 41, accuracy: 99 },
    { id: 'chat', offset: 2, wpm: 40, accuracy: 98 },
    { id: 'money', offset: 1, wpm: 37, accuracy: 98 },
  ]

  const results = [
    ...tests.map((entry, index) => ({
      id: `demo-test-${index + 1}`,
      at: now - entry.offset * day + 3_600_000,
      lang: entry.lang,
      snippet: entry.snippet,
      wpm: entry.wpm,
      raw: entry.wpm + Math.round(entry.accuracy < 97 ? 6 : 3),
      accuracy: entry.accuracy,
      consistency: 78 + (index % 5) * 3,
      seconds: entry.seconds,
      chars: entry.chars,
      errors: Math.max(0, Math.round(((100 - entry.accuracy) / 100) * entry.chars)),
      timeline: timeline(entry.wpm - 6, 28),
      focusStats: [
        { key: 'q', hits: 44, misses: 7 },
        { key: 'z', hits: 31, misses: 4 },
        { key: 'p', hits: 96, misses: 3 },
      ],
    })),
    ...lessons.map((entry, index) => ({
      id: `demo-lesson-${index + 1}`,
      at: now - entry.offset * day + 1_800_000,
      lang: 'lesson',
      snippet: 'the whole home row',
      wpm: entry.wpm,
      raw: entry.wpm + 4,
      accuracy: entry.accuracy,
      consistency: 84,
      seconds: 34,
      chars: 186,
      errors: entry.accuracy === 100 ? 0 : 2,
      timeline: timeline(entry.wpm - 5, 24),
    })),
  ]

  const keys: Record<string, { hits: number; misses: number; ms: number }> = {}
  const rows = [
    ['a', 168, 2], ['s', 151, 1], ['d', 143, 0], ['f', 158, 1], ['g', 74, 2], ['h', 81, 1],
    ['j', 149, 1], ['k', 136, 0], ['l', 122, 2], [';', 58, 1], ['e', 132, 2], ['r', 96, 1],
    ['t', 104, 2], ['u', 88, 1], ['i', 93, 1], ['o', 101, 2], ['p', 87, 3], ['q', 44, 7],
    ['w', 69, 2], ['z', 31, 4], ['x', 27, 1], ['c', 38, 1], ['v', 36, 0], ['b', 34, 1],
    ['n', 71, 1], ['m', 52, 2], [' ', 402, 1],
  ] as const
  for (const [key, hits, misses] of rows) {
    keys[key] = { hits, misses, ms: hits * 118 + misses * 240 }
  }

  return {
    version: 2,
    data: {
      results,
      keys,
      lessons: Object.fromEntries(
        lessons.map((entry) => [
          entry.id,
          {
            stars: 3,
            bestWpm: entry.wpm,
            bestAccuracy: entry.accuracy,
            attempts: 1,
            lastAt: now - entry.offset * day,
          },
        ]),
      ),
      profile: {
        experience: 'some',
        fingers: 'some',
        dailyGoal: 20,
        guide: true,
        baseline: { wpm: 38, accuracy: 97, at: now - 7 * day },
      },
      activity: [0, 1, 2, 3, 4, 5, 6].map((offset) => ({
        day: dayKey(offset),
        xp: [70, 95, 60, 120, 80, 110, 85][offset],
        minutes: [9.5, 14, 8, 21, 12.5, 18, 14][offset],
      })),
      arcade: {
        'rhythm:dance-dance': { score: 18_420, accuracy: 94.2, maxCombo: 86, plays: 7, at: now - day },
        'words:rush': { score: 2_140, accuracy: 96.1, maxCombo: 41, plays: 5, at: now - 2 * day },
      },
    },
  }
}

const seedScript = `(() => {
  try {
    if (!localStorage.getItem('keyflow.store.v1')) {
      localStorage.setItem('keyflow.store.v1', ${JSON.stringify(JSON.stringify(demoStore()))});
    }
  } catch (error) { /* storage blocked: the app stays usable */ }
})();`

// ---------------------------------------------------------------------------
// Static gzip server for dist.
// ---------------------------------------------------------------------------

function startServer(dist: string) {
  const files = (pathname: string) => {
    const clean = decodeURIComponent(pathname)
    const relativePath = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '')
    const target = resolve(dist, relativePath)
    if (target !== resolve(dist, 'index.html') && !target.startsWith(dist + sep)) return null
    if (!existsSync(target) || !statSync(target).isFile()) return null
    return target
  }
  const contentType = (path: string) =>
    path.endsWith('.html')
      ? 'text/html; charset=utf-8'
      : path.endsWith('.js')
        ? 'text/javascript; charset=utf-8'
        : path.endsWith('.css')
          ? 'text/css; charset=utf-8'
          : path.endsWith('.svg')
            ? 'image/svg+xml'
            : 'application/octet-stream'
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const file = files(new URL(request.url).pathname)
      if (!file) return new Response('not found', { status: 404 })
      return new Response(gzipSync(readFileSync(file), { level: 9 }), {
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

// ---------------------------------------------------------------------------
// Page helpers.
// ---------------------------------------------------------------------------

async function waitFor<T>(
  check: () => Promise<T | null | false | undefined>,
  label: string,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let last: unknown = null
  while (Date.now() < deadline) {
    try {
      const value = await check()
      if (value) return value as T
    } catch (error) {
      last = error
    }
    await sleep(50)
  }
  throw new Error(`timed out waiting for ${label}${last ? ` (${String(last)})` : ''}`)
}

function makeDriver(cdp: Cdp, found: { channel: string }) {
  const evaluate = <T>(expression: string) => cdp.evaluate<T>(expression)
  const pointFor = (selector: string, index = 0) =>
    evaluate<{ x: number; y: number } | null>(`(() => {
      const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
      const node = nodes[${index}];
      if (!node) return null;
      node.scrollIntoView({ block: 'center', inline: 'center' });
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`)

  const clickAt = async (x: number, y: number) => {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  }

  return {
    name: found.channel,
    evaluate,
    click: async (selector: string, index = 0) => {
      const point = await pointFor(selector, index)
      if (!point) throw new Error(`could not find ${selector}[${index}]`)
      await clickAt(point.x, point.y)
    },
    clickLabel: async (wanted: string) => {
      const point = await evaluate<{ x: number; y: number } | null>(`(() => {
        const node = [...document.querySelectorAll('button, a')].find((element) =>
          (element.textContent || '').replace(/\\s+/g, ' ').trim().startsWith(${JSON.stringify(wanted)}));
        if (!node) return null;
        node.scrollIntoView({ block: 'center', inline: 'center' });
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()`)
      if (!point) throw new Error(`could not find a button starting "${wanted}"`)
      await clickAt(point.x, point.y)
    },
    waitSelector: (selector: string, label: string) =>
      waitFor(
        async () => (await evaluate<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`)) || null,
        label,
      ),
    text: (selector: string) =>
      evaluate<string | null>(
        `(() => { const node = document.querySelector(${JSON.stringify(selector)});
          return node ? node.textContent.replace(/\\s+/g, ' ').trim() : null })()`,
      ),
    press: async (char: string) => {
      const upper = char.toUpperCase()
      const letter = /^[a-zA-Z]$/.test(char)
      const extra: Record<string, number> = { ' ': 32, '.': 190, ',': 188, "'": 222, '?': 191, '!': 49 }
      const keyCode = char === '\n' ? 13 : letter ? upper.charCodeAt(0) : (extra[char] ?? 0)
      const base = {
        key: char === '\n' ? 'Enter' : char,
        code: char === '\n' ? 'Enter' : letter ? `Key${upper}` : '',
        windowsVirtualKeyCode: keyCode,
        nativeVirtualKeyCode: keyCode,
        modifiers: /[A-Z]/.test(char) ? 8 : 0,
      }
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...base,
        ...(char === '\n' ? {} : { text: char, unmodifiedText: char }),
      })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    },
  }
}

// ---------------------------------------------------------------------------
// Capture.
// ---------------------------------------------------------------------------

const dist = resolve(process.cwd(), 'dist')
if (!existsSync(join(dist, 'index.html'))) {
  console.error('screenshots: dist/index.html is missing; run bun run build first')
  process.exit(1)
}
mkdirSync(imagesDir, { recursive: true })

const server = startServer(dist)
const found = findBrowser()
const { pid, profileDir, port } = await launchBrowser(found.path)
const tab = await openTab(port)
const cdp = await Cdp.connect(tab.wsUrl)
const page = makeDriver(cdp, found)
const written: string[] = []

async function shot(name: string): Promise<void> {
  const target = join(imagesDir, `${name}.png`)
  const image = await cdp.send<{ data: string }>('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  })
  writeFileSync(target, Buffer.from(image.data, 'base64'))
  written.push(target)
  console.log(`shot ${name}.png (${statSync(target).size.toLocaleString()} B)`)
}

const failures: string[] = []
cdp.on('Runtime.exceptionThrown', (params) => {
  const details = params.exceptionDetails as { text?: string } | undefined
  failures.push(String(details?.text ?? 'page exception'))
})

try {
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    ...viewport,
    deviceScaleFactor: 1,
    mobile: false,
  })
  // Stable frames: no blinking caret, no confetti mid-animation.
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  })
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: seedScript })

  console.log(`screenshots: ${found.channel} at ${viewport.width}x${viewport.height}`)
  await cdp.send('Page.navigate', { url: `${server.origin}/` })
  await page.waitSelector('.course-dash', 'the course dashboard')
  await sleep(700)
  await shot('course-home')

  // Everyday track, fifth lesson ("Paragraph rhythm"): real prose, and the
  // seeded record shows a lesson that has already been passed once.
  await page.click('.track-tab', 1)
  await sleep(250)
  await page.click('.lesson-card', 4)
  await page.waitSelector('.lesson-intro', 'the lesson intro')
  await sleep(400)
  await shot('lesson-intro')

  await page.click('.lesson-intro .btn-primary')
  await page.waitSelector('.code-card', 'the typing surface')
  await sleep(300)
  await page.click('.code-card')
  const code = await page.evaluate<string | null>(
    `(() => { const node = document.querySelector('.code-card .code-text');
      return node ? node.textContent : null })()`,
  )
  if (!code || code.length < 40) throw new Error('no lesson text to type')

  let index = 0
  for (; index < 56 && index < code.length; index += 1) {
    await page.press(code[index])
    await sleep(135)
  }
  await sleep(400)
  await shot('typing-guide')

  for (; index < code.length; index += 1) {
    await page.press(code[index])
    await sleep(135)
  }
  await page.waitSelector('.result .result-headline', 'the lesson result')
  await sleep(500)
  const summary = await page.text('#result-summary')
  console.log(`result: ${summary}`)
  await shot('result')

  if ((await page.evaluate<number>(`document.querySelectorAll('.nav-btn').length`)) < 5) {
    await page.clickLabel('Back to course')
    await sleep(400)
  }
  await page.click('.nav-btn', 3)
  await waitFor(
    async () =>
      (await page.evaluate<number>(`document.querySelectorAll('table.runs tbody tr').length`)) >= 5
        ? true
        : null,
    'the Progress run log',
  )
  await sleep(600)
  await shot('progress')

  await page.click('.nav-btn', 1)
  await page.waitSelector('.fun-grid', 'the fun hub')
  await page.click('[aria-label="Play Rhythm Run"]')
  await page.waitSelector('.song-card', 'the rhythm song list')
  await sleep(400)
  await page.click('.play-btn.wide')
  await page.waitSelector('.rhythm-body', 'the rhythm stage')
  const falling = await waitFor(
    async () =>
      (await page.evaluate<number>(`document.querySelectorAll('.rnote').length`)) >= 2 ? true : null,
    'falling notes',
    6_000,
  ).catch(() => false)
  if (!falling) {
    const error = await page.text('.game-error')
    throw new Error(`the rhythm stage never drew notes${error ? `: ${error}` : ''}`)
  }
  // Hit notes while they cross the receptor, so the shot shows a real run
  // instead of an empty zero. The lane key is pressed when the note is 97-102%
  // of the way down, which lands inside the perfect window.
  const lanes = ['d', 'f', 'j', 'k']
  const lastPress = new Map<number, number>()
  const started = Date.now()
  while (Date.now() - started < 50_000) {
    const notes = await page.evaluate<{ lane: number; top: number }[]>(
      `[...document.querySelectorAll('.rnote')].map((node) => {
        const laneClass = [...node.classList].find((name) => name.startsWith('lane-')) || 'lane-0';
        return { lane: Number(laneClass.slice(5)), top: parseFloat(node.style.top) };
      })`,
    )
    const now = Date.now()
    for (const note of notes) {
      if (note.top < 97 || note.top > 102) continue
      if (now - (lastPress.get(note.lane) ?? 0) < 180) continue
      lastPress.set(note.lane, now)
      await page.press(lanes[note.lane])
    }
    await sleep(16)
  }
  await shot('rhythm-run')
} catch (error) {
  console.error(`screenshots: FAIL ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  server.stop()
  await closeTab(port, tab.id)
  cdp.close()
  killBrowser(pid, profileDir)
  if (!(await removeDir(profileDir))) console.warn(`screenshots: could not remove ${profileDir}`)
}

if (failures.length) console.log(`screenshots: page errors: ${failures.join(' | ')}`)
console.log(`screenshots: ${written.length} image(s) in ${imagesDir}`)
