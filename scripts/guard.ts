import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const dist = join(root, 'dist')
const issues: string[] = []
const KiB = 1024
const fmt = (bytes: number) => `${(bytes / KiB).toFixed(1)} kB gzip`
const gz = (path: string) => gzipSync(readFileSync(path), { level: 9 }).length

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

const ALLOWED_DEPS = new Set(['react', 'react-dom'])
const LOCAL_STORAGE_FILES = new Set(['src/lib/storage.ts', 'src/lib/impact.ts'])
const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs)$/

const scriptKind = (file: string) =>
  file.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : file.endsWith('.jsx')
      ? ts.ScriptKind.JSX
      : file.endsWith('.ts')
        ? ts.ScriptKind.TS
        : ts.ScriptKind.JS

function importedSpecifiers(text: string, file: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file))
  const specs: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        specs.push(node.moduleSpecifier.text)
      }
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      if (ts.isStringLiteral(node.moduleReference.expression)) {
        specs.push(node.moduleReference.expression.text)
      }
    } else if (ts.isCallExpression(node)) {
      const first = node.arguments[0]
      const dynamic = node.expression.kind === ts.SyntaxKind.ImportKeyword
      const commonjs = ts.isIdentifier(node.expression) && node.expression.text === 'require'
      const literal =
        first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))
      if ((dynamic || commonjs) && literal) specs.push(first.text)
      else if (dynamic && first && ts.isTemplateExpression(first)) specs.push('<dynamic>')
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return specs
}

const packageOf = (spec: string) =>
  spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]
const disallowedSpecifiers = (text: string, file = 'probe.ts') =>
  importedSpecifiers(text, file).filter((spec) => {
    if (spec.startsWith('.') || spec.startsWith('/')) return false
    return !ALLOWED_DEPS.has(packageOf(spec))
  })

