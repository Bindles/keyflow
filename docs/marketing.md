# Keyflow launch kit

Working copy for the public launch of Keyflow at github.com/bindles, with the
project site and app at keyflow-qc9rul.freebuff.site (mirrored on GitHub Pages).
Every claim here is limited to what the repository
can show: measured byte sizes, measured test results, and the recorded acceptance
pass. Nothing in this file promises a speed outcome or field performance.

## Positioning

Keyflow is a typing course for people who want to get better at typing without
creating an account. It is small on purpose: about 149 kB gzip in total, one
initial route, no network calls, no analytics, no sync. The interface ships in
English, Spanish, and German.

It is not a typing test with a leaderboard, and it is not a school. It is a
course with a baseline, a plan, 45 lessons, a finger guide, review that targets
your weak keys, and a private record of every run you finish.

## Fact sheet

Copy-paste facts. Every number below is in the repository or on the live site.

| Field | Value |
| --- | --- |
| Name | Keyflow |
| One line | A local-only typing course that fits in 149 kB. |
| Site | https://keyflow-qc9rul.freebuff.site/ |
| App | https://keyflow-qc9rul.freebuff.site/app/ |
| Mirror | https://bindles.github.io/keyflow/ |
| Source | https://github.com/bindles/keyflow |
| Maker | bindles on GitHub |
| Price | Free to use, no account |
| Licence | Not chosen yet, so the code is not formally open source |
| Size | 149.4 kB gzip in total; 101.8 kB initial payload |
| Lessons | 45 across three tracks; 8,274 characters of practice text |
| Languages | English, Spanish and German interface; the practice text is English |
| Platform | A current browser and a physical keyboard |
| Data | Three local keys, JSON export and import, two-step erase |
| Network | No requests after the assets load |
| Proof | Eight release steps in Chromium, Firefox and WebKit; budget and link guards on every build |
| Press images | Six 1440×900 PNGs in `docs/images/` |
| Contact | Open an issue on the repository |

## Taglines

Pick one per placement; do not stack them.

- Learn to type, for real. No account, no cloud, no nonsense.
- A typing course that fits in 149 kB.
- A typing course that lives in your browser and stays there.
- Your hands, your progress, your machine.
- Small app. Real course. Private by default.
- 45 lessons, three tracks, zero network calls from the app.

## Short description (50 words)

Keyflow is a local-only typing course. Take a short baseline, get a plan, and
work through 45 lessons across three tracks with a live finger guide and review
that targets your weak keys. Progress, games, and time-saved estimates live in
your browser. No account, no sync, no analytics.

## Long description (150 words)

Keyflow is a typing course that runs entirely in your browser. A four-step setup
measures a short baseline, then turns it into a plan: a track, a daily goal, a
finger guide, and a first lesson that fits your hands.

The course covers foundations, everyday typing, and code across 45 lessons and
8,274 characters of practice text. Every key is mapped to the finger that should
press it, and the guide highlights that finger on the next key. Review drills are
built from your own weak keys, so practice follows your mistakes instead of a
fixed list.

Progress is local and inspectable: a speed trend, a key map, a run log, stars and
XP, and a small model that turns current speed into hours a year. You can export a
backup, import it in another browser, or erase everything in two steps.

No account, no sync. The app makes no network call of its own. The whole app ships in about 149 kB.

## Product Hunt style blurb

**Name:** Keyflow

**Tagline:** A local-only typing course that fits in 149 kB.

**Short pitch:** Keyflow teaches touch typing with a real course instead of a
timer: a baseline, a plan, 45 lessons across three tracks, a live finger guide,
and adaptive review. Everything stays in your browser.

**Description:**

Most typing sites want an account before they will show you a lesson. Keyflow
does not have accounts. It has a course.

Start with a short baseline. Get a plan with a track, a daily goal, and a first
lesson. Type through lessons that build one movement at a time, with the correct
finger highlighted on every key. When you finish, the result screen shows speed,
accuracy, consistency, stars, and XP, and the store keeps your weak keys so review
targets them.

There is also a standalone typing test, a time-saved estimate, and three small
games that use the same hands: a falling-note rhythm game, a 50-second word game,
and five finger drills. The music is synthesised in the browser; nothing is
downloaded.

Your data is one versioned document in local storage. Export it as a JSON file to
move it, import it after checking the summary, or erase it in two steps. There is
no server to lose it on and no analytics to sell it.

**Maker's first comment:**

