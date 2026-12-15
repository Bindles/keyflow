/**
 * Keyflow K-05 perceived-speed harness. Not shipped: this file lives outside
 * the Vite entry, so none of it reaches `dist`.
 *
 * Browser transport, discovery, launch and cleanup live in
 * scripts/perf/browser.ts; the gzip-9 static server in scripts/perf/serve.ts.
 * Neither helper is shipped.
 *
 * Usage:
 *   bun scripts/perf.ts                  # build, then 5 runs
 *   bun scripts/perf.ts --skip-build     # reuse the current dist
 *   bun scripts/perf.ts --runs=3
 *   bun scripts/perf.ts --json           # machine-readable output only
 *   KF_BROWSER=/path/to/chrome.exe bun scripts/perf.ts
 *
 * The harness serves the production build from 127.0.0.1 with gzip level 9
 * (the same compression the guard budgets assume), launches a real Chromium
 * in headless mode, and applies the current Chrome DevTools presets through
 * CDP:
 *
 *   CPU     Emulation.setCPUThrottlingRate rate = 4
 *   network DevTools "Slow 4G" (front_end/core/sdk/NetworkManager.ts):
 *           latency 150 ms x 3.75 = 562.5 ms
 *           download 1.6 Mbit/s x .9 = 180,000 B/s
 *           upload 750 kbit/s x .9 = 84,375 B/s
 *
 * Each run starts with an empty origin and a fresh tab: cold load, first
 * navigation (lazy chunk, clicked without hover/focus warming), lesson intro,
 * lesson start, then 24 real key events measured to the DOM update and the
 * next frame; Event Timing separately reports input to next paint.
 */

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { arch as osArch, cpus, version as osVersion } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

import { Cdp, NetLog, closeTab, findBrowser, killBrowser, launchBrowser, openTab, removeDir, sleep } from './perf/browser'
import { startServer } from './perf/serve'

const root = process.cwd()
const dist = resolve(root, 'dist')
const argv = process.argv.slice(2)
const skipBuild = argv.includes('--skip-build')
const jsonOnly = argv.includes('--json')
const runsArg = argv.find((arg) => arg.startsWith('--runs='))
const RUNS = Math.min(20, Math.max(1, Number(runsArg?.slice('--runs='.length)) || 5))

const SLOW_4G = {
  offline: false,
  latency: 562.5,
  downloadThroughput: 180_000,
  uploadThroughput: 84_375,
  connectionType: 'cellular4g',
}
const CPU_RATE = 4
const VIEWPORT = { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false }

const INSTRUMENT = String.raw`
(() => {
  const kf = (window.__kf = {
    fcp: null,
    lcp: null,
    eventDurations: [],
    longTasks: [],
    mark: null,
  })
  // Keep every observer on __kf: an unrooted observer can be collected during
  // a long throttled load and lose its paint entries.
  try {
    kf.paintObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') kf.fcp = entry.startTime
      }
    })
    kf.paintObserver.observe({ type: 'paint', buffered: true })
  } catch {}
  try {
    kf.lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries()
      if (entries.length) kf.lcp = entries[entries.length - 1].startTime
    })
    kf.lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true })
  } catch {}
  try {
    kf.eventObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'keydown') kf.eventDurations.push(entry.duration)
      }
    })
    kf.eventObserver.observe({ type: 'event', buffered: true, durationThreshold: 16 })
  } catch {}
  try {
    kf.longTaskObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) kf.longTasks.push(entry.duration)
    })
    kf.longTaskObserver.observe({ type: 'longtask', buffered: true })
  } catch {}
})()
`

interface Mark {
  dom: number
  frame: number
}

interface Rep {
  cold: {
    wall: number
    ttfb: number | null
    fcp: number | null
    lcp: number | null
    dcl: number | null
    load: number | null
    bytes: number
    requests: number
    visibility: string
    paint: string[]
  }
  progress: Mark & { bytes: number; chunkBytes: number }
  intro: Mark & { bytes: number; chunkBytes: number }
  start: Mark & { bytes: number }
  typing: {
    typed: number
    samples: number
    dom: number[]
    frame: number[]
    events: number[]
    longTasks: number[]
  }
}

