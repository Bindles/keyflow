/**
 * Local link check for the project site (run by `bun run check`).
 *
 * Walks every HTML file under `site/`, reads each `href` and `src`, and fails on a target
 * that does not exist or an `#anchor` that no element on the target page owns.
 * Remote URLs are not fetched: the gate must not need the network.
 *
 * Two rules match how the release publishes the site: a path ending in `/`
 * means `<dir>/index.html`, and `site/images/*` is copied from `docs/images/`
 * by the release build, so that is where those files must exist. A link into
 * `app/` is skipped: that tree is the built application, which is assembled
 * from `dist/` and cannot exist inside `site/`.
 *
 * Not shipped; not in tsconfig's include set.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

export interface SiteLinkReport {
  files: number
  links: number
  issues: string[]
}

/** A scheme or a protocol-relative URL is not a local file. A `#anchor` is one. */
const NOT_LOCAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i
const ATTRIBUTE = /\b(?:href|src)\s*=\s*"([^"]*)"/g
const ID = /\sid\s*=\s*"([^"]+)"/g
const ANCHOR_NAME = /<a\s[^>]*\bname\s*=\s*"([^"]+)"/g

function htmlFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...htmlFiles(full))
    else if (entry.isFile() && entry.name.endsWith('.html')) found.push(full)
  }
  return found.sort()
}

function anchors(html: string): Set<string> {
  const ids = new Set<string>()
  for (const match of html.matchAll(ID)) ids.add(match[1])
  for (const match of html.matchAll(ANCHOR_NAME)) ids.add(match[1])
  return ids
}

export function checkSiteLinks(siteDir: string, imageSourceDir: string): SiteLinkReport {
  const files = htmlFiles(siteDir)
  const issues: string[] = []
  let links = 0
  // The deploy copies docs/images into the published site tree under this name.
  const publishedImages = 'images'

  for (const file of files) {
    const html = readFileSync(file, 'utf8')
    const page = relative(siteDir, file)
    for (const match of html.matchAll(ATTRIBUTE)) {
      const value = match[1].trim()
      if (!value || NOT_LOCAL.test(value)) continue
      links += 1

      // `#anchor` points at this page; anything else is a path, with an
      // optional query before the fragment.
      const samePage = value.startsWith('#')
      const [pathPart, fragment = ''] = value.split('#')
      const cleanPath = pathPart.split('?')[0]
      let target = file
      try {
        if (!samePage && cleanPath) {
          const decoded = decodeURIComponent(cleanPath)
          const base = resolve(dirname(file), decoded)
          target = decoded.endsWith('/') ? join(base, 'index.html') : base
        }
      } catch {
        issues.push(`${page}: ${JSON.stringify(value)} is not a valid path`)
        continue
      }

      if (!existsSync(target)) {
        // The deploy copies docs/images into the published site tree.
        const withinSite = relative(siteDir, target)
        if (withinSite.split(sep)[0] === 'app') continue
        const copied =
          !withinSite.startsWith('..') &&
          withinSite.startsWith(publishedImages + sep) &&
          existsSync(join(imageSourceDir, withinSite.slice(publishedImages.length + 1)))
        if (!copied) {
          issues.push(`${page}: ${JSON.stringify(value)} points at a missing file (${withinSite})`)
        }
        continue
      }

      if (fragment && target.endsWith('.html')) {
        const ids = anchors(readFileSync(target, 'utf8'))
        if (!ids.has(fragment)) {
          const where = relative(siteDir, target)
          issues.push(`${page}: ${JSON.stringify(value)} points at a missing anchor in ${where}`)
        }
      }
    }
  }

  return { files: files.length, links, issues }
}