I built Keyflow because every typing tool I tried wanted an email address and a
streak I would lose the moment I switched browsers. This one keeps the course
small and the data local. It is React 19, Vite, and TypeScript with no other
runtime dependency, and the build enforces gzip budgets on every shipped byte. I
would rather tell you what is verified than what is promised: the release path
passes in Chromium, Firefox, and WebKit, and the performance numbers are from one
local machine, not from real users. Happy to answer questions about the byte
budgets, the storage schema, or why the result screen is not its own chunk.

## Social posts

Five short posts. No hashtag spam; add one tag only if the platform needs it.

1. Shipped a typing course that fits in 149 kB. 45 lessons, three tracks, a finger
   guide, and a private record of every run. No account. No network calls. Source
   and numbers in the repo.

2. The nicest bug I fixed this month: every rhythm track went silent for its last
   few seconds. The synth scheduled the bars but forgot the eight-beat intro. The
   test now asserts the music outlasts the final note.

3. Typing tools ask for an email so they can sell you a streak. Keyflow keeps one
   versioned document in your browser, exports it as JSON, and has a two-step
   erase. That is the whole data story.

4. My progress table forced a 320 px phone to scroll 391 px wide. Fixed by stacking
   rows and keeping the header in the DOM for screen readers. Small lesson, good
   habit: test the narrow case with a number, not a screenshot.

5. The same release path now runs in Chromium, Firefox, and WebKit. Eight of
   eight steps in each. The only difference was how each engine words a failed dynamic
   import, which is exactly the kind of thing one browser hides.

## Email announcement

**Subject:** Keyflow is live: a typing course that stays in your browser

Hi,

I built Keyflow, a typing course that runs entirely in your browser.

It has a short baseline, a plan that fits your week, 45 lessons across
foundations, everyday typing, and code, a live finger guide, and review that
targets the keys costing you time. There is also a standalone typing test, a
time-saved estimate, and three small games that use the same hands.

There is no account and no network activity. Your progress is one versioned
document in this browser; you can export it as a file, import it elsewhere, or
erase it in two steps.

The app ships in about 149 kB gzip, with English, Spanish, and German interface
text, including the lessons: the intro, the typing screen and the result screen.
The repository includes the course data, the storage schema, the test scripts,
and an eight-step browser acceptance run that passed in Chromium, Firefox, and
WebKit.

Try it, break it, and tell me what is missing.

bindles
github.com/bindles

## Launch checklist

Ordered, and tied to the real gate. Do not tick a box that was not observed.

**Before the repository is public**

- [ ] `bun run verify` passes from a clean install (delete `node_modules`, run
      `bun install`, then verify).
- [ ] Budgets are unchanged or their raises are documented with a reason.
- [ ] `bun run acceptance` passes in Chromium, and in Firefox and WebKit with a
      Playwright install pointed to by `KF_PLAYWRIGHT`.
- [ ] README matches the shipped build: lesson count, character count, byte
      table, and the evidence date.
- [x] Screenshots exist in `docs/images/` and are embedded in the README and on
      the site (`bun run screenshots`).
- [ ] A licence is chosen and a `LICENSE` file is added, or the README keeps
      saying the licence is not chosen.
- [ ] No secrets, keys, or local paths in the tree; `.gitignore` covers
      `node_modules`, `dist`, and `.env` files.

**Deployment (K-09)**

- [x] Serve the static release tree (site, images, `app/`); no server code, one
      fallback for an unknown path under `/app/`. Done on Sites (K-34).
- [ ] `curl -I` on `/`, `/index.html`, and one hashed asset.
- [ ] Confirm CSP with `script-src 'self'`, plus COOP, CORP, `nosniff`,
      permissions, referrer, frame denial, and HSTS at the edge.
- [ ] Confirm immutable caching on `/assets/*` and `no-cache` on the HTML shell.
- [ ] Run the acceptance path against the deployed origin, not just localhost.
- [ ] Confirm no source maps and no build metadata are served.
- [ ] Re-check that the page makes no network requests beyond its own assets.

**Launch day**

- [ ] Post the short description with one screenshot.
- [ ] Publish the build log and link it from the README.
- [ ] Answer questions with measurements, not adjectives.
- [ ] Keep the "not verified" list visible: Safari on real hardware, real phones,
      screen readers, field performance.

## FAQ

**Is it free?**

The repository is public and the app runs locally. The licence is not chosen yet,
so the code is not formally open source until a licence file is added. Read the
README section before you reuse it.

**Where is my data?**

In your browser's local storage, under three keys: your course store, your
time-saved assumptions and your interface language. There is no server and no
account. If you clear site data, all three go with it.

**Does it work offline?**

There is no service worker, so there is no installable offline mode. Once the page
is loaded it needs no network to run, and it never sends anything anywhere. A
reload needs the server again.

