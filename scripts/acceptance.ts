/**
 * Keyflow cross-browser acceptance run (K-07 path, repeatable).
 *
 * Serves the production `dist` (gzip 9) and drives the recorded first-run path:
 * onboarding -> baseline -> plan -> first lesson -> persistence -> corrupt,
 * partial and blocked storage -> a 404'd lazy chunk -> the language picker and
 * the translated lesson chrome -> the four-finger reset path. Each step is
 * asserted and printed with the
 * evidence, so a browser column can be recorded in TASKS.md.
 *
 * Chromium (Chrome, else Edge) runs over CDP with no extra package. Firefox and
 * WebKit need Playwright's browser builds; the project deliberately does not
 * depend on Playwright, so point KF_PLAYWRIGHT at a folder whose node_modules
 * holds it (a temp install is enough):
 *
 *   bun run acceptance
 *   bun run acceptance -- --browser firefox   (KF_PLAYWRIGHT=/path/with/node_modules)
 *   bun run acceptance -- --browser webkit
 *
 * Options: --browser <chromium|firefox|webkit>, --skip-build, --json.
 * Not shipped; not in tsconfig's include set.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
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

type Json = Record<string, unknown>
type Engine = 'chromium' | 'firefox' | 'webkit'

interface Driver {
  name: string
  version: string
  errors: string[]
  goto(url: string): Promise<void>
  reload(): Promise<void>
  evaluate<T>(expression: string): Promise<T>
  clickAt(x: number, y: number): Promise<void>
  pressChar(char: string): Promise<void>
  pressAlt(key: string): Promise<void>
  close(): Promise<void>
}

interface Evidence {
  step: string
  detail: string
}

const viewport = { width: 1280, height: 900 }
const paceMs = 50
const TOTAL_STEPS = 9

// ---------------------------------------------------------------------------
// Page probe: same-origin script served ahead of the app on every document.
// It counts store writes, can seed a document from the URL and can make
// localStorage throw before any app code runs.
// ---------------------------------------------------------------------------

function buildProbe(): string {
  const partial = JSON.stringify({
    version: 2,
    data: {
      results: [
        {
          id: 'seed-good',
          at: Date.now() - 60_000,
          lang: 'drill',
          snippet: 'the quick brown fox jumps',
          wpm: 41,
          raw: 43,
          accuracy: 97,
          consistency: 84,
          seconds: 12,
          chars: 40,
          errors: 1,
          timeline: [38, 40, 41, 42],
        },
        { id: 'seed-broken', lang: 'drill', at: 1 },
      ],
      keys: {},
      lessons: {},
      profile: null,
      activity: [],
      arcade: {},
    },
  })
  // A valid plan with no runs, so the lesson chrome can be opened in a chosen
  // language without replaying onboarding.
  const plan = JSON.stringify({
    version: 2,
    data: {
      results: [],
      keys: {},
      lessons: {},
      profile: { experience: 'new', fingers: 'few', dailyGoal: 10, guide: true },
      activity: [],
      arcade: {},
    },
  })
  const seeds = JSON.stringify({ corrupt: '{oops', partial, plan })
  return `(() => {
  if (window.__kfWrites) return; // one probe per document, even if injected twice
  const seeds = ${seeds};
  window.__kfWrites = [];
  window.__kfResetWrites = () => { window.__kfWrites.length = 0 };
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    try { window.__kfWrites.push(String(key)) } catch (error) { /* closed */ }
    return setItem.call(this, key, value);
  };
  try {
    const params = new URLSearchParams(location.search);
    const seed = params.get('seed');
    if (seed && seeds[seed]) setItem.call(localStorage, 'keyflow.store.v1', seeds[seed]);
    if (params.has('block-storage')) {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() { throw new Error('acceptance: storage blocked') },
      });
    }
  } catch (error) { /* storage unavailable */ }
})();`
}

// ---------------------------------------------------------------------------
// Static server with the two acceptance modes (blocked lazy chunk, probe).
// ---------------------------------------------------------------------------

function startServer(dist: string) {
  const probe = buildProbe()
  const state = { blockChunk: '', notFound: [] as string[] }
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
      const pathname = new URL(request.url).pathname
      if (pathname === '/__probe.js') {
        return new Response(probe, {
          headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }
      if (state.blockChunk && pathname.endsWith('.js') && pathname.includes(state.blockChunk)) {
        state.notFound.push(pathname)
        return new Response('not found', {
          status: 404,
          headers: { 'Cache-Control': 'no-store' },
        })
      }
      const file = files(pathname)
      if (!file) {
        return new Response('not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
      }
      let body = readFileSync(file)
      if (file.endsWith('.html')) {
        body = Buffer.from(
          body.toString('utf8').replace('</head>', '<script src="/__probe.js"></script></head>'),
        )
      }
      return new Response(gzipSync(body, { level: 9 }), {
        headers: {
          'Content-Type': contentType(file),
          'Content-Encoding': 'gzip',
          'Cache-Control': 'no-store',
        },
      })
    },
  })
  return {
    origin: `http://127.0.0.1:${server.port}`,
    state,
    stop: () => server.stop(true),
  }
}

// ---------------------------------------------------------------------------
// Chromium driver: CDP through the existing perf transport.
// ---------------------------------------------------------------------------

const PRINTABLE_KEYS: Record<string, number> = {
  ' ': 32,
  '.': 190,
  ',': 188,
  "'": 222,
  '"': 222,
  '-': 189,
  '/': 191,
  ';': 186,
  ':': 186,
  '!': 49,
  '?': 191,
  '+': 187,
  '=': 187,
  '(': 57,
  ')': 48,
  _: 189,
}

