/**
 * Keyflow K-05 browser transport, discovery, launch and cleanup.
 * Not shipped; imported by scripts/perf.ts.
 */
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type Json = Record<string, unknown>

const BROWSER_ARGS = [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-sync',
  '--disable-extensions',
  '--disable-default-apps',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-client-side-phishing-detection',
  '--mute-audio',
  '--no-pings',
]

export const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

export class Cdp {
  private readonly socket: WebSocket
  private nextId = 0
  private readonly pending = new Map<
    number,
    { resolve: (value: Json) => void; reject: (error: Error) => void }
  >()
  private readonly listeners = new Map<string, Set<(params: Json) => void>>()
  private closed = false

  private constructor(socket: WebSocket) {
    this.socket = socket
    socket.addEventListener('message', (event) => {
      let text: string
      if (typeof event.data === 'string') text = event.data
      else if (event.data instanceof ArrayBuffer) text = new TextDecoder().decode(event.data)
      else text = String(event.data)
      if (!text) return
      const message = JSON.parse(text) as {
        id?: number
        method?: string
        params?: Json
        result?: Json
        error?: { message?: string }
      }
      if (typeof message.id === 'number') {
        const call = this.pending.get(message.id)
        if (!call) return
        this.pending.delete(message.id)
        if (message.error) call.reject(new Error(message.error.message ?? 'CDP error'))
        else call.resolve(message.result ?? {})
        return
      }
      if (!message.method) return
      const handlers = this.listeners.get(message.method)
      if (handlers) for (const handler of handlers) handler(message.params ?? {})
    })
    socket.addEventListener('close', () => {
      this.closed = true
      for (const [, call] of this.pending) call.reject(new Error('CDP socket closed'))
      this.pending.clear()
    })
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((resolveConnection, reject) => {
      const socket = new WebSocket(url)
      const timer = setTimeout(() => reject(new Error(`timed out connecting to ${url}`)), 10_000)
      socket.addEventListener(
        'open',
        () => {
          clearTimeout(timer)
          resolveConnection(new Cdp(socket))
        },
        { once: true },
      )
      socket.addEventListener(
        'error',
        () => {
          clearTimeout(timer)
          reject(new Error(`could not connect to ${url}`))
        },
        { once: true },
      )
    })
  }

  send<T extends Json = Json>(method: string, params: Json = {}): Promise<T> {
    if (this.closed) return Promise.reject(new Error(`CDP closed before ${method}`))
    const id = ++this.nextId
    return new Promise<T>((resolveCall, reject) => {
      this.pending.set(id, {
        resolve: (value) => resolveCall(value as T),
        reject,
      })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  on(method: string, handler: (params: Json) => void): () => void {
    let handlers = this.listeners.get(method)
    if (!handlers) {
      handlers = new Set()
      this.listeners.set(method, handlers)
    }
    handlers.add(handler)
    return () => handlers?.delete(handler)
  }

  once(method: string, timeoutMs: number): Promise<Json> {
    return new Promise((resolveEvent, reject) => {
      const timer = setTimeout(() => {
        off()
        reject(new Error(`timed out waiting for ${method}`))
      }, timeoutMs)
      const off = this.on(method, (params) => {
        clearTimeout(timer)
        off()
        resolveEvent(params)
      })
    })
  }

  async evaluate<T>(expression: string): Promise<T> {
    const response = await this.send<{
      result?: { value?: T }
      exceptionDetails?: { text?: string; exception?: { description?: string } }
    }>('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (response.exceptionDetails) {
      const detail =
        response.exceptionDetails.exception?.description ?? response.exceptionDetails.text
      throw new Error(
        `page evaluation failed: ${detail ?? 'unknown'}\n  expression: ${expression.slice(0, 300)}`,
      )
    }
    return response.result?.value as T
  }

  close(): void {
    try {
      this.socket.close()
    } catch {
      /* already closed */
    }
  }
}

export class NetLog {
  private readonly urls = new Map<string, string>()
  private readonly sizes = new Map<string, number>()
  totalBytes = 0
  finished = 0

  constructor(cdp: Cdp) {
    cdp.on('Network.requestWillBeSent', (params) => {
      const request = params.request as Json | undefined
      this.urls.set(String(params.requestId), String(request?.url ?? ''))
    })
    cdp.on('Network.loadingFinished', (params) => {
      const id = String(params.requestId)
      const size = Number(params.encodedDataLength ?? 0)
      this.sizes.set(id, (this.sizes.get(id) ?? 0) + size)
      this.totalBytes += size
      this.finished += 1
    })
  }

  reset(): void {
    this.urls.clear()
    this.sizes.clear()
    this.totalBytes = 0
    this.finished = 0
  }

  bytesFor(fragment: string): number {
    let total = 0
    for (const [id, url] of this.urls) {
      if (url.includes(fragment)) total += this.sizes.get(id) ?? 0
    }
    return total
  }
}

function safeReaddir(path: string): string[] {
  try {
    return readdirSync(path)
  } catch {
    return []
  }
}

export function findBrowser(): { path: string; channel: string } {
  const explicit = process.env.KF_BROWSER
  if (explicit) {
    if (!existsSync(explicit)) throw new Error(`KF_BROWSER does not exist: ${explicit}`)
    return { path: explicit, channel: 'custom (KF_BROWSER)' }
  }
  const programFiles = process.env.ProgramFiles ?? 'C:/Program Files'
  const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)'
  const localAppData = process.env.LOCALAPPDATA ?? ''
  const candidates: { path: string; channel: string }[] = []
  const add = (path: string, channel: string) => candidates.push({ path, channel })

  // Prefer Chrome, then Edge, then any Chromium. The request names Chrome;
  // Edge is the documented fallback because it shares Chromium and the CDP
  // throttling presets. The channel is recorded in the report.
  add(join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'), 'Chrome')
  add(join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'), 'Chrome')
  if (localAppData) {
    add(join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'), 'Chrome')
    add(join(localAppData, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), 'Edge')
  }
  add(join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), 'Edge')
  add(join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), 'Edge')
  // Playwright's browser cache ships a plain Chromium; useful when neither
  // Chrome nor Edge is installed on the machine.
  const playwright = localAppData ? join(localAppData, 'ms-playwright') : ''
  if (playwright) {
    for (const name of safeReaddir(playwright).filter((entry) => entry.startsWith('chromium-')).sort().reverse()) {
      add(join(playwright, name, 'chrome-win64', 'chrome.exe'), 'Chromium (Playwright cache)')
      add(join(playwright, name, 'chrome-win', 'chrome.exe'), 'Chromium (Playwright cache)')
    }
  }

  const versionParts = (value: string) =>
    value.split('.').map((part) => Number(part)).filter((part) => Number.isFinite(part))
  const newestFirst = (a: string, b: string) => {
    const left = versionParts(a)
    const right = versionParts(b)
    for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
      const diff = (right[index] ?? 0) - (left[index] ?? 0)
      if (diff !== 0) return diff
    }
    return 0
  }
  for (const base of [programFiles, programFilesX86]) {
    for (const version of safeReaddir(join(base, 'Microsoft', 'EdgeCore')).sort(newestFirst)) {
      add(join(base, 'Microsoft', 'EdgeCore', version, 'msedge.exe'), `Edge ${version} (EdgeCore)`)
    }
  }
  add('/usr/bin/google-chrome', 'Chrome')
  add('/usr/bin/chromium', 'Chromium')
  add('/usr/bin/chromium-browser', 'Chromium')

  const found = candidates.find((candidate) => existsSync(candidate.path))
  if (!found) {
    throw new Error(
      'No Chrome/Edge binary found. Install one or set KF_BROWSER to chrome.exe / msedge.exe.',
    )
  }
  return found
}

export function killBrowser(pid: number, profileDir: string): void {
  if (process.platform === 'win32') {
    // Edge's launcher hands off to a broker and exits 0; the real browser is
    // found by its profile path, not by the launcher pid.
    const pattern = profileDir.replace(/'/g, "''")
    const script = `Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'msedge.exe' -or $_.Name -eq 'chrome.exe' -or $_.Name -eq 'chromium.exe') -and $null -ne $_.CommandLine -and $_.CommandLine -like '*${pattern}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`
    try {
      Bun.spawnSync(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
        stdout: 'ignore',
        stderr: 'ignore',
      })
    } catch {
      /* best effort */
    }
    return
  }
  if (!pid) return
  // POSIX: the browser is spawned detached, so -pid is its process group.
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    try {
      process.kill(pid, 'SIGKILL')
    } catch {
      /* best effort */
    }
  }
}

export async function removeDir(path: string): Promise<boolean> {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      rmSync(path, { recursive: true, force: true })
      return true
    } catch {
      await sleep(200)
    }
  }
  return false
}