**Why no accounts?**

A typing course does not need one. Local data plus an export file covers moving
between browsers, and it keeps the app small and private. The trade is honest:
sync and multi-device progress are not included.

**Can I import and export?**

Yes. Export writes one JSON file with your store and the time-saved assumptions.
Import checks the format, version, record shapes, and file size, shows a summary,
and replaces data only after you confirm. Reset-all is a two-step erase of both
keys.

**What languages does it speak?**

The interface is available in English, Spanish, and German, picked from the
`EN / ES / DE` control in the top bar. Lesson texts and game copy are English in
all three; the translation covers navigation, the course home, the plan line, and
the setup wizard.

**Does it teach code?**

Yes. The code track covers syntax-shaped text, brackets, and indentation, with Tab
to skip indentation in any lesson. The everyday track stays on prose, so the two
do not blur.

**Does it work on a phone?**

You can read it on a phone, and a paired hardware keyboard works once the code
surface is focused. There is no touch typing path, and the app says so instead of
pretending.

**How big is it?**

About 149.4 kB gzip for everything: 92.4 kB of initial JavaScript, 9.4 kB of
initial CSS, 0.8 kB of HTML, and the rest in lazy chunks (including the Spanish
and German interface dictionaries and the games). The exact table is in the
README, and the guard fails the build if a limit is crossed.

## Answers to likely comments

Short replies for a launch thread. Keep them factual; link the repository when a
number is involved.

**Why is there no account or sync?**

A typing course does not need an identity. Local data plus one JSON export covers
moving between browsers. Sync would need a server, a policy and a privacy story,
and it would make the product bigger than the problem.

**Is it open source?**

The repository is public, but no licence is chosen yet, so reuse is not granted.
That is a decision for the owner, not an accident, and the README says so.

**Why no phone version?**

A phone keyboard cannot teach touch typing. The app shows an honest note on touch
devices instead of pretending. A paired hardware keyboard works once the text
surface has focus.

**How do you know it works?**

`bun run verify` checks the data, the logic, the types, the bytes, the headers and
the site links on every build. The release path types a full lesson with real key
events and passes in Chromium, Firefox and WebKit. What is not verified is listed
on the site: Safari on real hardware, real phones, screen readers and edge
headers.

**Why care about 149 kB?**

Bytes are the part of performance a small project can control completely. A hard
budget turns "should we add this?" into a measurement, and it keeps the page
quick on a slow connection. The README records every raise with its reason.

**Does it track anything?**

No. There is no analytics, no telemetry, no font request and no CDN. After the
assets load, the network panel is quiet. The guard fails the build on a remote URL
or a network API.

**Can I add my own lessons?**

Yes, in the repository: `src/data/course.ts`, then `bun run check`. The check will
reject a duplicate id, a focus key that is missing from the text, a character
without a finger mapping, or anything outside printable ASCII. There is no
in-app lesson editor, and none is planned.

**Why is the interface translated but not the lessons?**

8,274 characters times three languages is a content project, and every typo would
become a translation bug. The interface is what a learner meets before they type,
so that is what ships in three languages.

**How was it made?**

The [making-of post](https://keyflow-qc9rul.freebuff.site/blog/making-keyflow.html)
and [`TASKS.md`](https://github.com/bindles/keyflow/blob/main/TASKS.md) have the
order of work, the rejected options and the dated evidence.

## What not to claim

- No speed guarantee. "Learn in a week", "double your speed", and any specific
  words-per-minute promise are out. The course has targets; results are yours.
- No field performance. The load and typing numbers come from one local headless
  machine. Do not turn them into "loads in under two seconds" for real users.
- No "works in every browser". Say Chromium, Firefox, and WebKit engine evidence,
  and name the gaps: macOS and iOS Safari, real phones, screen readers.
- No commercial music claim. All audio is synthesised, and the songs are original
  arrangements with no recordings or lyrics.
- No privacy certification. Say what the code does: no network calls, no
  analytics, local storage only. Do not imply an audit that did not happen.
- No "open source" until a licence file exists.
- No invented users, testimonials, or quotes. There are none in the repo.

## Assets

- Screenshots: six PNGs in `docs/images/` — course home, lesson intro, typing
  surface with the finger guide, result screen, Progress and Rhythm Run — each
  captured at 1440×900 from the production build with a local demo store. The
  site copies them to `images/` at deploy; light and dark are not separate
  themes, the app is dark.
- Still needed: a social card image, once a host and a canonical URL exist.
- A short screen recording of one lesson, under 30 seconds, no audio.
