/**
 * Keyflow launch video: one lesson, no audio, under 30 seconds.
 *
 * Serves the production `dist` (gzip 9), seeds a small local store, drives
 * headless Chromium over CDP (no extra package) and records the real screen
 * with `Page.startScreencast`. Each captured frame keeps its own timestamp, so
 * the finished file runs at the speed it happened. There is no cursor overlay
 * and no editing: the frames are the app.
 *
 * The frames are encoded with the ffmpeg that Playwright left in its cache
 * (`%LOCALAPPDATA%\ms-playwright\ffmpeg-*\ffmpeg-win64.exe`). That build has
 * only the VP9 encoder, so the output is WebM. An H.264/MP4 copy needs an
 * ffmpeg with libx264; the script prints the command when it cannot find one.
 *
 *   bun run build && bun run video
 *
 * Not shipped; not in tsconfig's include set. The page driver mirrors
 * `scripts/screenshots.ts`; keep the two in step.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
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
const mediaDir = resolve(process.cwd(), 'docs/media')
const output = join(mediaDir, 'keyflow-lesson.webm')
const limitSeconds = 30

// ---------------------------------------------------------------------------
// Demo store: a reader three lessons into Foundations, so the course path shows
// history and the next lesson is the one we type.
// ---------------------------------------------------------------------------

function dayKey(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() - offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`
}

function demoStore() {
  const now = Date.now()
  const day = 86_400_000
  const done = [
    { id: 'home-base', offset: 4, wpm: 31, accuracy: 100 },
    { id: 'home-row', offset: 3, wpm: 33, accuracy: 99 },
    { id: 'home-words', offset: 2, wpm: 34, accuracy: 98 },
    { id: 'top-row', offset: 1, wpm: 36, accuracy: 97 },
  ]
  return {
    version: 2,
    data: {
      results: done.map((entry, index) => ({
        id: `demo-lesson-${index + 1}`,
        at: now - entry.offset * day + 1_800_000,
        lang: 'lesson',
        snippet: 'the home row',
        wpm: entry.wpm,
        raw: entry.wpm + 4,
        accuracy: entry.accuracy,
        consistency: 84,
        seconds: 34,
        chars: 186,
        errors: entry.accuracy === 100 ? 0 : 2,
        timeline: Array.from({ length: 24 }, (_, step) => Math.round(entry.wpm - 5 + step * 0.4)),
      })),
      keys: {
        a: { hits: 96, misses: 1, ms: 11_400 },
        s: { hits: 88, misses: 1, ms: 10_500 },
        d: { hits: 84, misses: 0, ms: 9_900 },
        f: { hits: 92, misses: 1, ms: 10_800 },
        j: { hits: 87, misses: 1, ms: 10_300 },
        k: { hits: 81, misses: 0, ms: 9_600 },
        l: { hits: 74, misses: 2, ms: 9_100 },
        ' ': { hits: 142, misses: 1, ms: 12_000 },
      },
      lessons: Object.fromEntries(
        done.map((entry) => [
          entry.id,
          {
            stars: 3,
            bestWpm: entry.wpm,
            bestAccuracy: entry.accuracy,
            attempts: 2,
            lastAt: now - entry.offset * day,
          },
        ]),
      ),
      profile: {
        experience: 'some',
        fingers: 'some',
        dailyGoal: 20,
        guide: true,
        baseline: { wpm: 29, accuracy: 96, at: now - 4 * day },
      },
      activity: [0, 1, 2, 3].map((offset) => ({
        day: dayKey(offset),
        xp: [40, 55, 65, 50][offset],
        minutes: [6, 8, 9, 7][offset],
      })),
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
// Static gzip server for dist (same shape as scripts/screenshots.ts).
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
// Page driver.
// ---------------------------------------------------------------------------

async function waitFor<T>(
  check: () => Promise<T | null | false | undefined>,
  label: string,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const value = await check()
      if (value) return value as T
    } catch {
      /* retry */
    }
    await sleep(50)
  }
  throw new Error(`timed out waiting for ${label}`)
}

