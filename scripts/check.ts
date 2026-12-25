import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LESSONS, TRACKS, trackLessons } from '../src/data/course'
import { LESSON_TEXT } from '../src/data/lessonText'
import { createMusicEngine, musicBarCount } from '../src/fun/audio'
import { judgeKeyInput, type RhythmStats } from '../src/fun/rhythm'
import {
  STRAY_PENALTY,
  accuracyPercent,
  hitPoints,
  rhythmAccuracy,
  rhythmGrade,
  streakPoints,
} from '../src/fun/scoring'
import { LANE_INDEX, LANES, SONGS, buildChart, type Song } from '../src/fun/songs'
import { POOLS, buildDrill, dailyDrill, missedDrill } from '../src/lib/drill'
import { RESET_PATH, pathProgress, stepDone } from '../src/data/path'
import { STRICT_DRILL, benchSnippet } from '../src/data/snippets'
import { MAX_BACKUP_BYTES, encodeBackup, parseBackup } from '../src/lib/backup'
import { fingerForChar, keyDelayList } from '../src/lib/fingers'
import { dayKey, isTestRun } from '../src/lib/format'
import { EN, LOCALES, isLocale, resolveLocale, translate } from '../src/lib/i18n'
import { dictionary as es } from '../src/locales/es'
import { dictionary as de } from '../src/locales/de'
import { PASS_STARS, activityStreak, gradeLesson, lessonPassed, levelInfo, settleFreeze } from '../src/lib/progress'
import { resultMetrics, resultTimeline } from '../src/lib/results'
import {
  STORE_VERSION,
  canWriteStorage,
  commitDocument,
  encodeStore,
  getLocale,
  isArcadeBest,
  parseDocument,
} from '../src/lib/storage'
import { shiftSideForChar } from '../src/lib/fingers'
import { backspace, canSkipIndent, createSession, typeChar } from '../src/lib/typing'
import type { Store } from '../src/lib/storage'
import type { TestResult } from '../src/lib/types'
import { checkSiteLinks } from './site-links'

const issues: string[] = []
const parseStore = (raw: string | null) => parseDocument(raw).store
const skipFocus = new Set(['shift', 'space', 'enter'])
const ids = new Set<string>()
let chars = 0

for (const lesson of LESSONS) {
  const text = LESSON_TEXT[lesson.id] ?? ''
  chars += text.length
  if (ids.has(lesson.id)) issues.push(`duplicate lesson id ${lesson.id}`)
  ids.add(lesson.id)
  if (!text.trim()) issues.push(`${lesson.id}: empty text`)
  if (text.trim().length < 140) issues.push(`${lesson.id}: lesson text is too thin`)
  if (lesson.focus.length === 0) issues.push(`${lesson.id}: no focus keys`)
  if (lesson.targetAccuracy < 90 || lesson.targetAccuracy > 100) {
    issues.push(`${lesson.id}: odd accuracy target`)
  }
  for (const label of lesson.focus) {
    if (skipFocus.has(label)) continue
    if (!text.includes(label)) {
      issues.push(`${lesson.id}: focus ${JSON.stringify(label)} is absent from the text`)
    }
    if (!fingerForChar(label)) {
      issues.push(`${lesson.id}: focus ${JSON.stringify(label)} has no finger`)
    }
  }
  for (const char of text) {
    if (char === '\n') continue
    if (char.charCodeAt(0) < 32 || char.charCodeAt(0) > 126) {
      issues.push(`${lesson.id}: non-ascii ${JSON.stringify(char)}`)
    }
    if (!fingerForChar(char)) issues.push(`${lesson.id}: unmapped ${JSON.stringify(char)}`)
  }
}
for (const id of Object.keys(LESSON_TEXT)) {
  if (!LESSONS.some((lesson) => lesson.id === id)) issues.push(`lesson text has no lesson: ${id}`)
}

// K-56: course copy must not repeat whole lines or, in prose lessons, whole
// sentences. Code lessons keep their own repeated punctuation and keywords, so
// the sentence pass skips them; the line pass covers every track.
const seenLines = new Map<string, string>()
const seenSentences = new Map<string, string>()
for (const lesson of LESSONS) {
  const text = LESSON_TEXT[lesson.id] ?? ''
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\s+/g, ' ').trim().toLowerCase()
    if (line.length < 12) continue
    const owner = seenLines.get(line)
    if (owner) issues.push(`repeated line in ${lesson.id} and ${owner}: "${line}"`)
    else seenLines.set(line, lesson.id)
  }
  if (lesson.track === 'code') continue
  const prose = text.replace(/\s+/g, ' ').trim()
  for (const rawSentence of prose.split(/(?<=[.!?])\s+/)) {
    const sentence = rawSentence.trim().toLowerCase()
    if (sentence.length < 18) continue
    const owner = seenSentences.get(sentence)
    if (owner) {
      issues.push(`repeated sentence in ${lesson.id} and ${owner}: "${sentence}"`)
    } else {
      seenSentences.set(sentence, lesson.id)
    }
  }
}

for (const track of TRACKS) {
  if (trackLessons(track.id).length === 0) issues.push(`${track.id}: empty track`)
}

const prose = buildDrill({}, 480, 'everyday').code
const home = buildDrill({}, 320, 'foundations').code
const code = buildDrill({}, 230, 'code').code
if (/[{}]|const |console\./.test(prose)) issues.push('everyday drill leaked code tokens')
if (/[^asdfghjkl; .\n]/.test(home)) issues.push('foundations drill leaked non-home-row keys')
if (!/const |function |SELECT |=>/.test(POOLS.code.join('\n'))) {
  issues.push('code drill is missing code')
}
if (prose.length < 480 || home.length < 320 || code.length < 230) {
  issues.push('a drill pool is too thin to fill its target without repeating lines')
}
for (const [track, pool] of Object.entries(POOLS)) {
  if (new Set(pool).size !== pool.length) issues.push(`${track}: duplicate drill content`)
  for (const entry of pool) {
    if (!entry.trim() || entry !== entry.trim()) issues.push(`${track}: malformed drill content`)
    if (/[^\x20-\x7e]/.test(entry)) issues.push(`${track}: non-ascii drill content`)
  }
}
if (
  POOLS.foundations.length < 32 ||
  POOLS.foundations.some((line) => /[^asdfghjkl; ]/.test(line)) ||
  POOLS.foundations.join('').length < 800
) {
  issues.push('the foundations drill pool is too thin')
}
if (
  POOLS.everyday.length < 48 ||
  POOLS.everyday.some((line) => line.length < 40) ||
  POOLS.everyday.join('').length < 4000
) {
  issues.push('the everyday drill pool lacks detailed content')
}
if (
  POOLS.code.length < 48 ||
  POOLS.code.some((line) => line.length > 78 || line.includes('\n')) ||
  POOLS.code.join('').length < 2400
) {
  issues.push('the code drill pool lacks detailed content')
}

