# Building Keyflow: a typing course that ships in 149 kB

*By bindles, December 2026*

I wanted a typing course I could actually keep. Not a test that gives you a
number and a leaderboard, but a small course with a plan, a finger guide, and a
record of what I did last Tuesday. It also had to work without an account,
because a typing tool is exactly the kind of app that should not need one.

Keyflow is the result. It is a local-only typing course with three tracks, 45
lessons, 8,274 characters of practice text, adaptive review, three small games,
and a private store of every run. It ships about 149 kB gzip in total. This post
is the build log: what I chose, what broke, and what is still open.

## Why local only

Every typing site I tried wanted an email address and a streak I would lose if I
switched browsers. Typing practice is a few minutes a day. It does not need a
server, and it definitely does not need analytics.

So the rules were simple. The app keeps three keys in `localStorage`: the course
store, the time-saved assumptions, and the interface language. It makes no
network calls at all — no fonts, no CDN, no telemetry. The test script enforces
the network rule by scanning the source for `fetch`, `WebSocket`, `sendBeacon`,
and `XMLHttpRequest`, and the guard test fails the build if a remote URL appears
in CSS or HTML. If you open devtools on a finished build, the network panel is
quiet after the assets load.

That decision shaped everything else. With no server, progress has to survive
browser storage problems, so there is a versioned envelope, a read-only mode for
data written by a newer build, a backup file you can import on another browser,
and a two-step erase. All of it is testable without a backend, which is the
pleasant side of the trade.

## Why React, Vite, and almost nothing else

The stack is React 19, Vite, and TypeScript. Nothing else at runtime. No router,
no state library, no chart package, no date library, no icon pack, no CSS
framework.

Each would have been defensible, but each is bytes on a page that is meant to
open and let you type. Charts are small SVGs, icons are local components, dates
are a few hundred bytes, and navigation is one `switch` that also owns scroll
reset and focus.

The first version of the entry was 111.3 kB gzip for JS and CSS in one chunk.
That number came down to 98.9 kB before the release work added features back. The
biggest single win was turning off Vite's legacy `modulePreload` polyfill, which
cost 253 bytes in the entry and only helps browsers the app does not target.

## The budget discipline, and what it forced

I set hard gzip budgets for initial JS, initial CSS, initial HTML, all JS
including lazy chunks, all CSS, the largest chunk, the asset count, and the total
shipped size. A guard script measures every shipped byte and fails the build on a
violation. That turns "should we add this?" into a measurement instead of an
argument.

It forced three decisions I still like.

**The result screen stays in the shared run chunk.** Splitting it looked tidy
until I measured it: a separate chunk costs about 1.2 kB, and a manual chunk gets
preloaded into the initial payload, so the "split" would have made the first
visit heavier. Both lesson and test use it from the typing surface.

**The Fun section is lazy.** The games add 12.0 kB of JS and 4.6 kB of CSS to the
optional total, and 0.4 kB to initial JS, because they load on demand. You can
use Keyflow forever and never download the rhythm game.

**The all-JS limit was raised once, on purpose.** On 2026-12-07 the total for all
chunks was 127,974 bytes against a 128,000 byte limit, with 26 bytes of headroom.
That is not a budget, that is a trap. I audited the chunks first: every module is
reachable, unused exports are already tree-shaken, and the cross-chunk duplication
is about 2.1 kB of string literals that are almost entirely React's JSX
boilerplate, so removing it costs more code than it saves. The optional chunks
were already feature-minimum. So the limit moved from 125 kB to 126 kB, dated and
documented, because the next feature would otherwise have failed for 26 bytes
rather than for a real reason. Every other limit stayed where it was.

The rule I wrote down is that a budget is either fixed or raised deliberately,
with the reason, the measurement, and the trade in the same place. A silent
raise is a bug.

## Bugs that only real checks found

Static checks kept the data honest. A few failures were worth the whole harness.

**Lesson text drift.** The check script walks all 45 lessons and asserts that
every focus key appears in the text, that every character has a finger mapping,
and that nothing is outside printable ASCII. That is how the content stayed at
8,274 characters of text that the finger model can actually explain, instead of
drifting into punctuation nobody had mapped.

