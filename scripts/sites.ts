/**
 * Assemble the Sites release tree (run by `bun run sites`).
 *
 * The published site and the built app are two trees that must sit side by side:
 *
 *   _sites/index.html                 the project site, from `site/`
 *   _sites/blog/*.html                the blog, from `site/blog/`
 *   _sites/style.css                  from `site/`
 *   _sites/images/*.png               from `docs/images/` (one copy serves both)
 *   _sites/app/index.html             the production build, from `dist/`
 *   _sites/app/assets/*               hashed, immutable build output
 *
 * It also writes `_sites/manifest.json`, the deploy manifest that names
 * `deploy/worker.js` as the entry point and `_sites` as the asset directory.
 *
 * The app must be built first: `bun run verify` (or `bun run build`) produces
 * `dist/`. This script copies, it never compiles, so a stale `dist/` stays stale
 * on purpose and the guard remains the only thing that measures the bytes.
 *
 * Not shipped, and outside tsconfig's include set, like every other script here.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const out = join(root, '_sites')

interface Step {
  from: string
  to: string
  label: string
}

function countFiles(dir: string): number {
  let total = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1
  }
  return total
}

function main(): void {
  const steps: Step[] = [
    { from: join(root, 'site'), to: out, label: 'site' },
    { from: join(root, 'docs', 'images'), to: join(out, 'images'), label: 'images' },
    { from: join(root, 'dist'), to: join(out, 'app'), label: 'app' },
  ]

  for (const step of steps) {
    if (!existsSync(step.from)) {
      console.error(`sites: ${step.label} is missing at ${step.from}`)
      console.error(
        step.label === 'app'
          ? 'sites: run `bun run build` first; the app tree comes from dist/'
          : 'sites: the source tree is part of the repository',
      )
      process.exit(1)
    }
  }

  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })

  for (const step of steps) {
    cpSync(step.from, step.to, { recursive: true })
    console.log(`sites: ${step.label} -> ${step.to.replace(root, '.')} (${countFiles(step.to)} files)`)
  }

  // `entrypoint` is the module name, not a path; the deploy resolves the path
  // from `modules`.
  const manifest = {
    entrypoint: 'worker.js',
    compatibilityDate: '2026-12-01',
    modules: [{ name: 'worker.js', type: 'esm', path: join(root, 'deploy', 'worker.js') }],
    assetsDirectory: out,
    spa: false,
  }
  const manifestPath = join(out, 'manifest.json')
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`sites: manifest -> ${manifestPath.replace(root, '.')}`)
  console.log(`sites: ${countFiles(out)} files ready under ${out.replace(root, '.')}/`)
}

main()