const indent = createSession({
  id: 'indent',
  lang: 'drill',
  title: 'indent',
  code: 'if\n  x',
})
indent.pos = 3
if (!canSkipIndent(indent)) issues.push('indent tab was not treated as an indent')
indent.pos = 4
if (!canSkipIndent(indent)) issues.push('indent continuation was not treated as an indent')
indent.pos = 1
if (canSkipIndent(indent)) issues.push('a prose space was treated as an indent')
let session = createSession({ id: 'combo', lang: 'drill', title: 'combo', code: 'ab' })
session = typeChar(session, 'a', 10)
session = backspace(session, 20)
session = typeChar(session, 'a', 30)
session = typeChar(session, 'b', 40)
if (session.maxCombo !== 2) {
  issues.push(`backspace did not reset combo: maxCombo ${session.maxCombo}, expected 2`)
}

// K-42: the strict drill must reject a wrong key and a wrong Shift side, hold
// the cursor on each miss, and then finish on its real text.
let strict = createSession(STRICT_DRILL)
if (!STRICT_DRILL.strict) issues.push('the strict drill is not marked strict')
strict = typeChar(strict, 'x', 10)
if (strict.pos !== 0 || strict.wrongKeys !== 1) issues.push('strict drill took a wrong key')
strict = typeChar(strict, 'a', 20)
if (strict.pos !== 1) issues.push('strict drill rejected a correct key')
strict = typeChar(strict, 'A', 30, 'left')
if (strict.pos !== 1 || strict.wrongKeys !== 2) issues.push('strict drill took the wrong Shift side')
let reached = 1
for (const char of STRICT_DRILL.code.slice(1)) {
  strict = typeChar(strict, char, 40, shiftSideForChar(char))
  reached++
  if (strict.pos !== reached) {
    issues.push(`strict drill stuck at character ${reached}`)
    break
  }
}
if (strict.phase !== 'done' || strict.wrongKeys !== 2 || strict.result?.errors !== 2) {
  issues.push('strict drill did not finish after the two misses')
}
if (shiftSideForChar('A') !== 'right' || shiftSideForChar('J') !== 'left') {
  issues.push('strict Shift side map is wrong')
}
let loose = createSession({ id: 'loose', lang: 'drill', title: 'loose', code: 'ab' })
loose = typeChar(loose, 'x', 10)
if (loose.pos !== 1) issues.push('a normal run no longer advances on a wrong key')

// K-43: every reset-path card points at real lessons or the real drill titles,
// and its status comes only from stored lessons and runs.
const pathLessons = new Set(LESSONS.map((lesson) => lesson.id))
for (const step of RESET_PATH) {
  if (!step.lessonIds?.length && !step.drill) issues.push(`${step.id}: card has no task`)
  for (const id of step.lessonIds ?? []) {
    if (!pathLessons.has(id)) issues.push(`${step.id}: unknown lesson ${id}`)
  }
}
const emptyStore: Store = {
  results: [],
  keys: {},
  lessons: {},
  profile: null,
  activity: [],
  arcade: {},
  freeze: null,
}
const pathStart = pathProgress(emptyStore)
if (pathStart.done !== 0 || pathStart.next?.id !== RESET_PATH[0].id) {
  issues.push('reset path does not start at its first card')
}
const pathRun = (snippet: string) =>
  ({
    id: snippet,
    at: 1,
    lang: 'drill',
    snippet,
    wpm: 40,
    raw: 40,
    accuracy: 100,
    consistency: 100,
    seconds: 60,
    chars: 20,
    errors: 0,
  }) as TestResult
const strictStep = RESET_PATH.find((step) => step.drill === 'strict')
const benchStep = RESET_PATH.find((step) => step.drill === 'bench')
const dailyStep = RESET_PATH.find((step) => step.drill === 'daily')
if (!strictStep || !benchStep || !dailyStep) issues.push('reset path lost a test card')
if (
  !strictStep ||
  !stepDone(strictStep, { ...emptyStore, results: [pathRun(STRICT_DRILL.title)] })
) {
  issues.push('a strict run does not clear its reset-path card')
}
if (
  !benchStep ||
  !stepDone(benchStep, { ...emptyStore, results: [pathRun(benchSnippet().title)] })
) {
  issues.push('a bench run does not clear its reset-path card')
}
if (
  !dailyStep ||
  !stepDone(dailyStep, { ...emptyStore, results: [pathRun(dailyDrill({}).title)] })
) {
  issues.push('a daily drill does not clear its reset-path card')
}
const lessonProgress = (stars: Record<string, number>) => ({
  ...emptyStore,
  lessons: Object.fromEntries(
    Object.entries(stars).map(([id, count]) => [
      id,
      { stars: count, bestWpm: 20, bestAccuracy: 99, attempts: 1, lastAt: 1 },
    ]),
  ),
})
const oneStar = pathProgress(lessonProgress({ 'home-base': 1 }))
if (oneStar.done !== 0 || oneStar.next?.id !== RESET_PATH[0].id) {
  issues.push('a one-star lesson cleared its reset-path card; the course pass is two stars')
}
const twoStars = pathProgress(lessonProgress({ 'home-base': 2 }))
if (twoStars.done !== 1 || twoStars.next?.id !== RESET_PATH[1].id) {
  issues.push('a two-star lesson did not clear only its own reset-path card')
}
const rowsStep = RESET_PATH.find((step) => step.id === 'rows')
const rowsLessons = rowsStep?.lessonIds
if (!rowsStep || !rowsLessons || rowsLessons.length !== 2) {
  issues.push('reset path lost its two-lesson rows card')
} else {
  const [first, second] = rowsLessons
  if (
    stepDone(rowsStep, lessonProgress({ [first]: 2, [second]: 1 })) ||
    stepDone(rowsStep, lessonProgress({ [first]: 1, [second]: 2 }))
  ) {
    issues.push('a two-lesson card cleared while one lesson stayed at one star')
  }
  if (!stepDone(rowsStep, lessonProgress({ [first]: 2, [second]: 2 }))) {
    issues.push('a two-lesson card stayed open with both lessons at two stars')
  }
}

if (dayKey(new Date(2026, 11, 3).getTime()) !== '2026-12-03') {
  issues.push('dayKey does not use a padded calendar month')
}
if (isTestRun({ lang: 'lesson' })) issues.push('lesson runs count as tests')
if (isTestRun({ lang: 'baseline' })) issues.push('baseline runs count as tests')
if (!isTestRun({ lang: 'ts' })) issues.push('test runs do not count as tests')

const fakeResult = (wpm: number, accuracy: number) =>
  ({ wpm, accuracy } as unknown as TestResult)