const SEED_STORE = JSON.stringify({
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

async function waitFor(cdp: Cdp, expression: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await cdp.evaluate<boolean>(expression)) return true
    await sleep(20)
  }
  return false
}

async function timedAction(
  cdp: Cdp,
  action: string,
  readySelector: string,
  timeoutMs = 25_000,
): Promise<Mark> {
  await cdp.evaluate(`(() => {
    const kf = window.__kf
    kf.mark = null
    const start = performance.now()
    let finished = false
    const observer = new MutationObserver(() => check())
    const check = () => {
      if (finished || !document.querySelector(${JSON.stringify(readySelector)})) return
      finished = true
      const dom = performance.now() - start
      requestAnimationFrame(() => {
        kf.mark = { dom, frame: performance.now() - start }
      })
      observer.disconnect()
    }
    observer.observe(document.documentElement, { childList: true, subtree: true })
    ;${action}
    check()
  })()`)
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const mark = await cdp.evaluate<Mark | null>('window.__kf?.mark ?? null')
    if (mark) return mark
    await sleep(15)
  }
  throw new Error(`timed out waiting for ${readySelector}`)
}

async function readColdTiming(cdp: Cdp): Promise<{
  ttfb: number | null
  dcl: number | null
  load: number | null
}> {
  return cdp.evaluate(`(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    return {
      ttfb: nav ? nav.responseStart : null,
      dcl: nav ? nav.domContentLoadedEventEnd : null,
      load: nav ? nav.loadEventEnd : null,
    }
  })()`)
}

function characterForCode(ch: string): string {
  if (ch === ' ') return 'Space'
  if (/[a-z0-9]/i.test(ch)) return `Key${ch.toUpperCase()}`
  if (ch === '.') return 'Period'
  if (ch === ',') return 'Comma'
  if (ch === "'") return 'Quote'
  if (ch === ';') return 'Semicolon'
  if (ch === '-') return 'Minus'
  return ''
}

async function typeKeys(cdp: Cdp, chars: string[]): Promise<void> {
  for (const ch of chars) {
    const virtualKey = ch === ' ' ? 32 : ch.toUpperCase().charCodeAt(0)
    const code = characterForCode(ch)
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: ch,
      code,
      text: ch,
      unmodifiedText: ch,
      windowsVirtualKeyCode: virtualKey,
      nativeVirtualKeyCode: virtualKey,
    })
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: ch,
      code,
      windowsVirtualKeyCode: virtualKey,
      nativeVirtualKeyCode: virtualKey,
    })
    await sleep(70)
  }
}

