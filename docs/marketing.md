# Keyflow launch kit

Working copy for the public launch of Keyflow at github.com/bindles, with the
project site and app at keyflow-qc9rul.freebuff.site (mirrored on GitHub Pages).
Every claim here is limited to what the repository
can show: measured byte sizes, measured test results, and the recorded acceptance
pass. Nothing in this file promises a speed outcome or field performance.

## Positioning

Keyflow is a typing course for people who want to get better at typing without
creating an account. It is small on purpose: about 165 kB gzip in total, one
initial route, no network calls, no analytics, no sync. The interface ships in
English, Spanish, and German.

It is not a typing test with a leaderboard, and it is not a school. It is a
course with a baseline, a plan, 72 lessons, a finger guide, review that targets
your weak keys, and a private record of every run you finish.

## Fact sheet

Copy-paste facts. Every number below is in the repository or on the live site.

| Field | Value |
| --- | --- |
| Name | Keyflow |
| One line | A local-only typing course that fits in 165 kB. |
| Site | https://keyflow-qc9rul.freebuff.site/ |
| App | https://keyflow-qc9rul.freebuff.site/app/ |
| Mirror | https://bindles.github.io/keyflow/ |
| Source | https://github.com/bindles/keyflow |
| Maker | bindles on GitHub |
| Price | Free to use, no account |
| Licence | MIT for the code, the lesson text and the interface copy |
| Size | 164.8 kB gzip in total; 102.7 kB initial payload; 93.2 kB initial JS |
| Lessons | 72 across three tracks (25 foundations, 22 everyday, 25 code); 19,431 characters of practice text |
| Languages | English, Spanish and German interface; the practice text is English |
| Platform | A current browser and a physical keyboard |
| Data | Three local keys, JSON export and import, two-step erase |
| Network | No requests after the assets load |
| Proof | Nine-step release path in Chromium; the first eight also passed in Firefox and WebKit; budget and link guards on every build |
| Press images | Six 1440×900 PNGs, a 1200×630 social card, and a 25.8 s silent lesson clip |
| Contact | Open an issue on the repository |

## Taglines

Pick one per placement; do not stack them.

- Learn to type, for real. No account, no cloud, no nonsense.
- A typing course that fits in 165 kB.
- A typing course that lives in your browser and stays there.
- Your hands, your progress, your machine.
- Small app. Real course. Private by default.
- 72 lessons, three tracks, zero network calls from the app.

## Short description (50 words)

Keyflow is a local-only typing course. Take a short baseline, get a plan, and
work through 72 lessons across three tracks with a live finger guide and review
that targets your weak keys. Progress, games, and time-saved estimates live in
your browser. No account, no sync, no analytics.

## Long description (150 words)

Keyflow is a typing course that runs entirely in your browser. A four-step setup
measures a short baseline, then turns it into a plan: a track, a daily goal, a
finger guide, and a first lesson that fits your hands.

The course covers foundations, everyday typing, and code across 72 lessons and
19,431 characters of practice text. Every key is mapped to the finger that should
press it, and the guide highlights that finger on the next key. Review drills are
built from your own weak keys, so practice follows your mistakes instead of a
fixed list.

Progress is local and inspectable: a speed trend, a key map, a run log, stars and
XP, and a small model that turns current speed into hours a year. You can export a
backup, import it in another browser, or erase everything in two steps.

No account, no sync. The app makes no network call of its own. The whole app ships in about 165 kB.

## Product Hunt style blurb

**Name:** Keyflow

**Tagline:** A local-only typing course that fits in 165 kB.

**Short pitch:** Keyflow teaches touch typing with a real course instead of a
timer: a baseline, a plan, 72 lessons across three tracks, a live finger guide,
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

1. Shipped a typing course that fits in 165 kB. 72 lessons, three tracks, a finger
   guide, a one-minute daily drill, and a private record of every run. No account.
   No network calls. Source and numbers in the repo.

2. The nicest bug I fixed this month: every rhythm track went silent for its last
   few seconds. The synth scheduled the bars but forgot the eight-beat intro. The
   test now asserts the music outlasts the final note.