const lesson = LESSONS[0]
if (gradeLesson(fakeResult(50, 94), lesson).stars !== 1) {
  issues.push('94% accuracy should not pass a lesson')
}
if (PASS_STARS !== 2) issues.push('the course pass moved away from two stars')
const passStore = (stars: number) => ({ lessons: { 'home-base': { stars } } })
if (!lessonPassed(passStore(PASS_STARS), 'home-base')) {
  issues.push('the shared lesson pass rejects the course pass')
}
if (lessonPassed(passStore(PASS_STARS - 1), 'home-base')) {
  issues.push('the shared lesson pass accepts a run below the course pass')
}
if (gradeLesson(fakeResult(lesson.targetWpm * 0.8, 96), lesson).stars !== PASS_STARS) {
  issues.push('a clean 80% target run should reach the course pass')
}
if (gradeLesson(fakeResult(lesson.targetWpm, lesson.targetAccuracy), lesson).stars !== 3) {
  issues.push('a target run should be three stars')
}
if (levelInfo(300).level !== 2) issues.push('level math is wrong at 300 xp')

// The daily drill is one timed set from the weak keys.
const daily = dailyDrill({ q: { hits: 2, misses: 6, ms: 900 }, f: { hits: 9, misses: 1, ms: 900 } })
if (daily.limitMs !== 60_000) issues.push('the daily drill is not limited to 60 seconds')
if (daily.lang !== 'drill' || daily.code.length < 120) {
  issues.push('the daily drill did not build a usable set')
}

// The two-minute bench must be long enough for a fast run and always the same.
const bench = benchSnippet()
if (bench.limitMs !== 120_000) issues.push('the bench is not limited to two minutes')
if (bench.code.length < 1_500) {
  issues.push(`the bench is too short for a fast run: ${bench.code.length} characters`)
}
if (!/[{}();[\]]/.test(bench.code)) issues.push('the bench has no code symbols')
if (benchSnippet().code !== bench.code) issues.push('the bench code is not stable')
if (!daily.focus?.length || daily.focus[0] !== 'q') {
  issues.push('the daily drill did not start from the weakest key')
}

// A missed-key drill uses only that run's missed keys, most missed first, and stays short.
const missed = missedDrill(
  {
    q: { hits: 2, misses: 3, ms: 200 },
    f: { hits: 8, misses: 2, ms: 800 },
    j: { hits: 4, misses: 1, ms: 400 },
    k: { hits: 6, misses: 0, ms: 500 },
  },
  'code',
)
if (missed.lang !== 'drill' || missed.focus?.join('|') !== 'q|f|j') {
  issues.push('the missed-key drill did not use only this run’s missed keys, most missed first')
}
if (
  !missed.code ||
  missedDrill({ q: { hits: 2, misses: 3, ms: 0 } }, 'code', 40).code.length > 140
) {
  issues.push('the missed-key drill is not a short drill')
}
if (
  missed.title !== 'rematch: q f j' ||
  missed.rematch?.q !== 3 ||
  missed.rematch?.f !== 2 ||
  missed.rematch?.j !== 1 ||
  Object.keys(missed.rematch ?? {}).includes('k') ||
  !missed.code.includes('j')
) {
  issues.push('the missed-key drill rematch targets do not match the missed keys')
}

// A missed-key drill takes its text from the lesson's track, so prose stays prose.
const missedFoundations = missedDrill(
  {
    s: { hits: 2, misses: 3, ms: 200 },
    l: { hits: 8, misses: 1, ms: 400 },
    space: { hits: 6, misses: 2, ms: 300 },
  },
  'foundations',
)
const missedEveryday = missedDrill(
  {
    e: { hits: 2, misses: 3, ms: 200 },
    ',': { hits: 8, misses: 2, ms: 400 },
    '.': { hits: 5, misses: 2, ms: 300 },
    space: { hits: 9, misses: 1, ms: 300 },
  },
  'everyday',
)
if (missedFoundations.lang !== 'drill' || /[^asdfghjkl; \n]/.test(missedFoundations.code)) {
  issues.push('a foundations missed-key drill leaked keys outside the home row')
}
if (missedFoundations.title !== 'rematch: s space l' || missedFoundations.rematch?.s === undefined) {
  issues.push('a foundations missed-key drill lost its missed title or target')
}
if (/[{}]|const |function |console\.|=>|SELECT/.test(missedEveryday.code)) {
  issues.push('an everyday missed-key drill opened a code snippet')
}
if (missedEveryday.title !== 'rematch: e , . space' || missedEveryday.rematch?.[','] === undefined) {
  issues.push('an everyday missed-key drill lost its missed title or target')
}

// The Progress delay view ranks stored ms per hit, ignores misses, and needs 5 hits.
const delayKeys = {
  slow: { hits: 4, misses: 0, ms: 1000 },
  a: { hits: 5, misses: 1, ms: 1000 },
  b: { hits: 10, misses: 0, ms: 1000 },
  zero: { hits: 5, misses: 0, ms: 0 },
  miss: { hits: 0, misses: 5, ms: 500 },
}
const delays = keyDelayList(delayKeys)
if (
  delays.length !== 2 ||
  delays[0]?.key !== 'a' ||
  delays[0].latency !== 200 ||
  delays[1]?.key !== 'b' ||
  delays[1].latency !== 100
) {
  issues.push('the per-key delay view did not average hits or rank the slowest first')
}
const topDelay = keyDelayList(delayKeys, 5, 1)
if (topDelay.length !== 1 || topDelay[0]?.key !== 'a') {
  issues.push('the per-key delay view ignored its hit floor or limit')
}

// A freeze bridges exactly one missed day, then clears after a week.
const at = Date.now()
const daysAgo = (n: number) => dayKey(at - n * 86_400_000)
const chain = (offsets: number[]) => offsets.map((n) => ({ day: daysAgo(n), xp: 10, minutes: 2 }))
const gap = chain([0, 2])
if (settleFreeze(gap, null, at) !== daysAgo(1)) {
  issues.push('a freeze did not cover one missed day')
}
if (settleFreeze(chain([0, 1, 2]), null, at) !== null) {
  issues.push('a freeze was spent with no missed day')
}
if (settleFreeze(chain([0, 3]), null, at) !== null) {
  issues.push('a freeze covered two missed days')
}
if (activityStreak(gap, daysAgo(1)) !== 3) {
  issues.push('a frozen day did not join the streak')
}
if (activityStreak(gap, null) !== 1) {
  issues.push('a missed day still counted without a freeze')
}
if (settleFreeze(chain([0, 1, 2, 3, 4, 5, 6, 7]), daysAgo(7), at) !== null) {
  issues.push('a freeze did not clear after a full week')
}
if (settleFreeze(chain([0, 1, 2]), daysAgo(2), at) !== daysAgo(2)) {
  issues.push('an early freeze was dropped before its week')
}