**A table that broke the page at 320 px.** The progress run log forced the whole
document to 391 px on a 320 px screen. Rows now stack below 520 px, and the
header stays in the DOM but visually hidden so the table keeps its semantics. The keyboard guide
had a similar problem: 14 keys squeezed into 243 px gave 13 px caps. It now
scrolls inside its own card against a fixed board, and the caps grew to 19 px.

**Silence at the end of every song.** The rhythm synth scheduled
`bars × repeats` bars, but the chart starts after an eight-beat intro. The last
few seconds of every track played over silence. The scheduler length is now
derived from the real chart end, and the check asserts for every song that
the music ends after the final note. On the fixed build, the final-note window
measured a non-zero output (RMS 0.0051 average, 0.0073 peak) and the audio
context closed 120 ms after the chart ended, so the last bar is not clipped.

**A result nobody hears.** The result screen announced itself through a live
region that mounted with its text already inside it. That is not reliably
announced. The heading now takes focus itself and carries the full sentence
through `aria-describedby`. The accessibility pass that found it also returned
focus to the plan line when a lesson closes, focused the safe action of the
delete confirmation, and replaced fake tabs with honest toggle buttons.

**Keys that went nowhere.** The desktop preview tab is hidden while its panel is
closed, and a hidden tab drops key events. Typing did nothing, and the keydown
listener captured nothing. Not an app bug, but a testing trap. The acceptance harness now drives real key events through the
browser protocol, and the plan carries a note about the `.nav-btn` order: Type is
index 2, not index 1, because Fun comes before it.

## Running the release path in three engines

Per-feature checks do not prove the handoffs between features. So the whole
first-run path is one scripted run: fresh onboarding, a 94-character baseline,
preferences, the plan, the first lesson typed in full, exactly one store write,
a reload, the progress and time-saved reports, then corrupt storage, a half-valid
store, storage that throws, and a lazy chunk that 404s.

The first version of that harness lived in a temp folder and ran in one Chromium
build. In December I moved it into the repository as `bun run acceptance`, with a
small driver split. Chromium runs over CDP through the existing perf transport
and needs no extra package. Firefox and WebKit run through Playwright's engine
builds, imported from a path in an environment variable, so Playwright stays out
of the app's dependencies.

On 2026-12-10 the same six steps passed in Edge 158, Firefox 159, and WebKit
27.2, with the same evidence in each: wizard copy, plan rows, the focused result
heading with "3 of 3 stars", one store write, the two-row run log and 192
characters typed, 86 hours a year, and the alert-role crash card with a working
reload after the blocked chunk.

Only the wording of the module error differs. Chromium reports "Failed to fetch
dynamically imported module", Firefox reports "error loading dynamically
imported module", and WebKit reports "Importing a module script failed." The
recovery is identical, so the check asserts the card and the reload rather than
one exact message. That is the kind of difference a single-browser pass hides.

## What is still open

The app is now served from a real origin: GitHub Pages, with the site at the
root and the app under `/app/`. What that host cannot do is set response
headers, so `public/_headers` is still unverified at an edge. K-09 stays open for
a host that can, with the exact `curl -I` list: CSP, COOP, CORP, `nosniff`,
permissions, referrer, frame denial, immutable assets, `no-cache` HTML and HSTS.

Safari is the other gap. WebKit on Windows is evidence about the engine, not
about Safari's storage eviction or iOS behaviour. There is also no real phone or
tablet pass, and no screen reader session. Typing a lesson with a screen reader
is impractical anyway: the code surface is 32-character spans under one label.

The performance numbers have the same shape of limit. The medians — 1,848 ms cold
load, 2,188 ms first contentful paint, 738 ms first navigation, 9 ms key to the
next frame — come from five runs on one Windows machine, software rendering,
loopback, no TLS and no CDN. Useful for before/after, useless as a field claim.

## What I would tell someone building the same

- Write the budgets before the features, then measure them in the same script
  that builds. A budget you check by hand is a budget you will break.
- Test the failure paths with the same seriousness as the happy path. Corrupt
  JSON, a newer schema, a blocked store, and a missing chunk are where the blank
  screens live.
- Keep one owner per concern: one navigation owner, one typing session, one
  storage module, one result surface. The app is small because those boundaries
  stayed sharp.
- Run the release path in more than one engine before you call it done. The one
  thing that differed was the error text, and it was still worth knowing.
- Be honest about what is unverified. "Eight of eight in three engines" is a much
  better sentence than "works everywhere", and it is the one I can defend.