async function chromiumDriver(): Promise<Driver> {
  const found = findBrowser()
  const { pid, profileDir, port } = await launchBrowser(found.path)
  const tab = await openTab(port)
  const cdp = await Cdp.connect(tab.wsUrl)
  const errors: string[] = []

  cdp.on('Runtime.exceptionThrown', (params) => {
    const details = params.exceptionDetails as Json | undefined
    const exception = details?.exception as Json | undefined
    errors.push(String(exception?.description ?? details?.text ?? 'page exception'))
  })
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type !== 'error') return
    const args = (params.args as Json[] | undefined) ?? []
    errors.push(args.map((arg) => String(arg.value ?? arg.description ?? '')).join(' '))
  })

  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await cdp.send('Page.navigate', { url: 'about:blank' })

  const version = await cdp
    .send<{ product?: string }>('Browser.getVersion')
    .then((info) => String(info.product ?? found.channel))
    .catch(() => found.channel)

  const evaluate = async <T>(expression: string): Promise<T> => cdp.evaluate<T>(expression)

  const waitReady = () =>
    waitFor(
      async () =>
        (await evaluate<boolean>(
          `document.readyState === 'complete' && !!document.querySelector('#root')`,
        ))
          ? true
          : null,
      'document ready',
      30_000,
    )

  return {
    name: `Chromium (${found.channel})`,
    version,
    errors,
    async goto(url) {
      await cdp.send('Page.navigate', { url })
      await waitReady()
    },
    async reload() {
      await cdp.send('Page.reload', {})
      await waitReady()
    },
    evaluate,
    async clickAt(x, y) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
      })
    },
    async pressChar(char) {
      const upper = char.toUpperCase()
      const letter = /^[a-zA-Z]$/.test(char)
      const keyCode = letter ? upper.charCodeAt(0) : (PRINTABLE_KEYS[char] ?? 0)
      const modifiers = /[A-Z]/.test(char) ? 8 : 0
      const base = {
        key: char,
        code: letter ? `Key${upper}` : '',
        windowsVirtualKeyCode: keyCode,
        nativeVirtualKeyCode: keyCode,
        modifiers,
      }
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...base,
        text: char,
        unmodifiedText: char,
      })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    },
    async pressAlt(key) {
      const base = {
        key,
        code: `Digit${key}`,
        windowsVirtualKeyCode: 48 + Number(key),
        nativeVirtualKeyCode: 48 + Number(key),
        modifiers: 1,
      }
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    },
    async close() {
      await closeTab(port, tab.id)
      cdp.close()
      killBrowser(pid, profileDir)
      if (!(await removeDir(profileDir))) {
        console.warn(`acceptance: could not remove the temporary profile ${profileDir}`)
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Playwright driver: Firefox and WebKit builds. Imported from KF_PLAYWRIGHT so
// the project keeps React-only dependencies.
// ---------------------------------------------------------------------------

function loadPlaywright(): { firefox: unknown; webkit: unknown } {
  const require = createRequire(import.meta.url)
  const tried: string[] = []
  try {
    return require('playwright')
  } catch {
    tried.push('playwright')
  }
  const dir = process.env.KF_PLAYWRIGHT
  if (dir) {
    const target = resolve(dir, 'node_modules', 'playwright')
    tried.push(target)
    if (existsSync(target)) return require(target)
  }
  throw new Error(
    `Firefox and WebKit need Playwright's browser builds. Install it outside the project and set KF_PLAYWRIGHT to that folder (tried ${tried.join(', ')}).`,
  )
}

async function playwrightDriver(engine: 'firefox' | 'webkit'): Promise<Driver> {
  const playwright = loadPlaywright() as Record<string, any>
  const errors: string[] = []
  const browser = await playwright[engine].launch({ headless: true })
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  page.on('pageerror', (error: Error) => errors.push(String(error.message ?? error)))
  page.on('console', (message: any) => {
    if (message.type() === 'error') errors.push(String(message.text()))
  })

  const waitReady = () =>
    waitFor(
      async () =>
        (await page.evaluate(
          `document.readyState === 'complete' && !!document.querySelector('#root')`,
        ))
          ? true
          : null,
      'document ready',
      30_000,
    )

  return {
    name: engine === 'firefox' ? 'Firefox (Playwright build)' : 'WebKit (Playwright build)',
    version: String(browser.version()),
    errors,
    async goto(url) {
      await page.goto(url, { waitUntil: 'load' })
      await waitReady()
    },
    async reload() {
      await page.reload({ waitUntil: 'load' })
      await waitReady()
    },
    evaluate: <T>(expression: string) => page.evaluate(expression) as Promise<T>,
    async clickAt(x, y) {
      await page.mouse.move(x, y)
      await page.mouse.click(x, y)
    },
    async pressChar(char) {
      await page.keyboard.press(char)
    },
    async pressAlt(key) {
      await page.keyboard.press(`Alt+${key}`)
    },
    async close() {
      await browser.close()
    },
  }
}

// ---------------------------------------------------------------------------
// Shared helpers.
// ---------------------------------------------------------------------------

function expect(condition: unknown, message: string): void {
  if (!condition) throw new Error(message)
}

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

const normalize = (value: string | null | undefined) =>
  (value ?? '').replace(/\s+/g, ' ').trim()

function textOf(driver: Driver, selector: string): Promise<string | null> {
  return driver.evaluate<string | null>(
    `(() => { const node = document.querySelector(${JSON.stringify(selector)});
      return node ? node.textContent : null })()`,
  )
}

function waitForText(driver: Driver, selector: string, label: string): Promise<string> {
  return waitFor(
    async () => {
      const text = normalize(await textOf(driver, selector))
      return text || null
    },
    label,
  )
}

function clickTarget(driver: Driver, selector: string, index = 0): Promise<void> {
  return clickWhere(
    driver,
    `(() => {
      const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
      const node = nodes[${index}];
      if (!node) return null;
      node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, count: nodes.length };
    })()`,
    `${selector}[${index}]`,
  )
}

function clickButton(driver: Driver, label: string): Promise<void> {
  return clickWhere(
    driver,
    `(() => {
      const wanted = ${JSON.stringify(label)};
      const node = [...document.querySelectorAll('button, a')].find((element) =>
        (element.textContent || '').replace(/\\s+/g, ' ').trim().startsWith(wanted));
      if (!node) return null;
      node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`,
    `a button starting "${label}"`,
  )
}

async function clickWhere(driver: Driver, expression: string, label: string): Promise<void> {
  const point = await driver.evaluate<{ x: number; y: number } | null>(expression)
  if (!point) throw new Error(`could not find ${label}`)
  await driver.clickAt(point.x, point.y)
}

function waitForCount(driver: Driver, selector: string, minimum: number, label: string): Promise<boolean> {
  return waitFor(
    async () =>
      (await driver.evaluate<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`)) >=
      minimum
        ? true
        : null,
    label,
  )
}

function waitForSelector(driver: Driver, selector: string, label: string): Promise<boolean> {
  return waitFor(
    async () => (await driver.evaluate<boolean>(`!!document.querySelector(${JSON.stringify(selector)})`)) || null,
    label,
  )
}

async function focusCode(driver: Driver): Promise<void> {
  await waitForSelector(driver, '.code-card', 'the code surface')
  await clickTarget(driver, '.code-card')
  const focused = await driver.evaluate<boolean>(
    `document.activeElement === document.querySelector('.code-card')`,
  )
  if (!focused) {
    await driver.evaluate(
      `(() => { const node = document.querySelector('.code-card');
        if (!node) throw new Error('no code card'); node.focus() })()`,
    )
  }
}

async function typeCode(driver: Driver, label: string): Promise<{ code: string; progress: string }> {
  const code = await driver.evaluate<string | null>(
    `(() => { const node = document.querySelector('.code-card .code-text');
      return node ? node.textContent : null })()`,
  )
  expect(code && code.length > 20, `${label}: no code text to type`)
  const text = String(code)
  let progress = ''
  for (let index = 0; index < text.length; index += 1) {
    await driver.pressChar(text[index])
    await sleep(paceMs)
    if (index === 11) {
      progress = await driver.evaluate<string>(
        `(() => { const bar = document.querySelector('.code-card .progress i');
          return bar ? getComputedStyle(bar).transform : '' })()`,
      )
    }
  }
  return { code: text, progress }
}

function scaleOf(transform: string): number {
  const matrix = /matrix\(([^)]+)\)/.exec(transform)
  if (!matrix) return transform === 'none' ? 0 : 1
  return Number(matrix[1].split(',')[0])
}

async function storeWrites(driver: Driver): Promise<string[]> {
  return driver.evaluate<string[]>(`window.__kfWrites ? [...window.__kfWrites] : []`)
}

async function resetWrites(driver: Driver): Promise<void> {
  await driver.evaluate(`window.__kfResetWrites && window.__kfResetWrites()`)
}

async function noCrash(driver: Driver, where: string): Promise<void> {
  const crash = await driver.evaluate<string | null>(
    `(() => { const node = document.querySelector('.crash-card');
      return node ? node.textContent.replace(/\\s+/g, ' ').trim() : null })()`,
  )
  expect(!crash, `${where}: crash card appeared: ${crash}`)
}

// ---------------------------------------------------------------------------
// The recorded K-07 path, asserted step by step.
// ---------------------------------------------------------------------------

async function runPath(
  driver: Driver,
  origin: string,
  evidence: Evidence[],
  modes: { blockChunk: (name: string) => void; notFound: () => string[] },
): Promise<void> {
  const ok = (step: string, detail: string) => evidence.push({ step, detail })

  // 1. Fresh onboarding.
  await driver.goto(`${origin}/`)
  await driver.evaluate(`localStorage.clear()`)
  await driver.reload()
  const startTitle = await waitForText(driver, '.setup-wizard .wizard-head h2', 'the setup wizard')
  expect(startTitle === 'Start where you are.', `step 1: unexpected wizard title "${startTitle}"`)
  const keys = await driver.evaluate<string[]>(
    `(() => Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)))()`,
  )
  expect(keys.length === 0, `step 1: storage was not empty: ${keys.join(', ')}`)
  await noCrash(driver, 'step 1')
  ok('1 fresh onboarding', `"${startTitle}", no storage keys, no crash card`)

  // 2. Baseline, preferences and plan.
  await clickButton(driver, 'Next: baseline')
  await waitForText(driver, '.wizard-callout b', 'the baseline instructions')
  await clickButton(driver, 'Start baseline')
  await focusCode(driver)
  const baseline = await typeCode(driver, 'baseline')
  const baselineProgress = baseline.progress
  expect(
    scaleOf(baselineProgress) > 0 && scaleOf(baselineProgress) < 1,
    `step 2: progress bar did not advance (transform ${baselineProgress})`,
  )
  await waitForText(driver, '.baseline-summary', 'the baseline summary')
  const summary = normalize(await textOf(driver, '.baseline-summary'))
  const baselineWpm = Number(/(\d+)\s*wpm/.exec(summary)?.[1] ?? 0)
  const baselineAccuracy = Number(/(\d+)%/.exec(summary)?.[1] ?? 0)
  expect(baselineWpm > 0, `step 2: no baseline wpm in "${summary}"`)
  expect(baselineAccuracy === 100, `step 2: baseline accuracy was ${baselineAccuracy}%`)
  await clickButton(driver, 'Continue: preferences')
  await clickButton(driver, '5–7')
  await clickButton(driver, '20 min')
  const guideOn = await driver.evaluate<boolean>(
    `!!document.querySelector('.wizard-toggle.on')`,
  )
  expect(guideOn, 'step 2: the finger guide was not on')
  await clickButton(driver, 'Review my plan')
  const plan = await waitForText(driver, '.wizard-plan', 'the plan summary')
  expect(plan.includes(`${baselineWpm} wpm`), `step 2: plan has no baseline wpm: "${plan}"`)
  expect(plan.includes('Foundations'), `step 2: plan track is not Foundations: "${plan}"`)
  expect(plan.includes('20 minutes'), `step 2: plan goal is not 20 minutes: "${plan}"`)
  expect(/guide\s*on/i.test(plan), `step 2: plan guide is not on: "${plan}"`)
  await clickButton(driver, 'Start first lesson')
  const lessonTitle = await waitForText(driver, '.lesson-intro h1', 'the first lesson intro')
  const lessonKicker = normalize(await textOf(driver, '.lesson-intro-head .kicker'))
  expect(lessonTitle === 'The home base', `step 2: first lesson was "${lessonTitle}"`)
  expect(
    /Foundations/.test(lessonKicker) && /lesson 1 of \d+/.test(lessonKicker),
    `step 2: lesson position was "${lessonKicker}"`,
  )
  ok(
    '2 baseline and plan',
    `baseline ${baseline.code.length} chars -> ${baselineWpm} wpm / ${baselineAccuracy}%, progress bar transform advanced; plan Foundations / 20 minutes / guide on; first lesson "${lessonTitle}" (${lessonKicker})`,
  )

  // 3. The lesson run writes exactly one store document.
  await resetWrites(driver)
  await clickButton(driver, 'Start lesson')
  await focusCode(driver)
  const lesson = await typeCode(driver, 'lesson')
  const headline = await waitForText(driver, '.result .result-headline', 'the lesson result')
  const summaryText = normalize(await textOf(driver, '#result-summary'))
  expect(/^Lesson complete\./.test(summaryText), `step 3: no lesson announcement: "${summaryText}"`)
  expect(
    /3 of 3 stars/.test(summaryText),
    `step 3: the run did not reach three stars: "${summaryText}"`,
  )
  const focus = await driver.evaluate<{ cls: string; described: string | null }>(
    `(() => { const node = document.activeElement;
      return { cls: node ? String(node.className) : '', described: node ? node.getAttribute('aria-describedby') : null } })()`,
  )
  expect(focus.cls.includes('result-headline'), `step 3: focus landed on "${focus.cls}"`)
  expect(focus.described === 'result-summary', 'step 3: heading is not described by the summary')
  const actions = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('.result-actions button')].map((node) => node.textContent.replace(/\\s+/g, ' ').trim())`,
  )
  expect(
    actions.join('|') === 'Next lesson|One more rep|Back to course',
    `step 3: result actions were ${actions.join(' / ')}`,
  )
  const writes = await storeWrites(driver)
  const store = await driver.evaluate<Json | null>(
    `(() => { const raw = localStorage.getItem('keyflow.store.v1'); return raw ? JSON.parse(raw) : null })()`,
  )
  const data = (store?.data ?? {}) as { lessons?: Record<string, { stars?: number; attempts?: number }> }
  const recorded = Object.values(data.lessons ?? {})
  const writesToStore = writes.filter((key) => key === 'keyflow.store.v1').length
  expect(
    writesToStore === 1,
    `step 3: ${writesToStore} store writes, expected 1 (all writes: ${writes.join(', ') || 'none'})`,
  )
  expect(
    recorded.some((entry) => entry.stars === 3 && entry.attempts === 1),
    'step 3: the store did not record 3 stars on the first attempt',
  )
  expect(headline.length > 0, 'step 3: empty result headline')
  // The next lesson resolves its practice text from the lazy text map; open
  // its intro so the split is exercised across a lesson change, not only the
  // first open.
  await clickButton(driver, 'Next lesson')
  const nextLessonTitle = await waitForText(driver, '.lesson-intro h1', 'the next lesson intro')
  expect(
    nextLessonTitle === 'The whole home row',
    `step 3: next lesson was "${nextLessonTitle}"`,
  )
  ok(
    '3 lesson run',
    `${lesson.code.length} chars typed -> "${summaryText}"; focused heading with aria-describedby; actions ${actions.join(' / ')}; exactly ${writesToStore} store write; next intro "${nextLessonTitle}"`,
  )

  // 4. Persistence, Progress and Time saved.
  await driver.reload()
  const planLine = await waitForText(driver, '.plan-line', 'the course plan line after reload')
  expect(planLine.includes(`start ${baselineWpm} wpm`), `step 4: plan lost the baseline: "${planLine}"`)
  // The daily-drill card reuses `.start-here` for its styling; the first-run
  // card is the one whose label says "Start here". Match that label so the
  // assertion tests the first-run card, not the always-present drill.
  const startHere = await driver.evaluate<boolean>(
    `[...document.querySelectorAll('.start-here')].some((node) =>
      (node.querySelector('.start-here-label')?.textContent ?? '').trim() === 'Start here')`,
  )
  expect(!startHere, 'step 4: the first-run card survived a passed lesson')

  // Keyboard-only paths: Alt+3 opens the Type lab, its two-minute bench runs,
  // Alt+0 replaces it with the daily drill, and Alt+1 returns to the course.
  await driver.pressAlt('3')
  await waitForCount(driver, '.code-card', 1, 'the Type view after Alt+3')
  await clickButton(driver, '2 min')
  const benchTitle = await waitForText(driver, '.code-title', 'the two-minute bench')
  expect(benchTitle === 'two-minute code bench', `step 4: bench title is "${benchTitle}"`)
  const benchBadge = normalize(await textOf(driver, '.code-lang'))
  expect(benchBadge === '120s', `step 4: bench badge is "${benchBadge}"`)
  await driver.pressAlt('0')
  const dailyHeader = await waitFor(
    async () => {
      const text = normalize(await textOf(driver, '.hero .kicker'))
      return /Daily drill/i.test(text) ? text : null
    },
    'the daily drill after Alt+0',
  )
  expect(/Daily drill/i.test(dailyHeader), `step 4: daily header is "${dailyHeader}"`)
  await driver.pressAlt('1')
  await waitForText(driver, '.plan-line', 'the course after Alt+1')

  await waitForCount(driver, '.nav-btn', 5, 'the app navigation')
  await clickTarget(driver, '.nav-btn', 3)
  await waitFor(
    async () => (await driver.evaluate<number>(`document.querySelectorAll('table.runs tbody tr').length`)) >= 2,
    'the Progress run log',
  )
  const header = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('table.runs thead th')].map((node) => node.textContent.replace(/\\s+/g, ' ').trim())`,
  )
  const rows = await driver.evaluate<number>(`document.querySelectorAll('table.runs tbody tr').length`)
  const progressText = normalize(await textOf(driver, 'main'))
  expect(rows === 2, `step 4: run log has ${rows} rows, expected 2`)
  expect(header.join('|') === 'when|snippet|wpm|acc', `step 4: run log header is ${header.join(' / ')}`)
  expect(
    progressText.includes('192 chars typed'),
    'step 4: Progress did not report 192 characters typed',
  )
  const chars = lesson.code.length + baseline.code.length
  expect(chars === 192, `step 4: typed ${chars} characters, expected 192`)
  await clickTarget(driver, '.finger-map-card .tabs .tab', 1)
  const fingerLoad = await driver.evaluate<number>(`document.querySelectorAll('.finger-check').length`)
  expect(fingerLoad === 10, `step 4: finger load view has ${fingerLoad} rows, expected 10`)
  const handNote = await driver.evaluate<string>(
    `document.querySelector('.finger-map-card .finger-note')?.textContent ?? ''`,
  )
  expect(handNote.includes('Left hand'), `step 4: hand split note missing (${handNote.slice(0, 80)})`)
  await waitForCount(driver, '.nav-btn', 5, 'the app navigation')
  await clickTarget(driver, '.nav-btn', 4)
  await waitFor(
    async () => /hours a year/.test(normalize(await textOf(driver, 'main'))),
    'the Time saved projection',
  )
  const impactText = normalize(await textOf(driver, 'main'))
  const hours = /(\d+)\s*hours a year/.exec(impactText)?.[1]
  ok(
    '4 persistence and reports',
    `reload kept "start ${baselineWpm} wpm"; Alt+3 opened Type and its 2 min bench, Alt+0 opened the daily drill, Alt+1 returned; Progress 2 rows [${header.join(', ')}] and 192 chars; finger load 10 rows and a left/right split; Time saved ${hours} hours a year`,
  )

  // 5. Corrupt, half-valid and blocked storage.
  await driver.goto(`${origin}/?seed=corrupt`)
  const corruptTitle = await waitForText(driver, '.setup-wizard .wizard-head h2', 'wizard after corrupt data')
  const rawCorrupt = await driver.evaluate<string | null>(
    `localStorage.getItem('keyflow.store.v1')`,
  )
  expect(rawCorrupt === '{oops', `step 5: corrupt value was rewritten to "${rawCorrupt}"`)
  await noCrash(driver, 'step 5 corrupt')
  expect(corruptTitle === 'Start where you are.', `step 5: corrupt data showed "${corruptTitle}"`)

  await driver.goto(`${origin}/?seed=partial`)
  await waitForText(driver, '.setup-wizard .wizard-head h2', 'the course after partial data')
  await waitForCount(driver, '.nav-btn', 5, 'the app navigation')
  await clickTarget(driver, '.nav-btn', 3)
  await waitFor(
    async () => (await driver.evaluate<number>(`document.querySelectorAll('table.runs tbody tr').length`)) >= 1,
    'the Progress run log for partial data',
  )
  const partialRows = await driver.evaluate<number>(
    `document.querySelectorAll('table.runs tbody tr').length`,
  )
  const partialText = normalize(await textOf(driver, 'main'))
  expect(partialRows === 1, `step 5: partial data rendered ${partialRows} rows, expected 1`)
  expect(partialText.includes('41'), 'step 5: the surviving run did not report 41 wpm')

  await driver.goto(`${origin}/?block-storage=1`)
  const blockedTitle = await waitForText(driver, '.setup-wizard .wizard-head h2', 'the wizard with storage blocked')
  expect(blockedTitle === 'Start where you are.', `step 5: blocked storage showed "${blockedTitle}"`)
  await clickButton(driver, 'Next: baseline')
  await waitForText(driver, '.wizard-callout b', 'the baseline step without storage')
  await noCrash(driver, 'step 5 blocked')
  ok(
    '5 storage failures',
    `corrupt JSON -> "${corruptTitle}" with "{oops" kept; one good + one broken record -> ${partialRows} row reporting 41 wpm; throwing localStorage -> wizard advances to the baseline step`,
  )

  // 6. A lazy chunk that fails to load.
  modes.blockChunk('TypeView')
  await driver.goto(`${origin}/`)
  await waitForCount(driver, '.nav-btn', 5, 'the app navigation')
  await clickTarget(driver, '.nav-btn', 2)
  const crash = await waitForText(driver, '.crash-card', 'the crash card for a blocked chunk')
  const crashRole = await driver.evaluate<string | null>(
    `(() => { const node = document.querySelector('.crash-card');
      return node ? node.getAttribute('role') : null })()`,
  )
  expect(crashRole === 'alert', `step 6: crash card role is ${crashRole}`)
  expect(crash.includes('That view hit a snag.'), `step 6: unexpected crash copy "${crash}"`)
  expect(crash.includes('Reload Keyflow'), 'step 6: no Reload action in the crash card')
  const moduleError = driver.errors.find((entry) =>
    /dynamically imported module|module script failed|importing a module|module .*failed/i.test(entry),
  )
  expect(moduleError, `step 6: no module-load error was reported (errors: ${driver.errors.join(' | ') || 'none'})`)
  await clickButton(driver, 'Reload Keyflow')
  await waitFor(
    async () =>
      (await driver.evaluate<boolean>(
        `!document.querySelector('.crash-card') && !!document.querySelector('.app')`,
      ))
        ? true
        : null,
    'the app after Reload',
  )
  ok(
    '6 blocked lazy chunk',
    `404 for ${modes.notFound().join(', ') || 'the chunk'}; alert-role crash card, "${moduleError}", Reload recovered the app`,
  )

  // 7. Interface language: the picker stores a preference, the lazy dictionary
  // loads, the document language follows, and English comes back.
  await driver.goto(`${origin}/`)
  await waitForCount(driver, '.nav-btn', 5, 'the app navigation')
  const navLabels = () =>
    driver.evaluate<string[]>(
      `[...document.querySelectorAll('.nav-btn span')].map((node) => node.textContent.trim())`,
    )
  const englishNav = await navLabels()
  expect(
    englishNav[0] === 'Course' && englishNav[1] === 'Fun',
    `step 7: default nav is ${englishNav.join(' / ')}`,
  )
  // The top-bar tooltips are the only visible text on the level chip.
  const levelTitle = () =>
    driver.evaluate<string | null>(
      `(() => { const node = document.querySelector('.level-chip');
        return node ? node.getAttribute('title') : null })()`,
    )
  const tooltipEn = normalize(await levelTitle())
  expect(/xp earned$/.test(tooltipEn), `step 7: English level tooltip was "${tooltipEn}"`)
  const pick = async (locale: string) => {
    const changed = await driver.evaluate<boolean>(`(() => {
      const node = document.querySelector('.locale-picker select');
      if (!node) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(node, ${JSON.stringify(locale)});
      node.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`)
    expect(changed, 'step 7: no language picker in the topbar')
  }
  await pick('es')
  const spanishNav = await waitFor(
    async () => {
      const labels = await navLabels()
      return labels[0] === 'Curso' ? labels : null
    },
    'the Spanish nav',
  )
  const spanishState = await driver.evaluate<{ lang: string; stored: string | null; hero: string }>(
    `(() => ({ lang: document.documentElement.lang,
      stored: localStorage.getItem('keyflow.locale.v1'),
      hero: document.querySelector('.hero h1') ? document.querySelector('.hero h1').textContent : '' }))()`,
  )
  expect(spanishState.lang === 'es', `step 7: html lang is "${spanishState.lang}"`)
  expect(spanishState.stored === 'es', `step 7: stored locale is "${spanishState.stored}"`)
  expect(spanishState.hero.length > 0, 'step 7: no hero after switching language')
  const tooltipEs = normalize(await levelTitle())
  expect(/xp ganados$/.test(tooltipEs), `step 7: Spanish level tooltip was "${tooltipEs}"`)
  await pick('en')
  const backNav = await waitFor(
    async () => {
      const labels = await navLabels()
      return labels[0] === 'Course' ? labels : null
    },
    'the English nav',
  )
  const backLang = await driver.evaluate<string>(`document.documentElement.lang`)
  expect(backLang === 'en', `step 7: html lang after switching back is "${backLang}"`)
  const tooltipBack = normalize(await levelTitle())
  expect(
    /xp earned$/.test(tooltipBack),
    `step 7: level tooltip after switching back was "${tooltipBack}"`,
  )
  ok(
    '7 interface language',
    `${englishNav.join(' / ')} -> ${spanishNav.join(' / ')} with html lang=es and the preference stored, then back to ${backNav.join(' / ')} (lang ${backLang}); level tooltip "${tooltipEn}" -> "${tooltipEs}" -> "${tooltipBack}"`,
  )

  // 8. The lesson chrome follows the picked language: the intro, the typing
  // hints and the result screen, then English comes back without a reload.
  await driver.goto(`${origin}/?seed=plan`)
  await waitForText(driver, '.hero h1', 'the course home for a seeded plan')
  // The app footer sits outside the lesson, so it must follow the picker too.
  const englishFoot = normalize(await textOf(driver, '.foot-hint'))
  expect(
    englishFoot === 'alt+1–5 views · alt+0 drill · esc restarts · tab skips indent',
    `step 8: English footer hint was "${englishFoot}"`,
  )
  const pickLessonLocale = async (locale: string) => {
    const changed = await driver.evaluate<boolean>(`(() => {
      const node = document.querySelector('.locale-picker select');
      if (!node) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(node, ${JSON.stringify(locale)});
      node.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`)
    expect(changed, 'step 8: no language picker in the topbar')
  }
  await pickLessonLocale('es')
  await waitFor(
    async () =>
      (await driver.evaluate<string | null>(
        `(() => { const node = document.querySelector('.plan-tag');
          return node ? node.textContent.trim() : null })()`,
      )) === 'tu plan'
        ? true
        : null,
    'the Spanish course plan line',
  )
  const spanishFoot = normalize(await textOf(driver, '.foot-hint'))
  expect(
    /reinicia/.test(spanishFoot) && /salta la sangría/.test(spanishFoot),
    `step 8: Spanish footer hint was "${spanishFoot}"`,
  )
  await clickTarget(driver, '.lesson-card', 0)
  const introTitle = await waitForText(driver, '.lesson-intro h1', 'the lesson intro in Spanish')
  const briefLabels = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('.lesson-intro .brief-label')].map((node) => node.textContent.trim())`,
  )
  expect(
    briefLabels.join('|') === 'teclas de práctica|tres estrellas desde|tu récord',
    `step 8: Spanish lesson brief was ${briefLabels.join(' / ')}`,
  )
  const startLabel = normalize(await textOf(driver, '.lesson-intro .btn-primary'))
  expect(startLabel === 'Empezar la lección', `step 8: start button read "${startLabel}"`)
  await clickTarget(driver, '.lesson-intro .btn-primary')
  await waitForSelector(driver, '.code-card', 'the typing surface in Spanish')
  // The footer also holds the guide toggle and the counter; read the hint only.
  const foot = normalize(await textOf(driver, '.test-foot > span'))
  expect(
    /reinicia/.test(foot) && /salta la sangría/.test(foot),
    `step 8: Spanish typing hints were "${foot}"`,
  )
  const liveLabels = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('.live-label')].map((node) => node.textContent.trim())`,
  )
  expect(
    liveLabels.join('|') === 'wpm|precisión|duración',
    `step 8: Spanish live labels were ${liveLabels.join(' / ')}`,
  )
  await focusCode(driver)
  await typeCode(driver, 'lesson in Spanish')
  await waitForText(driver, '.result .result-headline', 'the lesson result in Spanish')
  const spanishKicker = normalize(await textOf(driver, '.result .kicker'))
  expect(spanishKicker === 'Lección completada', `step 8: result kicker was "${spanishKicker}"`)
  const spanishAnnounce = normalize(await textOf(driver, '#result-summary'))
  expect(
    spanishAnnounce.startsWith('Lección completada.'),
    `step 8: the announcement was "${spanishAnnounce}"`,
  )
  const spanishActions = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('.result-actions button')].map((node) => node.textContent.replace(/\\s+/g, ' ').trim())`,
  )
  expect(
    spanishActions.includes('Siguiente lección'),
    `step 8: Spanish result actions were ${spanishActions.join(' / ')}`,
  )
  await pickLessonLocale('en')
  const englishKicker = await waitFor(
    async () => {
      const text = normalize(await textOf(driver, '.result .kicker'))
      return text === 'Lesson complete' ? text : null
    },
    'the result kicker back in English',
  )
  const backFoot = normalize(await textOf(driver, '.foot-hint'))
  expect(
    backFoot === englishFoot,
    `step 8: footer hint after switching back was "${backFoot}"`,
  )
  ok(
    '8 translated lesson',
    `Spanish brief ${briefLabels.join(' / ')}, "${startLabel}", typing hints "${foot}", footer "${spanishFoot}", result "${spanishKicker}" with ${spanishActions.join(' / ')}; back to English "${englishKicker}" and footer "${backFoot}" without a reload`,
  )

  // 9. The four-finger reset path: the course-home card, all eight cards,
  // heading focus, a lesson round trip back to a focused card, and the direct
  // strict and bench drill intents. Step 6 blocked the Type chunk; allow it
  // again before a path card asks for that view.
  modes.blockChunk('')
  await driver.goto(`${origin}/?seed=plan`)
  await waitForText(driver, '.hero h1', 'the course home for the reset path')
  // The method copy is deferred until it comes near. Scroll to the end and
  // prove the observer loads and renders it before the path takes over.
  await driver.evaluate(`window.scrollTo(0, document.body.scrollHeight)`)
  const methodTitle = await waitForText(driver, '.method-head h2', 'the deferred method section')
  expect(
    methodTitle === 'The loop is the product.',
    `step 9: method heading was "${methodTitle}"`,
  )
  await clickButton(driver, 'Your four-finger reset')
  const pathTitle = await waitForText(driver, '.course > .hero h1', 'the reset path')
  expect(/Four fingers per hand/.test(pathTitle), `step 9: path title was "${pathTitle}"`)
  await waitFor(
    async () =>
      (await driver.evaluate<boolean>(
        `document.activeElement === document.querySelector('.course > .hero h1')`,
      ))
        ? true
        : null,
    'focus on the path heading',
  )
  const cards = await driver.evaluate<number>(
    `document.querySelectorAll('.path .lesson-card').length`,
  )
  expect(cards === 8, `step 9: path showed ${cards} cards`)
  const notes = await driver.evaluate<string[]>(
    `[...document.querySelectorAll('.dash-note')].map((node) => node.textContent.trim())`,
  )
  expect(notes[0] === 'Next up: The anchor.', `step 9: next note was "${notes[0]}"`)
  expect(
    notes[1] === 'Your key load appears after your first run.',
    `step 9: key note was "${notes[1]}"`,
  )

  await clickTarget(driver, '.path .lesson-card', 0)
  const pathIntro = await waitForText(driver, '.lesson-intro h1', 'the first path lesson')
  await clickTarget(driver, '.lesson-intro .ghost-btn')
  await waitForSelector(driver, '.path .lesson-card', 'the path after a lesson intro')
  await waitFor(
    async () =>
      (await driver.evaluate<boolean>(
        `document.activeElement === document.querySelector('.course > .hero h1')`,
      ))
        ? true
        : null,
    'focus back on the path heading',
  )

  // The course pass is two stars. Seed a one-star lesson and prove its card
  // stays open, still names the anchor as next, and reopens that lesson.
  const seededOneStar = await driver.evaluate<boolean>(`(() => {
    const raw = localStorage.getItem('keyflow.store.v1');
    if (!raw) return false;
    const doc = JSON.parse(raw);
    if (!doc || !doc.data) return false;
    doc.data.lessons = doc.data.lessons || {};
    doc.data.lessons['home-base'] = {
      stars: 1, bestWpm: 20, bestAccuracy: 99, attempts: 1, lastAt: Date.now(),
    };
    localStorage.setItem('keyflow.store.v1', JSON.stringify(doc));
    return true;
  })()`)
  expect(seededOneStar, 'step 9: could not seed the one-star lesson')
  await driver.goto(`${origin}/`)
  await waitForText(driver, '.hero h1', 'the course home with a one-star lesson')
  await clickButton(driver, 'Your four-finger reset')
  await waitForSelector(driver, '.path .lesson-card', 'the path with a one-star lesson')
  const oneStar = await driver.evaluate<{
    done: boolean
    doneLabel: boolean
    count: string
    total: string
    next: string
    passNote: string
    stars: string | null
  }>(`(() => {
    const card = document.querySelector('.path .lesson-card');
    const count = document.querySelector('.dash-level b');
    const total = document.querySelector('.dash-level span');
    const notes = document.querySelectorAll('.dash-note');
    const stars = card ? card.querySelector('.stars') : null;
    return {
      done: !!card && card.classList.contains('done'),
      doneLabel: !!card && !!card.querySelector('.sr-only'),
      count: count ? count.textContent.trim() : '',
      total: total ? total.textContent.trim() : '',
      next: notes[0] ? notes[0].textContent.trim() : '',
      passNote: notes[2] ? notes[2].textContent.trim() : '',
      stars: stars ? stars.getAttribute('aria-label') : null,
    };
  })()`)
  expect(!oneStar.done, 'step 9: a one-star lesson marked its card done')
  expect(!oneStar.doneLabel, 'step 9: a one-star card carried the Done label')
  expect(oneStar.count === '0', `step 9: progress count was "${oneStar.count}"`)
  expect(oneStar.total === 'of 8 cards', `step 9: progress total was "${oneStar.total}"`)
  expect(oneStar.next === 'Next up: The anchor.', `step 9: next note was "${oneStar.next}"`)
  expect(
    oneStar.passNote === 'Lesson cards need two stars, the same pass as the course.',
    `step 9: pass note was "${oneStar.passNote}"`,
  )
  expect(oneStar.stars === '1 of 3 stars', `step 9: card stars were "${oneStar.stars}"`)
  await clickTarget(driver, '.path .lesson-card', 0)
  const reopened = await waitForText(driver, '.lesson-intro h1', 'the one-star lesson intro')
  expect(reopened === 'The home base', `step 9: one-star card opened "${reopened}"`)
  await clickTarget(driver, '.lesson-intro .ghost-btn')
  await waitForSelector(driver, '.path .lesson-card', 'the path after the one-star lesson')

  // A pointer click right after a scroll can land before layout settles in
  // this harness; the first path card above already exercises real pointer
  // input. Drive the drill cards directly so the intent and view switch are
  // what this step asserts.
  const pathOpenNow = () =>
    driver.evaluate<boolean>(
      `/Four fingers per hand/.test(document.querySelector('.course > .hero h1')?.textContent || '')`,
    )
  const openCard = async (index: number) => {
    expect(await pathOpenNow(), `step 9: drill card ${index} is not on the reset path`)
    const clicked = await driver.evaluate<boolean>(`(() => {
      const card = document.querySelectorAll('.path .lesson-card')[${index}];
      if (!card) return false;
      card.click();
      return true;
    })()`)
    expect(clicked, `step 9: no path card at ${index}`)
    await waitForSelector(driver, '.code-card', 'a drill from the path')
  }
  const drillTitle = (title: string) =>
    waitFor(
      async () =>
        (await driver.evaluate<boolean>(
          `new RegExp(${JSON.stringify(title)}, 'i').test(document.body.textContent || '')`,
        ))
          ? true
          : null,
      `the ${title} drill`,
    )

  await openCard(4)
  await drillTitle('strict Shift drill')
  await clickButton(driver, 'Course')
  await waitFor(
    async () =>
      (await driver.evaluate<boolean>(
        `!!document.querySelector('.review-card') || !!document.querySelector('.path .lesson-card')`,
      ))
        ? true
        : null,
    'the course after the strict drill',
  )
  const pathStillOpen = await pathOpenNow()
  if (!pathStillOpen) {
    await clickButton(driver, 'Your four-finger reset')
    await waitForSelector(driver, '.path .lesson-card', 'the path for the bench card')
  }
  await openCard(6)
  await drillTitle('two-minute code bench')
  ok(
    '9 four-finger path',
    `course-home card opened ${cards} cards with heading focus and both progress notes; the deferred method "${methodTitle}" rendered after a scroll; "${pathIntro}" opened and returned focus to the path heading; a seeded one-star lesson left its card open at 0 of 8 with 1 of 3 stars and reopened "${reopened}"; strict and bench cards opened their drills`,
  )

  await driver.evaluate(`localStorage.clear()`)
}

// ---------------------------------------------------------------------------
// CLI.
// ---------------------------------------------------------------------------

const argv = process.argv.slice(2)
const flag = (name: string) => argv.includes(`--${name}`)
const option = (name: string): string | null => {
  const index = argv.indexOf(`--${name}`)
  return index >= 0 && argv[index + 1] ? argv[index + 1] : null
}

const engineName = (option('browser') ?? 'chromium').toLowerCase()
if (!['chromium', 'firefox', 'webkit'].includes(engineName)) {
  console.error(`acceptance: unknown browser "${engineName}" (use chromium, firefox or webkit)`)
  process.exit(2)
}
const engine = engineName as Engine

if (!flag('skip-build')) {
  const build = Bun.spawnSync(['bun', 'run', 'build'], { stdout: 'inherit', stderr: 'inherit' })
  if (build.exitCode !== 0) {
    console.error('acceptance: the production build failed')
    process.exit(1)
  }
}

const dist = resolve(process.cwd(), 'dist')
if (!existsSync(join(dist, 'index.html'))) {
  console.error('acceptance: dist/index.html is missing; run bun run build first')
  process.exit(1)
}

const server = startServer(dist)
const evidence: Evidence[] = []
let driver: Driver | null = null
let failure: string | null = null
const started = Date.now()

try {
  driver = engine === 'chromium' ? await chromiumDriver() : await playwrightDriver(engine)
  console.log(`acceptance: ${driver.name} ${driver.version} at ${viewport.width}x${viewport.height}`)
  console.log(`acceptance: production build from ${dist} (gzip 9)\n`)
  await runPath(driver, server.origin, evidence, {
    blockChunk: (name) => {
      server.state.blockChunk = name
    },
    notFound: () => server.state.notFound,
  })
  for (const entry of evidence) console.log(`ok   ${entry.step}\n     ${entry.detail}`)
} catch (error) {
  failure = error instanceof Error ? error.message : String(error)
  for (const entry of evidence) console.log(`ok   ${entry.step}`)
  console.log(`\nFAIL ${failure}`)
  if (driver) {
    console.log(`acceptance: page errors so far: ${driver.errors.join(' | ') || 'none'}`)
  }
} finally {
  server.stop()
  if (driver) await driver.close().catch((error) => console.error(`close: ${String(error)}`))
}

const report = {
  browser: driver?.name ?? engine,
  version: driver?.version ?? null,
  viewport,
  build: readFileSync(join(dist, 'index.html'), 'utf8').match(/assets\/index-[\w-]+\.js/)?.[0] ?? null,
  durationMs: Date.now() - started,
  passed: evidence.length,
  failure,
  steps: evidence,
  notFound: server.state.notFound,
}
if (flag('json')) console.log(JSON.stringify(report, null, 2))

console.log(
  `\nacceptance: ${evidence.length}/${TOTAL_STEPS} steps passed in ${engine} (${report.durationMs} ms)`,
)
process.exit(failure ? 1 : 0)