async function runRep(port: number, origin: string): Promise<Rep> {
  const tab = await openTab(port)
  const cdp = await Cdp.connect(tab.wsUrl)
  const net = new NetLog(cdp)
  try {
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Network.enable')
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT })
    await cdp.send('Emulation.setDeviceMetricsOverride', VIEWPORT)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE })
    try {
      await cdp.send('Network.emulateNetworkConditions', SLOW_4G)
    } catch {
      await cdp.send('Network.overrideNetworkState', SLOW_4G)
    }
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.clearBrowserCache')
    await cdp.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' })

    // 1. Cold load: empty origin, disabled cache, first navigation of the tab.
    net.reset()
    const loaded = cdp.once('Page.loadEventFired', 40_000)
    const started = performance.now()
    await cdp.send('Page.navigate', { url: `${origin}/` })
    await loaded
    const coldWall = performance.now() - started
    const visibility = await cdp.evaluate<string>('document.visibilityState')
    if (visibility !== 'visible') {
      throw new Error(
        `page visibility is ${visibility}; a hidden tab would distort rAF and typing numbers`,
      )
    }
    await sleep(300)
    // Paint can arrive after load when the first frame is produced. Poll for
    // up to 5 s instead of assuming the entry is missing.
    const paintTiming = await cdp.evaluate<{
      fcp: number | null
      lcp: number | null
      entries: string[]
    }>(`(async () => {
      const kf = window.__kf
      const until = performance.now() + 5000
      while (performance.now() < until) {
        const entries = performance.getEntriesByType('paint')
        if (entries.length > 0 && kf.lcp) break
        await new Promise((done) => setTimeout(done, 100))
      }
      const entries = performance.getEntriesByType('paint')
      const first = entries.find((entry) => entry.name === 'first-contentful-paint')
      return {
        fcp: (kf && kf.fcp) || (first ? first.startTime : null),
        lcp: kf ? kf.lcp : null,
        entries: entries.map((entry) => entry.name + '@' + Math.round(entry.startTime)),
      }
    })()`)
    if (paintTiming.fcp === null || paintTiming.lcp === null) {
      throw new Error(
        `FCP/LCP missing after 5 s (fcp=${paintTiming.fcp}, lcp=${paintTiming.lcp}, paint=${paintTiming.entries.join(', ') || 'none'})`,
      )
    }
    const navTiming = await readColdTiming(cdp)
    const cold = {
      wall: coldWall,
      ttfb: navTiming.ttfb,
      dcl: navTiming.dcl,
      load: navTiming.load,
      fcp: paintTiming.fcp,
      lcp: paintTiming.lcp,
      bytes: net.totalBytes,
      requests: net.finished,
      visibility,
      paint: paintTiming.entries,
    }

    // 2. Seed a valid plan so the course path exists. The reload is not timed.
    await cdp.evaluate(`localStorage.setItem('keyflow.store.v1', ${JSON.stringify(SEED_STORE)}); true`)
    const reloaded = cdp.once('Page.loadEventFired', 40_000)
    await cdp.send('Page.reload', { ignoreCache: true })
    await reloaded
    // The daily drill card also uses `.start-here`; the first-run card is the
    // one whose label says "Start here".
    const firstRunCard = `[...document.querySelectorAll('.start-here')].find((node) => (node.querySelector('.start-here-label')?.textContent || '').trim() === 'Start here')`
    if (!(await waitFor(cdp, `Boolean(${firstRunCard})`, 20_000))) {
      throw new Error('course dashboard did not render after seeding the plan')
    }

    // 3. First navigation: a programmatic click does not preload the chunk the
    // way hover/focus/pointerdown would, so this includes the lazy download.
    net.reset()
    const progress = await timedAction(
      cdp,
      `Array.from(document.querySelectorAll('.nav-btn')).find((button) => (button.textContent || '').trim() === 'Progress')?.click()`,
      '.empty',
    )
    const progressBytes = net.totalBytes
    const progressChunk = net.bytesFor('ProgressView')

    await timedAction(
      cdp,
      `Array.from(document.querySelectorAll('.nav-btn')).find((button) => (button.textContent || '').trim() === 'Course')?.click()`,
      '.start-here-go',
      10_000,
    )

    // 4. Lesson intro: first lesson card -> lesson chunk and intro screen.
    net.reset()
    const intro = await timedAction(cdp, `${firstRunCard}.click()`, '.lesson-intro .btn-primary')
    const introBytes = net.totalBytes
    const lessonChunk = net.bytesFor('LessonView')

    // 5. Lesson start: intro -> typing surface.
    net.reset()
    const start = await timedAction(
      cdp,
      `document.querySelector('.lesson-intro .btn-primary').click()`,
      '.lesson .code-text .ch',
    )
    const startBytes = net.totalBytes

    // 6. Typing: focus the surface, then dispatch real key events. The watcher
    // records keydown -> first .code-text mutation and -> next animation frame.
    if (!(await waitFor(cdp, `document.activeElement?.classList?.contains('code-card') ?? false`, 3_000))) {
      const point = await cdp.evaluate<{ x: number; y: number }>(`(() => {
        const el = document.querySelector('.code-card')
        const rect = el.getBoundingClientRect()
        return { x: rect.left + rect.width / 2, y: rect.top + Math.min(24, rect.height / 2) }
      })()`)
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x: point.x,
        y: point.y,
        button: 'left',
        clickCount: 1,
      })
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x: point.x,
        y: point.y,
        button: 'left',
        clickCount: 1,
      })
      if (!(await waitFor(cdp, `document.activeElement?.classList?.contains('code-card') ?? false`, 3_000))) {
        throw new Error('the typing surface did not take focus')
      }
    }

    await cdp.evaluate(`(() => {
      const kf = window.__kf
      kf.dom = []
      kf.frame = []
      kf.eventDurations = []
      kf.longTasks = []
      kf.typed = 0
      const surface = document.querySelector('.lesson .code-text')
      if (!surface) return false
      let downAt = 0
      let armed = false
      window.addEventListener('keydown', () => {
        downAt = performance.now()
        armed = true
        kf.typed += 1
      }, true)
      const observer = new MutationObserver(() => {
        if (!armed) return
        armed = false
        const domAt = performance.now()
        requestAnimationFrame(() => {
          kf.dom.push(domAt - downAt)
          kf.frame.push(performance.now() - downAt)
        })
      })
      observer.observe(surface, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
      return true
    })()`)

    const expected = await cdp.evaluate<string>(
      `Array.from(document.querySelectorAll('.lesson .code-text .ch'), (el) => el.textContent || '').join('')`,
    )
    const typeable = Array.from(expected)
      .filter((ch) => /[a-z0-9 ,.';\-]/.test(ch))
      .slice(0, 24)
    if (typeable.length < 8) throw new Error(`lesson text has too few typeable characters (${typeable.length})`)
    await typeKeys(cdp, typeable)
    await sleep(350)

    const typing = await cdp.evaluate<{
      dom: number[]
      frame: number[]
      typed: number
      events: number[]
      longTasks: number[]
    }>(`({
      dom: window.__kf.dom,
      frame: window.__kf.frame,
      typed: window.__kf.typed,
      events: window.__kf.eventDurations,
      longTasks: window.__kf.longTasks,
    })`)

    return {
      cold,
      progress: { ...progress, bytes: progressBytes, chunkBytes: progressChunk },
      intro: { ...intro, bytes: introBytes, chunkBytes: lessonChunk },
      start: { ...start, bytes: startBytes },
      typing: {
        typed: typing.typed,
        samples: typing.frame.length,
        dom: typing.dom,
        frame: typing.frame,
        events: typing.events,
        longTasks: typing.longTasks,
      },
    }
  } finally {
    cdp.close()
    await closeTab(port, tab.id)
  }
}