// Corrupt or old storage must degrade to a usable store, never a white screen.
const dirty = parseStore(
  JSON.stringify({
    results: [
      null,
      {
        id: 'ok',
        at: Date.now(),
        lang: 'lesson',
        snippet: 'ok',
        wpm: 20,
        raw: 21,
        accuracy: 96,
        consistency: 90,
        seconds: 10,
        chars: 20,
        errors: 1,
        timeline: [20],
      },
      { id: 'bad', at: 1, wpm: '20' },
    ],
    keys: { f: { hits: 1, misses: 0, ms: 10 }, broken: null },
    lessons: {
      'home-base': { stars: 3, bestWpm: 20, bestAccuracy: 98, attempts: 2, lastAt: 1 },
      broken: null,
    },
    profile: {
      experience: 'fast',
      fingers: 'ten',
      dailyGoal: 10,
      guide: false,
      baseline: { wpm: 32.4, accuracy: 97.5, at: Date.now() },
    },
    activity: [null, { day: '2026-12-03', xp: 10, minutes: 1 }],
  }),
)
if (dirty.results.length !== 1 || dirty.results[0]?.id !== 'ok') {
  issues.push('storage did not drop a malformed result')
}
if (!dirty.keys.f || dirty.keys.broken) issues.push('storage did not drop a malformed key row')
if (!dirty.lessons['home-base'] || dirty.lessons.broken) {
  issues.push('storage did not drop a malformed lesson record')
}
if (dirty.profile?.experience !== 'fast') issues.push('storage dropped a valid profile')
if (dirty.profile?.baseline?.wpm !== 32.4) issues.push('storage dropped a valid baseline')
// The unversioned document is the legacy shape; the current envelope wraps it.
// A newer schema is readable for display but must never be written by this build.
const legacyDoc = parseDocument(JSON.stringify(dirty))
if (legacyDoc.readOnly || legacyDoc.version !== 1) {
  issues.push('legacy storage was not recognised as v1')
}
if (!canWriteStorage(legacyDoc)) issues.push('legacy storage was not writable')
if (
  legacyDoc.store.profile?.experience !== 'fast' ||
  !legacyDoc.store.lessons['home-base'] ||
  legacyDoc.store.results[0]?.id !== 'ok' ||
  legacyDoc.store.activity.length !== 1
) {
  issues.push('legacy storage migration lost progress')
}
const currentDoc = parseDocument(JSON.stringify({ version: STORE_VERSION, data: dirty }))
if (currentDoc.readOnly || currentDoc.version !== STORE_VERSION) {
  issues.push('current storage envelope was not accepted')
}
if (!canWriteStorage(currentDoc)) issues.push('current storage was not writable')
if (currentDoc.store.profile?.experience !== 'fast' || !currentDoc.store.lessons['home-base']) {
  issues.push('current storage envelope lost progress')
}
const v2Envelope = parseDocument(JSON.stringify({ version: 2, data: dirty }))
if (v2Envelope.readOnly || v2Envelope.store.freeze !== null) {
  issues.push('a v2 document was not upgraded to a writable v3 store')
}
const frozenDoc = parseDocument(
  JSON.stringify({ version: STORE_VERSION, data: { ...dirty, freeze: '2026-12-04' } }),
)
if (frozenDoc.store.freeze !== '2026-12-04') {
  issues.push('the freeze day was not read back')
}
if (parseStore(JSON.stringify({ ...dirty, freeze: 42 })).freeze !== null) {
  issues.push('a malformed freeze value was trusted')
}
const oldEnvelope = parseDocument(JSON.stringify({ version: 1, data: dirty }))
if (oldEnvelope.readOnly || oldEnvelope.version !== 1 || !oldEnvelope.store.lessons['home-base']) {
  issues.push('a v1 envelope was not migrated')
}
const futureDoc = parseDocument(
  JSON.stringify({ version: STORE_VERSION + 1, data: dirty }),
)
if (!futureDoc.readOnly || futureDoc.version !== STORE_VERSION + 1) {
  issues.push('future storage was not marked read-only')
}
if (canWriteStorage(futureDoc)) issues.push('future storage was writable')
if (futureDoc.store.profile?.experience !== 'fast' || !futureDoc.store.lessons['home-base']) {
  issues.push('future storage was not exposed safely')
}
if (parseDocument('{oops').readOnly || parseDocument('{oops').store.results.length !== 0) {
  issues.push('broken JSON should remain a writable empty store')
}
if (parseDocument(JSON.stringify({ version: STORE_VERSION + 1, data: 'bad' })).readOnly !== true) {
  issues.push('a malformed future envelope should still be read-only')
}
if (parseDocument(JSON.stringify({ version: 'future', data: dirty })).readOnly !== true) {
  issues.push('an unknown version marker should be read-only')
}
if (parseDocument(JSON.stringify({ version: 1.5, data: dirty })).readOnly !== true) {
  issues.push('an unrecognised numeric version should be read-only')
}
const encoded = parseDocument(encodeStore(dirty))
if (encoded.version !== STORE_VERSION || !encoded.store.lessons['home-base']) {
  issues.push('the v2 writer did not preserve the store')
}
let legacyWritten: string | null = null
const legacyWrite = commitDocument(dirty, legacyDoc, (raw) => { legacyWritten = raw })
if (!legacyWrite.written || legacyWrite.version !== STORE_VERSION || !legacyWritten) {
  issues.push('a legacy commit did not write the v2 envelope')
}
let futureWrote = false
const futureWrite = commitDocument(dirty, futureDoc, () => { futureWrote = true })
if (futureWrite.written || futureWrote) {
  issues.push('a future-version commit wrote storage')
}