function networkCalls(text: string, file: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file))
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      if (
        (ts.isIdentifier(node.expression) && node.expression.text === 'fetch') ||
        (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'fetch')
      ) {
        found.push('fetch')
      }
      if (
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'sendBeacon'
      ) {
        found.push('sendBeacon')
      }
    }
    if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ['WebSocket', 'EventSource', 'XMLHttpRequest'].includes(node.expression.text)
    ) {
      found.push(node.expression.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function remoteCssIssues(text: string): string[] {
  const found: string[] = []
  if (/fonts\.(googleapis|gstatic)\.com|@import\s+(?:url\()?['"]?(?:(?:https?:)?\/\/)/i.test(text)) {
    found.push('remote fonts or remote CSS imports')
  }
  if (/url\(\s*['"]?(?:(?:https?:)?\/\/)/i.test(text)) found.push('remote CSS url()')
  if (/@font-face[\s\S]*?(?:(?:https?:)?\/\/)/i.test(text)) found.push('remote @font-face')
  return found
}

function remoteIndexIssues(text: string): string[] {
  const found: string[] = []
  if (/fonts\.(googleapis|gstatic)/i.test(text)) found.push('remote fonts')
  if (/(?:src|href)\s*=\s*["'](?:(?:https?:)?\/\/)/i.test(text)) found.push('remote assets')
  return found
}

// The guard tests itself: if a scanner loses a form, the gate fails here.
const importProbes: [string, number][] = [
  [`import 'heavy'`, 1],
  [`import { x } from 'heavy'`, 1],
  [`export * from 'heavy'`, 1],
  [`import('heavy')`, 1],
  [`import(\`heavy\`)`, 1],
  [`const load = () => import(\`./\${name}\`)`, 1],
  [`const load = () => import('heavy')`, 1],
  [`const x = require('heavy')`, 1],
  [`import { useState } from 'react'`, 0],
  [`import type { ReactNode } from 'react-dom'`, 0],
  [`const lesson = "import 'heavy'"`, 0],
  [`const lesson = "export * from 'heavy'"`, 0],
]
for (const [source, expected] of importProbes) {
  const actual = disallowedSpecifiers(source).length
  if (actual !== expected) {
    issues.push(`guard self-test: expected ${expected} disallowed import(s), got ${actual}`)
  }
}

const networkProbes: [string, number][] = [
  [`fetch('/api')`, 1],
  [`window.fetch('/api')`, 1],
  [`new WebSocket('wss://example.com')`, 1],
  [`navigator.sendBeacon('/x')`, 1],
  [`const lesson = "fetch('/api')"`, 0],
]
for (const [source, expected] of networkProbes) {
  const actual = networkCalls(source, 'probe.ts').length
  if (actual !== expected) {
    issues.push(`guard self-test: expected ${expected} network call(s), got ${actual}`)
  }
}

const remoteCssProbes: [string, number][] = [
  [`@import "//cdn.example.com/x.css";`, 1],
  [`a { background: url(https://cdn.example.com/a.png); }`, 1],
  [`@font-face { src: url(//cdn.example.com/a.woff2); }`, 2],
  [`.local { background: url(/a.png); }`, 0],
]
for (const [source, expected] of remoteCssProbes) {
  const actual = remoteCssIssues(source).length
  if (actual !== expected) {
    issues.push(`guard self-test: expected ${expected} remote CSS issue(s), got ${actual}`)
  }
}

if (!SOURCE_EXT.test('probe.js') || !SOURCE_EXT.test('probe.mjs') || SOURCE_EXT.test('probe.css')) {
  issues.push('guard self-test: source extension filter is wrong')
}

const fixtureDir = join(root, 'scripts', 'fixtures')
const badFixture = readFileSync(join(fixtureDir, 'guard-bad.js'), 'utf8')
const goodFixture = readFileSync(join(fixtureDir, 'guard-good.js'), 'utf8')
const remoteFixture = readFileSync(join(fixtureDir, 'guard-remote.css'), 'utf8')
if (disallowedSpecifiers(badFixture, 'guard-bad.js').length !== 4) {
  issues.push('guard fixture: guard-bad.js should have 4 rejected imports')
}
if (networkCalls(badFixture, 'guard-bad.js').length !== 1) {
  issues.push('guard fixture: guard-bad.js should have 1 network call')
}
if (disallowedSpecifiers(goodFixture, 'guard-good.js').length !== 0) {
  issues.push('guard fixture: guard-good.js should have 0 rejected imports')
}
if (networkCalls(goodFixture, 'guard-good.js').length !== 0) {
  issues.push('guard fixture: guard-good.js should have 0 network calls')
}
if (remoteCssIssues(remoteFixture).length !== 3) {
  issues.push('guard fixture: guard-remote.css should have 3 remote issues')
}

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies?: Record<string, string>
}
for (const dep of Object.keys(pkg.dependencies ?? {})) {
  if (!ALLOWED_DEPS.has(dep)) issues.push(`runtime dependency "${dep}" is not on the allowlist`)
}

for (const file of walk(join(root, 'src'))) {
  if (!SOURCE_EXT.test(file) && !file.endsWith('.css')) continue
  const rel = relative(root, file).replaceAll('\\', '/')
  const text = readFileSync(file, 'utf8')

  if (text.includes('dangerouslySetInnerHTML')) issues.push(`${rel}: dangerouslySetInnerHTML is banned`)
  if (/\binnerHTML\s*=/.test(text)) issues.push(`${rel}: innerHTML writes are banned`)
  if (/\beval\s*\(/.test(text)) issues.push(`${rel}: eval is banned`)
  if (/\bnew\s+Function\b/.test(text)) issues.push(`${rel}: new Function is banned`)
  if (!LOCAL_STORAGE_FILES.has(rel) && /\blocalStorage\s*\./.test(text)) {
    issues.push(`${rel}: localStorage belongs in storage.ts or impact.ts`)
  }
  if (file.endsWith('.css') && /backdrop-filter/.test(text)) {
    issues.push(`${rel}: backdrop-filter is banned; it repaints a sticky layer`)
  }
  if (file.endsWith('.css')) {
    for (const issue of remoteCssIssues(text)) issues.push(`${rel}: ${issue} is banned`)
  }

  // Parse imports with the TypeScript AST: catches side-effect, dynamic and
  // CommonJS imports while ignoring import-like text inside lesson strings.
  if (SOURCE_EXT.test(file)) {
    for (const spec of importedSpecifiers(text, file)) {
      if (spec.startsWith('.') || spec.startsWith('/')) continue
      const pkg = packageOf(spec)
      if (!ALLOWED_DEPS.has(pkg)) {
        issues.push(`${rel}: imports "${spec}" but ${pkg} is not an allowed runtime dependency`)
      }
    }
    for (const api of networkCalls(text, file)) {
      issues.push(`${rel}: runtime network API "${api}" is banned`)
    }
  }
}

const html = readFileSync(join(root, 'index.html'), 'utf8')
for (const issue of remoteIndexIssues(html)) issues.push(`index.html: ${issue} are banned`)
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) issues.push('index.html: inline scripts are banned')

const headersPath = join(root, 'public', '_headers')
if (!existsSync(headersPath)) {
  issues.push('public/_headers is missing; security headers ship with the app')
} else {
  const headers = readFileSync(headersPath, 'utf8')
  for (const required of [
    'Content-Security-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
    'Permissions-Policy',
    'Referrer-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
  ]) {
    if (!headers.includes(required)) issues.push(`public/_headers: missing ${required}`)
  }

  const cspLine = headers
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.toLowerCase().startsWith('content-security-policy:'))
  const csp = cspLine ? cspLine.slice(cspLine.indexOf(':') + 1).trim() : ''
  const directive = (name: string) =>
    csp
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.toLowerCase().startsWith(`${name.toLowerCase()} `)) ?? ''

  if (!/'self'/.test(directive('default-src'))) {
    issues.push("public/_headers: CSP must keep default-src 'self'")
  }
  const scriptSrc = directive('script-src')
  if (!/'self'/.test(scriptSrc) || /unsafe-eval|unsafe-inline/.test(scriptSrc)) {
    issues.push("public/_headers: script-src must be 'self' and must not allow unsafe-eval or unsafe-inline")
  }
  for (const name of ['object-src', 'base-uri', 'frame-ancestors']) {
    if (!/'none'/.test(directive(name))) {
      issues.push(`public/_headers: ${name} must be 'none'`)
    }
  }

  const blocks = headers.split(/\n(?=\/)/)
  const broad = blocks.find((block) => block.startsWith('/*\n')) ?? ''
  const assets = blocks.find((block) => block.startsWith('/assets/*\n')) ?? ''
  const rootBlock = blocks.find((block) => block.startsWith('/\n')) ?? ''
  const indexBlock = blocks.find((block) => block.startsWith('/index.html\n')) ?? ''
  if (/Cache-Control/i.test(broad)) {
    issues.push('public/_headers: /* must not set Cache-Control; Cloudflare joins conflicting values')
  }
  if (!/Cache-Control:\s*public[^\n]*immutable/i.test(assets)) {
    issues.push('public/_headers: /assets/* needs a public immutable Cache-Control')
  }
  if (!/Cache-Control:\s*no-cache/i.test(rootBlock) || !/Cache-Control:\s*no-cache/i.test(indexBlock)) {
    issues.push('public/_headers: / and /index.html need Cache-Control: no-cache')
  }
}

// Budgets are gzip bytes (level 9), so they map to the transfer size on a
// compressed static host. Tighten them deliberately; never widen them silently.
// The setup wizard, lazy baseline and post-setup baseline panel are core
// first-run UI; they raised the optional totals while initial budgets stayed
// put (98.3 kB initial total).
// K-15 adds the schema envelope, legacy/future parsing and the read-only
// storage status/UI; it is a release-safety feature, not optional polish.
// Total shipped was raised deliberately from 137 to 137.5 kB for it.
// K-14 adds export/import/reset-all, the strict backup envelope and the
// Time saved assumptions round trip, including strict rejection of damaged
// records and focus-managed confirmations. That is release scope (backup,
// move, erase), so the optional totals are raised: all JS 123 -> 125 kB and
// shipped 137.5 -> 140 kB. Initial JS (89.7/90), initial total (98.9/100) and
// CSS limits stay fixed; the only initial growth is 0.1 kB of storage APIs and
// 0.1 kB of data-panel CSS.
// 2026-12-07: K-16 left all-JS at 127,974 B against a 128,000 B limit (26 B of
// headroom), which would fail the next change. A full audit found no removable
// weight: every module is reachable, unused exports are already tree-shaken,
// an `esnext`/`legalComments: none` build is byte-identical, and cross-chunk
// duplication is ~2.1 kB of literals that are almost entirely React JSX
// boilerplate. The optional chunks are feature-minimum, so the all-JS limit was
// raised deliberately by one kB (125 -> 126) to restore a ~1.0 kB margin.
// Initial JS/CSS/HTML/total, all CSS, largest chunk, asset and shipped limits
// are unchanged; the next feature still trims before it adds.
//
// 2026-12-10: interface language (English, Spanish, German). Spanish and
// German are lazy chunks, so only the English strings, the picker and the
// locale store stay in the entry. Measured: entry 91.4 kB (was 89.6), two
// locale chunks ~2.1 kB each, total JS 131.1 kB, shipped 146.2 kB, 17 assets.
// Text is the one thing a locale feature cannot tree-shake, and there was
// 0.4 kB of initial and 0.2 kB of shipped headroom before this change, so the
// payload limits move by the smallest amount that restores roughly the usual
// margin: initial JS 90 -> 93, initial total 100 -> 102, all JS 126 -> 132,
// largest chunk 90 -> 92, shipped 140 -> 147, assets 16 -> 18. CSS limits are
// untouched (9.4/10 initial, 13.9/14 total). The app still trims before it
// adds; a further raise needs its own documented reason.
//
// 2026-12-10 (second raise): lesson chrome translation. The lesson intro, the
// typing screen and the result screen moved from hardcoded English into the
// dictionaries, so the English copy is now in the entry and Spanish/German
// grew by ~1.1 kB each. Measured: entry 92.4 kB, all JS 134.0 kB, shipped
// 149.1 kB, 17 assets (the strings moved between chunks, so the lesson chunks
// shrank and no new asset appeared). That left 0.2 kB of initial headroom and
// negative all-JS/shipped/largest headroom, so the limits move by the smallest
// whole kB that restores the usual margin: initial total 102 -> 103, all JS
// 132 -> 135, largest chunk 92 -> 93, shipped 147 -> 150. Initial JS stays 93
// (92.4 measured), CSS, HTML and asset limits are untouched. This is the one
// surface every learner reads on day one, and translated text cannot be
// tree-shaken; the next feature still trims before it adds.
//
// 2026-12-13: no limit moved. The launch margin (7 B shipped) was restored by
// trimming `_headers` comments, stripping the same-origin `crossorigin`
// attributes after the build, and minifying JS with Terser. Measured: initial
// JS 91.7 kB, initial total 101.1 kB, all JS 133.5 kB, shipped 148.5 kB.
// K-38 then used 0.5 kB of that margin for the keyboard shortcuts and the
// two-minute bench: 92.0 / 101.4 / 134.0 / 149.0 kB, no limit moved. K-39
// added the hands/setup views: 134.3 / 149.4 kB, still no limit moved. K-40
// added the hand split and test confetti: 134.5 / 149.5 kB, no limit moved.
// K-41 kept the test confetti inside the result: 101.5 initial total /
// 149.5 kB shipped, no limit moved. K-42 added the strict Shift drill:
// 134.7 / 149.8 kB, still no limit moved. K-43 added the owner's four-finger
// reset path as one lazy chunk reached from the course home. Measured: initial
// JS 92.2, initial total 101.7, all JS 137.5, shipped 152.5 kB, 19 assets. The
// lazy path and the shared finger map are what the extra bytes buy; initial JS,
// CSS, HTML and largest-chunk limits did not move. All-JS 135 -> 138, shipped
// 150 -> 153, assets 18 -> 20.
//
// 2026-12-14: K-44 split the lesson practice text out of the course entry. The
// 8,274-character map (src/data/lessonText.ts) now loads with the lazy lesson
// chunk. Initial JS fell 92.2 -> 88.3 kB and initial total 101.7 -> 97.7 kB;
// the lesson chunk grew 2.6 -> 7.2 kB and the optional total 137.5 -> 138.0 kB
// (shipped 152.5 -> 153.1) from the 45 duplicate ids and the module boundary.
// That is the trade the split makes: first paint carries less. All-JS 138 ->
// 139 and shipped 153 -> 154 restore the usual margin; initial JS/total, CSS,
// HTML, largest-chunk and asset limits did not move.
//
// 2026-12-14 (K-45): no limit moved. The method section left the entry: the
// lazy 0.98 kB MethodSection chunk loads through an IntersectionObserver when
// it is within 300 px. Measured 87.8 / 9.4 / 0.8 / 97.2 / 138.4 / 14.0 /
// 153.5 kB, 20 assets: initial JS and initial total fell 0.5 kB, while the new
// chunk and its loader add 0.4 kB to all JS and shipped. Assets are now 20 of
// 20 and all CSS is only about 50 B under 14 kB, so the next change must trim
// before it adds; a further chunk or CSS increase needs its own documented
// reason.
//
// 2026-12-14 (K-46): no limit moved. A reset-path lesson card now needs the
// course's two-star pass, and the path prints that rule. The note adds 0.1 kB
// to the lazy PathView chunk: all JS 138.4 -> 138.5, shipped 153.5 -> 153.6;
// initial JS/total, CSS, HTML, largest chunk and assets did not move.
//
// 2026-12-17 (K-50): no limit moved. Progress key stats now toggle Accuracy /
// Delay; the delay list averages stored ms per hit and shows the six slowest
// keys with 5+ timed hits. The helper and UI add 0.3 kB to lazy JS: all JS
// 138.5 -> 138.8, shipped 153.6 -> 153.9; initial JS/total, CSS, HTML, largest
// chunk and assets did not move. Headroom is 189 B all-JS and 118 B shipped;
// the next change must trim first.
//
// 2026-12-17 (K-51): no limit moved. Lesson results add a translated
// "Drill the keys I missed" action that opens a short missed-key drill via
// missedDrill(). Initial JS 87.8 -> 87.9 and initial total 97.2 -> 97.3 from
// the helper and English string; total JS and shipped held at 138.8 / 153.9
// after tightening ProgressView and TypeView copy. Headroom is 172 B all-JS
// and 101 B shipped; CSS, HTML and assets did not move, and largest JS follows
// the initial entry. The next change must trim first.
//
// 2026-12-17 (K-52): total JS 139 -> 140 and shipped 154 -> 155 kB raised
// deliberately for the Payback round in the missed-key drill. missedDrill now
// adds a short cue line made from the missed keys, guarantees those keys in
// the drill, and records how many clean hits clear each target; the run shows
// live target chips and a lower combo threshold, and the result adds a
// Payback complete chip, note and confetti when every target is hit. The game
// adds 0.6 kB: measured 88.0 / 9.4 / 0.8 / 97.4 / 139.4 / 14.0 / 154.5 kB,
// 20 assets (exact headroom 574 B all-JS and 501 B shipped). Initial JS/total,
// CSS, HTML, largest-chunk and asset limits did not move. Trade: about 0.6 kB
// of JS and shipped payload for an interactive payback game in the drill; no
// dependency, schema, CSS or asset. The next change must trim first.
//
// 2026-12-17 (K-53): no limit moved. The missed-key drill now takes its text
// pool from the lesson's track (home-row words, prose or code) instead of
// always code. Measured 88.0 / 9.4 / 0.8 / 97.5 / 139.4 / 14.0 / 154.5 kB,
// 20 assets (exact headroom 592 B all-JS and 518 B shipped). Initial JS/total,
// CSS, HTML, largest-chunk and asset limits did not move.
//
// 2026-12-17 (K-54): total JS 140 -> 144 and shipped 155 -> 159 kB raised
// deliberately for deeper drill content. The Foundations, Everyday and Code
// pools grew from 16 / 24 / 30 to 43 / 86 / 76 entries (11,930 characters of
// home-row phrases, detailed prose and realistic code). The text adds 4.0 kB
// to the entry (initial JS 88.0 -> 92.0, initial total 97.5 -> 101.4, both
// inside their fixed limits). Measured 92.0 / 9.4 / 0.8 / 101.4 / 143.4 /
// 14.0 / 158.5 kB, 20 assets (exact headroom 618 B all-JS and 545 B shipped).
// CSS, HTML, largest-chunk and asset limits did not move. Trade: 4.0 kB of
// payload for about 9,400 more characters of polished practice text; no
// dependency, schema, CSS or asset. The next change must trim first.
//
// 2026-12-17 (K-55): the course grew from 45 to 60 lessons and from 8,274 to
// 18,360 characters: 15 new lessons (5 Foundations, 7 Everyday, 3 Code) and
// deeper practice text for every existing lesson. The lesson chunk adds
// 4.7 kB (7.2 -> 11.9 kB) and the 15 lesson metadata records add 1.0 kB to
// the entry, leaving only 15 B of initial-JS headroom under 93 kB. Limits
// moved deliberately: initial JS and largest JS 93 -> 94 kB, all JS
// 144 -> 150 kB, shipped 159 -> 165 kB. Measured 93.0 / 9.4 / 0.8 / 102.4 /
// 148.9 / 14.0 / 163.9 kB, 20 assets (exact headroom 1,039 B initial JS and
// largest, 581 B initial total, 1,154 B all-JS, 1,085 B shipped). Initial CSS,
// total CSS, initial total, HTML and asset limits did not move. Trade: about
// 5.7 kB of JS and shipped payload in exchange for 60 lessons and 10,086 more
// characters of polished practice text; no dependency, schema, CSS or asset.
// The next change must trim first.
//
// 2026-12-24 (K-56): no limit moved. The course grew from 60 to 72 lessons
// and from 18,360 to 19,431 characters: 12 new lessons (4 per track), tighter
// and livelier text for all 60 existing lessons, shorter tips and trimmed EN
// UI copy across the course and lazy views. Measured 93.2 / 9.4 / 0.8 / 102.7
// / 149.8 / 14.0 / 164.8 kB, 20 assets (exact headroom 778 B initial
// JS/largest, 320 B initial total, 255 B all-JS, 181 B shipped, 49 B all CSS).
// `bun run check` now rejects repeated lesson lines (12+ chars) across tracks
// and repeated prose sentences (18+ chars) outside the Code track. No
// dependency, schema, CSS or asset.
const budgets = {
  initialJs: 94 * KiB,
  initialCss: 10 * KiB,
  initialHtml: 3 * KiB,
  initialTotal: 103 * KiB,
  totalJs: 150 * KiB,
  totalCss: 14 * KiB,
  totalDist: 165 * KiB,
  largestJs: 94 * KiB,
  assets: 20,
}

if (!existsSync(join(dist, 'index.html'))) {
  issues.push('dist/index.html is missing; run bun run build first')
  console.error(issues.join('\n'))
  throw new Error('Keyflow guard failed before measuring')
}
if (!existsSync(join(dist, '_headers'))) {
  issues.push('dist/_headers is missing; public/_headers did not reach the build')
}

const distHtml = readFileSync(join(dist, 'index.html'), 'utf8')
const refs = [...distHtml.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1])
// The build uses base './' so one bundle works at a domain root and under a
// subpath such as /keyflow/app/. Older builds emitted '/assets/...'; accept both
// forms, and never let the initial budgets measure nothing in silence.
const localRefs = refs.filter(
  (ref) => /^\.?\//.test(ref) && !ref.startsWith('//') && /\.(js|css)$/.test(ref),
)
const resolveRef = (ref: string) =>
  join(dist, ...ref.replace(/^\.\//, '').replace(/^\//, '').split('/'))
const initialJsFiles = [...new Set(localRefs.filter((ref) => ref.endsWith('.js')).map(resolveRef))]
const initialCssFiles = [...new Set(localRefs.filter((ref) => ref.endsWith('.css')).map(resolveRef))]
if (initialJsFiles.length === 0 || initialCssFiles.length === 0) {
  issues.push(
    'dist/index.html lists no local initial JS/CSS, so the initial budgets measured nothing',
  )
}
const assetFiles = readdirSync(join(dist, 'assets'))
const jsFiles = assetFiles.filter((name) => name.endsWith('.js'))
const cssFiles = assetFiles.filter((name) => name.endsWith('.css'))

const initialJs = initialJsFiles.reduce((total, file) => total + gz(file), 0)
const initialCss = initialCssFiles.reduce((total, file) => total + gz(file), 0)
const initialHtml = gz(join(dist, 'index.html'))
const initialTotal = initialJs + initialCss
const totalJs = jsFiles.reduce((total, name) => total + gz(join(dist, 'assets', name)), 0)
const totalCss = cssFiles.reduce((total, name) => total + gz(join(dist, 'assets', name)), 0)
const largestJs = jsFiles.reduce(
  (largest, name) => Math.max(largest, gz(join(dist, 'assets', name))),
  0,
)
const assetCount = assetFiles.filter((name) => /\.(js|css)$/.test(name)).length
const allDistFiles = walk(dist)
const totalDist = allDistFiles.reduce((total, file) => total + gz(file), 0)

if (initialJs > budgets.initialJs) {
  issues.push(`initial JS ${fmt(initialJs)} exceeds ${fmt(budgets.initialJs)}`)
}
if (initialCss > budgets.initialCss) {
  issues.push(`initial CSS ${fmt(initialCss)} exceeds ${fmt(budgets.initialCss)}`)
}
if (initialHtml > budgets.initialHtml) {
  issues.push(`initial HTML ${fmt(initialHtml)} exceeds ${fmt(budgets.initialHtml)}`)
}
if (initialTotal > budgets.initialTotal) {
  issues.push(`initial payload ${fmt(initialTotal)} exceeds ${fmt(budgets.initialTotal)}`)
}
if (totalJs > budgets.totalJs) issues.push(`total JS ${fmt(totalJs)} exceeds ${fmt(budgets.totalJs)}`)
if (totalCss > budgets.totalCss) issues.push(`total CSS ${fmt(totalCss)} exceeds ${fmt(budgets.totalCss)}`)
if (largestJs > budgets.largestJs) {
  issues.push(`largest JS chunk ${fmt(largestJs)} exceeds ${fmt(budgets.largestJs)}`)
}
if (assetCount > budgets.assets) issues.push(`${assetCount} JS/CSS assets exceeds ${budgets.assets}`)
if (totalDist > budgets.totalDist) {
  issues.push(`total shipped gzip ${fmt(totalDist)} exceeds ${fmt(budgets.totalDist)}`)
}
if (allDistFiles.some((file) => file.endsWith('.map'))) issues.push('source maps found in dist')
const remote = refs.filter((ref) => /^(?:https?:)?\/\//.test(ref))
if (remote.length > 0) issues.push(`external URLs in index.html: ${remote.join(', ')}`)

console.log('Keyflow guard')
console.log(`  initial JS      ${fmt(initialJs).padEnd(16)} / ${fmt(budgets.initialJs)}`)
console.log(`  initial CSS     ${fmt(initialCss).padEnd(16)} / ${fmt(budgets.initialCss)}`)
console.log(`  initial HTML    ${fmt(initialHtml).padEnd(16)} / ${fmt(budgets.initialHtml)}`)
console.log(`  initial total   ${fmt(initialTotal).padEnd(16)} / ${fmt(budgets.initialTotal)}`)
console.log(`  total JS        ${fmt(totalJs).padEnd(16)} / ${fmt(budgets.totalJs)}`)
console.log(`  total CSS       ${fmt(totalCss).padEnd(16)} / ${fmt(budgets.totalCss)}`)
console.log(`  largest JS      ${fmt(largestJs).padEnd(16)} / ${fmt(budgets.largestJs)}`)
console.log(`  JS/CSS assets   ${String(assetCount).padEnd(16)} / ${budgets.assets}`)
console.log(`  total shipped   ${fmt(totalDist).padEnd(16)} / ${fmt(budgets.totalDist)}`)
console.log(`  runtime deps    ${[...ALLOWED_DEPS].join(', ')}`)

if (issues.length > 0) {
  console.error(`\n${issues.length} guard issue(s):`)
  console.error(issues.join('\n'))
  throw new Error('Keyflow guard failed')
}

console.log('\nok: lean budgets, strict headers, no forbidden patterns')