Keyflow is not finished. It is measured, documented, and honest about the gaps.

## Addendum: published (11 December 2026)

The repository and the site are public now: `github.com/bindles/keyflow`, with
the site at `bindles.github.io/keyflow` and the app at `/app/`. A GitHub Pages
workflow installs with Bun, runs `bun run verify`, then publishes two trees: the
site at the root and the production build under `/app/`. One build change made
that work: Vite writes relative asset paths, so the same `dist/` runs at a domain
root and under a subpath, and the guard learned to read `./assets/…` and to fail
if it finds no initial payload at all.

The site gained six real screenshots, captured from the production build at
1440×900 with a local demo store, plus a fourth Rhythm Run chart in a dance-punk
style. The screenshots are regenerated by `bun run screenshots`, so they can be
updated instead of ageing. The site's links moved into the gate as well: every
local `href` and `#anchor` under `site/` is checked on every build, and
`images/*` resolves to `docs/images/`, which is where the deploy copies them
from.

The numbers at publication: **92.4 kB initial JavaScript, 9.4 kB initial CSS,
0.8 kB HTML, 134.3 kB all JavaScript, 13.9 kB all CSS and 149.4 kB shipped**
across 17 assets, with no runtime dependency beyond React. Six tasks remain
recorded as limits rather than features: edge headers, Safari on real hardware,
real phones, screen readers, native review of the Spanish and German copy, and a
licence that has since been chosen (MIT, on 2026-12-12).

## Addendum: the interface learned two languages (10 December 2026)

For the first version I made one deliberate choice about scope: the course is
written in English, and it stays that way. Translating 8,274 characters of
lesson text three times is a content project, not a feature, and it would turn
every typo in a lesson into a translation bug.

The interface is a different story. Navigation, the course home, the plan line,
and the whole setup wizard are a bounded set of strings. That is the part a new
learner meets before they type a single character, so it is the part worth
translating first. English, Spanish, and German now ship, picked from an `EN / ES
/ DE` control in the top bar.

The implementation keeps the discipline that made the rest of this app small.
English lives in the entry bundle because it is the fallback and the source of
message keys, so a misspelled key fails `tsc` instead of shipping an empty
button. Spanish and German are lazy chunks of about 2.1 kB each, loaded only when
someone picks them, so the first paint does not wait for text most visitors will
never see. The choice lives in its own `keyflow.locale.v1` key rather than in the
course store: it has to work before a profile exists, and it should survive both
`reset-all` and a backup import, because a language is not progress.

Two things bit me. The first was layout: Spanish at 320 px pushed the top bar
20 px wider than the screen, because "Mecanografía" is longer than "Type". The
fix was not a magic font size. It was shorter labels where the shorter word is
just as clear, plus `min-width: 0` and ellipsis on the nav items, so the next
long language shrinks instead of breaking the page. The second was proportion.
The dictionaries are pure text, and text is the one thing a bundler cannot
shake out, so the payload limits had to move: initial JS from 90 to 93 kB, total
shipped from 140 to 147 kB. That is a real cost, it is written down with the
measured numbers, and it is the first raise since the accessibility pass. An
unmeasured "just one more translation" habit is how a 99 kB app becomes a 300 kB
one.

I measured the result the same way as everything else: three languages at 320,
360, 520, and 1280 px with no horizontal overflow, the setup wizard checked at
all three translated steps, and the acceptance run extended with a step that
switches to Spanish, checks `html lang`, checks the stored preference, then
switches back.

**Addendum, same day.** That first release stopped at the shell: open a lesson
and the interface snapped back to English, which is exactly where a learner
spends their time. So the lesson intro, the typing screen and the result screen
went into the dictionaries too, along with the baseline test. Sixty-five keys,
written three times. The lesson title, the text you type and the tip you read
before a run stay English on purpose; those are the course, not the interface.
The acceptance run now has an eighth step: seed a valid plan, switch to Spanish,
open a lesson, read the brief, start the run, finish it, and check the result
screen before switching back to English without a reload. Eight of eight in
Chromium, Firefox, and WebKit. The price was a second documented payload raise
(all JS 132 to 135 kB, shipped 147 to 150 kB) and a fresh layout pass at 320 and
360 px in both languages, where the longest German buttons live.