// Import must accept only a whole Keyflow backup and must reject a foreign,
// damaged or newer file before any live data is replaced.
const assumptions = { hours: 3.5, share: 0.4, targetDelta: 25 }
const restored = parseBackup(encodeBackup(dirty, assumptions, 1700000000000))
if (!restored.ok) {
  issues.push('a valid backup was rejected')
} else {
  if (restored.store.results[0]?.id !== 'ok') issues.push('backup lost a run')
  if (!restored.store.keys.f) issues.push('backup lost key totals')
  if (!restored.store.lessons['home-base']) issues.push('backup lost lesson progress')
  if (restored.store.profile?.experience !== 'fast') issues.push('backup lost the profile')
  if (restored.store.activity.length !== 1) issues.push('backup lost activity')
  if (restored.impact?.hours !== 3.5) issues.push('backup lost the Time saved settings')
  if (!restored.summary.includes('1 run')) issues.push('backup summary lost the run count')
  if (!restored.summary.includes('keystroke data')) issues.push('backup summary lost key data')
  if (!restored.summary.includes('activity history')) issues.push('backup summary lost activity')
}
const withArcade = {
  ...dirty,
  arcade: { 'word-rush': { score: 1200, accuracy: 96, maxCombo: 8, plays: 3, at: 1 } },
}
const arcadeBackup = parseBackup(encodeBackup(withArcade, null, 1))
if (!arcadeBackup.ok || arcadeBackup.store.arcade['word-rush']?.score !== 1200) {
  issues.push('backup lost arcade bests')
}
if (arcadeBackup.ok && arcadeBackup.impact !== null) {
  issues.push('a null backup impact was invented')
}
const clampedImpact = parseBackup(
  encodeBackup(dirty, { hours: 99, share: 0.01, targetDelta: 200 }, 1),
)
if (
  !clampedImpact.ok ||
  clampedImpact.impact?.hours !== 10 ||
  clampedImpact.impact?.share !== 0.05 ||
  clampedImpact.impact?.targetDelta !== 90
) {
  issues.push('backup did not clamp Time saved settings')
}
const legacyInside = parseBackup(
  JSON.stringify({ format: 'keyflow.backup', version: 1, store: dirty, impact: null }),
)
if (!legacyInside.ok || legacyInside.store.profile?.experience !== 'fast') {
  issues.push('a legacy store inside a backup did not migrate')
}
const badFiles = [
  '',
  '{oops',
  '[]',
  JSON.stringify({ hello: 'world' }),
  JSON.stringify({ format: 'keyflow.backup', version: 2, store: { version: 2, data: dirty } }),
  JSON.stringify({ format: 'keyflow.backup', version: 1, store: 'nope' }),
  JSON.stringify({ format: 'keyflow.backup', version: 1, store: {} }),
  JSON.stringify({
    format: 'keyflow.backup',
    version: 1,
    store: { version: STORE_VERSION + 1, data: dirty },
  }),
  JSON.stringify({
    format: 'keyflow.backup',
    version: 1,
    store: { version: STORE_VERSION, data: dirty },
    impact: { hours: '3' },
  }),
  'x'.repeat(MAX_BACKUP_BYTES + 1),
]
for (const raw of badFiles) {
  if (parseBackup(raw).ok) issues.push('a foreign or malformed backup was accepted')
}
const droppedRecord = parseBackup(
  JSON.stringify({
    format: 'keyflow.backup',
    version: 1,
    exportedAt: 1,
    impact: null,
    store: {
      version: STORE_VERSION,
      data: { ...dirty, results: [...dirty.results, { id: 'damaged' }] },
    },
  }),
)
if (droppedRecord.ok) issues.push('a backup with a dropped record was accepted')
const dirtyBaseline = parseStore(
  JSON.stringify({
    profile: {
      experience: 'new',
      fingers: 'few',
      dailyGoal: 5,
      guide: true,
      baseline: { wpm: 'fast', accuracy: 97, at: 1 },
    },
  }),
)
if (dirtyBaseline.profile?.baseline) issues.push('storage accepted a malformed baseline')
if (dirtyBaseline.profile?.experience !== 'new') {
  issues.push('a malformed baseline should not drop its profile')
}
const clampedBaseline = parseStore(
  JSON.stringify({
    profile: {
      experience: 'some',
      fingers: 'some',
      dailyGoal: 20,
      guide: true,
      baseline: { wpm: -4, accuracy: 101, at: 1 },
    },
  }),
)
if (clampedBaseline.profile?.baseline?.wpm !== 0) {
  issues.push('storage did not clamp baseline wpm')
}
if (clampedBaseline.profile?.baseline?.accuracy !== 100) {
  issues.push('storage did not clamp baseline accuracy')
}
if (dirty.activity.length !== 1) issues.push('storage did not drop a malformed activity row')
if (Object.keys(dirty.arcade).length !== 0) issues.push('storage invented arcade scores')
const arcade = parseStore(
  JSON.stringify({
    arcade: {
      'rhythm:dance-dance': { score: 1200, accuracy: 101, maxCombo: 12, plays: 2, at: 1 },
      'words:rush': { score: 'bad' },
    },
  }),
)
if (arcade.arcade['rhythm:dance-dance']?.score !== 1200) {
  issues.push('storage dropped a valid arcade best')
}
if (arcade.arcade['rhythm:dance-dance']?.accuracy !== 100) {
  issues.push('storage did not clamp arcade accuracy')
}
if (arcade.arcade['words:rush']) issues.push('storage accepted a malformed arcade best')
const unsafeArcade = parseStore(
  '{"arcade":{"__proto__":{"score":1,"accuracy":1,"maxCombo":1,"plays":1,"at":1},"constructor":{"score":1,"accuracy":1,"maxCombo":1,"plays":1,"at":1},"flow:anchor":{"score":75,"accuracy":99,"maxCombo":8,"plays":1,"at":1}}}',
)
if (
  Object.prototype.hasOwnProperty.call(unsafeArcade.arcade, '__proto__') ||
  Object.prototype.hasOwnProperty.call(unsafeArcade.arcade, 'constructor') ||
  !unsafeArcade.arcade['flow:anchor']
) {
  issues.push('storage allowed an unsafe arcade key')
}
if (parseStore('{oops').results.length !== 0) issues.push('broken JSON did not fall back to empty')
if (parseStore(JSON.stringify({ results: [], profile: 'bad' })).profile !== null) {
  issues.push('storage accepted a malformed profile')
}
const partial = parseStore(
  JSON.stringify({
    profile: { experience: 'some', fingers: 'some', dailyGoal: 10, guide: true },
    lessons: { 'home-base': { stars: 2, bestWpm: 20, bestAccuracy: 98, attempts: 1, lastAt: 1 } },
  }),
)
if (!partial.profile || !partial.lessons['home-base']) {
  issues.push('storage discarded a valid partial store without results')
}
const validResult = {
  id: 'lang-check',
  at: Date.now(),
  lang: 'typescript',
  snippet: 'ok',
  wpm: 20,
  raw: 21,
  accuracy: 96,
  consistency: 90,
  seconds: 10,
  chars: 20,
  errors: 1,
  timeline: [20],
}
if (parseStore(JSON.stringify({ results: [{ ...validResult, lang: 'evil' }] })).results.length !== 0) {
  issues.push('storage accepted an unknown result language')
}
const displayResult = validResult as TestResult
const displayMetrics = resultMetrics(displayResult)
if (
  displayMetrics.map((metric) => metric.label).join('|') !==
  'accuracy|raw speed|consistency|time|characters|errors'
) {
  issues.push('result metrics changed their shared labels')
}
if (displayMetrics[0]?.value !== '96.0%' || displayMetrics[5]?.value !== '1') {
  issues.push('result metrics did not format the shared values')
}
const onePoint = resultTimeline({ ...displayResult, timeline: [] })
if (onePoint.length !== 1 || onePoint[0]?.value !== 20) {
  issues.push('an empty result timeline did not fall back to the final wpm')
}
const sampled = resultTimeline({ ...displayResult, timeline: [20, 21.6] })
if (sampled.length !== 2 || sampled[1]?.label !== '2s' || sampled[1]?.value !== 22) {
  issues.push('result timeline labels or rounding changed')
}
const unsafe = parseStore(
  JSON.stringify({
    results: [],
    keys: JSON.parse(
      '{"__proto__":{"hits":1,"misses":0,"ms":1},"constructor":{"hits":1,"misses":0,"ms":1},"f":{"hits":1,"misses":0,"ms":1}}',
    ),
    lessons: JSON.parse(
      '{"__proto__":{"stars":1,"bestWpm":1,"bestAccuracy":1,"attempts":1,"lastAt":1},"home-base":{"stars":1,"bestWpm":1,"bestAccuracy":1,"attempts":1,"lastAt":1}}',
    ),
  }),
)
if (
  Object.prototype.hasOwnProperty.call(unsafe.keys, '__proto__') ||
  Object.prototype.hasOwnProperty.call(unsafe.keys, 'constructor') ||
  Object.prototype.hasOwnProperty.call(unsafe.lessons, '__proto__') ||
  !unsafe.keys.f ||
  !unsafe.lessons['home-base'] ||
  Object.getPrototypeOf(unsafe.keys) !== Object.prototype
) {
  issues.push('storage map keys are not safely normalised')
}