function median(values: number[]): number {
  if (values.length === 0) return Number.NaN
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function p95(values: number[]): number {
  if (values.length === 0) return Number.NaN
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]
}

function fmtMs(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? `${Math.round(value)} ms` : 'n/a'
}

function fmtBytes(value: number): string {
  return `${(value / 1024).toFixed(1)} kB`
}

function spread(values: number[]): string {
  if (values.length === 0) return 'n/a'
  const sorted = [...values].sort((a, b) => a - b)
  return `${Math.round(sorted[0])}–${Math.round(sorted[sorted.length - 1])} ms`
}

async function main(): Promise<void> {
  if (RUNS < 3) {
    console.warn('perf: fewer than 3 runs is a smoke test, not a baseline; use --runs=5')
  }

  if (!existsSync(join(dist, 'index.html'))) {
    throw new Error('dist/index.html is missing; run bun run build first')
  }
  if (!skipBuild) {
    if (!jsonOnly) console.log('Building the production bundle…')
    const build = Bun.spawnSync([process.execPath, 'run', 'build'], {
      cwd: root,
      stdout: jsonOnly ? 'ignore' : 'inherit',
      stderr: 'inherit',
    })
    if (build.exitCode !== 0) throw new Error('bun run build failed')
  }
  if (skipBuild) {
    console.warn('perf: --skip-build measures the existing dist; the build identity is for that dist')
  }

  // Record which build was measured, so a later before/after cannot compare
  // two different bundles by accident.
  const indexHtml = readFileSync(join(dist, 'index.html'), 'utf8')
  const entryFile = indexHtml.match(/src="([^"]+\.js)"/)?.[1] ?? ''
  const entryPath = entryFile ? join(dist, entryFile.replace(/^\.?\//, '')) : ''
  const buildIdentity = {
    indexHtmlSha256: createHash('sha256').update(indexHtml).digest('hex').slice(0, 12),
    entry: entryFile || 'unknown',
    entryGzipBytes:
      entryPath && existsSync(entryPath)
        ? gzipSync(readFileSync(entryPath), { level: 9 }).length
        : 0,
  }

  const server = startServer(dist)
  const origin = server.origin
  let launched: { pid: number; profileDir: string; port: number } | null = null
  let version = 'unknown Chromium'
  let browser: { path: string; channel: string } = { path: '', channel: 'unknown' }

  try {
    browser = findBrowser()
    launched = await launchBrowser(browser.path)
    const response = await fetch(`http://127.0.0.1:${launched.port}/json/version`)
    if (response.ok) {
      const info = (await response.json()) as { Browser?: string }
      version = info.Browser ?? version
    }

    const reps: Rep[] = []
    for (let index = 1; index <= RUNS; index += 1) {
      const rep = await runRep(launched.port, origin)
      reps.push(rep)
      if (!jsonOnly) {
        const coldFloor = (rep.cold.bytes / SLOW_4G.downloadThroughput) * 1000
        const suspicious = rep.cold.wall < coldFloor * 0.25 ? '  [check throttling]' : ''
        console.log(
          `run ${index}/${RUNS}  cold ${fmtMs(rep.cold.wall)} · nav ${fmtMs(rep.progress.frame)} · intro ${fmtMs(rep.intro.frame)} · start ${fmtMs(rep.start.frame)} · typing ${fmtMs(median(rep.typing.frame))} (${rep.typing.samples}/${rep.typing.typed} keys)${suspicious}`,
        )
      }
    }

    const summary = {
      coldWall: median(reps.map((rep) => rep.cold.wall)),
      coldFcp: median(reps.map((rep) => rep.cold.fcp ?? Number.NaN)),
      coldLcp: median(reps.map((rep) => rep.cold.lcp ?? Number.NaN)),
      coldLoad: median(reps.map((rep) => rep.cold.load ?? Number.NaN)),
      coldDcl: median(reps.map((rep) => rep.cold.dcl ?? Number.NaN)),
      coldTtfb: median(reps.map((rep) => rep.cold.ttfb ?? Number.NaN)),
      coldBytes: median(reps.map((rep) => rep.cold.bytes)),
      coldRequests: median(reps.map((rep) => rep.cold.requests)),
      progressFrame: median(reps.map((rep) => rep.progress.frame)),
      progressDom: median(reps.map((rep) => rep.progress.dom)),
      progressBytes: median(reps.map((rep) => rep.progress.bytes)),
      progressChunk: median(reps.map((rep) => rep.progress.chunkBytes)),
      introFrame: median(reps.map((rep) => rep.intro.frame)),
      introDom: median(reps.map((rep) => rep.intro.dom)),
      introBytes: median(reps.map((rep) => rep.intro.bytes)),
      introChunk: median(reps.map((rep) => rep.intro.chunkBytes)),
      startFrame: median(reps.map((rep) => rep.start.frame)),
      startDom: median(reps.map((rep) => rep.start.dom)),
      startBytes: median(reps.map((rep) => rep.start.bytes)),
      typingDom: median(reps.flatMap((rep) => rep.typing.dom)),
      typingFrame: median(reps.flatMap((rep) => rep.typing.frame)),
      typingFrameP95: p95(reps.flatMap((rep) => rep.typing.frame)),
      typingEvents: median(reps.flatMap((rep) => rep.typing.events)),
      typingSamples: reps.reduce((total, rep) => total + rep.typing.samples, 0),
      typingKeys: reps.reduce((total, rep) => total + rep.typing.typed, 0),
      longTasks: reps.reduce((total, rep) => total + rep.typing.longTasks.length, 0),
    }

    const environment = {
      date: new Date().toISOString(),
      browser: version,
      browserChannel: browser.channel,
      browserPath: browser.path,
      machine: {
        os: `${osVersion()} (${osArch()})`,
        cpu: cpus()[0]?.model ?? 'unknown',
        rendering: 'headless=new with --disable-gpu (software compositing)',
      },
      headless: true,
      cpuThrottle: `${CPU_RATE}x`,
      network: {
        preset: 'DevTools Slow 4G',
        latencyMs: SLOW_4G.latency,
        downloadBytesPerSecond: SLOW_4G.downloadThroughput,
        uploadBytesPerSecond: SLOW_4G.uploadThroughput,
      },
      viewport: VIEWPORT,
      build: {
        ...buildIdentity,
        command: 'production (vite build), served from 127.0.0.1 with gzip level 9',
      },
      cache: 'disabled and cleared; fresh tab and cleared origin per run',
      runs: RUNS,
      skipBuild,
    }

    if (!jsonOnly) {
      console.log('')
      console.log('Keyflow perceived-speed baseline (K-05)')
      console.log(`  browser    ${version}, headless=new, ${browser.channel}`)
      console.log(`  machine    ${cpus()[0]?.model ?? 'unknown CPU'}; ${osVersion()} ${osArch()}`)
      console.log(`  cpu        ${CPU_RATE}x throttle (Emulation.setCPUThrottlingRate)`)
      console.log(
        `  network    DevTools Slow 4G — ${SLOW_4G.latency} ms RTT, ${SLOW_4G.downloadThroughput} B/s down, ${SLOW_4G.uploadThroughput} B/s up`,
      )
      console.log(`  viewport   ${VIEWPORT.width}×${VIEWPORT.height}; no cache; production build`)
      console.log(`  runs       ${RUNS}`)
      console.log(
        `  build      ${buildIdentity.entry} · sha ${buildIdentity.indexHtmlSha256} · ${(buildIdentity.entryGzipBytes / 1024).toFixed(1)} kB entry gzip`,
      )
      console.log('')
      console.log(
        `  cold load             ${fmtMs(summary.coldWall).padEnd(9)} (${spread(reps.map((rep) => rep.cold.wall))})  FCP ${fmtMs(summary.coldFcp)} · LCP ${fmtMs(summary.coldLcp)} · load ${fmtMs(summary.coldLoad)}`,
      )
      console.log(
        `  cold transfer         ${fmtBytes(summary.coldBytes).padEnd(9)} (${Math.round(summary.coldRequests)} requests, encoded body)`,
      )
      console.log(
        `  first navigation      ${fmtMs(summary.progressFrame).padEnd(9)} (${spread(reps.map((rep) => rep.progress.frame))})  click→DOM ${fmtMs(summary.progressDom)} · lazy ${fmtBytes(summary.progressBytes)}`,
      )
      console.log(
        `  lesson intro          ${fmtMs(summary.introFrame).padEnd(9)} (${spread(reps.map((rep) => rep.intro.frame))})  click→DOM ${fmtMs(summary.introDom)} · lazy ${fmtBytes(summary.introBytes)}`,
      )
      console.log(
        `  lesson start          ${fmtMs(summary.startFrame).padEnd(9)} (${spread(reps.map((rep) => rep.start.frame))})  click→DOM ${fmtMs(summary.startDom)} · ${fmtBytes(summary.startBytes)}`,
      )
      console.log(
        `  typing key→frame      ${fmtMs(summary.typingFrame).padEnd(9)} (p95 ${fmtMs(summary.typingFrameP95)})  key→DOM ${fmtMs(summary.typingDom)} · event-timing ${fmtMs(summary.typingEvents)} · ${summary.typingSamples}/${summary.typingKeys} keys`,
      )
      console.log(`  typing long tasks     ${summary.longTasks} over 50 ms`)
      console.log('')
    }

    if (jsonOnly) console.log(JSON.stringify({ environment, summary, reps }, null, 2))
  } finally {
    if (launched) {
      killBrowser(launched.pid, launched.profileDir)
      if (!(await removeDir(launched.profileDir))) {
        console.warn(`perf: could not remove the temporary profile ${launched.profileDir}`)
      }
    }
    server.stop()
  }
}

try {
  await main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