function makeDriver(cdp: Cdp) {
  const evaluate = <T>(expression: string) => cdp.evaluate<T>(expression)
  const clickAt = async (x: number, y: number) => {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  }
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

  return {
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
// Encoder discovery. Playwright's ffmpeg build ships no H.264.
// ---------------------------------------------------------------------------

function findFfmpeg(): string | null {
  const explicit = process.env.KF_FFMPEG
  if (explicit && existsSync(explicit)) return explicit
  const localAppData = process.env.LOCALAPPDATA ?? ''
  const roots = [localAppData ? join(localAppData, 'ms-playwright') : ''].filter(Boolean)
  for (const root of roots) {
    let names: string[] = []
    try {
      names = readdirSync(root).filter((name) => name.startsWith('ffmpeg-')).sort().reverse()
    } catch {
      continue
    }
    for (const name of names) {
      for (const binary of ['ffmpeg-win64.exe', 'ffmpeg-win32.exe', 'ffmpeg.exe']) {
        const candidate = join(root, name, binary)
        if (existsSync(candidate)) return candidate
      }
    }
  }
  // Last resort: PATH. Bun.which returns null when the tool is missing.
  return Bun.which('ffmpeg')
}

// ---------------------------------------------------------------------------
// Record.
// ---------------------------------------------------------------------------

const dist = resolve(process.cwd(), 'dist')
if (!existsSync(join(dist, 'index.html'))) {
  console.error('video: dist/index.html is missing; run bun run build first')
  process.exit(1)
}
const ffmpeg = findFfmpeg()
if (!ffmpeg) {
  console.error(
    'video: no ffmpeg found. Set KF_FFMPEG to an ffmpeg binary, or install one.',
  )
  process.exit(1)
}
mkdirSync(mediaDir, { recursive: true })

const server = startServer(dist)
const found = findBrowser()
const { pid, profileDir, port } = await launchBrowser(found.path)
const tab = await openTab(port)
const cdp = await Cdp.connect(tab.wsUrl)
const page = makeDriver(cdp)
const framesDir = mkdtempSync(join(tmpdir(), 'keyflow-video-'))
const frames: { file: string; ts: number }[] = []
const failures: string[] = []
let frameIndex = 0
let firstFrameWall = 0
let stopWall = 0

cdp.on('Runtime.exceptionThrown', (params) => {
  const details = params.exceptionDetails as { text?: string } | undefined
  failures.push(String(details?.text ?? 'page exception'))
})
cdp.on('Page.screencastFrame', (params) => {
  const data = String(params.data ?? '')
  const sessionId = Number(params.sessionId ?? 0)
  const metadata = (params.metadata ?? {}) as { timestamp?: number }
  const file = join(framesDir, `f${String(frameIndex).padStart(5, '0')}.jpg`)
  frameIndex += 1
  if (data) {
    writeFileSync(file, Buffer.from(data, 'base64'))
    frames.push({ file, ts: Number(metadata.timestamp ?? 0) })
    if (!firstFrameWall) firstFrameWall = Date.now()
  }
  void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
})

let lessonText = ''
try {
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    ...viewport,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: seedScript })
  console.log(`video: ${found.channel} at ${viewport.width}x${viewport.height}`)

  await cdp.send('Page.navigate', { url: `${server.origin}/` })
  await page.waitSelector('.course-dash', 'the course dashboard')
  await sleep(500)

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 78,
    maxWidth: viewport.width,
    maxHeight: viewport.height,
    everyNthFrame: 1,
  })

  // Course home: the path with three finished lessons.
  await sleep(1_400)
  await page.click('.track-tab', 0)
  await sleep(600)
  // Foundations: the first four lessons are done, so the fifth (top-row words)
  // is open. It has real words, so the live speed reads like a person typing
  // rather than the 100+ WPM a two-letter drill reports.
  await page.click('.lesson-card', 4)
  await page.waitSelector('.lesson-intro', 'the lesson intro')
  await sleep(1_400)

  await page.click('.lesson-intro .btn-primary')
  await page.waitSelector('.code-card', 'the typing surface')
  await sleep(500)
  await page.click('.code-card')
  await sleep(250)

  const code = await page.evaluate<string | null>(
    `(() => { const node = document.querySelector('.code-card .code-text');
      return node ? node.textContent : null })()`,
  )
  if (!code || code.length < 20) throw new Error('no lesson text to type')
  lessonText = code
  // Keep the typing segment near 12 s however long the lesson is, and vary the
  // gaps. Evenly spaced keys look like a machine; people breathe.
  const delay = Math.max(55, Math.min(120, Math.floor(12_000 / code.length)))
  console.log(`video: lesson text ${code.length} chars, about ${delay} ms per key`)

  for (let index = 0; index < code.length; index += 1) {
    await page.press(code[index])
    const jitter = Math.floor(Math.random() * 45)
    const breath = Math.random() < 0.08 ? 170 : 0
    await sleep(delay + jitter + breath)
  }

  // The result screen is the payoff, so the clip ends there. Put it back at the
  // top and drop the focus ring the course left on the result card.
  await page.waitSelector('.result .result-headline', 'the lesson result')
  await page.evaluate(
    `(() => { window.scrollTo(0, 0);
      const active = document.activeElement;
      if (active && active !== document.body && typeof active.blur === 'function') active.blur(); })()`,
  )
  await sleep(700)
  await sleep(3_400)
  stopWall = Date.now()
  await cdp.send('Page.stopScreencast')
} catch (error) {
  console.error(`video: FAIL ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  try {
    await cdp.send('Page.stopScreencast')
  } catch {
    /* already stopped */
  }
  server.stop()
  await closeTab(port, tab.id)
  cdp.close()
  killBrowser(pid, profileDir)
  if (!(await removeDir(profileDir))) console.warn(`video: could not remove ${profileDir}`)
}

if (process.exitCode) {
  rmSync(framesDir, { recursive: true, force: true })
} else if (frames.length < 5) {
  console.error(`video: only ${frames.length} frame(s) captured`)
  process.exitCode = 1
  rmSync(framesDir, { recursive: true, force: true })
} else {
  // Screencast frames arrive only when the screen changes, each with its own
  // timestamp. This ffmpeg build has no concat demuxer and no pipe: protocol
  // either, so rebuild the clip as a fixed-rate JPEG stream and read it with
  // the image2pipe demuxer from a named file.
  //
  // Each frame covers the time from its own timestamp to the next one, mapped
  // onto whole output frames: copies = round(end * fps) - round(start * fps).
  // Do not clamp a short frame to one output frame — during animations the
  // screencast runs faster than the output rate and the clip would stretch.
  const fps = 25
  const first = frames[0].ts
  const seconds = frames.map((frame) => frame.ts - first)
  // Hold the last frame (the result screen) until recording stopped, not just
  // until the last thing that changed pixels.
  const wallTotal = firstFrameWall && stopWall ? (stopWall - firstFrameWall) / 1000 : 0
  const total = Math.max(seconds[seconds.length - 1], wallTotal)
  const stream: Buffer[] = []
  let pushed = 0
  for (let index = 0; index < frames.length; index += 1) {
    const end = seconds[index + 1] ?? total
    const target = Math.max(1, Math.round(end * fps))
    const bytes = readFileSync(frames[index].file)
    while (pushed < target) {
      stream.push(bytes)
      pushed += 1
    }
  }
  const duration = pushed / fps
  const streamPath = join(framesDir, 'stream.mjpeg')
  writeFileSync(streamPath, Buffer.concat(stream))

  const run = Bun.spawnSync(
    [
      ffmpeg,
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'mjpeg',
      '-i',
      streamPath,
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-b:v',
      '0',
      '-crf',
      '34',
      '-row-mt',
      '1',
      '-cpu-used',
      '2',
      '-pix_fmt',
      'yuv420p',
      output,
    ],
  )
  const log = `${run.stdout?.toString() ?? ''}${run.stderr?.toString() ?? ''}`.trim()
  rmSync(framesDir, { recursive: true, force: true })
  if (run.exitCode !== 0 || !existsSync(output)) {
    console.error(`video: encode failed (exit ${run.exitCode})${log ? `\n${log}` : ''}`)
    process.exitCode = 1
  } else {
    const bytes = statSync(output).size
    console.log(
      `video: ${frames.length} captures held at ${fps} fps, ${duration.toFixed(1)} s, ${(bytes / 1024).toFixed(0)} kB, no audio`,
    )
    console.log(`video: ${output}`)
    console.log(`video: lesson text — ${lessonText.replace(/\n/g, ' / ').slice(0, 90)}`)
    if (duration > limitSeconds) {
      console.error(`video: ${duration.toFixed(1)} s is over the ${limitSeconds} s limit`)
      process.exitCode = 1
    }
    console.log(
      'video: this ffmpeg has no libx264. For an H.264 copy: ffmpeg -i ' +
        'docs/media/keyflow-lesson.webm -c:v libx264 -crf 20 -pix_fmt yuv420p -an keyflow-lesson.mp4',
    )
  }
}
if (failures.length) console.log(`video: page errors: ${failures.join(' | ')}`)