export async function launchBrowser(browser: string): Promise<{
  pid: number
  profileDir: string
  port: number
}> {
  const profileDir = mkdtempSync(join(tmpdir(), 'keyflow-perf-'))
  const logPath = join(profileDir, 'browser.log')
  const logFd = openSync(logPath, 'w')
  // Redirect to a file, never a pipe: Edge logs its first-run setup, and a
  // full pipe buffer would stall the browser before DevTools starts.
  const child = Bun.spawn(
    [browser, ...BROWSER_ARGS, `--user-data-dir=${profileDir}`, `--remote-debugging-port=0`, 'about:blank'],
    { stdout: logFd, stderr: logFd, detached: process.platform !== 'win32' },
  )
  closeSync(logFd)
  const portFile = join(profileDir, 'DevToolsActivePort')
  const deadline = Date.now() + 60_000
  let port = 0
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const text = readFileSync(portFile, 'utf8')
      const value = Number(text.split(/\r?\n/)[0])
      if (Number.isFinite(value) && value > 0) {
        port = value
        break
      }
    }
    // The launcher may exit 0 as soon as it hands off; keep polling for the
    // port until the deadline instead of treating that as a failure.
    await sleep(50)
  }
  if (!port) {
    let detail = ''
    try {
      detail = readFileSync(logPath, 'utf8')
    } catch {
      /* ignore */
    }
    killBrowser(child.pid, profileDir)
    if (!(await removeDir(profileDir))) {
      console.warn(`perf: could not remove the temporary profile ${profileDir}`)
    }
    throw new Error(
      `browser did not expose the DevTools port within 60 s.${detail ? `\n${detail.slice(-2000)}` : ''}`,
    )
  }
  return { pid: child.pid, profileDir, port }
}

export async function openTab(port: number): Promise<{ id: string; wsUrl: string }> {
  const url = `http://127.0.0.1:${port}/json/new?about:blank`
  let response = await fetch(url, { method: 'PUT' })
  if (!response.ok) response = await fetch(url)
  if (!response.ok) throw new Error(`could not open a tab: HTTP ${response.status}`)
  const target = (await response.json()) as { id?: string; webSocketDebuggerUrl?: string }
  if (!target.id || !target.webSocketDebuggerUrl) throw new Error('tab target is incomplete')
  return { id: target.id, wsUrl: target.webSocketDebuggerUrl }
}

export async function closeTab(port: number, id: string): Promise<void> {
  try {
    await fetch(`http://127.0.0.1:${port}/json/close/${id}`)
  } catch {
    /* best effort */
  }
}