const laneKeys = new Set(LANES.map((lane) => lane.key))
if (LANES.length !== 4 || laneKeys.size !== 4) {
  issues.push('the rhythm game must keep four unique home-row lanes')
}
for (const song of SONGS) {
  const chart = buildChart(song)
  let previous = -1
  for (const note of chart.notes) {
    if (!Number.isInteger(note.lane) || note.lane < 0 || note.lane > 3) {
      issues.push(`${song.id}: chart note has an invalid lane`)
    }
    if (!Number.isFinite(note.time) || note.time < previous) {
      issues.push(`${song.id}: chart notes are not in time order`)
    }
    previous = note.time
  }
  if (chart.notes.length === 0) issues.push(`${song.id}: empty chart`)
  if (chart.first < 0 || chart.end <= chart.first) issues.push(`${song.id}: impossible chart length`)
  const barMs = (60_000 / song.bpm) * 4
  const synthEnd = musicBarCount(song) * barMs
  if (synthEnd < chart.end) issues.push(`${song.id}: synth ends before the chart outro`)
  if ((chart.notes[chart.notes.length - 1]?.time ?? 0) >= synthEnd) {
    issues.push(`${song.id}: synth ends before the final note`)
  }
}
const hasJump = SONGS.some((song) => {
  const notes = buildChart(song).notes
  return notes.some((note, index) => index > 0 && notes[index - 1].time === note.time)
})
if (!hasJump) issues.push('the rhythm charts contain no two-finger jumps')
if (accuracyPercent(0, 0) !== 0 || accuracyPercent(8, 2) !== 80) {
  issues.push('shared typing accuracy is wrong')
}
if (streakPoints(1) !== 10 || streakPoints(10) !== 12 || streakPoints(20) !== 14) {
  issues.push('shared streak scoring is wrong')
}
if (isArcadeBest(undefined, 0)) issues.push('a zero-score first run should not be a best')
if (!isArcadeBest(undefined, 1)) issues.push('a positive first run should be a best')
if (isArcadeBest({ score: 50, accuracy: 99, maxCombo: 8, plays: 1, at: 1 }, 50)) {
  issues.push('an equal arcade score should not be a new best')
}
if (!isArcadeBest({ score: 50, accuracy: 99, maxCombo: 8, plays: 1, at: 1 }, 51)) {
  issues.push('a higher arcade score should be a new best')
}

const mashed = { perfect: 96, great: 0, good: 0, stray: 300 }
if (rhythmAccuracy(mashed, 96) > 30) {
  issues.push('wrong-lane mashing still produces a high rhythm accuracy')
}
if (rhythmGrade(rhythmAccuracy(mashed, 96), 0, 300) === 'S') {
  issues.push('wrong-lane mashing can still earn an S grade')
}
if (rhythmGrade(100, 0, 0) !== 'S') issues.push('a clean run should earn an S grade')
if (hitPoints('perfect', 0) - STRAY_PENALTY * 3 >= 0) {
  issues.push('three stray keys are cheaper than one perfect hit')
}
if (rhythmAccuracy({ perfect: 0, great: 0, good: 0, stray: 0 }, 0) !== 0) {
  issues.push('an empty rhythm run should have zero accuracy')
}

/**
 * Enough of Web Audio to run the real scheduler. It records every oscillator
 * and sample start; a controlled performance.now makes pause/resume deterministic.
 */
function fakeAudioContext() {
  const starts = { tones: [] as number[], samples: [] as number[] }
  const stops = { tones: [] as number[], samples: [] as number[] }
  const calls = { resume: 0, suspend: 0, close: 0 }
  const param = () => {
    const value = {
      value: 0,
      setValueAtTime(next: number) {
        value.value = next
        return value
      },
      linearRampToValueAtTime(next: number) {
        value.value = next
        return value
      },
      exponentialRampToValueAtTime(next: number) {
        value.value = next
        return value
      },
      cancelScheduledValues() {},
      setTargetAtTime(next: number) {
        value.value = next
      },
    }
    return value
  }
  const connect = () => ({ connect() {} })
  const ctx = {
    currentTime: 10,
    sampleRate: 48_000,
    destination: {},
    createGain: () => ({ ...connect(), gain: param() }),
    createOscillator: () => ({
      ...connect(),
      type: 'sine' as OscillatorType,
      frequency: param(),
      start(when: number) {
        starts.tones.push(when)
      },
      stop(when: number) {
        stops.tones.push(when)
      },
    }),
    createBuffer: (_channels: number, length: number) => {
      const data = new Float32Array(length)
      return { getChannelData: () => data }
    },
    createBufferSource: () => ({
      ...connect(),
      buffer: null as AudioBuffer | null,
      start(when: number) {
        starts.samples.push(when)
      },
      stop(when: number) {
        stops.samples.push(when)
      },
    }),
    createBiquadFilter: () => ({
      ...connect(),
      type: 'highpass',
      frequency: { value: 0 },
    }),
    resume: async () => {
      calls.resume++
    },
    suspend: async () => {
      calls.suspend++
    },
    close: async () => {
      calls.close++
    },
  } as unknown as AudioContext
  return { ctx, starts, stops, calls }
}

const rhythmSong: Song = {
  id: 'check-rhythm',
  title: 'Check Rhythm',
  subtitle: 'test fixture',
  blurb: 'test fixture',
  bpm: 120,
  difficulty: 'Easy',
  accent: '#fff',
  bars: ['0...', '1...'],
  repeats: 2,
  roots: [40, 43],
}
const fake = fakeAudioContext()
let musicNow = 1000
const originalPerformance = globalThis.performance
const fakeGlobal = globalThis as unknown as { window?: unknown }
const tonesPerBar = 17
const samplesPerBar = 10
const barInstances = musicBarCount(rhythmSong)
const hasStart = (times: number[], expected: number) =>
  times.some((when) => Math.abs(when - expected) < 1e-9)
