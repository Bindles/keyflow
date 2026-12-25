# Keyflow

A local-only typing course with a live finger guide, adaptive review, three
tracks and a private record of every run. No account, no sync, and no network
call from the app.

Keyflow runs in the browser, stores everything in the browser, and ships about
**164 kB gzip in total**. It is a small product built with a large amount of
discipline about what it refuses to add.

- **App:** https://keyflow-qc9rul.freebuff.site/app/
- **Site and blog:** https://keyflow-qc9rul.freebuff.site/
- **Mirror:** https://bindles.github.io/keyflow/ (the same two trees on GitHub Pages)
- **Build log:** [docs/blog/building-keyflow.md](docs/blog/building-keyflow.md)

---

## Table of contents

- [Screenshots](#screenshots)
- [What it is](#what-it-is)
- [Quick start](#quick-start)
- [Requirements](#requirements)
- [Scripts](#scripts)
- [How the course works](#how-the-course-works)
- [The course data](#the-course-data)
- [The finger guide and adaptive review](#the-finger-guide-and-adaptive-review)
- [Storage, backup and privacy](#storage-backup-and-privacy)
- [Interface languages](#interface-languages)
- [Architecture](#architecture)
- [Reading the code](#reading-the-code)
- [Repository map](#repository-map)
- [Project history](#project-history)
- [Design rules that keep it small](#design-rules-that-keep-it-small)
- [What was rejected, and why](#what-was-rejected-and-why)
- [Testing](#testing)
- [Budgets](#budgets)
- [Performance](#performance)
- [Browser support](#browser-support)
- [Accessibility](#accessibility)
- [Security headers](#security-headers)
- [Deployment](#deployment)
- [The project site and the blog](#the-project-site-and-the-blog)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Licence](#licence)
- [Glossary](#glossary)
- [Credits](#credits)

## Screenshots

Six screens of the production build at 1440×900. They use a local demo store, so
no real person's progress is in them, and `bun run screenshots` rebuilds all six
after `bun run build`.

**The course home.** Level, streak, daily goal, the plan line, the review cards
and the lesson path. “Start here” opens the next lesson.

![The course home: level, streak, daily goal, the plan line and the lesson path](docs/images/course-home.png)

**A lesson intro.** Focus keys, the three-star target, the record for that
lesson, one tip, and the finger guide already lit for the first key.

![A lesson intro with focus keys, the target, the record and the finger guide](docs/images/lesson-intro.png)

**Mid-run.** Live speed and accuracy, the text typed so far, the next key lit on
the board, and the finger that owns it.

![The typing screen: live stats, the lesson text and the finger guide on the next key](docs/images/typing-guide.png)

**A result.** Stars, XP, six metrics and the speed timeline for that run.

![The result screen: stars, XP, six metrics and a speed timeline](docs/images/result.png)

**Progress.** Best speed, the last-ten average, the trend, the language split,
weak keys and the run log.

![The Progress view: KPIs, speed trend, language donut, weak keys and run log](docs/images/progress.png)

**Rhythm Run.** Four lanes tied to D, F, J and K, a synthesised chart, and every
note judged by timing and by finger.

![Rhythm Run: falling arrows on four lanes, a perfect judgment and live stats](docs/images/rhythm-run.png)

## What it is

Keyflow teaches touch typing with a real course rather than a timer.

- **Three tracks.** Foundations starts on the home row and builds the movement
  one key at a time (25 lessons). Everyday typing works on prose (22 lessons).
  The code track covers syntax-shaped text, brackets and indentation (25
  lessons).
- **72 lessons and 19,431 characters of practice text**, checked for finger
  mapping and printable ASCII by the repository's own check script.
- **A real baseline.** Onboarding measures a short home-row passage, then turns
  that score into a plan: track, daily goal, finger guide and a first lesson.
- **A live finger guide.** Every key is mapped to the finger that should press
  it, and the guide highlights that finger on the next key.
- **Adaptive review.** The store keeps per-key accuracy and timing, so review
  drills target the keys that actually cost time instead of repeating a fixed
  list. Lesson results with errors offer a short “Payback round” drill built
  from the keys you missed in that track’s own text (home-row words, prose or
  code) and drawn from a deep pool of polished practice lines: live target chips
  track the keys that beat you, and a full clear earns a Payback complete result
  with confetti.
- **A one-button daily drill.** The course home has one button that starts a
  timed 60-second set built from your weakest keys. The clock ends the run, so
  the length is the same for a fast and a slow typist.
- **A streak freeze.** One missed day does not break the chain: the next run
  covers the gap and spends the freeze. The freeze comes back once the saved
  chain reaches seven days. Two missed days still reset it.
- **Stars, XP, levels and streaks.** A lesson run is graded against its own speed
  and accuracy target; a first pass earns full XP, a personal best earns less,
  and repeats earn a small practice reward.
- **Progress you can inspect.** A speed trend, a language split, a weak-key map,
  finger accuracy, a per-key delay view and a run log. Lesson runs stay out of
  the test benchmarks.
- **Time saved.** A small model converts current speed into minutes a day and
  hours a year, with assumptions you can tune.
- **Games that teach the same hands.** Rhythm Run is a falling-note game on the
  home-row lanes, Word Rush is a 50-second word game, and Finger Flow runs five
  guided finger drills. All music is synthesised in the browser.
- **Three interface languages.** English, Spanish and German, picked in the top
  bar, stored locally, applied to `html lang`.

The app is a single page with one initial route. Everything else is a lazy chunk
that warms on hover, focus or pointer-down.

## Quick start

```bash
bun install
bun run dev        # http://127.0.0.1:5173
bun run verify     # data and logic checks, typecheck, build, guard
bun run acceptance # release path in a real browser
bun run perf       # local perceived-speed baseline (headless Chromium)
```

The production build goes to `dist/`. `bun run preview` serves it locally, but
the security headers in `public/_headers` are applied by a host, not by the
preview server.

A build alone does not prove the app works. `bun run verify` is the definition of
done, and `bun run acceptance` is the release path. The Pages workflow runs the
Chromium acceptance after the gate and before it publishes.

## Requirements

- **Bun 1.2 or newer** for the scripts. Node is not required; there is no
  `package-lock.json`, no npm script wrapper and no bundler config beyond
  `vite.config.ts`.
- **A modern browser** with ES2022 modules, `structuredClone`-free code paths and
  CSS nesting avoided on purpose. The build targets `es2022` and turns off Vite's
  legacy `modulepreload` polyfill.
- **A physical keyboard** to use the course. Phones and tablets get an honest
  note instead of a pretend touch experience.
- **No environment variables** are needed to run, build or test the app. Two are
  optional: `KF_PLAYWRIGHT` points the acceptance run at a Playwright install so
  Firefox and WebKit can be tested without adding a dependency, and
  `SPLAIN_API_KEY` is the key for the one-off `bun run splain` check. See
  `.env.example`.

## Scripts

| Script | What it does | Ships? |
| --- | --- | --- |
| `bun run dev` | Vite dev server on `127.0.0.1:5173` | no |
| `bun run build` | `tsc --noEmit` then `vite build` into `dist/` | yes |
| `bun run preview` | Serves the built `dist/` on `127.0.0.1:4173` | no |
| `bun run check` | Data, logic, storage, rhythm and locale assertions | no |
| `bun run guard` | Dependencies, banned source patterns, headers, gzip budgets | no |
| `bun run verify` | `check` → `build` → `guard`; the gate | no |
| `bun run acceptance` | Nine-step release path in Chromium; runs before Pages publishes | no |
| `bun run perf` | Local perceived-speed baseline in headless Chromium | no |
| `bun run screenshots` | Six documentation PNGs in `docs/images/`, from a seeded demo store | no |
| `bun run sites` | Assembles the Sites release tree in `_sites/`, site plus built app | no |
| `bun run splain` | One Splain test call: a narrated video from a synthetic code example | no |

The scripts in `scripts/` are outside the TypeScript `include` set and never
reach `dist/`. They are not published.

## How the course works

1. **Setup.** Four steps: how you type today, a baseline passage, a daily goal and
   finger-guide choice, then a plan with the first three lessons. The baseline can
   be skipped and added later from the course plan.
2. **The lesson loop.** Each lesson has a short intro with focus keys, a target,
   your record and one tip. Start it and type the lesson text. <kbd>esc</kbd>
   restarts, <kbd>tab</kbd> skips indentation, <kbd>backspace</kbd> corrects.
3. **Grading.** Stars come from the lesson's own speed and accuracy target, not
   from a global number. Three stars needs both. A pass (two stars) unlocks the
   next lesson; repeating a failed lesson does not close a lesson you already
   passed.
4. **Review.** Smart review builds a drill from your weakest keys; the Flow test
   is a longer set at a harder target. Both open inside the same lesson view, so
   the result screen and the storage commit are the same code path as a lesson.
5. **Progress.** Runs, per-key accuracy, activity by day and best arcade scores
   are stored together under one schema. One completed run is one write.

The typing surface has three parts: the code text with per-character state, the
live stats bar (WPM, accuracy, time, combo) and the keyboard guide. Escape
restarts the current run, Tab moves the caret to the next indentation point,
Backspace steps back a character, and the guide can be turned off from the plan
line.

## The course data

`src/data/course.ts` holds the tracks, lesson metadata and the text you type.
`src/data/snippets.ts` holds the extra passages used by the typing test. Every
lesson declares:

| Field | Meaning |
| --- | --- |
| `id` | Stable slug, used by the store and by progress |
| `title`, `subtitle` | Course copy, English in every language |
| `track` | `foundations`, `everyday` or `code` |
| `focus` | The keys the lesson is built around |
| `text` | The practice text, printable ASCII only |
| `tip` | One coaching line shown before the run |
| `target` | Speed and accuracy needed for three stars |
| `stars` | Per-star thresholds used by the grader |

`bun run check` walks all 72 lessons and fails if a lesson id repeats, a focus key
never appears in its text, a lesson text is under 140 characters, a character has
no finger mapping, or a character falls outside printable ASCII. It also rejects
a line repeated across tracks and a prose sentence repeated outside the code
track. That is how the content grew to 19,431 characters the finger model can
explain.

## The finger guide and adaptive review

`src/lib/fingers.ts` maps every character to a finger and a hand. The guide draws
a keyboard whose keys are grouped by finger, then highlights the finger for the
next key; with the guide off, the board stays visible but grey.

`src/lib/drill.ts` builds review drills. It ranks stored keys by a blend of
accuracy loss and hesitation, takes the worst offenders, and assembles text that
repeats them in short patterns. A drill needs enough history to be meaningful;
without it, review falls back to the lesson you just finished. `src/lib/progress.ts`
turns stored runs into the speed trend, the key map and the finger accuracy
table; `src/lib/results.ts` formats one run into the six shared metrics.

## Storage, backup and privacy

- Everything lives in this browser. Three keys:
  `keyflow.store.v1` (the course), `keyflow.impact.v1` (time-saved assumptions)
  and `keyflow.locale.v1` (interface language).
- There is no account, no server, no cookie and no telemetry. `localStorage`
  appears only in `src/lib/storage.ts` and `src/lib/impact.ts`; everything else
  calls typed helpers.
- The store document is a versioned envelope:

```json
{
  "version": 3,
  "data": {
    "results": [
      {
        "id": "r_1",
        "kind": "lesson",
        "lessonId": "home-base",
        "when": "2026-12-10T18:12:04.000Z",
        "wpm": 47.2,
        "accuracy": 100,
        "consistency": 81,
        "seconds": 12.4,
        "chars": 98,
        "stars": 3,
        "attempt": 1,
        "xp": 170,
        "keys": { "a": { "hits": 12, "misses": 0, "ms": 2140 } }
      }
    ],
    "keys": {},
    "lessons": { "home-base": { "stars": 3, "attempts": 1, "bestWpm": 47.2 } },
    "profile": {
      "experience": "new",
      "fingers": "few",
      "dailyGoal": 20,
      "guide": true,
      "baseline": { "wpm": 44, "accuracy": 100, "when": "2026-12-10T18:05:00.000Z" }
    },
    "activity": [],
    "arcade": {},
    "freeze": null
  }
}
```

- The older bare object is still readable as legacy v1 and is upgraded on the
  next write, not on read. Version 2 had no `freeze` field; it reads as `null`
  and is rewritten as v3 by the next run. Every whole version up to this build
  writes; anything newer is read-only.
- The `freeze` value is the one day a streak freeze saved, or `null`. It is spent
  by the run that returns after that missed day and clears when the chain reaches
  seven days.
- A document written by a newer Keyflow is never overwritten. It is parsed only
  for safe display, the app shows one read-only notice, and every commit is
  blocked. That is the whole point of the version check.
- Parsed records are validated field by field. Bad records are dropped rather
  than trusted, and corrupt JSON falls back to onboarding while preserving the
  original value.
- Blocked storage, private mode and quota errors do not stop the first paint or a
  typing session.
- **Backup, move, erase.** Export writes one JSON file carrying the store and the
  time-saved assumptions. Import validates the envelope, the record shapes, the
  assumptions, the file size and the schema version, shows a summary, and
  replaces data only after an explicit confirmation. Reset-all is a two-step
  confirmation that removes the store and time-saved keys and returns to
  onboarding; the interface-language key stays.
- History is capped at 250 results and 180 activity days. Summaries are stored,
  never full lesson text, and nothing personal is stored at all.

## Interface languages

The interface ships in **English, Spanish and German**. Pick one from the
`EN / ES / DE` control in the top bar.

- `src/lib/i18n.ts` owns the message keys, the English dictionary,
  `resolveLocale` and `translate`. English lives in the entry bundle because it is
  the fallback and the source of truth; a misspelled key fails `tsc`.
- `src/locales/es.ts` and `src/locales/de.ts` are lazy chunks of about 3.3 kB
  each, loaded only when someone picks them and cached for the tab.
- `src/lib/useLocale.ts` subscribes to the preference and keeps
  `document.documentElement.lang` in step.
- The choice is stored as `keyflow.locale.v1`, outside the course store, so it
  works before a profile exists and survives reset-all and backup import.
- **169 keys per language.** `bun run check` fails on a missing key, an empty
  string, a `{placeholder}` mismatch, or two keys in one language that hold the
  same text (compared without case or extra spacing).
- Translated surface: navigation, top-bar status and tooltips, the hardware
  keyboard note, the footer hint, the read-only card, the course hero, the plan
  line, the whole setup wizard, the lazy-view loading label, the lesson intro, the
  typing screen and its hints, the result screen, the baseline test and the panel.
- Not translated, on purpose: lesson titles, subtitles, practice text, the
  pre-run tip, game copy and the method section. Those are the course, not the
  interface.

**To add a language:** add one file in `src/locales/` with the same keys and
placeholders, add an entry to `LOCALES` in `src/lib/i18n.ts`, and run
`bun run check`. There is no build step and no translation service.

## Architecture

```
src/
  App.tsx                 shell, navigation owner, lazy view loading
  main.tsx                mount
  styles.css              tokens, shell, chrome
  course.css              course home, path, lessons, results
  views/
    CourseView.tsx        hero, plan strip, lesson and baseline loading
    course/               dashboard, path, method sections
    LessonView.tsx        lesson intro, run, result
    TypeView.tsx          standalone typing test
    ProgressView.tsx      trends, key stats, finger map, run log, data panel
    ImpactView.tsx        time-saved model
    FunView.tsx           game hub
    SetupWizard.tsx       four-step onboarding
  components/             run surface, code surface, result screen, charts,
                          keyboard guide, stars, data panel, error boundary
  fun/                    rhythm engine, songs, scoring, three games, audio
  data/                   lesson text, snippets, track definitions
  lib/                    storage, backup, typing session and maths, drill,
                          fingers, results, progress (grading, XP, trends),
                          formatting, impact, i18n, useLocale, types
  locales/                es, de
scripts/
  check.ts                data, logic, storage, rhythm, locale, site links
  site-links.ts           local file and anchor check for site/
  guard.ts                dependencies, banned patterns, headers, budgets
  acceptance.ts           nine-step browser release path
  perf.ts, perf/          perceived-speed harness (CDP transport, gzip server)
  screenshots.ts          the six docs/images PNGs, from a demo store
site/                     static project site and blog (GitHub Pages)
docs/                     launch kit, blog sources and the screenshots
public/_headers           security and cache policy for a static host
```

## Reading the code

Start with the shell and follow one keystroke. Each file below has one job, and
the list is in the order the app runs.

1. **`index.html`** — the document: title, description, theme colour, mount
   point. No framework markup and no inline script.
2. **`src/main.tsx`** — mounts `App`. Nothing else.
3. **`src/App.tsx`** — the top bar, the footer, the one navigation owner
   (`navigate()` warms the next chunk, resets scroll and focuses `main`), the lazy
   view table, the read-only notice and the language picker.
4. **`src/views/CourseView.tsx`** — the hero, the plan line, the setup/dashboard
   branch, and the one place that opens a lesson or the baseline. It composes
   `CourseDashboard` and `CoursePath`; `MethodSection` loads as a separate chunk
   when the reader scrolls near it.
5. **`src/lib/storage.ts`** — the only owner of `localStorage`. `parseDocument`
   validates and migrates, `useStore` subscribes, `recordLessonRun` is one
   commit.
6. **`src/lib/useTypingSession.ts`** — the run state machine: expected
   character, errors, corrections, timing and finish. The pure maths live in
   `src/lib/typing.ts`.
7. **`src/components/CodeText.tsx`** — the focusable surface that consumes
   `keydown` and renders the text in 32-character chunks.
8. **`src/components/RunSurface.tsx`** — the frame around a run: live stats, the
   code surface, the guide toggle, the footer hints, the done handoff and
   `ResultScreen`.
9. **`src/lib/fingers.ts`** — every character to a finger and a hand; the guide
   and the drills both read it.
10. **`src/lib/progress.ts`** — grading, XP, levels, streaks and trends.
11. **`src/lib/results.ts`** — one run into six metrics and a timeline.
12. **`src/lib/drill.ts`** — weak and missed keys into practice text.
13. **`src/fun/songs.ts`** → `rhythm.ts` → `audio.ts` → `scoring.ts` — chart
    data, the clock and key judge, the synth, and the points. The three games are
    thin views over those four files.
14. **`scripts/check.ts`**, **`scripts/guard.ts`**, **`scripts/site-links.ts`**
    — the gate. `acceptance.ts`, `perf.ts` and `screenshots.ts` drive a real
    browser.

The path of one character:

```
keydown -> useTypingSession -> CodeText spans -> live stats (max 5 Hz)
        -> finish -> results.ts -> ResultScreen
        -> recordLessonRun -> storage.ts -> Progress view
```

Where to change what:

| You want to… | Change | The check that covers it |
| --- | --- | --- |
| Add or edit a lesson | `src/data/course.ts` | `bun run check`: id, focus keys, finger map, printable ASCII |
| Change a target or the grading | `course.ts` and `src/lib/progress.ts` | the grading cases in `bun run check` |
| Change how review picks keys | `src/lib/drill.ts` | the drill cases in `bun run check` |
| Add a language | `src/locales/` and `LOCALES` in `src/lib/i18n.ts` | locale keys, placeholders, duplicates, fallback |
| Add a Rhythm Run song | `src/fun/songs.ts` | the per-song chart and synth sweep |
| Move a byte limit | `scripts/guard.ts` **and** `AGENTS.md`, with a dated reason | the guard itself |
| Change the stored shape | `src/lib/storage.ts` and `src/lib/backup.ts` | storage and backup cases, plus a version bump |
| Change site copy | `site/` | the local link and anchor check |
| Change the release path | `scripts/acceptance.ts` | one real run in a real browser |

## Repository map

| Path | What lives there |
| --- | --- |
| `index.html` | The shell: title, description, social meta, inline theme colour, mount point |
| `src/App.tsx` | Navigation, lazy loading, crash boundary wiring, footer |
| `src/components/RunSurface.tsx` | The typing run: stats, code surface, guide, hints, result |
| `src/components/CodeText.tsx` | The `CodeSurface`: per-character rendering, caret and focus handling |
| `src/lib/useTypingSession.ts` | The run state machine: input, corrections, timing, finish |
| `src/lib/storage.ts` | The only store owner: parse, validate, migrate, commit |
| `src/lib/backup.ts` | Export and import, with every rejection rule |
| `src/lib/typing.ts` | Pure typing maths: WPM, accuracy, consistency, combo |
| `src/lib/progress.ts` | Grading (`gradeLesson`), the one pass rule (`PASS_STARS`, `lessonPassed`), levels, streaks, trends and the key map |
| `src/fun/rhythm.ts` | Chart clock and scheduler, independent of Web Audio |
| `src/fun/audio.ts` | The synth, built on a small fake-able context |
| `scripts/check.ts` | The gate's first step: course data, logic, storage, rhythm, locale and site links |
| `scripts/site-links.ts` | Local file and `#anchor` check for `site/`, called by `check.ts` |
| `scripts/guard.ts` | The gate's last line: bytes, bans, headers, dependency allowlist |
| `scripts/acceptance.ts` | The nine-step release path in a real browser |
| `scripts/screenshots.ts` | The six documentation PNGs, from a seeded demo store |
| `scripts/sites.ts` | Builds `_sites/`: the site, `docs/images/` and `dist/` side by side, plus the deploy manifest |
| `deploy/worker.js` | The Sites entry point: passes requests to the assets binding, one fallback for `/app/` |
| `deploy/site.json` | The site id, both URLs and the build line, for the record |
| `scripts/splain.ts` | One Splain API test call from a synthetic code example; reads `SPLAIN_API_KEY` |
| `scripts/perf.ts`, `scripts/perf/` | The speed harness: build identity, CDP browser, gzip server |
| `site/` | Landing page, blog index and three posts; plain HTML and CSS. The deploy copies `docs/images/*.png` into `images/` |
| `docs/images/` | The six screenshots, used by the README and the site |
| `docs/blog/building-keyflow.md` | Markdown draft of the build log; the HTML post is the published version |
| `docs/marketing.md` | Launch kit: positioning, fact sheet, copy, FAQ and checklist |
| `.github/workflows/pages.yml` | Builds, verifies, runs the Chromium acceptance and publishes the site and the app |

## Project history

Six passes, each ending with a green gate and a dated entry. The table is the
map; [TASKS.md](TASKS.md) is the record, with the measurements, the limits and
the reason behind every moved limit.

| Date | Pass | What it produced |
| --- | --- | --- |
| 2026-12-03 | Floor | Living plan and rulebook, gzip budgets and the guard, course data and grading, one typing surface, one versioned store, the four-step setup with a real baseline, the first games, rhythm engine coverage |
| 2026-12-04 | Measurement and safety | A repeatable five-run speed baseline over CDP, backup/import/two-step erase, the physical-keyboard contract with an honest note for touch |
| 2026-12-06 | Screen | 320 to 1440 px layout pass, the `CourseView` split, the legacy module-preload polyfill removed |
| 2026-12-07 | Gate | Accessibility pass (focus, announcements, honest toggle buttons, contrast), the first full release path, the all-JS limit decision |
| 2026-12-10 | Engines and languages | The release path in Chromium, Firefox and WebKit; English, Spanish and German interface, including the lesson screens; 169 keys per language |
| 2026-12-11 | Publish | Public repository and Pages workflow, the site with three posts, six real screenshots, a fourth rhythm chart, the site link check in the gate |

The order was deliberate. Data and storage came before views, because everything
else reads them. Measurement came before optimisation, so no change could claim a
speed it had not measured. The release path came before the languages, so the
translated screens had a test to land in. Publishing came last, when the gate
could hold the site to the same standard as the app.

## Design rules that keep it small

- **One initial route.** `CourseView` is the only view in the entry. `TypeView`,
  `ProgressView`, `ImpactView`, `FunView` and `LessonView` are dynamic imports.
  The course's `MethodSection` is deferred to a separate chunk and loads near the
  viewport, so its copy is not in the first payload.
- **One typing owner.** `useTypingSession` owns a run; `RunSurface.tsx` owns the
  live stats, the code surface, the guide, the footer and the shared result
  screen. Views configure it; they do not copy it.
- **One storage owner.** `localStorage` appears in two files, both with typed
  helpers around it.
- **One result surface.** Type and lesson runs share `ResultScreen`: one WPM
  header, six metrics, one timeline chart and one Enter-to-continue guard.
- **No runtime dependency beyond React.** No router, no state library, no chart
  library, no date library, no icon package, no CSS framework. Charts are small
  SVGs; icons are local components; dates are a few hundred bytes.
- **No remote asset, ever.** The guard fails the build on a remote URL in CSS or
  HTML, and `bun run check` scans the source for `fetch`, `WebSocket`,
  `sendBeacon` and `XMLHttpRequest`.

## What was rejected, and why

Every item below was considered, costed or measured, and then turned down. None
of them is a bad idea in another product; each one lost here for a reason that is
written in the repository, so the next person can reopen it with evidence instead
of taste.

| Option | Why it lost |
| --- | --- |
| A client router | One route needs no router. `navigate()` is a switch that also resets scroll and moves focus, in fewer bytes than the router alone. |
| A state library | The store is one object in one module with `useSyncExternalStore`. A second state owner would only blur who writes. |
| A CSS framework or utility bundle | It would add kilobytes of unused classes to reach the same layout the hand-written CSS already has: 9.4 kB initial, 14.0 kB in total. |
| A chart library | Three charts, drawn as small SVGs with labels. A library costs more than the charts do. |
| A date library | `dayKey`, `relative` and a short formatter are all the app needs. |
| An icon package | The icons are local components, so there is no extra request and no unknown licence. |
| Web fonts | System fonts render at once, need no network and cost nothing. |
| Analytics or crash reporting | It would be a network call in a product whose promise is none. The crash card and the console are the reporting. |
| Accounts, sync or a cloud store | A typing course does not need an identity. A JSON export covers moving between browsers. |
| A service worker and an installable app | Cache invalidation is its own project, and the app works offline once loaded. A reload needs the server, and the app says so. |
| A separate result chunk | Measured at about 1.2 kB, and a manual chunk is preloaded into the first visit. The shared run chunk is smaller for a new visitor. |
| Translating the lesson text | 19,431 characters times three is a content project, and every typo would become a translation bug. The interface is translated instead. |
| A touch typing path | A phone keyboard cannot teach touch typing. The app shows an honest note on coarse pointers and supports a paired hardware keyboard. |
| An HTML escape hatch | `dangerouslySetInnerHTML` would remove React's escaping from the one product that shows user-shaped text. It is banned by the guard. |
| Playwright as a dependency | The Chromium release path uses the DevTools protocol and no package. Firefox and WebKit load Playwright from an outside folder only when asked. |
| A second UI framework for the games | The games use the same React, the same CSS variables and the same store. A second runtime would double the page for a smaller result. |

## Testing

**`bun run check`** covers data and pure logic:

- every lesson id, text, focus key, finger mapping and printable character;
- tracks, drills, combo, dates, grading and level maths;
- the rhythm scheduler, derived from the chart end, against a fake Web Audio
  context and a controlled clock, including pause and resume;
- two-key jump input through the production keydown adapter, in both orders;
- storage parsing for legacy, current, malformed and future documents, plus the
  read-only gate;
- backup envelope round trip and every rejection rule;
- shared result metrics and timeline shaping;
- locale completeness, placeholders, duplicate text, fallback and interpolation;
- every local `href` and `src` in `site/`: each file must exist and each
  `#anchor` must belong to its target page. Published `images/*` links resolve to
  `docs/images/`, which the Pages workflow copies into the site. Remote URLs are
  not fetched, so the gate never needs the network.

**`bun run build`** runs `tsc --noEmit` and the production build. TypeScript is
strict, with `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`
and `verbatimModuleSyntax`.

**`bun scripts/guard.ts`** checks the dependency allowlist, banned source
patterns, the security headers, the cache policy and the byte budgets. It parses
real imports with the TypeScript AST and self-tests its own scanners against
probes and fixtures.

**`bun run acceptance`** drives the release path in a real browser with real key
and mouse events. Nine steps:

1. The default shell is English and storage is empty.
2. Onboarding, a 94-character baseline, preferences and the plan.
3. A full lesson typed with exactly one store write.
4. Reload, then the progress and time-saved reports.
5. Corrupt JSON falls back to onboarding.
6. A half-valid store keeps the good record and drops the bad one.
7. A store that throws still lets the wizard run; the language picker sets
   `html lang`, stores the choice and translates the tooltips.
8. Spanish on a seeded lesson: the brief, the typing hints, the footer, the
   result screen, and back to English without a reload.
9. The four-finger reset path: its course-home card, eight cards, heading focus,
   a lesson round trip, a seeded one-star lesson whose card stays open and
   reopens it, the two-star pass note, and the strict and bench drills.

Chromium runs over CDP with no extra package and gates every Pages publish: the
workflow runs `bun run verify`, then `bun run acceptance -- --skip-build`
against that build. Firefox and WebKit need a Playwright install outside the
project and stay manual:

```bash
mkdir -p /tmp/kf-pw && cd /tmp/kf-pw
printf '{"name":"kf-pw","private":true,"type":"module"}\n' > package.json
bun add playwright@1.65.2
cd - && KF_PLAYWRIGHT="$(cygpath -w /tmp/kf-pw)" bun run acceptance -- --skip-build --browser firefox
```

**`bun run perf`** builds the app, serves `dist` with gzip 9 over loopback and
drives headless Chromium with the DevTools Slow 4G preset and 4× CPU throttling.
It prints a table by default, JSON with `--json`, and warns below three runs that
the result is a smoke test, not a baseline.

## Budgets

All sizes are gzip bytes at level 9. "Initial" means what `dist/index.html` loads
before any interaction. Measured on 2026-12-24.

| Budget | Limit | Current |
| --- | ---: | ---: |
| Initial JS | 94 kB | 93.2 kB |
| Initial CSS | 10 kB | 9.4 kB |
| Initial HTML | 3 kB | 0.8 kB |
| Initial total | 103 kB | 102.7 kB |
| Total JS, all lazy chunks | 150 kB | 149.8 kB |
| Total CSS, all chunks | 14 kB | 14.0 kB |
| Largest single JS chunk | 94 kB | 93.2 kB |
| JS/CSS assets | 20 | 20 |
| Total shipped gzip | 165 kB | 164.8 kB |

The budgets are enforced by `bun scripts/guard.ts`, which measures every shipped
byte and fails the build on a violation. They are not targets to grow into.

A limit is either fixed or raised on purpose. Every raise in the repository has a
dated reason: what was added, what was measured, what was traded, and why a
smaller option was not enough.

| Date | Change | Reason |
| --- | --- | --- |
| 2026-12-07 | All JS 125 → 126 kB | 26 bytes of headroom after the accessibility pass; an audit found no removable weight |
| 2026-12-10 | Initial JS 90 → 93, total 100 → 102, all JS 126 → 132, largest 90 → 92, shipped 140 → 147, assets 16 → 18 | English, Spanish and German interface; translated text cannot be tree-shaken |
| 2026-12-10 | Initial total 102 → 103, all JS 132 → 135, largest 92 → 93, shipped 147 → 150 | Lesson intro, typing screen and result screen moved into the dictionaries |
| 2026-12-17 | All JS 139 → 140, shipped 154 → 155 kB | Payback round mini-game in the missed-key drill adds 0.6 kB for the cue line, live target chips and cleared-board result; no dependency, schema, CSS or asset |
| 2026-12-17 | All JS 140 → 144, shipped 155 → 159 kB | Deeper drill text pools (43 home-row phrases, 86 prose passages, 76 code lines; 11,930 characters) add 4.0 kB to the entry; initial JS/total stay inside their fixed limits; no dependency, schema, CSS or asset |
| 2026-12-17 | Initial JS 93 → 94, largest 93 → 94, all JS 144 → 150, shipped 159 → 165 kB | Course grew to 60 lessons and 18,360 characters (15 new lessons plus deeper texts): the lesson text chunk adds 4.7 kB and the new lesson metadata adds 1.0 kB to the entry; no dependency, schema, CSS or asset |

A silent raise, a suppression, or a skipped check is a bug, not a release.

## Performance

`bun run perf` builds the app, serves it with gzip 9 over loopback, and drives
headless Chromium with the DevTools Slow 4G preset and 4× CPU throttling at
1280×900. Five runs on 2026-12-04 on one Windows 11 machine (11th Gen i5-11400,
software rendering) gave:

| Stage | Median |
| --- | ---: |
| Cold load | 1,848 ms |
| First contentful paint | 2,188 ms |
| Largest contentful paint | 2,188 ms |
| First navigation | 738 ms |
| Lesson intro | 638 ms |
| Lesson start | 14 ms |
| Typing key to next frame | 9 ms (p95 20 ms) |

These are local headless numbers from one machine, not field data. There is no
CrUX, no real-user monitoring, and no CDN or TLS in the measurement. Contentful
paint lands about 0.35 s after the load event, so a change that only shrinks bytes
is not automatically a perceived improvement. A later run on the split course
build reproduced the same shape within run-to-run noise.

## Browser support

Verified on 2026-12-10 with the same eight-step path at 1280×900:

| Engine | Build used | Result |
| --- | --- | --- |
| Chromium | Edge 158.0.4370.61 (CDP) | 8/8 |
| Firefox | Firefox 159.0 (Playwright build) | 8/8 |
| WebKit | WebKit 27.2 (Playwright build) | 8/8 |

One honest difference between engines: a failed dynamic import reports different
wording. Chromium says "Failed to fetch dynamically imported module", Firefox says
"error loading dynamically imported module", and WebKit says "Importing a module
script failed." The crash card, its role and the recovery are identical.

## Accessibility

- Focus is never dropped when a view, lesson or dialog closes. A result screen
  focuses its own heading, a closed lesson returns focus to the plan line, and a
  confirmation focuses its safe action and returns to the trigger.
- Results are announced properly. The result heading carries the full sentence
  through `aria-describedby` instead of a live region that mounts with its text
  already inside it.
- Pickers and track switchers are toggle buttons with `aria-pressed` and a named
  group, not tabs without a tabpanel.
- Charts carry a value-bearing label, star rows are labelled images, and heat-map
  keys announce their own accuracy instead of relying on colour.
- Layout was checked from 320 px to 1440 px, including the 720 px reflow that
  200% zoom produces. No page-level horizontal scrolling.
- `prefers-reduced-motion: reduce` is handled globally: the caret blink, confetti
  and judge pop are suppressed.
- The lowest measured text contrast is 4.87:1, above the WCAG AA threshold. Card
  backgrounds are gradients, so real ratios on cards are slightly lower than the
  sampled figure.

Known limit: typing a lesson with a screen reader is impractical. The code surface
is a run of 32-character spans under one label, which is readable, but
per-character feedback is visual.

## Security headers

`public/_headers` is deliberately strict and ships with the app:

- `Content-Security-Policy: default-src 'self'; script-src 'self'; ...;
  object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Cache-Control: public, max-age=31536000, immutable` for `/assets/*`
- `Cache-Control: no-cache` for `/` and `/index.html`

The guard test asserts these directives, so a header cannot quietly disappear.
The file is only applied by a host that understands it (Netlify, Cloudflare Pages,
and similar). A plain static server ignores it, and so does `vite preview`.

## Deployment

The app is static files. There is no server code, no database and no rewrite
rule, because it is a single page with hash-free client state.

**GitHub Pages.** `.github/workflows/pages.yml` builds the app, runs the full gate
and the nine-step Chromium acceptance, then publishes two things: the project
site from `site/` at the root, and the production build at `/app/`. The workflow
runs on every push to `main` and can be started by hand.

The build sets Vite `base` to `'./'`, so the same `dist/` works at a domain root
and under a subpath such as `/keyflow/app/`; there is no client router, so no
other path depends on the document's directory.

**Sites (the main release).** `bun run verify && bun run sites` builds `_sites/`:
the project site at the root, the images, and the production build under `app/`.
`deploy/worker.js` is the entry point. It does not rewrite clean URLs, because
the assets layer already serves `/blog/` and `/blog/making-keyflow`; a rewrite
loops. It answers a 404 under `/app/` with the app shell, and passes everything
else through. `deploy/site.json` records the site id and both URLs. Deploy the
`_sites/manifest.json` to the preview environment first, then to production.

**Any static host.** Copy `dist/` and `site/` to the host, then apply
`public/_headers` (or the host's equivalent). Check the result with `curl -I` on
`/`, `/index.html` and one hashed asset; confirm `no-cache` on the shell,
`immutable` on assets, and no source maps. Then run the acceptance path against
the deployed origin, not localhost.

**Header status (K-09).** GitHub Pages cannot set response headers. On Sites,
`curl -I` shows `Cache-Control: public, max-age=0, must-revalidate` on every
file, including hashed assets, and no CSP, COOP, CORP, `nosniff`, permissions,
referrer or HSTS header. The policy in `public/_headers` is therefore still not
live anywhere. The app needs no network and no inline script, so its own CSP
requirement is `'self'`, but that is a statement about the app, not a header the
host sends.

## The project site and the blog

`site/` is a small static site, plain HTML and one CSS file, no build step and no
JavaScript. It links to the app, explains the course, shows the measured numbers
and the screenshots, and hosts three posts:

- [Why I built a typing course that refuses to grow](site/blog/why-i-built-keyflow.html)
- [Build log: a typing course in 149 kB](site/blog/build-log.html)
- [The making of Keyflow: 32 tasks, one gate](site/blog/making-keyflow.html)

The build log also lives in the repository as Markdown at
[docs/blog/building-keyflow.md](docs/blog/building-keyflow.md); the HTML pages are
the published versions. Every local link and `#anchor` in `site/` is checked by
`bun run check`, and the Pages workflow copies `docs/images/*.png` into the
published tree. Launch copy, FAQ and the "what not to claim" list are in
[docs/marketing.md](docs/marketing.md).

## Limitations

- **Physical keyboard only.** There is no touch typing path, by design. Phones
  and tablets get an honest note, not a pretend keyboard.
- **Local data only.** Clearing browser storage, or a browser that evicts it,
  loses progress unless you exported a backup. Import and reset exist for this.
- **No sync, no accounts.** A deliberate product choice, not a missing feature.
- **The host counts page views.** The app makes no network request after its
  assets load, but the hosting edge adds an anonymous Cloudflare page-view
  beacon to the HTML it serves. It sees a page load, not your typing, and
  Keyflow ships no analytics of its own. A local copy served by you has none.
- **No offline install.** There is no service worker. A loaded page keeps
  working, but a reload needs the server.
- **Browser regression in CI is Chromium only.** The Pages workflow runs
  `bun run verify` and then the nine-step `bun run acceptance -- --skip-build`
  in Chromium before it publishes, so a broken flow blocks the publish. Firefox
  and WebKit runs and real-device checks are still manual, and `verify` itself
  stays browser-free.
- **Safari is unverified.** WebKit engine runs are evidence about the engine, not
  about Safari's storage and privacy behaviour.
- **The header policy is not live.** GitHub Pages cannot set response headers,
  and Sites sends only a generic `Cache-Control`. The CSP, COOP, CORP and HSTS
  lines in `public/_headers` describe the app's needs; no host has sent them
  yet. See [Deployment](#deployment).
- **Only the interface is translated.** Lesson texts, practice snippets, game copy
  and the method section are English in all three languages.
- **Spanish and German are the author's own writing.** No native review, so a
  wording mistake is possible. A later pass fixed five strings that had changed a
  meaning or broken a case.

## Roadmap

The plan lives in [TASKS.md](TASKS.md), one active task at a time, with dated
evidence for everything done.

- **K-09: verify edge headers.** Blocked on a host that can set response headers.
- Then the release gate: a clean-install `verify`, uninflated budgets, a recorded
  acceptance pass, and documentation that matches the build.

Everything else is done and recorded with its evidence: the cross-browser pass,
the accessibility audit, the responsive pass, backup and migration, the rhythm
engine coverage, and the interface languages.

## FAQ

**Is it free?** Yes. The app runs locally, and the code is open source under the
MIT licence: read it, change it, run your own copy, or sell a product built on
it. The lesson text comes under the same licence. See [Licence](#licence).

**What is the streak freeze?** One free pass for one missed day. If a run lands
the day after a gap of exactly one day, the gap is saved and the freeze is spent.
It clears again when the chain reaches seven days. Two missed days in a row still
reset the streak.

**Where is my data?** In this browser, under three local keys. There is no server
and no account. If you clear site data, the progress goes with it.

**Does it work offline?** There is no service worker, so there is no installable
offline mode. Once the page is loaded it needs no network, and it never sends
anything anywhere. A reload needs the server again.

**Why no accounts?** A typing course does not need one. Local data plus an export
file covers moving between browsers, and it keeps the app small and private. The
trade is honest: sync and multi-device progress are not included.

**Can I import and export?** Yes. Export writes one JSON file with your store and
the time-saved assumptions. Import checks format, version, record shapes and file
size, shows a summary, and replaces data only after you confirm. Reset-all is a
two-step erase.

**Does it teach code?** Yes. The code track covers syntax-shaped text, brackets and
indentation, and Tab skips indentation in any lesson.

**Does it work on a phone?** You can read it on a phone, and a paired hardware
keyboard works once the code surface is focused. There is no touch typing path.

**How big is it?** About 164.8 kB gzip for everything: 93.2 kB of initial
JavaScript, 9.4 kB of initial CSS, 0.8 kB of HTML (102.7 kB initial in total),
and the rest in lazy chunks, including the Spanish and German dictionaries and
the reset path. The guard test
fails the build if a limit is crossed.

## Troubleshooting

- **`bun: command not found`.** Install Bun, or run the scripts with the Bun
  binary that ships with your tooling. Node alone will not run `scripts/*.ts`.
- **The acceptance run cannot find a browser.** The Chromium column needs Edge or
  Chrome installed. Firefox and WebKit need `KF_PLAYWRIGHT`; see [Testing](#testing).
- **The acceptance run types nothing.** A hidden or backgrounded browser tab drops
  key events. Keep the window visible, or use the CDP driver, which sends real key
  events to a headless page.
- **`guard` fails on bytes.** That is the gate doing its job. Trim the change or
  raise the limit deliberately with the measurement written down in
  [TASKS.md](TASKS.md) and [AGENTS.md](AGENTS.md).
- **The app shows a read-only notice.** Your store was written by a newer Keyflow.
  Update the app; nothing is overwritten.
- **Progress disappeared.** Storage was cleared or evicted. Import a backup; the
  store is plain JSON and readable.

## Contributing

- Run `bun run verify` before you open a pull request. A green build is the minimum.
- Do not add a runtime dependency without a written reason in the issue.
- Do not widen a budget, skip a check or add a suppression to make a change pass.
  Fix the change, or argue for the limit in the same place the reason lives.
- Course text goes through `bun run check`: printable ASCII only, every focus key
  present, every character mapped to a finger.
- New interface strings go into `src/lib/i18n.ts` and all three locale files, then
  through `bun run check` for placeholders and duplicates.
- Read [AGENTS.md](AGENTS.md) first. It is the engineering rulebook, not a
  formality.

## Licence

**MIT.** The full text is in [LICENSE](LICENSE).
[LICENSE-SCOPE.md](LICENSE-SCOPE.md) names what it covers.

The licence covers the whole repository, not only the program: the 72 lessons and
their practice text, the drill and review rules, the interface copy in English,
Spanish and German, the project site and blog copy, the screenshots in
`docs/images/`, and the music arrangements synthesised in the games. All of it was
written or made for this project.

One exception: a few practice lines are traditional typing pangrams, such as
"Pack my box with five dozen liquor jugs." and "Sphinx of black quartz, judge my
vow." They were never anyone's property, so no licence is needed for them.

React and React DOM are dependencies with their own MIT licence. They are not part
of this repository.

Reuse is welcome, including in commercial work. Keep the copyright line. A link
back is a courtesy, not a condition.

## Glossary

- **WPM** — words per minute, counted as five characters including spaces. The
  number shown on a result is the finished run, not a projection.
- **Raw speed** — WPM before mistakes are counted, so it is always at least the
  net speed.
- **Accuracy** — correct characters as a share of all typed characters in the
  run.
- **Consistency** — how steady the pace was, from the spread of the timeline.
  A fast, uneven run scores lower than a steady one.
- **Combo** — consecutive correct characters.
- **Stars** — a lesson grade from its own speed and accuracy target: both targets
  reached is three stars, a near miss is two, anything else is one.
- **XP and level** — experience from finished runs and lessons. 300 XP is one
  level.
- **Streak** — consecutive days with at least one finished run. A day saved by
  the freeze counts as a day.
- **Baseline** — the short measured passage in setup that becomes the plan's
  starting score. It is a result, but not a lesson or a benchmark test.
- **Smart review** — a generated drill from the keys with the worst accuracy and
  hesitation in your own history.
- **Flow test** — a longer generated set at a harder target than a lesson.
- **Initial payload** — every byte `dist/index.html` loads before any interaction:
  the entry JavaScript, the initial CSS and the HTML.
- **Lazy chunk** — a JavaScript or CSS file that loads only when its view opens.
- **Budget** — a hard gzip limit checked by `scripts/guard.ts` on every build.
  A budget is either fixed or raised deliberately, with the measurement written
  down.
- **Headroom** — the distance between the measured size and the limit. A feature
  trims before it adds.
- **Store envelope** — the `{ "version": 3, "data": { ... } }` wrapper around the
  saved course. It is what makes migration and the read-only mode possible.
- **Read-only store** — a document written by a newer Keyflow. It is parsed for
  display, never overwritten, and the app shows one update card.
- **Backup** — one JSON file with the store and the time-saved assumptions; import
  checks it before anything is replaced.
- **Reset-all** — the two-step erase of the saved store and time-saved keys,
  which returns the app to setup; the interface language stays.
- **Guard** — the script that measures bytes, checks dependencies, scans source
  patterns and asserts the security headers.
- **Acceptance run** — the nine-step path in a real browser that types a full
  lesson with real key events.
- **FCP and LCP** — first contentful paint and largest contentful paint, the two
  paint timings the speed harness records.

## Credits

- Lesson text, snippets, drills and method copy are original to this project.
- All game audio is synthesised at runtime with the Web Audio API. No recordings,
  no commercial tracks, and no lyrics ship with the app.
- No third-party fonts, icons, analytics or tracking pixels are used.
- Built with React 19, Vite and TypeScript. Bun runs the scripts.
- The method section cites the public research it draws on, with links, and makes
  no claim beyond what those sources say.