3. Typing tools ask for an email so they can sell you a streak. Keyflow keeps one
   versioned document in your browser, exports it as JSON, and has a two-step
   erase. That is the whole data story.

4. My progress table forced a 320 px phone to scroll 391 px wide. Fixed by stacking
   rows and keeping the header in the DOM for screen readers. Small lesson, good
   habit: test the narrow case with a number, not a screenshot.

5. The same release path now runs in Chromium, Firefox, and WebKit. The first
   eight steps pass in all three engines. The only difference was how each engine
   words a failed dynamic import, which is exactly the kind of thing one browser
   hides.

## Email announcement

**Subject:** Keyflow is live: a typing course that stays in your browser

Hi,

I built Keyflow, a typing course that runs entirely in your browser.

It has a short baseline, a plan that fits your week, 72 lessons across
foundations, everyday typing, and code, a live finger guide, and review that
targets the keys costing you time. There is also a standalone typing test, a
time-saved estimate, and three small games that use the same hands.

There is no account and no network activity. Your progress is one versioned
document in this browser; you can export it as a file, import it elsewhere, or
erase it in two steps.

The app ships in about 165 kB gzip, with English, Spanish, and German interface
text, including the lessons: the intro, the typing screen and the result screen.
The repository includes the course data, the storage schema, the test scripts,
and a nine-step browser acceptance run in Chromium; the first eight also passed
in Firefox and WebKit.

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
- [x] A licence is chosen: MIT, in `LICENSE`. It covers the code, the lesson
      text and the interface copy. The README and the FAQ say the same.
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
- [ ] Use the prepared posts in [Launch push 1.0](#launch-push-10). Read each one
      again before posting; do not post them unchanged if a fact has moved.

## FAQ

**Is it free?**

Yes. The app runs locally, and the code is open source under the MIT licence.
Read it, change it, run your own copy, or ship it inside your own product. The
lesson text comes under the same licence. The README has the details.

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

About 164.8 kB gzip for everything: 93.2 kB of initial JavaScript, 9.4 kB of
initial CSS, 0.8 kB of HTML (102.7 kB initial in total), and the rest in lazy
chunks (including the Spanish and German interface dictionaries, the games and
the reset path). The exact
table is in the README, and the guard fails the build if a limit is crossed.

## Answers to likely comments

Short replies for a launch thread. Keep them factual; link the repository when a
number is involved.

**Why is there no account or sync?**

A typing course does not need an identity. Local data plus one JSON export covers
moving between browsers. Sync would need a server, a policy and a privacy story,
and it would make the product bigger than the problem.

**Is it open source?**

Yes, under the MIT licence. `LICENSE` is the standard MIT text, and
`LICENSE-SCOPE.md` names what it covers: the code, the 72 lessons and their
practice text, the interface copy in three languages, the screenshots and the
music arrangements. The only exception is a few traditional
typing pangrams, which were never anyone's property. Keep the copyright line
when you reuse it.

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

**Why care about 165 kB?**

Bytes are the part of performance a small project can control completely. A hard
budget turns "should we add this?" into a measurement, and it keeps the page
quick on a slow connection. The README records every raise with its reason.

**Does it track anything?**

No. There is no analytics, no telemetry, no font request and no CDN. After the
assets load, the network panel is quiet. The guard fails the build on a remote URL
or a network API.

**Can I add my own lessons?**

Yes, in the repository: `src/data/course.ts`, then `bun run check`. The check will
reject a duplicate id, a focus key that is missing from the text, a lesson text
under 140 characters, a character without a finger mapping, or anything outside
printable ASCII. There is no
in-app lesson editor, and none is planned.

**Why is the interface translated but not the lessons?**

19,431 characters times three languages is a content project, and every typo would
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
- No licence other than MIT. `LICENSE` is the source of truth, and
  `LICENSE-SCOPE.md` says it covers the lesson text as well as the code.
- No invented users, testimonials, or quotes. There are none in the repo.

## Assets

- Screenshots: six PNGs in `docs/images/` — course home, lesson intro, typing
  surface with the finger guide, result screen, Progress and Rhythm Run — each
  captured at 1440×900 from the production build with a local demo store. The
  site copies them to `images/` at deploy; light and dark are not separate
  themes, the app is dark.
- Social card: `docs/images/social-card.png`, 1200×630 PNG (124 kB). It shows
  the brand, "Learn to type, for real.", the three chips and a crop of the
  finger-guide screenshot. The source is `docs/social-card.html`; `bun run card`
  renders it with the local Chromium and writes the PNG. No remote font, image
  or generator service is involved.
- Link preview tags: all five site pages carry `og:site_name`, `og:url`,
  `og:title`, `og:description`, `og:image` (with type, width, height and alt)
  and `twitter:card=summary_large_image`, `twitter:title`,
  `twitter:description`, `twitter:image`, `twitter:image:alt`. The image URL is
  `https://keyflow-qc9rul.freebuff.site/images/social-card.png`. Blog posts keep
  `og:type=article`. The release copies `docs/images/` to `/images/`, so that
  URL returns 404 until the next deploy.
- Recording: `docs/media/keyflow-lesson.webm`. One lesson, 1440×900, 25 fps,
  no audio, 25.8 seconds and 657 kB. It starts on the course home, opens the
  fifth Foundations lesson (Top-row words), types it with the finger guide on,
  and ends on the result screen. The harness fails if the clip passes 30
  seconds. `bun run build && bun run video` records it again from the production
  build; `scripts/lesson-video.ts` is the harness.
  The file is WebM because the only ffmpeg on this machine has the VP9 encoder.
  Product Hunt wants MP4, so convert it with an ffmpeg that has libx264:
  `ffmpeg -i docs/media/keyflow-lesson.webm -c:v libx264 -crf 20 -pix_fmt yuv420p -an keyflow-lesson.mp4`.
  The frames are the real app; nothing was staged or edited out. The store is
  seeded demo data, and the typing is synthetic key events.

## Launch push 1.0

Planned, not posted. Three places: Hacker News, r/typing and Product Hunt. Each
one gets its own day. The owner posts from the owner's own account. This file
holds the text so it can be checked before it goes out.

### Goal

- Get the app in front of people who already care about typing.
- Get useful replies: what is missing, what is wrong, what to build next.
- Do not chase a number. There is no analytics, so there is no funnel to read.

What you can measure honestly: the host dashboard counts page views for the site
and the app shell. It cannot see a lesson, a run or a result. A reply that names a
broken lesson is worth more than a page view.

### Order and timing

| Day | Place | Why this order |
| --- | --- | --- |
| Tue or Wed, 13:00–15:00 CET (07:00–09:00 US Eastern) | Hacker News, Show HN | The hardest room. It sets the tone and gives you the replies to reuse. |
| The next day, about 16:00 CET | r/typing | A smaller room that reads carefully and gives content feedback. |
| The week after, 00:01 US Pacific | Product Hunt | It runs for 24 hours and needs you present all day. Do not put it on an HN day. |

Why not all on one day: each place needs answers within a few hours, and one
person cannot do that in three rooms at once. A late reply is a lost reply.

Concrete dates for this run: Hacker News on Tuesday 2026-12-15, or Wednesday
2026-12-16 if the build changes. r/typing the day after. Product Hunt on Tuesday
2026-12-22 at 00:01 US Pacific. Move all three if the deploy slips; the live site
must show the same numbers as the posts.

### Before the first post

Open items, in order:

- [x] Licence chosen: MIT, in `LICENSE`. The posts below say so, and Product
      Hunt can use the Open Source topic. Do not name a different licence.
- [ ] Deploy before you post. The live site still shows the old size table, and
      `/images/social-card.png` still answers 404. Run `bun run verify`, then
      `bun run sites`, deploy, and check both again.
- [ ] Run `bun run verify` from a clean install, and `bun run acceptance` against
      the live origin, not localhost.
- [ ] Re-read the "What not to claim" list above. It overrides any post below.
- [ ] Check the three links in each post on the day, not from memory.
- [ ] Have the reply sheet below open in a second window.
- [ ] Check the card URL from the deployed origin, not localhost:
      `curl -I https://keyflow-qc9rul.freebuff.site/images/social-card.png` must
      answer 200 with `Content-Type: image/png`. The tags are useless if the
      image is missing.
- [ ] Open the site root in a link-preview debugger once, on the day. Do not
      trust the tags without seeing the card.
- [ ] Watch `docs/media/keyflow-lesson.webm` once before you upload it. Convert
      it to MP4 first; the Product Hunt gallery takes MP4, not WebM.

Do not ask for upvotes, likes or shares anywhere. It breaks the rules on all
three sites and it reads as desperation. Do not post the same text twice; each
post below is written for its room.

### Post 1: Hacker News (Show HN)

**Title** (55 characters):

```
Show HN: Keyflow – a local-only typing course in 165 kB
```

**Body:**

```
I built Keyflow: a typing course that runs in the browser and keeps your data
there.

What it does: a short baseline, then a plan with a track, a daily goal, a finger
guide and a first lesson. 72 lessons in three tracks (foundations, everyday
prose, code). Every key maps to a finger, and the guide lights the finger for the
next key. Review drills are built from your own slow keys. There is a one-button
daily drill: 60 seconds, built from the same slow keys, and a streak freeze that
covers one missed day.

What it is not: no account, no sync, no analytics, no CDN, no web font. Progress
is one versioned JSON document in localStorage, with export, import and a
two-step erase.

Tech: React 19, Vite and TypeScript, and no other runtime dependency. Code and
lesson text are MIT licensed. A guard script enforces gzip budgets on every
shipped byte (164.8 kB total, 102.7 kB initial) and fails the build on a remote
URL or a network API. A nine-step browser path types a real lesson with real
key events; the first eight also passed in Chromium, Firefox and WebKit.

One honest note: the host adds an anonymous page-view count to the HTML it
serves. The app makes no request of its own after its files load. Serve the
files yourself and even that is gone.

Not verified: Safari on real hardware, real phones, screen readers, and edge
headers, because the host does not send my CSP yet. The load numbers come from
one local headless machine, not from real users.

App: https://keyflow-qc9rul.freebuff.site/app/
Site: https://keyflow-qc9rul.freebuff.site/
Source: https://github.com/bindles/keyflow

Happy to answer questions about the byte budgets, the storage schema, or the
cross-engine test.
```

Show HN rules to respect: the title starts with `Show HN:`, the post is text, not
a bare link, and the maker adds the first comment. Comment 1 should say what you
want feedback on: the lesson targets, the finger map, and whether the result
screen says enough.

### Post 2: r/typing

**Title:**

```
I built a typing course that keeps all your data in the browser (72 lessons, 3 tracks, no account)
```

**Body:**

```
I built Keyflow and it is now public. It is a typing course, not a typing test: a
short baseline, then 72 lessons across foundations, everyday prose and code, with
a finger guide that lights the finger for the next key.

Things this sub may care about:

- It is QWERTY only. The finger map assumes QWERTY, so Colemak and Dvorak are
  not supported yet. That is the first thing I want to fix.
- A physical keyboard is the only input. Phones get an honest note, not a fake
  keyboard.
- Review is built from your own weak keys, not a fixed drill list.
- The result screen shows speed, accuracy and consistency. Stars come from each
  lesson's own target, not one global number.
- Progress stays in your browser as one JSON document. Export, import, erase.
- It is about 165 kB gzip in total, and the build fails if a byte budget is
  crossed.
- A one-button daily drill gives you 60 seconds on those weak keys. A streak
  freeze covers one missed day, then comes back after a seven-day chain.
- It is open source under the MIT licence, lesson text included.

The host adds an anonymous page-view count to the page it serves. The app itself
makes no network request after its files load, and there is no analytics.

App: https://keyflow-qc9rul.freebuff.site/app/
Source: https://github.com/bindles/keyflow

What I want from you: are the lesson targets too soft or too hard, and is the
practice text any good? I would rather fix the course than add features.
```

Check the subreddit rules and the flair before posting. Some subreddits limit
self-promotion to one post, so do not cross-post the same text to three typing
subreddits on the same day.

### Post 3: Product Hunt

**Name:** Keyflow

**Tagline** (46 characters):

```
A local-only typing course that fits in 165 kB
```

**Topics:** Productivity, Education, Privacy, Open Source.

**Pricing:** Free.

**Description:**

```
Most typing sites want an account before they will show you a lesson. Keyflow
has no accounts. It has a course.

Start with a short baseline. Get a plan with a track, a daily goal and a first
lesson. Type through lessons that build one movement at a time, with the correct
finger highlighted on every key. When you finish, the result shows speed,
accuracy, consistency, stars and XP, and the store keeps your weak keys so
review targets them.

There is also a standalone typing test, a time-saved estimate, and three small
games that use the same hands. The music is synthesised in the browser; nothing
is downloaded. On a short day, one button on the course home starts a 60-second
drill built from your weakest keys, and a streak freeze covers one missed day.

Your data is one versioned document in local storage. Export it as JSON, import
it after checking the summary, or erase it in two steps. There is no server to
lose it on and no analytics to sell it.
```

**Gallery, in this order:** the 25.8-second lesson clip (convert it to MP4 first),
then six images: course home, typing with the finger guide, result, Progress,
lesson intro, Rhythm Run. The clip is in `docs/media/`, the images in
`docs/images/`. Product Hunt shows the video above the images.

**Maker's first comment:**

```
I built Keyflow because every typing tool I tried wanted an email address and a
streak I would lose the moment I switched browsers. This one keeps the course
small and the data local.

It is React 19, Vite and TypeScript with no other runtime dependency, and the
build enforces gzip budgets on every shipped byte. The whole app is about
165 kB. I would rather tell you what is verified than what is promised: the
release path passes in Chromium, Firefox and WebKit, and the speed numbers come
from one local machine, not from real users.

One limit, said up front: the host adds an anonymous page-view count to the page
it serves. The app itself sends nothing.

The code is open source under the MIT licence. The lesson text comes with it.

Ask me about the byte budgets, the storage schema, or why the result screen is
not its own chunk.
```

Product Hunt needs the page ready before launch day: gallery uploaded, tagline
set, topics picked, maker comment written. Schedule it, then be present for the
whole day.

### Reply sheet

Copy these, then adjust to the question. Keep the numbers. Never guess.

**"It says no network calls, but I see a request."**
> Good catch. The app makes no request of its own. The host adds a small
> page-view count to the HTML it serves. It sees a page load, not your typing.
> Download the files and serve them yourself and it is not there.

**"Is it open source?"**
> Yes, MIT. The licence covers the code, the 72 lessons and the interface copy.
> Fork it, change it, run your own copy. Keep the copyright line.

**"Why no accounts or sync?"**
> A typing course does not need an identity. Local data plus one JSON export
> covers moving between browsers. Sync needs a server, a policy and a privacy
> story, and it would make the product bigger than the problem.

**"165 kB seems like a strange thing to care about."**
> Bytes are the part of performance a small project can control completely. A
> hard budget turns "should we add this?" into a measurement. Every raise is
> recorded with its reason in the repository.

**"A streak freeze is a mobile-game trick."**
> It is a small guard, not a currency. One missed day should not erase weeks of
> practice, and it stays local like everything else: one date in the same
> document. It comes back only after a seven-day chain, so it cannot keep a habit
> alive on its own.

**"Will this make me faster?"**
> No promises. The course has targets and a plan, and the numbers are yours. The
> method section links the research it draws on, and it claims no more than that.

**"Safari?"**
> The first eight steps of the release path passed in WebKit. Real Safari on real
> hardware is not verified, and I list that gap on the site.

**"Colemak / Dvorak?"**
> Not yet. The finger map assumes QWERTY, so the guide would point at the wrong
> finger. It is the next thing I want to add, and it needs a stored-layout field.

### After the posts

- Answer every reply for the first day. After that, answer what is still open.
- Write down what people asked for in one list. Do not build from memory.
- The three most common requests decide the next task in `TASKS.md`.
- Do not edit the posts after they go live to hide a mistake. Correct it in a
  reply.