let music: ReturnType<typeof createMusicEngine> | null = null
try {
  // Exercise the real default engine with no production-only test hook.
  fakeGlobal.window = { AudioContext: function FakeAudioContext() { return fake.ctx } }
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    writable: true,
    value: { now: () => musicNow },
  })
  music = createMusicEngine(rhythmSong)
  if (music.clock() !== 0) issues.push('rhythm engine clock should be zero before start')
  music.start()
  if (fake.calls.resume !== 1) issues.push('rhythm engine did not resume its audio context')
  if (fake.starts.tones.length !== tonesPerBar * barInstances) {
    issues.push(
      `rhythm engine scheduled ${fake.starts.tones.length} tones, expected ${tonesPerBar * barInstances}`,
    )
  }
  if (fake.starts.samples.length !== samplesPerBar * barInstances) {
    issues.push(
      `rhythm engine scheduled ${fake.starts.samples.length} samples, expected ${samplesPerBar * barInstances}`,
    )
  }
  for (const at of [10.12, 12.12, 14.12, 16.12]) {
    if (!hasStart(fake.starts.tones, at)) {
      issues.push(`rhythm engine missed the tone at bar/repeat start ${at}`)
    }
    if (!hasStart(fake.starts.samples, at)) {
      issues.push(`rhythm engine missed the sample at bar/repeat start ${at}`)
    }
  }
  if (!hasStart(fake.starts.tones, 11.87)) {
    issues.push('rhythm engine missed the final arp tone of the first bar')
  }
  const lastBarStart = 10.12 + (barInstances - 1) * 2
  if (!hasStart(fake.starts.tones, lastBarStart) || !hasStart(fake.starts.samples, lastBarStart)) {
    issues.push('rhythm engine did not schedule the final chart bar')
  }
  for (const when of [...fake.starts.tones, ...fake.starts.samples]) {
    if (!Number.isFinite(when) || when < 10.12) {
      issues.push(`rhythm engine scheduled an invalid start time: ${when}`)
      break
    }
  }
  // Per bar: 2 bass + 3 chord + 8 arp + 2 kick + 2 snare tones; 10 noise hits.
  for (const kind of ['tones', 'samples'] as const) {
    if (fake.stops[kind].length !== fake.starts[kind].length) {
      issues.push(`rhythm engine did not stop every ${kind.slice(0, -1)}`)
    }
    for (let i = 0; i < fake.starts[kind].length; i++) {
      if (!Number.isFinite(fake.stops[kind][i]) || fake.stops[kind][i] <= fake.starts[kind][i]) {
        issues.push(`rhythm engine scheduled an invalid ${kind.slice(0, -1)} stop`)
        break
      }
    }
  }
  const scheduled = {
    tones: [...fake.starts.tones],
    samples: [...fake.starts.samples],
    toneStops: [...fake.stops.tones],
    sampleStops: [...fake.stops.samples],
  }
  musicNow = 1200
  if (music.clock() !== 80) issues.push('rhythm engine clock did not advance from its start wall')
  musicNow = 1500
  const beforePause = music.clock()
  music.pause()
  musicNow = 2000
  if (music.clock() !== beforePause) issues.push('rhythm engine clock moved while paused')
  if (fake.calls.suspend !== 1) issues.push('rhythm engine did not suspend its audio context')
  music.resume()
  musicNow = 2100
  if (music.clock() !== beforePause + 100) {
    issues.push('rhythm engine did not preserve elapsed time across pause/resume')
  }
  if (fake.calls.resume !== 2) issues.push('rhythm engine did not resume after a pause')
  if (
    JSON.stringify({
      tones: fake.starts.tones,
      samples: fake.starts.samples,
      toneStops: fake.stops.tones,
      sampleStops: fake.stops.samples,
    }) !== JSON.stringify(scheduled)
  ) {
    issues.push('rhythm engine changed the scheduled chart when resuming')
  }
  music.close()
  if (fake.calls.close !== 1 || music.clock() !== 0) {
    issues.push('rhythm engine did not close cleanly')
  }
} finally {
  music?.close()
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    writable: true,
    value: originalPerformance,
  })
  delete fakeGlobal.window
}

const rhythmStats = (overrides: Partial<RhythmStats> = {}): RhythmStats => ({
  score: 0,
  combo: 0,
  maxCombo: 0,
  perfect: 0,
  great: 0,
  good: 0,
  miss: 0,
  stray: 0,
  ...overrides,
})
const judgedCount = (judged: Uint8Array) => judged.reduce((total, value) => total + (value ? 1 : 0), 0)

const jumpChart = buildChart(SONGS[0])
let jumpAt = -1
for (let i = 1; i < jumpChart.notes.length; i++) {
  if (jumpChart.notes[i - 1].time === jumpChart.notes[i].time) {
    jumpAt = jumpChart.notes[i].time
    break
  }
}
const jump = jumpAt >= 0 ? jumpChart.notes.filter((note) => note.time === jumpAt) : []
if (jump.length < 2 || jump[0].lane === jump[1].lane) {
  issues.push('the rhythm jump fixture did not resolve to two lanes')
} else {
  const jumpKeys = jump.map((note) => LANES[note.lane].key)
  const jumpIndexes = jump.map((note) => jumpChart.notes.indexOf(note))
  if (
    new Set(jumpKeys).size !== 2 ||
    LANE_INDEX.get(jumpKeys[0]) !== jump[0].lane ||
    LANE_INDEX.get(jumpKeys[1]) !== jump[1].lane
  ) {
    issues.push('the rhythm jump keys do not map back to their two lanes')
  }
  for (const order of [[0, 1], [1, 0]] as const) {
    const first = judgeKeyInput(
      jumpKeys[order[0]],
      true,
      jumpChart.notes,
      new Uint8Array(jumpChart.notes.length),
      rhythmStats(),
      jumpAt,
    )
    if (!first || first.judgment !== 'perfect' || first.lane !== jump[order[0]].lane) {
      issues.push('the first key of a two-key landing did not hit its lane perfectly')
      continue
    }
    const second = judgeKeyInput(
      jumpKeys[order[1]],
      true,
      jumpChart.notes,
      first.judged,
      first.stats,
      jumpAt,
    )
    if (
      !second ||
      second.judgment !== 'perfect' ||
      judgedCount(first.judged) !== 1 ||
      first.judged[jumpIndexes[order[1]]] ||
      judgedCount(second.judged) !== 2 ||
      second.stats.combo !== 2 ||
      second.stats.maxCombo !== 2 ||
      second.stats.perfect !== 2 ||
      second.stats.score !== hitPoints('perfect', 1) + hitPoints('perfect', 2)
    ) {
      issues.push('a scripted two-key landing did not consume exactly one note per key')
    }
  }
  if (judgeKeyInput(jumpKeys[0], false, jumpChart.notes, new Uint8Array(0), rhythmStats(), jumpAt)) {
    issues.push('a paused rhythm game accepted a lane key')
  }
  if (judgeKeyInput('q', true, jumpChart.notes, new Uint8Array(0), rhythmStats(), jumpAt)) {
    issues.push('an unmapped key was treated as a rhythm lane')
  }
}

const twoKeyNotes = [
  { lane: 0, time: 1000 },
  { lane: 1, time: 1000 },
]
const penaltyStats = rhythmStats({ score: 500 })
const wrongLane = judgeKeyInput('k', true, twoKeyNotes, new Uint8Array(2), penaltyStats, 1000)
if (
  !wrongLane ||
  wrongLane.judgment !== 'stray' ||
  wrongLane.stats.stray !== 1 ||
  wrongLane.stats.combo !== 0 ||
  wrongLane.stats.score !== 500 - STRAY_PENALTY ||
  wrongLane.judged.some((value) => value !== 0)
) {
  issues.push('a wrong lane did not apply the stray penalty without consuming a note')
}
const recoveredFirst = wrongLane
  ? judgeKeyInput('d', true, twoKeyNotes, wrongLane.judged, wrongLane.stats, 1000)
  : null
const recovered =
  recoveredFirst && recoveredFirst.judgment !== 'stray'
    ? judgeKeyInput('f', true, twoKeyNotes, recoveredFirst.judged, recoveredFirst.stats, 1000)
    : recoveredFirst
if (
  !recovered ||
  recovered.judgment === 'stray' ||
  recovered.stats.perfect !== 2 ||
  recovered.stats.combo !== 2 ||
  recovered.stats.stray !== 1
) {
  issues.push('a wrong lane consumed a note from the following two-key landing')
}
const late = judgeKeyInput('d', true, twoKeyNotes, new Uint8Array(2), penaltyStats, 1200)
if (!late || late.judgment !== 'stray' || late.stats.score !== 500 - STRAY_PENALTY) {
  issues.push('an input outside the good window did not become a stray')
}

// Interface language: every locale must carry every English key, with the same
// {placeholders}, so a missing translation cannot ship as an empty label.
const DICTIONARIES = { en: EN, es, de }
const enKeys = Object.keys(EN).sort()
const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',')
for (const [id, dictionary] of Object.entries(DICTIONARIES)) {
  const keys = Object.keys(dictionary).sort()
  if (keys.join('|') !== enKeys.join('|')) {
    const missing = enKeys.filter((key) => !keys.includes(key))
    const extra = keys.filter((key) => !enKeys.includes(key))
    issues.push(`${id}: wrong locale keys (missing ${missing.join(', ') || 'none'}; extra ${extra.join(', ') || 'none'})`)
  }
  for (const key of keys) {
    const value = (dictionary as Record<string, string>)[key]
    if (!value.trim()) issues.push(`${id}: empty string for ${key}`)
    const expected = placeholders((EN as Record<string, string>)[key] ?? '')
    if (placeholders(value) !== expected) {
      issues.push(`${id}: ${key} placeholders ${placeholders(value) || 'none'} != ${expected || 'none'}`)
    }
  }
}
// Look-alike keys are a copy bug, not a style choice: two keys with the same
// words drift apart on the next edit and one of them is always redundant. The
// comparison ignores case and spacing so a lower-case twin of a button cannot
// hide (the old `lesson.backToCourse` was exactly that).
for (const [id, dictionary] of Object.entries(DICTIONARIES)) {
  const seen = new Map<string, string>()
  for (const key of Object.keys(dictionary).sort()) {
    const text = (dictionary as Record<string, string>)[key]
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
    const first = seen.get(text)
    if (first) {
      issues.push(`${id}: ${key} repeats the text of ${first} ("${text}")`)
    } else {
      seen.set(text, key)
    }
  }
}
if (isLocale('xx') || isLocale(null) || !isLocale('es') || !isLocale('de')) {
  issues.push('isLocale must accept only en, es and de')
}
if (resolveLocale('de') !== 'de' || resolveLocale('de-DE') !== 'en' || resolveLocale(undefined) !== 'en') {
  issues.push('resolveLocale must fall back to English')
}
if (translate('es', 'nav.course', undefined, es) !== 'Curso') {
  issues.push('translate did not return the Spanish dictionary')
}
if (translate('de', 'wizard.kicker', { step: 2, total: 4 }, de) !== 'Einrichtung · 2 von 4') {
  issues.push('translate did not fill the {step}/{total} placeholders')
}
if (translate('es', 'nav.course') !== 'Course') {
  issues.push('translate without a dictionary must fall back to English')
}
if (translate('es', 'plan.course.missing' as never) !== 'plan.course.missing') {
  issues.push('translate must return the key for an unknown message')
}
if (LOCALES.length !== 3 || LOCALES.some((locale) => !locale.label || !locale.short)) {
  issues.push('LOCALES must list three named languages')
}
if (getLocale() !== 'en' && getLocale() !== 'es' && getLocale() !== 'de') {
  issues.push('getLocale must return a supported locale')
}

// The project site is published from site/, so a dead link or a missing anchor
// there is a release bug. Images are copied from docs/images by the Pages
// workflow, which is why that folder is the fallback for `images/*`.
const siteRoot = join(import.meta.dir, '..', 'site')
const siteLinks = checkSiteLinks(siteRoot, join(import.meta.dir, '..', 'docs', 'images'))
issues.push(...siteLinks.issues)

// K-57: Pages must keep the Chromium acceptance in front of publishing, so a
// browser regression that verify cannot see never ships.
const pagesWorkflow = readFileSync(
  join(import.meta.dir, '..', '.github', 'workflows', 'pages.yml'),
  'utf8',
)
const verifyAt = pagesWorkflow.indexOf('bun run verify')
const acceptanceAt = pagesWorkflow.indexOf('bun run acceptance -- --skip-build')
const publishAt = pagesWorkflow.indexOf('Assemble site')
if (
  verifyAt < 0 ||
  acceptanceAt < 0 ||
  publishAt < 0 ||
  !(verifyAt < acceptanceAt && acceptanceAt < publishAt)
) {
  issues.push(
    'the Pages workflow must run bun run verify, then the Chromium acceptance, before publishing',
  )
}

if (issues.length > 0) {
  console.error(issues.join('\n'))
  throw new Error(`${issues.length} Keyflow checks failed`)
}

console.log(
  `ok: ${LESSONS.length} lessons, ${chars} characters, ${TRACKS.length} tracks, targets to ${Math.max(
    ...LESSONS.map((entry) => entry.targetWpm),
  )} wpm; ${siteLinks.links} local site links in ${siteLinks.files} pages`,
)
